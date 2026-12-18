// Субтитры по нарезке (Whisper small + правки распознавания). Все с маленькой буквы.
export type Word = {text: string; start: number; end: number};
export type Page = {words: Word[]};

export const PAGES: Page[] = [
  {words: [{text: "сегодня", start: 0.00, end: 0.30}, {text: "выполняем", start: 0.30, end: 0.86}]},
  {words: [{text: "один", start: 0.86, end: 1.00}, {text: "из", start: 1.00, end: 1.18}]},
  {words: [{text: "наших", start: 1.18, end: 1.34}, {text: "любимых", start: 1.34, end: 1.82}]},
  {words: [{text: "комплексов", start: 1.82, end: 2.24}]},
  {words: [{text: "будем", start: 2.24, end: 2.38}, {text: "выполнять", start: 2.38, end: 2.82}]},
  {words: [{text: "абдоминопластику", start: 2.82, end: 4.18}]},
  {words: [{text: "у", start: 4.26, end: 4.26}, {text: "нас", start: 4.26, end: 4.38}]},
  {words: [{text: "есть", start: 4.38, end: 4.58}, {text: "перерастянутая", start: 4.58, end: 5.30}]},
  {words: [{text: "вот", start: 5.30, end: 5.40}, {text: "такая", start: 5.40, end: 5.54}]},
  {words: [{text: "кожа", start: 5.54, end: 5.83}]},
  {words: [{text: "деформированная", start: 6.46, end: 7.04}, {text: "кожа", start: 7.04, end: 7.36}]},
  {words: [{text: "над", start: 7.36, end: 7.50}, {text: "пупком", start: 7.50, end: 7.94}]},
  {words: [{text: "вот", start: 8.18, end: 8.28}, {text: "это", start: 8.28, end: 8.42}]},
  {words: [{text: "все", start: 8.42, end: 8.58}, {text: "будем", start: 8.58, end: 8.78}]},
  {words: [{text: "убирать", start: 8.78, end: 9.26}, {text: "и", start: 9.26, end: 9.58}]},
  {words: [{text: "будем", start: 9.58, end: 9.76}, {text: "увеличивать", start: 9.76, end: 10.24}]},
  {words: [{text: "молочные", start: 10.24, end: 10.72}, {text: "железы", start: 10.72, end: 11.22}]},
  {words: [{text: "поставим", start: 11.34, end: 11.70}, {text: "примерно", start: 11.70, end: 12.10}]},
  {words: [{text: "300–320", start: 12.10, end: 13.16}, {text: "мл", start: 13.16, end: 14.08}]},
  {words: [{text: "импланта", start: 14.08, end: 14.52}]},
  {words: [{text: "сейчас", start: 14.56, end: 14.62}, {text: "будем", start: 14.62, end: 14.84}]},
  {words: [{text: "делать", start: 14.84, end: 15.06}, {text: "детальную", start: 15.06, end: 15.96}]},
  {words: [{text: "разметку", start: 15.96, end: 16.44}, {text: "и", start: 16.44, end: 16.54}]},
  {words: [{text: "уже", start: 16.54, end: 16.70}, {text: "более", start: 16.70, end: 16.92}]},
  {words: [{text: "точно", start: 16.92, end: 17.18}, {text: "определяться", start: 17.18, end: 17.72}]},
  {words: [{text: "с", start: 17.72, end: 17.90}, {text: "пациентом", start: 17.90, end: 18.60}]},
  {words: [{text: "какие", start: 18.60, end: 18.98}, {text: "будем", start: 18.98, end: 19.22}]},
  {words: [{text: "ставить", start: 19.22, end: 19.62}]},
];
