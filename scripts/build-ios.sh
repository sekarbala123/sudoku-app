#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
MODE="${1:-sim}" # "sim" (iOS Simulator .app) or "archive" (device .xcarchive for Xcode Organizer / .ipa)

if [[ -d "/Applications/Xcode.app/Contents/Developer" ]]; then
  export DEVELOPER_DIR="/Applications/Xcode.app/Contents/Developer"
fi

cd "${ROOT_DIR}"

if [[ ! -d "${ROOT_DIR}/ios" ]]; then
  npx expo prebuild -p ios
fi

WORKSPACE="$(find "${ROOT_DIR}/ios" -maxdepth 1 -name "*.xcworkspace" | head -n 1)"
if [[ -z "${WORKSPACE}" ]]; then
  echo "ERROR: No .xcworkspace found in ios/. Run 'npx expo prebuild -p ios'." >&2
  exit 1
fi
SCHEME="$(basename "${WORKSPACE}" .xcworkspace)"

mkdir -p "${ROOT_DIR}/release"

if [[ "${MODE}" == "archive" ]]; then
  ARCHIVE_PATH="${ROOT_DIR}/release/SudokuAndMath.xcarchive"
  rm -rf "${ARCHIVE_PATH}"

  SIGN_ARGS=()
  if [[ -n "${APPLE_TEAM_ID:-}" ]]; then
    SIGN_ARGS=(-allowProvisioningUpdates "DEVELOPMENT_TEAM=${APPLE_TEAM_ID}")
  else
    echo "No APPLE_TEAM_ID set — archiving unsigned (set APPLE_TEAM_ID=YOUR_TEAM_ID for signed App Store archive)."
    SIGN_ARGS=(CODE_SIGN_IDENTITY="" CODE_SIGNING_REQUIRED=NO CODE_SIGNING_ALLOWED=NO)
  fi

  xcodebuild \
    -workspace "${WORKSPACE}" \
    -scheme "${SCHEME}" \
    -configuration Release \
    -sdk iphoneos \
    -destination "generic/platform=iOS" \
    -archivePath "${ARCHIVE_PATH}" \
    "${SIGN_ARGS[@]}" \
    archive

  echo "Built iOS archive: ${ARCHIVE_PATH}"
  echo "Open in Xcode Organizer (open \"${ARCHIVE_PATH}\") to sign & export .ipa / App Store."
else
  DERIVED_DIR="${ROOT_DIR}/ios/build-sim"
  xcodebuild \
    -workspace "${WORKSPACE}" \
    -scheme "${SCHEME}" \
    -configuration Release \
    -sdk iphonesimulator \
    -destination "generic/platform=iOS Simulator" \
    -derivedDataPath "${DERIVED_DIR}" \
    CODE_SIGNING_ALLOWED=NO \
    build
  APP_PATH="$(find "${DERIVED_DIR}/Build/Products/Release-iphonesimulator" -maxdepth 1 -name "*.app" | head -n 1)"
  if [[ -n "${APP_PATH}" ]]; then
    rm -rf "${ROOT_DIR}/release/Sudoku & Math (iOS Simulator).app"
    cp -R "${APP_PATH}" "${ROOT_DIR}/release/Sudoku & Math (iOS Simulator).app"
    echo "Built iOS Simulator app: ${ROOT_DIR}/release/Sudoku & Math (iOS Simulator).app"
  fi
fi
