import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { IconComponent } from '../../atoms/icon/icon.component';
import { LANG, LANGS, tr } from '../../../core/i18n/i18n';
import { LanguageService } from '../../../core/i18n/language.service';

/**
 * Molécula · cambio de idioma. Muestra los otros idiomas, cada uno escrito en
 * su propia lengua ("English"), para que se reconozca sin entender la página.
 * Un clic lo cambia y recarga en la misma pantalla.
 */
@Component({
  selector: 'app-lang-switch',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconComponent],
  template: `
    @for (l of others; track l.code) {
      <button
        type="button"
        class="press flex h-10 items-center gap-1.5 whitespace-nowrap rounded-field px-2.5 text-[13.5px] font-bold text-primary hover:bg-primary/[0.06]"
        [attr.lang]="l.code"
        [attr.title]="tr('Cambiar idioma')"
        (click)="language.choose(l.code)"
      >
        <app-icon name="globe" [size]="17" class="text-text-secondary" /> {{ l.label }}
      </button>
    }
  `,
  styles: `:host { display: inline-flex; align-items: center; }`,
})
export class LangSwitchComponent {
  protected readonly tr = tr;
  protected readonly language = inject(LanguageService);
  protected readonly others = LANGS.filter((l) => l.code !== LANG);
}
