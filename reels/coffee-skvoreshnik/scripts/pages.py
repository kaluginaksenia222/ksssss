# Слова из расшифровки → src/transcript.ts (субтитры сбоку от лица: страница до 3 слов / ~17 знаков, 2 строки).
# python3 -I scripts/pages.py scripts/transcript_cut.json > src/transcript.ts
# python3 -I scripts/pages.py scripts/transcript_v5.json v5 > src/transcript_v5.ts
import json, re, sys
d = json.load(open(sys.argv[1]))
fix = {'ярился': 'рилс', 'капучину': 'капучино', 'покорн': 'попкорн', 'риску': 'ириску', 'доберусь': 'беру', 'срочно': 'Срочный', 'быстро': 'быстрый'}
drop = {(0.46, 'и')}  # «срочно и быстро» — на самом деле «срочный, быстрый рилс»
by_time = {42.78: 'всегда', 9.54: 'от', 9.88: 'Тимати'}  # «все доберусь» → «всегда беру»; «сеть кафе Энтимати» → «сеть от Тимати»
if len(sys.argv) > 2 and sys.argv[2] == 'v5':  # второй исходник заказчика (49 с, уже подрезан ею)
    fix['паккорн'] = 'попкорн'
    drop = {(0.40, 'и'), (18.22, 'Энтимати')}  # «поехала в кофейню в Скворешник»
    by_time = {40.14: 'всегда', 40.64: 'с ванилью', 8.88: 'от', 9.18: 'Тимати', 17.84: 'кофейню'}
break_before = {18.36} if len(sys.argv) > 2 and sys.argv[2] == 'v5' else set()
words = []
for s in d['segments']:
    if s['text'].strip().isupper():  # «СПОКОЙНАЯ МЕЛОДИЯ» — не речь
        continue
    for w in s['words']:
        t = w['w'].strip()
        t = re.sub(r'[.,!?…]+$', '', t)
        if (w['s'], t) in drop:
            continue
        t = by_time.get(w['s'], fix.get(t, t))
        if t.startswith('-') and words:
            words[-1]['t'] += t; words[-1]['e'] = w['e']; continue
        words.append({'t': t, 's': w['s'], 'e': w['e'], 'br': 2 if re.search(r'[.!?]$', w['w'].strip()) else bool(re.search(r',$', w['w'].strip()))})
pages, cur = [], []
for i, w in enumerate(words):
    cur.append(w)
    nxt = words[i + 1] if i + 1 < len(words) else None
    gap = (nxt['s'] - w['e']) if nxt else 9
    chars = sum(len(x['t']) + 1 for x in cur)
    if (nxt and nxt['s'] in break_before) or (w['br'] and (chars >= 12 or not w['t'][-1:].isalpha() or w['br'] == 2)) or gap > 0.35 or len(cur) >= 3 or chars > 17 or not nxt:
        pages.append(cur); cur = []
out = []
L = lambda ws: len(' '.join(w['t'] for w in ws))
for p in pages:
    n = len(p)
    k = min(range(1, n + 1), key=lambda k: (max(L(p[:k]), L(p[k:]) if p[k:] else 0), -k)) if n > 1 else 1
    if L(p) <= 9: k = n
    lines = [p[:k], p[k:]]
    out.append({'s': p[0]['s'], 'e': p[-1]['e'], 'lines': [[{'t': w['t'], 's': w['s']} for w in l] for l in lines if l]})
print('// Сгенерировано scripts/pages.py — правки слов в словаре fix там же')
print('export type Word = {t: string; s: number};')
print('export type Page = {s: number; e: number; lines: Word[][]};')
print('export const PAGES: Page[] = ' + json.dumps(out, ensure_ascii=False) + ';')
