// Сценарий текста для версии «слово за головой». Время — секунды по расшифровке голоса.
// big   — крупное слово капсом; behind: true — слой ЗА героиней (нужна маска fg_*.webm).
//         Голова закрывает слово только у названий причин (ОТДЫХ, ВСЁ, НИ О ЧЁМ), остальные стоят выше макушки
// hook  — заголовок ролика: цифра прокручивается 1-2-3, слово поднимается из-за головы
// thin  — тонкая строка, bold — жирная мелкая, beam — жирное слово, которое открывает световая полоса
export type Item = {
  kind: 'hook' | 'big' | 'thin' | 'bold' | 'beam';
  text: string;
  at: number;
  to: number;
  x: number; // центр; для align:left — левый край, right — правый
  y: number; // центр строки
  size: number;
  align?: 'left' | 'right';
  behind?: boolean;
  gap?: number; // разрядка — чтобы голова встала между цифрами
  oval?: boolean;
};

// Сцены исходника (кадры 30 к/с). fg — вырезанная героиня этой сцены.
// push — плавный наезд за сцену, ox/oy — точка наезда (лицо), dim — мягкое затемнение фона за словом
export const SCENES = [
  {f: 0, to: 150, fg: 'A', push: [1.0, 1.05], ox: 600, oy: 950, dim: 0.42},
  {f: 150, to: 305, fg: 'B', push: [1.05, 1.0], ox: 600, oy: 750, dim: 0.35},
  {f: 305, to: 391, push: [1.0, 1.05], ox: 540, oy: 900, dim: 0},
  {f: 391, to: 441, push: [1.05, 1.0], ox: 540, oy: 900, dim: 0.2},
  {f: 441, to: 489, push: [1.0, 1.05], ox: 540, oy: 900, dim: 0.08},
  {f: 489, to: 591, fg: 'D', push: [1.0, 1.05], ox: 620, oy: 800, dim: 0.35},
  {f: 591, to: 622, push: [1.0, 1.03], ox: 540, oy: 900, dim: 0.28},
  {f: 622, to: 651, push: [1.03, 1.0], ox: 540, oy: 900, dim: 0.28},
  {f: 651, to: 681, push: [1.0, 1.03], ox: 540, oy: 900, dim: 0.28},
  {f: 681, to: 712, push: [1.03, 1.0], ox: 540, oy: 900, dim: 0.28},
  {f: 712, to: 744, push: [1.0, 1.03], ox: 540, oy: 900, dim: 0.28},
  {f: 744, to: 838, fg: 'F', push: [1.0, 1.05], ox: 600, oy: 850, dim: 0.5},
  {f: 838, to: 880, push: [1.04, 1.0], ox: 540, oy: 900, dim: 0.28},
  {f: 880, to: 1002, fg: 'G', push: [1.0, 1.05], ox: 520, oy: 850, dim: 0.45},
  {f: 1002, to: 1233, fg: 'H', push: [1.0, 1.05], ox: 580, oy: 850, dim: 0.5},
  {f: 1233, to: 1424, fg: 'I', push: [1.0, 1.05], ox: 560, oy: 880, dim: 0.28},
] as {f: number; to: number; fg?: string; push: [number, number]; ox: number; oy: number; dim: number}[];

export const ITEMS: Item[] = [
  // Хук
  {kind: 'hook', text: '3 ПРИЧИНЫ', at: 0, to: 3.45, x: 540, y: 690, size: 146, behind: true},
  {kind: 'thin', text: 'почему пригласительный', at: 1.38, to: 2.5, x: 80, y: 574, size: 47, align: 'left'},
  {kind: 'thin', text: 'в SKY — лучший', at: 2.56, to: 4.95, x: 80, y: 574, size: 47, align: 'left'},
  {kind: 'beam', text: 'ПОДАРОК', at: 3.55, to: 4.95, x: 540, y: 690, size: 165, behind: true},
  {kind: 'bold', text: 'на Новый год', at: 4.14, to: 4.95, x: 1000, y: 574, size: 40, align: 'right'},
  // 01
  {kind: 'big', text: '1', at: 5.06, to: 7.05, x: 250, y: 560, size: 296, behind: true},
  {kind: 'thin', text: 'это возможность устроить себе', at: 5.66, to: 7.05, x: 80, y: 340, size: 43, align: 'left'},
  {kind: 'thin', text: 'настоящий', at: 7.16, to: 8.4, x: 80, y: 385, size: 54, align: 'left'},
  {kind: 'big', text: 'ОТДЫХ', at: 7.6, to: 8.4, x: 540, y: 540, size: 205, behind: true},
  {kind: 'thin', text: 'не выезжая из', at: 8.48, to: 10.12, x: 80, y: 395, size: 50, align: 'left'},
  {kind: 'big', text: 'ЕКАТЕРИНБУРГА', at: 9.15, to: 10.12, x: 540, y: 475, size: 103, behind: true},
  // бассейны
  {kind: 'thin', text: 'в нашем комплексе', at: 10.26, to: 13.7, x: 90, y: 420, size: 43, align: 'left'},
  {kind: 'big', text: '2', at: 11.3, to: 13.7, x: 175, y: 600, size: 287},
  {kind: 'thin', text: 'панорамных', at: 11.6, to: 13.7, x: 310, y: 545, size: 65, align: 'left'},
  {kind: 'beam', text: 'БАССЕЙНА', at: 12.1, to: 13.7, x: 305, y: 635, size: 90, align: 'left'},
  {kind: 'thin', text: 'под открытым небом', at: 12.68, to: 13.7, x: 312, y: 725, size: 43, align: 'left'},
  {kind: 'thin', text: 'тёплая', at: 13.8, to: 14.62, x: 540, y: 560, size: 65},
  {kind: 'beam', text: 'ВОДА', at: 14.05, to: 14.62, x: 540, y: 670, size: 148},
  {kind: 'thin', text: 'и невероятный', at: 14.72, to: 16.25, x: 90, y: 450, size: 54, align: 'left'},
  {kind: 'big', text: 'ВИД', at: 15.1, to: 16.25, x: 362, y: 610, size: 235},
  {kind: 'thin', text: 'на город', at: 15.42, to: 16.25, x: 90, y: 770, size: 54, align: 'left'},
  // 02
  {kind: 'big', text: '2', at: 16.5, to: 17.42, x: 345, y: 610, size: 296, behind: true},
  {kind: 'thin', text: 'у нас есть', at: 17.2, to: 19.65, x: 80, y: 400, size: 50, align: 'left'},
  {kind: 'big', text: 'ВСЁ', at: 17.5, to: 19.65, x: 540, y: 590, size: 287, behind: true},
  {kind: 'thin', text: 'для полноценного', at: 17.8, to: 19.65, x: 540, y: 1420, size: 47},
  {kind: 'beam', text: 'ОТДЫХА', at: 18.9, to: 19.65, x: 540, y: 1495, size: 73},
  // уединение и VIP
  {kind: 'thin', text: 'если хочется', at: 19.75, to: 22.15, x: 540, y: 560, size: 54},
  {kind: 'beam', text: 'УЕДИНЁННОГО', at: 20.4, to: 22.15, x: 540, y: 655, size: 103},
  {kind: 'thin', text: 'отдыха', at: 21.2, to: 22.15, x: 540, y: 750, size: 65},
  {kind: 'thin', text: 'можно забронировать', at: 22.24, to: 24.75, x: 540, y: 465, size: 54},
  {kind: 'thin', text: 'отдельную', at: 23.16, to: 24.75, x: 540, y: 550, size: 54},
  {kind: 'beam', text: 'VIP-КОМНАТУ', at: 23.75, to: 24.75, x: 540, y: 655, size: 108},
  // 55 этаж, бар
  {kind: 'thin', text: 'на', at: 25.0, to: 26.3, x: 255, y: 582, size: 62, align: 'right'},
  {kind: 'big', text: '55', at: 25.05, to: 26.3, x: 385, y: 560, size: 170},
  {kind: 'thin', text: 'этаже', at: 25.8, to: 26.3, x: 515, y: 582, size: 62, align: 'left'},
  {kind: 'thin', text: 'есть', at: 26.3, to: 27.9, x: 85, y: 552, size: 58, align: 'left'},
  {kind: 'beam', text: 'БАР', at: 26.5, to: 27.9, x: 228, y: 530, size: 150, align: 'left'},
  {kind: 'thin', text: 'где вы можете', at: 27.2, to: 27.9, x: 612, y: 552, size: 50, align: 'left'},
  {kind: 'thin', text: 'полноценно', at: 27.95, to: 29.28, x: 540, y: 600, size: 65},
  {kind: 'beam', text: 'ПЕРЕКУСИТЬ', at: 28.4, to: 29.28, x: 540, y: 700, size: 115},
  // парения
  {kind: 'thin', text: 'а для особого', at: 29.4, to: 31.2, x: 80, y: 560, size: 50, align: 'left'},
  {kind: 'big', text: 'РАССЛАБЛЕНИЯ', at: 30.0, to: 31.2, x: 540, y: 640, size: 110, behind: true},
  {kind: 'thin', text: 'можно выбрать', at: 31.25, to: 33.35, x: 80, y: 465, size: 47, align: 'left'},
  {kind: 'thin', text: 'индивидуальные', at: 31.84, to: 33.35, x: 80, y: 532, size: 54, align: 'left'},
  {kind: 'big', text: 'ПАРЕНИЯ', at: 32.35, to: 33.35, x: 540, y: 645, size: 171, behind: true},
  // 03
  {kind: 'big', text: '3', at: 33.44, to: 35.0, x: 335, y: 690, size: 296, behind: true},
  {kind: 'thin', text: 'нашим гостям', at: 34.06, to: 35.0, x: 80, y: 480, size: 50, align: 'left'},
  {kind: 'thin', text: 'не нужно', at: 34.95, to: 36.32, x: 80, y: 545, size: 50, align: 'left'},
  {kind: 'big', text: 'НИ О ЧЁМ', at: 35.15, to: 36.32, x: 540, y: 715, size: 162, behind: true},
  {kind: 'bold', text: 'думать', at: 35.7, to: 36.32, x: 1000, y: 545, size: 50, align: 'right'},
  {kind: 'bold', text: '+ халат', at: 36.42, to: 39.2, x: 90, y: 540, size: 54, align: 'left'},
  {kind: 'bold', text: '+ полотенца', at: 36.74, to: 39.2, x: 90, y: 630, size: 54, align: 'left'},
  {kind: 'bold', text: '+ тапочки', at: 37.44, to: 39.2, x: 575, y: 540, size: 54, align: 'left'},
  {kind: 'bold', text: '+ парковка', at: 38.3, to: 39.2, x: 575, y: 630, size: 54, align: 'left'},
  {kind: 'thin', text: 'уже входит в', at: 39.3, to: 41.05, x: 80, y: 480, size: 50, align: 'left'},
  {kind: 'beam', text: 'СТОИМОСТЬ', at: 39.85, to: 41.05, x: 540, y: 575, size: 141, behind: true},
  // финал
  {kind: 'big', text: 'ОТПРАВЬТЕ', at: 41.15, to: 43.75, x: 540, y: 655, size: 143, behind: true},
  {kind: 'thin', text: 'это видео тому', at: 41.75, to: 43.75, x: 80, y: 480, size: 50, align: 'left'},
  {kind: 'thin', text: 'кто всё ещё спрашивает', at: 42.68, to: 43.75, x: 80, y: 548, size: 50, align: 'left'},
  {kind: 'big', text: 'НОВЫЙ ГОД', at: 44.45, to: 45.35, x: 540, y: 655, size: 143, behind: true},
  {kind: 'thin', text: 'кажется', at: 45.4, to: 47.6, x: 80, y: 430, size: 50, align: 'left'},
  {kind: 'big', text: 'НАМЁК', at: 45.85, to: 47.6, x: 540, y: 600, size: 191, behind: true, oval: true},
  {kind: 'bold', text: 'достаточно понятный', at: 46.26, to: 47.6, x: 1000, y: 430, size: 40, align: 'right'},
];

// Живые кадры комплекса вокруг героини (сцена «есть всё») — из этого же исходника
export const CARDS = [
  {src: 'pool', at: 17.75, x: 60, y: 720, r: -5},
  {src: 'sauna', at: 18.05, x: 815, y: 690, r: 4},
  {src: 'bar', at: 18.35, x: 790, y: 1050, r: -4},
];
export const CARDS_TO = 19.65;

// Переписка в финале: вопрос и ответ-намёк
export const CHAT = [
  {text: 'что тебе подарить?', from: 43.9, typed: 44.8, sent: 44.95, y: 1325, me: false},
  {text: 'пригласительный в SKY', from: 45.45, typed: 46.6, sent: 46.75, y: 1423, me: true},
];
