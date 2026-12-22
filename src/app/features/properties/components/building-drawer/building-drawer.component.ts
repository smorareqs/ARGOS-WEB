import { ChangeDetectionStrategy, Component, inject, output, signal } from '@angular/core';
import { ApiError, toApiError } from '../../../../core/http/api-error';
import { ConfirmService } from '../../../../core/services/confirm.service';
import { ToastService } from '../../../../core/services/toast.service';
import { FormSheetComponent } from '../../../../shared/molecules/form-sheet/form-sheet.component';
import { FormFieldComponent } from '../../../../shared/molecules/form-field/form-field.component';
import { DrawerComponent } from '../../../../shared/organisms/drawer/drawer.component';
import { ButtonComponent } from '../../../../shared/atoms/button/button.component';
import { CheckboxComponent } from '../../../../shared/atoms/checkbox/checkbox.component';
import { IconComponent } from '../../../../shared/atoms/icon/icon.component';
import { InputComponent } from '../../../../shared/atoms/input/input.component';
import { PropertiesApi } from '../../services/properties-api.service';
import { Building, BuildingDraft, coordsText, parseCoords } from '../../models/property.model';

/**
 * Alta y edición de un edificio (W-C3) en drawer. Desde 2026-12-07 los
 * edificios se ven dentro de Propiedades, cada uno con sus unidades
 * (property-groups); este componente solo guarda el formulario. La página
 * llama a `openCreate()` u `openEdit(b)`. Un edificio con unidades no se
 * borra: se desactiva.
 */
@Component({
  selector: 'app-building-drawer',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormSheetComponent, FormFieldComponent, DrawerComponent, ButtonComponent, CheckboxComponent, IconComponent, InputComponent],
  template: `
    <app-drawer [(open)]="editing" [label]="current() ? 'Editar edificio' : 'Nuevo edificio'" [width]="500">
      @if (editing()) {
        <app-form-sheet
          eyebrow="Propiedades"
          [title]="current() ? 'Editar edificio' : 'Nuevo edificio'"
          subtitle="Agrupa las unidades que comparten dirección, parqueos o áreas comunes."
          spot="map"
          [submitLabel]="current() ? 'Guardar cambios' : 'Crear edificio'"
          [saving]="saving()"
          [error]="generalError()"
          (submitted)="save()"
          (cancel)="editing.set(false)"
        >
          <app-form-field label="Nombre" for="bf-name" [required]="true" [error]="err('name')">
            <app-input inputId="bf-name" [compact]="true" placeholder="Torre Botánica" [invalid]="!!err('name')" [(value)]="name" />
          </app-form-field>
          <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <app-form-field label="Zona" for="bf-zone" [optional]="true">
              <app-input inputId="bf-zone" [compact]="true" placeholder="Zona 10, Ciudad de Guatemala" [(value)]="zone" />
            </app-form-field>
            <app-form-field label="Coordenadas" for="bf-coords" [optional]="true" [error]="coordsError()" hint="Pégalas de Google Maps.">
              <app-input inputId="bf-coords" icon="map-pin" [compact]="true" placeholder="14.5986, -90.5094" [invalid]="!!coordsError()" [(value)]="coords" />
            </app-form-field>
          </div>
          <app-form-field label="Dirección" for="bf-address" [optional]="true">
            <app-input inputId="bf-address" [compact]="true" placeholder="4a avenida 15-70" [(value)]="address" />
          </app-form-field>
          <app-form-field label="Notas" for="bf-notes" [optional]="true">
            <textarea id="bf-notes" rows="3" class="field-native" placeholder="Horario de la garita, quién recibe llaves…" [value]="notes()" (input)="notes.set($any($event.target).value)"></textarea>
          </app-form-field>
          @if (current(); as b) {
            <app-checkbox [(checked)]="active">Edificio activo (desactívalo si ya no administras sus unidades)</app-checkbox>
            @if (!b.properties_count) {
              <app-button variant="danger" size="sm" (pressed)="remove(b)"><app-icon name="trash" [size]="15" /> Borrar edificio</app-button>
            }
          }
        </app-form-sheet>
      }
    </app-drawer>
  `,
})
export class BuildingDrawerComponent {
  private readonly api = inject(PropertiesApi);
  private readonly confirm = inject(ConfirmService);
  private readonly toast = inject(ToastService);

  readonly changed = output<void>();

  protected readonly editing = signal(false);
  protected readonly current = signal<Building | null>(null);
  protected readonly saving = signal(false);
  protected readonly error = signal<ApiError | null>(null);
  protected readonly name = signal('');
  protected readonly zone = signal('');
  protected readonly coords = signal('');
  protected readonly address = signal('');
  protected readonly notes = signal('');
  protected readonly active = signal(true);

  openCreate(): void {
    this.fill(null);
  }

  openEdit(b: Building): void {
    this.fill(b);
  }

  protected err(field: string): string | null {
    return this.error()?.field(field) ?? null;
  }

  protected coordsError(): string | null {
    if (this.err('lat')) return this.err('lat');
    return this.coords().trim() && !parseCoords(this.coords()) ? 'Escribe latitud y longitud, p. ej. 14.5986, -90.5094.' : null;
  }

  protected generalError(): string | null {
    const e = this.error();
    return e && !e.field('name') && !e.field('lat') ? e.detail : null;
  }

  protected async save(): Promise<void> {
    if (this.coordsError()) return;
    const at = parseCoords(this.coords());
    const text = (v: string) => v.trim() || null;
    const draft: BuildingDraft = {
      name: this.name().trim(),
      zone: text(this.zone()),
      address: text(this.address()),
      notes: text(this.notes()),
      lat: at?.lat ?? null,
      lng: at?.lng ?? null,
    };
    this.saving.set(true);
    this.error.set(null);
    try {
      const b = this.current();
      if (b) await this.api.updateBuilding(b.id, { ...draft, is_active: this.active() });
      else await this.api.createBuilding(draft);
      this.toast.success(b ? 'Edificio actualizado.' : `Edificio ${draft.name} creado.`);
      this.editing.set(false);
      this.changed.emit();
    } catch (e) {
      this.error.set(toApiError(e));
    } finally {
      this.saving.set(false);
    }
  }

  protected async remove(b: Building): Promise<void> {
    const ok = await this.confirm.ask({
      title: `¿Borrar ${b.name}?`,
      message: 'No tiene unidades. El cambio queda en la bitácora.',
      confirmLabel: 'Borrar edificio',
      tone: 'danger',
    });
    if (!ok) return;
    try {
      await this.api.removeBuilding(b.id);
      this.toast.success('Edificio borrado.');
      this.editing.set(false);
      this.changed.emit();
    } catch (e) {
      this.toast.error(toApiError(e).detail);
    }
  }

  private fill(b: Building | null): void {
    this.current.set(b);
    this.error.set(null);
    this.name.set(b?.name ?? '');
    this.zone.set(b?.zone ?? '');
    this.coords.set(b ? coordsText(b.lat, b.lng) : '');
    this.address.set(b?.address ?? '');
    this.notes.set(b?.notes ?? '');
    this.active.set(b?.is_active ?? true);
    this.editing.set(true);
  }
}
