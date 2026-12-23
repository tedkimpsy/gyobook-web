#!/usr/bin/env sh
set -eu
cd "$(dirname "$0")"
mkdir -p bin
c++ -std=c++17 -O2 engine/chart_cli.cpp -o bin/chart_cli

c++ -std=c++17 -O2 engine/genogram/cli.cpp engine/genogram/model.cpp engine/genogram/layout.cpp engine/genogram/svg.cpp -o bin/genogram-cli
