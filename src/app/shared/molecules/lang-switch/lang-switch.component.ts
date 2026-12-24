import { ChangeDetectionStrategy, Component, inject, input, signal } from '@angular/core';
import { IconComponent } from '../../atoms/icon/icon.component';
import { MenuComponent } from '../menu/menu.component';
import { LANG, LANGS, tr } from '../../../core/i18n/i18n';
import { LanguageService } from '../../../core/i18n/language.service';

/**
 * Molécula · cambio de idioma. Un botón con el idioma en uso abre la lista, con
 * cada uno escrito en su propia lengua ("English", "Français") para que se
 * reconozca sin entender la página. Al elegir, recarga en la misma pantalla.
 */
@Component({
  selector: 'app-lang-switch',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconComponent, MenuComponent],
  template: `
    <app-menu [(open)]="open" [align]="align()">
      <button
        trigger
        type="button"
        class="press flex h-10 items-center gap-1.5 whitespace-nowrap rounded-field px-2.5 text-[13.5px] font-bold text-primary hover:bg-primary/[0.06]"
        aria-haspopup="menu"
        [attr.aria-expanded]="open()"
        [attr.aria-label]="tr('Cambiar idioma') + ': ' + current.label"
      >
        <app-icon name="globe" [size]="17" class="text-text-secondary" /> {{ current.label }}
        <app-icon name="chevron-down" [size]="14" class="text-text-secondary" />
      </button>
      @for (l of languages; track l.code) {
        <button
          type="button"
          class="menu-item"
          role="menuitemradio"
          [attr.lang]="l.code"
          [attr.aria-checked]="l === current"
          (click)="language.choose(l.code)"
        >
          <span class="flex-1" [class.font-bold]="l === current">{{ l.label }}</span>
          @if (l === current) {
            <app-icon name="check" [size]="16" class="text-secondary" />
          }
        </button>
      }
    </app-menu>
  `,
  styles: `:host { display: inline-flex; align-items: center; }`,
})
export class LangSwitchComponent {
  protected readonly tr = tr;
  protected readonly language = inject(LanguageService);
  protected readonly languages = LANGS;
  protected readonly current = LANGS.find((l) => l.code === LANG)!;
  protected readonly open = signal(false);
  /** Lado del botón al que se pega la lista. */
  readonly align = input<'start' | 'end'>('end');
}
