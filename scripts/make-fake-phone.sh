#!/usr/bin/env bash
# Builds pretend phone clips for testing (backlog B7): portrait video stored sideways with a
# rotation flag (as phones do), a variable frame rate, and odd sound. Needs ffmpeg with drawtext
# and libx264. Usage: ./make-fake-phone.sh [output folder]
# Pictures only: no people. Each upright picture has a RED bar along its top and a BLUE bar along
# its bottom, so a test can tell which way up it was shown.
set -euo pipefail
out="${1:-fake-phone}"
[ -e "$out" ] && { echo "$out already exists. Delete it or choose another name." >&2; exit 1; }
mkdir -p "$out"
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
font=""
[ -f /c/Windows/Fonts/arial.ttf ] && font="fontfile='C\:/Windows/Fonts/arial.ttf':"

# An upright picture, w x h, with red at the top, blue at the bottom, a label, and a white
# square that flashes with each beep (once a second) for checking sync.
upright() { # <w> <h> <label>
  local fs=$(( ($1 < $2 ? $1 : $2) / 12 ))
  echo "drawbox=x=0:y=0:w=iw:h=ih*0.12:color=red:t=fill,drawbox=x=0:y=ih*0.88:w=iw:h=ih*0.12:color=blue:t=fill,drawbox=x=iw/2-$fs:y=ih*0.2:w=$((fs*2)):h=$((fs*2)):color=white:t=fill:enable='lt(mod(t,1),0.1)',drawtext=${font}text='$3':fontsize=$fs:fontcolor=white:box=1:boxcolor=black@0.7:boxborderw=10:x=(w-tw)/2:y=h*0.45,drawtext=${font}text='%{pts\:hms}':fontsize=$fs:fontcolor=white:box=1:boxcolor=black@0.7:boxborderw=10:x=(w-tw)/2:y=h*0.6"
}
beep() { # <rate> <channels>
  echo "aevalsrc=0.4*sin(2*PI*440*t)*lt(mod(t\,1)\,0.1):s=$1:c=$2"
}

# Sets a display rotation (counter-clockwise degrees) without re-encoding. ffmpeg 7 and later
# use -display_rotation; older ones (Ubuntu's 6.1 in CI) still honour the rotate tag.
rotate() { # <in> <out> <degrees>
  if ffmpeg -hide_banner -h full 2>/dev/null | grep -q -- "-display_rotation"; then
    ffmpeg -nostdin -v error -display_rotation:v:0 "$3" -i "$1" -c copy -movflags +faststart "$2"
  else
    ffmpeg -nostdin -v error -i "$1" -c copy -metadata:s:v:0 rotate="$(( (360 - $3) % 360 ))" -movflags +faststart "$2"
  fi
  local got
  got="$(ffprobe -v error -select_streams v:0 -show_entries stream_side_data=rotation -of csv=p=0 "$2" | tr -d '[:space:]')"
  [ -n "$got" ] || { echo "Couldn't set a rotation on $2" >&2; exit 1; }
}

# 1 and 2: portrait clips (720 x 1280 upright) stored sideways (1280 x 720), as phones store them.
# transpose=1 turns the picture a quarter clockwise, so it must be shown turned a quarter back
# (counter-clockwise 90). transpose=2 is the other way (counter-clockwise 270, i.e. -90).
for spec in "1 90 portrait-a" "2 270 portrait-b"; do
  set -- $spec
  ffmpeg -nostdin -v error -f lavfi -i "testsrc2=size=720x1280:rate=30" -f lavfi -i "$(beep 48000 2)" -t 4 \
    -vf "$(upright 720 1280 "Phone $3"),transpose=$1" -c:v libx264 -preset veryfast -crf 26 -pix_fmt yuv420p \
    -c:a aac -b:a 96k -ac 2 "$tmp/$3.mp4"
  rotate "$tmp/$3.mp4" "$out/$3.mp4" "$2"
  echo "$3.mp4  portrait, stored sideways, rotation $2"
done

# 3: a variable frame rate: 30 frames a second for 3 seconds, then 60 for 3 seconds.
# Mono 44.1 kHz sound.
ffmpeg -nostdin -v error -f lavfi -i "testsrc2=size=1280x720:rate=60" -f lavfi -i "$(beep 44100 1)" -t 6 \
  -vf "select='if(lt(t\,3)\,not(mod(n\,2))\,1)',$(upright 1280 720 'Phone VFR 30 then 60')" -fps_mode vfr \
  -c:v libx264 -preset veryfast -crf 26 -pix_fmt yuv420p -c:a aac -b:a 96k -ac 1 -movflags +faststart "$out/vfr.mp4"
echo "vfr.mp4  30 then 60 frames a second"

# 4: no sound at all.
ffmpeg -nostdin -v error -f lavfi -i "testsrc2=size=1280x720:rate=30" -t 3 \
  -vf "$(upright 1280 720 'Phone no sound')" -c:v libx264 -preset veryfast -crf 26 -pix_fmt yuv420p -an -movflags +faststart "$out/no-sound.mp4"
echo "no-sound.mp4  no sound track"
# 5: HEVC, as iPhones record by default. Only made if this ffmpeg has an HEVC encoder.
if ffmpeg -hide_banner -encoders 2>/dev/null | grep -q libx265; then
  ffmpeg -nostdin -v error -f lavfi -i "testsrc2=size=1280x720:rate=30" -f lavfi -i "$(beep 48000 2)" -t 3     -vf "$(upright 1280 720 'Phone HEVC')" -c:v libx265 -preset veryfast -crf 30 -tag:v hvc1 -pix_fmt yuv420p -x265-params log-level=error     -c:a aac -b:a 96k -ac 2 -movflags +faststart "$out/hevc.mp4"
  echo "hevc.mp4  HEVC"
fi
echo "Done: $out"
