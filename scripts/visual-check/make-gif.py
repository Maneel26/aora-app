"""Turn a cdp.mjs `record()` frame folder into a GIF, cropped to a region, timed from real timestamps.
Usage: python3 scripts/visual-check/make-gif.py <frames-dir> <out.gif> [x y w h] [scale]
"""
import json, os, sys
from PIL import Image

src, out = sys.argv[1], sys.argv[2]
box = tuple(int(v) for v in sys.argv[3:7]) if len(sys.argv) >= 7 else None
scale = float(sys.argv[7]) if len(sys.argv) >= 8 else 1.0
times = json.load(open(os.path.join(src, "frames.json")))
names = sorted(n for n in os.listdir(src) if n.endswith(".png"))
frames = []
for n in names:
    im = Image.open(os.path.join(src, n)).convert("RGB")
    if box:
        x, y, w, h = box
        im = im.crop((x, y, x + w, y + h))
    if scale != 1.0:
        im = im.resize((int(im.width * scale), int(im.height * scale)), Image.LANCZOS)
    frames.append(im)
if not frames:
    sys.exit("no frames")
# Frame i is shown until frame i+1 arrived; hold the last frame for a second.
durations = [max(20, int((times[i + 1] - times[i]) * 1000)) for i in range(len(times) - 1)] + [1000]
frames[0].save(out, save_all=True, append_images=frames[1:], duration=durations, loop=0, optimize=True)
print(out, len(frames), "frames", sum(durations), "ms")
