#!/bin/bash
cd "$(dirname "$0")/out/saas" && ffmpeg -y -loglevel error -pattern_type glob -i 's_*.png' -vf "scale=400:-1,tile=${1:-7}x${2:-2}:padding=6" -frames:v 1 sheet.png
