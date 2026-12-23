import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { Router } from '@angular/router';
import { SessionStore } from '../../../../core/store/session.store';
import { DemoDataNoteComponent } from '../../../../shared/molecules/demo-data-note/demo-data-note.component';
import { EmptyStateComponent } from '../../../../shared/molecules/empty-state/empty-state.component';
import { HeaderFact, PageHeaderComponent } from '../../../../shared/molecules/page-header/page-header.component';
import { TabsComponent } from '../../../../shared/molecules/tabs/tabs.component';
import { ApiKeysPanelComponent } from '../../../billing/components/api-keys-panel/api-keys-panel.component';
import { BillingPanelComponent } from '../../../billing/components/billing-panel/billing-panel.component';
import { BillingApi } from '../../../billing/services/billing-api.service';
import { CompanyBrandComponent } from '../../components/company-brand/company-brand.component';
import { MODULES } from '../../components/company-modules/company-modules.component';
import { CompanyPanelComponent } from '../../components/company-panel/company-panel.component';
import { CompanySoundComponent } from '../../components/company-sound/company-sound.component';
import { ConfigurableByComponent } from '../../components/configurable-by/configurable-by.component';
import { RolesPanelComponent } from '../../components/roles-panel/roles-panel.component';
import { SettingsStore } from '../../store/settings.store';

/**
 * Screen · Configuración. Empresa (W-O1), Marca, Avisos, Roles y permisos (W-O3),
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
    CompanySoundComponent,
    ConfigurableByComponent,
    RolesPanelComponent,
    ApiKeysPanelComponent,
    BillingPanelComponent,
  ],
  providers: [SettingsStore],
  template: `
    <app-page-header title="Configuración" [facts]="facts()">
      <app-tabs headerTabs [options]="tabs" [value]="current()" (valueChange)="go($event)" ariaLabel="Secciones de configuración" />
    </app-page-header>
    <app-demo-data-note module="settings" label="Configuración" />

    @if (store.error(); as err) {
      <app-empty-state kind="error" title="No pudimos cargar la configuración" [message]="err" />
    } @else if (!store.loading()) {
      @switch (current()) {
        @case ('empresa') {
          @if (store.company(); as c) {
            <app-configurable-by class="mb-4" permission="tenant.settings" />
            <app-company-panel [company]="c" [canEdit]="canEdit" [plan]="planFeatures()" />
          }
        }
        @case ('marca') {
          @if (store.company(); as c) {
            <app-configurable-by class="mb-4" permission="settings.appearance" />
            <app-company-brand [company]="c" />
          }
        }
        @case ('avisos') {
          @if (store.company(); as c) {
            <app-configurable-by class="mb-4" permission="settings.notifications" />
            <app-company-sound [company]="c" />
          }
        }
        @case ('roles') { <app-roles-panel [rol]="rol()" /> }
        @case ('integraciones') { <app-api-keys-panel /> }
        @default { <app-billing-panel /> }
      }
    } @else {
      <div class="max-w-[1440px]">
        <div class="skeleton h-[230px] !rounded-hero"></div>
        <div class="skeleton mt-8 h-[180px] !rounded-hero"></div>
      </div>
    }
  `,
})
export class SettingsComponent {
  protected readonly store = inject(SettingsStore);
  private readonly router = inject(Router);
  private readonly session = inject(SessionStore);

  readonly tab = input<string | undefined>();
  readonly rol = input<string | undefined>();

  /** Datos e integraciones: quien puede cambiar la configuración. */
  protected readonly canEdit = this.session.can('tenant.settings');
  private readonly canBill = this.session.can('tenant.billing');
  protected readonly tabs = [
    ...(this.canEdit ? [{ value: 'empresa', label: 'Empresa' }] : []),
    ...(this.session.can('settings.appearance') ? [{ value: 'marca', label: 'Marca' }] : []),
    ...(this.session.can('settings.notifications') ? [{ value: 'avisos', label: 'Avisos' }] : []),
    ...(this.session.can('roles.manage') || this.session.can('users.read') ? [{ value: 'roles', label: 'Roles y permisos' }] : []),
    ...(this.canEdit ? [{ value: 'integraciones', label: 'Integraciones' }] : []),
    ...(this.canBill ? [{ value: 'facturacion', label: 'Facturación' }] : []),
  ];

  /** La pestaña pedida, o la primera que la persona puede ver. */
  protected readonly current = computed(() => this.tabs.find((t) => t.value === this.tab())?.value ?? this.tabs[0]?.value ?? '');

  /** Lo que incluye el plan; null = sin permiso para verlo o sin dato. */
  protected readonly planFeatures = signal<readonly string[] | null>(null);

  protected readonly facts = computed<HeaderFact[]>(() => {
    const c = this.store.company();
    if (!c) return [{ label: 'Datos, marca y permisos de tu empresa' }];
    const on = MODULES.filter((m) => c.features[m.key]).length;
    return [
      { value: `${on} de ${MODULES.length}`, label: 'módulos activos' },
      { value: this.store.roles().length, label: 'roles' },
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
