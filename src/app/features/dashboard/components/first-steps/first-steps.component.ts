import { ChangeDetectionStrategy, Component, OnDestroy, computed, input, linkedSignal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { InkToolComponent } from '../../../../shared/atoms/ink-tool/ink-tool.component';
import { DoneMarkComponent } from '../../../../shared/atoms/done-mark/done-mark.component';
import { LeadPanelComponent } from '../../../../shared/molecules/lead-panel/lead-panel.component';
import { PHOTOS } from '../../../../shared/media/photos';
import { STEP_LOOK, SetupStep } from '../../models/first-steps';
import { tr } from '../../../../core/i18n/i18n';

interface Memory {
  readonly done: readonly string[];
  readonly hidden: boolean;
}

/**
 * Guía de primeros pasos en Inicio. Manda un solo paso, el que sigue, con su
 * botón naranja; los demás van debajo con filetes. Al volver de hacer uno, la
 * barra avanza desde donde estaba y su palomita se traza.
 *
 * "Ahora no" la deja en una línea que se puede volver a abrir. Cuando la API
 * deja de mandar pasos, sale una vez el cierre y no vuelve.
 */
@Component({
  selector: 'app-first-steps',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, InkToolComponent, DoneMarkComponent, LeadPanelComponent],
  template: `
    @if (finished()) {
      <app-lead-panel class="reveal" [title]="tr('{0} ya está en marcha', company())" [hint]="tr('Ya tienes lo necesario. Lo que sigue es programar la primera limpieza.')" [photo]="closing">
        <div leadIntro class="acts">
          <a class="go" routerLink="/itinerario" [queryParams]="{ nueva: '1' }">{{ tr('Programar limpieza') }}</a>
          <button type="button" class="later" (click)="close()">{{ tr('Cerrar') }}</button>
        </div>
      </app-lead-panel>
    } @else if (next(); as n) {
      @if (hidden()) {
        <button type="button" class="line" (click)="toggle(false)">
          <app-ink-tool [name]="n.look.ink" [size]="34" />
          <span class="t"><b>{{ tr('Siguiente paso:') }}</b> {{ n.look.title }}</span>
          <span class="again">{{ tr('Seguir con la guía') }}</span>
        </button>
      } @else {
        <app-lead-panel class="reveal" [title]="n.look.title" [hint]="n.look.text" [photo]="n.look.photo">
          <div leadIntro>
            <div class="acts">
              <a class="go" [routerLink]="n.look.link" [queryParams]="n.look.query">{{ n.look.action }}</a>
              <button type="button" class="later" (click)="toggle(true)">{{ tr('Ahora no') }}</button>
            </div>
            <div class="progress" role="img" [attr.aria-label]="tr('{0} de {1} pasos listos', doneCount(), steps().length)">
              <span class="track"><i [style.--from]="fromPct()" [style.width.%]="pct()"></i></span>
              <span class="tabular">{{ tr('{0} de {1} pasos listos', doneCount(), steps().length) }}</span>
            </div>
          </div>
        </app-lead-panel>
        <ol>
          @for (s of rows(); track s.key; let i = $index) {
            <li class="reveal" [class.is-done]="s.done" [class.is-next]="s.key === n.key" [style.--i]="4 + i * 2" [style.--ink-d]="260 + i * 120 + 'ms'">
              <app-ink-tool class="ink-in" [name]="s.look.ink" [size]="46" />
              <div class="min-w-0">
                <h3>{{ s.look.title }} @if (s.optional) {<small>{{ tr('Opcional') }}</small>}</h3>
                @if (!s.done) { <p>{{ s.look.text }}</p> }
              </div>
              @if (s.done) {
                <span class="ok"><app-done-mark [size]="22" [draw]="s.fresh" /> {{ tr('Listo') }}</span>
              } @else if (s.key !== n.key) {
                <a class="do" [routerLink]="s.look.link" [queryParams]="s.look.query">{{ s.look.action }}</a>
              }
            </li>
          }
        </ol>
      }
    }
  `,
  styles: `
    :host { display: block; }
    .acts { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 12px; margin-top: clamp(20px, 2vw, 34px); }
    .go { display: inline-flex; align-items: center; min-height: 48px; padding: 0 24px; border-radius: var(--radius-field); background: var(--color-action); color: var(--color-on-action); font-size: 15px; font-weight: 700; transition: filter var(--dur-fast), transform var(--dur-fast); }
    .go:hover { filter: brightness(1.07); }
    .go:active { transform: scale(0.97); }
    .later { min-height: 48px; padding: 0 16px; border-radius: var(--radius-field); font-size: 14px; font-weight: 600; color: #fff; transition: background var(--dur-fast); }
    .later:hover { background: rgb(255 255 255 / 0.14); }
    .go:focus-visible, .later:focus-visible { outline: 2px solid #fff; outline-offset: 2px; }
    .progress { display: flex; align-items: center; gap: 12px; margin-top: clamp(20px, 2vw, 32px); font-size: 13px; font-weight: 600; color: #fff; }
    .track { width: min(220px, 40vw); height: 6px; overflow: hidden; border-radius: 99px; background: rgb(255 255 255 / 0.28); }
    .track i { display: block; height: 100%; border-radius: inherit; background: #fff; animation: advance 900ms var(--ease-enter) both 250ms; }
    @keyframes advance { from { width: calc(var(--from) * 1%); } }
    ol { margin-top: 10px; }
    li { display: flex; align-items: center; gap: 16px; padding: 14px 4px; }
    li + li { border-top: 1px solid rgb(var(--primary-rgb) / 0.12); }
    li > div { flex: 1; }
    h3 { font-size: 15px; font-weight: 700; line-height: 1.3; color: var(--color-primary); }
    h3 small { margin-left: 6px; font-size: 12px; font-weight: 500; color: var(--color-text-secondary); }
    p { margin-top: 2px; font-size: 13.5px; line-height: 1.45; color: var(--color-text-body); }
    .is-done h3 { font-weight: 600; color: var(--color-text-secondary); }
    .is-done app-ink-tool { opacity: 0.5; }
    .ok { display: inline-flex; align-items: center; gap: 7px; font-size: 13px; font-weight: 600; color: var(--color-success); }
    .do { flex-shrink: 0; padding: 8px 4px; border-radius: 6px; font-size: 13.5px; font-weight: 700; color: var(--color-primary); text-decoration: underline; text-decoration-color: rgb(var(--primary-rgb) / 0.3); text-underline-offset: 4px; transition: text-decoration-color var(--dur-fast); }
    .do:hover { text-decoration-color: currentColor; }
    .line { display: flex; width: 100%; align-items: center; gap: 14px; padding: 12px 18px; border-radius: var(--radius-card); background: var(--color-primary); color: #fff; font-size: 14px; text-align: left; }
    .line .t { flex: 1; min-width: 0; }
    .line .again { flex-shrink: 0; font-weight: 700; text-decoration: underline; text-underline-offset: 4px; }
    .do:focus-visible, .line:focus-visible { outline: 2px solid var(--color-primary); outline-offset: 2px; }
    @media (max-width: 639px) {
      li { flex-wrap: wrap; row-gap: 4px; }
      li .do { margin-left: 58px; padding-block: 6px; }
      .line { flex-wrap: wrap; }
      .line .again { margin-left: 48px; }
    }
    @media (prefers-reduced-motion: reduce) { .track i { animation: none; } }
  `,
})
export class FirstStepsComponent implements OnDestroy {
  protected readonly tr = tr;
  protected readonly closing = PHOTOS.patioHouse;

  readonly steps = input.required<readonly SetupStep[]>();
  readonly company = input.required<string>();
  /** Empresa: la memoria de la guía es por empresa y por navegador. */
  readonly tenantId = input.required<string>();

  private readonly key = computed(() => `argos.inicio.pasos.${this.tenantId()}`);
  /** Cómo quedó la guía la última vez que se vio. */
  private readonly before = linkedSignal<Memory | null>(() => read(this.key()));
  protected readonly hidden = linkedSignal(() => this.before()?.hidden ?? false);
  protected readonly closed = linkedSignal({ source: this.key, computation: () => false });

  protected readonly rows = computed(() => {
    const seen = this.before();
    return this.steps().map((s) => ({ ...s, look: STEP_LOOK[s.key], fresh: s.done && !!seen && !seen.done.includes(s.key) }));
  });

  protected readonly next = computed(() => this.rows().find((s) => !s.done && !s.optional) ?? null);
  /** Estaba a medias y la API ya no manda pasos: acaba de terminar. */
  protected readonly finished = computed(() => !this.steps().length && !!this.before() && !this.closed());

  protected readonly doneCount = computed(() => this.steps().filter((s) => s.done).length);
  protected readonly pct = computed(() => (this.doneCount() / Math.max(1, this.steps().length)) * 100);
  protected readonly fromPct = computed(() => (this.rows().filter((s) => s.done && !s.fresh).length / Math.max(1, this.steps().length)) * 100);

  protected toggle(hidden: boolean): void {
    this.hidden.set(hidden);
    this.remember();
  }

  protected close(): void {
    this.closed.set(true);
    forget(this.key());
  }

  /** Al salir de Inicio, lo hecho hasta ahora deja de ser nuevo. */
  ngOnDestroy(): void {
    if (this.steps().length) this.remember();
    else forget(this.key());
  }

  private remember(): void {
    const memory: Memory = { done: this.steps().filter((s) => s.done).map((s) => s.key), hidden: this.hidden() };
    try {
      localStorage.setItem(this.key(), JSON.stringify(memory));
    } catch {
      /* sin almacenamiento: la guía empieza abierta cada vez */
    }
  }
}

function read(key: string): Memory | null {
  try {
    return JSON.parse(localStorage.getItem(key) ?? 'null') as Memory | null;
  } catch {
    return null;
  }
}

function forget(key: string): void {
  try {
    localStorage.removeItem(key);
  } catch {
    /* nada que borrar */
  }
}
