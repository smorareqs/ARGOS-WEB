import { ChangeDetectionStrategy, Component, computed, contentChild, input } from '@angular/core';
import { TabsComponent } from '../tabs/tabs.component';
import { LANG, tr } from '../../../core/i18n/i18n';

/** Una cifra corta de la cabecera ("11 abiertas", "2 sin responsable"). */
export interface HeaderFact {
  readonly value?: string | number | null;
  readonly label: string;
  /** `warn` pide atención (ámbar), `bad` es un problema (rojo), `good` está en orden. */
  readonly tone?: 'warn' | 'bad' | 'good' | null;
  /** Aviso de datos de muestra: las capturas de producto lo quitan (panel.mjs --hide-notes). */
  readonly sample?: boolean;
}

/** Frases que, en un subtítulo partido por " · ", piden atención (en cada idioma). */
const WARN = {
  es: /sin responsable|sin asignar|vencid|por decidir|retrasad|bajo m[ií]nimo|esperando|sin acceso|por validar|pendiente/i,
  en: /unassigned|overdue|to decide|\blate\b|below minimum|awaiting|without access|to approve|pending/i,
  fr: /sans responsable|sans équipe|à attribuer|non attribué|dépassé|à décider|en retard|sous le minimum|en attente|sans accès|à valider|à approuver/i,
}[LANG];

/**
 * Molécula · cabecera de página (2026-12-07). Es una banda blanca a todo el
 * ancho bajo la topbar, como el encabezado de GitHub, Stripe o Atlassian:
 *
 * - título corto (1 a 3 palabras, Polaris) y acciones a la derecha;
 * - debajo, cifras cortas en vez de una frase unida con puntos. Llegan en
 *   `facts`, o se sacan solas de un `subtitle` con " · " (el número va en
 *   negritas y lo que pide atención, en ámbar);
 * - las pestañas de la página van dentro de la banda:
 *   `<app-tabs headerTabs …>` como contenido;
 * - en páginas anidadas (fichas), la ruta va arriba con `[headerCrumbs]` y
 *   una miniatura a la izquierda del título con `[headerLead]`.
 *
 * Ocupa unos 100 px en lugar de los ~230 de la versión con etiqueta en
 * mayúsculas y título de 40 px. `eyebrow` se mantiene por compatibilidad,
 * pero ya no se muestra: la sección ya está marcada en el menú.
 */
@Component({
  selector: 'app-page-header',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class.has-tabs]': '!!tabs()' },
  template: `
    <ng-content select="[headerCrumbs]" />
    <div class="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
      <div class="flex min-w-0 items-center gap-4">
      <ng-content select="[headerLead]" />
      <div class="min-w-0">
        <h1 class="title text-primary">{{ title() }}</h1>
        @if (factList().length) {
          <ul class="facts" [attr.aria-label]="tr('Resumen')">
            @for (f of factList(); track $index) {
              <li class="fact" [class]="f.tone ? 'is-' + f.tone : ''" [class.sim-note]="f.sample">
                @if (f.value !== undefined && f.value !== null && f.value !== '') {<b class="tabular">{{ f.value }}</b> }{{ f.label }}
              </li>
            }
          </ul>
        } @else if (subtitle()) {
          <p class="sub">{{ subtitle() }}</p>
        }
        <ng-content select="[headerMeta]" />
      </div>
      </div>
      <div class="flex flex-wrap items-center gap-2.5"><ng-content /></div>
    </div>
    <ng-content select="[headerTabs]" />
  `,
  styles: `
    :host {
      display: block;
      margin: calc(-1 * var(--page-pt, 24px)) calc(-1 * var(--page-px, 16px)) var(--page-gap, 20px);
      padding: 18px var(--page-px, 16px) 16px;
      background: var(--color-surface);
      border-bottom: 1px solid var(--color-border-card);
    }
    :host(.has-tabs) { padding-bottom: 0; }
    .title { font-family: var(--font-display); font-size: 22px; font-weight: 700; line-height: 1.2; letter-spacing: -0.4px; text-wrap: balance; }
    @media (min-width: 640px) { .title { font-size: 26px; } :host { padding-top: 22px; } }
    .sub { margin-top: 4px; max-width: 680px; font-size: 13.5px; line-height: 1.5; color: var(--color-text-body); }
    .facts { display: flex; flex-wrap: wrap; gap: 2px 16px; margin-top: 5px; font-size: 13px; color: var(--color-text-body); }
    .fact b { margin-right: 4px; color: var(--color-primary); font-weight: 700; }
    .fact.is-warn, .fact.is-warn b { color: var(--color-warning); }
    .fact.is-bad, .fact.is-bad b { color: var(--color-danger); }
    .fact.is-good b { color: var(--color-success); }
    /* En celular: la primera cifra y las que piden atención; el resto vive en la página. */
    @media (max-width: 639px) { .fact:not(:first-child):not(.is-warn):not(.is-bad) { display: none; } }
    .fact.is-warn::before, .fact.is-bad::before { content: ''; display: inline-block; width: 6px; height: 6px; margin-right: 6px; border-radius: 50%; background: currentColor; vertical-align: 1px; }
  `,
})
export class PageHeaderComponent {
  protected readonly tr = tr;
  readonly title = input.required<string>();
  readonly subtitle = input<string | null>(null);
  /** Ya no se muestra (ver arriba). */
  readonly eyebrow = input<string | null>(null);
  readonly facts = input<readonly HeaderFact[] | null>(null);

  protected readonly tabs = contentChild(TabsComponent);

  protected readonly factList = computed<readonly HeaderFact[]>(() => {
    const given = this.facts();
    if (given) return given;
    const s = this.subtitle();
    if (!s || !s.includes(' · ')) return [];
    return s.split(' · ').map((part) => {
      const m = /^([\d.,]+\s?%?)\s+(.+)$/.exec(part.trim());
      const tone = WARN.test(part) && !/^0\s/.test(part.trim()) ? 'warn' : null;
      return m ? { value: m[1], label: m[2], tone } : { label: part.trim(), tone };
    });
  });
}
