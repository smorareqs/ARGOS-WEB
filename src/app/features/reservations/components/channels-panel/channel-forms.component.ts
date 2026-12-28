import { ChangeDetectionStrategy, Component, computed, inject, input, OnInit, output, signal } from '@angular/core';
import { ReservationsStore } from '../../store/reservations.store';
import { CHANNEL_KINDS, Channel, ChannelKind, Feed } from '../../models/reservation.model';
import { FormSheetComponent } from '../../../../shared/molecules/form-sheet/form-sheet.component';
import { FormFieldComponent } from '../../../../shared/molecules/form-field/form-field.component';
import { CheckboxComponent } from '../../../../shared/atoms/checkbox/checkbox.component';
import { InputComponent } from '../../../../shared/atoms/input/input.component';
import { SelectComponent } from '../../../../shared/atoms/select/select.component';
import { tr } from '../../../../core/i18n/i18n';

/** Alta o edición de un canal de venta (W-H6). */
@Component({
  selector: 'app-channel-form',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormSheetComponent, FormFieldComponent, CheckboxComponent, InputComponent, SelectComponent],
  template: `
    <app-form-sheet [eyebrow]="tr('Reservas')" [title]="channel() ? tr('Editar canal') : tr('Nuevo canal')" [subtitle]="tr('Las reglas valen para las reservas nuevas; las existentes conservan su depósito.')" ink="suitcase"
      [submitLabel]="channel() ? tr('Guardar cambios') : tr('Crear canal')" [saving]="store.busy() === 'channel'" [error]="generalError()" (submitted)="submit()" (cancel)="cancel.emit()">
      <app-form-field [label]="tr('Nombre')" for="cf-name" [required]="true" [error]="tried() && fName().trim().length < 2 ? tr('Escribe el nombre.') : fieldError('body.name')">
        <app-input inputId="cf-name" [compact]="true" [maxlength]="64" [placeholder]="tr('Ej.: Agencia Maya Tours')" [(value)]="fName" />
      </app-form-field>
      <app-form-field [label]="tr('Tipo')"><app-select [compact]="true" [options]="kindOptions" [(value)]="fKind" [ariaLabel]="tr('Tipo de canal')" /></app-form-field>
      <app-checkbox [(checked)]="fDeposit">{{ tr('Pide depósito') }}</app-checkbox>
      @if (fDeposit()) {
        <app-form-field [label]="tr('Depósito por defecto (Q)')" for="cf-dep" [optional]="true">
          <input id="cf-dep" type="number" min="0" step="50" class="field-native tabular" [value]="fAmount()" (input)="fAmount.set($any($event.target).value)" />
        </app-form-field>
      }
      <app-checkbox [(checked)]="fCheckin">{{ tr('Registro de huéspedes y check-in formal') }}</app-checkbox>
      <p class="-mt-2 pl-7 text-[12px] text-text-secondary">{{ tr('Sin check-in formal, la entrada y la salida se marcan solas a su hora.') }}</p>
      @if (channel()) { <app-checkbox [(checked)]="fActive">{{ tr('Activo (se ofrece en reservas nuevas)') }}</app-checkbox> }
    </app-form-sheet>
  `,
})
export class ChannelFormComponent implements OnInit {
  protected readonly tr = tr;
  protected readonly store = inject(ReservationsStore);
  readonly channel = input<Channel | null>(null);
  readonly saved = output<void>();
  readonly cancel = output<void>();

  protected readonly kindOptions = (Object.keys(CHANNEL_KINDS) as ChannelKind[]).map((k) => ({ value: k, label: CHANNEL_KINDS[k] }));
  protected readonly fName = signal('');
  protected readonly fKind = signal<ChannelKind>('agency');
  protected readonly fDeposit = signal(false);
  protected readonly fAmount = signal('');
  protected readonly fCheckin = signal(false);
  protected readonly fActive = signal(true);
  protected readonly tried = signal(false);
  protected readonly generalError = computed(() => {
    const e = this.store.saveError();
    return e?.rest('name') ?? null;
  });

  ngOnInit(): void {
    this.store.clearSaveError();
    const c = this.channel();
    if (!c) return;
    this.fName.set(c.name);
    this.fKind.set(c.kind);
    this.fDeposit.set(c.requires_deposit);
    this.fAmount.set(c.default_deposit_amount === null ? '' : String(c.default_deposit_amount));
    this.fCheckin.set(c.has_checkin);
    this.fActive.set(c.is_active);
  }

  protected fieldError(loc: string): string | null {
    return this.store.saveError()?.errors.find((e) => e.location === loc)?.message ?? null;
  }

  protected async submit(): Promise<void> {
    this.tried.set(true);
    if (this.fName().trim().length < 2) return;
    const amount = this.fDeposit() && this.fAmount().trim() ? Math.max(0, Number(this.fAmount()) || 0) : null;
    const ok = await this.store.saveChannel(this.channel()?.id ?? null, {
      name: this.fName().trim(), kind: this.fKind(), requires_deposit: this.fDeposit(), has_checkin: this.fCheckin(),
      default_deposit_amount: amount, ...(this.channel() ? { is_active: this.fActive() } : {}),
    });
    if (ok) this.saved.emit();
  }
}

/** Alta o edición del calendario (iCal) de una propiedad (W-H6), con dónde copiar el enlace en cada canal. */
@Component({
  selector: 'app-feed-form',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormSheetComponent, FormFieldComponent, InputComponent, SelectComponent],
  template: `
    <app-form-sheet [eyebrow]="tr('Reservas')" [title]="feed() ? tr('Editar calendario') : tr('Agregar calendario')" [subtitle]="tr('Pegas un enlace una sola vez y las reservas entran solas, cada 30 minutos.')" ink="suitcase"
      [submitLabel]="feed() ? tr('Guardar') : tr('Agregar')" [saving]="store.busy() === 'feed'" [error]="generalError()" (submitted)="submit()" (cancel)="cancel.emit()">
      @if (!feed()) {
        <app-form-field [label]="tr('Propiedad')" [required]="true" [error]="tried() && !fProp() ? tr('Elige una propiedad.') : null">
          <app-select [compact]="true" [placeholder]="tr('Elige una propiedad')" [options]="propOptions()" [(value)]="fProp" [ariaLabel]="tr('Propiedad')" />
        </app-form-field>
        <app-form-field [label]="tr('Canal')" [error]="fieldError('body.channel_id')">
          <app-select [compact]="true" [options]="channelOptions()" [(value)]="fChannel" [ariaLabel]="tr('Canal')" />
        </app-form-field>
      }
      <app-form-field [label]="tr('Enlace del calendario')" for="ff-url" [required]="true" [error]="fieldError('body.url')">
        <app-input data-private inputId="ff-url" type="text" [compact]="true" [maxlength]="2048" placeholder="https://www.airbnb.com/calendar/ical/…" [(value)]="fUrl" />
      </app-form-field>
      <section class="border-t border-divider pt-4">
        <h3 class="text-[14px] font-bold text-primary">{{ where().title }}</h3>
        <ol class="mt-1 text-[13.5px] leading-normal text-text-body">
          @for (s of where().steps; track s; let i = $index) {
            <li class="reveal-soft flex gap-3 py-2" [style.--i]="i"><b class="tabular w-4 shrink-0 text-action">{{ i + 1 }}</b><span>{{ s }}</span></li>
          }
        </ol>
      </section>
    </app-form-sheet>
  `,
})
export class FeedFormComponent implements OnInit {
  protected readonly tr = tr;
  protected readonly store = inject(ReservationsStore);
  readonly feed = input<Feed | null>(null);
  readonly saved = output<void>();
  readonly cancel = output<void>();

  protected readonly fProp = signal('');
  protected readonly fChannel = signal('');
  protected readonly fUrl = signal('');
  protected readonly tried = signal(false);
  protected readonly propOptions = computed(() => this.store.properties().map((p) => ({ value: p.id, label: `${p.code} · ${p.name}` })));
  protected readonly channelOptions = computed(() => this.store.activeChannels().filter((c) => c.kind !== 'direct').map((c) => ({ value: c.id, label: c.name })));
  /** Los pasos del canal elegido: cada uno esconde el enlace en otro lado. */
  protected readonly where = computed(() => {
    const name = this.feed()?.channel_name ?? this.channelOptions().find((c) => c.value === this.fChannel())?.label ?? '';
    const last = tr('Copia el enlace que termina en .ics y pégalo aquí arriba.');
    if (/airbnb/i.test(name)) {
      return { title: tr('Dónde está en Airbnb'), steps: [tr('Abre Calendario y elige el anuncio de esta propiedad.'), tr('Entra a Disponibilidad y toca Conectar con otro sitio web.'), last] };
    }
    if (/booking/i.test(name)) {
      return { title: tr('Dónde está en Booking.com'), steps: [tr('En la extranet abre Tarifas y disponibilidad.'), tr('Toca Sincronizar calendarios y luego Exportar calendario.'), last] };
    }
    return { title: tr('Dónde encontrarlo'), steps: [tr('En el sitio donde anuncias la propiedad, busca Exportar o Sincronizar calendario.'), last] };
  });
  protected readonly generalError = computed(() => {
    const e = this.store.saveError();
    return e?.rest('channel_id', 'url') ?? null;
  });

  ngOnInit(): void {
    this.store.clearSaveError();
    const f = this.feed();
    this.fUrl.set(f?.url ?? '');
    if (!f) this.fChannel.set(this.channelOptions()[0]?.value ?? '');
  }

  protected fieldError(loc: string): string | null {
    return this.store.saveError()?.errors.find((e) => e.location === loc)?.message ?? null;
  }

  protected async submit(): Promise<void> {
    this.tried.set(true);
    const f = this.feed();
    if ((!f && !this.fProp()) || !this.fUrl().trim()) return;
    if (await this.store.saveFeed(f?.id ?? null, f?.property_id ?? this.fProp(), f?.channel_id ?? this.fChannel(), this.fUrl().trim())) this.saved.emit();
  }
}
