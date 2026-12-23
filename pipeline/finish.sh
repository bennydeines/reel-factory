#!/bin/bash
# finish.sh WORK [cover time] [exposures per picture, default 10] : waits for a running render of WORK, resumes it if it stopped early, then sfx, mux, cover, verify. Run it in the background.
cd "$(dirname "$0")/.." || exit 1; W=$1; T=${2:-1.5}; N=${3:-10}; V=$W/out/video_noaudio.mp4
running(){ for p in $(pgrep -f "node .*render.mjs --timeline"); do [ "$(readlink -f /proc/$p/cwd)" = "$(readlink -f $W)" ] || [ "$(readlink -f /proc/$p/cwd)" = "$(readlink -f $W/anim)" ] && return 0; done; return 1; }
for try in 1 2 3; do
  while running; do sleep 10; done
  [ -s "$V" ] && grep -q "^done" $W/out/render.log && break
  echo "render stopped early, resuming ($try)"; (cd $W && node anim/render.mjs --timeline anim/timeline.json --out out/video_noaudio.mp4 --n $N --workers 3 > out/render.log 2>&1)
done
grep -q "^done" $W/out/render.log || { tail -5 $W/out/render.log; echo "RENDER FAILED"; exit 1; }
tail -1 $W/out/render.log
python3 pipeline/reel.py sfx $W && python3 pipeline/reel.py mux $W && python3 pipeline/reel.py cover $W --t $T && python3 pipeline/reel.py verify $W
