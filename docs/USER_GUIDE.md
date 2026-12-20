# ClarityMap — Private visual thinking workspace

ClarityMap is a personal desktop-style visual mapping tool. Its Go server runs only
on your own computer. The interface is displayed in your default web browser;
the diagrams, editor and all assets are bundled into the Go executable. No
account, cloud service, online AI, third-party libraries, or internet connection
is required to use the app after building it.

## Run on Windows

1. Extract the entire ZIP to a folder you can write to, such as Documents\ClarityMap.
2. If the Go compiler is not installed, install Go 1.22 or newer from
   https://go.dev/dl/ (this is only needed to build from source).
3. Double-click **Build-Windows-Auto.bat**. It builds ClarityMap.exe and launches it.
4. Leave the ClarityMap console open while working. Your browser opens automatically.
5. On subsequent runs, double-click **Run-Windows.bat** or ClarityMap.exe. Close the console or press
   Ctrl+C to stop it, after the app displays "Saved locally".

If the browser does not open, copy the local URL printed in the console.

## Linux — easy setup

Compatible by design with Linux on both x86-64 and ARM64: compile on the Linux
computer using its own Go compiler, without a C compiler, Node.js, npm,
third-party Go modules, or cloud services. Use a modern browser.

1. Install Go 1.22 or newer from https://go.dev/dl/ or your distribution's
   package manager. Check that `go version` reports the Go programming language
   compiler. Some package managers include an older Go version.
2. Extract the ZIP and open a terminal inside the extracted ClarityMap folder.
3. Double-click **Run-ClarityMap.desktop**, then choose **Run** or
   **Allow Launching** if your file manager prompts. This opens ClarityMap
   in your default browser automatically. Some Linux file managers restrict
   launching downloaded desktop files; if this happens, use the terminal:

       sh Run-Linux.sh

   The first run builds the native Linux executable and launches it. Later
   runs of the launcher use the built executable unless a newer package version
   is extracted over it. To rebuild explicitly, run:

       sh Build-Linux-macOS.sh

For a regular **applications menu launcher**, instead run:

    sh Install-Linux.sh

This builds the executable, installs it into your user's data directory, and
creates an XDG-compatible applications menu entry, then opens ClarityMap
automatically. No sudo is involved. On later runs, search your applications
menu for ClarityMap and select it. Re-run the installer to upgrade it.
Use `sh Install-Linux.sh --install-only` to install without launching. To remove the launcher without deleting your work:

    sh Uninstall-Linux.sh

The executable can also run on its own after building:

    ./ClarityMap

Leave the terminal/console window running while you use the app. Wait for the
"Saved locally" status before stopping it with Ctrl+C. If your browser doesn't
open automatically, open the local URL printed in the terminal. On a system
without a graphical desktop, use the printed URL in a browser on that same
computer where available. No inbound network port is exposed.

## macOS

Install Go 1.22+, extract the archive, open a terminal in the extracted folder,
and run:

    sh Build-Linux-macOS.sh

## Advanced launch options (Linux / macOS)

    sh Build-Linux-macOS.sh --build-only
    ./ClarityMap -port 8787 -data ./data/workspace.json
    ./ClarityMap -no-browser

On Windows PowerShell, use .\ClarityMap.exe in place of ./ClarityMap.

The local compiler can be selected explicitly on Linux/macOS, for example:

    GO_BIN=/usr/local/go/bin/go sh Build-Linux-macOS.sh

## How to use it

- Create boards using Mind Map, Flowchart, Root Cause (5 Whys), Cause Map,
  Troubleshooting, or Blank Canvas templates. The default board is a sample
  mind map that you can edit or delete.
- Drag nodes to move them. Drag blank space to pan. Scroll to zoom; use Fit view
  to bring all nodes into view. Double-click blank space or press N to add a node.
- Select a node, choose Branch to create a linked idea, or choose Connect and
  click a source and destination to create a connection. Click a connection
  (or its entry in the selected node's connection list) to edit its label or
  change between a line and arrow.
- Edit a node's title, notes, shape, status and color in Details. Delete or
  duplicate nodes there. Use Undo / Redo (Ctrl+Z / Ctrl+Shift+Z) to undo
  recent diagram, board, and checklist changes. Text fields retain standard
  browser editing shortcuts while you type.
- Checklist keeps independent actionable next steps visible; check items off.
  Double-click a checklist item or captured idea to edit its wording.
- Ideas is a quick brain-dump inbox. Convert a captured thought into a map
  node or checklist item.
- Focus mode hides the two side panels. Appearance switches between light
  and dark themes. Exit focus to return to editing panels.
- Export map offers four formats for the current visual map:
  - **PDF (.pdf)** — a printable single-page PDF, with a high-resolution image
    of the diagram (A4 landscape or portrait based on the map).
  - **Visio (.vsdx)** — a native editable drawing with shapes, connector lines,
    arrows, editable titles and connection labels. Editable Office exports use
    straight connectors instead of the curved paths shown on the canvas.
  - **PowerPoint (.pptx)** — one slide containing editable shapes, text, and
    connector lines. Node notes are included in shape descriptions; the visual
    canvas shows node titles.
  - **SVG (.svg)** — a scalable vector graphic of the current diagram.
  All four formats are generated locally without installing Office, using a
  network connection, or uploading your board. Export backup is for full notes,
  checklists, ideas, and all boards.
- Export backup writes a JSON file containing all boards, connections, notes,
  checklists and ideas. Import backup replaces the current workspace, after
  a confirmation. Export before making major changes.

## Storage and privacy

The workspace is automatically saved in a local JSON file:

- Windows: %APPDATA%\ClarityMap\workspace.json
- macOS: ~/Library/Application Support/ClarityMap/workspace.json
- Linux: ~/.config/ClarityMap/workspace.json (or XDG_CONFIG_HOME)

The console prints the exact location. The app binds to 127.0.0.1, never to
a network-facing address. Files are not encrypted; use your operating system
account protection and disk encryption if you store confidential information.
Do not expose the local server to the internet. Use one running instance and
one browser tab at a time to avoid simultaneous edits overriding each other.
Keep backups of important boards.

This is a personal organizational tool, not a clinical assessment or treatment.

## Development

The project uses the Go standard library, HTML, CSS and vanilla JavaScript.
The Go source embeds web assets using go:embed. It provides a local JSON API,
session token, host/origin checks and save-to-temp-file replacement. No npm
installation or external Go modules are needed.

    go test ./...
    go build .

JavaScript syntax and template/backup data validation were checked in the development
environment. The Go compiler and Chromium executable were unavailable, so the
Go backend and complete interactive browser workflow still require runtime testing.
The Linux launcher and installer shell scripts were checked using a test-only mock compiler;
this checks installer flow and desktop-file generation, not native Go compilation.

Export validation: Native PowerPoint and Visio test drawings were generated,
opened and rendered with LibreOffice; the PowerPoint also opened with
python-pptx. The PDF container was checked using a test JPEG and a PDF parser.
The browser SVG-to-image rasterization still needs a full browser run.
The blank PPTX scaffold is generated from PptxGenJS (MIT, see licenses).
