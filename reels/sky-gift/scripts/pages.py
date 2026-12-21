# Субтитры: по 1–2 слова, разрыв на знаках препинания. Выход — src/transcript.ts
# Запуск: python3 -I scripts/pages.py scripts/transcript.json > src/transcript.ts
import json, re, sys

fix = {
    "Скай": "SKY", "полотенцы": "полотенце", "теплая": "тёплая", "уединенного": "уединённого",
    "все": "всё", "еще": "ещё", "чем": "чём", "намек": "намёк",
}
# слова, которые выделяем золотом
key = {"отдых", "Екатеринбурга", "два", "панорамных", "бассейна", "VIP-комнату", "бар", "55-м",
       "парения", "бесплатная", "парковка", "подарить", "Новый", "год", "понятный"}

d = json.load(open(sys.argv[1]))
words = []
for s in d["segments"]:
    for w in s["words"]:
        t = w["w"].strip()
        if t.startswith("-") and words:  # «вип -комнату», «55 -м»
            words[-1]["t"] += t; words[-1]["e"] = w["e"]; continue
        words.append({"t": t, "s": w["s"], "e": w["e"]})

for w in words:
    raw = w["t"]
    end = re.search(r"[.,!?]$", raw) is not None
    core = raw.rstrip(".,!?")
    core = fix.get(core, core)
    if core.lower() == "вип-комнату": core = "VIP-комнату"
    w["t"], w["end"] = core, end

pages, cur = [], []
for i, w in enumerate(words):
    cur.append(w)
    nxt = words[i + 1] if i + 1 < len(words) else None
    gap = nxt is not None and nxt["s"] - w["e"] > 0.35
    short = len(cur) == 1 and len(w["t"]) <= 3 and not w["end"]  # «в», «на» не оставляем одни
    if (w["end"] or gap or len(cur) == 2 or nxt is None) and not (short and nxt):
        pages.append(cur); cur = []
if cur: pages.append(cur)

print("// Сгенерировано scripts/pages.py — не править руками")
print("export type Word = {t: string; s: number; key: boolean};")
print("export const PAGES: {s: number; e: number; words: Word[]}[] = [")
for i, p in enumerate(pages):
    e = pages[i + 1][0]["s"] if i + 1 < len(pages) and pages[i + 1][0]["s"] - p[-1]["e"] < 0.5 else p[-1]["e"] + 0.25
    ws = ", ".join(json.dumps({"t": w["t"], "s": round(w["s"], 2), "key": w["t"] in key}, ensure_ascii=False) for w in p)
    print(f"  {{s: {p[0]['s']:.2f}, e: {e:.2f}, words: [{ws}]}},")
print("];")
