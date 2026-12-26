#!/bin/sh
# Builds slm.wasm and slm-fast.wasm (relaxed SIMD). Needs clang and wasm-ld
# (Debian/Ubuntu: apt install clang lld; Homebrew: brew install llvm lld).
set -e
cd "$(dirname "$0")"
build() {
  out=$1; shift
  ${CLANG:-clang} --target=wasm32 -msimd128 "$@" -mbulk-memory -O3 -ffast-math -fno-finite-math-only -nostdlib -Iwasm/include \
    -Wl,--no-entry,--export-memory,-z,stack-size=262144 \
    -Wl,--export=malloc,--export=slm_init,--export=slm_start,--export=slm_chat,--export=slm_next \
    slm.c wasm/libc.c -o "$out"
}
build ../slm.wasm
build ../slm-fast.wasm -mrelaxed-simd
ls -l ../*.wasm
