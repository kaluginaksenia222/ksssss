# Героиня без фона (RGBA webp) для нужных отрезков: python3 -I cutouts.py <source.mp4> <mask> <out> "0-3.9,28.9-36.4,41.3-44.5"
import sys, os, cv2, numpy as np
src, mdir, out, ranges = sys.argv[1:5]
rs = [tuple(map(float, r.split('-'))) for r in ranges.split(',')]
os.makedirs(out, exist_ok=True)
cap = cv2.VideoCapture(src); i = 0
while True:
    ok, fr = cap.read()
    if not ok: break
    t = i / 30
    if any(a <= t <= b for a, b in rs):
        m = cv2.imread(f"{mdir}/m_{i:04d}.png", cv2.IMREAD_UNCHANGED)[:, :, 3]
        cv2.imwrite(f"{out}/c_{i:04d}.webp", np.dstack([fr, m]), [cv2.IMWRITE_WEBP_QUALITY, 90])
    i += 1
