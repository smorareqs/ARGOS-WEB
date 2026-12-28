import { ChangeDetectionStrategy, Component, computed, inject, input, linkedSignal, output } from '@angular/core';
import { ToastService } from '../../../core/services/toast.service';
import { AvatarComponent } from '../../../shared/atoms/avatar/avatar.component';
import { ButtonComponent } from '../../../shared/atoms/button/button.component';
import { IconComponent } from '../../../shared/atoms/icon/icon.component';
import { TenantMarkComponent } from '../../../shared/atoms/tenant-mark/tenant-mark.component';
import { SegmentOption, SegmentedComponent } from '../../../shared/molecules/segmented/segmented.component';
import { RelativeDatePipe } from '../../../shared/pipes/relative-date.pipe';
import { FEEDBACK_STATUS, FeedbackDetail, FeedbackStatus, clock, device, report, timeline } from '../models/feedback';
import { tr } from '../../../core/i18n/i18n';

const LANG_NAMES: Record<string, string> = { es: 'Español', en: 'English', fr: 'Français' };
/** Renglones que se ven de entrada: lo más cercano al momento. */
const SHOWN = 12;

/**
 * Una sugerencia con todo lo que se juntó solo: la captura, dónde estaba la persona
 * y qué pasó justo antes, con la causa de cada falla del servidor.
 */
@Component({
  selector: 'app-feedback-detail',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [AvatarComponent, ButtonComponent, IconComponent, TenantMarkComponent, SegmentedComponent, RelativeDatePipe],
  template: `
    @let d = item();
    <div class="flex flex-wrap items-center gap-3 border-b border-divider px-5 py-3.5 sm:px-7">
      <app-segmented class="w-full sm:w-[430px]" [options]="states" [value]="d.status" (valueChange)="pick($event)" [ariaLabel]="tr('En qué va')" [compact]="true" />
      <app-button class="sm:ml-auto" variant="tertiary" size="sm" (pressed)="copy()"><app-icon name="copy" [size]="15" /> {{ tr('Copiar para arreglarlo') }}</app-button>
    </div>

    <div class="px-5 pb-8 pt-6 sm:px-7">
      <h2 class="font-display text-[24px] font-semibold leading-tight tracking-display text-primary [overflow-wrap:anywhere]">{{ d.title }}</h2>
      <div class="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2.5 text-[13px] text-text-body">
        <span class="flex items-center gap-2.5">
          @if (d.author; as a) {
            <app-avatar [initials]="''" [name]="a.name" [size]="32" />
            <span><span class="font-bold text-primary">{{ a.name }}</span> · {{ d.role }}</span>
          } @else {
            {{ tr('Cuenta eliminada') }} · {{ d.role }}
          }
        </span>
        <span class="flex items-center gap-2"><app-tenant-mark [name]="d.company.name" [logo]="d.company.logo_url" [size]="24" /> {{ d.company.name }}</span>
        <span class="tabular">{{ d.created_at | relativeDate }}</span>
      </div>
      <p class="mt-5 max-w-[68ch] whitespace-pre-wrap text-[15px] leading-relaxed text-text-body [overflow-wrap:anywhere]">{{ d.description }}</p>

      @if (d.screenshot_url; as url) {
        <a class="shot" [href]="url" target="_blank" rel="noopener" [attr.aria-label]="tr('Abrir la captura en grande')">
          <img [src]="url" [alt]="tr('Lo que tenía en pantalla: {0}', d.screen || d.route)" />
        </a>
      } @else {
        <p class="mt-6 rounded-tile bg-background px-4 py-3 text-[13px] text-text-body">{{ d.screenshot_expires_at ? tr('La captura ya se borró: se guardan 90 días.') : tr('Se mandó sin captura.') }}</p>
      }

      <dl class="facts">
        @for (f of facts(); track f.label) {
          <div class="min-w-0"><dt>{{ f.label }}</dt><dd [class.font-mono]="f.mono">{{ f.value }}</dd></div>
        }
      </dl>

      <div class="mt-9 flex flex-wrap items-baseline justify-between gap-3">
        <h3 class="text-[17px] font-semibold tracking-display text-primary">{{ tr('Qué pasó justo antes') }}</h3>
        @if (steps().length > shown().length) {
          <button type="button" class="link-action" (click)="all.set(true)">{{ tr('Ver los {0} pasos', steps().length) }}</button>
        }
      </div>
      <ol class="mt-3">
        @for (s of shown(); track $index) {
          <li class="step" [class.is-bad]="s.bad">
            <span class="tabular text-text-secondary">{{ time(s.at) }}</span>
            <div class="min-w-0">
              <span class="font-bold" [class]="s.bad ? 'text-danger' : 'text-primary'">{{ s.label }}</span>&ngsp;<span class="[overflow-wrap:anywhere]">{{ s.text }}</span>
              @if (s.cause) { <pre class="cause">{{ tr('Causa en el servidor: {0}', s.cause) }}</pre> }
              @if (s.detail) { <pre>{{ s.detail }}</pre> }
              @if (s.bad && s.requestId) { <span class="mt-1 block font-mono text-[11px] text-text-secondary">{{ s.requestId }}</span> }
            </div>
          </li>
        } @empty {
          <li class="text-[13px] text-text-body">{{ tr('No quedó nada registrado en los minutos anteriores.') }}</li>
        }
      </ol>
      @if (d.handled_by) {
        <p class="mt-6 text-[12.5px] text-text-secondary">{{ tr('Último cambio de {0}, {1}.', d.handled_by, (d.handled_at | relativeDate)) }}</p>
      }
    </div>
  `,
  styles: `
    :host { display: block; }
    .shot { display: block; margin-top: 24px; overflow: hidden; border-radius: var(--radius-card); background: var(--color-background); box-shadow: var(--shadow-e2); transition: box-shadow var(--dur-base); }
    .shot:hover { box-shadow: var(--shadow-e3); }
    .shot img { display: block; width: 100%; max-height: 620px; object-fit: contain; }
    .facts { display: grid; grid-template-columns: repeat(auto-fill, minmax(200px, 1fr)); gap: 16px 28px; margin-top: 28px; padding-top: 20px; border-top: 1px solid var(--color-divider); }
    dt { font-size: 12px; color: var(--color-text-secondary); }
    dd { margin: 1px 0 0; font-size: 13.5px; font-weight: 600; color: var(--color-primary); overflow-wrap: anywhere; }
    dd.font-mono { font-size: 12.5px; }
    .step { display: grid; grid-template-columns: 66px minmax(0, 1fr); gap: 12px; padding: 9px 0; border-top: 1px solid var(--color-divider); font-size: 13px; line-height: 1.5; color: var(--color-text-body); }
    .step:first-child { border-top: 0; }
    pre { margin: 6px 0 0; max-height: 190px; overflow: auto; white-space: pre-wrap; overflow-wrap: anywhere; border-radius: var(--radius-sm); background: var(--color-background); padding: 9px 11px; font-family: var(--font-mono); font-size: 11.5px; line-height: 1.55; color: var(--color-text-body); }
    pre.cause { background: var(--color-danger-soft); color: var(--color-danger); }
  `,
})
export class FeedbackDetailComponent {
  protected readonly tr = tr;
  private readonly toast = inject(ToastService);
  readonly item = input.required<FeedbackDetail>();
  readonly status = output<FeedbackStatus>();

  protected readonly time = clock;
  protected readonly states: readonly SegmentOption[] = FEEDBACK_STATUS.map((s) => ({ value: s.value, label: s.one }));
  protected readonly steps = computed(() => timeline(this.item()));
  protected readonly all = linkedSignal({ source: () => this.item().id, computation: () => false });
  protected readonly shown = computed(() => (this.all() ? this.steps() : this.steps().slice(-SHOWN)));

  protected readonly facts = computed(() => {
    const d = this.item();
    return [
      { label: tr('Pantalla'), value: d.screen, mono: false },
      { label: tr('Ruta##pantalla'), value: d.route, mono: true },
      { label: tr('Dispositivo'), value: device(d.user_agent), mono: false },
      { label: tr('Tamaño de la ventana'), value: d.viewport.replace('x', ' × '), mono: false },
      { label: tr('Idioma'), value: LANG_NAMES[d.language] ?? d.language, mono: false },
      { label: tr('Versión publicada'), value: d.app_version, mono: true },
    ].filter((f) => f.value);
  });

  protected pick(value: string): void {
    if (value !== this.item().status) this.status.emit(value as FeedbackStatus);
  }

  protected async copy(): Promise<void> {
    try {
      await navigator.clipboard.writeText(report(this.item()));
      this.toast.success(tr('Copiado: pégalo donde se vaya a arreglar.'));
    } catch {
      this.toast.error(tr('No se pudo copiar.'));
    }
  }
}
