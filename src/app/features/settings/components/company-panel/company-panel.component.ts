import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { SettingSectionComponent } from '../../../../shared/molecules/setting-section/setting-section.component';
import { CompanySettings } from '../../services/settings-api.service';
import { CompanyDetailsComponent } from '../company-details/company-details.component';
import { CompanyMessageComponent } from '../company-message/company-message.component';
import { CompanyModulesComponent } from '../company-modules/company-modules.component';
import { CompanyStayComponent } from '../company-stay/company-stay.component';
import { tr } from '../../../../core/i18n/i18n';

/** Pestaña Empresa (W-O1): el horario manda; datos, mensaje y módulos después. */
@Component({
  selector: 'app-company-panel',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [SettingSectionComponent, CompanyStayComponent, CompanyDetailsComponent, CompanyMessageComponent, CompanyModulesComponent],
  template: `
    <app-company-stay [company]="company()" [canEdit]="canEdit()" />
    <div class="mt-3">
      <app-setting-section [title]="tr('Datos de la empresa')" [hint]="tr('Cómo se llama y en qué hora y moneda trabaja.')">
        <app-company-details [company]="company()" [canEdit]="canEdit()" />
      </app-setting-section>
      @if (company().features.reservations) {
        <app-setting-section [title]="tr('Mensaje al huésped')" [hint]="tr('Va en los correos de su reserva y en su página Mi reserva.')">
          <app-company-message [company]="company()" [canEdit]="canEdit()" />
        </app-setting-section>
      }
      <app-setting-section [title]="tr('Módulos')" [hint]="tr('Los activa ARGOS según tu plan. Para sumar uno, escríbenos.')">
        <app-company-modules [features]="company().features" [plan]="plan()" />
      </app-setting-section>
    </div>
  `,
  styles: `:host { display: block; max-width: 1440px; }`,
})
export class CompanyPanelComponent {
  protected readonly tr = tr;
  readonly company = input.required<CompanySettings>();
  readonly canEdit = input<boolean>(false);
  readonly plan = input<readonly string[] | null>(null);
}
