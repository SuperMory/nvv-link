#!/bin/bash
set -e

# Update desktop database and icon cache for UOS / Deepin DDE
if command -v update-desktop-database >/dev/null 2>&1; then
  update-desktop-database /usr/share/applications || true
fi

if command -v gtk-update-icon-cache >/dev/null 2>&1; then
  gtk-update-icon-cache -f -t /usr/share/icons/hicolor || true
fi

# Fix chrome-sandbox permission fallback if kernel disallows unprivileged userns
APP_DIR="/opt/NVV-Link"
if [ -f "$APP_DIR/chrome-sandbox" ]; then
  chown root:root "$APP_DIR/chrome-sandbox" || true
  chmod 4755 "$APP_DIR/chrome-sandbox" || true
fi

# Ensure desktop shortcut always carries --no-sandbox for offline UOS compatibility
DESKTOP_FILE="/usr/share/applications/nvv-link.desktop"
if [ -f "$DESKTOP_FILE" ]; then
  sed -i 's|^Exec=.*|Exec=/opt/NVV-Link/nvv-link --no-sandbox %U|' "$DESKTOP_FILE" || true
fi

# Ensure any lingering old process is stopped and clear Chromium HTTP/Code Cache (preserves IndexedDB chat history)
pkill -f "/opt/NVV-Link/nvv-link" >/dev/null 2>&1 || true
for cfg_dir in /home/*/.config/nvv-link /root/.config/nvv-link; do
  if [ -d "$cfg_dir" ]; then
    rm -rf "$cfg_dir/Cache" "$cfg_dir/Code Cache" "$cfg_dir/GPUCache" >/dev/null 2>&1 || true
  fi
done
