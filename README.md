# ClarityMap

ClarityMap is a lightweight, local visual thinking and organization application built in Go.

## Purpose

Designed for visual thinkers who benefit from externalizing information rather than relying solely on memory. Assists to organize thoughts, visualize relationships, reduce cognitive overload, and approach complex problems through structured visual mapping.

## Preview
![ClarityMap interface](screenshots/preview.PNG)


## Features

- Interactive mind maps and flowcharts
- Root cause analysis, including 5 Whys
- Structured problem-solving and troubleshooting
- Visual checklists and an idea inbox
- Drag-and-drop nodes, editable connections, notes and colors
- Focus mode, light/dark themes and automatic local saving
- Export to PDF, Visio (.vsdx), PowerPoint (.pptx) and SVG
- JSON backup and restore

## Installation

Requires [Go 1.22 or newer](https://go.dev/dl/) and a modern web browser.

### Windows

Run `Run-Windows.bat`.

### Linux

```bash
sudo apt update && sudo apt install -y git golang-go xdg-utils && \
cd "$HOME" && \
git clone https://github.com/pwnren/ClairtyMap.git && \
cd ClairtyMap && \
sh Install-Linux.sh
```

To install an applications-menu launcher:

```bash
sh Install-Linux.sh
```

### macOS

```bash
sh Build-Linux-macOS.sh
```

The application builds and opens in your default browser. Keep the application running while using it.

For detailed instructions, see the [user guide](docs/USER_GUIDE.md).

## Privacy

ClarityMap runs locally without cloud services, accounts, or subscriptions. Workspace data is saved on your computer.

