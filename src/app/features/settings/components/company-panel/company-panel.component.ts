import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { SettingSectionComponent } from '../../../../shared/molecules/setting-section/setting-section.component';
import { CompanySettings } from '../../services/settings-api.service';
import { CompanyDetailsComponent } from '../company-details/company-details.component';
import { CompanyGraceComponent } from '../company-grace/company-grace.component';
import { CompanyMessageComponent } from '../company-message/company-message.component';
import { CompanyModulesComponent } from '../company-modules/company-modules.component';
import { CompanyStayComponent } from '../company-stay/company-stay.component';

/** Pestaña Empresa (W-O1): el horario manda; datos, mensaje y módulos después. */
@Component({
  selector: 'app-company-panel',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [SettingSectionComponent, CompanyStayComponent, CompanyGraceComponent, CompanyDetailsComponent, CompanyMessageComponent, CompanyModulesComponent],
  template: `
    <app-company-stay [company]="company()" [canEdit]="canEdit()" />
    <div class="mt-3">
      <app-setting-section title="Datos de la empresa" hint="Cómo se llama y en qué hora y moneda trabaja.">
        <app-company-details [company]="company()" [canEdit]="canEdit()" />
      </app-setting-section>
      <app-setting-section title="Llegadas tarde" hint="Cuántos minutos después de su hora puede marcar alguien sin que cuente como tarde.">
        <app-company-grace [company]="company()" [canEdit]="canEdit()" />
      </app-setting-section>
      @if (company().features.reservations) {
        <app-setting-section title="Mensaje al huésped" hint="Va en los correos de su reserva y en su página Mi reserva.">
          <app-company-message [company]="company()" [canEdit]="canEdit()" />
        </app-setting-section>
      }
      <app-setting-section title="Módulos" hint="Los activa ARGOS según tu plan. Para sumar uno, escríbenos.">
        <app-company-modules [features]="company().features" [plan]="plan()" />
      </app-setting-section>
    </div>
  `,
  styles: `:host { display: block; max-width: 1440px; }`,
})
export class CompanyPanelComponent {
  readonly company = input.required<CompanySettings>();
  readonly canEdit = input<boolean>(false);
  readonly plan = input<readonly string[] | null>(null);
}
