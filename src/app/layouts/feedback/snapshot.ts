/**
 * Captura de lo que la persona tiene en pantalla, sin pedirle permiso al
 * navegador ni sumar una librería: se copia la página dentro de un SVG
 * (`foreignObject`) y ese SVG se pinta en un lienzo.
 *
 * Son dos pasos. `freeze()` copia la página en el acto, antes de que nada se mueva
 * (un menú abierto se cierra al tocar otro lado); `develop()` la revela después,
 * con la letra y las fotos adentro, porque un SVG usado como imagen no puede
 * bajar nada.
 *
 * Lo marcado con `data-private` (códigos de acceso, claves, documentos) sale
 * tapado, y las contraseñas nunca se copian.
 */
const SVG = 'http://www.w3.org/2000/svg';
const BLANK = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
const EMPTY_FILL = '#e4e0d6';
/** Lado mayor de la imagen que se guarda. */
const MAX_SIDE = 2200;
const LOAD_MS = 6000;

interface Picture {
  readonly el: HTMLElement;
  readonly url: string;
  readonly width: number;
  readonly height: number;
  /** `img`: va en src; `background`: en el estilo. */
  readonly kind: 'img' | 'background';
}

export interface Frozen {
  readonly svg: SVGSVGElement;
  readonly style: Element;
  readonly pictures: readonly Picture[];
  readonly width: number;
  readonly height: number;
  readonly background: string;
}

/** Copia la página tal como se ve ahora mismo. Es síncrona a propósito. */
export function freeze(): Frozen {
  const root = document.documentElement;
  const width = root.clientWidth || window.innerWidth;
  const height = window.innerHeight;
  // Un documento aparte: copiar ahí no vuelve a bajar fotos ni toca la página.
  const paper = document.implementation.createHTMLDocument('');
  const body = paper.importNode(document.body, true);
  const pictures = copyState(document.body, body, width, height);

  for (const el of body.querySelectorAll('[data-feedback], script, noscript, link, picture > source')) el.remove();
  const comments = paper.createNodeIterator(body, NodeFilter.SHOW_COMMENT);
  const drop: Node[] = [];
  for (let n = comments.nextNode(); n; n = comments.nextNode()) drop.push(n);
  drop.forEach((n) => n.parentNode?.removeChild(n));
  for (const el of body.querySelectorAll<HTMLElement>('[data-private]')) hide(el);

  // La página va desplazada: lo que está sobre el borde de arriba queda fuera.
  body.style.cssText += `;margin:${-window.scrollY}px 0 0 ${-window.scrollX}px;width:${width}px;position:relative;overflow:visible`;

  const sheet = document.implementation.createDocument(SVG, 'svg', null);
  const svg = sheet.documentElement as unknown as SVGSVGElement;
  // Los colores de la empresa viven en <html>: aquí la raíz es el SVG.
  for (const a of Array.from(root.attributes)) if (a.name !== 'xmlns') svg.setAttribute(a.name, a.value);
  svg.setAttribute('width', String(width));
  svg.setAttribute('height', String(height));
  svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
  svg.setAttribute('style', `${root.getAttribute('style') ?? ''};width:${width}px;height:${height}px;overflow:hidden`);
  const style = sheet.createElementNS(SVG, 'style');
  const frame = sheet.createElementNS(SVG, 'foreignObject');
  frame.setAttribute('width', String(width));
  frame.setAttribute('height', String(height));
  frame.appendChild(sheet.adoptNode(body));
  svg.append(style, frame);

  return { svg, style, pictures, width, height, background: solid(getComputedStyle(document.body).backgroundColor) };
}

/** Pinta la copia. `null` si el navegador no pudo: la sugerencia sale sin captura. */
export async function develop(shot: Frozen): Promise<File | null> {
  try {
    const [css, fonts] = await Promise.all([styles(), letters(), ...shot.pictures.map(place)]);
    shot.style.textContent = `${fonts}\n${css}\n${STILL}`;
    // XML no admite caracteres de control, y encodeURIComponent no acepta medio emoji.
    const xml = wellFormed(new XMLSerializer().serializeToString(shot.svg)).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, '');
    const img = await loaded(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(xml)}`);

    const scale = Math.min(Math.max(1, Math.min(window.devicePixelRatio || 1, 2)), MAX_SIDE / Math.max(shot.width, shot.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(shot.width * scale);
    canvas.height = Math.round(shot.height * scale);
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return null;
    const paint = () => {
      ctx.fillStyle = shot.background;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    };
    paint();
    if (isSafari()) {
      // Safari avisa que cargó antes de tener lista la letra y las fotos.
      await new Promise((r) => setTimeout(r, 250));
      paint();
    }
    if (flat(ctx, canvas)) return null;
    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/webp', 0.84));
    return blob && new File([blob], `captura.${blob.type.split('/')[1]}`, { type: blob.type });
  } catch {
    return null;
  }
}

/* ── Copia ─────────────────────────────────────────────────────────────── */

/** Pasa a la copia lo que no está en el HTML: lo escrito, lo desplazado y lo fijo. */
function copyState(from: HTMLElement, to: HTMLElement, width: number, height: number): Picture[] {
  const pictures: Picture[] = [];
  const sticky: [HTMLElement, HTMLElement][] = [];
  const sources = from.querySelectorAll<HTMLElement>('*');
  const copies = to.querySelectorAll<HTMLElement>('*');

  sources.forEach((s, i) => {
    const c = copies[i];
    if (!(s instanceof HTMLElement)) return;
    fields(s, c);
    const css = getComputedStyle(s);
    if (css.position === 'sticky') sticky.push([s, c]);
    if (s.scrollTop || s.scrollLeft) {
      // Una imagen no se desplaza: se mueve lo de adentro.
      for (const child of Array.from(c.children)) (child as HTMLElement).style.translate = `${-s.scrollLeft}px ${-s.scrollTop}px`;
    }
    media(s, c, css, pictures, width, height);
  });

  // Lo pegado al borde ya no tiene de dónde pegarse: se deja donde se ve. Su lugar
  // natural se mide soltándolo un instante, sin que llegue a pintarse.
  const seen = sticky.map(([s]) => s.getBoundingClientRect());
  const before = sticky.map(([s]) => s.getAttribute('style'));
  sticky.forEach(([s]) => s.style.setProperty('position', 'static', 'important'));
  const natural = sticky.map(([s]) => s.getBoundingClientRect());
  sticky.forEach(([s, c], i) => {
    if (before[i] === null) s.removeAttribute('style');
    else s.setAttribute('style', before[i]);
    c.style.cssText += `;position:relative!important;inset:auto!important;top:${seen[i].top - natural[i].top}px!important;left:${seen[i].left - natural[i].left}px!important`;
  });
  return pictures;
}

function fields(s: HTMLElement, c: HTMLElement): void {
  if (s instanceof HTMLInputElement) {
    if (s.type === 'checkbox' || s.type === 'radio') c.toggleAttribute('checked', s.checked);
    else if (s.type !== 'file') c.setAttribute('value', s.type === 'password' ? '•'.repeat(s.value.length) : s.value);
  } else if (s instanceof HTMLTextAreaElement) {
    c.textContent = s.value;
  } else if (s instanceof HTMLOptionElement) {
    c.toggleAttribute('selected', s.selected);
  }
}

function media(s: HTMLElement, c: HTMLElement, css: CSSStyleDeclaration, out: Picture[], width: number, height: number): void {
  const isImage = s instanceof HTMLImageElement;
  const frame = /^(CANVAS|VIDEO|IFRAME)$/.test(s.tagName);
  const background = /url\("((?:https?:|blob:|\/)[^"]+)"\)/.exec(css.backgroundImage)?.[1];
  if (!isImage && !frame && !background) return;

  const box = s.getBoundingClientRect();
  const visible = box.width > 0 && box.bottom > 0 && box.right > 0 && box.top < height && box.left < width;
  const size = { width: s.offsetWidth, height: s.offsetHeight };
  if (background) {
    c.style.backgroundImage = 'none';
    if (visible) out.push({ el: c, url: background, kind: 'background', ...size });
  }
  if (isImage) {
    for (const name of ['srcset', 'sizes', 'loading']) c.removeAttribute(name);
    c.setAttribute('src', BLANK);
    c.style.width = `${size.width}px`;
    c.style.height = `${size.height}px`;
    if (visible && s.currentSrc) out.push({ el: c, url: s.currentSrc, kind: 'img', ...size });
  }
  if (frame) c.style.cssText += `;background:center/100% 100% no-repeat ${EMPTY_FILL}${still(s)}`;
}

/** Lo dibujado en un lienzo o el cuadro de un video, si el navegador lo deja leer. */
function still(s: HTMLElement): string {
  try {
    const canvas = s instanceof HTMLCanvasElement ? s : document.createElement('canvas');
    if (s instanceof HTMLVideoElement) {
      canvas.width = s.videoWidth;
      canvas.height = s.videoHeight;
      canvas.getContext('2d')?.drawImage(s, 0, 0);
    }
    return canvas.width && s.tagName !== 'IFRAME' ? ` url("${canvas.toDataURL('image/webp', 0.8)}")` : '';
  } catch {
    return '';
  }
}

/** Tapa un dato privado sin cambiar cuánto ocupa. */
function hide(el: HTMLElement): void {
  const texts = el.ownerDocument.createNodeIterator(el, NodeFilter.SHOW_TEXT);
  for (let n = texts.nextNode(); n; n = texts.nextNode()) n.nodeValue = (n.nodeValue ?? '').replace(/\S/g, '•');
  for (const input of [el, ...Array.from(el.querySelectorAll('input'))]) {
    const value = input.getAttribute('value');
    if (value) input.setAttribute('value', value.replace(/\S/g, '•'));
  }
  for (const img of el.querySelectorAll<HTMLElement>('img, svg, canvas, video')) img.style.visibility = 'hidden';
}

/* ── Revelado ──────────────────────────────────────────────────────────── */

/** Las animaciones salen terminadas y las transiciones no corren. */
const STILL =
  '*,*::before,*::after{animation-duration:1ms!important;animation-delay:-1s!important;animation-iteration-count:1!important;transition:none!important;caret-color:transparent!important}';

/** Hojas de estilo tal como se escribieron: leerlas por CSSOM pierde los atajos con variables. */
async function styles(): Promise<string> {
  const sheets = Array.from(document.styleSheets).filter((s) => !s.disabled && s.media.mediaText !== 'print');
  const texts = await Promise.all(
    sheets.map(({ ownerNode, href }) => {
      if (ownerNode instanceof HTMLStyleElement) return ownerNode.textContent ?? '';
      return href?.startsWith(location.origin) ? get(href).then((r) => r.text()).catch(() => '') : '';
    }),
  );
  // La letra va aparte, con el archivo adentro: declarada otra vez aquí taparía esa.
  return texts.join('\n').replace(FONT_FACE, '');
}

const FONT_FACE = /@font-face\s*{[^}]*}/g;
let fontCss: Promise<string> | undefined;

/**
 * La letra de la web (Google Fonts), con el archivo adentro. Se arma una vez. En
 * producción viene ya declarada en la hoja; en desarrollo, detrás de un `@import`.
 */
function letters(): Promise<string> {
  return (fontCss ??= (async () => {
    const rules = Array.from(document.styleSheets).flatMap(rulesOf);
    const imported = rules.map((r) => (r instanceof CSSImportRule ? r.href : '')).filter((h) => h.startsWith('https://fonts.googleapis.com/'));
    const declared = rules.filter((r) => r instanceof CSSFontFaceRule).map((r) => r.cssText);
    const css = [...declared, ...(await Promise.all(imported.map((u) => get(u).then((r) => r.text()))))].join('\n');
    // Cada peso viene partido por alfabeto: basta el latino (cubre tildes, eñe y ç).
    const faces = [...new Set(css.match(FONT_FACE) ?? [])].filter((f) => !/unicode-range/.test(f) || /U\+0+-0*FF\b/i.test(f));
    const files = new Map<string, Promise<string>>();
    const inlined = faces.map(async (face) => {
      const url = /url\(["']?(https:[^"')]+)/.exec(face)?.[1];
      if (!url) return '';
      if (!files.has(url)) files.set(url, get(url).then((r) => r.blob()).then(dataUrl));
      return face.replace(url, await files.get(url)!);
    });
    return (await Promise.all(inlined)).join('\n');
  })().catch(() => {
    fontCss = undefined;
    return '';
  }));
}

function rulesOf(sheet: CSSStyleSheet): CSSRule[] {
  try {
    return Array.from(sheet.cssRules);
  } catch {
    return [];
  }
}

/** Mete la foto en la copia, reducida a lo que ocupa. Si no se puede leer, queda el hueco. */
async function place(p: Picture): Promise<void> {
  if (p.el.closest('[data-private]')) return;
  let url = '';
  try {
    url = p.url.startsWith('data:') ? p.url : await shrink(p);
  } catch {
    p.el.style.backgroundColor = EMPTY_FILL;
    return;
  }
  if (p.kind === 'img') p.el.setAttribute('src', url);
  else p.el.style.backgroundImage = `url("${url}")`;
}

async function shrink({ url, width, height }: Picture): Promise<string> {
  // El navegador guarda la foto de S3 sin permiso de lectura: hay que pedirla de nuevo.
  const blob = await get(url, url.startsWith('http') && !url.startsWith(location.origin) ? 'no-store' : 'default').then((r) => r.blob());
  if (blob.type.includes('svg') || blob.size < 40_000) return dataUrl(blob);
  const bitmap = await createImageBitmap(blob);
  const scale = Math.min(1, Math.max((width * 1.5) / bitmap.width, (height * 1.5) / bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  canvas.getContext('2d')?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return canvas.toDataURL('image/webp', 0.82);
}

async function get(url: string, cache: RequestCache = 'default'): Promise<Response> {
  const res = await fetch(url, { cache, credentials: 'omit', signal: AbortSignal.timeout(LOAD_MS) });
  if (!res.ok) throw new Error(String(res.status));
  return res;
}

function dataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

async function loaded(src: string): Promise<HTMLImageElement> {
  const img = new Image();
  await new Promise((resolve, reject) => {
    img.onload = resolve;
    img.onerror = reject;
    img.src = src;
  });
  await img.decode().catch(() => undefined);
  return img;
}

/** Una imagen de un solo color es una captura fallida. */
function flat(ctx: CanvasRenderingContext2D, { width, height }: HTMLCanvasElement): boolean {
  const { data } = ctx.getImageData(0, 0, width, height);
  const step = Math.max(4, Math.floor(data.length / 4 / 20_000) * 4);
  for (let i = step; i < data.length; i += step) {
    if (Math.abs(data[i] - data[0]) + Math.abs(data[i + 1] - data[1]) + Math.abs(data[i + 2] - data[2]) > 12) return false;
  }
  return true;
}

const wellFormed = (s: string): string => (s as string & { toWellFormed?: () => string }).toWellFormed?.() ?? s.replace(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g, '');
const solid = (color: string): string => (/^(rgba\(0, 0, 0, 0\)|transparent)?$/.test(color) ? '#ffffff' : color);
const isSafari = (): boolean => /^((?!chrome|android|crios|fxios).)*safari/i.test(navigator.userAgent);
