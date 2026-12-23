import { ChangeDetectionStrategy, Component, DestroyRef, computed, effect, inject, input, linkedSignal } from '@angular/core';
import { ARGOS_PALETTE, BrandColor, BrandPalette, brandProblem, fixBrandColor, normalizeHex, samePalette } from '../../../../core/brand/brand';
import { BrandService } from '../../../../core/brand/brand.service';
import { ToastService } from '../../../../core/services/toast.service';
import { BadgeComponent } from '../../../../shared/atoms/badge/badge.component';
import { ButtonComponent } from '../../../../shared/atoms/button/button.component';
import { InkIconComponent } from '../../../../shared/atoms/ink-icon/ink-icon.component';
import { TenantMarkComponent } from '../../../../shared/atoms/tenant-mark/tenant-mark.component';
import { CompanyLockupComponent } from '../../../../shared/molecules/company-lockup/company-lockup.component';
import { CompanySettings, LogoKind } from '../../services/settings-api.service';
import { SettingsStore } from '../../store/settings.store';

const LOGO_TYPES = ['image/png', 'image/jpeg', 'image/webp'];
const LOGO_MAX = 2 * 1024 * 1024;

const COLORS: readonly { readonly key: BrandColor; readonly label: string; readonly use: string }[] = [
  { key: 'primary', label: 'Principal', use: 'Títulos, textos fuertes e íconos' },
  { key: 'action', label: 'Botones', use: 'Botón principal y enlaces' },
  { key: 'accent', label: 'Acento', use: 'Indicadores, selección y gráficos' },
  { key: 'background', label: 'Fondo', use: 'Detrás de las tarjetas' },
];

/**
 * Pestaña Marca de Configuración: los dos logos y los cuatro colores de la
 * empresa. Los colores se prueban en todo el panel antes de guardar; al salir
 * sin guardar vuelven los que había. Los que no se leen no se pueden guardar,
 * pero se ofrece el tono más cercano que sí.
 */
@Component({
  selector: 'app-company-brand',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [BadgeComponent, ButtonComponent, InkIconComponent, TenantMarkComponent, CompanyLockupComponent],
  template: `
    <div class="grid grid-cols-1 gap-5 xl:grid-cols-[1fr_440px]">
      <div class="space-y-5">
        <section class="rounded-card border border-border-card bg-surface p-6 shadow-e1">
          <h2 class="font-display text-[18px] font-semibold tracking-display text-primary">Logos</h2>
          <div class="mt-5 grid grid-cols-1 gap-6 md:grid-cols-2">
            @for (l of logos(); track l.kind) {
              <div>
                <div class="flex h-[112px] items-center justify-center rounded-tile border border-border-card bg-background px-5">
                  @if (uploading(l.kind) !== null) {
                    <span class="tabular text-[14px] font-bold text-primary">{{ uploading(l.kind) }}%</span>
                  } @else if (l.kind === 'logo') {
                    <app-tenant-mark [name]="company().name" [logo]="l.url" [size]="72" />
                  } @else if (l.url) {
                    <img [src]="l.url" alt="Logo horizontal de {{ company().name }}" class="max-h-[60px] max-w-full object-contain" />
                  } @else {
                    <span class="text-[12.5px] text-text-secondary">Sin logo horizontal</span>
                  }
                </div>
                <div class="mt-3 text-[13.5px] font-bold text-primary">{{ l.label }}</div>
                <p class="text-[12px] text-text-secondary">{{ l.hint }}</p>
                <div class="mt-2 flex items-center gap-4">
                  <label class="upload cursor-pointer rounded-sm text-[12.5px] font-bold text-action hover:opacity-80" [class.pointer-events-none]="busy()" [class.opacity-55]="busy()">
                    {{ l.url ? 'Cambiar' : 'Subir' }}
                    <input type="file" accept="image/png,image/jpeg,image/webp" class="sr-only" [attr.aria-label]="(l.url ? 'Cambiar ' : 'Subir ') + l.label.toLowerCase()" [disabled]="busy()" (change)="pick(l.kind, $event)" />
                  </label>
                  @if (l.url) {
                    <button type="button" class="text-[12.5px] font-bold text-text-secondary hover:text-danger" [attr.aria-label]="'Quitar ' + l.label.toLowerCase()" [disabled]="busy()" (click)="store.removeLogo(l.kind)">Quitar</button>
                  }
                </div>
              </div>
            }
          </div>
        </section>

        <form class="rounded-card border border-border-card bg-surface p-6 shadow-e1" novalidate (submit)="$event.preventDefault(); save()">
          <h2 class="font-display text-[18px] font-semibold tracking-display text-primary">Colores</h2>
          <div class="mt-3 divide-y divide-divider">
            @for (c of colors; track c.key) {
              @let issue = problems()[c.key];
              <div class="flex flex-wrap items-center gap-x-4 gap-y-2 py-3.5">
                <input type="color" class="swatch" [value]="swatch(c.key)" [attr.aria-label]="'Elegir color: ' + c.label" (input)="set(c.key, $any($event.target).value)" />
                <div class="min-w-0 flex-1 basis-[150px]">
                  <div class="text-[13.5px] font-bold text-primary">{{ c.label }}</div>
                  <div class="text-[12px] text-text-secondary">{{ c.use }}</div>
                </div>
                <input
                  type="text"
                  class="field-native hex"
                  maxlength="7"
                  spellcheck="false"
                  autocomplete="off"
                  [value]="draft()[c.key]"
                  [attr.aria-label]="'Código de color: ' + c.label"
                  [attr.aria-invalid]="!!issue"
                  [attr.aria-describedby]="issue ? 'brand-' + c.key : null"
                  (input)="set(c.key, $any($event.target).value)"
                />
                @if (issue) {
                  <p [id]="'brand-' + c.key" class="basis-full text-[12px] text-danger" role="alert">
                    {{ issue }}
                    @if (fixable(c.key); as better) {
                      <button type="button" class="ml-1 font-bold underline underline-offset-2" (click)="set(c.key, better)">Usar {{ better }}</button>
                    }
                  </p>
                }
              </div>
            }
          </div>
          <div class="mt-4 flex flex-col-reverse gap-2 [&_button]:w-full sm:flex-row sm:items-center sm:justify-end sm:[&_button]:w-auto">
            @if (company().brand && !dirty()) {
              <app-button variant="ghost" class="sm:mr-auto" [disabled]="busy()" (pressed)="store.savePalette(null)">Volver a los colores de ARGOS</app-button>
            }
            @if (dirty()) {
              <app-button variant="ghost" [disabled]="busy()" (pressed)="reset()">Descartar</app-button>
            }
            <app-button variant="primary" type="submit" [disabled]="!canSave()" [loading]="dirty() && busy()">Guardar colores</app-button>
          </div>
        </form>
      </div>

      <section class="overflow-hidden rounded-card border border-border-card bg-background shadow-e1 xl:sticky xl:top-[84px] xl:self-start" aria-label="Vista previa">
        <div class="flex h-[60px] items-center border-b border-border-card bg-surface px-5">
          <app-company-lockup [name]="company().name" [wordmark]="company().wordmark_url" [mark]="company().logo_url" [always]="true" />
        </div>
        <div class="p-5">
          <div class="font-display text-[22px] font-semibold tracking-display text-primary">Buenos días</div>
          <div class="mt-4 rounded-card bg-surface p-5 shadow-e1">
            <div class="flex items-center gap-4">
              <app-ink-icon name="broom" [size]="44" />
              <div class="min-w-0 flex-1">
                <div class="font-display text-[30px] font-semibold leading-none text-primary">8 <span class="text-[15px] text-text-secondary">de 12</span></div>
                <div class="mt-1 text-[12.5px] text-text-body">limpiezas terminadas</div>
              </div>
              <app-badge tone="success">A tiempo</app-badge>
            </div>
            <div class="mt-4 h-2 overflow-hidden rounded-pill bg-track"><div class="h-full w-2/3 rounded-pill bg-secondary"></div></div>
          </div>
          <div class="mt-5 flex flex-wrap items-center gap-3" inert>
            <app-button variant="primary">Nueva tarea</app-button>
            <app-button variant="secondary">Reportar</app-button>
            <app-button variant="link">Ver todas</app-button>
          </div>
        </div>
      </section>
    </div>
  `,
  styles: `
    .swatch { width: 44px; height: 44px; flex: none; padding: 0; border: 0; border-radius: 10px; background: none; cursor: pointer; }
    .swatch::-webkit-color-swatch-wrapper { padding: 0; }
    .swatch::-webkit-color-swatch { border: 0; border-radius: 10px; box-shadow: inset 0 0 0 1px rgb(0 0 0 / 0.12); }
    .swatch::-moz-color-swatch { border: 0; border-radius: 10px; box-shadow: inset 0 0 0 1px rgb(0 0 0 / 0.12); }
    .hex { width: 104px; font-family: var(--font-mono); text-transform: uppercase; }
    .upload:focus-within { outline: 2px solid var(--color-secondary); outline-offset: 3px; }
  `,
})
export class CompanyBrandComponent {
  protected readonly store = inject(SettingsStore);
  private readonly brand = inject(BrandService);
  private readonly toast = inject(ToastService);

  readonly company = input.required<CompanySettings>();

  protected readonly colors = COLORS;
  protected readonly busy = computed(() => this.store.busy() === 'brand');
  protected readonly logos = computed(() => [
    { kind: 'wordmark' as const, label: 'Logo horizontal', hint: 'Va en la barra de arriba. Mejor en PNG con fondo transparente.', url: this.company().wordmark_url },
    { kind: 'logo' as const, label: 'Logo cuadrado', hint: 'Va en el selector de empresa y en las invitaciones.', url: this.company().logo_url },
  ]);

  private readonly saved = computed(() => this.company().brand ?? ARGOS_PALETTE);
  /** Lo que se está escribiendo; puede tener códigos a medias. */
  protected readonly draft = linkedSignal<Readonly<Record<BrandColor, string>>>(() => this.saved());
  /** La paleta escrita, o null mientras algún código esté incompleto. */
  private readonly palette = computed<BrandPalette | null>(() => {
    const d = this.draft();
    const [primary, accent, action, background] = [d.primary, d.accent, d.action, d.background].map(normalizeHex);
    return primary && accent && action && background ? { primary, accent, action, background } : null;
  });
  protected readonly problems = computed(() => {
    const out: Partial<Record<BrandColor, string>> = {};
    for (const { key } of COLORS) {
      const hex = normalizeHex(this.draft()[key]);
      const issue = hex ? brandProblem(key, hex) : 'Escribe el color completo, por ejemplo #12304E.';
      if (issue) out[key] = issue;
    }
    return out;
  });
  protected readonly dirty = computed(() => {
    const p = this.palette();
    return !p || !samePalette(p, this.saved());
  });
  protected readonly canSave = computed(() => this.dirty() && !this.busy() && !Object.keys(this.problems()).length);

  constructor() {
    effect(() => {
      const p = this.palette();
      if (p) this.brand.preview(this.dirty() ? p : undefined);
    });
    inject(DestroyRef).onDestroy(() => this.brand.preview(undefined));
  }

  protected set(key: BrandColor, value: string): void {
    this.draft.update((d) => ({ ...d, [key]: value }));
  }

  protected reset(): void {
    this.draft.set(this.saved());
  }

  protected save(): void {
    const p = this.palette();
    if (p && this.canSave()) void this.store.savePalette(p);
  }

  protected swatch(key: BrandColor): string {
    return (normalizeHex(this.draft()[key]) ?? this.saved()[key]).toLowerCase();
  }

  /** El tono más cercano que sí se lee, si el código está completo. */
  protected fixable(key: BrandColor): string | null {
    const hex = normalizeHex(this.draft()[key]);
    return hex ? fixBrandColor(key, hex) : null;
  }

  protected uploading(kind: LogoKind): number | null {
    const p = this.store.progress();
    return p?.kind === kind ? p.pct : null;
  }

  protected pick(kind: LogoKind, e: Event): void {
    const input = e.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    if (!LOGO_TYPES.includes(file.type)) this.toast.error('Sube el logo en PNG, JPG o WebP.');
    else if (file.size > LOGO_MAX) this.toast.error('El logo debe pesar menos de 2 MB.');
    else void this.store.uploadLogo(kind, file);
  }
}
