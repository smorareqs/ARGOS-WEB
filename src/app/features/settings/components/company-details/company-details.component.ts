import { ChangeDetectionStrategy, Component, ElementRef, computed, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ARGOS_PALETTE } from '../../../../core/brand/brand';
import { ButtonComponent } from '../../../../shared/atoms/button/button.component';
import { InkIconComponent } from '../../../../shared/atoms/ink-icon/ink-icon.component';
import { InputComponent } from '../../../../shared/atoms/input/input.component';
import { SelectComponent, SelectOption } from '../../../../shared/atoms/select/select.component';
import { TenantMarkComponent } from '../../../../shared/atoms/tenant-mark/tenant-mark.component';
import { FormFieldComponent } from '../../../../shared/molecules/form-field/form-field.component';
import { CompanyFields, changedFields } from '../../models/company';
import { CompanySettings } from '../../services/settings-api.service';
import { SettingsStore } from '../../store/settings.store';
import { tr } from '../../../../core/i18n/i18n';

type RowKey = 'name' | 'legal' | 'region';

const TIMEZONES: SelectOption[] = [
  { value: 'America/Guatemala', label: tr('Guatemala (UTC−6)') },
  { value: 'America/El_Salvador', label: tr('El Salvador (UTC−6)') },
  { value: 'America/Tegucigalpa', label: tr('Honduras (UTC−6)') },
  { value: 'America/Costa_Rica', label: tr('Costa Rica (UTC−6)') },
  { value: 'America/Mexico_City', label: tr('Ciudad de México (UTC−6)') },
  { value: 'America/Panama', label: tr('Panamá (UTC−5)') },
];
const CURRENCIES: SelectOption[] = [
  { value: 'GTQ', label: tr('Quetzal (Q)') },
  { value: 'USD', label: tr('Dólar (US$)') },
];
const labelOf = (options: readonly SelectOption[], value: string) => options.find((o) => o.value === value)?.label ?? value;

/** Datos de la empresa por filas: se lee el valor y cada fila se edita sola. */
@Component({
  selector: 'app-company-details',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, ButtonComponent, InkIconComponent, InputComponent, SelectComponent, TenantMarkComponent, FormFieldComponent],
  template: `
    <dl>
      @for (r of rows(); track r.key) {
        <div class="row group">
          <app-ink-icon [name]="r.ink" [size]="36" />
          @if (editing() === r.key) {
            <dt class="sr-only">{{ r.label }}</dt>
            <dd class="min-w-0 flex-1">
              <form novalidate (submit)="$event.preventDefault(); save()" (keydown.escape)="editing.set(null)">
                @switch (r.key) {
                  @case ('name') {
                    <app-form-field [label]="tr('Nombre')" for="cd-name" [error]="error('name')"><app-input inputId="cd-name" [compact]="true" [maxlength]="128" [(value)]="fName" /></app-form-field>
                  }
                  @case ('legal') {
                    <div class="grid gap-4 sm:grid-cols-[1fr_180px]">
                      <app-form-field [label]="tr('Razón social')" for="cd-legal" [error]="error('legal_name')"><app-input inputId="cd-legal" [compact]="true" [maxlength]="255" [(value)]="fLegal" /></app-form-field>
                      <app-form-field [label]="tr('NIT')" for="cd-nit" [error]="error('nit')"><app-input inputId="cd-nit" [compact]="true" [mono]="true" [(value)]="fNit" /></app-form-field>
                    </div>
                  }
                  @case ('region') {
                    <div class="grid gap-4 sm:grid-cols-2">
                      <app-form-field [label]="tr('Zona horaria')" for="cd-tz" [error]="error('timezone')"><app-select selectId="cd-tz" [compact]="true" [options]="timezones()" [(value)]="fTz" [ariaLabel]="tr('Zona horaria')" /></app-form-field>
                      <app-form-field [label]="tr('Moneda')" for="cd-cur" [error]="error('currency')"><app-select selectId="cd-cur" [compact]="true" [options]="currencies" [(value)]="fCurrency" [ariaLabel]="tr('Moneda')" /></app-form-field>
                    </div>
                  }
                }
                <div class="mt-4 flex gap-2">
                  <app-button size="sm" type="submit" [disabled]="fName().trim().length < 2" [loading]="store.busy() === 'company'">{{ tr('Guardar') }}</app-button>
                  <app-button size="sm" variant="ghost" (pressed)="editing.set(null)">{{ tr('Cancelar') }}</app-button>
                </div>
              </form>
            </dd>
          } @else {
            <div class="min-w-0 flex-1">
              <dt class="text-[13px] text-text-body">{{ r.label }}</dt>
              <dd class="text-[16px] leading-snug" [class]="r.value ? 'font-semibold text-primary' : 'text-text-secondary'">
                {{ r.value || tr('Sin agregar') }}
                @if (r.note) { <span class="mt-0.5 block text-[12.5px] font-normal text-text-body">{{ r.note }}</span> }
              </dd>
            </div>
            @if (canEdit()) {
              <button type="button" class="link-action" [attr.aria-label]="(r.value ? tr('Editar ') : tr('Agregar ')) + r.label.toLowerCase()" (click)="edit(r.key)">{{ r.value ? tr('Editar') : tr('Agregar') }}</button>
            }
          }
        </div>
      }
      <div class="row group">
        <app-tenant-mark [name]="company().name" [logo]="company().logo_url" [size]="34" />
        <div class="min-w-0 flex-1">
          <dt class="text-[13px] text-text-body">{{ tr('Logo y colores') }}</dt>
          <dd class="mt-1.5 flex h-[18px] max-w-[220px] overflow-hidden rounded-xs" aria-hidden="true">
            @for (c of palette(); track $index) { <i class="flex-1" [style.background]="c"></i> }
          </dd>
        </div>
        @if (canEdit()) { <a class="link-action" routerLink="/configuracion" [queryParams]="{ tab: 'marca' }" [attr.aria-label]="tr('Cambiar logo y colores')">{{ tr('Cambiar') }}</a> }
      </div>
    </dl>
  `,
  styles: `
    :host { display: block; }
    .row { display: flex; align-items: center; gap: 18px; min-height: 78px; padding: 14px 0; border-top: 1px solid rgb(var(--primary-rgb) / 0.16); }
    .row:has(form) { align-items: flex-start; }
    .row:last-child { border-bottom: 1px solid rgb(var(--primary-rgb) / 0.16); }
  `,
})
export class CompanyDetailsComponent {
  protected readonly tr = tr;
  protected readonly store = inject(SettingsStore);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  readonly company = input.required<CompanySettings>();
  readonly canEdit = input<boolean>(false);

  protected readonly currencies = CURRENCIES;
  protected readonly editing = signal<RowKey | null>(null);
  protected readonly fName = signal('');
  protected readonly fLegal = signal('');
  protected readonly fNit = signal('');
  protected readonly fTz = signal('');
  protected readonly fCurrency = signal('');

  protected readonly rows = computed(() => {
    const c = this.company();
    return [
      { key: 'name' as const, ink: 'house' as const, label: tr('Nombre'), value: c.name, note: null },
      { key: 'legal' as const, ink: 'receipt' as const, label: tr('Razón social y NIT'), value: [c.legal_name, c.nit].filter(Boolean).join(' · '), note: legalNote(c) },
      { key: 'region' as const, ink: 'globe' as const, label: tr('Zona horaria y moneda'), value: `${labelOf(TIMEZONES, c.timezone)} · ${labelOf(CURRENCIES, c.currency)}`, note: null },
    ];
  });
  /** La zona guardada puede no estar en la lista: se conserva como opción. */
  protected readonly timezones = computed(() => {
    const tz = this.company().timezone;
    return TIMEZONES.some((o) => o.value === tz) ? TIMEZONES : [...TIMEZONES, { value: tz, label: tz }];
  });

  protected readonly palette = computed(() => {
    const p = this.company().brand ?? ARGOS_PALETTE;
    return [p.primary, p.action, p.accent];
  });

  protected error(field: string): string | null {
    return this.store.saveError()?.field(field) ?? null;
  }

  protected edit(key: RowKey): void {
    const c = this.company();
    this.fName.set(c.name);
    this.fLegal.set(c.legal_name);
    this.fNit.set(c.nit);
    this.fTz.set(c.timezone);
    this.fCurrency.set(c.currency);
    this.store.clearErrors();
    this.editing.set(key);
    setTimeout(() => this.host.nativeElement.querySelector<HTMLElement>('form input, form select')?.focus());
  }

  protected async save(): Promise<void> {
    const fields: Record<RowKey, CompanyFields> = {
      name: { name: this.fName().trim() },
      legal: { legal_name: this.fLegal().trim(), nit: this.fNit().trim() },
      region: { timezone: this.fTz(), currency: this.fCurrency() },
    };
    const key = this.editing();
    if (!key || this.fName().trim().length < 2) return;
    const changes = changedFields(this.company(), fields[key]);
    if (!Object.keys(changes).length || (await this.store.saveCompany(changes))) this.editing.set(null);
  }
}

function legalNote(c: CompanySettings): string | null {
  if (c.legal_name && c.nit) return null;
  if (c.legal_name || c.nit) return tr('Falta {0} para tus facturas de ARGOS.', c.nit ? tr('la razón social') : tr('el NIT'));
  return tr('Salen en las facturas que te emite ARGOS.');
}
