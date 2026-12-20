#!/usr/bin/env sh
# Install ClarityMap for the current Linux user, without sudo.
set -eu
cd "$(CDPATH='' cd -- "$(dirname -- "$0")" && pwd)"
if [ "$(uname -s)" != Linux ]; then
    echo "This installer is for Linux. On macOS use Build-Linux-macOS.sh." >&2
    exit 1
fi
# The Desktop Entry specification requires an absolute executable path.
data_home="${XDG_DATA_HOME:-$HOME/.local/share}"
case "$data_home" in
    /*) ;;
    *) data_home="$HOME/.local/share" ;;
esac
app_dir="$data_home/claritymap"
desktop_dir="$data_home/applications"
app_bin="$app_dir/ClarityMap"
desktop_file="$desktop_dir/claritymap.desktop"

# Build before modifying the installed application.
sh ./Build-Linux-macOS.sh --build-only
mkdir -p "$app_dir" "$desktop_dir"
install -m 0755 ./ClarityMap "$app_bin"

# Quote the executable for the desktop-entry parser. Escape its string
# and command-line metacharacters, and treat percent signs literally.
desktop_exec=$(printf '%s' "$app_bin" | sed -e 's/\\/\\\\\\\\/g' -e 's/"/\\\\\"/g' -e 's/`/\\\\`/g' -e 's/\$/\\\\$/g' -e 's/%/%%/g')
desktop_tmp=$(mktemp "$desktop_dir/.claritymap.XXXXXX")
trap 'rm -f "$desktop_tmp"' EXIT HUP INT TERM
cat > "$desktop_tmp" <<DESKTOP
[Desktop Entry]
Version=1.0
Type=Application
Name=ClarityMap
Comment=Personal visual thinking, mind maps and checklists
Exec="$desktop_exec"
Icon=applications-office
Terminal=true
Categories=Office;
StartupNotify=false
DESKTOP
chmod 0644 "$desktop_tmp"
mv -f "$desktop_tmp" "$desktop_file"
# Not mandatory on most desktop environments.
if command -v update-desktop-database >/dev/null 2>&1; then
    update-desktop-database "$desktop_dir" >/dev/null 2>&1 || true
fi
printf '\nClarityMap installed for your user.\n'
printf 'Find ClarityMap in your applications menu, or run:\n  %s\n' "$app_bin"
printf 'Leave the terminal window open while using the app.\n'
printf 'Your existing workspace and backups are not changed.\n'

# Launch immediately after installation unless explicitly requested otherwise.
if [ "${1:-}" != "--install-only" ]; then
    printf '\nOpening ClarityMap...\n'
    exec "$app_bin" "$@"
fi
