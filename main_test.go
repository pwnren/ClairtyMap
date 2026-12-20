package main

import (
	"os"
	"path/filepath"
	"testing"
)

func TestStore(t *testing.T) {
	p := filepath.Join(t.TempDir(), "data", "workspace.json")
	s := &Store{path:p}
	b, err := s.read()
	if err != nil || string(b) != "null" { t.Fatalf("empty: %s, %v", b, err) }
	for _, v := range []string{`{"version":1,"boards":[]}`, `{"version":1,"boards":[{}]}`} {
		if err := s.write([]byte(v)); err != nil { t.Fatal(err) }
		b, err := s.read()
		if err != nil || string(b) != v { t.Fatalf("read: %s, %v",b,err) }
	}
	if _, err := os.Stat(p); err != nil { t.Fatal(err) }
}

func TestValidWorkspace(t *testing.T) {
	for _, v := range []string{`null`,`{}`,`{"version":2,"boards":[]}`,`{"version":1,"boards":null}`,`broken`} {
		if validWorkspace([]byte(v)) { t.Errorf("accepted invalid %s", v) }
	}
	if !validWorkspace([]byte(`{"version":1,"boards":[]}`)) { t.Error("rejected valid workspace") }
}
