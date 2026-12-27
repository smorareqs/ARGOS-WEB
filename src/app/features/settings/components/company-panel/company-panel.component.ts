import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { CompanySettings } from '../../services/settings-api.service';
import { CompanyDetailsComponent } from '../company-details/company-details.component';
import { CompanyMessageComponent } from '../company-message/company-message.component';
import { CompanyModulesComponent } from '../company-modules/company-modules.component';
import { CompanyStayComponent } from '../company-stay/company-stay.component';
import { tr } from '../../../../core/i18n/i18n';

/**
 * Pestaña Empresa (W-O1), con el ritmo de la landing: el horario manda sobre una
 * foto; los datos y el mensaje van en claro, con filetes; los módulos cierran en
 * un bloque de color.
 */
@Component({
  selector: 'app-company-panel',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CompanyStayComponent, CompanyDetailsComponent, CompanyMessageComponent, CompanyModulesComponent],
  template: `
    <app-company-stay [company]="company()" [canEdit]="canEdit()" />
    <div class="two" [class.is-one]="!company().features.reservations">
      <section [attr.aria-label]="tr('Datos de la empresa')">
        <h2 class="section-title">{{ tr('Datos de la empresa') }}</h2>
        <app-company-details class="mt-5" [company]="company()" [canEdit]="canEdit()" />
      </section>
      @if (company().features.reservations) { <app-company-message [company]="company()" [canEdit]="canEdit()" /> }
    </div>
    <app-company-modules [features]="company().features" [plan]="plan()" />
  `,
  styles: `
    :host { display: block; }
    .two { display: grid; gap: 44px; margin-block: 40px 48px; }
    @media (min-width: 1024px) { .two:not(.is-one) { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: clamp(48px, 5vw, 110px); } .two { margin-block: 48px 56px; } }
  `,
})
export class CompanyPanelComponent {
  protected readonly tr = tr;
  readonly company = input.required<CompanySettings>();
  readonly canEdit = input<boolean>(false);
  readonly plan = input<readonly string[] | null>(null);
}
