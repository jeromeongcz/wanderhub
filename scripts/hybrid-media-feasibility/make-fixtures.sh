#!/usr/bin/env bash
# Deterministic local fixtures for hybrid media feasibility checks. No AI generation.
# Usage: make-fixtures.sh <output-dir>   (requires ffmpeg)
set -euo pipefail
out="${1:?output directory}"; mkdir -p "$out"; cd "$out"
# Frame index is encoded in 8 blocks (bit k = block k) across the top edge, so every decoded frame names its source frame.
# Audio: a 1 kHz beep at the start of every second (source audio must NOT appear in exports).
for fps in 24 30; do
  ffmpeg -v error -y -f lavfi -i "testsrc2=s=640x360:r=$fps:d=6" \
    -f lavfi -i "aevalsrc=if(lt(mod(t\,1)\,0.1)\,sin(2*PI*1000*t)*0.5\,0):s=48000:d=6" \
    -filter_complex "[0:v]geq=r='if(lt(Y\,48)*lt(X\,384)\,255*mod(floor(N/pow(2\,floor(X/48))/1)\,2)\,r(X\,Y))':g='if(lt(Y\,48)*lt(X\,384)\,255*mod(floor(N/pow(2\,floor(X/48))/1)\,2)\,g(X\,Y))':b='if(lt(Y\,48)*lt(X\,384)\,0\,b(X\,Y))'[v]" \
    -map "[v]" -map 1:a -c:v libx264 -preset veryfast -crf 16 -pix_fmt yuv420p -c:a aac -b:a 128k "marker$fps.mp4"
done
# All-intra derivative of the 24 fps marker (comparison only).
ffmpeg -v error -y -i marker24.mp4 -c:v libx264 -preset veryfast -crf 16 -pix_fmt yuv420p -g 1 -an intra24.mp4
# Variable frame rate: frames 3, 10, 17, ... dropped, so timestamps are irregular.
ffmpeg -v error -y -i marker30.mp4 -vf "select='not(eq(mod(n\,7)\,3))'" -fps_mode passthrough -c:v libx264 -crf 16 -pix_fmt yuv420p -an vfr30.mp4
# Still picture and a voice-track stand-in with a beep at 0.5 s to 0.7 s.
ffmpeg -v error -y -f lavfi -i "color=c=red:s=1280x720" -frames:v 1 red.png
ffmpeg -v error -y -f lavfi -i "aevalsrc=if(between(t\,0.5\,0.7)\,sin(2*PI*1000*t)*0.5\,0):s=48000:d=1.5" -c:a pcm_s16le voice.wav
echo "fixtures written to $out"
