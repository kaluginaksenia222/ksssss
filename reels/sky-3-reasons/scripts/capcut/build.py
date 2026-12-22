"""Собирает папку проекта CapCut из материалов out/cap.

python build.py <папка результата> [имя проекта]
Нужен pycapcut (pip). Пути к материалам — относительные к папке проекта (метка CapCut),
поэтому папку можно просто положить в хранилище проектов CapCut.
"""
import json, math, os, shutil, subprocess, sys, time, uuid
import pycapcut as cc
from pycapcut import KeyframeProperty as K, Timerange as T, TrackType as TT

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "../.."))
CAP = f"{ROOT}/out/cap"
NAME = sys.argv[2] if len(sys.argv) > 2 else "1222"
OUT = os.path.join(os.path.abspath(sys.argv[1]), NAME)
MARK = "##_draftpath_placeholder_0E685133-18CE-45ED-8CB8-2904A212EC80_##"
END = 1424
GAIN = 1.9  # общий подъём музыки и звуков: в ролике его делала нормализация громкости

if os.path.exists(OUT):
    raise SystemExit(f"{OUT} уже есть — выберите другую папку")
os.makedirs(f"{OUT}/materials")
L = json.load(open(f"{CAP}/layout.json"))
us = lambda f: round(f * 1_000_000 / 30)
rng = lambda a, b: T(us(a), us(b) - us(a))
src = lambda a, n: T(math.ceil(a * 1_000_000 / 30), us(n))

files = {
    "video.mp4": "public/source_orig.mp4", "paren.mp4": "public/paren.mp4", "joins.mp4": "out/cap/joins.mp4",
    "titles.mov": "out/cap/titles.mov", "labels.png": "out/cap/labels.png", "voice.wav": "out/cap/voice.wav", "music.m4a": "public/bg.m4a",
    **{f"{s}.wav": f"public/sfx2/{s}.wav" for s in {x["file"] for x in L["sounds"]}},
}
for name, path in files.items():
    shutil.copy(f"{ROOT}/{path}", f"{OUT}/materials/{name}")
V = {n: cc.VideoMaterial(f"{OUT}/materials/{n}") for n in files if n.endswith((".mp4", ".mov", ".png"))}
A = {n: cc.AudioMaterial(f"{OUT}/materials/{n}") for n in files if n.endswith((".wav", ".m4a"))}

s = cc.ScriptFile(1080, 1920, 30, maintrack_adsorb=False)
s.content["id"] = str(uuid.uuid4()).upper()


def lanes(items, name, kind, base):
    """Раскладывает пересекающиеся куски по дорожкам"""
    ends = []
    for start, seg in sorted(items, key=lambda x: x[0]):
        for i, e in enumerate(ends):
            if e <= seg.start:
                break
        else:
            i = len(ends)
            ends.append(0)
            s.add_track(kind, f"{name} {i + 1}", relative_index=base + i)
        ends[i] = seg.end
        s.add_segment(seg, f"{name} {i + 1}")
    return len(ends)


# 1. Видео по сценам, плавный наезд ключами
s.add_track(TT.video, "Видео")
ease = lambda p: (1 - math.cos(math.pi * p)) / 2
for c in L["scenes"]:
    clip = c.get("clip")
    n = c["to"] - c["f"]
    seg = cc.VideoSegment(V["paren.mp4" if clip else "video.mp4"], rng(c["f"], c["to"]), source_timerange=T(0 if clip else us(c["f"]), us(c["to"]) - us(c["f"])), volume=0.0)
    for k in range(9):
        z = c["push"][0] + (c["push"][1] - c["push"][0]) * ease(k / 8)
        t = min(us(n * k / 8), seg.duration)
        seg.add_keyframe(K.uniform_scale, t, z)
        seg.add_keyframe(K.position_x, t, (z - 1) * (540 - c["ox"]) / 540)
        seg.add_keyframe(K.position_y, t, -(z - 1) * (960 - c["oy"]) / 960)
    s.add_segment(seg, "Видео")

# 2. Переходы (размытие и свет) поверх стыков
s.add_track(TT.video, "Переходы", relative_index=1)
for j in L["joins"]:
    a = rng(j["start"], j["start"] + j["dur"])
    s.add_segment(cc.VideoSegment(V["joins.mp4"], a, source_timerange=T(math.ceil(j["pack"] * 1e6 / 30), a.duration), volume=0.0), "Переходы")

# 3. Титры, фото, сообщения — каждый отдельным куском
segs = []
for p in L["parts"]:
    a = rng(p["start"], p["start"] + p["dur"])
    segs.append((p["start"], cc.VideoSegment(V["titles.mov"], a, source_timerange=T(math.ceil(p["pack"] * 1e6 / 30), a.duration), volume=0.0)))
n = lanes(segs, "Титры", TT.video, 2)
s.add_track(TT.video, "Подписи", relative_index=2 + n)
lab = cc.VideoSegment(V["labels.png"], rng(10, END))
lab.add_keyframe(K.alpha, 0, 0.0).add_keyframe(K.alpha, us(12), 1.0)
s.add_segment(lab, "Подписи")

# 4. Звук: голос, музыка, эффекты
s.add_track(TT.audio, "Голос")
vo = A["voice.wav"]
s.add_segment(cc.AudioSegment(vo, T(0, min(us(END), vo.duration))), "Голос")
s.add_track(TT.audio, "Музыка", relative_index=1)
mu = cc.AudioSegment(A["music.m4a"], T(0, us(END)), source_timerange=T(us(16), us(END)), volume=0.14 * GAIN)
mu.add_fade(us(8), us(29))
s.add_segment(mu, "Музыка")
segs = []
for x in L["sounds"]:
    m = A[x["file"] + ".wav"]
    start = us(max(0, round(x["at"] * 30)))
    d = min(m.duration, round((x["dur"] or 2) * 1e6), us(END) - start)
    segs.append((start, cc.AudioSegment(m, T(start, d), volume=x["v"] * GAIN)))
lanes(segs, "Звуки", TT.audio, 2)

for m in s.materials.videos + s.materials.audios:
    m.path = f"{MARK}/materials/{os.path.basename(m.path)}"
now = int(time.time() * 1e6)
s.content.update(name=NAME, create_time=now // 1_000_000, update_time=now // 1_000_000)
text = s.dumps()
for f in ("draft_content.json", "draft_info.json"):  # Windows и Mac читают разные имена
    open(f"{OUT}/{f}", "w", encoding="utf-8").write(text)
meta = json.load(open(os.path.join(os.path.dirname(cc.__file__), "assets/draft_meta_info.json")))
size = sum(os.path.getsize(f"{OUT}/materials/{f}") for f in files)
meta.update(draft_name=NAME, draft_id=str(uuid.uuid4()).upper(), draft_cover="draft_cover.jpg", tm_duration=s.duration,
            tm_draft_create=now, tm_draft_modified=now, draft_timeline_materials_size_=size)
json.dump(meta, open(f"{OUT}/draft_meta_info.json", "w"), ensure_ascii=False)
subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", "3.0", "-i", f"{ROOT}/renders/sky-3-reasons_depth_v7.mp4", "-frames:v", "1", "-vf", "scale=540:-1", f"{OUT}/draft_cover.jpg"], check=True)
print(OUT, "дорожек:", len(s.tracks), "кусков:", sum(len(t.segments) for t in s.tracks.values()), "МБ:", size // 10**6)
