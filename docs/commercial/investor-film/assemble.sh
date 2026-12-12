#!/bin/bash
# Assembles the investor film: 7 animated shots + Arabic titles + narration + score + end card.
# Usage: ./assemble.sh   (expects clips/c1..c7.mp4, vo/, titles/, out/music.mp3)
set -euo pipefail
cd "$(dirname "$0")"

D=(10 11 9 11 9 11 12)          # shot lengths, seconds
VO=(v1 v2 v3 v4 v5b v6 v7)      # narration take per shot
LEAD=(1.0 0.7 0.9 0.9 0.4 0.6 1.0)  # silence before the line inside its shot
END=5                            # end card length
FPS=24

mkdir -p out/parts
for i in 1 2 3 4 5 6 7; do
  d=${D[$((i-1))]}
  fo=$(echo "$d - 0.9" | bc)
  extra=""
  [ "$i" = 1 ] && extra=",fade=in:st=0:d=0.8"
  [ "$i" = 7 ] && extra=",fade=out:st=$(echo "$d - 0.6" | bc):d=0.6:color=white"
  ffmpeg -v error -y -i "clips/c$i.mp4" -loop 1 -t "$d" -i "titles/t$i.png" -filter_complex \
    "[0:v]scale=1920:1080:force_original_aspect_ratio=increase,crop=1920:1080,fps=$FPS,tpad=stop_mode=clone:stop_duration=2,trim=duration=$d,setpts=PTS-STARTPTS[v];\
     [1:v]format=rgba,fade=in:st=0.6:d=0.7:alpha=1,fade=out:st=$fo:d=0.6:alpha=1[t];\
     [v][t]overlay=shortest=1,format=yuv420p$extra[o]" \
    -map "[o]" -an -r $FPS -c:v libx264 -crf 16 -preset medium "out/parts/p$i.mp4"
done

ffmpeg -v error -y -loop 1 -t $END -i titles/end.png -vf "fps=$FPS,format=yuv420p,fade=in:st=0:d=0.6:color=white,fade=out:st=$(echo "$END - 0.5" | bc):d=0.5" \
  -an -r $FPS -c:v libx264 -crf 16 -preset medium out/parts/p8.mp4

: > out/parts/list.txt
for i in 1 2 3 4 5 6 7 8; do echo "file 'p$i.mp4'" >> out/parts/list.txt; done
ffmpeg -v error -y -f concat -safe 0 -i out/parts/list.txt -c copy out/picture.mp4

# audio: narration lines placed at shot start + lead, score underneath
inputs=(); filt=""; mix=""; t=0
for i in 1 2 3 4 5 6 7; do
  inputs+=(-i "vo/${VO[$((i-1))]}.mp3")
  ms=$(echo "($t + ${LEAD[$((i-1))]}) * 1000 / 1" | bc)
  filt+="[$((i-1)):a]aresample=48000,adelay=${ms}:all=1[a$i];"
  mix+="[a$i]"
  t=$((t + ${D[$((i-1))]}))
done
TOTAL=$((t + END))
ffmpeg -v error -y "${inputs[@]}" -i out/music.mp3 -filter_complex \
  "${filt}${mix}amix=inputs=7:normalize=0,apad=whole_dur=$TOTAL,asplit[vo][sc];\
   [7:a]aresample=48000,volume=0.55,afade=in:st=0:d=1.2,afade=out:st=$(echo "$TOTAL - 2.5" | bc):d=2.5[m];\
   [m][sc]sidechaincompress=threshold=0.03:ratio=6:attack=40:release=600[md];\
   [vo][md]amix=inputs=2:normalize=0,atrim=duration=$TOTAL,loudnorm=I=-15:TP=-1.5:LRA=11[o]" \
  -map "[o]" -c:a aac -b:a 256k -ar 48000 out/audio.m4a

ffmpeg -v error -y -i out/picture.mp4 -i out/audio.m4a -c:v copy -c:a copy -shortest -movflags +faststart out/tanfeeth-investor-film-ar.mp4
ffprobe -v error -show_entries format=duration,size -of csv=p=0 out/tanfeeth-investor-film-ar.mp4
