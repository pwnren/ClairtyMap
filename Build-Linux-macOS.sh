#!/usr/bin/env sh
# Build a self-contained executable, then open the local application.
set -eu
cd "$(CDPATH='' cd -- "$(dirname -- "$0")" && pwd)"

find_go() {
    # Honor GO_BIN, then try the current PATH and the official install location.
    for candidate in "${GO_BIN:-}" "$(command -v go 2>/dev/null || true)" /usr/local/go/bin/go "$HOME/go/bin/go" /usr/bin/go; do
        [ -n "$candidate" ] && [ -x "$candidate" ] || continue
        version=$("$candidate" version 2>/dev/null) || continue
        case "$version" in
            "go version go"*) printf '%s\n' "$candidate"; return 0 ;;
        esac
    done
    return 1
}

if ! GO="$(find_go)"; then
    printf '%s\n' "ClarityMap needs the Go 1.22+ compiler to build." \
        "Install Go from https://go.dev/dl/ or your distribution's package manager." \
        "Then run: sh Build-Linux-macOS.sh" \
        "If needed, set GO_BIN to the full path to your Go compiler." >&2
    exit 1
fi
printf 'Building with %s\n' "$("$GO" version)"
# No C compiler, external Go dependencies or toolchain download required.
CGO_ENABLED=0 GOTOOLCHAIN=local "$GO" build -trimpath -o ClarityMap .
cp VERSION ClarityMap.build-version
printf '%s\n' "Build finished: $(pwd)/ClarityMap"

if [ "${1:-}" = "--build-only" ]; then
    exit 0
fi
exec ./ClarityMap "$@"
