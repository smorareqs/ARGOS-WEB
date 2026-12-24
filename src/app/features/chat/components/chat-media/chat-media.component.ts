import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import { ChatAttachment } from '../../models/chat.model';
import { IconComponent } from '../../../../shared/atoms/icon/icon.component';
import { tr } from '../../../../core/i18n/i18n';

/**
 * Fotos y videos de un mensaje (fase07.md §4.6): una sola pieza ocupa el
 * ancho de la burbuja; varias van en cuadrícula de dos, con "+N" si pasan de
 * cuatro. Tocar una abre el visor.
 */
@Component({
  selector: 'app-chat-media',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconComponent],
  template: `
    <div class="grid gap-1" [class.grid-cols-2]="items().length > 1">
      @for (a of shown(); track a.file_id; let i = $index) {
        <button type="button" class="tile" [class.is-solo]="items().length === 1" (click)="open.emit(i)" [attr.aria-label]="(a.kind === 'video' ? tr('Ver video ') : tr('Ver foto ')) + a.name">
          @if (a.kind === 'image') {
            <img [src]="a.url" [alt]="a.name" loading="lazy" decoding="async" />
          } @else {
            <video [src]="a.url" preload="metadata" muted playsinline></video>
            <span class="play"><app-icon name="play" [size]="18" /></span>
          }
          @if (i === 3 && items().length > 4) { <span class="more">+{{ items().length - 4 }}</span> }
        </button>
      }
    </div>
  `,
  styles: `
    .tile { position: relative; display: block; overflow: hidden; aspect-ratio: 1; border-radius: 10px; background: rgb(var(--primary-rgb) / 0.08); }
    .tile.is-solo { aspect-ratio: 4 / 3; max-height: 320px; }
    .tile img, .tile video { display: block; width: 100%; height: 100%; object-fit: cover; }
    .tile.is-solo img, .tile.is-solo video { max-height: 320px; }
    .play { position: absolute; inset: 0; margin: auto; display: flex; width: 40px; height: 40px; align-items: center; justify-content: center; border-radius: 99px; color: #fff; background: rgba(0, 30, 36, 0.55); }
    .more { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; font-size: 20px; font-weight: 700; color: #fff; background: rgba(0, 30, 36, 0.55); }
  `,
})
export class ChatMediaComponent {
  protected readonly tr = tr;
  readonly items = input.required<readonly ChatAttachment[]>();
  readonly open = output<number>();
  protected readonly shown = computed(() => this.items().slice(0, 4));
}

/** Visor a pantalla completa de las fotos y videos de un mensaje. */
@Component({
  selector: 'app-media-viewer',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconComponent],
  host: { '(document:keydown)': 'key($event)' },
  template: `
    @let a = current();
    <div class="fixed inset-0 z-[80] flex flex-col bg-[rgba(0,22,26,0.92)]" role="dialog" aria-modal="true" [attr.aria-label]="a.name">
      <div class="flex items-center gap-3 px-4 py-3 text-[12.5px] text-white/80">
        <span class="min-w-0 flex-1 truncate">{{ a.name }} · {{ size(a.size_bytes) }}@if (items().length > 1) { {{ tr('· {0} de {1}', index() + 1, items().length) }} }</span>
        <a class="vbtn" [href]="a.url" target="_blank" rel="noopener" [attr.download]="a.name" [attr.aria-label]="tr('Abrir original')"><app-icon name="arrow-up-right" [size]="18" /></a>
        <button type="button" class="vbtn" (click)="closed.emit()" [attr.aria-label]="tr('Cerrar')"><app-icon name="x" [size]="20" /></button>
      </div>
      <div class="relative flex min-h-0 flex-1 items-center justify-center px-4 pb-6">
        @if (a.kind === 'image') {
          <img class="max-h-full max-w-full rounded-[8px] object-contain" [src]="a.url" [alt]="a.name" />
        } @else {
          <video class="max-h-full max-w-full rounded-[8px]" [src]="a.url" controls autoplay playsinline></video>
        }
        @if (items().length > 1) {
          <button type="button" class="vbtn nav left-3" (click)="step(-1)" [attr.aria-label]="tr('Anterior')"><app-icon name="chevron-left" [size]="22" /></button>
          <button type="button" class="vbtn nav right-3" (click)="step(1)" [attr.aria-label]="tr('Siguiente')"><app-icon name="chevron-right" [size]="22" /></button>
        }
      </div>
    </div>
  `,
  styles: `
    .vbtn { display: inline-flex; width: 40px; height: 40px; align-items: center; justify-content: center; border-radius: 99px; color: #fff; background: rgba(255, 255, 255, 0.1); }
    .vbtn:hover { background: rgba(255, 255, 255, 0.2); }
    .vbtn.nav { position: absolute; top: 50%; transform: translateY(-50%); }
  `,
})
export class MediaViewerComponent {
  protected readonly tr = tr;
  readonly items = input.required<readonly ChatAttachment[]>();
  readonly start = input<number>(0);
  readonly closed = output<void>();

  private readonly offset = signal(0);
  protected readonly index = computed(() => {
    const n = this.items().length;
    return (((this.start() + this.offset()) % n) + n) % n;
  });
  protected readonly current = computed(() => this.items()[this.index()]);

  protected step(n: number): void {
    this.offset.update((o) => o + n);
  }
  protected key(e: KeyboardEvent): void {
    if (e.key === 'Escape') this.closed.emit();
    else if (e.key === 'ArrowRight') this.step(1);
    else if (e.key === 'ArrowLeft') this.step(-1);
  }
  protected size(b: number): string {
    return b >= 1024 * 1024 ? `${(b / 1024 / 1024).toFixed(1)} ${tr('MB')}` : `${Math.max(1, Math.round(b / 1024))} ${tr('KB')}`;
  }
}
