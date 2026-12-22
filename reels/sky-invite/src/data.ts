// Ролик «SKY — пригласительный» с хуком: слово вытягивается из-за пригласительного.
// Время — секунды готового ролика. Хук добавлен перед исходником: всё из исходника сдвинуто на HOOK кадров.
export type Item = {
  kind: "track" | "big" | "thin" | "bold" | "beam";
  text: string;
  at: number;
  to: number;
  x: number; // центр; для align:left — левый край, right — правый
  y: number; // центр строки
  size: number;
  align?: "left" | "right";
  behind?: boolean; // слой за героиней, нужна маска
  oval?: boolean;
};
export const HOOK = 57;
export const CARD_FROM = 973; // первый кадр хука в исходнике (30 fps)
// Пока собрано начало: хук, девушка и первые перебивки
export const END = HOOK + 264;

export type Scene = {
  f: number; // кадры исходника
  to: number;
  fg?: string;
  fgFrom?: number;
  fgTo?: number;
  push: [number, number];
  ox?: number;
  oy?: number;
};
export const SCENES: Scene[] = [
  { f: 0, to: 79, push: [1, 1.03], ox: 560, oy: 900 },
  {
    f: 79,
    to: 158,
    fg: "B",
    fgFrom: 138,
    fgTo: 158,
    push: [1.03, 1.07],
    ox: 560,
    oy: 900,
  },
  { f: 158, to: 222, push: [1.0, 1.05] },
  { f: 222, to: 264, push: [1.0, 1.04] },
];
export const SOFT_CUTS = [158];

const S = 38; // мелкий текст: один размер на весь ролик
const src = (list: Item[]): Item[] =>
  list.map((i) => ({ ...i, at: i.at + HOOK / 30, to: i.to + HOOK / 30 }));
export const ITEMS: Item[] = src([
  {
    kind: "track",
    text: "ЕКАТЕРИНБУРГ",
    at: 0,
    to: 1.72,
    x: 540,
    y: 540,
    size: 132,
  },
  {
    kind: "thin",
    text: "если вы не купили",
    at: 0.84,
    to: 2.74,
    x: 540,
    y: 1410,
    size: S,
  },
  {
    kind: "big",
    text: "ПОДАРКИ",
    at: 1.76,
    to: 2.74,
    x: 540,
    y: 540,
    size: 190,
  },
  {
    kind: "thin",
    text: "на Новый год",
    at: 2.16,
    to: 2.74,
    x: 540,
    y: 1460,
    size: S,
  },
  {
    kind: "thin",
    text: "мы знаем, чем",
    at: 2.8,
    to: 4.34,
    x: 540,
    y: 1410,
    size: S,
  },
  {
    kind: "beam",
    text: "УДИВИТЬ",
    at: 3.44,
    to: 4.34,
    x: 540,
    y: 540,
    size: 190,
  },
  {
    kind: "thin",
    text: "даже тех",
    at: 3.88,
    to: 4.34,
    x: 540,
    y: 1460,
    size: S,
  },
  {
    kind: "thin",
    text: "у кого",
    at: 4.36,
    to: 5.27,
    x: 540,
    y: 1410,
    size: S,
  },
  {
    kind: "big",
    text: "ВСЁ ЕСТЬ",
    at: 4.62,
    to: 5.27,
    x: 540,
    y: 640,
    size: 218,
    behind: true,
  },
  {
    kind: "beam",
    text: "БАССЕЙН",
    at: 5.3,
    to: 6.9,
    x: 286,
    y: 660,
    size: 172,
    align: "left",
  },
  {
    kind: "thin",
    text: "на крыше небоскрёба",
    at: 5.78,
    to: 6.9,
    x: 291,
    y: 760,
    size: S,
    align: "left",
  },
  {
    kind: "thin",
    text: "это место, где можно",
    at: 6.94,
    to: 8.6,
    x: 60,
    y: 520,
    size: S,
    align: "left",
  },
  {
    kind: "beam",
    text: "ОТДОХНУТЬ",
    at: 7.98,
    to: 8.6,
    x: 57,
    y: 592,
    size: 104,
    align: "left",
  },
]);
