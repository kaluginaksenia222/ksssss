import {loadFont} from '@remotion/fonts';
import {staticFile} from 'remotion';

// Шрифты как в референсе заказчика и в прошлом рилс (бургунди): тонкий Inter + рукописный Great Vibes.
const files: {family: string; file: string; weight: string}[] = [
  {family: 'InterCyr', file: 'inter-cyrillic-300-normal.woff2', weight: '300'},
  {family: 'InterLat', file: 'inter-latin-300-normal.woff2', weight: '300'},
  {family: 'InterCyr', file: 'inter-cyrillic-400-normal.woff2', weight: '400'},
  {family: 'InterLat', file: 'inter-latin-400-normal.woff2', weight: '400'},
  {family: 'GreatVibesCyr', file: 'great-vibes-cyrillic-400-normal.woff2', weight: '400'},
  {family: 'GreatVibesLat', file: 'great-vibes-latin-400-normal.woff2', weight: '400'},
  // для старой версии v1
  {family: 'ComfortaaCyr', file: 'comfortaa-cyrillic-700-normal.woff2', weight: '700'},
  {family: 'ComfortaaLat', file: 'comfortaa-latin-700-normal.woff2', weight: '700'},
  {family: 'PTMonoCyr', file: 'pt-mono-cyrillic-400-normal.woff2', weight: '400'},
  {family: 'PTMonoLat', file: 'pt-mono-latin-400-normal.woff2', weight: '400'},
];

export const fontsLoaded = Promise.all(
  files.map(({family, file, weight}) => loadFont({family, url: staticFile(`fonts/${file}`), weight})),
);

export const F = {
  body: 'InterCyr, InterLat, sans-serif', // тонкий, как «дофаминовый монтаж» на референсе
  script: 'GreatVibesCyr, GreatVibesLat, cursive', // рукописная строка, как «(делегировала Claude)»
  round: 'ComfortaaCyr, ComfortaaLat, sans-serif',
  type: 'PTMonoCyr, PTMonoLat, monospace',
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
