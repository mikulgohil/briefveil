#include <stdint.h>
#include <zlib.h>
static inline int unpackPB(const uint8_t *src, unsigned n, uint8_t *out, unsigned cap) {
    z_stream s={0};
    s.next_in=(Bytef *)src; s.avail_in=n; s.next_out=out; s.avail_out=cap;
    if (inflateInit2(&s,-MAX_WBITS)!=Z_OK) return 0;
    int status=inflate(&s,Z_FINISH);
    int good=status==Z_STREAM_END && s.total_out==cap && s.total_in==n;
    inflateEnd(&s);
    return good;
}
static inline uint32_t checksumPB(const uint8_t *src, unsigned n) {
    return (uint32_t)crc32(0,src,n);
}
