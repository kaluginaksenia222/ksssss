import {loadFont} from '@remotion/fonts';
import {staticFile} from 'remotion';

// Шрифт заказчика — Stolzl (один файл, жирное начертание). Всё оформление ролика — им.
export const fontsLoaded = loadFont({family: 'Stolzl', url: staticFile('fonts/stolzl.ttf'), weight: '400'});

export const F = {s: 'Stolzl, sans-serif'};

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
