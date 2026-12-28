#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
node windows/build.cjs
cd .build/portable
for arch in amd64 arm64; do
  label="$arch"
  if [[ "$arch" == amd64 ]]; then label=x64; fi
  GOOS=windows GOARCH="$arch" CGO_ENABLED=0 go build -buildvcs=false -trimpath -ldflags="-s -w -H=windowsgui" -o "BriefVeil-$label.exe" main.go
  file "BriefVeil-$label.exe"
done
