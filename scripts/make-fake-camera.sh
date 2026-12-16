#!/usr/bin/env bash
# Builds a pretend Camp Snap CS-8 memory card for testing import and editing.
# Needs ffmpeg with drawtext and libx264. Usage: ./make-fake-camera.sh [output folder]
# The folder layout and file names are GUESSES. Update them once the real camera has been checked.
set -euo pipefail
out="${1:-fake-cs8}"
[ -e "$out" ] && { echo "$out already exists. Delete it or choose another name." >&2; exit 1; }
dir="$out/DCIM/100MEDIA"
mkdir -p "$dir"
n=0

# clip <label> <width> <height> <fps> <seconds> <extra video filter> <picture source>
clip() {
  n=$((n + 1))
  local f; f="$dir/$(printf 'MOV_%04d.MP4' "$n")"
  local short=$(( $2 < $3 ? $2 : $3 )) ; local fs=$(( short / 16 ))
  # A white square flashes as each beep sounds, once a second, for checking sync.
  ffmpeg -nostdin -v error \
    -f lavfi -i "$7=size=$2x$3:rate=$4" \
    -f lavfi -i "aevalsrc=0.4*sin(2*PI*$((330 + n * 40))*t)*lt(mod(t\,1)\,0.1):s=48000:c=mono" \
    -t "$5" -map 0:v -map 1:a \
    -vf "$6,drawbox=x=iw-$((fs*3)):y=$fs:w=$((fs*2)):h=$((fs*2)):color=white:t=fill:enable='lt(mod(t,1),0.1)',drawtext=text='Clip $n  $1':fontsize=$fs:fontcolor=white:box=1:boxcolor=black@0.7:boxborderw=12:x=(w-tw)/2:y=h*0.42,drawtext=text='%{pts\:hms}  frame %{n}':fontsize=$fs:fontcolor=white:box=1:boxcolor=black@0.7:boxborderw=12:x=(w-tw)/2:y=h*0.54" \
    -c:v libx264 -preset veryfast -crf 24 -pix_fmt yuv420p -r "$4" \
    -c:a aac -b:a 96k -ac 1 -movflags +faststart -metadata creation_time="${DATE:-2026-12-19T10:$(printf %02d "$n"):00Z}" "$f"
  echo "$(basename "$f")  $1"
}

bw="hue=s=0"
vintage="eq=saturation=0.6:contrast=0.9,colorbalance=rs=0.15:bs=-0.15"
clip "Standard 16x9"        1920 1080 30 8   null       testsrc2
clip "Standard 9x16"        1080 1920 30 6   null       testsrc2
clip "Standard 4x3"         1440 1080 30 6   null       testsrc2
clip "Standard 1x1"         1080 1080 30 6   null       testsrc2
clip "Vintage 4x3"          1440 1080 30 5   "$vintage" smptehdbars
clip "Black and white 4x3"  1440 1080 30 5   "$bw"      smptehdbars
clip "Analog 18 fps 4x3"    1440 1080 18 10  "$vintage" testsrc2
clip "Large 4x3"            2880 2144 30 4   null       testsrc2
clip "Oops 4x3"             1440 1080 30 0.4 null       testsrc2
DATE=1970-01-01T00:00:00Z clip "Nonsense date 4x3" 1440 1080 30 4 null testsrc2

# Things the importer must cope with
cp "$dir/MOV_0003.MP4" "$dir/MOV_0011.MP4"                           # same footage, different name
tail -c 200000 "$dir/MOV_0001.MP4" > "$dir/MOV_0012.MP4"             # index missing, can't be opened
: > "$dir/MOV_0013.MP4"                                             # empty file
head -c 1500000 "$dir/MOV_0002.MP4" > "$dir/MOV_0014.MP4"            # cut off, only the start plays
head -c 4096 /dev/zero > "$dir/._MOV_0001.MP4"                       # Mac hidden file
mkdir -p "$out/.Trashes"; cp "$dir/MOV_0009.MP4" "$out/.Trashes/OLD.MP4"
echo "not a video" > "$out/README.TXT"
# A second folder reusing a file name for different footage, as after wiping a card
mkdir -p "$out/DCIM/101MEDIA"; cp "$dir/MOV_0006.MP4" "$out/DCIM/101MEDIA/MOV_0001.MP4"
touch -t 197001010000 "$dir/MOV_0010.MP4"
echo "Done: $out"
