#!/usr/bin/env sh
# Open ClarityMap automatically. Build on first run only.
set -eu
cd "$(CDPATH='' cd -- "$(dirname -- "$0")" && pwd)"

from_desktop=0
if [ "${1:-}" = "--from-desktop" ]; then
    from_desktop=1
    shift
fi

# Leave a desktop launcher's terminal window open on build/start errors.
fail() {
    code="$1"
    if [ "$from_desktop" = 1 ] && [ -t 0 ]; then
        printf '\nClarityMap could not start. Review the message above. Press Enter to close. '
        read -r ignored || true
    fi
    exit "$code"
}

if [ ! -f ClarityMap ] || [ ! -x ClarityMap ] || ! cmp -s VERSION ClarityMap.build-version; then
    printf '%s\n' "Building the current ClarityMap version..."
    sh ./Build-Linux-macOS.sh --build-only || fail "$?"
fi
printf '%s\n' "Opening ClarityMap in your browser..."
if [ "$from_desktop" = 1 ]; then
    ./ClarityMap "$@" || fail "$?"
else
    exec ./ClarityMap "$@"
fi
