#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
APP_NAME="Sudoku & Math"
APP_XML_NAME="Sudoku &amp; Math"
BUNDLE_ID="com.sekarbala123.sudokuapp"
OUT_DIR="${ROOT_DIR}/release"
APP_BUNDLE="${OUT_DIR}/${APP_NAME}.app"
CONTENTS="${APP_BUNDLE}/Contents"
MACOS_DIR="${CONTENTS}/MacOS"
RESOURCES_DIR="${CONTENTS}/Resources"
WEB_DEST="${RESOURCES_DIR}/web"

cd "${ROOT_DIR}"

# 1. Ensure fresh web export exists
if [[ ! -f "${ROOT_DIR}/dist/index.html" ]]; then
  npm run build:pwa
fi

# 2. Ensure AppIcon.icns exists
if [[ ! -f "${ROOT_DIR}/public/icons/AppIcon.icns" ]]; then
  node scripts/generate-icons.mjs
fi

# 3. Create .app directory structure
rm -rf "${APP_BUNDLE}" "${OUT_DIR}/AppIcon.iconset"
mkdir -p "${MACOS_DIR}" "${WEB_DEST}"

# 4. Copy bundled web app & macOS icon into Contents/Resources
cp -R "${ROOT_DIR}/dist/." "${WEB_DEST}/"
cp "${ROOT_DIR}/public/icons/AppIcon.icns" "${RESOURCES_DIR}/AppIcon.icns"

# 5. Compile native Swift WKWebView executable
mkdir -p /tmp/sudoku-swift-cache
swiftc -O \
  -module-cache-path /tmp/sudoku-swift-cache \
  -framework Cocoa \
  -framework WebKit \
  "${ROOT_DIR}/macos-wrapper/main.swift" \
  -o "${MACOS_DIR}/SudokuMath"

# 7. Write Info.plist
cat > "${CONTENTS}/Info.plist" <<EOF
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>CFBundleDevelopmentRegion</key>
  <string>en</string>
  <key>CFBundleDisplayName</key>
  <string>${APP_XML_NAME}</string>
  <key>CFBundleExecutable</key>
  <string>SudokuMath</string>
  <key>CFBundleIconFile</key>
  <string>AppIcon</string>
  <key>CFBundleIdentifier</key>
  <string>${BUNDLE_ID}</string>
  <key>CFBundleInfoDictionaryVersion</key>
  <string>6.0</string>
  <key>CFBundleName</key>
  <string>${APP_XML_NAME}</string>
  <key>CFBundlePackageType</key>
  <string>APPL</string>
  <key>CFBundleShortVersionString</key>
  <string>1.0.0</string>
  <key>CFBundleVersion</key>
  <string>1</string>
  <key>LSMinimumSystemVersion</key>
  <string>12.0</string>
  <key>NSHighResolutionCapable</key>
  <true/>
</dict>
</plist>
EOF

# 8. Ad-hoc sign so macOS allows local launch cleanly
codesign --force --deep --sign - "${APP_BUNDLE}" >/dev/null 2>&1 || true

echo "Built macOS app: ${APP_BUNDLE}"
du -sh "${APP_BUNDLE}"
