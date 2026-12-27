import { ChangeDetectionStrategy, Component, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LogoComponent } from '../../../../shared/atoms/logo/logo.component';
import { IconComponent } from '../../../../shared/atoms/icon/icon.component';
import { LangSwitchComponent } from '../../../../shared/molecules/lang-switch/lang-switch.component';
import { tr } from '../../../../core/i18n/i18n';

/**
 * Cabecera de la landing: barra blanca flotante, separada de los bordes y con
 * sombra propia. Pocos enlaces, al centro; una línea marca la sección que se
 * está leyendo. En móvil las secciones van en un menú desplegable.
 */
@Component({
  selector: 'app-landing-header',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, LogoComponent, IconComponent, LangSwitchComponent],
  host: { '(window:scroll)': 'onScroll()' },
  template: `
    <header class="bar fixed inset-x-3 top-3 z-40 mx-auto max-w-[1760px] sm:inset-x-5" [class.is-scrolled]="scrolled()">
      <div class="flex h-16 items-center gap-4 pl-5 pr-3 sm:pl-7">
        <a routerLink="/" class="rounded-sm text-primary" [attr.aria-label]="tr('ARGOS · inicio')">
          <app-logo [size]="18" [intro]="true" />
        </a>
        <nav class="mx-auto hidden items-center gap-3 xl:flex" [attr.aria-label]="tr('Secciones')">
          @for (l of links; track l.id) {
            <a [routerLink]="[]" [fragment]="l.id" class="tab whitespace-nowrap px-3 py-2 text-[14.5px] font-medium" [class.on]="active() === l.id">{{ l.label }}</a>
          }
        </nav>
        <div class="ml-auto flex items-center gap-2 xl:ml-0">
          <div class="hidden sm:block"><app-lang-switch /></div>
          @if (signedIn()) {
            <a routerLink="/inicio" class="cta cta-sm">{{ tr('Ir a mi panel') }}</a>
          } @else {
            <a routerLink="/login" class="link hidden h-10 items-center whitespace-nowrap rounded-field px-3.5 text-[14px] font-bold sm:flex">{{ tr('Iniciar sesión') }}</a>
            <a routerLink="/registro" class="cta cta-sm">{{ tr('Crear cuenta') }}</a>
          }
          <button
            type="button"
            class="link flex h-10 w-10 items-center justify-center rounded-field xl:hidden"
            [attr.aria-expanded]="menuOpen()"
            [attr.aria-label]="tr('Secciones')"
            (click)="menuOpen.set(!menuOpen())"
          >
            <app-icon [name]="menuOpen() ? 'x' : 'menu'" [size]="20" />
          </button>
        </div>
      </div>
      @if (menuOpen()) {
        <nav class="border-t border-divider px-5 pb-5 pt-2 xl:hidden" [attr.aria-label]="tr('Secciones')" animate.enter="sheet-in">
          @for (l of links; track l.id) {
            <a [routerLink]="[]" [fragment]="l.id" class="flex items-center justify-between border-b border-divider py-3.5 text-[15px] text-primary" (click)="menuOpen.set(false)">
              {{ l.label }} <app-icon name="chevron-right" [size]="16" class="text-text-muted" />
            </a>
          }
          @if (!signedIn()) {
            <a routerLink="/login" class="mt-4 flex h-11 items-center justify-center rounded-field border border-border-field text-[14px] font-bold text-primary">{{ tr('Iniciar sesión') }}</a>
          }
          <div class="-ml-2.5 mt-3 sm:hidden"><app-lang-switch align="start" /></div>
        </nav>
      }
    </header>
  `,
  styles: `
    .bar { background: #fff; color: var(--color-primary); border-radius: 18px; box-shadow: 0 0 0 1px rgb(0 56 65 / 0.08), 0 10px 24px -18px rgb(0 56 65 / 0.4);
      transition: box-shadow var(--dur-base) var(--ease-standard); }
    .bar.is-scrolled { box-shadow: 0 0 0 1px rgb(0 56 65 / 0.08), 0 10px 26px -14px rgb(0 56 65 / 0.32); }
    .tab { position: relative; color: #1f444b; transition: color var(--dur-fast); }
    .tab:hover, .tab.on { color: var(--color-primary); }
    .tab::after { content: ''; position: absolute; inset: auto 12px 2px; height: 2px; border-radius: 2px; background: currentColor;
      transform: scaleX(0); transform-origin: 0 50%; transition: transform var(--dur-base) var(--ease-standard); }
    .tab:hover::after, .tab.on::after { transform: none; }
    .link { color: #1f444b; transition: color var(--dur-fast), background-color var(--dur-fast); }
    .link:hover { color: var(--color-primary); background: rgba(0, 56, 65, 0.06); }
    .sheet-in { animation: sheet-in 220ms var(--ease-enter) both; }
    @keyframes sheet-in { from { opacity: 0; transform: translateY(-6px); } }
  `,
})
export class LandingHeaderComponent {
  protected readonly tr = tr;
  readonly signedIn = input<boolean>(false);

  protected readonly scrolled = signal(false);
  protected readonly menuOpen = signal(false);
  /** Sección que se está leyendo (vacío en la portada). */
  protected readonly active = signal('');
  protected readonly links = [
    { id: 'operacion', label: tr('Operación') },
    { id: 'panel', label: tr('Panel') },
    { id: 'precios', label: tr('Precios') },
    { id: 'empresas', label: tr('Multiempresa') },
    { id: 'seguridad', label: tr('Seguridad') },
  ];

  protected onScroll(): void {
    const s = window.scrollY > 8;
    if (s !== this.scrolled()) this.scrolled.set(s);
    // La que cruza la línea a un tercio de la pantalla.
    const line = window.innerHeight / 3;
    const reading = this.links.find(({ id }) => {
      const r = document.getElementById(id)?.getBoundingClientRect();
      return !!r && r.top <= line && r.bottom > line;
    });
    this.active.set(reading?.id ?? '');
  }
}
