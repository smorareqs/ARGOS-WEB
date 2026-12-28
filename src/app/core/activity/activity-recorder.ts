import { Injectable } from '@angular/core';

/** Algo que pasó en la pantalla (contrato de `activity` en POST /feedback). */
export interface ActivityEntry {
  readonly at: string;
  /** nav: pantalla · click: botón · http: petición · error: falla de la web · notice: aviso rojo que vio la persona. */
  readonly kind: 'nav' | 'click' | 'http' | 'error' | 'notice';
  readonly text: string;
  readonly detail?: string;
  readonly method?: string;
  readonly status?: number;
  readonly duration_ms?: number;
  readonly request_id?: string;
}

const MAX = 80;
const WINDOW_MS = 15 * 60_000;
const CLICKABLE = 'button, a, summary, label, [role=button], [role=tab], [role=menuitem], [role=option], [role=switch], [role=checkbox], [role=radio]';

/**
 * Lo último que pasó en el panel: pantallas, botones, peticiones y errores. Vive
 * solo en memoria y solo sale si la persona manda una sugerencia
 * (`layouts/feedback`). Nunca guarda lo que se escribe en un campo ni el cuerpo de
 * una petición, y no mira dentro de `[data-private]`.
 */
@Injectable({ providedIn: 'root' })
export class ActivityRecorder {
  private list: ActivityEntry[] = [];

  add(entry: Omit<ActivityEntry, 'at'>, at = new Date()): void {
    const detail = entry.detail ? clean(entry.detail).slice(0, 3000) : undefined;
    this.list.push({ ...entry, at: at.toISOString(), text: clean(entry.text).slice(0, 300), ...(detail ? { detail } : {}) });
    if (this.list.length > MAX) this.list = this.list.slice(-MAX);
  }

  click(target: EventTarget | null): void {
    const el = target instanceof Element ? target.closest(CLICKABLE) : null;
    if (!el || el.closest('[data-private], [data-feedback]')) return;
    const text = (el.getAttribute('aria-label') || words(el) || el.getAttribute('title') || '').replace(/\s+/g, ' ').trim();
    if (text) this.add({ kind: 'click', text: text.slice(0, 90) });
  }

  error(err: unknown): void {
    const e = err instanceof Error ? err : ((err as { rejection?: unknown })?.rejection ?? err);
    this.add({
      kind: 'error',
      text: e instanceof Error ? `${e.name}: ${e.message}` : String(e),
      detail: e instanceof Error ? e.stack : undefined,
    });
  }

  /** De lo más viejo a lo más nuevo, solo lo de los últimos minutos. */
  recent(now = Date.now()): readonly ActivityEntry[] {
    return this.list.filter((e) => now - Date.parse(e.at) <= WINDOW_MS);
  }

  /** Al cambiar de empresa o salir: lo de una no se manda desde otra. */
  clear(): void {
    this.list = [];
  }
}

/** Lo que dice un botón, sin lo privado que lleve adentro. */
function words(el: Element): string {
  const texts = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  const out: string[] = [];
  while (texts.nextNode()) if (!texts.currentNode.parentElement?.closest('[data-private]')) out.push(texts.currentNode.nodeValue ?? '');
  return out.join(' ');
}

/** Identificador corto que comparte la petición con los logs del servidor (`X-Request-Id`). */
export function requestId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(8));
  return `web-${Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')}`;
}

/** Quita lo que da acceso (tokens en la ruta o en los parámetros, claves de sesión) y lo que se escribió en un buscador (`q`). */
export function clean(text: string): string {
  return text
    .replace(/([?&](?:[\w-]*token|code|codigo|key|q|signature|x-amz-[\w-]+)=)[^&\s"']*/gi, '$1…')
    .replace(/\beyJ[\w-]+\.[\w-]+\.[\w-]*/g, '…')
    .replace(/\/(?![\w-]*\.)(?!(?:[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12})(?![\w-]))(?=[\w-]*\d)(?=[\w-]*[A-Za-z])[\w-]{28,}/g, '/…');
}
