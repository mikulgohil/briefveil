#!/bin/bash
set -eu
cd "$(dirname "$0")/.."
source mac/build-env.sh
compile -D TESTING mac/{Archive,Read,Write,Models,OCR}.swift test/Native.swift -o .build/native-test
.build/native-test "$1"
