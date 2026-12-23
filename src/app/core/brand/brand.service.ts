import { DOCUMENT, DestroyRef, Injectable, Injector, computed, effect, inject, signal } from '@angular/core';
import { SessionStore } from '../store/session.store';
import { ARGOS_PALETTE, BrandPalette, channels } from './brand';

/** Variables que cambia la marca; el resto de tonos sale de ellas en el CSS. */
const VARS: Readonly<Record<keyof BrandPalette, string>> = {
  primary: '--color-primary',
  accent: '--color-secondary',
  action: '--color-action',
  background: '--color-background',
};

/**
 * Pinta el panel con los colores de la empresa activa. Solo vive mientras está
 * el layout del panel (`start`): el acceso, la landing y la administración de
 * ARGOS siempre van con los colores de ARGOS.
 */
@Injectable({ providedIn: 'root' })
export class BrandService {
  private readonly session = inject(SessionStore);
  private readonly root = inject(DOCUMENT).documentElement;
  private readonly themeColor = inject(DOCUMENT).querySelector('meta[name="theme-color"]');
  private readonly injector = inject(Injector);

  /** Colores en prueba desde Configuración; undefined = los guardados. */
  private readonly draft = signal<BrandPalette | null | undefined>(undefined);
  readonly palette = computed(() => {
    const draft = this.draft();
    return draft === undefined ? (this.session.tenant()?.brand ?? null) : draft;
  });

  start(destroyRef: DestroyRef): void {
    const painting = effect(() => this.paint(this.palette()), { injector: this.injector, manualCleanup: true });
    destroyRef.onDestroy(() => {
      painting.destroy();
      this.draft.set(undefined);
      this.paint(null);
    });
  }

  /** Muestra una paleta sin guardarla; `undefined` vuelve a la guardada. */
  preview(palette: BrandPalette | null | undefined): void {
    this.draft.set(palette);
  }

  private paint(palette: BrandPalette | null): void {
    const { style } = this.root;
    this.root.toggleAttribute('data-brand', !!palette);
    for (const [key, name] of Object.entries(VARS)) {
      if (palette) style.setProperty(name, palette[key as keyof BrandPalette]);
      else style.removeProperty(name);
    }
    for (const [key, name] of [['primary', '--primary-rgb'], ['accent', '--secondary-rgb']] as const) {
      if (palette) style.setProperty(name, channels(palette[key]).join(' '));
      else style.removeProperty(name);
    }
    this.themeColor?.setAttribute('content', (palette ?? ARGOS_PALETTE).primary);
  }
}
