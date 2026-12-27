import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

export type FlagCode = 'gt' | 'us' | 'ca';

/** Doce puntas: la hoja del archivo de dominio público de la bandera de Canadá. */
const LEAF =
  'M4890 4430l-45-863a95 95 0 0 1 111-98l859 151-116-320a65 65 0 0 1 20-73l941-762-212-99a65 65 0 0 1-34-79l186-572-542 115a65 65 0 0 1-73-38l-105-247-423 454a65 65 0 0 1-111-57l204-1052-327 189a65 65 0 0 1-91-27l-332-652-332 652a65 65 0 0 1-91 27l-327-189 204 1052a65 65 0 0 1-111 57l-423-454-105 247a65 65 0 0 1-73 38l-542-115 186 572a65 65 0 0 1-34 79l-212 99 941 762a65 65 0 0 1 20 73l-116 320 859-151a95 95 0 0 1 111 98l-45 863z';

/**
 * Átomo · bandera de país, dibujada (los emojis de banderas no se ven en
 * Windows). Acompaña a un nombre escrito, así que va oculta para lectores de
 * pantalla. Los tres países donde se vende ARGOS; sus idiomas usan las mismas:
 * español de Guatemala, inglés de Estados Unidos y francés de Canadá.
 */
@Component({
  selector: 'app-flag',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { 'aria-hidden': 'true' },
  template: `
    <svg viewBox="0 0 60 40" [attr.width]="width()" [attr.height]="height()">
      @switch (code()) {
        @case ('gt') {
          <path d="M0 0h60v40H0z" fill="#fff" />
          <path d="M0 0h20v40H0zM40 0h20v40H40z" fill="#4997d0" />
          <path d="M25 14.5a7.4 7.4 0 1 0 10 0" fill="none" stroke="#5f8b3d" stroke-width="2.1" stroke-linecap="round" />
          <path d="M26.6 18.2h6.8v6h-6.8z" fill="#f1e3bd" stroke="#b99a55" stroke-width=".6" />
          <path d="M31.8 12.4c-1.9-.5-3.4.7-3.3 2.6.1 2 1.7 3 3 4.4 1.4 1.5 2 3.7 1.3 6.6 2-3.7 1.5-6.7.2-8.7-.8-1.2-1.2-2.6-.3-3.9z" fill="#178a4b" />
          <path d="M29.3 15.5c.2 1.3 1.2 2.2 2.2 3.2.5-1.3.2-2.7-.9-3.6z" fill="#c8372d" />
        }
        @case ('us') {
          <path d="M0 0h60v40H0z" fill="#fff" />
          <path d="M0 1.54h60M0 7.69h60M0 13.85h60M0 20h60M0 26.15h60M0 32.31h60M0 38.46h60" stroke="#b22234" stroke-width="3.08" />
          <path d="M0 0h26v21.54H0z" fill="#3c3b6e" />
          <path d="M2.5 2.5h21.1M2.5 6.7h21.1M2.5 10.9h21.1M2.5 15.1h21.1M2.5 19.3h21.1" stroke="#fff" stroke-width="1.7" stroke-linecap="round" stroke-dasharray="0 4.2" />
          <path d="M4.6 4.6h17M4.6 8.8h17M4.6 13h17M4.6 17.2h17" stroke="#fff" stroke-width="1.7" stroke-linecap="round" stroke-dasharray="0 4.2" />
        }
        @case ('ca') {
          <path d="M0 0h60v40H0z" fill="#fff" />
          <path d="M0 0h15v40H0zM45 0h15v40H45z" fill="#d52b1e" />
          <path [attr.d]="leaf" transform="translate(30 20) scale(.0066) translate(-4800 -2420)" fill="#d52b1e" />
        }
      }
    </svg>
  `,
  styles: `
    :host { display: inline-flex; flex: none; overflow: hidden; border-radius: 3px; box-shadow: 0 0 0 1px rgb(0 29 35 / 0.14); }
    svg { display: block; }
  `,
})
export class FlagComponent {
  readonly code = input.required<FlagCode>();
  /** Ancho en px; el alto sale de la proporción 3:2. */
  readonly width = input<number>(21);

  protected readonly leaf = LEAF;
  protected readonly height = computed(() => Math.round((this.width() * 2) / 3));
}
