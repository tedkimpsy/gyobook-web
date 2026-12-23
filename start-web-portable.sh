#!/bin/sh
cd "$(dirname "$0")"
export GYO_PORTABLE=1
export GYO_JOB_MODE=portable
exec node server.mjs
