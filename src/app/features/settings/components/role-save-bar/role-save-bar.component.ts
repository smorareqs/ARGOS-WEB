import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { Permission } from '../../../../core/auth/permissions';
import { ButtonComponent } from '../../../../shared/atoms/button/button.component';
import { plural } from '../../../../shared/utils/plural';
import { permissionLabel } from '../../models/permission-labels';
import { RoleDef } from '../../services/settings-api.service';
import { RoleEdit } from '../../store/settings.store';
import { tr } from '../../../../core/i18n/i18n';

/** Cuántos permisos se nombran antes de resumir. */
const NAMED = 3;

/**
 * Barra que aparece al cambiar un rol y se queda abajo hasta guardar o
 * descartar. Dice con palabras qué se le da, qué se le quita y a cuánta gente
 * le toca, para que nadie guarde sin saber qué hizo.
 */
@Component({
  selector: 'app-role-save-bar',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ButtonComponent],
  template: `
    <div class="words" role="status">
      @if (!edit().permissions.length) {
        <p><b>{{ tr('Déjale al menos un permiso.') }}</b> {{ tr('Un rol que no puede hacer nada no se puede guardar.') }}</p>
      } @else {
        @if (added().length) { <p><b>{{ tr('Le das') }}</b> {{ names(added()) }}</p> }
        @if (removed().length) { <p><b>{{ tr('Le quitas') }}</b> {{ names(removed()) }}</p> }
        @if (edit().scoped !== role().scoped) { <p><b>{{ tr('Verá') }}</b> {{ edit().scoped ? tr('solo sus propiedades') : tr('todas las propiedades') }}</p> }
        <small>{{ role().members ? tr('Cambia para {0}.', people()) : tr('Nadie lo tiene todavía.') }}</small>
      }
    </div>
    <div class="acts">
      <app-button variant="tertiary" [full]="true" (pressed)="discard.emit()">{{ tr('Descartar') }}</app-button>
      <app-button [full]="true" [disabled]="!edit().permissions.length" [loading]="saving()" (pressed)="save.emit()">{{ tr('Guardar cambios') }}</app-button>
    </div>
  `,
  styles: `
    :host { position: sticky; bottom: 0; z-index: 2; display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 14px 28px; margin: 20px -12px -14px; padding: 16px;
      border-top: 1px solid var(--color-border-card); border-radius: 0 0 var(--radius-hero) var(--radius-hero); background: var(--color-surface); box-shadow: 0 -14px 28px -20px rgb(var(--primary-rgb) / 0.5); animation: bar-in var(--dur-base) var(--ease-enter); }
    @keyframes bar-in { from { opacity: 0; transform: translateY(12px); } }
    .words { display: grid; min-width: min(100%, 260px); flex: 1; gap: 4px; font-size: 14px; line-height: 1.45; color: var(--color-text-body); }
    b { margin-right: 4px; color: var(--color-primary); }
    small { font-size: 13px; }
    .acts { display: flex; flex: 1; gap: 10px; }
    @media (min-width: 640px) {
      :host { margin: 24px -28px -28px; padding: 18px 28px; }
      .acts { flex: none; }
    }
    @media (prefers-reduced-motion: reduce) { :host { animation: none; } }
  `,
})
export class RoleSaveBarComponent {
  protected readonly tr = tr;

  /** El rol como está guardado. */
  readonly role = input.required<RoleDef>();
  readonly edit = input.required<RoleEdit>();
  readonly saving = input(false);
  readonly save = output<void>();
  readonly discard = output<void>();

  protected readonly added = computed(() => this.edit().permissions.filter((p) => !this.role().permissions.includes(p)));
  protected readonly removed = computed(() => this.role().permissions.filter((p) => !this.edit().permissions.includes(p)));
  protected readonly people = computed(() => plural(this.role().members, 'persona', 'personas'));

  protected names(list: readonly Permission[]): string {
    // Con uno solo de más se nombra también: «y 1 más» no ahorra nada.
    const shown = list.length > NAMED + 1 ? list.slice(0, NAMED) : list;
    const text = shown.map(permissionLabel).join(' · ');
    return shown.length < list.length ? tr('{0} y {1} más', text, list.length - shown.length) : text;
  }
}
