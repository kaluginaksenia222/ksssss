import {loadFont} from '@remotion/fonts';
import {staticFile} from 'remotion';

// Заголовки — Platform LC (капс), субтитры — Platform.
// ВРЕМЕННО, пока нет файлов Platform: Oswald (узкий капс) и Manrope.
// Когда появятся файлы — положить в public/fonts и поменять имена ниже.
const files: {family: string; file: string; weight: string}[] = [
  {family: 'TitleCyr', file: 'oswald-cyrillic-600-normal.woff2', weight: '600'},
  {family: 'TitleLat', file: 'oswald-latin-600-normal.woff2', weight: '600'},
  {family: 'SubCyr', file: 'manrope-cyrillic-400-normal.woff2', weight: '400'},
  {family: 'SubLat', file: 'manrope-latin-400-normal.woff2', weight: '400'},
  {family: 'SubCyr', file: 'manrope-cyrillic-500-normal.woff2', weight: '500'},
  {family: 'SubLat', file: 'manrope-latin-500-normal.woff2', weight: '500'},
];

export const fontsLoaded = Promise.all(
  files.map(({family, file, weight}) => loadFont({family, url: staticFile(`fonts/${file}`), weight})),
);

export const TITLE = 'TitleLat, TitleCyr, sans-serif';
export const SUB = 'SubLat, SubCyr, sans-serif';
