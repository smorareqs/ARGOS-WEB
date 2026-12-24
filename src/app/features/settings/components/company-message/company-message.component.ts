import { ChangeDetectionStrategy, Component, ElementRef, computed, inject, input, signal, viewChild } from '@angular/core';
import { ButtonComponent } from '../../../../shared/atoms/button/button.component';
import { addDays } from '../../../../shared/utils/time';
import { MESSAGE_VARS, MessageVar, changedFields, fillMessage } from '../../models/company';
import { CompanySettings } from '../../services/settings-api.service';
import { SettingsStore } from '../../store/settings.store';
import { LOCALE, tr } from '../../../../core/i18n/i18n';

/** El próximo sábado, como lo escribe el correo: "sábado 5 de diciembre". */
function sampleDay(): string {
  const today = new Date();
  const d = addDays(today, (6 - today.getDay() + 7) % 7 || 7);
  return d.toLocaleDateString(LOCALE, { weekday: 'long', day: 'numeric', month: 'long' }).replace(',', '');
}

/**
 * Mensaje al huésped: se lee como lo recibe, con un ejemplo en el lugar de las
 * variables. Al editar, las variables se insertan con un clic y la vista previa
 * se actualiza debajo.
 */
@Component({
  selector: 'app-company-message',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ButtonComponent],
  template: `
    @if (editing()) {
      <form novalidate (submit)="$event.preventDefault(); save()" (keydown.escape)="editing.set(false)">
        <div class="mb-2 flex flex-wrap items-center gap-1.5">
          <span class="mr-1 text-[13px] text-text-body">{{ tr('Insertar:') }}</span>
          @for (v of vars; track v.key) { <button type="button" class="var" (click)="insert(v.key)">{{ v.label }}</button> }
        </div>
        <textarea #box rows="5" maxlength="2000" class="field-native" [attr.aria-label]="tr('Mensaje al huésped')" [value]="draft()" (input)="draft.set(box.value)"></textarea>
        @if (error(); as e) { <p class="mt-1.5 text-[12px] text-danger" role="alert">{{ e }}</p> }
        <div class="mt-3 flex items-center gap-2">
          <app-button size="sm" type="submit" [loading]="store.busy() === 'company'">{{ tr('Guardar') }}</app-button>
          <app-button size="sm" variant="ghost" (pressed)="editing.set(false)">{{ tr('Cancelar') }}</app-button>
        </div>
      </form>
    }
    @if (parts().length) {
      <figure [class.mt-5]="editing()">
        <blockquote class="letter">@for (p of parts(); track $index) {@if (p.filled) {<mark>{{ p.text }}</mark>} @else {{{ p.text }}}}</blockquote>
        <figcaption class="mt-2.5 flex items-center justify-between gap-4 text-[12.5px] text-text-secondary">
          <span>{{ tr('Ejemplo: lo resaltado cambia en cada reserva.') }}</span>
          @if (canEdit() && !editing()) { <button type="button" class="link-action" (click)="edit()">{{ tr('Editar mensaje') }}</button> }
        </figcaption>
      </figure>
    } @else if (!editing()) {
      <p class="text-[14px] text-text-secondary">{{ tr('Sin mensaje: los correos salen solo con los datos de la reserva.') }}</p>
      @if (canEdit()) { <button type="button" class="link-action mt-2" (click)="edit()">{{ tr('Escribir mensaje') }}</button> }
    }
  `,
  styles: `
    :host { display: block; }
    .letter { max-width: 620px; padding: 18px 20px; border-radius: 4px 16px 16px 16px; background: var(--color-surface); box-shadow: var(--shadow-e1);
      font-size: 15px; line-height: 1.6; color: var(--color-primary); white-space: pre-line; overflow-wrap: anywhere; }
    form, figcaption { max-width: 620px; }
    mark { padding: 1px 4px; border-radius: 4px; background: color-mix(in srgb, var(--color-secondary) 22%, #fff); color: inherit; }
    .var { height: 30px; padding: 0 10px; border-radius: 6px; background: color-mix(in srgb, var(--color-secondary) 22%, #fff); font-size: 12.5px; font-weight: 600; color: var(--color-primary); }
    .var:hover { background: color-mix(in srgb, var(--color-secondary) 34%, #fff); }
  `,
})
export class CompanyMessageComponent {
  protected readonly tr = tr;
  protected readonly store = inject(SettingsStore);

  readonly company = input.required<CompanySettings>();
  readonly canEdit = input<boolean>(false);

  protected readonly vars = MESSAGE_VARS;
  protected readonly editing = signal(false);
  protected readonly draft = signal('');
  private readonly box = viewChild<ElementRef<HTMLTextAreaElement>>('box');
  private readonly day = sampleDay();

  protected readonly parts = computed(() =>
    fillMessage((this.editing() ? this.draft() : this.company().guest_instructions).trim(), {
      huesped: 'Ana',
      propiedad: tr('Apartamento 3B'),
      fecha_entrada: this.day,
      hora_entrada: this.company().checkin_time,
    }),
  );
  protected readonly error = computed(() => this.store.saveError()?.field('guest_instructions') ?? null);

  protected edit(): void {
    this.draft.set(this.company().guest_instructions);
    this.store.clearErrors();
    this.editing.set(true);
    setTimeout(() => this.box()?.nativeElement.focus());
  }

  /** Mete la variable donde está el cursor y lo deja justo después. */
  protected insert(key: MessageVar): void {
    const el = this.box()?.nativeElement;
    if (!el) return;
    const glued = /\S$/.test(el.value.slice(0, el.selectionStart));
    el.setRangeText(`${glued ? ' ' : ''}{{${key}}}`, el.selectionStart, el.selectionEnd, 'end');
    this.draft.set(el.value);
    el.focus();
  }

  protected async save(): Promise<void> {
    const changes = changedFields(this.company(), { guest_instructions: this.draft().trim() });
    if (!Object.keys(changes).length || (await this.store.saveCompany(changes))) this.editing.set(false);
  }
}
