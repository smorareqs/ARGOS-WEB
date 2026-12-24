import { ChangeDetectionStrategy, Component, ElementRef, computed, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ButtonComponent } from '../../../../shared/atoms/button/button.component';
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
  imports: [RouterLink, ButtonComponent, InputComponent, SelectComponent, TenantMarkComponent, FormFieldComponent],
  template: `
    <dl>
      @for (r of rows(); track r.key) {
        <div class="row">
          <dt>{{ r.label }}</dt>
          @if (editing() === r.key) {
            <dd class="min-w-0 flex-1">
              <form class="pt-2 sm:pt-0" novalidate (submit)="$event.preventDefault(); save()" (keydown.escape)="editing.set(null)">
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
            <dd class="min-w-0 flex-1 text-[14px]" [class]="r.value ? 'font-semibold text-primary' : 'text-text-secondary'">
              {{ r.value || tr('Sin agregar') }}
              @if (r.note) { <span class="mt-0.5 block text-[12.5px] font-normal text-text-body">{{ r.note }}</span> }
            </dd>
            @if (canEdit()) {
              <button type="button" class="link-action" [attr.aria-label]="(r.value ? tr('Editar ') : tr('Agregar ')) + r.label.toLowerCase()" (click)="edit(r.key)">{{ r.value ? tr('Editar') : tr('Agregar') }}</button>
            }
          }
        </div>
      }
      <div class="row">
        <dt>{{ tr('Logo y colores') }}</dt>
        <dd class="flex flex-1 items-center gap-3">
          <app-tenant-mark [name]="company().name" [logo]="company().logo_url" [size]="36" />
          <span class="flex" aria-hidden="true">
            @for (c of palette(); track $index) { <i class="chip" [style.background]="c"></i> }
          </span>
        </dd>
        @if (canEdit()) { <a class="link-action" routerLink="/configuracion" [queryParams]="{ tab: 'marca' }" [attr.aria-label]="tr('Cambiar logo y colores')">{{ tr('Cambiar') }}</a> }
      </div>
    </dl>
  `,
  styles: `
    :host { display: block; margin-top: -14px; }
    .row { display: flex; flex-wrap: wrap; align-items: baseline; gap: 4px 20px; padding: 15px 0; border-bottom: 1px solid var(--color-border-card); }
    .row:last-child { border-bottom: 0; padding-bottom: 0; align-items: center; }
    dt { flex: none; width: 100%; font-size: 13.5px; color: var(--color-text-body); }
    @media (min-width: 640px) { dt { width: 176px; } }
    .chip { width: 22px; height: 22px; margin-left: -6px; border-radius: 50%; box-shadow: 0 0 0 2px var(--color-background), inset 0 0 0 1px rgb(0 0 0 / 0.1); }
    .chip:first-child { margin-left: 0; }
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
      { key: 'name' as const, label: tr('Nombre'), value: c.name, note: null },
      { key: 'legal' as const, label: tr('Razón social y NIT'), value: [c.legal_name, c.nit].filter(Boolean).join(' · '), note: legalNote(c) },
      { key: 'region' as const, label: tr('Zona horaria y moneda'), value: `${labelOf(TIMEZONES, c.timezone)} · ${labelOf(CURRENCIES, c.currency)}`, note: null },
    ];
  });
  /** La zona guardada puede no estar en la lista: se conserva como opción. */
  protected readonly timezones = computed(() => {
    const tz = this.company().timezone;
    return TIMEZONES.some((o) => o.value === tz) ? TIMEZONES : [...TIMEZONES, { value: tz, label: tz }];
  });
  protected readonly palette = computed(() => {
    const b = this.company().brand;
    return b ? [b.primary, b.action, b.accent] : ['var(--color-primary)', 'var(--color-action)', 'var(--color-secondary)'];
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
