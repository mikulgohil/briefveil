export MACOSX_DEPLOYMENT_TARGET=26.0
mkdir -p .build
compile() {
    swiftc -swift-version 5 -module-cache-path "$PWD/.build/swiftmod" -import-objc-header mac/Zlib.h -lz -parse-as-library "$@"
}
