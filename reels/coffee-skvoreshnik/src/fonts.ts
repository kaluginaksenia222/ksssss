import {loadFont} from '@remotion/fonts';
import {staticFile} from 'remotion';

// Шрифты стиля «говорящая голова с приёмами» (как в рилс про бургунди).
const files: {family: string; file: string; weight: string}[] = [
  {family: 'OswaldCyr', file: 'oswald-cyrillic-600-normal.woff2', weight: '600'},
  {family: 'OswaldLat', file: 'oswald-latin-600-normal.woff2', weight: '600'},
  {family: 'InterCyr', file: 'inter-cyrillic-400-normal.woff2', weight: '400'},
  {family: 'InterLat', file: 'inter-latin-400-normal.woff2', weight: '400'},
  {family: 'GreatVibesCyr', file: 'great-vibes-cyrillic-400-normal.woff2', weight: '400'},
  {family: 'GreatVibesLat', file: 'great-vibes-latin-400-normal.woff2', weight: '400'},
];

export const fontsLoaded = Promise.all(
  files.map(({family, file, weight}) => loadFont({family, url: staticFile(`fonts/${file}`), weight})),
);

export const F = {
  caps: 'OswaldCyr, OswaldLat, sans-serif',
  body: 'InterCyr, InterLat, sans-serif',
  script: 'GreatVibesCyr, GreatVibesLat, cursive',
};

// цвета коллекции Pragma
export const C = {
  red: '#D7192D',
  green: '#11873F',
  cream: '#F4EEE6',
  ink: '#141011',
  white: '#FFFFFF',
  pink: '#FF3D8B',
  orange: '#FF8A1F',
  coffee: '#3A2418',
  coffeeDeep: '#24150E',
  crema: '#C8996A',
};
