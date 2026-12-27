import { ChangeDetectionStrategy, Component, ElementRef, computed, inject, input, signal } from '@angular/core';
import { ButtonComponent } from '../../../../shared/atoms/button/button.component';
import { IconComponent } from '../../../../shared/atoms/icon/icon.component';
import { InkIconComponent } from '../../../../shared/atoms/ink-icon/ink-icon.component';
import { SelectComponent } from '../../../../shared/atoms/select/select.component';
import { FormFieldComponent } from '../../../../shared/molecules/form-field/form-field.component';
import { LeadPanelComponent } from '../../../../shared/molecules/lead-panel/lead-panel.component';
import { PHOTOS } from '../../../../shared/media/photos';
import { changedFields, durationLabel, stayLine } from '../../models/company';
import { CompanySettings } from '../../services/settings-api.service';
import { SettingsStore } from '../../store/settings.store';
import { tr } from '../../../../core/i18n/i18n';

const ALARMS = [0, 15, 30, 45, 60, 90, 120];

/**
 * Horario de la estancia: el bloque que manda en Empresa. Es el dato que mueve
 * la operación (cada reserva nueva lo toma y de ahí sale el tiempo para
 * limpiar), así que se ve como lo que es: el cuarto entre un huésped y el
 * siguiente, con el día encima. Al editar, la línea se mueve con lo que se escribe.
 */
@Component({
  selector: 'app-company-stay',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ButtonComponent, IconComponent, InkIconComponent, SelectComponent, FormFieldComponent, LeadPanelComponent],
  template: `
    <app-lead-panel [photo]="photo" [title]="tr('Horario de la estancia')" [hint]="tr('Va en cada reserva nueva; en una reserva puntual lo puedes cambiar.')">
      @if (canEdit() && !editing()) { <button leadAction type="button" class="lead-action" (click)="edit()"><app-icon name="pencil" [size]="15" /> {{ tr('Editar') }}</button> }

      @let l = line();
      <div class="day" [class.is-bad]="l.gap <= 0" [style.--out.%]="l.out" [style.--in.%]="l.in" [style.--al.%]="l.alarmAt">
        <div class="mark at-out"><b>{{ checkout() }}</b><span>{{ tr('Salida##estancia') }}</span></div>
        <div class="mark at-in"><b>{{ checkin() }}</b><span>{{ tr('Entrada##estancia') }}</span></div>
        <div class="band">
          <i class="stay is-before"></i>
          <div class="clean group on-light">
            @if (l.gap > 0) {
              <app-ink-icon name="broom" [size]="34" />
              <span><b>{{ duration(l.gap) }}</b>&ngsp;<span class="tail">{{ tr('para limpiar') }}</span></span>
            }
          </div>
          <i class="stay is-after"></i>
        </div>
        @if (l.alarm) {
          <div class="alarm"><i></i><span><b>{{ l.alarm }}</b> {{ tr('aviso a seguridad') }}</span></div>
        }
      </div>
      @if (l.gap <= 0) { <p class="mt-3 text-[13px] font-bold text-white" role="status">{{ tr('La entrada debe ser después de la salida: así no queda tiempo para limpiar.') }}</p> }

      @if (editing()) {
        <form class="form on-light" novalidate (submit)="$event.preventDefault(); save()" (keydown.escape)="editing.set(false)">
          <app-form-field [label]="tr('Salida##estancia')" for="st-out" [error]="error('checkout_time')"><input id="st-out" type="time" class="field-native tabular !h-11" [value]="fOut()" (input)="fOut.set($any($event.target).value)" /></app-form-field>
          <app-form-field [label]="tr('Entrada##estancia')" for="st-in" [error]="error('checkin_time')"><input id="st-in" type="time" class="field-native tabular !h-11" [value]="fIn()" (input)="fIn.set($any($event.target).value)" /></app-form-field>
          <app-form-field [label]="tr('Aviso a seguridad')" for="st-al" [error]="error('checkout_alarm_minutes')"><app-select selectId="st-al" [compact]="true" [options]="alarms()" [(value)]="fAlarm" [ariaLabel]="tr('Aviso a seguridad')" /></app-form-field>
          <div class="flex items-end gap-2">
            <app-button type="submit" [disabled]="!ready()" [loading]="store.busy() === 'company'">{{ tr('Guardar') }}</app-button>
            <app-button variant="ghost" (pressed)="editing.set(false)">{{ tr('Cancelar') }}</app-button>
          </div>
        </form>
      }
    </app-lead-panel>
  `,
  styles: `
    :host { display: block; }
    .day { --w: 104px; position: relative; margin-top: clamp(56px, 6vw, 130px); padding-top: 84px; }
    .mark { position: absolute; top: 0; line-height: 1; transition: left var(--spring-snappy-dur) var(--spring-snappy); }
    .mark b { display: block; font-family: var(--font-display); font-size: 36px; font-weight: 600; letter-spacing: -0.04em; }
    .mark span { display: block; margin-top: 8px; font-size: 14px; color: rgb(255 255 255 / 0.88); }
    /* Con poco tiempo entre las dos, las horas se separan para no encimarse. */
    .at-out { left: min(var(--out), 100% - 2 * var(--w)); } .at-in { left: min(max(var(--in), var(--out) + var(--w)), 100% - var(--w)); }
    .band { display: flex; height: 60px; overflow: hidden; border-radius: 10px; }
    .stay { flex: none; background: rgb(255 255 255 / 0.24); transition: width var(--spring-snappy-dur) var(--spring-snappy); }
    .is-before { width: calc(var(--out) - 2px); } .is-after { flex: 1; }
    .clean { display: flex; align-items: center; justify-content: center; gap: 10px; flex: none; width: calc(var(--in) - var(--out)); margin: 0 2px; overflow: hidden; container-type: inline-size;
      background: #fff; font-size: 13.5px; white-space: nowrap; color: var(--color-primary); transition: width var(--spring-snappy-dur) var(--spring-snappy); }
    .is-bad .clean { width: 0; margin: 0 1px; }
    .alarm { position: absolute; left: var(--al); top: 84px; height: 60px; }
    .alarm i { position: absolute; left: -1px; top: 0; width: 2px; height: 70px; background: #fff; }
    .alarm span { position: absolute; top: 76px; left: -1px; white-space: nowrap; font-size: 14px; color: rgb(255 255 255 / 0.88); }
    .alarm b { color: #fff; }
    .day:has(.alarm) { padding-bottom: 36px; }
    .form { display: grid; gap: 14px; margin-top: 24px; padding: 18px; border-radius: 10px; background: var(--color-surface); color: var(--color-primary); }
    @media (min-width: 640px) {
      .mark b { font-size: clamp(52px, 5.4vw, 112px); } .mark span { font-size: clamp(14px, 1.05vw, 18px); }
      .day { --w: clamp(156px, 16vw, 330px); --h: calc(clamp(52px, 5.4vw, 112px) + 46px); padding-top: var(--h); } .alarm { top: var(--h); } .clean { font-size: 16px; }
      .form { grid-template-columns: 130px 130px minmax(0, 200px) auto; align-items: start; justify-content: start; } .form > div { height: 66px; }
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

  protected readonly photo = PHOTOS.brightRoom;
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
