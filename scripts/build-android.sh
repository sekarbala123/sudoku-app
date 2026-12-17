#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
MODE="${1:-apk}" # "apk" or "aab"

export JAVA_HOME="${JAVA_HOME:-/Library/Java/JavaVirtualMachines/temurin-17.jdk/Contents/Home}"
export ANDROID_HOME="${ANDROID_HOME:-$HOME/Library/Android/sdk}"
export PATH="$JAVA_HOME/bin:$ANDROID_HOME/platform-tools:$PATH"

cd "${ROOT_DIR}"

if [[ ! -d "${ROOT_DIR}/android" ]]; then
  npx expo prebuild -p android
fi

printf 'sdk.dir=%s\n' "${ANDROID_HOME}" > "${ROOT_DIR}/android/local.properties"
mkdir -p "${ROOT_DIR}/release"

cd "${ROOT_DIR}/android"
if [[ "${MODE}" == "aab" ]]; then
  ./gradlew bundleRelease
  cp -f app/build/outputs/bundle/release/app-release.aab "${ROOT_DIR}/release/Sudoku & Math.aab"
  echo "Built Play Store bundle: ${ROOT_DIR}/release/Sudoku & Math.aab"
  du -sh "${ROOT_DIR}/release/Sudoku & Math.aab"
else
  ./gradlew assembleRelease
  cp -f app/build/outputs/apk/release/app-release.apk "${ROOT_DIR}/release/Sudoku & Math.apk"
  echo "Built Android APK: ${ROOT_DIR}/release/Sudoku & Math.apk"
  du -sh "${ROOT_DIR}/release/Sudoku & Math.apk"
fi
