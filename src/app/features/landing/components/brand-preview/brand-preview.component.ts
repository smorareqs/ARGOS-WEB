import { ChangeDetectionStrategy, Component, computed, signal } from '@angular/core';
import { channels } from '../../../../core/brand/brand';
import { AvatarComponent } from '../../../../shared/atoms/avatar/avatar.component';
import { ButtonComponent } from '../../../../shared/atoms/button/button.component';
import { IconComponent } from '../../../../shared/atoms/icon/icon.component';
import { TenantMarkComponent } from '../../../../shared/atoms/tenant-mark/tenant-mark.component';
import { CompanyLockupComponent } from '../../../../shared/molecules/company-lockup/company-lockup.component';
import { TodaySummaryComponent } from '../../../dashboard/components/today-summary/today-summary.component';
import { COMPANIES } from '../../data/companies';
import { tr } from '../../../../core/i18n/i18n';

/**
 * Multiempresa y marca propia, para tocarlo: al elegir una empresa cambia de
 * color el bloque entero y la ventana, que está hecha con las piezas del panel
 * (barra, botón, resumen del día) y los mismos cuatro colores de Configuración.
 */
@Component({
  selector: 'app-brand-preview',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [AvatarComponent, ButtonComponent, IconComponent, TenantMarkComponent, CompanyLockupComponent, TodaySummaryComponent],
  host: { class: 'brand-scope', '[style]': 'colors()' },
  template: `
    <div class="land-wrap main">
      <div>
        <h2 class="land-h2">{{ tr('Una plataforma. Cada empresa en su propio espacio.') }}</h2>
        <p class="lead land-text">{{ tr('Elige una: cambian el logo, los colores, el equipo y las reglas. Carlos trabaja en las tres y entra con una sola cuenta.') }}</p>
        <div class="pick" role="group" [attr.aria-label]="tr('Elige una empresa')">
          @for (c of companies; track c.name; let i = $index) {
            <button type="button" [class.on]="i === index()" [attr.aria-pressed]="i === index()" (click)="index.set(i)">
              <app-tenant-mark [name]="c.name" [logo]="c.logo" [size]="46" />
              <span><b>{{ c.name }}</b>{{ tr('Carlos: {0}', c.role) }}</span>
            </button>
          }
        </div>
      </div>

      <figure role="img" [attr.aria-label]="tr('El panel de {0}, con su logo y sus colores.', company().name)">
        <div class="win" inert>
          <div class="bar">
            <app-company-lockup [name]="company().name" [mark]="company().logo" />
            <app-icon name="bell" [size]="20" /><app-avatar initials="CR" name="Carlos Ruiz" [size]="36" />
          </div>
          <div class="title">
            <p><b>{{ tr('Buenas tardes, {0}', 'Carlos') }}</b>{{ tr('Sábado 26 de diciembre') }}</p>
            <app-button><app-icon name="plus" [size]="16" /> {{ tr('Nueva reserva') }}</app-button>
          </div>
          <div class="body">
            <app-today-summary [data]="stats()" [compliance]="compliance()" [teams]="company().teams" />
            <ul>
              @for (l of company().log; track l.who) {
                <li><app-avatar [initials]="l.initials" [name]="l.who" [size]="32" /><span><b>{{ l.who }}</b> {{ l.phrase }}</span><time class="tabular">{{ l.time }}</time></li>
              }
            </ul>
          </div>
        </div>
      </figure>
    </div>

    <ul class="land-wrap points">
      @for (p of points; track p.title) {
        <li><h3>{{ p.title }}</h3><p>{{ p.text }}</p></li>
      }
    </ul>
  `,
  styles: `
    :host { display: block; background: var(--color-primary); color: #fff; transition: background-color 600ms var(--ease-standard); }
    .main { display: grid; gap: 40px; }
    .lead { max-width: 30em; margin-top: 22px; color: rgb(255 255 255 / 0.86); }
    .pick { display: grid; gap: 10px; margin-top: 30px; }
    .pick button { display: flex; align-items: center; gap: 16px; padding: 12px 18px 12px 12px; border-radius: 12px; box-shadow: inset 0 0 0 1px rgb(255 255 255 / 0.32); font-size: 14.5px; line-height: 1.35; text-align: left;
      transition: background-color var(--dur-base), color var(--dur-base); }
    .pick button:hover { background: rgb(255 255 255 / 0.12); }
    .pick .on, .pick .on:hover { background: #fff; color: var(--color-primary); }
    .pick b { display: block; font-size: 17px; }

    figure { min-width: 0; margin: 0; }
    .win { overflow: hidden; border-radius: 14px; background: var(--color-surface); color: var(--color-primary); box-shadow: 0 44px 80px -36px rgb(0 0 0 / 0.75); }
    .win * { transition: background-color 600ms var(--ease-standard), color 600ms var(--ease-standard); }
    .bar { display: flex; align-items: center; gap: 16px; height: 68px; padding: 0 20px; background: var(--color-surface-soft); }
    .bar app-company-lockup { margin-right: auto; }
    .title { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 14px; padding: 22px 20px; font-size: 14px; color: var(--color-text-body); }
    .title b { display: block; font-size: clamp(22px, 1.8vw, 32px); line-height: 1.25; letter-spacing: -0.02em; color: var(--color-primary); }
    .body { padding: 20px; background: var(--color-background); }
    .body ul { margin-top: 14px; }
    .body li { display: flex; align-items: center; gap: 12px; padding: 12px 6px; border-top: 1px solid var(--color-border-field); font-size: 14.5px; line-height: 1.35; color: var(--color-text-body); }
    .body li:first-child { border: 0; }
    .body li span { flex: 1; min-width: 0; }
    .body li b { color: var(--color-primary); }

    .points { display: grid; gap: 26px 40px; margin-top: clamp(48px, 5.4vw, 110px); }
    .points h3 { font-size: clamp(17px, 1.2vw, 24px); font-weight: 700; }
    .points p { margin-top: 6px; font-size: clamp(15px, 1vw, 19px); line-height: 1.55; color: rgb(255 255 255 / 0.84); }
    @media (min-width: 640px) { .points { grid-template-columns: repeat(2, minmax(0, 1fr)); } .title, .bar { padding-inline: 28px; } .body { padding: 26px 28px; } }
    @media (min-width: 1100px) {
      .main { grid-template-columns: minmax(0, 0.8fr) minmax(0, 1fr); align-items: center; gap: clamp(50px, 6vw, 130px); }
      .points { grid-template-columns: repeat(4, minmax(0, 1fr)); }
    }
    @media (prefers-reduced-motion: reduce) { :host, .win * { transition: none; } }
  `,
})
export class BrandPreviewComponent {
  protected readonly tr = tr;
  protected readonly companies = COMPANIES;
  protected readonly index = signal(0);
  protected readonly company = computed(() => this.companies[this.index()]);

  protected readonly colors = computed(() => {
    const { primary, accent, action, background } = this.company().palette;
    return {
      '--color-primary': primary,
      '--color-secondary': accent,
      '--color-action': action,
      '--color-background': background,
      '--primary-rgb': channels(primary).join(' '),
      '--secondary-rgb': channels(accent).join(' '),
    };
  });
  protected readonly compliance = computed(() => ({ ...this.company().cleanings, late: 0 }));
  protected readonly stats = computed(() => {
    const { cleanings: c, incidents, arrivals } = this.company();
    return { cleaningsDone: c.done, cleaningsTotal: c.done + c.inProgress + c.pending, late: 0, incidentsOpen: incidents, arrivals, departures: 0 };
  });

  protected readonly points = [
    { title: tr('Datos aislados'), text: tr('Una empresa nunca ve la información de otra.') },
    { title: tr('Su propia marca'), text: tr('Su logo y sus cuatro colores en todo el panel.') },
    { title: tr('Un acceso, varias empresas'), text: tr('Quien trabaja para varias cambia de empresa sin cerrar sesión.') },
    { title: tr('Funciones por empresa'), text: tr('Activa reservas, parqueos, áreas comunes o chat según tu operación.') },
  ];
}
