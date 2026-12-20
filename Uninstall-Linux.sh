#!/usr/bin/env sh
# Remove the installed app and desktop entry, retaining all personal data.
set -eu
data_home="${XDG_DATA_HOME:-$HOME/.local/share}"
case "$data_home" in
    /*) ;;
    *) data_home="$HOME/.local/share" ;;
esac
rm -f "$data_home/claritymap/ClarityMap" "$data_home/applications/claritymap.desktop"
rmdir "$data_home/claritymap" 2>/dev/null || true
if command -v update-desktop-database >/dev/null 2>&1; then
    update-desktop-database "$data_home/applications" >/dev/null 2>&1 || true
fi
echo "ClarityMap launcher removed. Your workspace and backups have been kept."
