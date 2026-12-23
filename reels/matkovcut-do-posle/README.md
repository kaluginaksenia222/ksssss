# «До / После» для @matkovcut

Два видео идут одновременно: слева исходник, справа монтаж. Белый фон, бордовый текст, Great Vibes + Mulish.

- Видео в git не кладём. Нужны `public/do.mp4` (исходник, 30 fps, последний кадр держится до 46,2 с) и `public/posle.mp4` (монтаж со звуком).
- Ник и цена — константы `NICK` и `PRICE` в `src/BeforeAfter.tsx`.
- Рендер: `npx remotion render BeforeAfter out/<версия>.mp4 --browser-executable=<chrome-headless-shell> --image-format=png --crf=10 --color-space=bt709 --audio-bitrate=320k`
