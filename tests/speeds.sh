#!/bin/sh
set -eu
exe=$(mktemp)
trap 'rm -f "$exe"' EXIT
cc -O3 -ffp-contract=off -fno-math-errno tests/speeds.c -o "$exe" -lm
"$exe"
