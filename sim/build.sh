#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
"${ZIG:-zig}" cc -target wasm32-freestanding -O3 -ffp-contract=off -nostdlib \
  -Wl,--no-entry -Wl,--export=reset -Wl,--export=solid -Wl,--export=spawn \
  -Wl,--export=step -Wl,--export=state -Wl,--export=population -Wl,--strip-all sim/model.c -o sim/model.wasm
chmod 644 sim/model.wasm
