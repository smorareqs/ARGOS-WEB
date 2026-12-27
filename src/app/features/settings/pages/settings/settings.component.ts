import { ChangeDetectionStrategy, Component, HostListener, computed, inject, input, signal } from '@angular/core';
import { Router } from '@angular/router';
import { ConfirmService } from '../../../../core/services/confirm.service';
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
 * cabecera, decide qué pestañas ve cada quien, carga los datos y avisa antes de
 * salir con cambios sin guardar.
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
      <app-tabs headerTabs [options]="tabs()" [value]="current()" (valueChange)="go($event)" [ariaLabel]="tr('Secciones de configuración')" />
    </app-page-header>
    <app-demo-data-note module="settings" [label]="tr('Configuración')" />

    @if (store.error(); as err) {
      <app-empty-state kind="error" [title]="tr('No pudimos cargar la configuración')" [message]="err" />
    } @else if (!store.loading()) {
      @switch (current()) {
        @case ('empresa') { @if (store.company(); as c) { <app-company-panel [company]="c" [canEdit]="canEdit" [plan]="planFeatures()" /> } }
        @case ('marca') { @if (store.company(); as c) { <app-company-brand [company]="c" /> } }
        @case ('roles') { <app-roles-panel [rol]="rol()" /> }
        @case ('integraciones') { <app-api-keys-panel /> }
        @case ('facturacion') { <app-billing-panel /> }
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
  private readonly confirm = inject(ConfirmService);
  private readonly company = this.session.tenant()?.id;

  readonly tab = input<string, string | undefined>('empresa', { transform: (v) => v || 'empresa' });
  readonly rol = input<string | undefined>();

  /** Datos, marca e integraciones: quien puede cambiar la configuración. */
  protected readonly canEdit = this.session.can('tenant.settings');
  private readonly canBill = this.session.can('tenant.billing');
  /** Cada quien ve solo lo que puede abrir. */
  protected readonly tabs = computed<readonly TabOption[]>(() => [
    ...(this.canEdit
      ? [
          { value: 'empresa', label: tr('Empresa'), ink: 'building' as const },
          { value: 'marca', label: tr('Marca'), ink: 'palette' as const },
        ]
      : []),
    ...(this.session.canAny(['roles.manage', 'users.read']) ? [{ value: 'roles', label: tr('Roles y permisos'), ink: 'badge' as const }] : []),
    ...(this.canEdit ? [{ value: 'integraciones', label: tr('Integraciones'), ink: 'plug' as const }] : []),
    ...(this.canBill ? [{ value: 'facturacion', label: tr('Facturación'), ink: 'card' as const }] : []),
  ]);
  /** La pestaña pedida, o la primera que esta persona puede ver. */
  protected readonly current = computed(() => (this.tabs().some((t) => t.value === this.tab()) ? this.tab() : this.tabs()[0]?.value));

  /** Lo que incluye el plan; null = sin permiso para verlo o sin dato. */
  protected readonly planFeatures = signal<readonly string[] | null>(null);

  protected readonly facts = computed<HeaderFact[]>(() => {
    const c = this.store.company();
    const roles = this.store.roles().length;
    if (!c && !roles) return [{ label: tr('Datos, marca y permisos de tu empresa') }];
    return [
      ...(c ? [{ value: tr('{0} de {1}', MODULES.filter((m) => c.features[m.key]).length, MODULES.length), label: tr('módulos activos') }] : []),
      ...(roles ? [{ value: roles, label: tr('roles') }] : []),
    ];
  });

  constructor() {
    void this.store.load();
    if (this.canBill) {
      inject(BillingApi).overview().then((o) => this.planFeatures.set(o.subscription.limits.features), () => this.planFeatures.set(null));
    }
  }

  /** Al salir de Configuración con un rol a medio cambiar (lo llama la ruta). */
  canLeave(): boolean | Promise<boolean> {
    // Al cerrar sesión o cambiar de empresa ya no hay dónde guardarlo.
    if (!this.store.roleEdit() || !this.session.user() || this.session.tenant()?.id !== this.company) return true;
    return this.confirm.ask({
      title: tr('¿Salir sin guardar?'),
      message: tr('Hay cambios sin guardar en un rol. Si sales, se pierden.'),
      confirmLabel: tr('Salir sin guardar'),
      cancelLabel: tr('Seguir aquí'),
    });
  }

  /** Cerrar o recargar la pestaña del navegador: avisa él. */
  @HostListener('window:beforeunload', ['$event'])
  protected onUnload(e: BeforeUnloadEvent): void {
    if (this.store.roleEdit()) e.preventDefault();
  }

  protected go(tab: string): void {
    void this.router.navigate([], { queryParams: { tab: tab === 'empresa' ? null : tab, rol: null }, queryParamsHandling: 'merge', replaceUrl: true });
  }
}
