import { Injectable, computed, inject, signal } from '@angular/core';
import { SessionStore } from '../../../core/store/session.store';
import { ToastService } from '../../../core/services/toast.service';
import { toApiError } from '../../../core/http/api-error';
import { DashboardApi } from '../services/dashboard-api.service';
import { DashboardAlert, DashboardData } from '../models/dashboard.model';
import { tr } from '../../../core/i18n/i18n';

/**
 * Tienda del Inicio. Vive con la pantalla (providers del componente): al
 * salir o al cambiar de empresa se destruye y la siguiente carga es fresca.
 */
@Injectable()
export class DashboardStore {
  private readonly api = inject(DashboardApi);
  private readonly session = inject(SessionStore);
  private readonly toast = inject(ToastService);

  private readonly _data = signal<DashboardData | null>(null);
  private readonly _loading = signal(true);
  private readonly _error = signal<string | null>(null);

  readonly data = this._data.asReadonly();
  readonly loading = this._loading.asReadonly();
  readonly error = this._error.asReadonly();

  readonly firstName = computed(() => this.session.user()?.nombre.split(' ')[0] ?? '');
  readonly tenantName = computed(() => this.session.tenant()?.name ?? '');
  readonly canManageAlerts = computed(() => this.session.can('alerts.manage'));

  readonly greeting = computed(() => {
    const h = Number(
      new Intl.DateTimeFormat('es-GT', { hour: 'numeric', hour12: false, timeZone: 'America/Guatemala' }).format(new Date()),
    );
    const salute = h < 12 ? tr('Buenos días') : h < 19 ? tr('Buenas tardes') : tr('Buenas noches');
    return `${salute}, ${this.firstName()}`;
  });

  async load(): Promise<void> {
    this._loading.set(true);
    this._error.set(null);
    try {
      this._data.set(await this.api.get());
    } catch (err) {
      this._error.set(toApiError(err).detail);
    } finally {
      this._loading.set(false);
    }
  }

  /** Reconocer una alerta: se quita del hero (sigue abierta en Alertas hasta resolverse). */
  async acknowledge(alert: DashboardAlert): Promise<void> {
    const before = this._data();
    if (!before) return;
    this.patchAlerts((list) => list.filter((a) => a.id !== alert.id), 0);
    try {
      await this.api.acknowledge(alert.id);
      this.toast.success(tr('Alerta reconocida: el equipo ve que ya la estás atendiendo.'));
    } catch (err) {
      this._data.set(before);
      this.toast.error(toApiError(err).detail);
    }
  }

  private patchAlerts(fn: (a: readonly DashboardAlert[]) => readonly DashboardAlert[], delta: number): void {
    this._data.update((d) => (d ? { ...d, alerts: fn(d.alerts), totalAlerts: d.totalAlerts + delta } : d));
  }
}
