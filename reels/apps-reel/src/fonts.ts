import {loadFont} from '@remotion/fonts';
import {staticFile} from 'remotion';

// Шрифты заказчика — как в её видео Прагмы: Oswald (капс), Inter (субтитры, подписи), Great Vibes (рукописный).
const files: {family: string; file: string; weight: string}[] = [
  {family: 'OswaldCyr', file: 'oswald-cyrillic-600-normal.woff2', weight: '600'},
  {family: 'OswaldLat', file: 'oswald-latin-600-normal.woff2', weight: '600'},
  {family: 'InterCyr', file: 'inter-cyrillic-400-normal.woff2', weight: '400'},
  {family: 'InterLat', file: 'inter-latin-400-normal.woff2', weight: '400'},
  {family: 'InterCyr', file: 'inter-cyrillic-500-normal.woff2', weight: '500'},
  {family: 'InterLat', file: 'inter-latin-500-normal.woff2', weight: '500'},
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

// пастель из присланного примера
export const C = {
  white: '#FFFFFF',
  paper: '#F6F4F1',
  ink: '#1E1B1A',
  grey: 'rgba(30,27,26,0.42)',
  blue: '#A9D8FF',
  mint: '#A8F0CB',
  pink: '#FFA6DC',
  butter: '#FFF0A6',
  lilac: '#CDB9FF',
  rec: '#FF3B30',
};
