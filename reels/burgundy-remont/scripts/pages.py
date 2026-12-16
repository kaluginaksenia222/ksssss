# Слова из расшифровки → src/transcript.ts (страницы субтитров: 2 строки, 1–3 слова в строке).
# python3 -I pages.py transcript.json > ../src/transcript.ts
import json, re, sys
d = json.load(open(sys.argv[1]))
fix = {'цвется': 'цвета', 'цете': 'цвете', 'переделаем': 'переделываем', 'калировать': 'колеровать',
       'мужа': 'мужу', 'Москве': 'вынесла', 'сказал': 'заказала', 'Pinterest': 'Pinterest'}
drop_at = {38.06, 40.4}          # «ила», лишнее «в»
replace_at = {37.5: 'мозг'}      # «в» → «мозг»
words = []
for s in d['segments']:
    if s['start'] > 59: continue
    for w in s['words']:
        t = w['w'].strip()
        if w['s'] in drop_at: continue
        if w['s'] in replace_at: t = replace_at[w['s']]
        t = re.sub(r'[.,!?…]+$', '', t)
        t = fix.get(t, t)
        if t.startswith('-') and words: words[-1]['t'] += t; words[-1]['e'] = w['e']; continue
        if t == 'фото': t = 'фотообои'
        if t == 'обои' and words and words[-1]['t'] == 'фотообои': words[-1]['e'] = w['e']; continue
        words.append({'t': t, 's': w['s'], 'e': w['e'], 'br': bool(re.search(r'[.,!?]$', w['w'].strip()))})
# страницы: до 4 слов / 2 строк, рвём на знаках препинания и паузах
pages, cur = [], []
for i, w in enumerate(words):
    cur.append(w)
    nxt = words[i + 1] if i + 1 < len(words) else None
    gap = (nxt['s'] - w['e']) if nxt else 9
    chars = sum(len(x['t']) for x in cur)
    if w['br'] or gap > 0.35 or len(cur) >= 4 or chars > 20 or not nxt:
        pages.append(cur); cur = []
out = []
for p in pages:
    n = len(p)
    # делим на 2 строки так, чтобы самая длинная была покороче (субтитры сбоку от лица)
    L = lambda ws: len(' '.join(w['t'] for w in ws))
    k = min(range(1, n + 1), key=lambda k: (max(L(p[:k]), L(p[k:]) if p[k:] else 0), -k)) if n > 1 else 1
    if n == 2 and min(len(p[0]['t']), len(p[1]['t'])) <= 2: k = 2
    lines = [p[:k], p[k:]]
    out.append({'s': p[0]['s'], 'e': p[-1]['e'],
                'lines': [[{'t': w['t'], 's': w['s']} for w in L] for L in lines if L]})
print('// Сгенерировано scripts/pages.py — правки в словаре fix там же')
print('export type Word = {t: string; s: number};')
print('export type Page = {s: number; e: number; lines: Word[][]};')
print('export const PAGES: Page[] = ' + json.dumps(out, ensure_ascii=False) + ';')
