// Dibujos de los íconos a tinta (`app-ink-icon`), lienzo 40×40.
//
// Cada ícono tiene un color de mancha (`c`, y `c2` si lleva un segundo color) y
// una lista de piezas. Cada pieza es una figura (ver ink.mjs) con:
//   fill: 'c' | 'c2' → mancha de color desplazada · 'w' → hueco blanco exacto
//   ink:  false para piezas que solo llevan color (por defecto llevan trazo)
//   w:    grosor máximo del trazo (2.3 por defecto; detalles ~1.6)
//   move: clase de la pieza que se mueve al pasar el cursor (ver emit.mjs)
//
// Reglas: objetos reconocibles de la operación, pocos trazos (debe leerse a
// 24 px), nada de caras ni ojos (regla 1 de reglas-visuales.md).

const ray = (cx, cy, a, r0, r1) => {
  const t = (a * Math.PI) / 180;
  return { t: 'line', pts: [[cx + Math.cos(t) * r0, cy + Math.sin(t) * r0], [cx + Math.cos(t) * r1, cy + Math.sin(t) * r1]], w: 1.9 };
};

function gear(cx, cy, ro, ri, teeth) {
  const pts = [];
  for (let i = 0; i < teeth; i++) {
    const a = (i / teeth) * Math.PI * 2;
    const s = (Math.PI * 2) / teeth;
    for (const [da, r] of [[-0.26, ri], [-0.16, ro], [0.16, ro], [0.26, ri]]) {
      pts.push([cx + Math.cos(a + da * s * 2.2) * r, cy + Math.sin(a + da * s * 2.2) * r]);
    }
  }
  return pts;
}

export const PALETTE = {
  gold: '#F2C46B',
  terracotta: '#EE9F7A',
  sky: '#9CCBD6',
  kraft: '#E6BE86',
  coral: '#F09C8C',
  apricot: '#F6B37F',
  aqua: '#8FCFCB',
  mint: '#A8D5C2',
  sage: '#B9D59B',
  sand: '#EBCB9A',
  blue: '#93BCD6',
  stone: '#C5D3CF',
};

export const ICONS = {
  // Inicio · el día de hoy.
  sun: {
    c: PALETTE.gold,
    parts: [
      { t: 'ellipse', cx: 20, cy: 20, rx: 7.6, fill: 'c' },
      ...[0, 45, 90, 135, 180, 225, 270, 315].map((a) => ({ ...ray(20, 20, a, 11.2, 15.4), move: 'spin' })),
    ],
  },
  house: {
    c: PALETTE.terracotta,
    parts: [
      { t: 'poly', pts: [[9.5, 19], [20, 9.5], [30.5, 19], [30.5, 33], [9.5, 33]], close: true, fill: 'c', ink: false },
      { t: 'poly', pts: [[5.5, 20.5], [20, 7.5], [34.5, 20.5]] },
      { t: 'poly', pts: [[9.5, 18], [9.5, 33], [30.5, 33], [30.5, 18]] },
      { t: 'rect', r: [17, 24.5, 6, 8.5], fill: 'w', w: 1.9 },
      { t: 'line', pts: [[26, 11], [26, 15.5]], w: 1.9 },
      { t: 'rect', r: [12.5, 22, 3.2, 3.2], fill: 'w', w: 1.4, move: 'glow' },
    ],
  },
  // Itinerario · tabla con la lista del día.
  clipboard: {
    c: PALETTE.sky,
    parts: [
      { t: 'rect', r: [9, 8, 22, 27], fill: 'c' },
      { t: 'rect', r: [15, 5.5, 10, 5], fill: 'w', w: 1.9 },
      { t: 'poly', pts: [[13, 17], [14.8, 19], [17.8, 15.2]], w: 1.8, move: 'tick' },
      { t: 'line', pts: [[20.5, 17.5], [27, 17.5]], w: 1.6 },
      { t: 'poly', pts: [[13, 24], [14.8, 26], [17.8, 22.2]], w: 1.8, move: 'tick' },
      { t: 'line', pts: [[20.5, 24.5], [26, 24.5]], w: 1.6 },
      { t: 'line', pts: [[13.5, 30.5], [17, 30.5]], w: 1.6 },
      { t: 'line', pts: [[20.5, 30.5], [25, 30.5]], w: 1.6 },
    ],
  },
  box: {
    c: PALETTE.kraft,
    parts: [
      { t: 'poly', pts: [[6.5, 13], [20, 7.5], [33.5, 13], [33.5, 28.5], [20, 34], [6.5, 28.5]], close: true, fill: 'c', ink: false },
      { t: 'poly', pts: [[6.5, 13], [20, 7.5], [33.5, 13], [20, 18.5]], close: true },
      { t: 'poly', pts: [[6.5, 13], [6.5, 28.5], [20, 34], [33.5, 28.5], [33.5, 13]] },
      { t: 'line', pts: [[20, 18.5], [20, 34]] },
      { t: 'line', pts: [[13, 10.4], [26.5, 15.8]], w: 1.6, move: 'tape' },
    ],
  },
  // Mantenimiento · llave inglesa.
  wrench: {
    c: PALETTE.coral,
    parts: [
      { t: 'ellipse', cx: 12.5, cy: 12.5, rx: 7, fill: 'c', ink: false },
      { t: 'poly', pts: [[14.6, 18.2], [18.2, 14.6], [33.2, 29.4], [29.4, 33.2]], close: true, fill: 'c', ink: false },
      { t: 'ellipse', cx: 12.5, cy: 12.5, rx: 7, from: 72, to: 198, close: false },
      { t: 'ellipse', cx: 12.5, cy: 12.5, rx: 7, from: 252, to: 378, close: false },
      { t: 'poly', pts: [[5.9, 10.3], [10, 11.7], [11.7, 10], [10.3, 5.9]], w: 1.9 },
      { t: 'line', pts: [[14.6, 18.9], [29, 33.2]] },
      { t: 'line', pts: [[18.9, 14.6], [33.2, 29]] },
      { t: 'curve', pts: [[29, 33.2], [32.6, 32.6], [33.2, 29]], w: 2 },
      { t: 'ellipse', cx: 29.3, cy: 29.3, rx: 1.1, w: 1.3, move: 'glow' },
    ],
  },
  // Reservas · maleta de la llegada.
  suitcase: {
    c: PALETTE.apricot,
    parts: [
      { t: 'rect', r: [7, 14, 26, 18], fill: 'c' },
      { t: 'poly', pts: [[15, 14], [15, 9], [25, 9], [25, 14]], w: 2 },
      { t: 'line', pts: [[13, 14.5], [13, 31.5]], w: 1.7 },
      { t: 'line', pts: [[27, 14.5], [27, 31.5]], w: 1.7 },
      { t: 'ellipse', cx: 12, cy: 34.2, rx: 1.6, w: 1.5 },
      { t: 'ellipse', cx: 28, cy: 34.2, rx: 1.6, w: 1.5 },
      { t: 'line', pts: [[18, 21], [22, 21]], w: 1.6, move: 'hop' },
    ],
  },
  // Áreas comunes · sombrilla junto al agua.
  umbrella: {
    c: PALETTE.aqua,
    c2: PALETTE.gold,
    parts: [
      { t: 'curve', close: true, fill: 'c2', ink: false, pts: [[6, 19], [11, 10.5], [20, 7], [29, 10.5], [34, 19]] },
      { t: 'curve', pts: [[6, 19.5], [9, 11.5], [20, 6.5], [31, 11.5], [34, 19.5]], move: 'sway' },
      { t: 'curve', pts: [[6, 19.5], [9.6, 17.6], [13, 19.5], [16.5, 17.6], [20, 19.5], [23.5, 17.6], [27, 19.5], [30.4, 17.6], [34, 19.5]], w: 1.8 },
      { t: 'line', pts: [[20, 7], [22.6, 31]], w: 2 },
      { t: 'curve', close: true, fill: 'c', ink: false, pts: [[4, 31], [12, 29], [20, 31], [28, 29], [36, 31], [36, 35.5], [4, 35.5]] },
      { t: 'curve', pts: [[4, 31.5], [8, 29.4], [12, 31.5], [16, 29.4], [20, 31.5], [24, 29.4], [28, 31.5], [32, 29.4], [36, 31.5]], w: 1.8 },
    ],
  },
  car: {
    c: PALETTE.coral,
    parts: [
      { t: 'poly', close: true, fill: 'c', pts: [[4.5, 27.5], [5, 21], [10.5, 19], [14.5, 12.5], [26, 12.5], [30.5, 19], [35.5, 21], [35.5, 27.5]] },
      { t: 'poly', pts: [[13, 19], [16, 15], [19.5, 15], [19.5, 19]], close: true, fill: 'w', w: 1.6 },
      { t: 'poly', pts: [[22.5, 15], [25, 15], [28, 19], [22.5, 19]], close: true, fill: 'w', w: 1.6 },
      { t: 'ellipse', cx: 12, cy: 28, rx: 3.6, fill: 'w', move: 'roll' },
      { t: 'ellipse', cx: 28, cy: 28, rx: 3.6, fill: 'w', move: 'roll' },
    ],
  },
  chat: {
    c: PALETTE.mint,
    c2: PALETTE.gold,
    parts: [
      { t: 'curve', close: true, fill: 'c', pts: [[6, 9], [25, 8], [26.5, 21], [14, 22], [8.5, 26.5], [9.5, 22], [5.5, 21]] },
      { t: 'curve', close: true, fill: 'c2', move: 'pop', pts: [[20.5, 18.5], [33.5, 18], [34.5, 29.5], [32, 33.5], [31.8, 30.2], [21, 30.5]] },
      { t: 'line', pts: [[10.5, 13.5], [21, 13.2]], w: 1.6 },
      { t: 'line', pts: [[10.5, 17.2], [16.5, 17]], w: 1.6 },
    ],
  },
  people: {
    c: PALETTE.sage,
    c2: PALETTE.gold,
    parts: [
      { t: 'ellipse', cx: 26, cy: 14, rx: 4.2, fill: 'c2' },
      { t: 'curve', pts: [[19, 32], [20, 24.5], [26, 21.5], [32, 24.5], [34, 32]], fill: 'c2', move: 'nod' },
      { t: 'ellipse', cx: 14.5, cy: 13, rx: 4.8, fill: 'c' },
      { t: 'curve', pts: [[5.5, 33], [6.5, 23.5], [14.5, 20.5], [22.5, 23.5], [23.5, 33]], fill: 'c' },
    ],
  },
  // RRHH · gafete.
  badge: {
    c: PALETTE.sand,
    c2: PALETTE.sky,
    parts: [
      { t: 'rect', r: [9.5, 10, 21, 25], fill: 'c' },
      { t: 'rect', r: [16.5, 6, 7, 6], fill: 'w', w: 1.8 },
      { t: 'ellipse', cx: 20, cy: 19.5, rx: 3.8, fill: 'c2', w: 1.8 },
      { t: 'line', pts: [[14, 27], [26, 27]], w: 1.7 },
      { t: 'line', pts: [[16, 30.8], [24, 30.8]], w: 1.5 },
    ],
  },
  chart: {
    c: PALETTE.blue,
    c2: PALETTE.gold,
    parts: [
      { t: 'rect', r: [7, 23, 6, 10], fill: 'c', w: 1.9 },
      { t: 'rect', r: [16, 18, 6, 15], fill: 'c', w: 1.9 },
      { t: 'rect', r: [25, 12, 6, 21], fill: 'c2', w: 1.9, move: 'grow' },
      { t: 'line', pts: [[4.5, 33.5], [35.5, 33.5]] },
      { t: 'curve', pts: [[6, 17], [13, 11.5], [19, 12.5], [29, 5]], w: 1.7 },
      { t: 'poly', pts: [[25, 4.6], [29.6, 4.6], [29, 9]], w: 1.7 },
    ],
  },
  bell: {
    c: PALETTE.gold,
    parts: [
      { t: 'curve', close: true, fill: 'c', ink: false, pts: [[10.5, 27], [11.5, 16], [20, 9], [28.5, 16], [29.5, 27], [33, 29.5], [7, 29.5]] },
      { t: 'curve', pts: [[7, 29.5], [10.5, 26.5], [11.5, 16], [20, 9], [28.5, 16], [29.5, 26.5], [33, 29.5], [7, 29.5]], move: 'ring' },
      { t: 'ellipse', cx: 20, cy: 32.6, rx: 2.6, from: 0, to: 180, close: false, w: 1.9 },
      { t: 'line', pts: [[20, 6], [20, 9]], w: 1.9 },
      { t: 'curve', pts: [[4.8, 15], [5.6, 11.5], [7.8, 9]], w: 1.5 },
      { t: 'curve', pts: [[35.2, 15], [34.4, 11.5], [32.2, 9]], w: 1.5 },
    ],
  },
  // Bitácora · cuaderno con su lápiz.
  notebook: {
    c: PALETTE.sky,
    c2: PALETTE.gold,
    parts: [
      { t: 'rect', r: [9, 6, 19, 28], fill: 'c' },
      ...[10.5, 16, 21.5, 27].map((y) => ({ t: 'line', pts: [[6.5, y], [11, y]], w: 1.5 })),
      { t: 'line', pts: [[14.5, 13], [23, 13]], w: 1.5 },
      { t: 'line', pts: [[14.5, 17.5], [21, 17.5]], w: 1.5 },
      { t: 'poly', close: true, fill: 'c2', move: 'write', pts: [[25, 30], [33.5, 17.5], [36, 19.2], [27.5, 31.7], [24.6, 33.2]] },
    ],
  },
  gear: {
    c: PALETTE.stone,
    c2: PALETTE.gold,
    parts: [
      { t: 'poly', close: true, fill: 'c', pts: gear(20, 20, 14, 10.6, 8), move: 'spin' },
      { t: 'ellipse', cx: 20, cy: 20, rx: 4.4, fill: 'c2', w: 1.9 },
    ],
  },
  // Plataforma · empresas.
  building: {
    c: PALETTE.kraft,
    parts: [
      { t: 'rect', r: [10, 6, 20, 28], fill: 'c' },
      ...[[14, 10.5], [22, 10.5], [14, 16.5], [22, 16.5], [14, 22.5], [22, 22.5]].map(([x, y]) => ({ t: 'rect', r: [x, y, 4, 3.4], fill: 'w', w: 1.3, move: 'glow' })),
      { t: 'rect', r: [17.5, 28, 5, 6], w: 1.6 },
      { t: 'line', pts: [[5, 34.5], [35, 34.5]] },
    ],
  },
  // Inicio · tareas retrasadas: despertador.
  clock: {
    c: PALETTE.sky,
    c2: PALETTE.gold,
    parts: [
      { t: 'curve', close: true, fill: 'c2', w: 1.8, pts: [[4.5, 13.5], [4.8, 8.2], [8.8, 4.8], [14, 5.4]] },
      { t: 'curve', close: true, fill: 'c2', w: 1.8, pts: [[35.5, 13.5], [35.2, 8.2], [31.2, 4.8], [26, 5.4]] },
      { t: 'ellipse', cx: 20, cy: 20, rx: 12.2, fill: 'c' },
      { t: 'line', pts: [[20, 20], [20, 12.4]], w: 2, move: 'spin' },
      { t: 'line', pts: [[20, 20], [25.4, 23]], w: 2 },
      { t: 'line', pts: [[12.2, 31.4], [9.8, 34.6]], w: 1.8 },
      { t: 'line', pts: [[27.8, 31.4], [30.2, 34.6]], w: 1.8 },
    ],
  },
  // Inicio · limpiezas: escoba.
  broom: {
    c: PALETTE.gold,
    c2: PALETTE.terracotta,
    parts: [
      { t: 'line', pts: [[30.5, 4.5], [19.5, 21]], w: 2.2, move: 'sway' },
      { t: 'poly', close: true, fill: 'c2', pts: [[17.5, 19], [23.5, 23], [22, 25.5], [15.8, 21.6]], w: 1.8 },
      { t: 'poly', close: true, fill: 'c', pts: [[15.8, 21.6], [22, 25.5], [18.5, 35.5], [5, 27.5]] },
      { t: 'line', pts: [[11, 27.5], [8.6, 30.6]], w: 1.4 },
      { t: 'line', pts: [[15, 29.6], [12.8, 33]], w: 1.4 },
    ],
  },
  ticket: {
    c: PALETTE.mint,
    parts: [
      { t: 'poly', close: true, fill: 'c', pts: [[5, 19.5], [17, 7.5], [32.5, 7.5], [32.5, 23], [20.5, 35]] },
      { t: 'ellipse', cx: 27, cy: 13, rx: 2.2, fill: 'w', w: 1.6, move: 'swing' },
      { t: 'line', pts: [[14.5, 22], [20.5, 16]], w: 1.6 },
      { t: 'line', pts: [[17.5, 25], [23.5, 19]], w: 1.6 },
    ],
  },
  card: {
    c: PALETTE.sage,
    c2: PALETTE.gold,
    parts: [
      { t: 'rect', r: [5, 10, 30, 20], fill: 'c' },
      { t: 'line', pts: [[5.5, 16], [34.5, 16]], w: 2.6 },
      { t: 'rect', r: [9, 21, 6, 4.5], fill: 'c2', w: 1.5 },
      { t: 'line', pts: [[22, 25], [30, 25]], w: 1.5 },
    ],
  },
  // Configuración · llave (cerraduras y claves del sitio web). Cabeza recta con
  // ranura: con aro y agujero redondo parecía un ojo.
  key: {
    c: PALETTE.gold,
    parts: [
      { t: 'poly', close: true, fill: 'c', move: 'swing', pts: [[11.5, 4.5], [28.5, 4.5], [30.5, 17], [23.5, 20], [16.5, 20], [9.5, 17]] },
      { t: 'line', pts: [[16, 9.5], [24, 9.5]], w: 2 },
      { t: 'line', pts: [[17.6, 20], [17.6, 33]], w: 2 },
      { t: 'poly', w: 2, pts: [[22.4, 20], [22.4, 23.5], [27.5, 23.5], [27.5, 27], [22.6, 27], [22.6, 29.6], [26.2, 29.6], [26.2, 33], [20, 36], [17.6, 33]] },
    ],
  },
  // Configuración · zona horaria, moneda y sitio web: globo terráqueo con su pie.
  globe: {
    c: PALETTE.sky,
    c2: PALETTE.sage,
    parts: [
      { t: 'ellipse', cx: 19, cy: 17, rx: 11.5, fill: 'c' },
      { t: 'curve', close: true, fill: 'c2', w: 1.5, pts: [[11, 12], [16, 9], [20, 11.5], [18, 15.5], [14, 16.5]] },
      { t: 'curve', close: true, fill: 'c2', w: 1.5, pts: [[19, 19.5], [25, 18], [26.5, 21.5], [22, 25.5]] },
      { t: 'curve', pts: [[27, 4.5], [33.5, 11], [33.5, 22], [26, 30], [14, 31]], w: 2, move: 'sway' },
      { t: 'line', pts: [[21, 31], [21, 35.5]], w: 2 },
      { t: 'line', pts: [[13, 35.8], [29, 35.8]], w: 2.2 },
    ],
  },
  // Configuración · rol de seguridad.
  shield: {
    c: PALETTE.blue,
    c2: PALETTE.gold,
    parts: [
      { t: 'poly', close: true, fill: 'c', pts: [[20, 5], [32.5, 9.5], [31.5, 22], [27, 29.5], [20, 35], [13, 29.5], [8.5, 22], [7.5, 9.5]] },
      { t: 'poly', pts: [[14, 19.5], [18.4, 24], [26.5, 14.5]], w: 2.6, move: 'tick' },
    ],
  },
  // Configuración · razón social y NIT: recibo con el borde cortado.
  receipt: {
    c: PALETTE.mint,
    c2: PALETTE.gold,
    parts: [
      { t: 'poly', close: true, fill: 'c', pts: [[9, 5.5], [31, 5.5], [31, 34], [27.3, 30.8], [23.6, 34], [20, 30.8], [16.4, 34], [12.7, 30.8], [9, 34]] },
      { t: 'line', pts: [[13.5, 12], [22, 12]], w: 1.7 },
      { t: 'line', pts: [[13.5, 17], [26.5, 17]], w: 1.5 },
      { t: 'line', pts: [[13.5, 21.5], [19, 21.5]], w: 1.5 },
      { t: 'rect', r: [22, 21, 5, 4.6], fill: 'c2', w: 1.5, move: 'hop' },
    ],
  },
  // Configuración · colaborador de limpieza: cubeta con agua y espuma.
  bucket: {
    c: PALETTE.aqua,
    c2: PALETTE.gold,
    parts: [
      { t: 'curve', pts: [[8.5, 17], [11, 8], [20, 4.8], [29, 8], [31.5, 17]], w: 1.9, move: 'sway' },
      { t: 'poly', close: true, fill: 'c', pts: [[7, 17], [33, 17], [29.5, 34.5], [10.5, 34.5]] },
      { t: 'line', pts: [[8.6, 22.5], [31.4, 22.5]], w: 1.6 },
      { t: 'poly', close: true, fill: 'c2', w: 1.7, move: 'pop', pts: [[22, 17], [23, 12], [31, 13], [30, 17]] },
    ],
  },
  // Configuración · marca: paleta de pintor con tres colores.
  palette: {
    c: PALETTE.sand,
    c2: PALETTE.coral,
    parts: [
      { t: 'curve', close: true, fill: 'c', pts: [[20, 6.5], [30, 9.5], [34.5, 18], [31, 24.5], [24.5, 24], [22.5, 28], [24, 32], [19, 34], [10, 30], [5.5, 20.5], [9.5, 10.5]] },
      { t: 'ellipse', cx: 13, cy: 17, rx: 2.7, fill: 'c2', w: 1.6, move: 'pop' },
      { t: 'ellipse', cx: 20.5, cy: 12.6, rx: 2.7, fill: 'c2', w: 1.6, move: 'pop' },
      { t: 'ellipse', cx: 28, cy: 16.4, rx: 2.7, fill: 'c2', w: 1.6, move: 'pop' },
      { t: 'ellipse', cx: 14, cy: 25.6, rx: 2.2, fill: 'w', w: 1.6 },
    ],
  },
  // Configuración · integraciones: enchufe con su cable.
  plug: {
    c: PALETTE.aqua,
    c2: PALETTE.gold,
    parts: [
      { t: 'line', pts: [[15.5, 5], [15.5, 12]], w: 2.6, move: 'hop' },
      { t: 'line', pts: [[24.5, 5], [24.5, 12]], w: 2.6, move: 'hop' },
      { t: 'poly', close: true, fill: 'c', pts: [[10, 12], [30, 12], [29.5, 19.5], [25, 25], [15, 25], [10.5, 19.5]] },
      { t: 'line', pts: [[14.5, 16.6], [25.5, 16.6]], w: 1.5 },
      { t: 'curve', pts: [[20, 25], [20, 30], [24, 34], [32, 33.5]], w: 2.2 },
    ],
  },
  // Sugerencias · buzón con el papel entrando por la ranura.
  mailbox: {
    c: PALETTE.coral,
    c2: PALETTE.gold,
    parts: [
      { t: 'poly', close: true, fill: 'w', w: 1.9, move: 'nod', pts: [[12.4, 18.6], [13.6, 5], [28.4, 6.2], [27.4, 18.6]] },
      { t: 'line', pts: [[17, 10.2], [24.6, 10.8]], w: 1.5, move: 'nod' },
      { t: 'line', pts: [[16.7, 14.2], [22, 14.6]], w: 1.5, move: 'nod' },
      { t: 'poly', close: true, fill: 'c', pts: [[7.5, 23], [32.5, 23], [32.5, 34.5], [7.5, 34.5]] },
      { t: 'poly', close: true, fill: 'c2', w: 2.1, pts: [[5, 18.4], [35, 18.4], [35, 23], [5, 23]] },
      { t: 'line', pts: [[16, 28.8], [24, 28.8]], w: 1.8 },
    ],
  },
};

/**
 * Dibujos de una acción concreta (permisos de un rol). Van aparte, en
 * `app-ink-tool`, para no cargar en el arranque lo que solo usa una pantalla.
 */
export const TOOLS = {
  // Crear y editar.
  pencil: {
    c: PALETTE.gold,
    c2: PALETTE.coral,
    parts: [
      { t: 'poly', close: true, fill: 'c', pts: [[10.5, 24], [26, 8.5], [31.5, 14], [16, 29.5]], move: 'write' },
      { t: 'poly', close: true, fill: 'c2', w: 1.9, pts: [[26, 8.5], [29.2, 5.4], [34.6, 10.8], [31.5, 14]] },
      { t: 'poly', close: true, fill: 'w', w: 1.9, pts: [[10.5, 24], [16, 29.5], [6.5, 33.5]] },
      { t: 'line', pts: [[13.6, 26.6], [28.6, 11.6]], w: 1.3 },
      { t: 'line', pts: [[21, 34.5], [34, 34.5]], w: 1.8 },
    ],
  },
  // Fechas y turnos.
  calendar: {
    c: PALETTE.sky,
    c2: PALETTE.gold,
    parts: [
      { t: 'rect', r: [6.5, 9, 27, 25], fill: 'c' },
      { t: 'line', pts: [[7, 16], [33, 16]], w: 2.1 },
      { t: 'line', pts: [[13.5, 5.5], [13.5, 11.5]], w: 2.2 },
      { t: 'line', pts: [[26.5, 5.5], [26.5, 11.5]], w: 2.2 },
      ...[[11, 20], [18, 20], [11, 26.6]].map(([x, y]) => ({ t: 'rect', r: [x, y, 3.8, 3.4], fill: 'w', w: 1.2 })),
      { t: 'rect', r: [18, 25.6, 11, 5], fill: 'c2', w: 1.6, move: 'hop' },
    ],
  },
  // Lo que se hace desde la app.
  phone: {
    c: PALETTE.stone,
    c2: PALETTE.sage,
    parts: [
      { t: 'rect', r: [11.5, 4.5, 17, 31], fill: 'c' },
      { t: 'rect', r: [14, 9, 12, 20], fill: 'w', w: 1.5 },
      { t: 'poly', pts: [[16.4, 18.6], [19.2, 21.8], [24, 15.4]], w: 2.3, move: 'tick' },
      { t: 'line', pts: [[18, 32.4], [22, 32.4]], w: 1.7 },
    ],
  },
  // Validar y aprobar: sello de mano.
  stamp: {
    c: PALETTE.coral,
    c2: PALETTE.gold,
    parts: [
      { t: 'curve', close: true, fill: 'c', pts: [[15, 12], [15.6, 6.6], [20, 4.8], [24.4, 6.6], [25, 12], [22.6, 16.5], [23.4, 21.5], [16.6, 21.5], [17.4, 16.5]], move: 'hop' },
      { t: 'poly', close: true, fill: 'c2', pts: [[8.5, 21.8], [31.5, 21.8], [31.5, 28.4], [8.5, 28.4]] },
      { t: 'line', pts: [[6.5, 33.6], [33.5, 33.6]], w: 2.2 },
    ],
  },
  // Conciliar: báscula de dos platos.
  scale: {
    c: PALETTE.kraft,
    c2: PALETTE.aqua,
    parts: [
      { t: 'line', pts: [[20, 6], [20, 32.5]], w: 2.4 },
      { t: 'line', pts: [[7.5, 11.5], [32.5, 9.5]], w: 2.1, move: 'sway' },
      { t: 'poly', pts: [[4.5, 22], [8.5, 11.8], [13, 22]], w: 1.4 },
      { t: 'poly', pts: [[27, 20], [31.5, 10], [35.8, 20]], w: 1.4 },
      { t: 'curve', close: true, fill: 'c', w: 1.9, pts: [[3.6, 22], [13.8, 22], [11.6, 26.2], [6, 26.2]] },
      { t: 'curve', close: true, fill: 'c2', w: 1.9, pts: [[26.2, 20], [36.4, 20], [34.2, 24.2], [28.6, 24.2]] },
      { t: 'line', pts: [[12.5, 33.6], [27.5, 33.6]], w: 2.6 },
    ],
  },
  // Reportar: megáfono.
  megaphone: {
    c: PALETTE.terracotta,
    c2: PALETTE.gold,
    parts: [
      { t: 'poly', close: true, fill: 'c', pts: [[11.5, 15.5], [27, 7], [27, 30], [11.5, 23]], move: 'swing' },
      { t: 'poly', close: true, fill: 'c2', w: 2, pts: [[5, 15.5], [11.5, 15.5], [11.5, 23], [5, 23]] },
      { t: 'poly', w: 2, pts: [[9, 23.4], [11.4, 33], [16.4, 33], [15, 25]] },
      { t: 'line', pts: [[31, 13], [34.6, 10.4]], w: 1.8 },
      { t: 'line', pts: [[31.6, 18.6], [36, 18.6]], w: 1.8 },
      { t: 'line', pts: [[31, 24], [34.6, 26.8]], w: 1.8 },
    ],
  },
  // Entrada y salida: puerta abierta.
  door: {
    c: PALETTE.terracotta,
    c2: PALETTE.gold,
    parts: [
      { t: 'poly', w: 2, pts: [[10, 34], [10, 6], [29.5, 6], [29.5, 34]] },
      { t: 'poly', close: true, fill: 'c', pts: [[10, 6], [23, 10.5], [23, 37], [10, 34]] },
      { t: 'rect', r: [18.4, 21.6, 2, 4], fill: 'c2', w: 1.3 },
      { t: 'line', pts: [[27, 34], [36, 34]], w: 2 },
      { t: 'poly', w: 1.5, pts: [[13.2, 11.6], [19.6, 13.6], [19.6, 18.4], [13.2, 17]] },
    ],
  },
  // Dinero: billetes con una moneda.
  cash: {
    c: PALETTE.sage,
    c2: PALETTE.gold,
    parts: [
      { t: 'rect', r: [8, 7.5, 27, 14.5], fill: 'c', w: 1.9 },
      { t: 'rect', r: [4.5, 12.5, 27, 15], fill: 'c' },
      { t: 'poly', close: true, fill: 'w', w: 1.5, pts: [[18, 15.6], [22.4, 20], [18, 24.4], [13.6, 20]] },
      { t: 'ellipse', cx: 29, cy: 29.4, rx: 5.4, fill: 'c2', w: 2, move: 'hop' },
      { t: 'line', pts: [[29, 27], [29, 31.8]], w: 1.7 },
    ],
  },
  // Bloquear un espacio: cono.
  cone: {
    c: PALETTE.apricot,
    parts: [
      { t: 'poly', close: true, fill: 'c', pts: [[17.6, 6], [22.4, 6], [30, 31], [10, 31]], move: 'sway' },
      { t: 'poly', close: true, fill: 'w', w: 1.7, pts: [[15.4, 13.6], [24.6, 13.6], [26.2, 19], [13.8, 19]] },
      { t: 'line', pts: [[11.8, 25.2], [28.2, 25.2]], w: 1.6 },
      { t: 'poly', close: true, fill: 'c', w: 2.1, pts: [[5.5, 31], [34.5, 31], [34.5, 34.8], [5.5, 34.8]] },
    ],
  },
  // Evaluaciones.
  star: {
    c: PALETTE.gold,
    parts: [
      { t: 'poly', close: true, fill: 'c', move: 'pop', pts: [[20, 4.5], [24.6, 14.6], [35.4, 15.8], [27.4, 23.2], [29.6, 34], [20, 28.6], [10.4, 34], [12.6, 23.2], [4.6, 15.8], [15.4, 14.6]] },
      { t: 'line', pts: [[17, 18], [15.4, 22.4]], w: 1.5 },
    ],
  },
  // Llevarse artículos: bolsa de herramientas.
  bag: {
    c: PALETTE.coral,
    c2: PALETTE.gold,
    parts: [
      { t: 'poly', w: 2.1, pts: [[14, 15], [14, 8], [26, 8], [26, 15]], move: 'hop' },
      { t: 'poly', close: true, fill: 'c', pts: [[5.5, 15], [34.5, 15], [33, 33.5], [7, 33.5]] },
      { t: 'line', pts: [[6.2, 21.6], [33.8, 21.6]], w: 1.8 },
      { t: 'rect', r: [17, 19.4, 6, 5], fill: 'c2', w: 1.6 },
    ],
  },
  // Invitar a alguien: sobre.
  letter: {
    c: PALETTE.sand,
    c2: PALETTE.coral,
    parts: [
      { t: 'rect', r: [5, 10, 30, 21], fill: 'c' },
      { t: 'poly', pts: [[5.4, 10.6], [20, 22.4], [34.6, 10.6]], w: 2.1, move: 'tape' },
      { t: 'line', pts: [[5.6, 30.4], [14.6, 20.4]], w: 1.5 },
      { t: 'line', pts: [[34.4, 30.4], [25.4, 20.4]], w: 1.5 },
      { t: 'ellipse', cx: 20, cy: 22.4, rx: 3.2, fill: 'c2', w: 1.6 },
    ],
  },
  // Buscar: lupa.
  search: {
    c: PALETTE.sky,
    c2: PALETTE.kraft,
    parts: [
      { t: 'ellipse', cx: 17, cy: 16.5, rx: 10.5, fill: 'c', move: 'pop' },
      { t: 'curve', pts: [[10.8, 15.6], [12.6, 11.6], [16.4, 10]], w: 1.6 },
      { t: 'poly', close: true, fill: 'c2', w: 2, pts: [[24.2, 26.2], [26.8, 23.6], [35, 31.8], [32.4, 34.4]] },
    ],
  },
  // Todo en orden: hoja con palomita.
  done: {
    c: PALETTE.sage,
    parts: [
      { t: 'curve', close: true, fill: 'c', pts: [[20, 5], [30, 8.6], [35, 18.6], [31.6, 29.4], [21.4, 34.8], [10.4, 31.4], [5.2, 21.4], [8.8, 9.8]] },
      { t: 'poly', pts: [[12, 20.4], [18, 26.6], [28.4, 13.4]], w: 3.4, move: 'tick' },
    ],
  },
  // Habitación: cama.
  bed: {
    c: PALETTE.aqua,
    c2: PALETTE.sand,
    parts: [
      { t: 'curve', close: true, fill: 'c2', w: 2, pts: [[6.5, 22], [6.5, 9.5], [20, 7.4], [33.5, 9.5], [33.5, 22]] },
      { t: 'rect', r: [10, 14.4, 9, 6], fill: 'w', w: 1.6, move: 'hop' },
      { t: 'rect', r: [21, 14.4, 9, 6], fill: 'w', w: 1.6, move: 'hop' },
      { t: 'poly', close: true, fill: 'c', pts: [[5, 21], [35, 21], [36, 31], [4, 31]] },
      { t: 'line', pts: [[6.5, 31.4], [6.5, 35.4]], w: 2.2 },
      { t: 'line', pts: [[33.5, 31.4], [33.5, 35.4]], w: 2.2 },
    ],
  },
  // Blancos: toallas dobladas.
  towels: {
    c: PALETTE.sky,
    c2: PALETTE.coral,
    parts: [
      { t: 'curve', close: true, fill: 'c2', pts: [[8.6, 8.4], [30, 8], [32.6, 11.4], [30, 14.8], [8.6, 15], [6.6, 11.6]], move: 'hop' },
      { t: 'curve', close: true, fill: 'w', pts: [[8, 15.8], [31, 15.6], [33.6, 19.4], [31, 23.2], [8, 23.2], [5.6, 19.4]] },
      { t: 'curve', close: true, fill: 'c', pts: [[7.4, 24], [32, 23.8], [34.8, 28.4], [32, 33], [7.4, 33], [4.8, 28.4]] },
      { t: 'line', pts: [[12, 11.6], [27, 11.4]], w: 1.4 },
      { t: 'line', pts: [[11.4, 19.6], [28, 19.4]], w: 1.4 },
      { t: 'line', pts: [[11, 28.6], [28.6, 28.4]], w: 1.4 },
    ],
  },
  // Amenidades: botella con dosificador.
  bottle: {
    c: PALETTE.mint,
    c2: PALETTE.gold,
    parts: [
      { t: 'poly', w: 2.2, pts: [[12.6, 8.6], [12.6, 5.6], [21.4, 5.6], [21.4, 12]], move: 'nod' },
      { t: 'rect', r: [16.6, 9.6, 8.6, 4], fill: 'c2', w: 1.7 },
      { t: 'curve', close: true, fill: 'c', pts: [[13.6, 14.4], [28.4, 14.4], [30.4, 19], [30, 34], [12, 34], [11.6, 19]] },
      { t: 'rect', r: [15, 20.4, 12, 8], fill: 'w', w: 1.6 },
      { t: 'line', pts: [[17.6, 24.4], [24.6, 24.4]], w: 1.4 },
    ],
  },
  // Cocina: taza caliente.
  cup: {
    c: PALETTE.terracotta,
    c2: PALETTE.sand,
    parts: [
      { t: 'curve', w: 1.8, pts: [[14.6, 12], [13.2, 9.4], [15.6, 7], [14.4, 4.6]], move: 'hop' },
      { t: 'curve', w: 1.8, pts: [[21.6, 12], [20.2, 9.4], [22.6, 7], [21.4, 4.6]], move: 'hop' },
      { t: 'curve', pts: [[29.4, 18], [35, 18.4], [35, 25.4], [28.6, 26]], w: 2.2 },
      { t: 'curve', close: true, fill: 'c', pts: [[6.6, 15.4], [30, 15.4], [29, 26], [24, 30.4], [12.6, 30.4], [7.6, 26]] },
      { t: 'poly', close: true, fill: 'c2', w: 1.9, pts: [[4.6, 31.6], [32, 31.6], [29.4, 35], [7.2, 35]] },
    ],
  },
  // Agua: gota.
  drop: {
    c: PALETTE.sky,
    parts: [
      { t: 'curve', close: true, fill: 'c', pts: [[20, 4.6], [25.6, 12.4], [31, 21], [29.4, 30.4], [20, 35.2], [10.6, 30.4], [9, 21], [14.4, 12.4]], move: 'hop' },
      { t: 'curve', pts: [[14, 23.4], [15.4, 28], [19.4, 30.4]], w: 1.8 },
    ],
  },
  // Electricidad: rayo.
  bolt: {
    c: PALETTE.gold,
    parts: [
      { t: 'poly', close: true, fill: 'c', pts: [[22.6, 4.4], [8.6, 22.6], [18, 22.6], [15.6, 35.8], [31.4, 16.4], [21.4, 16.4]], move: 'nod' },
    ],
  },
  // Elevador: puertas y flechas.
  elevator: {
    c: PALETTE.stone,
    c2: PALETTE.gold,
    parts: [
      { t: 'rect', r: [6, 5, 28, 30], fill: 'c' },
      { t: 'rect', r: [10, 12, 9.6, 23], fill: 'w', w: 1.8 },
      { t: 'rect', r: [20.4, 12, 9.6, 23], fill: 'w', w: 1.8 },
      { t: 'poly', close: true, fill: 'c2', w: 1.3, pts: [[14.6, 9.6], [17, 6.8], [19.2, 9.6]], move: 'hop' },
      { t: 'poly', close: true, fill: 'c2', w: 1.3, pts: [[21.2, 7], [25.6, 7], [23.4, 9.8]] },
    ],
  },
  // Cámara de seguridad, de lado en su soporte.
  cctv: {
    c: PALETTE.sky,
    c2: PALETTE.stone,
    parts: [
      { t: 'line', pts: [[6, 6], [6, 27]], w: 2.6 },
      { t: 'poly', pts: [[6.4, 22.6], [17.4, 22.6], [19.4, 17.6]], w: 2.2 },
      { t: 'poly', close: true, fill: 'c', pts: [[11.6, 8.6], [31.4, 14], [28.8, 23], [9.4, 17.4]], move: 'nod' },
      { t: 'poly', close: true, fill: 'c2', w: 2, pts: [[31.4, 13.6], [35.6, 14.8], [32.8, 24.4], [28.6, 23.2]], move: 'nod' },
      { t: 'line', pts: [[14.4, 13], [21.6, 15]], w: 1.5 },
      { t: 'line', pts: [[22, 34], [35, 34]], w: 1.8 },
    ],
  },
  // Pintura: rodillo.
  roller: {
    c: PALETTE.coral,
    c2: PALETTE.gold,
    parts: [
      { t: 'rect', r: [6, 5.6, 23, 9.4], fill: 'c', move: 'tape' },
      { t: 'poly', pts: [[29.4, 10], [34.4, 10], [34.4, 19], [19, 21], [19, 24.4]], w: 2.1 },
      { t: 'rect', r: [16.2, 24.4, 5.8, 11], fill: 'c2', w: 2 },
      { t: 'line', pts: [[10, 9.6], [22, 9.4]], w: 1.4 },
    ],
  },
  // Electrodoméstico: refrigeradora.
  fridge: {
    c: PALETTE.stone,
    c2: PALETTE.aqua,
    parts: [
      { t: 'rect', r: [10, 4.6, 20, 11.4], fill: 'c2' },
      { t: 'rect', r: [10, 16, 20, 18.4], fill: 'c' },
      { t: 'line', pts: [[14.4, 8.4], [14.4, 12.4]], w: 2.2 },
      { t: 'line', pts: [[14.4, 19.8], [14.4, 26]], w: 2.2 },
      { t: 'line', pts: [[13.4, 34.4], [13.4, 36.6]], w: 2 },
      { t: 'line', pts: [[26.6, 34.4], [26.6, 36.6]], w: 2 },
    ],
  },
  // Plomería: grifo con su gota.
  tap: {
    c: PALETTE.stone,
    c2: PALETTE.sky,
    parts: [
      { t: 'line', pts: [[10.4, 6.6], [23.6, 6.6]], w: 2.6, move: 'tape' },
      { t: 'line', pts: [[17, 7], [17, 13]], w: 2.4 },
      { t: 'curve', close: true, fill: 'c', pts: [[5, 13.6], [22.6, 13.4], [31, 17], [32, 24.4], [25.6, 24.4], [24, 20.6], [5, 20.8]] },
      { t: 'curve', close: true, fill: 'c2', w: 1.7, pts: [[28.8, 27.4], [31.6, 31.6], [28.8, 34.8], [26, 31.6]], move: 'hop' },
    ],
  },
  // Aire acondicionado: unidad con aire frío.
  ac: {
    c: PALETTE.aqua,
    c2: PALETTE.stone,
    parts: [
      { t: 'rect', r: [4.6, 7, 30.8, 13], fill: 'c' },
      { t: 'line', pts: [[8.6, 16], [31.4, 16]], w: 1.7 },
      { t: 'line', pts: [[27, 11.2], [31, 11.2]], w: 1.8 },
      { t: 'curve', w: 1.9, pts: [[11.4, 23.6], [9.6, 27], [12.4, 30], [10.6, 33.6]], move: 'hop' },
      { t: 'curve', w: 1.9, pts: [[20.4, 23.6], [18.6, 27], [21.4, 30], [19.6, 33.6]], move: 'hop' },
      { t: 'curve', w: 1.9, pts: [[29.4, 23.6], [27.6, 27], [30.4, 30], [28.6, 33.6]], move: 'hop' },
    ],
  },
  // Mobiliario: silla.
  chair: {
    c: PALETTE.apricot,
    c2: PALETTE.kraft,
    parts: [
      { t: 'curve', close: true, fill: 'c', pts: [[11, 19.4], [10.4, 8], [14, 5], [26, 5], [29.6, 8], [29, 19.4]] },
      { t: 'poly', close: true, fill: 'c2', pts: [[8, 20], [32, 20], [33, 25.4], [7, 25.4]] },
      { t: 'line', pts: [[10.6, 25.8], [8.8, 35.4]], w: 2.3 },
      { t: 'line', pts: [[29.4, 25.8], [31.2, 35.4]], w: 2.3 },
      { t: 'line', pts: [[20, 8.6], [20, 16]], w: 1.4 },
    ],
  },
  // Parqueo: rótulo con la P.
  parking: {
    c: PALETTE.sky,
    parts: [
      { t: 'curve', close: true, fill: 'c', pts: [[8.4, 5.6], [31.6, 5.6], [34, 8], [34, 25], [31.6, 27.4], [8.4, 27.4], [6, 25], [6, 8]] },
      { t: 'line', pts: [[16, 23], [16, 10.4]], w: 3 },
      { t: 'curve', w: 2.9, pts: [[16, 10.4], [22.4, 10.4], [25, 13.8], [22.4, 17.4], [16, 17.4]] },
      { t: 'line', pts: [[20, 27.8], [20, 36]], w: 2.6 },
      { t: 'line', pts: [[13, 36], [27, 36]], w: 2 },
    ],
  },
  // Piscina: escalera y agua.
  pool: {
    c: PALETTE.sky,
    c2: PALETTE.gold,
    parts: [
      { t: 'curve', close: true, fill: 'c', ink: false, pts: [[4, 22], [12, 20], [20, 22], [28, 20], [36, 22], [36, 35], [4, 35]] },
      { t: 'curve', pts: [[14, 27], [14, 10], [17, 5.6], [21, 8]], w: 2.2 },
      { t: 'curve', pts: [[25.6, 27], [25.6, 10], [28.6, 5.6], [32.6, 8]], w: 2.2 },
      { t: 'line', pts: [[14.2, 14], [25.4, 14]], w: 2 },
      { t: 'line', pts: [[14.2, 19.4], [25.4, 19.4]], w: 2 },
      { t: 'curve', w: 2, pts: [[4, 27], [8, 24.6], [12, 27], [16, 29.4], [20, 27], [24, 24.6], [28, 27], [32, 29.4], [36, 27]], move: 'tape' },
      { t: 'curve', w: 1.9, pts: [[7, 33.6], [11, 31.4], [15, 33.6], [19, 35.6], [23, 33.6], [27, 31.4], [31, 33.6]], move: 'tape' },
    ],
  },
  // Bodega: estante con cajas.
  shelf: {
    c: PALETTE.kraft,
    c2: PALETTE.aqua,
    parts: [
      { t: 'line', pts: [[6, 5], [6, 36]], w: 2.4 },
      { t: 'line', pts: [[34, 5], [34, 36]], w: 2.4 },
      { t: 'rect', r: [9.6, 8.4, 8.6, 8.6], fill: 'c', w: 1.8, move: 'hop' },
      { t: 'rect', r: [21, 10.6, 9, 6.4], fill: 'c2', w: 1.8 },
      { t: 'line', pts: [[6, 17.8], [34, 17.8]], w: 2.2 },
      { t: 'rect', r: [9.6, 24.4, 9, 6.4], fill: 'c2', w: 1.8 },
      { t: 'rect', r: [21.4, 22, 8.6, 8.8], fill: 'c', w: 1.8, move: 'hop' },
      { t: 'line', pts: [[6, 31.6], [34, 31.6]], w: 2.2 },
    ],
  },
  // Primeros pasos y metas: bandera en su asta.
  flag: {
    c: PALETTE.terracotta,
    c2: PALETTE.gold,
    parts: [
      { t: 'line', pts: [[10, 4.6], [10, 35.6]], w: 2.6 },
      { t: 'curve', close: true, fill: 'c', pts: [[10.4, 7], [18, 5.4], [25, 8], [33.4, 6.4], [30.6, 13.4], [33, 20.6], [25, 22.4], [18, 19.8], [10.4, 21.4]], move: 'sway' },
      { t: 'line', pts: [[5, 35.6], [18, 35.6]], w: 2.2 },
    ],
  },
};
