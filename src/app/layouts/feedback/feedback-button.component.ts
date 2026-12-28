import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, computed, inject, signal, viewChild } from '@angular/core';
import { ActivityEntry, ActivityRecorder, clean } from '../../core/activity/activity-recorder';
import { toApiError } from '../../core/http/api-error';
import { FilesApi } from '../../core/http/files-api';
import { ApiClient } from '../../core/http/http-api';
import { ToastService } from '../../core/services/toast.service';
import { tr } from '../../core/i18n/i18n';
import { ButtonComponent } from '../../shared/atoms/button/button.component';
import { DoneMarkComponent } from '../../shared/atoms/done-mark/done-mark.component';
import { IconComponent } from '../../shared/atoms/icon/icon.component';
import { InkIconComponent } from '../../shared/atoms/ink-icon/ink-icon.component';
import { InputComponent } from '../../shared/atoms/input/input.component';
import { SpinnerComponent } from '../../shared/atoms/spinner/spinner.component';
import { FormFieldComponent } from '../../shared/molecules/form-field/form-field.component';
import { Frozen, develop, freeze } from './snapshot';

const MAX_BYTES = 8 * 1024 * 1024;

/** Dónde estaba la persona cuando tocó el botón. */
interface Place {
  readonly route: string;
  readonly screen: string;
  readonly viewport: string;
  readonly at: string;
  readonly activity: readonly ActivityEntry[];
}

/**
 * Botón de sugerencias (2026-12-27). Flota en la esquina de todas las pantallas de
 * una empresa con `feedback_enabled`, también sobre los paneles y diálogos. La
 * persona escribe un título y qué pasó; la captura, la pantalla y lo último que
 * hizo se juntan solos. Cae en `/plataforma/sugerencias`.
 *
 * La pantalla se copia al apoyar el dedo, no al soltarlo: con el clic se cierran
 * los menús abiertos y ya no saldrían en la captura.
 */
@Component({
  selector: 'app-feedback-button',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ButtonComponent, DoneMarkComponent, IconComponent, InkIconComponent, InputComponent, SpinnerComponent, FormFieldComponent],
  host: { 'data-feedback': '', '(keydown.escape)': 'escape($event)' },
  template: `
    @if (open()) {
      <section class="sheet" role="dialog" [attr.aria-label]="tr('Sugerencias')" animate.enter="sheet-in" animate.leave="sheet-out">
        <header class="flex items-center gap-3 bg-primary px-5 py-4 text-white">
          <app-ink-icon name="mailbox" [size]="38" class="on-dark ink-in" />
          <div class="min-w-0 flex-1">
            <h2 class="text-[17px] font-semibold leading-tight tracking-display">{{ sent() ? tr('Ya nos llegó') : tr('¿Qué mejorarías?') }}</h2>
            <p class="mt-0.5 text-[12.5px] leading-snug text-white/75">{{ sent() ? tr('La lee el equipo de ARGOS.') : tr('Una idea o algo que falló. Lo lee el equipo de ARGOS.') }}</p>
          </div>
          <button type="button" class="press flex h-9 w-9 shrink-0 items-center justify-center self-start rounded-field text-white/80 hover:bg-white/10 hover:text-white" [attr.aria-label]="tr('Cerrar sugerencias')" (click)="close()">
            <app-icon name="x" [size]="18" />
          </button>
        </header>

        @if (sent()) {
          <div class="flex flex-col items-center px-6 pb-6 pt-7 text-center" role="status">
            <app-done-mark [size]="52" [draw]="true" />
            <p class="mt-4 text-[14px] leading-relaxed text-text-body">{{ tr('Gracias. Con lo que mandaste podemos ver qué pasó y arreglarlo.') }}</p>
            <div class="mt-5 flex flex-wrap justify-center gap-2.5">
              <app-button variant="tertiary" (pressed)="again()">{{ tr('Escribir otra') }}</app-button>
              <app-button variant="secondary" (pressed)="close()">{{ tr('Listo') }}</app-button>
            </div>
          </div>
        } @else {
          <form novalidate class="flex min-h-0 flex-col" (submit)="send($event)">
            <div class="flex min-h-0 flex-col gap-4 overflow-y-auto px-5 pb-4 pt-4">
              <app-form-field [label]="tr('Título')" for="fb-title" [error]="tried() && !title().trim() ? tr('Ponle un título corto.') : null">
                <app-input inputId="fb-title" [compact]="true" [maxlength]="120" autocomplete="off" [placeholder]="tr('Ej. No me deja guardar la tarea')" [invalid]="tried() && !title().trim()" [value]="title()" (valueChange)="title.set($event)" />
              </app-form-field>
              <app-form-field [label]="tr('Descripción')" for="fb-text" [error]="tried() && !text().trim() ? tr('Cuéntanos qué pasó o qué cambiarías.') : null">
                <textarea id="fb-text" #area rows="4" maxlength="4000" class="field-native" [attr.aria-invalid]="(tried() && !text().trim()) || null" [placeholder]="tr('Qué querías hacer, qué pasó y qué esperabas.')" [value]="text()" (input)="text.set(area.value)"></textarea>
              </app-form-field>

              <div>
                @switch (shot()) {
                  @case ('taking') {
                    <div class="flex h-[116px] items-center justify-center gap-2.5 rounded-tile bg-background text-[12.5px] text-text-body"><app-spinner [size]="16" /> {{ tr('Tomando la captura…') }}</div>
                  }
                  @case ('ready') {
                    <figure class="shot">
                      <img [src]="preview()" [alt]="tr('Captura de la pantalla donde estás')" />
                      <button type="button" class="press drop" (click)="shot.set('removed')"><app-icon name="x" [size]="14" /> {{ tr('Quitar') }}</button>
                    </figure>
                  }
                  @case ('removed') {
                    <div class="flex flex-wrap items-center justify-between gap-2 rounded-tile bg-background px-3.5 py-3 text-[12.5px] text-text-body">
                      {{ tr('Se manda sin captura.') }}
                      <button type="button" class="link-action" (click)="shot.set('ready')">{{ tr('Volver a ponerla') }}</button>
                    </div>
                  }
                  @case ('failed') {
                    <div class="flex flex-wrap items-center justify-between gap-2 rounded-tile bg-background px-3.5 py-3 text-[12.5px] text-text-body">
                      <span class="min-w-0 flex-1">{{ imageError() ?? tr('No se pudo tomar la captura. Tu mensaje se manda igual.') }}</span>
                      <button type="button" class="link-action" (click)="picker.click()">{{ tr('Agregar una imagen') }}</button>
                    </div>
                  }
                }
                <input #picker type="file" class="hidden" accept="image/png,image/jpeg,image/webp" [attr.aria-label]="tr('Agregar una imagen')" (change)="pick(picker)" />
                <p class="mt-2 text-[12px] leading-snug text-text-secondary">{{ note() }}</p>
              </div>
              @if (error(); as e) {
                <p class="rounded-field bg-danger-soft px-3.5 py-2.5 text-[12.5px] text-danger" role="alert">{{ e }}</p>
              }
            </div>
            <div class="border-t border-divider px-5 py-3.5">
              <app-button type="submit" [full]="true" [loading]="sending()">{{ tr('Enviar') }}</app-button>
            </div>
          </form>
        }
      </section>
    }
    <button
      #launch
      type="button"
      class="launch press group"
      [class.is-open]="open()"
      [class.is-raised]="toasts.toasts().length > 0"
      [attr.aria-expanded]="open()"
      [attr.aria-label]="tr('Sugerencias')"
      (pointerdown)="look()"
      (click)="toggle($event)"
    >
      <app-ink-icon name="mailbox" [size]="28" />
      <span class="hidden sm:inline">{{ tr('Sugerencias') }}</span>
    </button>
  `,
  styles: `
    .launch, .sheet { position: fixed; z-index: 85; left: 16px; font-family: var(--font-sans); }
    .launch { bottom: calc(16px + env(safe-area-inset-bottom)); display: flex; align-items: center; gap: 9px; height: 48px; padding: 0 10px;
      border-radius: var(--radius-field); background: var(--color-surface); box-shadow: var(--shadow-e3); font-size: 13.5px; font-weight: 700;
      color: var(--color-primary); animation: argos-fade var(--dur-slow) both; transition: bottom var(--spring-snappy-dur) var(--spring-snappy), box-shadow var(--dur-base); }
    .launch:hover { box-shadow: var(--shadow-e3), 0 0 0 1px rgb(var(--primary-rgb) / 0.18); }
    .sheet { bottom: calc(76px + env(safe-area-inset-bottom)); display: flex; flex-direction: column; width: 380px; max-height: min(720px, calc(100dvh - 96px));
      overflow: hidden; border-radius: var(--radius-sheet); background: var(--color-surface); box-shadow: var(--shadow-e3); transform-origin: 24px 100%; }
    .shot { position: relative; margin: 0; overflow: hidden; border-radius: var(--radius-tile); background: var(--color-background); box-shadow: inset 0 0 0 1px rgb(var(--primary-rgb) / 0.1); }
    .shot img { display: block; width: 100%; max-height: 184px; object-fit: contain; }
    .drop { position: absolute; right: 8px; top: 8px; display: flex; align-items: center; gap: 5px; height: 30px; padding: 0 10px; border-radius: var(--radius-sm);
      background: var(--color-surface); box-shadow: var(--shadow-e2); font-size: 12px; font-weight: 700; color: var(--color-primary); }
    .sheet-in { animation: sheet-in var(--spring-standard-dur) var(--spring-standard) both; }
    .sheet-out { animation: sheet-in 160ms var(--ease-exit) reverse both; }
    @keyframes sheet-in { from { opacity: 0; transform: translateY(14px) scale(0.97); } }
    @media (min-width: 640px) { .launch { left: 24px; bottom: 24px; height: 44px; padding: 0 14px 0 9px; } .sheet { left: 24px; bottom: 80px; } }
    @media (max-width: 639px) {
      .sheet { left: 0; right: 0; bottom: 0; width: auto; max-height: 92dvh; border-radius: var(--radius-sheet) var(--radius-sheet) 0 0; padding-bottom: env(safe-area-inset-bottom); }
      .launch.is-open { visibility: hidden; }
      .launch.is-raised { bottom: calc(88px + env(safe-area-inset-bottom)); }
    }
    @media (prefers-reduced-motion: reduce) { .sheet-in, .sheet-out, .launch { animation: none; transition: none; } }
  `,
})
export class FeedbackButtonComponent {
  protected readonly tr = tr;
  private readonly http = inject(ApiClient);
  private readonly files = inject(FilesApi);
  private readonly recorder = inject(ActivityRecorder);
  protected readonly toasts = inject(ToastService);
  private readonly launch = viewChild<ElementRef<HTMLButtonElement>>('launch');

  protected readonly open = signal(false);
  protected readonly sent = signal(false);
  protected readonly title = signal('');
  protected readonly text = signal('');
  protected readonly tried = signal(false);
  protected readonly sending = signal(false);
  protected readonly error = signal<string | null>(null);

  protected readonly shot = signal<'taking' | 'ready' | 'removed' | 'failed'>('taking');
  protected readonly imageError = signal<string | null>(null);
  protected readonly preview = signal('');
  protected readonly note = computed(() =>
    this.shot() === 'taking' || this.shot() === 'ready'
      ? tr('También va en qué pantalla estás y lo último que hiciste. Las claves y los códigos de acceso salen tapados.')
      : tr('También va en qué pantalla estás y lo último que hiciste.'),
  );

  private place: Place | null = null;
  private copy: Frozen | null = null;
  private file: File | null = null;
  /** La captura en camino; si se vuelve a tocar el botón, manda la nueva. */
  private developing: Promise<void> = Promise.resolve();
  private turn = 0;

  constructor() {
    inject(DestroyRef).onDestroy(() => this.setPreview(null));
  }

  /** Copia la pantalla antes de que el clic cierre algo. */
  protected look(): void {
    if (this.open()) return;
    this.place = whereAmI(this.recorder);
    try {
      this.copy = freeze();
    } catch {
      this.copy = null;
    }
  }

  protected toggle(e: MouseEvent): void {
    if (this.open()) {
      this.close();
      return;
    }
    // Con el teclado no hay pointerdown (detail 0).
    if (e.detail === 0 || !this.place) this.look();
    if (this.sent()) this.reset();
    this.open.set(true);
    this.developing = this.take(this.copy);
    this.copy = null;
    setTimeout(() => document.getElementById('fb-title')?.focus({ preventScroll: true }), 60);
  }

  /** Cerrar no borra lo escrito: quien vuelve a abrir sigue donde iba. */
  protected close(): void {
    this.open.set(false);
    if (!this.sending()) this.place = null;
    this.launch()?.nativeElement.focus({ preventScroll: true });
  }

  /** Escape cierra esto y no el panel que haya debajo. */
  protected escape(e: Event): void {
    if (!this.open()) return;
    e.stopPropagation();
    this.close();
  }

  protected again(): void {
    this.reset();
    this.shot.set('failed');
    this.imageError.set(tr('Puedes agregar una imagen si ayuda.'));
    this.place = whereAmI(this.recorder);
    setTimeout(() => document.getElementById('fb-title')?.focus(), 60);
  }

  protected pick(input: HTMLInputElement): void {
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    if (!/^image\/(png|jpeg|webp)$/.test(file.type)) this.imageError.set(tr('Elige una imagen JPG, PNG o WebP.'));
    else if (file.size > MAX_BYTES) this.imageError.set(tr('Esa imagen pesa más de 8 MB. Elige otra.'));
    else this.setFile(file);
  }

  protected async send(e: Event): Promise<void> {
    e.preventDefault();
    if (this.sending()) return;
    this.tried.set(true);
    if (!this.title().trim() || !this.text().trim()) {
      document.getElementById(this.title().trim() ? 'fb-text' : 'fb-title')?.focus();
      return;
    }
    const place = this.place ?? whereAmI(this.recorder);
    this.sending.set(true);
    this.error.set(null);
    try {
      await this.developing;
      const activity = [...place.activity, ...this.recorder.recent().filter((a) => a.at > place.at)];
      const shot = await this.upload();
      await this.http.post('/feedback', {
        title: this.title().trim(),
        description: this.text().trim(),
        platform: 'web',
        route: place.route,
        screen: place.screen,
        viewport: place.viewport,
        app_version: build(),
        screenshot_file_id: shot ?? undefined,
        activity,
      });
      this.sent.set(true);
      if (!this.open()) this.toasts.success(tr('Ya nos llegó tu sugerencia. Gracias.'));
    } catch (err) {
      this.error.set(toApiError(err).detail);
      if (!this.open()) this.toasts.error(toApiError(err).detail);
    } finally {
      this.sending.set(false);
    }
  }

  /** Sin captura también sirve: si no sube, el mensaje sale igual. */
  private async upload(): Promise<string | null> {
    if (this.shot() !== 'ready' || !this.file) return null;
    try {
      return await this.files.upload(this.file, { module: 'feedback', kind: 'screenshot' });
    } catch {
      return null;
    }
  }

  private async take(copy: Frozen | null): Promise<void> {
    const turn = ++this.turn;
    this.shot.set('taking');
    this.imageError.set(null);
    const file = copy && (await develop(copy));
    if (turn !== this.turn) return;
    if (file && file.size <= MAX_BYTES) this.setFile(file);
    else this.shot.set('failed');
  }

  private setFile(file: File): void {
    this.file = file;
    this.setPreview(file);
    this.imageError.set(null);
    this.shot.set('ready');
  }

  private setPreview(file: File | null): void {
    if (this.preview()) URL.revokeObjectURL(this.preview());
    this.preview.set(file ? URL.createObjectURL(file) : '');
  }

  private reset(): void {
    this.sent.set(false);
    this.title.set('');
    this.text.set('');
    this.tried.set(false);
    this.error.set(null);
    this.file = null;
    this.setPreview(null);
  }
}

function whereAmI(recorder: ActivityRecorder): Place {
  const dialog = Array.from(document.querySelectorAll('[role=dialog], [role=alertdialog]')).filter((d) => !d.closest('[data-feedback]')).at(-1);
  const parts = [
    document.title.replace(/ · ARGOS$/, ''),
    document.querySelector('main h1')?.textContent,
    dialog && (dialog.getAttribute('aria-label') || dialog.querySelector('h1, h2, h3')?.textContent),
  ].map((p) => (p ?? '').replace(/\s+/g, ' ').trim());
  return {
    route: clean(location.pathname + location.search),
    screen: [...new Set(parts.filter(Boolean))].join(' · '),
    viewport: `${window.innerWidth}x${window.innerHeight}`,
    at: new Date().toISOString(),
    activity: recorder.recent(),
  };
}

/** Versión publicada: la huella del archivo principal. */
function build(): string {
  const main = document.querySelector<HTMLScriptElement>('script[src*="main-"]')?.src ?? '';
  return /main-([\w-]+)\.js/.exec(main)?.[1] ?? 'dev';
}
