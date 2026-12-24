import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { IconComponent, IconName } from '../../atoms/icon/icon.component';
import { LogoComponent } from '../../atoms/logo/logo.component';
import { AvatarComponent } from '../../atoms/avatar/avatar.component';
import { INK_COLORS, InkIconComponent, InkIconName } from '../../atoms/ink-icon/ink-icon.component';
import { tr } from '../../../core/i18n/i18n';

export interface SidebarItem {
  readonly label: string;
  readonly icon: IconName;
  /** Dibujo a tinta de la sección (su color pinta el trazo de la activa). */
  readonly ink?: InkIconName;
  readonly route: string;
  /** Contador opcional (ej. mantenimiento · 3). */
  readonly badge?: number;
  /** Sección planificada pero aún no construida (muestra "Pronto"). */
  readonly soon?: boolean;
}

export interface SidebarSection {
  readonly label: string | null;
  readonly items: readonly SidebarItem[];
}

export interface SidebarUser {
  readonly nombre: string;
  readonly iniciales: string;
  readonly rol: string;
}

/**
 * Organismo · navegación principal, la única del panel (desde la demo del
 * 2026-12-04 no hay barra de íconos arriba). Es un panel flotante que sale del
 * botón de menú de la topbar y no ocupa columna: el contenido usa siempre el
 * 100 % del ancho. Lo abre y cierra el layout (clic, o al pasar el cursor
 * sobre el botón en escritorio). Presentacional: recibe secciones ya filtradas
 * por permisos.
 *
 * Cada sección es una fila con su dibujo a tinta; la activa lleva un trazo de
 * marcador de su color que se pinta de izquierda a derecha.
 */
@Component({
  selector: 'app-sidebar',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, RouterLinkActive, IconComponent, AvatarComponent, LogoComponent, InkIconComponent],
  host: {
    class: 'sidebar-host',
    '[class.is-open]': 'open()',
    '(pointerenter)': 'hover.emit(true)',
    '(pointerleave)': 'hover.emit(false)',
  },
  template: `
    <nav id="argos-nav" class="side flex max-h-full flex-col rounded-sheet pb-3 pt-2 font-sans" [attr.aria-label]="tr('Navegación principal')">
      <div class="list min-h-0 flex-1 overflow-y-auto overflow-x-hidden px-2.5">
        @for (section of sections(); track $index; let s = $index) {
          @if (section.label) {
            <div class="px-2.5 pb-1 pt-3 text-[10.5px] font-bold uppercase tracking-[1.4px] text-text-secondary">{{ section.label }}</div>
          }
          @for (item of section.items; track item.route; let i = $index) {
            <a
              [routerLink]="item.route"
              routerLinkActive="is-active"
              [routerLinkActiveOptions]="{ exact: false }"
              class="nav-item group"
              [style.--c]="color(item)"
              [style.--i]="s * 3 + i"
              (click)="navigate.emit()"
            >
              <svg class="swash" viewBox="0 0 200 40" preserveAspectRatio="none" aria-hidden="true">
                <path d="M4 22C30 9 90 6 150 8s44 6 46 13-20 14-70 14S8 36 4 22z" />
              </svg>
              @if (item.ink) {
                <app-ink-icon [name]="item.ink" [size]="30" />
              } @else {
                <app-icon [name]="item.icon" [size]="22" class="text-primary" />
              }
              <span class="label">{{ item.label }}</span>
              @if (item.badge) {
                <span class="ml-auto flex h-5 min-w-5 items-center justify-center rounded-pill bg-danger px-1.5 text-[11px] font-bold text-white">{{ item.badge }}</span>
              } @else if (item.soon) {
                <span class="ml-auto text-[10.5px] font-bold text-text-muted">{{ tr('Pronto') }}</span>
              }
            </a>
          }
        }
      </div>

      <div class="mx-3 mt-2 flex items-center gap-[11px] border-t border-divider px-1 pt-3">
        <app-avatar [initials]="user().iniciales" [name]="user().nombre" tone="secondary" [size]="32" />
        <div class="min-w-0 flex-1">
          <div class="truncate text-[12.5px] font-bold text-primary">{{ user().nombre }}</div>
          <div class="truncate text-[10.5px] text-text-secondary">{{ user().rol }} · {{ tenant() }}</div>
        </div>
      </div>
      @if (signature()) {
        <div class="mt-3 flex items-center justify-center gap-1.5 text-[10.5px] text-text-secondary lg:hidden">{{ tr('Con tecnología de') }} <app-logo [size]="11" /></div>
      }
    </nav>
  `,
  styles: `
    :host { position: fixed; z-index: 50; top: calc(var(--topbar-h) - 2px); left: 12px; width: 292px;
      max-height: calc(100dvh - var(--topbar-h) - 8px); display: flex; flex-direction: column;
      visibility: hidden; opacity: 0; transform: translateY(-6px) scale(0.98); transform-origin: 20px 0;
      transition: opacity 140ms var(--ease-exit), transform 180ms var(--ease-exit), visibility 0s linear 180ms; }
    :host(.is-open) { visibility: visible; opacity: 1; transform: none;
      transition: opacity var(--dur-fast) var(--ease-standard), transform var(--spring-snappy-dur) var(--spring-snappy), visibility 0s; }
    @media (max-width: 639px) { :host { left: 8px; width: min(292px, calc(100vw - 16px)); } }
    .side { background: var(--color-surface); box-shadow: 0 0 0 1px rgb(var(--primary-rgb) / 0.06), 0 18px 48px rgb(var(--primary-rgb) / 0.22); }
    .list { scrollbar-width: none; }
    .nav-item { position: relative; display: flex; align-items: center; gap: 12px; height: 40px; padding: 0 10px; border-radius: 10px;
      font-size: 14px; font-weight: 600; color: var(--color-primary); outline: none; transition: background var(--dur-fast); }
    :host(.is-open) .nav-item { animation: row-in 360ms var(--spring-standard) backwards; animation-delay: calc(min(var(--i), 12) * 22ms); }
    @keyframes row-in { from { opacity: 0; transform: translateX(-6px); } }
    .nav-item:hover, .nav-item:focus-visible { background: color-mix(in srgb, var(--c) 20%, #fff); }
    .nav-item:focus-visible { box-shadow: 0 0 0 2px var(--color-secondary); }
    .nav-item > :not(.swash) { position: relative; }
    .label { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .swash { position: absolute; left: 0; top: 1px; width: 100%; height: 38px; fill: var(--c); opacity: 0; }
    .nav-item.is-active { font-weight: 700; background: none; }
    .nav-item.is-active .swash { opacity: .6; animation: swash-in 420ms var(--ease-enter) both; }
    @keyframes swash-in { from { clip-path: inset(0 100% 0 0); } to { clip-path: inset(0 0 0 0); } }
    @media (prefers-reduced-motion: reduce) { :host, :host(.is-open) { transform: none; } .nav-item, .swash { animation: none !important; } }
  `,
})
export class SidebarComponent {
  protected readonly tr = tr;
  readonly sections = input.required<readonly SidebarSection[]>();
  readonly user = input.required<SidebarUser>();
  readonly tenant = input<string>('');
  readonly open = input<boolean>(false);
  /** Firma de ARGOS al pie (en móvil no cabe junto al logo de la empresa). */
  readonly signature = input<boolean>(false);

  readonly navigate = output<void>();
  /** El cursor entra (true) o sale (false) del panel: el layout cierra el vistazo. */
  readonly hover = output<boolean>();

  protected color(item: SidebarItem): string {
    return item.ink ? INK_COLORS[item.ink] : '#e6eeec';
  }
}
