import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LogoComponent } from '../../../../shared/atoms/logo/logo.component';
import { BrandPanelComponent } from '../brand-panel/brand-panel.component';
import { LangSwitchComponent } from '../../../../shared/molecules/lang-switch/lang-switch.component';
import { tr } from '../../../../core/i18n/i18n';

/**
 * Componente · marco de las pantallas de acceso que llegan por enlace de correo
 * (restablecer contraseña, aceptar invitación): el mismo panel partido del
 * login, formulario a la izquierda y fotos de propiedades a la derecha.
 */
@Component({
  selector: 'app-auth-shell',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, LogoComponent, BrandPanelComponent, LangSwitchComponent],
  template: `
    <div class="flex min-h-dvh w-full bg-surface">
      <div class="relative flex min-w-0 flex-1 flex-col px-6 py-6 sm:px-10">
        <div class="flex items-center justify-between gap-4 text-[12.5px]">
          <a routerLink="/" class="rounded-sm text-primary" [attr.aria-label]="tr('ARGOS · volver al sitio')">
            <app-logo [size]="18" />
          </a>
          <div class="flex items-center gap-4">
            <a routerLink="/login" class="whitespace-nowrap font-bold text-primary underline decoration-border-field underline-offset-4 hover:decoration-primary">
              {{ tr('Iniciar sesión') }}
            </a>
            <app-lang-switch class="-mr-2.5" />
          </div>
        </div>
        <div class="flex flex-1 items-center justify-center py-10">
          <div class="w-full max-w-[400px]"><ng-content /></div>
        </div>
      </div>
      <app-brand-panel class="hidden p-3 md:sticky md:top-0 md:block md:h-dvh md:w-[52%] md:shrink-0 lg:w-[56%]" />
    </div>
  `,
  styles: `:host { display: contents; }`,
})
export class AuthShellComponent {
  protected readonly tr = tr;
}
