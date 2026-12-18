import {loadFont} from '@remotion/fonts';
import {staticFile} from 'remotion';

const files: {family: string; file: string; weight: string}[] = [
  {family: 'ComfortaaCyr', file: 'comfortaa-cyrillic-700-normal.woff2', weight: '700'},
  {family: 'ComfortaaLat', file: 'comfortaa-latin-700-normal.woff2', weight: '700'},
  {family: 'PTMonoCyr', file: 'pt-mono-cyrillic-400-normal.woff2', weight: '400'},
  {family: 'PTMonoLat', file: 'pt-mono-latin-400-normal.woff2', weight: '400'},
];

export const fontsLoaded = Promise.all(
  files.map(({family, file, weight}) => loadFont({family, url: staticFile(`fonts/${file}`), weight})),
);

export const F = {
  round: 'ComfortaaCyr, ComfortaaLat, sans-serif', // мягкий округлый — как на референсе
  type: 'PTMonoCyr, PTMonoLat, monospace', // «печатная машинка»
};

// яркие праздничные цвета коллекции
export const C = {
  red: '#D7192D',
  redDeep: '#A50F22',
  green: '#11873F',
  greenDeep: '#0B5E2C',
  white: '#FFFFFF',
  cream: '#FFF8EC',
};
