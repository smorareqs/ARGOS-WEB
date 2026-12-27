import { ChangeDetectionStrategy, Component, ElementRef, computed, inject, input, signal, viewChild } from '@angular/core';
import { ButtonComponent } from '../../../../shared/atoms/button/button.component';
import { TenantMarkComponent } from '../../../../shared/atoms/tenant-mark/tenant-mark.component';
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
  imports: [ButtonComponent, TenantMarkComponent],
  template: `
    <section [attr.aria-label]="tr('Mensaje al huésped')">
    <header class="mb-5 flex items-baseline justify-between gap-4">
      <h2 class="section-title">{{ tr('Mensaje al huésped') }}</h2>
      @if (canEdit() && !editing()) {
        <button type="button" class="link-action" (click)="edit()">{{ parts().length ? tr('Editar mensaje') : tr('Escribir mensaje') }}</button>
      }
    </header>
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
        <blockquote class="letter"><span class="from"><app-tenant-mark [name]="company().name" [logo]="company().logo_url" [size]="34" /> {{ company().name }}</span>@for (p of parts(); track $index) {@if (p.filled) {<mark>{{ p.text }}</mark>} @else {{{ p.text }}}}</blockquote>
        <figcaption class="mt-3 text-[12.5px] text-text-body">{{ tr('Va en los correos de su reserva y en su página Mi reserva.') }} {{ tr('Ejemplo: lo resaltado cambia en cada reserva.') }}</figcaption>
      </figure>
    } @else if (!editing()) {
      <p class="text-[14px] text-text-body">{{ tr('Sin mensaje: los correos salen solo con los datos de la reserva.') }}</p>
    }
    </section>
  `,
  styles: `
    :host { display: block; min-width: 0; }
    .from { display: flex; align-items: center; gap: 12px; margin: -24px -26px 22px; padding: 16px 26px; background: var(--color-primary); font-size: 15px; font-weight: 700; line-height: 1.2; color: #fff; }
    .letter { overflow: hidden; padding: 24px 26px 28px; border-radius: var(--radius-hero); background: var(--color-surface); box-shadow: 0 24px 48px -30px rgb(var(--primary-rgb) / 0.5);
      font-size: clamp(16px, 1.25vw, 20px); line-height: 1.65; color: var(--color-primary); white-space: pre-line; overflow-wrap: anywhere; }
    mark { padding: 1px 4px; border-radius: 4px; background: color-mix(in srgb, var(--color-secondary) 22%, #fff); color: inherit; }
    .var { height: 30px; padding: 0 10px; border-radius: 6px; background: var(--color-surface); box-shadow: inset 0 0 0 1px var(--color-border-field); font-size: 12.5px; font-weight: 600; color: var(--color-primary); }
    .var:hover { box-shadow: inset 0 0 0 1px var(--color-primary); }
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
