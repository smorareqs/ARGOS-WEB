import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { ButtonComponent } from '../../atoms/button/button.component';
import { InkToolComponent, InkToolName } from '../../atoms/ink-tool/ink-tool.component';
import { tr } from '../../../core/i18n/i18n';

/**
 * Molécula · formulario dentro de un drawer (ux-ui.md §3.3): cabecera con un
 * dibujo a tinta, campos proyectados y pie fijo con Cancelar y la acción. Lo usan
 * las altas de todos los módulos (entrada de inventario, incidencia, reserva…).
 * Los campos van como `app-form-field`; el error general va en `error`.
 */
@Component({
  selector: 'app-form-sheet',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ButtonComponent, InkToolComponent],
  template: `
    <form novalidate class="flex min-h-full flex-col" (submit)="onSubmit($event)">
      <div class="flex items-start gap-4 px-6 pb-2 pt-7 pr-14">
        @if (ink(); as i) {
          <app-ink-tool class="ink-in" [name]="i" [size]="54" />
        }
        <div>
          <div class="text-[13px] font-medium text-text-secondary">{{ eyebrow() }}</div>
          <h2 class="mt-0.5 font-display text-[26px] font-semibold leading-tight tracking-display text-primary">{{ title() }}</h2>
          @if (subtitle()) {
            <p class="mt-1 text-[13.5px] leading-relaxed text-text-body">{{ subtitle() }}</p>
          }
        </div>
      </div>
      <div class="flex flex-1 flex-col gap-5 px-6 py-6">
        <ng-content />
        @if (error()) {
          <p class="rounded-field bg-danger-soft px-4 py-3 text-[13px] text-danger" role="alert">{{ error() }}</p>
        }
      </div>
      <div class="material-glass sticky bottom-0 flex justify-end gap-2.5 border-t border-divider px-6 py-4">
        <app-button variant="tertiary" (pressed)="cancel.emit()">{{ tr('Cancelar') }}</app-button>
        <app-button variant="primary" type="submit" [loading]="saving()">{{ submitLabel() }}</app-button>
      </div>
    </form>
  `,
  styles: `:host { display: block; min-height: 100%; }`,
})
export class FormSheetComponent {
  protected readonly tr = tr;
  readonly eyebrow = input.required<string>();
  readonly title = input.required<string>();
  readonly subtitle = input<string | null>(null);
  readonly ink = input<InkToolName | null>(null);
  readonly submitLabel = input<string>(tr('Guardar'));
  readonly saving = input<boolean>(false);
  readonly error = input<string | null>(null);
  readonly submitted = output<void>();
  readonly cancel = output<void>();

  protected onSubmit(e: Event): void {
    e.preventDefault();
    this.submitted.emit();
  }
}
