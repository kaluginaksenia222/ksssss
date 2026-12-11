"""Фото-обработка рендера: мягкая хроматика по краям, виньетка, зерно,
лёгкое ореольное свечение светлых мест. python3 photo_finish.py in.png out.png [--grain 0.018]"""
import sys, numpy as np, cv2
a = [x for x in sys.argv[1:] if not x.startswith("--")]
g = float(sys.argv[sys.argv.index("--grain") + 1]) if "--grain" in sys.argv else 0.018
im = cv2.imread(a[0]).astype(np.float32) / 255
h, w = im.shape[:2]
# свечение светлых мест
hi = np.clip(im - 0.75, 0, 1)
im = im + cv2.GaussianBlur(hi, (0, 0), w / 150) * 0.35
# хроматическая аберрация (по краям ~0.6 px)
def scale(ch, s):
    M = cv2.getRotationMatrix2D((w / 2, h / 2), 0, s)
    return cv2.warpAffine(ch, M, (w, h), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT)
b, gch, r = cv2.split(im)
im = cv2.merge([scale(b, 1 - 0.0007), gch, scale(r, 1 + 0.0007)])
# виньетка
yy, xx = np.mgrid[0:h, 0:w]
d = ((xx - w / 2) / (w / 2)) ** 2 + ((yy - h / 2) / (h / 2)) ** 2
im *= (1 - 0.18 * np.clip(d / 2, 0, 1) ** 1.4)[..., None]
# зерно (сильнее в тенях)
rng = np.random.default_rng(1)
n = rng.normal(0, 1, (h, w)).astype(np.float32)
n = cv2.GaussianBlur(n, (0, 0), 0.7)
lum = im.mean(2)
im += (n * g * (1.3 - lum))[..., None]
cv2.imwrite(a[1], np.clip(im * 255, 0, 255).astype(np.uint8), [cv2.IMWRITE_JPEG_QUALITY, 95])
print("saved", a[1])
