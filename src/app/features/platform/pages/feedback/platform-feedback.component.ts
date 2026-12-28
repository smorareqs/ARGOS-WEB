import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { Router } from '@angular/router';
import { toApiError } from '../../../../core/http/api-error';
import { ToastService } from '../../../../core/services/toast.service';
import { FeedbackInbox } from '../../../../core/store/feedback-inbox.store';
import { ButtonComponent } from '../../../../shared/atoms/button/button.component';
import { IconComponent } from '../../../../shared/atoms/icon/icon.component';
import { SelectComponent, SelectOption } from '../../../../shared/atoms/select/select.component';
import { SpinnerComponent } from '../../../../shared/atoms/spinner/spinner.component';
import { TenantMarkComponent } from '../../../../shared/atoms/tenant-mark/tenant-mark.component';
import { EmptyStateComponent } from '../../../../shared/molecules/empty-state/empty-state.component';
import { PageHeaderComponent } from '../../../../shared/molecules/page-header/page-header.component';
import { TabOption, TabsComponent } from '../../../../shared/molecules/tabs/tabs.component';
import { RelativeDatePipe } from '../../../../shared/pipes/relative-date.pipe';
import { plural } from '../../../../shared/utils/plural';
import { FeedbackDetailComponent } from '../../components/feedback-detail.component';
import { FEEDBACK_STATUS, Feedback, FeedbackCounts, FeedbackDetail, FeedbackStatus } from '../../models/feedback';
import { PlatformApi, PlatformTenant } from '../../services/platform-api.service';
import { tr } from '../../../../core/i18n/i18n';

const NONE: FeedbackCounts = { new: 0, reviewing: 0, done: 0, dismissed: 0 };

/**
 * Screen · Sugerencias de las empresas (`/plataforma/sugerencias`). A la izquierda la
 * lista por estado; a la derecha la que está abierta (`?ver=`), con su captura y sus
 * registros. En el teléfono se ve una cosa o la otra.
 */
@Component({
  selector: 'app-platform-feedback-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    ButtonComponent, IconComponent, SelectComponent, SpinnerComponent, TenantMarkComponent, EmptyStateComponent, PageHeaderComponent,
    TabsComponent, RelativeDatePipe, FeedbackDetailComponent,
  ],
  template: `
    <app-page-header [title]="tr('Sugerencias')" [subtitle]="tr('Lo que escriben las empresas desde su panel, con lo que pasó justo antes.')">
      @if (tenantOptions().length > 2) {
        <div class="w-full sm:w-[230px]"><app-select [compact]="true" [options]="tenantOptions()" [value]="tenant()" (valueChange)="tenant.set($event)" [ariaLabel]="tr('Empresa')" /></div>
      }
      <app-tabs headerTabs [options]="tabs()" [value]="tab()" (valueChange)="setTab($event)" [ariaLabel]="tr('Estado de las sugerencias')" />
    </app-page-header>

    <div class="mt-6 grid items-start gap-6 lg:grid-cols-[minmax(300px,380px)_minmax(0,1fr)]">
      <section [class.hidden]="ver()" class="lg:!block" [attr.aria-label]="tr('Lista de sugerencias')">
        @if (loading() && !items().length) {
          <div class="flex items-center gap-3 py-16 text-[13px] text-text-secondary"><app-spinner [size]="18" /> {{ tr('Cargando sugerencias…') }}</div>
        } @else if (!items().length) {
          <app-empty-state ink="mailbox" [title]="empty().title" [message]="empty().message" />
        } @else {
          <ul class="overflow-hidden rounded-card bg-surface shadow-e1">
            @for (f of items(); track f.id) {
              <li class="border-b border-divider last:border-0">
                <button type="button" class="row" [class.is-on]="f.id === ver()" [attr.aria-current]="f.id === ver() || null" (click)="show(f.id)">
                  <span class="flex items-baseline justify-between gap-3">
                    <span class="truncate text-[14px] font-bold text-primary">{{ f.title }}</span>
                    <span class="tabular shrink-0 text-[12px] text-text-secondary">{{ f.created_at | relativeDate }}</span>
                  </span>
                  <span class="line-clamp-2 mt-0.5 text-[13px] leading-snug text-text-body">{{ f.description }}</span>
                  <span class="mt-2 flex items-center gap-2 text-[12px] text-text-secondary">
                    <app-tenant-mark [name]="f.company.name" [logo]="f.company.logo_url" [size]="18" />
                    <span class="truncate">{{ f.author?.name ?? tr('Cuenta eliminada') }}</span>
                    @if (f.errors) {
                      <span class="ml-auto flex shrink-0 items-center gap-1 font-bold text-danger"><app-icon name="alert" [size]="14" /> {{ plural(f.errors, 'falla', 'fallas') }}</span>
                    } @else if (f.has_screenshot) {
                      <app-icon class="ml-auto shrink-0" name="camera" [size]="15" />
                    }
                  </span>
                </button>
              </li>
            }
          </ul>
          @if (cursor()) {
            <div class="mt-4 flex justify-center"><app-button variant="tertiary" [loading]="loading()" (pressed)="more()">{{ tr('Ver más') }}</app-button></div>
          }
        }
      </section>

      @if (ver()) {
        <section class="overflow-hidden rounded-card bg-surface shadow-e1" [attr.aria-label]="tr('Sugerencia abierta')">
          <button type="button" class="flex items-center gap-2 px-5 pt-4 text-[13px] font-bold text-primary lg:hidden" (click)="show(null)"><app-icon name="arrow-left" [size]="16" /> {{ tr('Todas las sugerencias') }}</button>
          @if (detail(); as d) {
            <app-feedback-detail [item]="d" (status)="setStatus(d, $event)" />
          } @else {
            <div class="flex items-center gap-3 px-7 py-16 text-[13px] text-text-secondary"><app-spinner [size]="18" /> {{ tr('Abriendo…') }}</div>
          }
        </section>
      }
    </div>
  `,
  styles: `
    :host { display: block; }
    .row { display: block; width: 100%; padding: 14px 18px; text-align: left; transition: background-color var(--dur-fast); }
    .row:hover { background: var(--color-surface-soft); }
    .row:focus-visible { outline-offset: -2px; }
    .row.is-on { background: var(--color-teal-washed); box-shadow: inset 3px 0 0 var(--color-primary); }
  `,
})
export class PlatformFeedbackComponent {
  protected readonly tr = tr;
  protected readonly plural = plural;
  private readonly api = inject(PlatformApi);
  private readonly inbox = inject(FeedbackInbox);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);

  /** Sugerencia abierta y estado elegido, en la URL para poder compartirlos. */
  readonly ver = input<string>();
  readonly estado = input<string>();

  protected readonly tenant = signal('');
  protected readonly items = signal<readonly Feedback[]>([]);
  protected readonly counts = signal<FeedbackCounts>(NONE);
  protected readonly cursor = signal<string | null>(null);
  protected readonly loading = signal(true);
  protected readonly detail = signal<FeedbackDetail | null>(null);
  private readonly tenants = signal<readonly PlatformTenant[]>([]);
  private turn = 0;

  protected readonly tab = computed(() => (FEEDBACK_STATUS.some((s) => s.value === this.estado()) || this.estado() === 'todas' ? this.estado()! : 'new'));
  protected readonly tabs = computed<readonly TabOption[]>(() => [
    ...FEEDBACK_STATUS.map((s) => ({ value: s.value, label: s.many, ink: s.ink, count: this.counts()[s.value], attention: s.value === 'new' })),
    { value: 'todas', label: tr('Todas##sugerencias'), ink: 'notebook' as const, count: Object.values(this.counts()).reduce((a, b) => a + b, 0) },
  ]);
  protected readonly tenantOptions = computed<SelectOption[]>(() => [
    { value: '', label: tr('Todas las empresas') },
    ...this.tenants().filter((t) => t.feedback_enabled).map((t) => ({ value: t.id, label: t.name })),
  ]);
  protected readonly empty = computed(() => {
    if (this.tab() === 'new' || this.tab() === 'todas') {
      return this.tenants().some((t) => t.feedback_enabled)
        ? { title: this.tab() === 'new' ? tr('No hay sugerencias nuevas') : tr('Todavía no hay sugerencias'), message: tr('Cuando alguien mande una desde su panel, aparece aquí.') }
        : { title: tr('Ninguna empresa tiene el botón'), message: tr('Préndelo en Empresas, con Editar: «Botón de sugerencias».') };
    }
    return { title: tr('Aquí no hay ninguna'), message: tr('Las sugerencias llegan a este estado cuando las cambias al abrirlas.') };
  });

  constructor() {
    this.api.tenants().then((list) => this.tenants.set(list), () => undefined);
    effect(() => {
      this.tab();
      this.tenant();
      untracked(() => void this.load());
    });
    effect(() => {
      const id = this.ver();
      untracked(() => void this.openDetail(id));
    });
  }

  protected setTab(value: string): void {
    void this.router.navigate([], { queryParams: { estado: value === 'new' ? null : value, ver: null }, queryParamsHandling: 'merge', replaceUrl: true });
  }

  protected show(id: string | null, replaceUrl = false): void {
    void this.router.navigate([], { queryParams: { ver: id }, queryParamsHandling: 'merge', replaceUrl });
  }

  protected more(): Promise<void> {
    return this.load(this.cursor());
  }

  protected async setStatus(d: FeedbackDetail, status: FeedbackStatus): Promise<void> {
    this.detail.set({ ...d, status });
    try {
      const saved = await this.api.setFeedbackStatus(d.id, status);
      this.detail.update((now) => (now?.id === d.id ? { ...now, ...saved } : now));
      this.toast.success(tr('Quedó como «{0}».', FEEDBACK_STATUS.find((s) => s.value === status)!.one), {
        label: tr('Deshacer'),
        run: () => void this.setStatus({ ...d, ...saved }, d.status),
      });
      void this.inbox.refresh();
      await this.load();
    } catch (e) {
      this.detail.update((now) => (now?.id === d.id ? d : now));
      this.toast.error(toApiError(e).detail);
    }
  }

  private async load(cursor: string | null = null): Promise<void> {
    const turn = ++this.turn;
    this.loading.set(true);
    try {
      const page = await this.api.feedback({ status: this.tab() === 'todas' ? '' : this.tab(), tenant_id: this.tenant(), cursor: cursor ?? '' });
      if (turn !== this.turn) return;
      this.items.update((list) => (cursor ? [...list, ...page.items] : page.items));
      this.cursor.set(page.next_cursor);
      this.counts.set(page.counts);
      // Con lugar para las dos columnas, la primera ya sale abierta.
      if (!this.ver() && page.items.length && matchMedia('(min-width: 1024px)').matches) this.show(page.items[0].id, true);
    } catch (e) {
      if (turn === this.turn) this.toast.error(toApiError(e).detail);
    } finally {
      if (turn === this.turn) this.loading.set(false);
    }
  }

  private async openDetail(id: string | undefined): Promise<void> {
    if (this.detail()?.id === id) return;
    this.detail.set(null);
    if (!id) return;
    try {
      const d = await this.api.feedbackDetail(id);
      if (this.ver() === id) this.detail.set(d);
    } catch (e) {
      this.toast.error(toApiError(e).detail);
      if (this.ver() === id) this.show(null);
    }
  }
}
