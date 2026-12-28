import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, afterNextRender, afterRenderEffect, inject, input, model, signal, untracked } from '@angular/core';
import { InkToolComponent, InkToolName } from '../../atoms/ink-tool/ink-tool.component';

export interface TabOption {
  readonly value: string;
  readonly label: string;
  /** Dibujo a tinta delante del nombre; en una fila, lo llevan todas o ninguna. */
  readonly ink?: InkToolName;
  /** Contador opcional (pendientes, abiertas…). */
  readonly count?: number | null;
  /** Resalta el contador cuando pide atención. */
  readonly attention?: boolean;
}

/**
 * Molécula · pestañas de sección con subrayado (Airbnb, Stripe, Linear).
 * Organizan las subpantallas de un módulo (Inventario → Artículos,
 * Existencias…). Para alternar vistas de un mismo dato se usa `app-segmented`.
 *
 * Reglas (NN/g "Tabs used right", Material 3):
 * - una sola fila, en el mismo orden siempre; en móvil se desplazan en
 *   horizontal con un borde que se desvanece;
 * - el contador es texto discreto; solo lo que pide atención va en color;
 * - flechas, Inicio y Fin mueven la pestaña activa (patrón ARIA de tabs).
 *
 * Dentro de `app-page-header` (atributo `headerTabs`) se pegan al borde
 * inferior de la banda blanca.
 */
@Component({
  selector: 'app-tabs',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [InkToolComponent],
  template: `
    <div class="scroller flex gap-1 overflow-x-auto" role="tablist" [attr.aria-label]="ariaLabel()" (keydown)="key($event)">
      @for (t of options(); track t.value) {
        <button
          type="button"
          role="tab"
          class="tab group relative flex h-11 shrink-0 items-center gap-1.5 whitespace-nowrap px-3 text-[13.5px] font-medium"
          [class.is-on]="t.value === value()"
          [class.has-ink]="t.ink"
          [attr.aria-selected]="t.value === value()"
          [attr.tabindex]="t.value === value() ? 0 : -1"
          [attr.data-value]="t.value"
          (click)="value.set(t.value)"
        >
          @if (t.ink) { <app-ink-tool [name]="t.ink" [size]="26" /> }
          {{ t.label }}
          @if (t.count !== undefined && t.count !== null) {
            <span class="count tabular" [class.is-attn]="t.attention && t.count > 0">{{ t.count }}</span>
          }
        </button>
      }
      @if (bar(); as b) { <i class="bar" [style.width.px]="b.w" [style.transform]="'translateX(' + b.x + 'px)'" aria-hidden="true"></i> }
    </div>
  `,
  styles: `
    :host { display: block; }
    .scroller { position: relative; margin: 0 -4px; padding: 0 4px; border-bottom: 1px solid var(--color-border-card); scrollbar-width: none; }
    .scroller::-webkit-scrollbar { display: none; }
    :host-context(app-page-header) { margin-top: 10px; }
    :host-context(app-page-header) .scroller { margin-left: -12px; border-bottom: 0; }
    @media (max-width: 639px) { .scroller { mask-image: linear-gradient(to right, #000 calc(100% - 28px), transparent); } }
    .tab { color: var(--color-text-secondary); transition: color var(--dur-fast); }
    .tab:hover { color: var(--color-primary); }
    .tab:focus-visible { outline: 2px solid var(--color-primary); outline-offset: -6px; border-radius: 8px; }
    .bar { position: absolute; left: 0; bottom: 0; height: 2px; border-radius: 2px; background: var(--color-primary); transition: transform var(--spring-standard-dur) var(--spring-standard), width var(--spring-standard-dur) var(--spring-standard); }
    .tab.is-on { color: var(--color-primary); font-weight: 700; }
    .has-ink { height: 50px; gap: 9px; font-size: 14.5px; }
    .count { font-size: 12px; font-weight: 600; color: var(--color-text-muted); }
    .tab.is-on .count { color: var(--color-text-secondary); }
    .count.is-attn, .tab.is-on .count.is-attn { color: var(--color-attention); font-weight: 700; }
    @media (prefers-reduced-motion: reduce) { .bar { transition: none; } }
  `,
})
export class TabsComponent {
  readonly options = input.required<readonly TabOption[]>();
  readonly value = model.required<string>();
  readonly ariaLabel = input<string | null>(null);

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  /** Sitio del subrayado: viaja de una pestaña a otra en vez de apagarse y encenderse. */
  protected readonly bar = signal<{ readonly x: number; readonly w: number } | null>(null);

  constructor() {
    afterRenderEffect(() => {
      this.options();
      this.place(this.value());
    });
    // Los anchos cambian al cargar la tipografía o al girar el teléfono.
    const destroyRef = inject(DestroyRef);
    afterNextRender(() => {
      const ro = new ResizeObserver(() => this.place(this.value()));
      for (const b of this.host.nativeElement.querySelectorAll('.tab')) ro.observe(b);
      destroyRef.onDestroy(() => ro.disconnect());
    });
  }

  private place(value: string): void {
    const tab = this.host.nativeElement.querySelector<HTMLElement>(`[data-value="${CSS.escape(value)}"]`);
    const x = (tab?.offsetLeft ?? 0) + 10;
    const w = (tab?.offsetWidth ?? 0) - 20;
    const now = untracked(this.bar);
    if (now?.x === x && now.w === w) return;
    this.bar.set(tab ? { x, w } : null);
    // En celular la fila se desplaza: la activa siempre queda a la vista.
    const box = tab?.parentElement;
    if (tab && box && (tab.offsetLeft < box.scrollLeft || tab.offsetLeft + tab.offsetWidth > box.scrollLeft + box.clientWidth)) {
      box.scrollTo({ left: tab.offsetLeft - 24, behavior: now ? 'smooth' : 'auto' });
    }
  }

  protected key(e: KeyboardEvent): void {
    const list = this.options();
    const i = list.findIndex((t) => t.value === this.value());
    const next = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: list.length - 1 }[e.key];
    if (next === undefined || !list.length) return;
    e.preventDefault();
    const t = list[(next + list.length) % list.length];
    this.value.set(t.value);
    this.host.nativeElement.querySelector<HTMLElement>(`[data-value="${CSS.escape(t.value)}"]`)?.focus();
  }
}
