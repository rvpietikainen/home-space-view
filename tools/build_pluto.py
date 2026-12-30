import sys, numpy as np, base64
from PIL import Image, ImageFilter
a = np.asarray(Image.open(sys.argv[1]).convert("L"), dtype=np.float32)
H, W = a.shape
a = np.roll(a, W // 2, axis=1)          # 0..360 -> -180..180 (0 deg in the middle, as the Trek maps)
valid = a > 8
last = np.array([np.where(valid[:, c])[0].max() for c in range(W)])
edge = int(np.median(last)); print("edge row", edge, "lat", 90 - edge / H * 180)
mean = a[valid].mean()
rng = np.random.default_rng(7)
noise = np.asarray(Image.fromarray((rng.random((H, W)) * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(3)), dtype=np.float32)
out = a.copy()
refs = np.array([a[max(0, last[c] - 18):last[c] - 4, c].mean() for c in range(W)])
k = 41; refs = np.convolve(np.concatenate([refs[-k:], refs, refs[:k]]), np.ones(k) / k, mode="same")[k:-k]   # smooth along the edge (wraps)
lasts = np.convolve(np.concatenate([last[-k:], last, last[:k]]).astype(float), np.ones(k) / k, mode="same")[k:-k]
for c in range(W):
    L0 = int(min(last[c], lasts[c])) - 10
    for r in range(L0, H):
        t = min(1, (r - L0) / 55); t = t * t * (3 - 2 * t)
        v = refs[c] * (1 - t) + mean * 0.92 * t + (noise[r, c] - 128) * 0.25 * t
        w = 1 if r >= last[c] - 2 else (r - L0) / max(1, last[c] - 2 - L0)  # keep real pixels near the ragged edge, fade them out
        out[r, c] = a[r, c] * (1 - w) + v * w
out = np.clip(out, 0, 255).astype(np.uint8)
Image.fromarray(out).save(sys.argv[2], quality=82, optimize=True)
b = open(sys.argv[2], "rb").read(); print("bytes", len(b))
open(sys.argv[3], "w").write("/* Pluto: New Horizons LORRI/MVIC global mosaic, 300 m/px (NASA/JHUAPL/SwRI; USGS Astrogeology, July 2017), reduced to 1024x512, grey;\n * longitude 0 in the middle; south of about %d deg S Pluto was in darkness during the flyby and is filled with a neutral tone (tools/build_pluto.py) */\nconst PLUTO_MAP = \"data:image/jpeg;base64,%s\";\nconst PLUTO_EDGE = %d;\n" % (round(-(90 - edge / H * 180)), base64.b64encode(b).decode(), round(90 - edge / H * 180)))
