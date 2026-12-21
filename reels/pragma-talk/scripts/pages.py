# Слова из расшифровки → src/transcript.ts (субтитры по центру: страница до 4 слов / ~22 знаков, 2 строки).
# python3 -I scripts/pages.py scripts/transcript.json > src/transcript.ts
import json, re, sys
d = json.load(open(sys.argv[1]))
fix = {'маслянка': 'маслёнка', 'вайп': 'вайб', 'начнем': 'начнём', 'Начнем': 'Начнём', 'нее': 'неё'}
words = []
for s in d['segments']:
    if s['text'].strip().isupper():  # «СПОКОЙНАЯ МЕЛОДИЯ» — не речь
        continue
    for w in s['words']:
        t = w['w'].strip()
        t = re.sub(r'[.,!?…]+$', '', t)
        t = fix.get(t, t)
        if t == 'листа' and words and words[-1]['t'] == 'виш':
            words[-1]['t'] = 'вишлиста'; words[-1]['e'] = w['e']; continue
        if t.startswith('-') and words:
            words[-1]['t'] += t; words[-1]['e'] = w['e']; continue
        words.append({'t': t, 's': w['s'], 'e': w['e'], 'br': bool(re.search(r'[.,!?]$', w['w'].strip()))})
pages, cur = [], []
for i, w in enumerate(words):
    cur.append(w)
    nxt = words[i + 1] if i + 1 < len(words) else None
    gap = (nxt['s'] - w['e']) if nxt else 9
    chars = sum(len(x['t']) + 1 for x in cur)
    if w['br'] or gap > 0.35 or len(cur) >= 4 or chars > 22 or not nxt:
        pages.append(cur); cur = []
out = []
L = lambda ws: len(' '.join(w['t'] for w in ws))
for p in pages:
    n = len(p)
    k = min(range(1, n + 1), key=lambda k: (max(L(p[:k]), L(p[k:]) if p[k:] else 0), -k)) if n > 1 else 1
    lines = [p[:k], p[k:]]
    out.append({'s': p[0]['s'], 'e': p[-1]['e'], 'lines': [[{'t': w['t'], 's': w['s']} for w in l] for l in lines if l]})
print('// Сгенерировано scripts/pages.py — правки слов в словаре fix там же')
print('export type Word = {t: string; s: number};')
print('export type Page = {s: number; e: number; lines: Word[][]};')
print('export const PAGES: Page[] = ' + json.dumps(out, ensure_ascii=False) + ';')
