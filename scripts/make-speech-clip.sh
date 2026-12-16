#!/usr/bin/env bash
# Builds a pretend phone clip of two voices talking over noise, for testing speech to text.
# The voices are synthetic (espeak-ng), so there is no real child in it.
# Needs ffmpeg and espeak-ng. espeak-ng is a test tool only and is never shipped.
# Usage: ./make-speech-clip.sh [output folder]
# Writes speech.mp4 and lines.json (each line's text and start time in seconds).
set -euo pipefail
out="${1:-fake-speech}"
[ -e "$out" ] && { echo "$out already exists. Delete it or choose another name." >&2; exit 1; }
mkdir -p "$out"
tmp="$(mktemp -d)"; trap 'rm -rf "$tmp"' EXIT

lines=(
  "Hello! Welcome to our film about the missing teddy bear."
  "Where did he go? Let's look under the slide."
  "Look, there are footprints in the sand!"
  "Found him! He was hiding behind the big tree."
  "The end. Thanks for watching!"
)
voices=("en-us+f3" "en-gb+m3" "en-us+f3" "en-gb+m3" "en-us+f3")
pitch=(75 65 75 65 75)

t=1.0; inputs=(); filters=""; json="["
for i in "${!lines[@]}"; do
  espeak-ng -v "${voices[$i]}" -p "${pitch[$i]}" -s 150 -w "$tmp/$i.wav" "${lines[$i]}"
  len="$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$tmp/$i.wav")"
  inputs+=(-i "$tmp/$i.wav")
  ms="$(awk -v t="$t" 'BEGIN{printf "%d", t*1000}')"
  filters+="[$i:a]aresample=48000,adelay=${ms}|${ms}[v$i];"
  [ "$i" -gt 0 ] && json+=","
  json+="{\"text\":\"${lines[$i]}\",\"start\":$t,\"end\":$(awk -v t="$t" -v l="$len" 'BEGIN{printf "%.2f", t+l}')}"
  t="$(awk -v t="$t" -v l="$len" 'BEGIN{printf "%.2f", t+l+1.2}')"
done
json+="]"
total="$(awk -v t="$t" 'BEGIN{printf "%.2f", t+0.5}')"
n="${#lines[@]}"

# Voices, plus pink noise and a low hum, like wind and a busy park.
mix=""; for i in $(seq 0 $((n - 1))); do mix+="[v$i]"; done
ffmpeg -nostdin -v error "${inputs[@]}" \
  -f lavfi -i "anoisesrc=color=pink:amplitude=0.08:sample_rate=48000:duration=$total" \
  -f lavfi -i "sine=frequency=110:sample_rate=48000:duration=$total" \
  -f lavfi -i "smptehdbars=size=1280x720:rate=30:duration=$total" \
  -filter_complex "${filters}${mix}amix=inputs=$n:normalize=0,apad[voices];[$n:a]volume=1[noise];[$((n+1)):a]volume=0.03[hum];[voices][noise][hum]amix=inputs=3:duration=shortest:normalize=0,aformat=channel_layouts=stereo[a]" \
  -map "$((n + 2)):v" -map "[a]" -t "$total" \
  -c:v libx264 -preset veryfast -crf 28 -pix_fmt yuv420p -c:a aac -b:a 128k -movflags +faststart "$out/speech.mp4"
echo "$json" > "$out/lines.json"
echo "Made $out/speech.mp4 (${total} s)"
