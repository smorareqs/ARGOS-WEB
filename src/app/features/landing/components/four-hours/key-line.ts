import { ARGOS_MARK_PATH } from '../../../../shared/atoms/logo/logo.component';

/** Vuelta de la greca, en pasos: entra por la izquierda, se enrolla y sale abajo. */
const KEY: readonly (readonly [number, number])[] = [
  [0, 0], [4, 0], [4, 4], [1, 4], [1, 2], [2, 2], [2, 3], [3, 3], [3, 1], [0, 1], [0, 5],
];
/** Los puntos del símbolo de ARGOS (cuadrícula de 48), del piso al centro. */
const HOUSE = corners(ARGOS_MARK_PATH);
/** El grosor del símbolo en su cuadrícula; define su tamaño para un trazo dado. */
const MARK_STROKE = 4.6;

function corners(path: string): readonly (readonly [number, number])[] {
  let [x, y] = [0, 0];
  return [...path.matchAll(/([MLlHhVv])([^A-Za-z]*)/g)].map(([, cmd, args]) => {
    const [a, b] = args.trim().split(/[ ,]+/).map(Number);
    if (cmd === 'l') [x, y] = [x + a, y + b];
    else if (cmd === 'H') x = a;
    else if (cmd === 'h') x += a;
    else if (cmd === 'V') y = a;
    else if (cmd === 'v') y += a;
    else [x, y] = [a, b];
    return [x, y] as const;
  });
}

export interface KeyLine {
  readonly d: string;
  readonly total: number;
  /** Cuánta línea va dibujada cuando la lectura llega a la altura `y`. */
  at(y: number): number;
}

/**
 * Una sola línea en ángulos rectos: baja por la izquierda, da una vuelta de
 * greca junto a cada hora y termina trazando la casa de ARGOS en `floor`.
 * `marks` son las alturas (px) donde empieza cada vuelta y `step` su paso.
 */
export function keyLine(marks: readonly number[], floor: number, houseX: number, step: number, stroke: number): KeyLine {
  const x0 = stroke / 2;
  const pts: [number, number][] = [[x0, 0]];
  /** Altura de lectura → largo dibujado, en puntos que solo crecen. */
  const stops: [number, number][] = [[0, 0]];
  let total = 0;
  const go = (x: number, y: number) => {
    const [px, py] = pts[pts.length - 1];
    total += Math.hypot(x - px, y - py);
    pts.push([x, y]);
  };
  for (const top of marks) {
    go(x0, top);
    stops.push([top, total]);
    for (const [kx, ky] of KEY.slice(1)) go(x0 + kx * step, top + ky * step);
    stops.push([top + step * 5, total]);
  }
  const k = stroke / MARK_STROKE;
  const top = floor - 40 * k;
  stops.push([top, total + top - pts[pts.length - 1][1]]);
  go(x0, floor);
  for (const [hx, hy] of HOUSE) go(houseX + (hx - 7) * k, floor + (hy - 43) * k);
  stops.push([floor + 40, total]);

  return {
    d: 'M' + pts.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L'),
    total,
    at: (y) => {
      const i = stops.findIndex(([sy]) => sy > y);
      if (i < 0) return total;
      if (i === 0) return 0;
      const [ay, al] = stops[i - 1];
      const [by, bl] = stops[i];
      return al + ((y - ay) / (by - ay)) * (bl - al);
    },
  };
}
