"""«Скан» пригласительного из видео: десятки кадров совмещаются и складываются,
шум уходит, буквы становятся чётче. Пальцы не попадают: их закрывают другие кадры
(на лицевой стороне углы под пальцами — просто цвет карточки).
python3 scripts/scan-card.py <куда> → card-front.png, card-back.png (прозрачные углы)"""
import cv2, sys, numpy as np
out = sys.argv[1]
W, H = 1480, 1050
FRONT = list(np.arange(28.4, 32.4, .06))
BACK = list(np.arange(37.62, 38.7, .06)) + list(np.arange(32.5, 35.06, .06))
V = cv2.VideoCapture("src-media/source.mov")
def frame(t):
    V.set(cv2.CAP_PROP_POS_FRAMES, round(t * 50))
    return V.read()[1]
box = np.float32([[0, 0], [W, 0], [W, H], [0, H]])
gray = lambda f: cv2.cvtColor(f, cv2.COLOR_BGR2GRAY)
clahe = cv2.createCLAHE(6, (8, 8))
def ecc(ref, img, mask=None):
    M = np.eye(3, dtype=np.float32)
    a, b = (cv2.GaussianBlur(x, (0, 0), 2).astype(np.float32) for x in (ref, img))
    try:
        c, M = cv2.findTransformECC(a, b, M, cv2.MOTION_HOMOGRAPHY, (3, 40, 1e-5), mask, 1)
        return c, M
    except cv2.error:
        return 0, None
def smooth(x, a, b): return np.clip((x - a) / (b - a), 0, 1)
def finish(alpha, name, top, bot, ink0, ink1, relief=None):
    y = np.linspace(0, 1, H)[:, None, None]; x = np.linspace(0, 1, W)[None, :, None]
    d = (x * .6 + y * .4)
    card = np.array(top) * (1 - d) + np.array(bot) * d
    card = card + np.random.default_rng(1).normal(0, 1.2, (H, W, 1))
    if relief is not None: card = card + relief[..., None]
    ink = np.array(ink0) * (1 - d) + np.array(ink1) * d
    a = alpha[..., None]
    img = np.clip(card * (1 - a) + ink * a, 0, 255).astype(np.uint8)
    m = np.zeros((H, W), np.uint8); r = 7
    cv2.rectangle(m, (r, 0), (W - r, H), 255, -1); cv2.rectangle(m, (0, r), (W, H - r), 255, -1)
    for p in ((r, r), (W - r, r), (r, H - r), (W - r, H - r)): cv2.circle(m, p, r, 255, -1, cv2.LINE_AA)
    cv2.imwrite(f"{out}/{name}.png", np.dstack([img, m]))

# ── Лицевая ──
q = np.float32([[143, 216], [1114, 138], [1152, 829], [157, 907]]) / 3 + [260, 1440]
Q0 = cv2.getPerspectiveTransform(q.astype(np.float32), box)
ref = gray(cv2.warpPerspective(frame(30.36), Q0, (W, H), flags=cv2.INTER_CUBIC))
roi = np.zeros((H, W), np.uint8); roi[380:960, 150:1330] = 255
acc = np.zeros((H, W)); n = 0
sift = cv2.SIFT_create(3000)
def homog(kr, dr, im, off, need):
    k, d = sift.detectAndCompute(clahe.apply(im), None)
    if d is None: return None
    g = [a for a, b in cv2.BFMatcher().knnMatch(d, dr, k=2) if a.distance < .75 * b.distance]
    if len(g) < need: return None
    M, inl = cv2.findHomography(np.float32([np.add(k[a.queryIdx].pt, off) for a in g]), np.float32([kr[a.trainIdx].pt for a in g]), cv2.RANSAC, 4)
    return M if M is not None and inl.sum() >= need else None
kr, dr = sift.detectAndCompute(clahe.apply(ref), roi)
for t in FRONT:
    g = gray(frame(t))
    M = homog(kr, dr, g[1350:1850, 150:850], (150, 1350), 12)
    if M is None: continue
    w = cv2.warpPerspective(g, M, (W, H), flags=cv2.INTER_CUBIC)
    c, E = ecc(ref, w, roi)
    if E is None or c < .97: continue
    acc += cv2.warpPerspective(g, np.linalg.inv(E) @ M, (W, H), flags=cv2.INTER_CUBIC); n += 1
print("лицевая: кадров", n)
n0 = n
# ── Оборот ──
q = np.float32([[272, 647], [1037, 820], [910, 1342], [162, 1137]])
Q0 = cv2.getPerspectiveTransform(q, box)
ref = gray(cv2.warpPerspective(frame(37.62), Q0, (W, H), flags=cv2.INTER_CUBIC))
roi = np.zeros((H, W), np.uint8); roi[15:-15, 15:-15] = 255
kr, dr = sift.detectAndCompute(clahe.apply(ref), roi)
num = np.zeros((H, W)); den = np.zeros((H, W)); n = 0
K = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (81, 81))
for t in BACK:
    g = gray(frame(t))
    M = homog(kr, dr, g, (0, 0), 40)
    if M is None: continue
    w = cv2.warpPerspective(g, M, (W, H), flags=cv2.INTER_CUBIC, borderValue=255).astype(np.float32)
    low = cv2.morphologyEx(w, cv2.MORPH_OPEN, K)          # фон карточки без букв
    hp = w - low
    ok = cv2.erode((low < 75).astype(np.uint8), np.ones((41, 41)))   # не палец и не окно
    amp = cv2.GaussianBlur(cv2.dilate(hp, np.ones((45, 45))), (0, 0), 25)
    s = cv2.GaussianBlur(np.abs(cv2.Laplacian(hp, cv2.CV_32F)), (0, 0), 20)   # резкость
    k = ok * (amp > 22) * s * s
    num += k * hp / np.maximum(amp, 22); den += k; n += 1
print("оборот: кадров", n, "без данных", (den == 0).mean().round(3))

# ── Чистовая сборка ──
f = acc / n0
f = cv2.GaussianBlur(f, (0, 0), 1.5)
bg = np.median(f[600:800, 300:600]); hi = np.percentile(f[420:900, 180:1300], 98)
logo = smooth(f, bg + .42 * (hi - bg), bg + .60 * (hi - bg))
logo[:400] = 0; logo[:, :150] = 0; logo[:, 1330:] = 0
logo[950:] = logo[930:931]  # ножка Y до нижнего края; пальцы убраны
GOLD = (178, 224, 240), (150, 200, 222)
finish(logo, "card-front", (78, 88, 80), (56, 64, 58), *GOLD)

f = num / np.maximum(den, 1e-9)
f = f + 1.0 * (f - cv2.GaussianBlur(f, (0, 0), 3))
al = smooth(cv2.GaussianBlur(f, (0, 0), .8), .28, .72)
keep = np.zeros((H, W)); k = W / 1144
for x0, x1, y0, y1 in ((285, 865, 240, 328), (390, 760, 328, 362), (45, 220, 398, 450), (90, 175, 450, 488),
        (290, 860, 405, 455), (385, 725, 470, 565), (920, 1095, 398, 450), (928, 1095, 448, 485),
        (150, 995, 600, 655), (145, 610, 688, 750), (775, 995, 688, 750)):
    keep[int(y0 * k):int(y1 * k), int(x0 * k):int(x1 * k)] = 1
al *= keep
nn, lab, st, _ = cv2.connectedComponentsWithStats((al > .1).astype(np.uint8))
al[np.isin(lab, [i for i in range(1, nn) if st[i, 4] < 12])] = 0     # мелкие соринки
for x0, y0 in ((53, 404), (927, 402)):     # плашки «номер» и «действует до» — сплошные, с круглыми краями
    m = np.zeros((H * 4, W * 4), np.uint8); r = int(20 * k * 4); x, y = int(x0 * k * 4), int(y0 * k * 4); w = int(161 * k * 4)
    cv2.rectangle(m, (x + r, y), (x + w - r, y + 2 * r), 255, -1)
    cv2.circle(m, (x + r, y + r), r, 255, -1); cv2.circle(m, (x + w - r, y + r), r, 255, -1)
    al[int(396 * k):int(449 * k), int(x0 * k) - 8:int((x0 + 161) * k) + 8] = 0
    al = np.maximum(al, cv2.resize(m, (W, H), interpolation=cv2.INTER_AREA) / 255)
# Тиснение логотипа: едва заметный рельеф, как на самой карточке
A = np.float32([[.713, 0, 360 - 188 * .713], [0, .713, 88 - 417 * .713]])
em = cv2.warpAffine(np.vstack([logo[:700], np.zeros((H - 700, W))]).astype(np.float32), A, (W, H), flags=cv2.INTER_AREA)
rel = cv2.GaussianBlur(em, (0, 0), 1.5); rel = np.roll(rel, (-3, -1), (0, 1)) - np.roll(rel, (3, 1), (0, 1))
finish(al, "card-back", (44, 38, 34), (28, 24, 22), *GOLD, relief=rel * 26)
