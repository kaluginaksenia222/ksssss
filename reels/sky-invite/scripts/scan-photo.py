"""«Скан» пригласительного по двум фото заказчицы (src-media/card/{front,back}.png).
Кусок сайта под пальцем на обороте берётся из скана по видео (scan-card.py → back-from-video.png).
python3 scripts/scan-photo.py public → card-front.png, card-back.png"""
import cv2, sys, numpy as np
out = sys.argv[1]; W, H = 2100, 1400; D = "src-media/card/"
K = 1320 / 921
Q = {"front": [(147.9, 661.9), (759, 686.3), (739.8, 1079.1), (145.6, 1064.7)],
     "back": [(231.9, 657.2), (886.1, 811.1), (764.2, 1249.5), (139.4, 1077)]}
blur = lambda x, s: cv2.GaussianBlur(x, (0, 0), s)
def flat(n):
    im = cv2.imread(f"{D}{n}.png")
    M = cv2.getPerspectiveTransform(np.float32(Q[n]) * K, np.float32([[0, 0], [W, 0], [W, H], [0, H]]))
    return cv2.cvtColor(cv2.warpPerspective(im, M, (W, H), flags=cv2.INTER_CUBIC), cv2.COLOR_BGR2GRAY).astype(np.float32)
def box(m, x0, y0, x1, y1, v): m[int(y0 * H):int(y1 * H), int(x0 * W):int(x1 * W)] = v
def ink(g, keep, lo, hi, s):
    bg = cv2.medianBlur(cv2.resize(g, (W // 8, H // 8), interpolation=cv2.INTER_AREA).astype(np.uint8), 61)
    d = (blur(g, s) - cv2.resize(bg, (W, H)).astype(np.float32)) * keep
    top = blur(cv2.dilate(d, np.ones((61, 61))), 40)            # местная яркость букв
    return np.clip((d / np.maximum(top, 12) - lo) / (hi - lo), 0, 1), top
def save(a, n, c0, c1, rel=0):
    d = (np.linspace(0, 1, W)[None, :] * .6 + np.linspace(0, 1, H)[:, None] * .4)[..., None]
    card = np.array(c0) * (1 - d) + np.array(c1) * d + np.random.default_rng(1).normal(0, 1, (H, W, 1))
    if not np.isscalar(rel): card = card + rel[..., None]
    gold = np.array((178, 224, 240)) * (1 - d) + np.array((150, 200, 222)) * d
    a = a[..., None]; r = 10; m = np.zeros((H, W), np.uint8)
    cv2.rectangle(m, (r, 0), (W - r, H), 255, -1); cv2.rectangle(m, (0, r), (W, H - r), 255, -1)
    for p in ((r, r), (W - r, r), (r, H - r), (W - r, H - r)): cv2.circle(m, p, r, 255, -1, cv2.LINE_AA)
    cv2.imwrite(f"{out}/card-{n}.png", np.dstack([np.clip(card * (1 - a) + gold * a, 0, 255).astype(np.uint8), m]))

g = flat("front"); keep = np.zeros((H, W), np.float32)
box(keep, .12, .36, .89, .61, 1); box(keep, .55, .5, .62, 1, 1)
a, _ = ink(g, keep, .22, .78, 1.2)
y = int(.965 * H); a[y:] = a[y - 1]                              # ножка Y до самого края
save(a, "front", (36, 36, 33), (22, 22, 20))

g = flat("back"); keep = np.zeros((H, W), np.float32)
box(keep, .03, .295, .97, .835, 1); box(keep, .03, .835, .97, .945, 1)
box(keep, .39, .835, .55, 1, 0)                                  # палец
a, _ = ink(g, keep, .2, .78, .9)
v = cv2.resize(cv2.cvtColor(cv2.imread(D + "back-from-video.png"), cv2.COLOR_BGR2GRAY), (W, H), interpolation=cv2.INTER_CUBIC).astype(np.float32)
v = np.clip((blur(v, 1) - 60) / 110, 0, 1)
x0, x1, y0, y1 = int(.26 * W), int(.385 * W), int(.845 * H), int(.885 * H)   # совмещаем по видимой части строки
r = cv2.matchTemplate(v[y0 - 30:y1 + 30, x0 - 30:x1 + 30].astype(np.float32), a[y0:y1, x0:x1].astype(np.float32), cv2.TM_CCOEFF_NORMED)
_, c, _, (px, py) = cv2.minMaxLoc(r); print("стык строки:", round(c, 2), px - 30, py - 30)
v = np.roll(v, (30 - py, 30 - px), (0, 1))
s = np.s_[int(.84 * H):int(.905 * H), int(.39 * W):int(.55 * W)]; a[s] = v[s]
b = blur(g, 1.5); rel = np.clip((b - blur(b, 14)) * 3.2, -16, 16)  # настоящее тиснение с фото
m = np.zeros((H, W), np.float32); box(m, .22, .06, .80, .285, 1); rel *= blur(m, 12)
save(a, "back", (44, 38, 34), (28, 24, 22), rel)
