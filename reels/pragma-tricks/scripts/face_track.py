# Центр лица (MediaPipe face detector) по кадрам для кругов, в координатах 1080×1920 → src/face.ts
# python3 -I face_track.py <blaze_face.tflite> <source.mp4> > ../src/face.ts
import sys, cv2, json, numpy as np, mediapipe as mp
from mediapipe.tasks.python import vision, BaseOptions
det = vision.FaceDetector.create_from_options(vision.FaceDetectorOptions(base_options=BaseOptions(model_asset_path=sys.argv[1])))
ranges = [(770, 880), (1670, 1760)]
cap = cv2.VideoCapture(sys.argv[2]); i = 0; out = {}
while True:
    ok, fr = cap.read()
    if not ok or i > 1760: break
    if any(a <= i <= b for a, b in ranges):
        r = det.detect(mp.Image(image_format=mp.ImageFormat.SRGB, data=cv2.cvtColor(fr, cv2.COLOR_BGR2RGB)))
        if r.detections:
            bb = r.detections[0].bounding_box
            out[i] = ((bb.origin_x + bb.width / 2) * 1.5, (bb.origin_y + bb.height * 0.55) * 1.5)
    i += 1
ks = sorted(out); xs = np.array([out[k][0] for k in ks]); ys = np.array([out[k][1] for k in ks])
k = np.ones(7) / 7
xs = np.convolve(np.pad(xs, 3, mode='edge'), k, 'valid'); ys = np.convolve(np.pad(ys, 3, mode='edge'), k, 'valid')
print('// Сгенерировано scripts/face_track.py: центр лица по кадрам (для кругов)')
print('export const FACE_AT: Record<number, [number, number]> = ' + json.dumps({k: [round(x), round(y)] for k, x, y in zip(ks, xs, ys)}) + ';')
