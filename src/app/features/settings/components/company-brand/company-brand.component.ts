import { ChangeDetectionStrategy, Component, DestroyRef, computed, effect, inject, input, linkedSignal } from '@angular/core';
import { ARGOS_PALETTE, BrandColor, BrandPalette, brandProblem, fixBrandColor, normalizeHex, samePalette } from '../../../../core/brand/brand';
import { BrandService } from '../../../../core/brand/brand.service';
import { ToastService } from '../../../../core/services/toast.service';
import { BadgeComponent } from '../../../../shared/atoms/badge/badge.component';
import { ButtonComponent } from '../../../../shared/atoms/button/button.component';
import { IconComponent } from '../../../../shared/atoms/icon/icon.component';
import { InkIconComponent } from '../../../../shared/atoms/ink-icon/ink-icon.component';
import { TenantMarkComponent } from '../../../../shared/atoms/tenant-mark/tenant-mark.component';
import { CompanyLockupComponent } from '../../../../shared/molecules/company-lockup/company-lockup.component';
import { CompanySettings, LogoKind } from '../../services/settings-api.service';
import { SettingsStore } from '../../store/settings.store';
import { tr } from '../../../../core/i18n/i18n';

const LOGO_TYPES = ['image/png', 'image/jpeg', 'image/webp'];
const LOGO_MAX = 2 * 1024 * 1024;

const COLORS: readonly { readonly key: BrandColor; readonly label: string; readonly use: string }[] = [
  { key: 'primary', label: tr('Principal'), use: tr('Títulos, textos fuertes e íconos') },
  { key: 'action', label: tr('Botones'), use: tr('Botón principal y enlaces') },
  { key: 'accent', label: tr('Acento'), use: tr('Indicadores, selección y gráficos') },
  { key: 'background', label: tr('Fondo'), use: tr('Detrás de las tarjetas') },
];

/**
 * Pestaña Marca de Configuración: manda la vista previa con los cuatro colores
 * al lado; los dos logos van debajo. Los colores se prueban en todo el panel antes de guardar; al salir
 * sin guardar vuelven los que había. Los que no se leen no se pueden guardar,
 * pero se ofrece el tono más cercano que sí.
 */
@Component({
  selector: 'app-company-brand',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [BadgeComponent, ButtonComponent, IconComponent, InkIconComponent, TenantMarkComponent, CompanyLockupComponent],
  template: `
    <section class="box surface-lead" [attr.aria-label]="tr('Colores')">
      <div class="preview" [attr.aria-label]="tr('Vista previa')" role="img" inert>
        <div class="flex h-[58px] items-center gap-4 border-b border-border-card bg-surface px-5">
          <app-icon name="menu" [size]="19" class="text-primary" />
          <app-company-lockup [name]="company().name" [wordmark]="company().wordmark_url" [mark]="company().logo_url" [always]="true" />
        </div>
        <div class="max-w-[1200px] px-5 py-6 sm:px-8 sm:py-8">
          <div class="font-display text-[24px] font-semibold tracking-display text-primary">{{ tr('Buenos días') }}</div>
          <div class="mt-5 rounded-card bg-surface p-5 shadow-e1 sm:p-6">
            <div class="flex items-center gap-4">
              <app-ink-icon name="broom" [size]="48" />
              <div class="min-w-0 flex-1">
                <div class="font-display text-[34px] font-bold leading-none text-primary">8 <span class="text-[15px] font-semibold text-text-secondary">{{ tr('de 12') }}</span></div>
                <div class="mt-1.5 text-[13px] text-text-body">{{ tr('limpiezas terminadas') }}</div>
              </div>
              <app-badge tone="success">{{ tr('A tiempo') }}</app-badge>
            </div>
            <div class="mt-5 flex h-2.5 overflow-hidden rounded-pill bg-track"><i class="w-1/2 bg-primary"></i><i class="w-1/6 bg-secondary"></i></div>
            <div class="mt-5 flex flex-wrap gap-x-8 gap-y-2 border-t border-divider pt-4">
              @for (m of sample; track m.ink) {
                <span class="flex items-center gap-2.5 text-[13px] text-text-body"><app-ink-icon [name]="m.ink" [size]="30" /><b class="text-[18px] text-primary">{{ m.n }}</b> {{ m.label }}</span>
              }
            </div>
          </div>
          <div class="mt-6 flex flex-wrap items-center gap-3">
            <app-button variant="primary">{{ tr('Nueva tarea') }}</app-button>
            <app-button variant="secondary">{{ tr('Reportar') }}</app-button>
            <app-button variant="link">{{ tr('Ver todas') }}</app-button>
          </div>
        </div>
      </div>

      <form class="flex flex-col p-5 sm:p-7" novalidate (submit)="$event.preventDefault(); save()">
        <h2 class="section-title">{{ tr('Colores') }}</h2>
        <p class="mt-1 text-[13px] text-text-body">{{ tr('Al moverlos, todo el panel los prueba. Nadie más los ve hasta que guardes.') }}</p>
        <div class="mt-4">
          @for (c of colors; track c.key) {
            @let issue = problems()[c.key];
            <div class="color">
              <input type="color" class="swatch" [value]="swatch(c.key)" [attr.aria-label]="tr('Elegir color: {0}', c.label)" (input)="set(c.key, $any($event.target).value)" />
              <div class="min-w-0 flex-1">
                <div class="text-[14px] font-bold text-primary">{{ c.label }}</div>
                <div class="text-[12.5px] text-text-body">{{ c.use }}</div>
              </div>
              <input
                type="text"
                class="hex"
                maxlength="7"
                spellcheck="false"
                autocomplete="off"
                [value]="draft()[c.key]"
                [attr.aria-label]="tr('Código de color: {0}', c.label)"
                [attr.aria-invalid]="!!issue"
                [attr.aria-describedby]="issue ? 'brand-' + c.key : null"
                (input)="set(c.key, $any($event.target).value)"
              />
              @if (issue) {
                <p [id]="'brand-' + c.key" class="basis-full text-[12.5px] text-danger" role="alert">
                  {{ issue }}
                  @if (fixable(c.key); as better) {
                    <button type="button" class="ml-1 font-bold underline underline-offset-2" (click)="set(c.key, better)">{{ tr('Usar {0}', better) }}</button>
                  }
                </p>
              }
            </div>
          }
        </div>
        <div class="mt-auto flex min-h-[68px] items-center gap-2 pt-6 max-lg:empty:hidden">
          @if (dirty()) {
            <app-button type="submit" [disabled]="!canSave()" [loading]="busy()">{{ tr('Guardar colores') }}</app-button>
            <app-button variant="ghost" [disabled]="busy()" (pressed)="reset()">{{ tr('Descartar') }}</app-button>
          } @else if (company().brand) {
            <button type="button" class="link-action is-quiet" [disabled]="busy()" (click)="store.savePalette(null)">{{ tr('Volver a los colores de ARGOS') }}</button>
          }
        </div>
      </form>
    </section>

    <section class="logos on-dark" [attr.aria-label]="tr('Logos')">
      <header>
        <h2 class="section-title">{{ tr('Logos') }}</h2>
        <p class="mt-1.5 text-[14px] text-white/85">{{ tr('PNG, JPG o WebP de hasta 2 MB. Junto al tuyo va “Con tecnología de ARGOS”.') }}</p>
      </header>
      <ul>
        @for (l of logos(); track l.kind) {
          <li>
            <span class="plate">
              @if (uploading(l.kind) !== null) {
                <span class="tabular text-[20px] font-bold text-primary">{{ uploading(l.kind) }}%</span>
              } @else if (l.kind === 'logo') {
                <app-tenant-mark [name]="company().name" [logo]="l.url" [size]="88" />
              } @else if (l.url) {
                <img [src]="l.url" [alt]="tr('Logo horizontal de {0}', company().name)" class="max-h-[72px] max-w-full object-contain" />
              } @else {
                <span class="text-[13px] text-text-body">{{ tr('Sin logo') }}</span>
              }
            </span>
            <span class="flex flex-wrap items-center gap-x-5 gap-y-3">
              <span class="min-w-0 flex-1 basis-[180px]">
                <b class="block text-[16px] font-bold">{{ l.label }}</b>
                <span class="mt-0.5 block text-[13px] text-white/80">{{ l.hint }}</span>
              </span>
              <span class="flex items-center gap-2">
                @if (l.url) {
                  <button type="button" class="lead-action is-ghost" [attr.aria-label]="tr('Quitar {0}', l.label.toLowerCase())" [disabled]="busy()" (click)="store.removeLogo(l.kind)">{{ tr('Quitar') }}</button>
                }
                <label class="lead-action upload cursor-pointer" [class.pointer-events-none]="busy()" [class.opacity-55]="busy()">
                  <app-icon name="upload" [size]="15" /> {{ l.url ? tr('Cambiar') : tr('Subir') }}
                  <input type="file" accept="image/png,image/jpeg,image/webp" class="sr-only" [attr.aria-label]="(l.url ? tr('Cambiar ') : tr('Subir ')) + l.label.toLowerCase()" [disabled]="busy()" (change)="pick(l.kind, $event)" />
                </label>
              </span>
            </span>
          </li>
        }
      </ul>
    </section>
  `,
  styles: `
    :host { display: block; }
    .box { display: grid; overflow: hidden; border-radius: var(--radius-hero); }
    @media (min-width: 1024px) { .box { grid-template-columns: minmax(0, 1fr) 392px; } }
    .preview { background: var(--color-background); box-shadow: inset 0 0 0 1px var(--color-border-card); }
    .color { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 14px; padding: 12px 0; border-bottom: 1px solid var(--color-divider); }
    .color:last-child { border-bottom: 0; }
    .swatch { width: 44px; height: 44px; flex: none; padding: 0; border: 0; border-radius: 10px; background: none; cursor: pointer; }
    .swatch::-webkit-color-swatch-wrapper { padding: 0; }
    .swatch::-webkit-color-swatch { border: 0; border-radius: 10px; box-shadow: inset 0 0 0 1px rgb(0 0 0 / 0.12); }
    .swatch::-moz-color-swatch { border: 0; border-radius: 10px; box-shadow: inset 0 0 0 1px rgb(0 0 0 / 0.12); }
    .hex { width: 88px; height: 34px; border-radius: 6px; background: var(--color-surface-soft); box-shadow: inset 0 0 0 1px var(--color-border-field); text-align: center;
      font-family: var(--font-mono); font-size: 13px; text-transform: uppercase; color: var(--color-primary); }
    .hex:focus { outline: 2px solid var(--color-secondary); outline-offset: 1px; }
    .hex[aria-invalid='true'] { box-shadow: inset 0 0 0 1px var(--color-danger); }
    .logos { margin-top: 28px; padding: 28px 20px; border-radius: var(--radius-hero); background: var(--color-primary); color: #fff; }
    .logos .section-title { color: #fff; }
    .logos ul { display: grid; gap: 28px; margin-top: 24px; }
    .logos li { display: flex; min-width: 0; flex-direction: column; gap: 18px; }
    @media (min-width: 768px) { .logos { padding: clamp(28px, 2.6vw, 52px) clamp(28px, 2.8vw, 56px); } .logos ul { grid-template-columns: minmax(0, 7fr) minmax(0, 5fr); gap: 32px; } }
    .plate { display: flex; height: clamp(164px, 13vw, 260px); align-items: center; justify-content: center; padding: 0 24px; border-radius: 10px; background: var(--color-surface); }
    .upload:focus-within { outline: 2px solid var(--color-secondary); outline-offset: 3px; }
  `,
})
export class CompanyBrandComponent {
  protected readonly tr = tr;
  protected readonly store = inject(SettingsStore);
  private readonly brand = inject(BrandService);
  private readonly toast = inject(ToastService);

  readonly company = input.required<CompanySettings>();

  protected readonly colors = COLORS;
  /** Cifras de adorno de la vista previa. */
  protected readonly sample = [
    { ink: 'suitcase', n: 3, label: tr('llegadas') },
    { ink: 'wrench', n: 2, label: tr('incidencias') },
    { ink: 'people', n: 4, label: tr('en campo') },
  ] as const;
  protected readonly busy = computed(() => this.store.busy() === 'brand');
  protected readonly logos = computed(() => [
    { kind: 'wordmark' as const, label: tr('Logo horizontal'), hint: tr('En la barra de arriba. Mejor en PNG con fondo transparente.'), url: this.company().wordmark_url },
    { kind: 'logo' as const, label: tr('Logo cuadrado'), hint: tr('En el selector de empresa y en las invitaciones.'), url: this.company().logo_url },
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
      const issue = hex ? brandProblem(key, hex) : tr('Escribe el color completo, por ejemplo #12304E.');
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
    if (!LOGO_TYPES.includes(file.type)) this.toast.error(tr('Sube el logo en PNG, JPG o WebP.'));
    else if (file.size > LOGO_MAX) this.toast.error(tr('El logo debe pesar menos de 2 MB.'));
    else void this.store.uploadLogo(kind, file);
  }
}
