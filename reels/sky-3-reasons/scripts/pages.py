# Субтитры по 2 слова: python3 -I scripts/pages.py scripts/transcript.json > src/transcript.ts
import json, re, sys
d = json.load(open(sys.argv[1]))
fix = {"Скай": "SKY", "полотенцы": "полотенца", "уединенного": "уединённого", "теплая": "тёплая",
       "чем": "чём", "еще": "ещё", "все": "всё", "намек": "намёк"}
# слова, которые не показываем в субтитрах (их уже показывает заголовок): «два» перед «панорамных»
DROP = {11.36}
ws = []
for s in d["segments"]:
    for w in s["words"]:
        if round(w["s"], 2) in DROP:
            ws[-1]["t"] += "."  # разрыв страницы на месте выброшенного слова
            continue
        t = w["w"].strip()
        if t.startswith("-") and ws:  # «вип -комнату», «55 -м» — склеиваем
            ws[-1]["t"] += t; ws[-1]["e"] = w["e"]; continue
        ws.append({"t": t, "s": w["s"], "e": w["e"]})
for w in ws:
    core = re.sub(r"[.,!?…]+$", "", w["t"])
    w["end"] = core != w["t"]
    w["t"] = fix.get(core, core).lower().replace("sky", "SKY")
# Внутри предложения: по 2 слова; служебное слово клеим к следующему; хвост из 1 слова — к предыдущей странице
FUNC = {"в","на","и","а","у","не","ни","о","для","из","под","где","кто","что","вы","вам","уже"}
sents, cur = [], []
for w in ws:
    cur.append(w)
    if w["end"]: sents.append(cur); cur = []
if cur: sents.append(cur)
pages = []
for sen in sents:
    i, sp = 0, []
    while i < len(sen):
        n = 2
        if sen[i + n - 1]["t"] in FUNC if i + n - 1 < len(sen) else False: n = 3
        if len(sen) - (i + n) == 1: n += 1
        sp.append(sen[i:i + n]); i += n
    pages += sp
out = []
for p in pages:
    out.append({"s": p[0]["s"], "e": p[-1]["e"], "w": [{"t": w["t"], "s": w["s"]} for w in p]})
print("export type Word = {t: string; s: number};\nexport type Page = {s: number; e: number; w: Word[]};")
print("export const PAGES: Page[] = " + json.dumps(out, ensure_ascii=False) + ";")
