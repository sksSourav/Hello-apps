#!/bin/sh
# Builds slm.wasm. Needs clang and wasm-ld (Debian/Ubuntu: apt install clang lld; Homebrew: brew install llvm lld).
set -e
cd "$(dirname "$0")"
${CLANG:-clang} --target=wasm32 -msimd128 -mbulk-memory -O3 -ffast-math -fno-finite-math-only -nostdlib -Iwasm/include \
  -Wl,--no-entry,--export-memory,-z,stack-size=262144 \
  -Wl,--export=malloc,--export=slm_init,--export=slm_start,--export=slm_say,--export=slm_next \
  slm.c wasm/libc.c -o ../slm.wasm
ls -l ../slm.wasm
