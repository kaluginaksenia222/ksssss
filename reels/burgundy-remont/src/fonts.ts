import {loadFont} from '@remotion/fonts';
import {staticFile} from 'remotion';

// Кириллица и латиница — разные файлы, поэтому разные семейства; браузер берёт нужное по символу.
const files: {family: string; file: string; weight: string; style?: string}[] = [
  {family: 'OswaldCyr', file: 'oswald-cyrillic-600-normal.woff2', weight: '600'},
  {family: 'OswaldLat', file: 'oswald-latin-600-normal.woff2', weight: '600'},
  {family: 'InterCyr', file: 'inter-cyrillic-400-normal.woff2', weight: '400'},
  {family: 'InterLat', file: 'inter-latin-400-normal.woff2', weight: '400'},
  {family: 'InterCyr', file: 'inter-cyrillic-500-normal.woff2', weight: '500'},
  {family: 'InterLat', file: 'inter-latin-500-normal.woff2', weight: '500'},
  {family: 'GreatVibesCyr', file: 'great-vibes-cyrillic-400-normal.woff2', weight: '400'},
  {family: 'GreatVibesLat', file: 'great-vibes-latin-400-normal.woff2', weight: '400'},
  {family: 'PlayfairCyr', file: 'playfair-display-cyrillic-400-italic.woff2', weight: '400', style: 'italic'},
  {family: 'PlayfairLat', file: 'playfair-display-latin-400-italic.woff2', weight: '400', style: 'italic'},
];

export const fontsLoaded = Promise.all(
  files.map(({family, file, weight, style}) =>
    loadFont({family, url: staticFile(`fonts/${file}`), weight, style}),
  ),
);

export const F = {
  caps: 'OswaldCyr, OswaldLat, sans-serif',
  body: 'InterCyr, InterLat, sans-serif',
  script: 'GreatVibesCyr, GreatVibesLat, cursive',
  serif: 'PlayfairCyr, PlayfairLat, serif',
};

export const C = {
  burgundy: '#6E1527',
  burgundyDeep: '#4E0D1A',
  paint: '#B02A42',
  cream: '#F2E9DD',
  ink: '#141011',
  white: '#FFFFFF',
};
