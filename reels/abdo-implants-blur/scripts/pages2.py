# Субтитры: по 2 слова, все с маленькой буквы, без знаков в конце. Исправляем только ошибки распознавания.
# Запуск: python3 -I scripts/pages2.py transcript.json > src/v3/transcript.ts
import json, sys
d = json.load(open(sys.argv[1]))
ws = []
for seg in d['segments']:
    for w in seg['words']:
        t = w['w'].strip()
        if t in ('–', '—', '-'):
            continue
        ws.append(dict(t=t, s=w['s'], e=w['e']))
FIX = {}
out, i = [], 0
while i < len(ws):
    w = ws[i]; nxt = ws[i + 1]['t'] if i + 1 < len(ws) else ''
    w['t'] = FIX.get(w['t'], w['t'])
    # «об доме на пластику» → «абдоминопластику»
    if w['t'] == 'об' and nxt.startswith('доме'):
        out.append(dict(t='абдоминопластику.', s=w['s'], e=ws[i + 3]['e'])); i += 4; continue
    # «300 -320 мл» → «300–320 мл»
    if w['t'] == '300' and nxt.startswith('-320'):
        out.append(dict(t='300–320', s=w['s'], e=ws[i + 1]['e'])); i += 2; continue
    out.append(w); i += 1
phrases, cur = [], []
for w in out:
    cur.append(w)
    if w['t'][-1] in ',.?!':
        phrases.append(cur); cur = []
if cur: phrases.append(cur)
pages = []
for ph in phrases:
    if len(ph) == 3:
        pages += [ph[:1], ph[1:]] if len(ph[0]['t']) > 8 else [ph[:2], ph[2:]]
    else:
        pages += [ph[k:k + 2] for k in range(0, len(ph), 2)]
print('// Субтитры по нарезке (Whisper small + правки распознавания). Все с маленькой буквы.')
print('export type Word = {text: string; start: number; end: number};')
print('export type Page = {words: Word[]};\n')
print('export const PAGES: Page[] = [')
for p in pages:
    items = [f"{{text: {json.dumps(w['t'].rstrip(',.?!').lower(), ensure_ascii=False)}, start: {w['s']:.2f}, end: {w['e']:.2f}}}" for w in p]
    print('  {words: [' + ', '.join(items) + ']},')
print('];')
