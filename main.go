package main

import (
	"crypto/rand"
	"embed"
	"encoding/hex"
	"encoding/json"
	"flag"
	"fmt"
	"io"
	"io/fs"
	"log"
	"net"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"strings"
	"sync"
	"time"
)

//go:embed web/*
var web embed.FS

const maxData = 16 << 20

type Store struct {
	mu sync.Mutex
	path string
}

func (s *Store) read() ([]byte, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	data, err := os.ReadFile(s.path)
	if os.IsNotExist(err) { return []byte("null"), nil }
	return data, err
}

func (s *Store) write(data []byte) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	if err := os.MkdirAll(filepath.Dir(s.path), 0700); err != nil { return err }
	f, err := os.CreateTemp(filepath.Dir(s.path), ".claritymap-*.tmp")
	if err != nil { return err }
	defer os.Remove(f.Name())
	if _, err = f.Write(data); err != nil { f.Close(); return err }
	if err = f.Sync(); err != nil { f.Close(); return err }
	if err = f.Close(); err != nil { return err }
	return os.Rename(f.Name(), s.path)
}

func validWorkspace(data []byte) bool {
	var w struct { Version int `json:"version"`; Boards []json.RawMessage `json:"boards"` }
	return json.Unmarshal(data, &w) == nil && w.Version == 1 && w.Boards != nil && len(w.Boards) <= 1000
}

func launchBrowser(url string) {
	var candidates [][]string
	switch runtime.GOOS {
	case "windows":
		candidates = [][]string{{"rundll32", "url.dll,FileProtocolHandler", url}}
	case "darwin":
		candidates = [][]string{{"open", url}}
	default:
		// Most Linux desktop environments have xdg-open; GIO and
		// sensible-browser provide fallbacks on other distributions.
		if os.Getenv("DISPLAY") == "" && os.Getenv("WAYLAND_DISPLAY") == "" {
			log.Printf("No graphical desktop detected. Open %s in a local browser.", url)
			return
		}
		candidates = [][]string{{"xdg-open", url}, {"gio", "open", url}, {"sensible-browser", url}}
	}
	for _, args := range candidates {
		if err := exec.Command(args[0], args[1:]...).Run(); err == nil {
			return
		}
	}
	log.Printf("Could not open a browser automatically. Open %s in your browser.", url)
}

func main() {
	exe, _ := os.Executable()
	defaultPath := filepath.Join(filepath.Dir(exe), "data", "workspace.json")
	config, err := os.UserConfigDir()
	if err == nil { defaultPath = filepath.Join(config, "ClarityMap", "workspace.json") }
	dataPath := flag.String("data", defaultPath, "Workspace JSON file")
	noBrowser := flag.Bool("no-browser", false, "Do not automatically open a browser")
	port := flag.Int("port", 0, "Local port (0 = automatically choose)")
	flag.Parse()
	abs, err := filepath.Abs(*dataPath)
	if err != nil { log.Fatal(err) }
	store := &Store{path: abs}
	ln, err := net.Listen("tcp", fmt.Sprintf("127.0.0.1:%d", *port))
	if err != nil { log.Fatal(err) }
	url := "http://" + ln.Addr().String()
	var secret [32]byte
	if _, err = rand.Read(secret[:]); err != nil { log.Fatal(err) }
	token := hex.EncodeToString(secret[:])
	sub, err := fs.Sub(web, "web")
	if err != nil { log.Fatal(err) }
	mux := http.NewServeMux()
	mux.HandleFunc("/api/session", func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodGet { http.Error(w, "Method not allowed", 405); return }
		w.Header().Set("Content-Type", "application/json")
		json.NewEncoder(w).Encode(map[string]string{"token":token})
	})
	mux.HandleFunc("/api/workspace", func(w http.ResponseWriter, r *http.Request) {
		if r.Header.Get("X-Clarity-Token") != token { http.Error(w, "Invalid session", 403); return }
		switch r.Method {
		case http.MethodGet:
			b, err := store.read()
			if err != nil { http.Error(w, err.Error(), 500); return }
			w.Header().Set("Content-Type", "application/json")
			w.Write(b)
		case http.MethodPut:
			r.Body = http.MaxBytesReader(w, r.Body, maxData)
			b, err := io.ReadAll(r.Body)
			if err != nil || !validWorkspace(b) { http.Error(w, "Invalid workspace or exceeds 16 MB", 400); return }
			if err := store.write(b); err != nil { http.Error(w, err.Error(), 500); return }
			w.WriteHeader(204)
		default: http.Error(w, "Method not allowed", 405)
		}
	})
	mux.Handle("/", http.FileServer(http.FS(sub)))
	handler := http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Host != ln.Addr().String() { http.Error(w, "Invalid host", 403); return }
		if origin := r.Header.Get("Origin"); origin != "" && origin != url { http.Error(w, "Invalid origin", 403); return }
		w.Header().Set("Cache-Control", "no-store")
		w.Header().Set("X-Content-Type-Options", "nosniff")
		w.Header().Set("Referrer-Policy", "no-referrer")
		w.Header().Set("Content-Security-Policy", "default-src 'self'; style-src 'self' 'unsafe-inline'; script-src 'self'; img-src 'self' data: blob:; object-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'")
		mux.ServeHTTP(w,r)
	})
	server := &http.Server{Handler:handler, ReadHeaderTimeout: 5*time.Second, ReadTimeout:30*time.Second, WriteTimeout:30*time.Second, MaxHeaderBytes: 1<<20}
	fmt.Printf("ClarityMap is running at %s\nYour workspace: %s\nKeep this window open while using the app. Press Ctrl+C to stop.\n", url, abs)
	if !*noBrowser { go launchBrowser(url) }
	if err := server.Serve(ln); err != nil && !strings.Contains(err.Error(), "Server closed") { log.Fatal(err) }
}
