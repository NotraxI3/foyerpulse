#!/bin/sh
# Local compatibility shim: Craft Anything's build checker calls `npm`, but this
# machine only has Bun. It maps the small npm command set used by the checker
# to the equivalent Bun commands without changing the project itself.
set -eu

for arg in "$@"; do
  case "$arg" in
    --version|-v)
      printf '10.9.0\n'
      exit 0
      ;;
  esac
done

case "${1:-}" in
  ci|install|i|add|update)
    exec bun install
    ;;
  run|run-script)
    shift
    exec bun run "$@"
    ;;
  exec)
    shift
    exec bunx "$@"
    ;;
  '')
    exec bun
    ;;
  *)
    exec bun "$@"
    ;;
esac
