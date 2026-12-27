import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { Router } from '@angular/router';
import { SessionStore } from '../../../../core/store/session.store';
import { DemoDataNoteComponent } from '../../../../shared/molecules/demo-data-note/demo-data-note.component';
import { EmptyStateComponent } from '../../../../shared/molecules/empty-state/empty-state.component';
import { HeaderFact, PageHeaderComponent } from '../../../../shared/molecules/page-header/page-header.component';
import { TabOption, TabsComponent } from '../../../../shared/molecules/tabs/tabs.component';
import { ApiKeysPanelComponent } from '../../../billing/components/api-keys-panel/api-keys-panel.component';
import { BillingPanelComponent } from '../../../billing/components/billing-panel/billing-panel.component';
import { BillingApi } from '../../../billing/services/billing-api.service';
import { CompanyBrandComponent } from '../../components/company-brand/company-brand.component';
import { MODULES } from '../../components/company-modules/company-modules.component';
import { CompanyPanelComponent } from '../../components/company-panel/company-panel.component';
import { RolesPanelComponent } from '../../components/roles-panel/roles-panel.component';
import { SettingsStore } from '../../store/settings.store';
import { tr } from '../../../../core/i18n/i18n';

/**
 * Screen · Configuración. Empresa (W-O1), Marca, Roles y permisos (W-O3),
 * Integraciones y Facturación (W-O4); los usuarios (W-O2) viven en
 * Colaboradores. Cada pestaña es un componente: esta página solo arma la
 * cabecera, decide qué pestañas ve cada quien y carga los datos.
 */
@Component({
  selector: 'app-settings-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    PageHeaderComponent,
    DemoDataNoteComponent,
    TabsComponent,
    EmptyStateComponent,
    CompanyPanelComponent,
    CompanyBrandComponent,
    RolesPanelComponent,
    ApiKeysPanelComponent,
    BillingPanelComponent,
  ],
  providers: [SettingsStore],
  template: `
    <app-page-header [title]="tr('Configuración')" [facts]="facts()">
      <app-tabs headerTabs [options]="tabs" [value]="tab()" (valueChange)="go($event)" [ariaLabel]="tr('Secciones de configuración')" />
    </app-page-header>
    <app-demo-data-note module="settings" [label]="tr('Configuración')" />

    @if (store.error(); as err) {
      <app-empty-state kind="error" [title]="tr('No pudimos cargar la configuración')" [message]="err" />
    } @else if (store.company(); as c) {
      @switch (tab()) {
        @case ('empresa') { <app-company-panel [company]="c" [canEdit]="canEdit" [plan]="planFeatures()" /> }
        @case ('marca') { <app-company-brand [company]="c" /> }
        @case ('roles') { <app-roles-panel [rol]="rol()" /> }
        @case ('integraciones') { <app-api-keys-panel /> }
        @default { <app-billing-panel /> }
      }
    } @else {
      <div class="skeleton h-[420px] !rounded-hero"></div>
      <div class="mt-10 grid gap-10 lg:grid-cols-2">
        <div class="skeleton h-[280px] !rounded-hero"></div>
        <div class="skeleton h-[280px] !rounded-hero"></div>
      </div>
    }
  `,
})
export class SettingsComponent {
  protected readonly tr = tr;
  protected readonly store = inject(SettingsStore);
  private readonly router = inject(Router);
  private readonly session = inject(SessionStore);

  readonly tab = input<string, string | undefined>('empresa', { transform: (v) => v || 'empresa' });
  readonly rol = input<string | undefined>();

  /** Datos, marca e integraciones: quien puede cambiar la configuración. */
  protected readonly canEdit = this.session.can('tenant.settings');
  private readonly canBill = this.session.can('tenant.billing');
  protected readonly tabs: readonly TabOption[] = [
    { value: 'empresa', label: tr('Empresa'), ink: 'building' },
    ...(this.canEdit ? [{ value: 'marca', label: tr('Marca'), ink: 'palette' as const }] : []),
    { value: 'roles', label: tr('Roles y permisos'), ink: 'badge' },
    ...(this.canEdit ? [{ value: 'integraciones', label: tr('Integraciones'), ink: 'plug' as const }] : []),
    ...(this.canBill ? [{ value: 'facturacion', label: tr('Facturación'), ink: 'card' as const }] : []),
  ];

  /** Lo que incluye el plan; null = sin permiso para verlo o sin dato. */
  protected readonly planFeatures = signal<readonly string[] | null>(null);

  protected readonly facts = computed<HeaderFact[]>(() => {
    const c = this.store.company();
    if (!c) return [{ label: tr('Datos, marca y permisos de tu empresa') }];
    const on = MODULES.filter((m) => c.features[m.key]).length;
    return [
      { value: tr('{0} de {1}', on, MODULES.length), label: tr('módulos activos') },
      { value: this.store.roles().length, label: tr('roles') },
    ];
  });

  constructor() {
    void this.store.load();
    if (this.canBill) {
      inject(BillingApi).overview().then((o) => this.planFeatures.set(o.subscription.limits.features), () => this.planFeatures.set(null));
    }
  }

  protected go(tab: string): void {
    void this.router.navigate([], { queryParams: { tab: tab === 'empresa' ? null : tab, rol: null }, queryParamsHandling: 'merge', replaceUrl: true });
  }
}
