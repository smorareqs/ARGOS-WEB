import { ChangeDetectionStrategy, Component, ElementRef, computed, inject, input, signal } from '@angular/core';
import { ButtonComponent } from '../../../../shared/atoms/button/button.component';
import { InkIconComponent } from '../../../../shared/atoms/ink-icon/ink-icon.component';
import { SelectComponent } from '../../../../shared/atoms/select/select.component';
import { FormFieldComponent } from '../../../../shared/molecules/form-field/form-field.component';
import { changedFields, durationLabel, stayLine } from '../../models/company';
import { CompanySettings } from '../../services/settings-api.service';
import { SettingsStore } from '../../store/settings.store';
import { tr } from '../../../../core/i18n/i18n';

const ALARMS = [0, 15, 30, 45, 60, 90, 120];

/**
 * Horario de la estancia: el bloque que manda en Empresa. Es el dato que mueve
 * la operación (cada reserva nueva lo toma y de ahí sale el tiempo para
 * limpiar), así que se ve como lo que es: el día en que sale un huésped y entra
 * otro. Al editar, la línea se mueve con lo que se escribe.
 */
@Component({
  selector: 'app-company-stay',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ButtonComponent, InkIconComponent, SelectComponent, FormFieldComponent],
  template: `
    <section class="box surface-lead" [attr.aria-label]="tr('Horario de la estancia')">
      <div class="flex items-start justify-between gap-4">
        <div>
          <h2 class="font-display text-[20px] font-semibold tracking-display text-primary">{{ tr('Horario de la estancia') }}</h2>
          <p class="mt-1 text-[13px] text-text-body">{{ tr('Va en cada reserva nueva; en una reserva puntual lo puedes cambiar.') }}</p>
        </div>
        @if (canEdit() && !editing()) { <app-button variant="tertiary" size="sm" (pressed)="edit()">{{ tr('Editar') }}</app-button> }
      </div>

      @let l = line();
      <div class="day" [class.is-bad]="l.gap <= 0" [style.--out.%]="l.out" [style.--in.%]="l.in" [style.--al.%]="l.alarmAt">
        <div class="mark at-out"><b class="tabular">{{ checkout() }}</b><span>{{ tr('Salida##estancia') }}</span></div>
        <div class="mark at-in"><b class="tabular">{{ checkin() }}</b><span>{{ tr('Entrada##estancia') }}</span></div>
        <div class="band">
          <i class="stay is-before"></i>
          <div class="clean group">
            @if (l.gap > 0) {
              <app-ink-icon name="broom" [size]="34" />
              <span><b>{{ duration(l.gap) }}</b>&ngsp;<span class="tail">{{ tr('para limpiar') }}</span></span>
            }
          </div>
          <i class="stay is-after"></i>
        </div>
        @if (l.alarm) {
          <div class="alarm"><i></i><span><b class="tabular">{{ l.alarm }}</b> {{ tr('aviso a seguridad') }}</span></div>
        }
      </div>
      @if (l.gap <= 0) { <p class="mt-3 text-[13px] font-bold text-warning" role="status">{{ tr('La entrada debe ser después de la salida: así no queda tiempo para limpiar.') }}</p> }

      @if (editing()) {
        <form class="form" novalidate (submit)="$event.preventDefault(); save()" (keydown.escape)="editing.set(false)">
          <app-form-field [label]="tr('Salida##estancia')" for="st-out" [error]="error('checkout_time')"><input id="st-out" type="time" class="field-native tabular !h-11" [value]="fOut()" (input)="fOut.set($any($event.target).value)" /></app-form-field>
          <app-form-field [label]="tr('Entrada##estancia')" for="st-in" [error]="error('checkin_time')"><input id="st-in" type="time" class="field-native tabular !h-11" [value]="fIn()" (input)="fIn.set($any($event.target).value)" /></app-form-field>
          <app-form-field [label]="tr('Aviso a seguridad')" for="st-al" [error]="error('checkout_alarm_minutes')"><app-select selectId="st-al" [compact]="true" [options]="alarms()" [(value)]="fAlarm" [ariaLabel]="tr('Aviso a seguridad')" /></app-form-field>
          <div class="flex items-end gap-2">
            <app-button type="submit" [disabled]="!ready()" [loading]="store.busy() === 'company'">{{ tr('Guardar') }}</app-button>
            <app-button variant="ghost" (pressed)="editing.set(false)">{{ tr('Cancelar') }}</app-button>
          </div>
        </form>
      }
    </section>
  `,
  styles: `
    :host { display: block; }
    .box { padding: 20px 18px 22px; }
    .day { --w: 84px; position: relative; margin-top: 22px; padding-top: 60px; }
    .mark { position: absolute; top: 0; padding-bottom: 8px; line-height: 1; transition: left var(--spring-snappy-dur) var(--spring-snappy); }
    .mark b { display: block; font-family: var(--font-display); font-size: 27px; font-weight: 700; letter-spacing: -0.8px; color: var(--color-primary); }
    .mark span { display: block; margin-top: 5px; font-size: 13px; color: var(--color-text-body); }
    /* Con poco tiempo entre las dos, las horas se separan para no encimarse. */
    .at-out { left: min(var(--out), 100% - 2 * var(--w)); } .at-in { left: min(max(var(--in), var(--out) + var(--w)), 100% - var(--w)); }
    .band { display: flex; height: 56px; overflow: hidden; border-radius: 10px; }
    .stay { flex: none; background: rgb(var(--primary-rgb) / 0.07); transition: width var(--spring-snappy-dur) var(--spring-snappy); }
    .is-before { width: calc(var(--out) - 2px); } .is-after { flex: 1; }
    .clean { display: flex; align-items: center; justify-content: center; gap: 8px; flex: none; width: calc(var(--in) - var(--out)); margin: 0 2px; overflow: hidden; container-type: inline-size;
      background: color-mix(in srgb, var(--color-secondary) 36%, #fff); font-size: 13.5px; white-space: nowrap; color: var(--color-primary);
      transition: width var(--spring-snappy-dur) var(--spring-snappy); }
    .is-bad .clean { width: 0; margin: 0 1px; }
    .alarm { position: absolute; left: var(--al); top: 60px; height: 56px; }
    .alarm i { position: absolute; left: -1px; top: 0; width: 2px; height: 66px; background: var(--color-attention); }
    .alarm span { position: absolute; top: 72px; left: -1px; white-space: nowrap; font-size: 13px; color: var(--color-text-body); }
    .alarm b { color: var(--color-attention); }
    .day:has(.alarm) { padding-bottom: 34px; }
    .form { display: grid; gap: 14px; margin-top: 22px; padding-top: 20px; border-top: 1px solid var(--color-divider); }
    @media (min-width: 640px) {
      .box { padding: 24px 28px 26px; } .mark b { font-size: 34px; letter-spacing: -1px; } .day { --w: 112px; padding-top: 68px; } .alarm { top: 68px; } .clean { font-size: 15px; }
      .form { grid-template-columns: 150px 150px 210px 1fr; align-items: start; } .form > div { height: 66px; }
      @container (max-width: 230px) { .clean app-ink-icon { display: none; } }
      @container (max-width: 180px) { .tail { display: none; } }
    }
    @media (max-width: 639px) { .clean app-ink-icon { display: none; } .clean > span { white-space: normal; text-align: center; line-height: 1.25; } .clean b, .tail { display: block; } }
    @container (max-width: 86px) { .tail { display: none; } }
    @media (prefers-reduced-motion: reduce) { .mark, .stay, .clean { transition: none; } }
  `,
})
export class CompanyStayComponent {
  protected readonly tr = tr;
  protected readonly store = inject(SettingsStore);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  readonly company = input.required<CompanySettings>();
  readonly canEdit = input<boolean>(false);

  protected readonly editing = signal(false);
  protected readonly fOut = signal('');
  protected readonly fIn = signal('');
  protected readonly fAlarm = signal('30');
  protected readonly duration = durationLabel;

  /** Mientras se borra una hora queda vacía: la línea conserva la guardada. */
  protected readonly checkout = computed(() => (this.editing() && this.fOut()) || this.company().checkout_time);
  protected readonly checkin = computed(() => (this.editing() && this.fIn()) || this.company().checkin_time);
  protected readonly line = computed(() =>
    stayLine(this.checkout(), this.checkin(), this.editing() ? Number(this.fAlarm()) : this.company().checkout_alarm_minutes),
  );
  /** Las opciones usuales, más la guardada si es otra. */
  protected readonly alarms = computed(() =>
    [...new Set([...ALARMS, this.company().checkout_alarm_minutes])]
      .sort((a, b) => a - b)
      .map((m) => ({ value: String(m), label: m ? tr('{0} antes', durationLabel(m)) : tr('Solo a la hora de salida') })),
  );
  private readonly changes = computed(() =>
    changedFields(this.company(), { checkout_time: this.fOut(), checkin_time: this.fIn(), checkout_alarm_minutes: Number(this.fAlarm()) }),
  );
  protected readonly ready = computed(() => !!this.fOut() && !!this.fIn() && this.line().gap > 0);

  protected error(field: string): string | null {
    return this.store.saveError()?.field(field) ?? null;
  }

  protected edit(): void {
    const c = this.company();
    this.fOut.set(c.checkout_time);
    this.fIn.set(c.checkin_time);
    this.fAlarm.set(String(c.checkout_alarm_minutes));
    this.store.clearErrors();
    this.editing.set(true);
    setTimeout(() => this.host.nativeElement.querySelector<HTMLElement>('#st-out')?.focus());
  }

  protected async save(): Promise<void> {
    if (!this.ready()) return;
    const c = this.changes();
    if (!Object.keys(c).length || (await this.store.saveCompany(c))) this.editing.set(false);
  }
}
