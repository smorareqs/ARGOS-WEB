import { ChangeDetectionStrategy, Component, input, linkedSignal } from '@angular/core';
import { LogoComponent } from '../../atoms/logo/logo.component';
import { TenantMarkComponent } from '../../atoms/tenant-mark/tenant-mark.component';
import { tr } from '../../../core/i18n/i18n';

/**
 * Molécula · logo de la empresa con la firma "Con tecnología de ARGOS". Se usa
 * en la barra superior cuando la empresa subió su logo. Prefiere el horizontal;
 * si solo hay cuadrado, lo muestra con el nombre al lado.
 */
@Component({
  selector: 'app-company-lockup',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [LogoComponent, TenantMarkComponent],
  template: `
    <span class="flex min-w-0 items-center gap-3">
      @if (wide(); as src) {
        <img [src]="src" [alt]="name()" class="h-[34px] w-auto max-w-[150px] object-contain object-left sm:max-w-[190px]" (error)="wide.set(null)" />
      } @else {
        <app-tenant-mark [name]="name()" [logo]="mark()" [size]="32" />
        <span class="max-w-[130px] truncate font-display text-[16px] font-semibold tracking-display text-primary sm:max-w-[190px]">{{ name() }}</span>
      }
      <span class="by hidden flex-col gap-[3px] border-l border-border-field pl-3" [class.lg:flex]="!always()" [class.!flex]="always()">
        <span class="whitespace-nowrap text-[9.5px] font-medium leading-none text-text-secondary">{{ tr('Con tecnología de') }}</span>
        <app-logo [size]="11.5" tone="dark" />
      </span>
    </span>
  `,
  styles: `:host { display: inline-flex; min-width: 0; }`,
})
export class CompanyLockupComponent {
  protected readonly tr = tr;
  readonly name = input.required<string>();
  /** Logo horizontal; null = usa el cuadrado y el nombre. */
  readonly wordmark = input<string | null>(null);
  /** Logo cuadrado. */
  readonly mark = input<string | null>(null);
  /** Muestra la firma de ARGOS también en pantallas angostas. */
  readonly always = input<boolean>(false);

  /** Si el horizontal no carga, cae al cuadrado. */
  protected readonly wide = linkedSignal(() => this.wordmark());
}
