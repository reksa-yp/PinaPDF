#!/bin/sh
# APK rilis (sudah diperkecil R8) harus bisa dibuka juga.
set -e; adb uninstall id.asker.pinapdf >/dev/null || true; adb install PinaPDF-Android-*.apk; adb logcat -c; adb shell am start -W -n id.asker.pinapdf/.MainActivity; sleep 12
adb exec-out screencap -p > "$1/99-rilis.png"; adb shell pidof id.asker.pinapdf; ! adb logcat -d | grep -A4 "FATAL EXCEPTION"
