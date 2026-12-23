# v3 из v2: текст 1-й и 3-й сторис посередине и мельче. Фоны те же: v2/backgrounds.sh
import re
s=open('../v2/index.html').read()
s=re.sub(r'<h1 class="c".*?</div></section>','''<h1 class="c" style="left:0;right:0;top:850px;font-size:112px">Видео и соцсети</h1>
<div class="c" style="left:0;right:0;top:985px;font-size:34px">Снимаю, монтирую и веду<br>От идеи до публикации</div></section>''',s,count=1,flags=re.S)
i=s.index('<h1 style="left:215px'); j=s.index('</section>',i)
rows=[("1 видео","1500"),("Пакет 3 видео","3500"),("Пакет 5 видео","6000"),("Пакет 10 видео","13 000")]
b='<h1 class="c" style="left:0;right:0;top:690px;font-size:140px">Прайс</h1>\n<div class="c" style="left:0;right:0;top:850px;font-size:32px">монтаж видео</div>\n'
b+="\n".join(f'<div class="r" style="left:190px;right:190px;top:{925+n*82}px"><span>{a}</span><b>{p}<i>₽</i></b></div>' for n,(a,p) in enumerate(rows))
b+='\n<div class="c" style="left:0;right:0;top:1290px;font-size:32px">Напишите РИЛС в директ</div>'
s=s[:i]+b+s[j:]
s=s.replace('height:96px;font-size:42px','height:82px;font-size:36px').replace('.r b{font:400 92px','.r b{font:400 76px').replace('.r i{font:400 48px','.r i{font:400 40px')
open('index.html','w').write(s)
