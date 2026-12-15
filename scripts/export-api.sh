#!/usr/bin/env sh
set -eu

if [ "${1:-}" = "--check" ]; then
  tmp_dir=$(mktemp -d)
  trap 'rm -rf "$tmp_dir"' EXIT
  nsh check -- -p tsconfig.api.json --noEmit false --declarationDir "$tmp_dir"
  rm -rf "$tmp_dir/internal"
  diff -ru api "$tmp_dir"
  exit 0
fi

rm -rf api
nsh check -- -p tsconfig.api.json --noEmit false
rm -rf api/internal
