import { ChangeDetectionStrategy, Component, effect, inject, model, signal, untracked } from '@angular/core';
import { Router } from '@angular/router';
import { toApiError } from '../../core/http/api-error';
import { ToastService } from '../../core/services/toast.service';
import { SessionStore } from '../../core/store/session.store';
import { InkIconComponent } from '../../shared/atoms/ink-icon/ink-icon.component';
import { InputComponent } from '../../shared/atoms/input/input.component';
import { FormFieldComponent } from '../../shared/molecules/form-field/form-field.component';
import { FormSheetComponent } from '../../shared/molecules/form-sheet/form-sheet.component';
import { DrawerComponent } from '../../shared/organisms/drawer/drawer.component';
import { tr } from '../../core/i18n/i18n';

/**
 * Agregar otra empresa desde el selector de la barra: la crea quien ya
 * administra una, queda como administradora y entra de una vez. Solo pide el
 * nombre; lo demás se toma de la empresa actual o se llena en Configuración.
 */
@Component({
  selector: 'app-add-company',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DrawerComponent, FormSheetComponent, FormFieldComponent, InputComponent, InkIconComponent],
  template: `
    <app-drawer [(open)]="open" [label]="tr('Agregar empresa')" [width]="460">
      @if (open()) {
        <app-form-sheet
          [eyebrow]="tr('Tus empresas')"
          [title]="tr('Agregar empresa')"
          [subtitle]="tr('Entras con tu misma cuenta y cambias de una a otra desde la barra de arriba.')"
          spot="companies"
          [submitLabel]="tr('Crear empresa')"
          [saving]="saving()"
          [error]="error()"
          (submitted)="create()"
          (cancel)="open.set(false)"
        >
          <app-form-field [label]="tr('Nombre de la empresa')" for="ac-name" [required]="true" [error]="nameError()">
            <app-input inputId="ac-name" [placeholder]="tr('Ej. Casas del Lago')" [maxlength]="120" [(value)]="name" />
          </app-form-field>
          <ul>
            @for (n of notes(); track n.ink) {
              <li class="group"><app-ink-icon [name]="n.ink" [size]="34" /><span><b>{{ n.title }}</b>{{ n.text }}</span></li>
            }
          </ul>
        </app-form-sheet>
      }
    </app-drawer>
  `,
  styles: `
    li { display: flex; align-items: center; gap: 16px; padding: 14px 0; border-top: 1px solid var(--color-divider); font-size: 13.5px; line-height: 1.5; color: var(--color-text-body); }
    b { display: block; font-size: 14.5px; color: var(--color-primary); }
  `,
})
export class AddCompanyComponent {
  protected readonly tr = tr;
  private readonly session = inject(SessionStore);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);

  readonly open = model(false);
  protected readonly name = signal('');
  protected readonly saving = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly nameError = signal<string | null>(null);
  protected readonly notes = signal<readonly { ink: 'people' | 'gear' | 'card'; title: string; text: string }[]>([]);

  constructor() {
    effect(() => {
      if (!this.open()) return;
      untracked(() => {
        this.name.set('');
        this.error.set(null);
        this.nameError.set(null);
        this.notes.set([
          { ink: 'people', title: tr('Todo aparte'), text: tr('Su personal, sus propiedades, sus reservas y su nómina no se mezclan con los de {0}.', this.session.tenant()?.name ?? '') },
          { ink: 'gear', title: tr('Lista para empezar'), text: tr('Toma la misma zona horaria, moneda y módulos. Los cambias en Configuración.') },
          { ink: 'card', title: tr('Su propia suscripción'), text: tr('Empieza con 15 días de prueba.') },
        ]);
        setTimeout(() => document.getElementById('ac-name')?.focus(), 60);
      });
    });
  }

  protected async create(): Promise<void> {
    if (this.saving()) return;
    const name = this.name().trim().replace(/\s+/g, ' ');
    this.error.set(null);
    this.nameError.set(name.length < 2 ? tr('Escribe un nombre de al menos 2 letras.') : null);
    if (this.nameError()) return;
    this.saving.set(true);
    try {
      const entered = await this.session.addCompany(name);
      this.open.set(false);
      this.toast.success(entered ? tr('Listo: ya estás en {0}.', name) : tr('Creamos {0}. Entra desde el selector de empresas.', name));
      if (entered) await this.router.navigateByUrl(this.session.home());
    } catch (e) {
      const err = toApiError(e);
      const field = err.errors.find((x) => x.location === 'body.name')?.message;
      if (field) this.nameError.set(field);
      else this.error.set(err.detail);
    } finally {
      this.saving.set(false);
    }
  }
}
