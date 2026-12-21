# Маска человека по кадрам (MediaPipe selfie multiclass).
# python3 -I masks.py <модель.tflite> <source.mp4> <папка_вывода> <старт_с> <конец_с>
# Пишет m_XXXX.png (мягкая маска в альфе) и o_XXXX.png (расширенная — под белую обводку-стикер).
import sys, os, cv2, numpy as np, mediapipe as mp
from mediapipe.tasks.python import vision, BaseOptions
model, src, out, t0, t1 = sys.argv[1], sys.argv[2], sys.argv[3], float(sys.argv[4]), float(sys.argv[5])
os.makedirs(out, exist_ok=True)
seg = vision.ImageSegmenter.create_from_options(vision.ImageSegmenterOptions(
    base_options=BaseOptions(model_asset_path=model), output_confidence_masks=True))
cap = cv2.VideoCapture(src); fps = cap.get(cv2.CAP_PROP_FPS)
i = 0; prev = None; k = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (19, 19))
while True:
    ok, fr = cap.read()
    if not ok or i / fps > t1: break
    if i / fps >= t0:
        rgb = cv2.cvtColor(fr, cv2.COLOR_BGR2RGB)
        r = seg.segment(mp.Image(image_format=mp.ImageFormat.SRGB, data=rgb))
        p = 1.0 - r.confidence_masks[0].numpy_view().astype(np.float32)
        p = cv2.resize(p, (fr.shape[1], fr.shape[0]))
        if prev is not None: p = 0.6 * p + 0.4 * prev
        prev = p
        hard = (p > 0.5).astype(np.uint8) * 255
        hard = cv2.morphologyEx(hard, cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (7, 7)))
        soft = cv2.GaussianBlur(hard, (5, 5), 0)
        dil = cv2.GaussianBlur(cv2.dilate(hard, k), (5, 5), 0)
        z = np.zeros_like(soft)
        cv2.imwrite(f"{out}/m_{i:04d}.png", np.dstack([z, z, z, soft]))
        cv2.imwrite(f"{out}/o_{i:04d}.png", np.dstack([z, z, z, dil]))
    i += 1
print("frames", i, "fps", fps)
