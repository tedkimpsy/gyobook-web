#!/bin/sh
set -eu
cd "$(dirname "$0")"
export GYO_PORTABLE=1
export GYO_JOB_MODE=portable
# Honor explicit runtime overrides, then the currently active venv/PATH.
if [ -z "${GYO_PYTHON:-}" ]; then
  if [ -n "${VIRTUAL_ENV:-}" ] && [ -x "$VIRTUAL_ENV/bin/python" ]; then GYO_PYTHON="$VIRTUAL_ENV/bin/python"
  elif command -v python3 >/dev/null 2>&1; then GYO_PYTHON="$(command -v python3)"
  elif command -v python >/dev/null 2>&1; then GYO_PYTHON="$(command -v python)"
  fi
fi
if [ -n "${GYO_PYTHON:-}" ]; then export GYO_PYTHON; fi
if [ -z "${GYO_TYPST:-}" ] && command -v typst >/dev/null 2>&1; then GYO_TYPST="$(command -v typst)"; export GYO_TYPST; fi
if [ -z "${GYO_CHROME:-}" ] && [ -n "${GYO_PYTHON:-}" ]; then
  GYO_CHROME="$("$GYO_PYTHON" browser_path.py 2>/dev/null || true)"
  if [ -n "$GYO_CHROME" ]; then export GYO_CHROME; fi
fi
exec node server.mjs
