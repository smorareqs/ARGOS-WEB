import { ChangeDetectionStrategy, Component, input, output, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LogoComponent } from '../../../../shared/atoms/logo/logo.component';
import { IconComponent } from '../../../../shared/atoms/icon/icon.component';
import { LangSwitchComponent } from '../../../../shared/molecules/lang-switch/lang-switch.component';
import { tr } from '../../../../core/i18n/i18n';

/**
 * Cabecera de la landing: barra blanca y fija con filete inferior, que se
 * separa del fondo crema (como Airbnb o Guesty). Al bajar se vuelve
 * translúcida y gana sombra (solo la capa funcional lleva material, ref.
 * Apple). En móvil las secciones van en un menú desplegable.
 */
@Component({
  selector: 'app-landing-header',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, LogoComponent, IconComponent, LangSwitchComponent],
  host: { '(window:scroll)': 'onScroll()' },
  template: `
    <header class="bar fixed inset-x-0 top-0 z-40" [class.is-scrolled]="scrolled()">
      <div class="mx-auto flex h-16 max-w-[1240px] items-center gap-6 px-5 sm:px-8">
        <a routerLink="/" class="rounded-sm text-primary" [attr.aria-label]="tr('ARGOS · inicio')">
          <app-logo [size]="18" [intro]="true" />
        </a>
        <nav class="ml-4 hidden items-center gap-1 xl:flex" [attr.aria-label]="tr('Secciones')">
          @for (l of links; track l.id) {
            <a [routerLink]="[]" [fragment]="l.id" class="link whitespace-nowrap rounded-sm px-3.5 py-2 text-[14px] font-medium">{{ l.label }}</a>
          }
        </nav>
        <div class="ml-auto flex items-center gap-2">
          <div class="hidden sm:block"><app-lang-switch /></div>
          @if (signedIn()) {
            <a routerLink="/inicio" class="btn-dark press flex h-10 items-center gap-2 rounded-field px-4 text-[14px] font-bold">
              {{ tr('Ir a mi panel') }} <app-icon name="arrow-right" [size]="15" />
            </a>
          } @else {
            <a routerLink="/login" class="link hidden h-10 items-center whitespace-nowrap rounded-field px-3.5 text-[14px] font-bold sm:flex">{{ tr('Iniciar sesión') }}</a>
            <button type="button" class="btn-dark press flex h-10 items-center whitespace-nowrap rounded-field px-4 text-[14px] font-bold" (click)="demo.emit()">
              {{ tr('Solicitar demo') }}
            </button>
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
        <nav class="sheet border-t border-divider bg-surface px-5 pb-5 pt-2 xl:hidden" [attr.aria-label]="tr('Secciones')" animate.enter="sheet-in">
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
    .bar { background: #fff; color: var(--color-primary); box-shadow: 0 1px 0 rgba(0, 56, 65, 0.1);
      transition: box-shadow var(--dur-base) var(--ease-standard), background-color var(--dur-base); }
    .bar.is-scrolled { background: rgba(255, 255, 255, 0.92); -webkit-backdrop-filter: var(--glass-filter); backdrop-filter: var(--glass-filter);
      box-shadow: 0 1px 0 rgba(0, 56, 65, 0.1), 0 10px 24px -16px rgba(0, 56, 65, 0.4); }
    .link { color: #1f444b; transition: color var(--dur-fast), background-color var(--dur-fast); }
    .link:hover { color: var(--color-primary); background: rgba(0, 56, 65, 0.06); }
    .btn-dark { background: var(--color-primary); color: #fff; transition: background-color var(--dur-fast); }
    .btn-dark:hover { background: #0b4a55; }
    .sheet-in { animation: sheet-in 220ms var(--ease-enter) both; }
    @keyframes sheet-in { from { opacity: 0; transform: translateY(-6px); } }
  `,
})
export class LandingHeaderComponent {
  protected readonly tr = tr;
  readonly signedIn = input<boolean>(false);
  readonly demo = output<void>();

  protected readonly scrolled = signal(false);
  protected readonly menuOpen = signal(false);
  protected readonly links = [
    { id: 'operacion', label: tr('Operación') },
    { id: 'panel', label: tr('Panel') },
    { id: 'empresas', label: tr('Multiempresa') },
    { id: 'seguridad', label: tr('Seguridad') },
    { id: 'nombre', label: tr('Por qué ARGOS') },
  ];

  protected onScroll(): void {
    const s = window.scrollY > 8;
    if (s !== this.scrolled()) this.scrolled.set(s);
  }
}
