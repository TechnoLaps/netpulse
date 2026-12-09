#!/usr/bin/env bash
# E2E walk driven on an Android emulator. Expects $APK to point at the APK.
# Never exits non-zero (diagnostics are uploaded regardless); it prints findings.
set +e
PKG=com.netpulse.inspector

dump() { adb exec-out uiautomator dump /dev/tty 2>/dev/null > ui.xml; }

# tap_text <substring>: tap the centre of the first node whose text contains it.
tap_text() {
  dump
  local node
  node=$(tr '>' '\n' < ui.xml | grep -F "$1" | grep -o 'bounds="\[[0-9]*,[0-9]*\]\[[0-9]*,[0-9]*\]"' | head -1)
  if [ -z "$node" ]; then echo "  tap_text: '$1' NOT FOUND"; return 1; fi
  local nums; nums=$(echo "$node" | grep -oE '[0-9]+' | tr '\n' ' ')
  local x1 y1 x2 y2; read -r x1 y1 x2 y2 <<< "$nums"
  local cx=$(((x1 + x2) / 2)); local cy=$(((y1 + y2) / 2))
  echo "  tap '$1' at ${cx},${cy}"
  adb shell input tap "$cx" "$cy"
}

alive() { adb shell pidof "$PKG" | tr -d '\r'; }

adb logcat -c
adb install -r "$APK" || adb install -r --abi arm64-v8a "$APK"
adb shell monkey -p "$PKG" -c android.intent.category.LAUNCHER 1
sleep 22
echo "== after launch: pid=$(alive)"
adb exec-out screencap -p > 01-feed.png

echo "== Targets: load system apps, select first =="
adb shell am start -a android.intent.action.VIEW -d "netpulse:///apps" "$PKG"; sleep 4
tap_text "Show system apps"; sleep 7
dump
echo "   app rows visible: $(grep -oE 'text="com\.[a-zA-Z0-9._]+"' ui.xml | wc -l)"
adb exec-out screencap -p > 02-apps.png
FIRST=$(tr '>' '\n' < ui.xml | grep -F 'text="com.' | grep -o 'bounds="\[[0-9]*,[0-9]*\]\[[0-9]*,[0-9]*\]"' | head -1)
if [ -n "$FIRST" ]; then
  N=$(echo "$FIRST" | grep -oE '[0-9]+' | tr '\n' ' '); read -r a b c d <<< "$N"
  adb shell input tap $(((a + c) / 2)) $(((b + d) / 2)); echo "   selected first app"
  sleep 1; dump; echo "   selected count line: $(grep -oE 'text="[0-9]+ of [0-9]+ selected"' ui.xml | head -1)"
fi
sleep 2; adb exec-out screencap -p > 03-apps-selected.png

echo "== Export tab =="
adb shell am start -a android.intent.action.VIEW -d "netpulse:///export" "$PKG"; sleep 3
adb exec-out screencap -p > 04-export.png

echo "== Cert tab =="
adb shell am start -a android.intent.action.VIEW -d "netpulse:///cert" "$PKG"; sleep 4
adb exec-out screencap -p > 05-cert.png

echo "== Start Capture =="
adb shell am start -a android.intent.action.VIEW -d "netpulse:///" "$PKG"; sleep 3
tap_text "Start Capture"; sleep 4
adb exec-out screencap -p > 06-after-start.png
dump
if grep -qiE 'Connection request|monitor|android:id/button1' ui.xml; then
  echo "   VPN consent dialog present; approving"
  tap_text "OK" || tap_text "Allow"
  sleep 7
fi
adb exec-out screencap -p > 07-capturing.png
echo "== after start: pid=$(alive)"

adb logcat -d -b crash > crash.txt
adb logcat -d > logcat.txt
echo "---- crash buffer (should be empty) ----"
head -40 crash.txt
echo "---- JS errors ----"
grep -iE "ReactNativeJS.*(Error|Exception)|Capture stopped|no such algorithm" logcat.txt | head -20
echo "---- NetPulse status/errors ----"
grep -iE "NetPulse(Vpn|Proxy|Tunnel)|\"state\"|establish|proxyPort" logcat.txt | tail -25
echo "== E2E walk finished =="
exit 0
