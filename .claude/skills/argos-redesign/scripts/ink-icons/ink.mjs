// Motor de los íconos dibujados a tinta (`app-ink-icon`). Convierte figuras
// simples (líneas, polígonos, elipses, curvas) en trazos "a mano" con una
// semilla fija, así el resultado es estable entre corridas:
//
//   * brush: el trazo de tinta es un relleno de grosor variable (más fino en
//     las puntas, como pluma o pincel) con un leve arqueo en cada lado.
//   * blob: la mancha de color sigue la figura pero desplazada y con borde
//     irregular (impresión riso con el registro corrido).
//   * marker / pencil: variantes de comparación (plumón y lápiz doble).
//
// Lienzo 40×40. Todo se redondea a 1 decimal para que el SVG pese poco.

export function rng(seedText) {
  let h = 2166136261;
  for (const c of seedText) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  let a = h >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const r1 = (n) => Math.round(n * 10) / 10;
const fmt = (p) => `${r1(p[0])} ${r1(p[1])}`;
const between = (rand, a, b) => a + rand() * (b - a);
const dist = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);

/** Puntos de muestra a lo largo de la figura (centro del trazo). */
export function samples(shape, rand, wobble = 1) {
  switch (shape.t) {
    case 'line':
    case 'poly':
      return polySamples(shape.pts, shape.close, rand, wobble);
    case 'rect': {
      const [x, y, w, h] = shape.r;
      return polySamples([[x, y], [x + w, y], [x + w, y + h], [x, y + h]], true, rand, wobble);
    }
    case 'ellipse':
      return ellipseSamples(shape, rand, wobble);
    case 'curve':
      return curveSamples(shape.pts, shape.close, rand, wobble);
    default:
      throw new Error(`Figura desconocida: ${shape.t}`);
  }
}

function polySamples(pts, close, rand, wobble) {
  const corners = pts.map((p) => [p[0] + between(rand, -0.35, 0.35) * wobble, p[1] + between(rand, -0.35, 0.35) * wobble]);
  const edges = close ? corners.length : corners.length - 1;
  const out = [];
  for (let i = 0; i < edges; i++) {
    const a = corners[i];
    const b = corners[(i + 1) % corners.length];
    const len = dist(a, b);
    const n = [-(b[1] - a[1]) / (len || 1), (b[0] - a[0]) / (len || 1)];
    const bow = between(rand, -1, 1) * Math.min(0.9, len * 0.035) * wobble;
    const c = [(a[0] + b[0]) / 2 + n[0] * bow, (a[1] + b[1]) / 2 + n[1] * bow];
    const k = Math.max(2, Math.round(len / 2.4));
    for (let j = i === 0 ? 0 : 1; j <= k; j++) {
      const t = j / k;
      out.push([
        (1 - t) ** 2 * a[0] + 2 * (1 - t) * t * c[0] + t ** 2 * b[0],
        (1 - t) ** 2 * a[1] + 2 * (1 - t) * t * c[1] + t ** 2 * b[1],
      ]);
    }
  }
  // Una figura cerrada a mano se pasa un poco del inicio.
  if (close && out.length > 3) out.push(...out.slice(1, 3).map((p) => [p[0] + 0.2, p[1] + 0.2]));
  return out;
}

function ellipseSamples({ cx, cy, rx, ry = rx, from = 0, to = 360, close = true }, rand, wobble) {
  const phase = rand() * Math.PI * 2;
  const start = (from * Math.PI) / 180 + (close ? rand() * Math.PI * 2 : 0);
  const sweep = ((to - from) * Math.PI) / 180 + (close ? between(rand, 0.18, 0.4) : 0);
  const n = Math.max(9, Math.round((Math.max(rx, ry) * sweep) / 2.1));
  const out = [];
  for (let i = 0; i <= n; i++) {
    const a = start + (sweep * i) / n;
    const k = 1 + 0.045 * wobble * Math.sin(2 * a + phase) + 0.02 * wobble * Math.sin(3 * a + phase * 1.7);
    out.push([cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k]);
  }
  return out;
}

function curveSamples(pts, close, rand, wobble) {
  const p = pts.map((q) => [q[0] + between(rand, -0.3, 0.3) * wobble, q[1] + between(rand, -0.3, 0.3) * wobble]);
  const ext = close ? [p[p.length - 1], ...p, p[0], p[1]] : [p[0], ...p, p[p.length - 1]];
  const out = [];
  const segs = close ? p.length : p.length - 1;
  for (let i = 0; i < segs; i++) {
    const [p0, p1, p2, p3] = [ext[i], ext[i + 1], ext[i + 2], ext[i + 3]];
    const k = Math.max(2, Math.round(dist(p1, p2) / 2));
    for (let j = i === 0 ? 0 : 1; j <= k; j++) {
      const t = j / k;
      const t2 = t * t;
      const t3 = t2 * t;
      out.push([0, 1].map((d) => 0.5 * (2 * p1[d] + (-p0[d] + p2[d]) * t + (2 * p0[d] - 5 * p1[d] + 4 * p2[d] - p3[d]) * t2 + (-p0[d] + 3 * p1[d] - 3 * p2[d] + p3[d]) * t3)));
    }
  }
  return out;
}

/**
 * Trazo de pincel: contorno relleno con grosor que crece al centro y se afina
 * en las puntas. `w` es el grosor máximo.
 */
export function brush(pts, rand, w = 2.3) {
  if (pts.length < 2) return '';
  const lens = [0];
  for (let i = 1; i < pts.length; i++) lens.push(lens[i - 1] + dist(pts[i - 1], pts[i]));
  const total = lens[lens.length - 1] || 1;
  const press = between(rand, 0.9, 1.08);
  const skew = between(rand, 0.35, 0.65);
  const left = [];
  const right = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[Math.max(0, i - 1)];
    const b = pts[Math.min(pts.length - 1, i + 1)];
    const d = dist(a, b) || 1;
    const n = [-(b[1] - a[1]) / d, (b[0] - a[0]) / d];
    const t = lens[i] / total;
    // Presión: puntas finas, el cuerpo más grueso cerca de `skew`.
    const taper = Math.min(1, t / 0.14, (1 - t) / 0.14);
    const body = 0.72 + 0.28 * Math.cos(((t - skew) * Math.PI) / 1.2);
    const half = (w / 2) * press * Math.max(0.28, taper) * body;
    left.push([pts[i][0] + n[0] * half, pts[i][1] + n[1] * half]);
    right.push([pts[i][0] - n[0] * half, pts[i][1] - n[1] * half]);
  }
  return outline([...left, ...right.reverse()]);
}

/** Polígono como path compacto (absoluto en M, relativo después). */
function outline(pts) {
  let d = `M${fmt(pts[0])}`;
  let prev = [r1(pts[0][0]), r1(pts[0][1])];
  for (let i = 1; i < pts.length; i++) {
    const cur = [r1(pts[i][0]), r1(pts[i][1])];
    const dx = r1(cur[0] - prev[0]);
    const dy = r1(cur[1] - prev[1]);
    if (dx === 0 && dy === 0) continue;
    d += `l${dx}${dy < 0 ? '' : ' '}${dy}`;
    prev = cur;
  }
  return d.replace(/ -/g, '-') + 'z';
}

/** Línea central suave (para plumón y lápiz). */
export function centerline(pts) {
  let d = `M${fmt(pts[0])}`;
  for (let i = 1; i < pts.length; i++) d += `L${fmt(pts[i])}`;
  return d;
}

/** Mancha de color: la figura cerrada, desplazada y con borde irregular. */
export function blob(shape, rand, shift = [1.3, 1.1]) {
  const pts = samples({ ...shape, close: true }, rand, 1.6).map((p) => [
    p[0] + shift[0] + between(rand, -0.25, 0.25),
    p[1] + shift[1] + between(rand, -0.25, 0.25),
  ]);
  return outline(pts);
}

/** Figura exacta (para rellenos sin desplazar). */
export function exact(shape) {
  return outline(samples({ ...shape, close: true }, () => 0.5, 0));
}
