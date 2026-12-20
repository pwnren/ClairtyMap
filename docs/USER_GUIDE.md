# ClarityMap — Private visual thinking workspace

ClarityMap is a local visual mapping tool. Its Go server runs only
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
