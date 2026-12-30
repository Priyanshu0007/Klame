#!/bin/bash
# Builds the app that Maestro tests: a release, with a sample paper in place of the file picker.
set -euo pipefail
cd "$(dirname "$0")/.."

export KLAME_E2E=1
out="$PWD/build/e2e"
platform="${1:-}"

needs() {
  [ -d "$1" ] || { echo "There is no $1 folder. Run: npx expo prebuild --platform $1" >&2; exit 1; }
}

mkdir -p "$out"
case "$platform" in
  ios)
    needs ios
    rm -rf "$out/Klame.app"
    xcodebuild -quiet \
      -workspace ios/Klame.xcworkspace -scheme Klame \
      -configuration Release -sdk iphonesimulator \
      -destination 'generic/platform=iOS Simulator' ARCHS=arm64 \
      -derivedDataPath ios/build-e2e
    cp -R ios/build-e2e/Build/Products/Release-iphonesimulator/Klame.app "$out/"
    echo "Built $out/Klame.app"
    ;;
  android)
    needs android
    rm -f "$out/klame.apk"
    (
      cd android
      # Gradle would keep the last bundle when only a package changed.
      ./gradlew --init-script ../scripts/e2e.init.gradle \
        :app:createBundleReleaseJsAndAssets --rerun :app:assembleRelease \
        -PreactNativeArchitectures=arm64-v8a --console=plain -q
    )
    cp android/app/build-e2e/outputs/apk/release/app-release.apk "$out/klame.apk"
    echo "Built $out/klame.apk"
    ;;
  *)
    echo "Usage: $0 <ios|android>" >&2
    exit 1
    ;;
esac
