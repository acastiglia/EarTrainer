#!/usr/bin/env bash
# Rebuilds web/public/samples/piano/*.m4a from the Salamander Grand Piano SF2 release
# (Alexander Holm, CC BY 3.0; SF2 assembled by FreePats):
# https://freepats.zenvoid.org/Piano/acoustic-grand-piano.html
#
# Usage: scripts/make-piano-samples.sh <path to SalamanderGrandPiano-V3+20200602.sf2>
# Needs python3 and ffmpeg. The SF2 is 1.2 GB unpacked; it is not kept in the repo.
#
# For each note, every minor third from A2 to C7, it takes velocity layer 10 of 16,
# mixes the two microphones to mono, starts 5 ms before the onset, keeps 4 s with a
# 0.8 s fade-out, peaks it at 0.89 and encodes 80 kbit/s AAC at 48 kHz.
set -euo pipefail
sf2="$1"
out="$(cd "$(dirname "$0")/.." && pwd)/web/public/samples/piano"
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
layer=10
notes=(A2 C3 D#3 F#3 A3 C4 D#4 F#4 A4 C5 D#5 F#5 A5 C6 D#6 F#6 A6 C7)

python3 -I - "$sf2" "$work" "$layer" "${notes[@]}" <<'PY'
import array, struct, sys, wave
path, work, layer, *notes = sys.argv[1:]
f = open(path, "rb")

def chunks(start, end):
    while start < end:
        f.seek(start)
        cid, size = struct.unpack("<4sI", f.read(8))
        yield cid, start + 8, size
        start += 8 + size + (size & 1)

f.seek(0)
_, riff_size, _ = struct.unpack("<4sI4s", f.read(12))
found = {}
for _, offset, size in chunks(12, 8 + riff_size):
    for cid, sub_offset, sub_size in chunks(offset + 4, offset + size):
        found[cid] = (sub_offset, sub_size)

smpl = found[b"smpl"][0]
shdr_offset, shdr_size = found[b"shdr"]
f.seek(shdr_offset)
shdr = f.read(shdr_size)
headers = {}
for i in range(shdr_size // 46):
    name, start, end = struct.unpack("<20sII", shdr[i * 46:i * 46 + 28])
    headers[name.rstrip(b"\0").decode()] = (start, end)

for note in notes:
    channels = []
    for side in "LR":
        start, end = headers[f"{note}v{layer}_{side}"]
        f.seek(smpl + 2 * start)
        samples = array.array("h")
        samples.frombytes(f.read(2 * (end - start)))
        channels.append(samples)
    length = min(len(c) for c in channels)
    mono = array.array("h", ((channels[0][i] + channels[1][i]) // 2 for i in range(length)))
    onset = next(i for i, v in enumerate(mono) if abs(v) > 300)
    peak = max(abs(v) for v in mono[:48000 * 4])
    with wave.open(f"{work}/{note}.wav", "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(48000)
        w.writeframes(mono.tobytes())
    with open(f"{work}/{note}.txt", "w") as info:
        info.write(f"{max(0, onset - 240) / 48000} {0.89 * 32767 / peak}\n")
PY

mkdir -p "$out"
for note in "${notes[@]}"; do
  read -r start gain < "$work/$note.txt"
  ffmpeg -hide_banner -loglevel error -y -i "$work/$note.wav" \
    -af "atrim=start=$start:duration=4,asetpts=PTS-STARTPTS,afade=t=out:st=3.2:d=0.8,volume=$gain" \
    -ar 48000 -ac 1 -c:a aac -b:a 80k "$out/${note/\#/s}.m4a"
done
