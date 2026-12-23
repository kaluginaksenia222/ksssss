# Субтитры: страницы по 2 строки × 1–3 слова, разрыв на знаках/паузах. → src/transcript.ts
import json, re
d = json.load(open('scripts/transcript_cut.json'))
ws = [dict(t=w['w'].strip(), s=w['s'], e=w['e']) for s in d['segments'] for w in s['words']]
# правки распознавания
fix = {'Charge': 'ChatGPT', 'copcat,': 'CapCut,', 'CODS,': 'CODS,', 'Apple': 'Apple'}
out = []
i = 0
while i < len(ws):
    w = ws[i]
    if w['t'] == 'Charge' and ws[i + 1]['t'].lower().startswith('gpt'):
        out.append(dict(t='ChatGPT,', s=w['s'], e=ws[i + 1]['e'])); i += 2; continue
    if w['t'] == 'Apple' and ws[i + 1]['t'].startswith('Store'):
        out.append(dict(t='App Store,', s=w['s'], e=ws[i + 1]['e'])); i += 2; continue
    w['t'] = fix.get(w['t'], w['t'])
    out.append(w); i += 1
pages, cur = [], []
def flush():
    global cur
    if cur: pages.append(cur); cur = []
for j, w in enumerate(out):
    cur.append(w)
    nxt = out[j + 1] if j + 1 < len(out) else None
    punct = bool(re.search(r'[.,!?]$', w['t']))
    gap = nxt and nxt['s'] - w['e'] > 0.28
    soft = w['t'] in ('и',) and len(cur) >= 3
    if len(cur) >= 4 or punct or gap or not nxt:
        flush()
res = []
for p in pages:
    clean = [dict(t=re.sub(r'[.,!?]+$', '', w['t']).lower() if w['t'] not in ('SMM', 'СБП', 'CODS,', 'CODS') else re.sub(r'[,.]', '', w['t']), s=round(w['s'], 2), e=round(w['e'], 2)) for w in p]
    for w in clean:
        for k, v in {'chatgpt': 'ChatGPT', 'capcut': 'CapCut', 'icloud': 'iCloud', 'app store': 'App Store', 'apple': 'Apple', 'сша': 'США', 'smm': 'SMM', 'id': 'ID'}.items():
            if w['t'] == k: w['t'] = v
    n = len(clean)
    cut = (n + 1) // 2 if n > 2 else n if n == 1 else 1
    lines = [clean[:cut], clean[cut:]] if n > 1 else [clean]
    lines = [l for l in lines if l]
    res.append(dict(s=clean[0]['s'], e=clean[-1]['e'], lines=lines))
open('src/transcript.ts', 'w').write('// Сгенерировано scripts/pages.py\nexport type Word = {t: string; s: number; e: number};\nexport const PAGES: {s: number; e: number; lines: Word[][]}[] = ' + json.dumps(res, ensure_ascii=False) + ';\n')
for p in res: print(f"{p['s']:6.2f}", ' / '.join(' '.join(w['t'] for w in l) for l in p['lines']))
