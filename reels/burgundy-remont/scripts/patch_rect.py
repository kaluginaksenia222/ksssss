# Вшитую в исходник картинку (прямоугольник) считаем частью героини — чтобы в стикере не было дыры.
# python3 -I patch_rect.py <source.mp4> <mask> <cut> <кадр_от> <кадр_до> x0 y0 x1 y1
import sys, cv2, numpy as np
src, mdir, cdir = sys.argv[1:4]; f0, f1, x0, y0, x1, y1 = map(int, sys.argv[4:10])
k = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (19, 19))
cap = cv2.VideoCapture(src); i = 0
while True:
    ok, fr = cap.read()
    if not ok or i > f1: break
    if i >= f0:
        m = cv2.imread(f"{mdir}/m_{i:04d}.png", cv2.IMREAD_UNCHANGED)
        a = m[:, :, 3].copy(); a[y0:y1, x0:x1] = 255
        hard = (a > 127).astype(np.uint8) * 255
        z = np.zeros_like(a)
        cv2.imwrite(f"{mdir}/m_{i:04d}.png", np.dstack([z, z, z, a]))
        cv2.imwrite(f"{mdir}/o_{i:04d}.png", np.dstack([z, z, z, cv2.GaussianBlur(cv2.dilate(hard, k), (5, 5), 0)]))
        cv2.imwrite(f"{cdir}/c_{i:04d}.webp", np.dstack([fr, a]), [cv2.IMWRITE_WEBP_QUALITY, 90])
    i += 1
