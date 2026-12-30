#!/bin/bash
# Installs the app from e2e-build.sh and runs the Maestro flows on it.
# Only on a device kept for this, never on another one: the flows delete all data of the app.
set -euo pipefail
cd "$(dirname "$0")/.."

SIMULATOR="Klame e2e"
AVD="${E2E_AVD:-Klame_test}"
platform="${1:-}"
flows="${2:-.maestro}"
maestro="$(command -v maestro || echo "$HOME/.maestro/bin/maestro")"

fail() {
  echo "$1" >&2
  exit 1
}
[ -x "$maestro" ] || fail "Maestro is not installed. README.md says how."

find_emulator() {
  local serial
  for serial in $(adb devices | awk '/^emulator-.*device$/ { print $1 }'); do
    [ "$(adb -s "$serial" emu avd name 2>/dev/null | head -1 | tr -d '\r')" = "$AVD" ] && echo "$serial" && return
  done
  return 0
}

case "$platform" in
  ios)
    app="build/e2e/Klame.app"
    [ -d "$app" ] || fail "There is no $app. Run: npm run e2e:build:ios"
    device="$(xcrun simctl list devices available | sed -nE "s/^ *$SIMULATOR \(([0-9A-F-]{36})\).*/\1/p" | head -1)"
    [ -n "$device" ] || fail "There is no simulator \"$SIMULATOR\". Run: xcrun simctl create \"$SIMULATOR\" \"iPhone 17\""
    xcrun simctl bootstatus "$device" -b >/dev/null
    xcrun simctl install "$device" "$app"
    ;;
  android)
    app="build/e2e/klame.apk"
    [ -f "$app" ] || fail "There is no $app. Run: npm run e2e:build:android"
    device="$(find_emulator)"
    if [ -z "$device" ]; then
      emulator="${ANDROID_HOME:-$HOME/Library/Android/sdk}/emulator/emulator"
      "$emulator" -list-avds | grep -qx "$AVD" || fail "There is no emulator \"$AVD\". Name another one with E2E_AVD."
      "$emulator" -avd "$AVD" -no-snapshot-save >/dev/null 2>&1 &
      for _ in $(seq 60); do
        device="$(find_emulator)"
        [ -n "$device" ] && break
        sleep 2
      done
      [ -n "$device" ] || fail "The emulator \"$AVD\" did not start."
    fi
    adb -s "$device" wait-for-device shell 'until [ "$(getprop sys.boot_completed)" = 1 ]; do sleep 1; done'
    # A build signed with another key cannot be installed over this one.
    adb -s "$device" install -r "$app" >/dev/null 2>&1 || {
      adb -s "$device" uninstall com.anonymous.Klame >/dev/null 2>&1 || true
      adb -s "$device" install "$app" >/dev/null
    }
    ;;
  *) fail "Usage: $0 <ios|android> [flow]" ;;
esac

export MAESTRO_CLI_NO_ANALYTICS=1 MAESTRO_CLI_ANALYSIS_NOTIFICATION_DISABLED=true
"$maestro" --device "$device" test "$flows" --test-output-dir "build/e2e/results/$platform"
