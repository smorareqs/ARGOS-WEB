import { ChangeDetectionStrategy, Component, computed, input, linkedSignal, output, signal } from '@angular/core';
import { ApiError } from '../../../../core/http/api-error';
import { PlaceSelectComponent, placeRef } from '../../../properties/components/place-select/place-select.component';
import { AreaDraft, AreaPhoto, SharedArea } from '../../services/shared-areas-api.service';
import { FormSheetComponent } from '../../../../shared/molecules/form-sheet/form-sheet.component';
import { FormFieldComponent } from '../../../../shared/molecules/form-field/form-field.component';
import { InputComponent } from '../../../../shared/atoms/input/input.component';
import { SelectComponent, SelectOption } from '../../../../shared/atoms/select/select.component';
import { PhotoComponent } from '../../../../shared/atoms/photo/photo.component';
import { IconComponent } from '../../../../shared/atoms/icon/icon.component';
import { AREA_PHOTO } from '../../models/area-photo';
import { minutes } from '../../../../shared/utils/time';
import { isOne, tr } from '../../../../core/i18n/i18n';

const LOOKS: readonly { photo: AreaPhoto; label: string }[] = [
  { photo: 'beachPool', label: tr('Piscina') },
  { photo: 'brightRoom', label: tr('Salón') },
  { photo: 'lakeRoom', label: tr('Terraza') },
  { photo: 'antiguaArch', label: tr('Patio') },
];

function duration(min: number): string {
  if (min < 60) return tr('{0} min', min);
  const h = min / 60;
  return isOne(h) ? tr('1 hora') : tr('{0} horas', h);
}

function withCurrent(values: readonly number[], current: number): readonly number[] {
  return values.includes(current) ? values : [...values, current].sort((a, b) => a - b);
}

/**
 * Alta y edición de un área común. Todo viene lleno con lo más usado: para crear
 * basta elegir qué es y dónde está. Abajo, la regla que resulta se lee en una
 * frase, para comprobarla sin saber qué es un "bloque".
 */
@Component({
  selector: 'app-area-form',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormSheetComponent, FormFieldComponent, InputComponent, SelectComponent, PlaceSelectComponent, PhotoComponent, IconComponent],
  template: `
    <app-form-sheet
      [eyebrow]="area()?.building ?? tr('Áreas comunes')"
      [title]="area()?.name ?? tr('Nueva área común')"
      [submitLabel]="area() ? tr('Guardar cambios') : tr('Crear área')"
      [saving]="saving()"
      [error]="serverError()?.rest('name', 'closes', 'building_id') ?? null"
      (submitted)="submit()"
      (cancel)="cancel.emit()"
    >
      <fieldset>
        <legend class="mb-2 text-[13.5px] font-semibold text-primary">{{ tr('¿Qué es?') }}</legend>
        <div class="grid grid-cols-4 gap-2">
          @for (l of looks; track l.photo) {
            <label class="look" [class.is-on]="photo() === l.photo">
              <input class="sr-only" type="radio" name="area-look" [checked]="photo() === l.photo" (change)="pick(l)" />
              <span class="pic"><app-photo [photo]="photos[l.photo]" sizes="120px" [decorative]="true" />@if (photo() === l.photo) { <i><app-icon name="check" [size]="13" /></i> }</span>
              {{ l.label }}
            </label>
          }
        </div>
      </fieldset>

      <app-form-field [label]="tr('Nombre')" for="af-name" [required]="true" [hint]="tr('Así la ven tus huéspedes en la app.')" [error]="fieldError('name') ?? (tried() && name().trim().length < 2 ? tr('Escribe el nombre.') : null)">
        <app-input inputId="af-name" [compact]="true" [maxlength]="128" [value]="name()" (valueChange)="name.set($event); named.set(true)" />
      </app-form-field>

      @if (!area()) {
        <app-place-select [(value)]="place" [error]="fieldError('building_id') ?? (tried() && !place() ? tr('Elige dónde está.') : null)" />
      }

      <div class="grid grid-cols-2 gap-3">
        <app-form-field [label]="tr('Abre')" for="af-o"><input id="af-o" type="time" class="field-native" [value]="opens()" (input)="opens.set($any($event.target).value)" /></app-form-field>
        <app-form-field [label]="tr('Cierra')" for="af-c" [error]="fieldError('closes') ?? hoursError()"><input id="af-c" type="time" class="field-native" [value]="closes()" (input)="closes.set($any($event.target).value)" /></app-form-field>
      </div>

      <div class="grid grid-cols-2 gap-3">
        <app-form-field [label]="tr('¿Cuántas personas caben?')" for="af-cap"><input id="af-cap" type="number" min="1" max="500" class="field-native tabular" [value]="capacity()" (input)="capacity.set($any($event.target).value)" /></app-form-field>
        <app-form-field [label]="tr('Cada reserva dura')"><app-select [compact]="true" [options]="blockOptions()" [value]="block()" (changed)="block.set($event)" [ariaLabel]="tr('Cada reserva dura')" /></app-form-field>
        <app-form-field [label]="tr('Reservas al día por huésped')"><app-select [compact]="true" [options]="maxOptions()" [value]="max()" (changed)="max.set($event)" [ariaLabel]="tr('Reservas al día por huésped')" /></app-form-field>
        <app-form-field [label]="tr('¿Con cuánto tiempo se reserva?')"><app-select [compact]="true" [options]="advanceOptions()" [value]="advance()" (changed)="advance.set($event)" [ariaLabel]="tr('¿Con cuánto tiempo se reserva?')" /></app-form-field>
      </div>

      <app-form-field [label]="tr('Reglas')" for="af-r" [optional]="true" [hint]="tr('El huésped las lee antes de reservar.')">
        <textarea id="af-r" rows="3" class="field-native" [placeholder]="tr('Ducha antes de entrar. Niños con un adulto.')" [value]="rules()" (input)="rules.set($any($event.target).value)"></textarea>
      </app-form-field>

      <p class="says">{{ summary() }}</p>
    </app-form-sheet>
  `,
  styles: `
    .look { display: grid; gap: 6px; font-size: 13px; text-align: center; color: var(--color-text-body); cursor: pointer; }
    .pic { position: relative; display: block; aspect-ratio: 1; overflow: hidden; border-radius: var(--radius-card); box-shadow: 0 0 0 1px rgb(var(--primary-rgb) / 0.12); transition: box-shadow var(--dur-fast), transform var(--dur-base) var(--ease-enter); }
    .pic app-photo { position: absolute; inset: 0; }
    .look:hover .pic { transform: translateY(-2px); }
    .is-on { font-weight: 700; color: var(--color-primary); }
    .is-on .pic { box-shadow: 0 0 0 3px var(--color-primary); }
    .pic i { position: absolute; top: 6px; right: 6px; display: grid; width: 22px; height: 22px; place-items: center; border-radius: 50%; background: var(--color-primary); color: #fff; }
    .look:has(input:focus-visible) .pic { outline: 2px solid var(--color-secondary); outline-offset: 4px; }
    .says { padding: 14px 16px; border-left: 3px solid var(--color-primary); font-size: 14px; line-height: 1.55; color: var(--color-primary); text-wrap: pretty; }
  `,
})
export class AreaFormComponent {
  protected readonly tr = tr;
  protected readonly looks = LOOKS;
  protected readonly photos = AREA_PHOTO;

  /** El área que se edita; `null` crea una. */
  readonly area = input<SharedArea | null>(null);
  readonly saving = input<boolean>(false);
  readonly serverError = input<ApiError | null>(null);
  readonly submitted = output<AreaDraft>();
  readonly cancel = output<void>();

  protected readonly photo = linkedSignal<AreaPhoto>(() => this.area()?.photo ?? 'beachPool');
  protected readonly name = linkedSignal(() => this.area()?.name ?? tr('Piscina'));
  /** Ya escribió un nombre: elegir otra foto no se lo cambia. */
  protected readonly named = linkedSignal(() => !!this.area());
  protected readonly place = signal('');
  protected readonly opens = linkedSignal(() => this.area()?.opens ?? '08:00');
  protected readonly closes = linkedSignal(() => this.area()?.closes ?? '20:00');
  protected readonly capacity = linkedSignal(() => String(this.area()?.capacity ?? 10));
  protected readonly block = linkedSignal(() => String(this.area()?.block ?? 60));
  protected readonly max = linkedSignal(() => String(this.area()?.max_per_day ?? 2));
  protected readonly advance = linkedSignal(() => String(this.area()?.advance_hours ?? 0));
  protected readonly rules = linkedSignal(() => this.area()?.rules ?? '');
  protected readonly tried = signal(false);

  protected readonly blockOptions = computed<SelectOption[]>(() =>
    withCurrent([30, 60, 90, 120, 180, 240], this.area()?.block ?? 60).map((v) => ({ value: String(v), label: duration(v) })),
  );
  protected readonly maxOptions = computed<SelectOption[]>(() =>
    withCurrent([1, 2, 3, 4], this.area()?.max_per_day ?? 2).map((v) => ({ value: String(v), label: isOne(v) ? tr('Una') : tr('Hasta {0}', v) })),
  );
  protected readonly advanceOptions = computed<SelectOption[]>(() =>
    withCurrent([0, 1, 2, 6, 12, 24, 48], this.area()?.advance_hours ?? 0).map((v) => ({ value: String(v), label: v ? tr('{0} antes', duration(v * 60)) : tr('Al momento') })),
  );

  protected readonly hoursError = computed(() =>
    this.opens() && this.closes() && minutes(this.closes()) - minutes(this.opens()) < Number(this.block()) ? tr('Tiene que cerrar después de abrir y caber al menos una reserva.') : null,
  );
  protected readonly summary = computed(() => {
    const people = Math.max(1, Number(this.capacity()) || 1);
    const times = Number(this.max());
    const often = isOne(times) ? tr('una vez al día') : tr('hasta {0} veces al día', times);
    return tr('Un huésped puede reservar {0} entre las {1} y las {2}, {3}. Caben {4} personas a la vez.', duration(Number(this.block())), this.opens(), this.closes(), often, people);
  });

  protected pick(look: { photo: AreaPhoto; label: string }): void {
    this.photo.set(look.photo);
    if (!this.named()) this.name.set(look.label);
  }

  protected fieldError(field: string): string | null {
    return this.serverError()?.errors.find((e) => e.location === `body.${field}`)?.message ?? null;
  }

  protected submit(): void {
    this.tried.set(true);
    if (this.name().trim().length < 2 || this.hoursError() || (!this.area() && !this.place())) return;
    this.submitted.emit({
      ...(this.area() ? {} : placeRef(this.place())),
      name: this.name().trim(),
      photo: this.photo(),
      opens: this.opens(),
      closes: this.closes(),
      capacity: Math.min(500, Math.max(1, Number(this.capacity()) || 1)),
      block: Number(this.block()),
      max_per_day: Number(this.max()),
      advance_hours: Number(this.advance()),
      rules: this.rules().trim(),
    });
  }
}
