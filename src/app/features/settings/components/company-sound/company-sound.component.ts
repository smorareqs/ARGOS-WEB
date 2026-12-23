import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, input } from '@angular/core';
import { CheckboxComponent } from '../../../../shared/atoms/checkbox/checkbox.component';
import { SettingSectionComponent } from '../../../../shared/molecules/setting-section/setting-section.component';
import { CompanySettings, SoundKey } from '../../services/settings-api.service';
import { SettingsStore } from '../../store/settings.store';

const SOUNDS: readonly { readonly key: SoundKey; readonly label: string; readonly hint: string; readonly file: boolean }[] = [
  { key: 'argos', label: 'ARGOS', hint: 'El sonido propio de la app', file: true },
  { key: 'brisa', label: 'Brisa', hint: 'Suave, sube poco a poco', file: true },
  { key: 'campana', label: 'Campana', hint: 'Una campanada clara', file: true },
  { key: 'gota', label: 'Gota', hint: 'Corto y discreto', file: true },
  { key: 'system', label: 'El del teléfono', hint: 'El que cada persona tenga en su teléfono', file: false },
  { key: 'silent', label: 'Sin sonido', hint: 'El aviso aparece, pero no suena', file: false },
];

/** Pestaña Avisos: el sonido de la app. Elegir uno lo hace sonar y lo guarda. */
@Component({
  selector: 'app-company-sound',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CheckboxComponent, SettingSectionComponent],
  template: `
    <app-setting-section title="Sonido de los avisos" hint="Cómo suena la app en el teléfono cuando llega una tarea o una alerta.">
      <div role="radiogroup" aria-label="Sonido de los avisos" class="grid max-w-[640px] gap-2 sm:grid-cols-2">
        @for (s of sounds; track s.key) {
          <button type="button" role="radio" class="sound" [attr.aria-checked]="s.key === company().notification_sound" [class.is-on]="s.key === company().notification_sound" [disabled]="busy()" (click)="pick(s.key, s.file)">
            <b class="block text-[14px] text-primary">{{ s.label }}</b>
            <span class="block text-[13px] text-text-body">{{ s.hint }}</span>
          </button>
        }
      </div>
      <div class="mt-5">
        <app-checkbox [checked]="company().notification_sound_personal" [disabled]="busy()" (checkedChange)="allowPersonal($event)">Cada persona puede elegir el suyo en la app</app-checkbox>
      </div>
    </app-setting-section>
  `,
  styles: `
    :host { display: block; max-width: 1440px; }
    .sound { padding: 12px 16px; border: 1px solid var(--color-border-card); border-radius: 10px; background: var(--color-surface); text-align: left; }
    .sound:hover:not(:disabled) { border-color: rgb(var(--primary-rgb) / 0.35); }
    .sound.is-on { border-color: var(--color-primary); box-shadow: inset 0 0 0 1px var(--color-primary); }
  `,
})
export class CompanySoundComponent {
  private readonly store = inject(SettingsStore);
  private playing: HTMLAudioElement | null = null;

  readonly company = input.required<CompanySettings>();

  protected readonly sounds = SOUNDS;
  protected readonly busy = computed(() => this.store.busy() === 'company');

  constructor() {
    inject(DestroyRef).onDestroy(() => this.playing?.pause());
  }

  protected pick(key: SoundKey, file: boolean): void {
    this.playing?.pause();
    if (file) {
      this.playing = new Audio(`sounds/${key}.wav`);
      void this.playing.play().catch(() => undefined);
    }
    if (key !== this.company().notification_sound) void this.store.saveCompany({ notification_sound: key });
  }

  protected allowPersonal(on: boolean): void {
    void this.store.saveCompany({ notification_sound_personal: on });
  }
}
