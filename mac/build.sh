#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
node windows/build.cjs
source mac/build-env.sh
APP="$PWD/.build/BriefVeil.app"
mkdir -p "$APP/Contents/MacOS" "$APP/Contents/Resources" .build/Studio.iconset
cp mac/Info.plist "$APP/Contents/Info.plist"
cp .build/portable/BriefVeil-Team.html .build/portable/Notices.txt "$APP/Contents/Resources/"
cp src/mask.js "$APP/Contents/Resources/mask.js"
cp mac/icon.swift.txt .build/icon.swift
swiftc -module-cache-path "$PWD/.build/swiftmod" .build/icon.swift -o .build/icon
.build/icon .build/Studio.iconset "$APP/Contents/Resources/Studio.icns"
compile -O mac/*.swift -o "$APP/Contents/MacOS/BriefVeil"
codesign --force --sign - --entitlements mac/Local.entitlements "$APP"
codesign --verify --strict --verbose=2 "$APP"
echo "Built $APP"
