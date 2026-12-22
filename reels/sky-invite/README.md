# SKY — пригласительный (ролик с хуком)

- Исходник заказчицы (40 с, перебивки уже внутри) — `src-media/source.mov`, в git не кладём. Рабочая копия: `public/source.mp4` (30 fps).
- `src/data.ts` — кадры и титры; `src/Invite.tsx` — приёмы; `HOOK` — длина хука в кадрах, исходник сдвинут на неё.
- Хук: «ЧТО ПОДАРИТЬ?» вытягивается из-за пригласительного. Край карточки по кадрам — `scripts/card-edge.py` → `src/card-edge.ts`.
- Маска девушки: `python3 scripts/matte.py public/source.mp4 <rvm.onnx> <папка> B 138 158`.
- `node_modules` — ссылка на `../sky-gift/node_modules` (версии те же). Рендер: `bash scripts/render.sh <версия>`.
