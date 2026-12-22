"""Проверка без CapCut: собирает кадры и звук прямо из draft_content.json и сравнивает с готовым роликом.

python check.py <папка проекта> <готовый.mp4> <куда> сек…"""
import json, os, subprocess, sys
import numpy as np
from PIL import Image
D, REF, OUT, *times = sys.argv[1:]
J = json.load(open(f"{D}/draft_content.json"))
M = {m["id"]: m for k in ("videos", "audios") for m in J["materials"][k]}
path = lambda i: f"{D}/materials/" + os.path.basename(M[i]["path"])
for m in M.values():
    assert os.path.exists(path(m["id"])), m
def frame(p, t):
    if p.endswith(".png"): return Image.open(p).convert("RGBA")
    r = subprocess.run(["ffmpeg", "-v", "error", "-ss", f"{t:.5f}", "-i", p, "-frames:v", "1", "-f", "rawvideo", "-pix_fmt", "rgba", "-"], capture_output=True).stdout
    return Image.fromarray(np.frombuffer(r, np.uint8).reshape(1920, 1080, 4))
def kf(seg, prop, t, d):
    for l in seg["common_keyframes"]:
        if l["property_type"] == prop:
            k = l["keyframe_list"]; return float(np.interp(t, [x["time_offset"] for x in k], [x["values"][0] for x in k]))
    return d
for tm in times:
    t = float(tm) * 1e6; img = Image.new("RGBA", (1080, 1920), "black")
    for tr in J["tracks"]:
        if tr["type"] != "video": continue
        for g in tr["segments"]:
            a, b = g["target_timerange"], g["source_timerange"]
            if not a["start"] <= t < a["start"] + a["duration"]: continue
            r = t - a["start"]; f = frame(path(g["material_id"]), (b["start"] + r) / 1e6)
            z = kf(g, "KFTypeScaleX", r, 1); x = kf(g, "KFTypePositionX", r, 0); y = kf(g, "KFTypePositionY", r, 0); al = kf(g, "KFTypeAlpha", r, 1)
            if z != 1:
                w, h = round(1080 * z), round(1920 * z); f = f.resize((w, h)); L = Image.new("RGBA", (1080, 1920))
                L.paste(f, (round(540 + x * 540 - w / 2), round(960 - y * 960 - h / 2))); f = L
            if al < 1: f.putalpha(f.getchannel("A").point(lambda v: int(v * al)))
            img = Image.alpha_composite(img, f)
    ref = frame(REF, float(tm)); pair = Image.new("RGB", (1084, 960)); 
    pair.paste(ref.convert("RGB").resize((540, 960)), (0, 0)); pair.paste(img.convert("RGB").resize((540, 960)), (544, 0))
    pair.save(f"{OUT}/{float(tm):05.2f}.jpg")
    print(tm, "отличие", round(float(np.abs(np.asarray(ref, float)[..., :3] - np.asarray(img, float)[..., :3]).mean()), 2))
inp, flt, i = [], [], 0
for tr in J["tracks"]:
    if tr["type"] != "audio": continue
    for g in tr["segments"]:
        a, b = g["target_timerange"], g["source_timerange"]
        inp += ["-i", path(g["material_id"])]
        flt.append(f"[{i}:a]atrim={b['start']/1e6}:{(b['start']+b['duration'])/1e6},asetpts=PTS-STARTPTS,aformat=sample_rates=48000:channel_layouts=stereo,volume={g['volume']},adelay={a['start']/1000:.0f}:all=1[a{i}]"); i += 1
flt.append("".join(f"[a{k}]" for k in range(i)) + f"amix=inputs={i}:normalize=0:duration=longest[o]")
subprocess.run(["ffmpeg", "-v", "error", "-y", *inp, "-filter_complex", ";".join(flt), "-map", "[o]", f"{OUT}/mix.wav"], check=True)
