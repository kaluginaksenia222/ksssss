"""Лист с титрами для CapCut: что, когда, каким шрифтом -> PDF и SRT. python3 scripts/ipad-sheet.py"""
import re, subprocess, os
R = 'renders/ipad_1222'; os.makedirs(R, exist_ok=True)
src = open('src/depth-data.ts', encoding='utf-8').read()
items = [(k, t, float(a), float(b), int(y)) for k, t, a, b, y in re.findall(r"kind: '(\w+)', text: '([^']+)', at: ([\d.]+), to: ([\d.]+), x: \d+, y: (\d+)", src)]
chat = re.findall(r"\{text: '([^']+)', from: ([\d.]+)", src); cards = re.findall(r"src: '(\w+)', at: ([\d.]+)", src)
rows = [(a, b, t, k in ('thin', 'bold')) for k, t, a, b, y in items]
rows += [(float(a), 47.47, t + ' (сообщение)', True) for t, a in chat]
rows += [(float(a), 19.65, f'фото {n}.jpg', None) for n, a in cards]
rows.append((0.33, 47.47, 'ЕКАТЕРИНБУРГ — слева вверху, SKY INFINITY POOL — справа вверху', True))
rows.sort(key=lambda r: r[0])
f = lambda s: f'{int(s // 60)}:{s % 60:04.1f}'
tr = ''.join(f"<tr class={'s' if s else 'p' if s is None else 'b'}><td>{f(a)}</td><td>{f(b)}</td><td>{t}</td><td>{'фото' if s is None else 'мелкий' if s else 'ЗАГОЛОВОК'}</td></tr>" for a, b, t, s in rows)
open('out/ipad/sheet.html', 'w', encoding='utf-8').write(f"""<meta charset=utf-8><style>body{{font:13px sans-serif}}h1{{font-size:20px}}table{{border-collapse:collapse;width:100%}}td,th{{border-bottom:1px solid #ddd;padding:4px 8px;text-align:left}}tr{{break-inside:avoid}}.b td:nth-child(3){{font-weight:700;font-size:16px}}.p{{color:#666}}</style>
<h1>«1222» — титры ролика «3 причины»</h1><p>Заголовки: шрифт SKY Zagolovok. Мелкий текст: шрифт SKY Tekst. Всё белое, без тени.</p>
<table><tr><th>появляется<th>исчезает<th>текст<th>вид</tr>{tr}</table>""")
def srt(name, small):
    t = lambda s: f'{int(s // 3600):02}:{int(s // 60) % 60:02}:{int(s % 60):02},{round(s % 1 * 1000):03}'
    l = [r for r in rows if r[3] is small and '(' not in r[2] and 'слева' not in r[2]]
    open(f'{R}/{name}', 'w', encoding='utf-8').write('\n'.join(f'{i}\n{t(a)} --> {t(b)}\n{x}\n' for i, (a, b, x, _) in enumerate(l, 1)))
srt('zagolovki.srt', False); srt('melkiy_tekst.srt', True)
js = "const {chromium}=require('playwright');(async()=>{const b=await chromium.launch();const p=await b.newPage();await p.goto('file://'+process.cwd()+'/out/ipad/sheet.html');await p.pdf({path:'" + R + "/titry.pdf',format:'A4',margin:{top:'12mm',bottom:'12mm',left:'12mm',right:'12mm'}});await b.close()})()"
subprocess.run(['node', '-e', js], check=True)
