#!/bin/bash
# contact sheet of all stills in out/: sheet.sh cols
cd "$(dirname "$0")/out" && ffmpeg -y -loglevel error -pattern_type glob -i 's_*.png' -vf "scale=960:-1,tile=${1:-3}x${2:-4}:padding=6" -frames:v 1 sheet.png
