# Блюр почты заказчика в записи экрана: поиск шаблона по кадрам (страница скроллится), размытие найденной области.
# python3 scripts/blur_email.py public/screen1.mp4 public/screen1_blur.mp4 [t:x0,y0,x1,y1 ...]
import sys, cv2, numpy as np
src, dst = sys.argv[1:3]
specs = sys.argv[3:] or ['2.0:146,374,446,402', '6.5:214,222,548,250']
cap = cv2.VideoCapture(src)
fps = cap.get(cv2.CAP_PROP_FPS)
frames = []
while True:
    ok, f = cap.read()
    if not ok: break
    frames.append(f)
H, W = frames[0].shape[:2]
def grab(t, box):
    x0, y0, x1, y1 = box
    return cv2.cvtColor(frames[int(t * fps)][y0:y1, x0:x1], cv2.COLOR_BGR2GRAY)
tpls = [grab(float(a), tuple(int(v) for v in b.split(','))) for a, b in (x.split(':') for x in specs)]
hits = {}
for i, f in enumerate(frames):
    g = cv2.cvtColor(f, cv2.COLOR_BGR2GRAY)
    for k, tp in enumerate(tpls):
        th, tw = tp.shape
        # частичное перекрытие сверху (уезжает под шапку): ищем и нижней половиной шаблона
        for part in (tp, tp[th // 2:]):
            r = cv2.matchTemplate(g, part, cv2.TM_CCOEFF_NORMED)
            _, mx, _, loc = cv2.minMaxLoc(r)
            if mx > 0.82:
                y = loc[1] - (th - part.shape[0])
                hits.setdefault(i, []).append((loc[0] - 8, y - 8, tw + 16, th + 16, round(mx, 2)))
                break
out = cv2.VideoWriter(dst + '.tmp.mp4', cv2.VideoWriter_fourcc(*'mp4v'), fps, (W, H))
for i, f in enumerate(frames):
    f = f.copy()
    for (x, y, w, h, s) in hits.get(i, []):
        x0, y0, x1, y1 = max(0, x), max(0, y), min(W, x + w), min(H, y + h)
        if y1 <= y0: continue
        roi = f[y0:y1, x0:x1]
        small = cv2.resize(roi, (max(1, (x1 - x0) // 18), max(1, (y1 - y0) // 18)), interpolation=cv2.INTER_AREA)
        f[y0:y1, x0:x1] = cv2.GaussianBlur(cv2.resize(small, (x1 - x0, y1 - y0), interpolation=cv2.INTER_LINEAR), (0, 0), 10)
    out.write(f)
out.release()
print('кадров с почтой:', len(hits), 'из', len(frames))
ks = sorted(hits); rs = []
for k in ks:
    if rs and k == rs[-1][1] + 1: rs[-1][1] = k
    else: rs.append([k, k])
print('диапазоны (с):', [(round(a / fps, 2), round(b / fps, 2)) for a, b in rs])
