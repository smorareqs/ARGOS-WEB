import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, computed, effect, inject, input, signal, untracked, viewChild } from '@angular/core';
import { DatePipe, NgTemplateOutlet } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { ChatApi } from '../../services/chat-api.service';
import { CHAT_FILES, ChatAttachment, ChatMessage, ChatPerson, Conversation, ConversationKind, DEFAULT_REPLIES, attachmentProblem, dayLabel } from '../../models/chat.model';
import { ChatMediaComponent, MediaViewerComponent } from '../../components/chat-media/chat-media.component';
import { toApiError } from '../../../../core/http/api-error';
import { ToastService } from '../../../../core/services/toast.service';
import { SessionStore } from '../../../../core/store/session.store';
import { AvatarComponent } from '../../../../shared/atoms/avatar/avatar.component';
import { BadgeComponent } from '../../../../shared/atoms/badge/badge.component';
import { ButtonComponent } from '../../../../shared/atoms/button/button.component';
import { CheckboxComponent } from '../../../../shared/atoms/checkbox/checkbox.component';
import { IconComponent } from '../../../../shared/atoms/icon/icon.component';
import { InputComponent } from '../../../../shared/atoms/input/input.component';
import { DemoDataNoteComponent } from '../../../../shared/molecules/demo-data-note/demo-data-note.component';
import { EmptyStateComponent } from '../../../../shared/molecules/empty-state/empty-state.component';
import { PageHeaderComponent } from '../../../../shared/molecules/page-header/page-header.component';
import { SegmentedComponent } from '../../../../shared/molecules/segmented/segmented.component';
import { DrawerComponent } from '../../../../shared/organisms/drawer/drawer.component';
import { LOCALE, tr } from '../../../../core/i18n/i18n';

const POLL_MS = 15_000;
const STATUS: Record<string, string> = { pending: tr('Por confirmar'), confirmed: tr('Confirmada'), checked_in: tr('Hospedado'), checked_out: tr('Salió'), cancelled: tr('Cancelada') };

/**
 * Screen · Chat (W-M1): conversaciones internas y con huéspedes a tres
 * columnas (lista con no leídos y búsqueda, conversación y contexto de la
 * reserva). Respuestas rápidas editables. En móvil, lista o conversación.
 */
@Component({
  selector: 'app-chat-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    NgTemplateOutlet,
    DatePipe,
    RouterLink,
    ChatMediaComponent,
    MediaViewerComponent,
    AvatarComponent,
    BadgeComponent,
    ButtonComponent,
    CheckboxComponent,
    IconComponent,
    InputComponent,
    DemoDataNoteComponent,
    EmptyStateComponent,
    PageHeaderComponent,
    SegmentedComponent,
    DrawerComponent,
  ],
  template: `
    <app-page-header [title]="tr('Chat')" [eyebrow]="tr('Operación')" [subtitle]="subtitle()" />
    <app-demo-data-note module="chat" [label]="tr('El chat')" />

    <div class="shell grid grid-cols-1 overflow-hidden rounded-card border border-border-card bg-surface shadow-e1 lg:grid-cols-[320px_1fr] 2xl:grid-cols-[320px_1fr_300px]">
      <!-- Lista -->
      <aside class="min-h-0 flex-col border-divider lg:border-r" [class]="current() ? 'hidden lg:flex' : 'flex'">
        <div class="space-y-3 border-b border-divider p-4">
          <div class="flex items-center gap-2">
            <app-segmented class="flex-1" [options]="kinds()" [value]="kind()" (valueChange)="setKind($event)" [ariaLabel]="tr('Tipo de conversación')" />
            @if (kind() === 'internal' && canInternal()) {
              <app-button variant="icon" size="sm" [ariaLabel]="tr('Nueva conversación')" (pressed)="openNew()"><app-icon name="plus" [size]="16" /></app-button>
            }
          </div>
          <app-input icon="search" [placeholder]="tr('Buscar por nombre o reserva')" [compact]="true" [value]="q()" (valueChange)="q.set($event)" [ariaLabel]="tr('Buscar conversación')" />
        </div>
        <ul class="min-h-0 flex-1 overflow-y-auto">
          @for (c of filtered(); track c.id) {
            <li>
              <button type="button" class="conv flex w-full items-start gap-3 px-4 py-3 text-left" [class.is-on]="c.id === selected()" (click)="open(c.id)">
                <app-avatar [initials]="c.title.slice(0, 1)" [name]="c.title" [size]="38" [tone]="c.kind === 'guest' ? 'secondary' : 'primary'" />
                <div class="min-w-0 flex-1">
                  <div class="flex items-baseline justify-between gap-2">
                    <span class="truncate text-[13.5px] font-bold text-primary">{{ c.title }}</span>
                    <span class="shrink-0 text-[11px] text-text-secondary">{{ when(c.last_message_at) }}</span>
                  </div>
                  @if (c.reservation; as r) { <div class="truncate text-[11.5px] text-text-secondary">{{ r.property_code }} · {{ r.code }}</div> }
                  <div class="flex items-center gap-2">
                    <span class="min-w-0 flex-1 truncate text-[12.5px]" [class]="c.unread ? 'font-bold text-text-body' : 'text-text-secondary'">{{ preview(c) }}</span>
                    @if (c.unread) { <span class="unread tabular" role="img" [attr.aria-label]="c.unread + ' ' + (c.unread === 1 ? tr('mensaje sin leer') : tr('mensajes sin leer'))">{{ c.unread }}</span> }
                  </div>
                </div>
              </button>
            </li>
          } @empty {
            <li class="px-4 py-10 text-center text-[13px] text-text-secondary" [class.max-lg:hidden]="fresh()">{{ list() ? tr('No hay conversaciones aquí.') : tr('Cargando…') }}</li>
            @if (fresh()) { <li class="lg:hidden"><ng-container *ngTemplateOutlet="first" /></li> }
          }
        </ul>
      </aside>

      <!-- Conversacion -->
      <section class="min-h-0 flex-col" [class]="current() ? 'flex' : 'hidden lg:flex'">
        @if (current(); as c) {
          <header class="flex items-center gap-3 border-b border-divider px-4 py-3">
            <app-button class="lg:hidden" variant="icon" size="sm" [ariaLabel]="tr('Volver a la lista')" (pressed)="open(null)"><app-icon name="arrow-left" [size]="16" /></app-button>
            <app-avatar [initials]="c.title.slice(0, 1)" [name]="c.title" [size]="34" [tone]="c.kind === 'guest' ? 'secondary' : 'primary'" />
            <div class="min-w-0 flex-1">
              <div class="truncate text-[14px] font-bold text-primary">{{ c.title }}</div>
              <div class="truncate text-[12px] text-text-secondary">
                @if (c.reservation; as r) { {{ r.property_code }} · {{ asDate(r.check_in_date) | date: 'd MMM' }} – {{ asDate(r.check_out_date) | date: 'd MMM' }} }
                @else { {{ names(c) }} }
              </div>
            </div>
            @if (c.reservation; as r) { <a class="hidden text-[12.5px] font-bold text-action sm:block 2xl:hidden" routerLink="/reservas" [queryParams]="{ ver: r.code }">{{ tr('Ver reserva') }}</a> }
          </header>
          <div #scroller role="log" tabindex="0" [attr.aria-label]="tr('Conversación con {0}', c.title)" class="min-h-0 flex-1 space-y-1 overflow-y-auto bg-surface-soft px-4 py-4">
            @if (messages(); as list) {
              @for (m of list; track m.id; let i = $index) {
                @if (i === 0 || day(list[i - 1].created_at) !== day(m.created_at)) {
                  <div class="py-2 text-center text-[11px] font-bold uppercase tracking-[1px] text-text-secondary">{{ day(m.created_at) }}</div>
                }
                <div class="flex" [class.justify-end]="m.mine">
                  <div class="bubble max-w-[78%]" [class.mine]="m.mine">
                    @if (!m.mine && c.kind === 'internal' && (i === 0 || list[i - 1].sender_id !== m.sender_id)) {
                      <div class="mb-0.5 text-[11px] font-bold text-secondary">{{ m.sender_name }}</div>
                    }
                    @if (m.attachments.length) {
                      <app-chat-media class="mb-1 block min-w-[200px] max-w-[320px]" [items]="m.attachments" (open)="viewer.set({ items: m.attachments, start: $event })" />
                    }
                    @if (m.body) { <div class="whitespace-pre-wrap break-words text-[13.5px] leading-[1.45]">{{ m.body }}</div> }
                    <div class="mt-0.5 text-right text-[10.5px] opacity-70">{{ m.created_at | date: 'HH:mm' }}</div>
                  </div>
                </div>
              } @empty {
                <p class="py-10 text-center text-[12.5px] text-text-secondary">{{ tr('Todavía no hay mensajes. Escribe el primero.') }}</p>
              }
            } @else {
              <div class="skeleton mx-auto h-[120px] w-2/3 !rounded-card"></div>
            }
          </div>
          <footer class="border-t border-divider px-4 py-3">
            <div class="mb-2 flex gap-1.5 overflow-x-auto pb-1">
              @for (r of replies(); track r) {
                <button type="button" class="chip shrink-0" (click)="draft.set(r)">{{ r.length > 42 ? r.slice(0, 40) + '…' : r }}</button>
              }
              <button type="button" class="chip shrink-0 !text-text-secondary" (click)="editing.set(true)"><app-icon name="pencil" [size]="12" /> {{ tr('Editar') }}</button>
            </div>
            @if (pending().length) {
              <ul class="mb-2 flex gap-2 overflow-x-auto pb-1" [attr.aria-label]="tr('Adjuntos por enviar')">
                @for (f of pending(); track f.url; let i = $index) {
                  <li class="thumb">
                    @if (f.video) { <video [src]="f.url" muted preload="metadata"></video><span class="vtag"><app-icon name="play" [size]="10" /></span> } @else { <img [src]="f.url" [alt]="f.file.name" /> }
                    <button type="button" class="drop" (click)="unpickFile(i)" [attr.aria-label]="tr('Quitar {0}', f.file.name)"><app-icon name="x" [size]="12" /></button>
                  </li>
                }
              </ul>
            }
            <form class="flex items-end gap-2" (submit)="$event.preventDefault(); send()">
              <input #picker type="file" class="hidden" [attr.aria-label]="tr('Adjuntar fotos o videos')" multiple [accept]="accept" (change)="pickFiles($any($event.target))" />
              <app-button variant="ghost" [ariaLabel]="tr('Adjuntar fotos o videos')" [disabled]="pending().length >= maxFiles" (pressed)="picker.click()"><app-icon name="camera" [size]="18" /></app-button>
              <textarea class="composer min-h-[44px] flex-1 resize-none rounded-[10px] border border-border-field bg-surface px-3 py-2.5 text-[13.5px] outline-none" rows="1"
                [value]="draft()" (input)="draft.set($any($event.target).value)" (keydown.enter)="enter($event)" (paste)="paste($event)" [placeholder]="tr('Escribe un mensaje')" [attr.aria-label]="tr('Mensaje')"></textarea>
              <app-button type="submit" [loading]="sending()" [disabled]="!draft().trim() && !pending().length" [ariaLabel]="tr('Enviar')"><app-icon name="send" [size]="16" /></app-button>
            </form>
          </footer>
        } @else {
          <div class="flex flex-1 items-center justify-center p-6">
            @if (fresh()) {
              <ng-container *ngTemplateOutlet="first" />
            } @else {
              <app-empty-state ink="chat" [title]="tr('Elige una conversación')" [message]="tr('Los mensajes llegan al instante; los que no has leído van arriba.')" />
            }
          </div>
        }
      </section>

      <!-- Contexto -->
      <aside class="hidden min-h-0 flex-col overflow-y-auto border-l border-divider 2xl:flex">
        @if (current(); as c) {
          @if (c.reservation; as r) {
            <div class="space-y-4 p-5">
              <div class="text-[11px] uppercase tracking-[1.4px] text-text-secondary">{{ tr('Reserva') }}</div>
              <div>
                <div class="font-mono text-[13px] font-bold text-primary">{{ r.code }}</div>
                <app-badge size="sm" [tone]="r.status === 'checked_in' ? 'success' : 'info'">{{ status(r.status) }}</app-badge>
              </div>
              <dl class="space-y-2.5 text-[12.5px]">
                <div><dt class="text-text-secondary">{{ tr('Propiedad') }}</dt><dd class="font-bold text-primary">{{ r.property_code }} · {{ r.property_name }}</dd></div>
                <div><dt class="text-text-secondary">{{ tr('Fechas') }}</dt><dd class="text-text-body">{{ asDate(r.check_in_date) | date: tr("EEE d 'de' MMM") }} → {{ asDate(r.check_out_date) | date: tr("EEE d 'de' MMM") }}</dd></div>
                <div><dt class="text-text-secondary">{{ tr('Huéspedes') }}</dt><dd class="text-text-body">{{ r.guests_count }}</dd></div>
              </dl>
              <div class="flex flex-col gap-2">
                <a class="rounded-[8px] bg-teal-washed px-3 py-2 text-center text-[12.5px] font-bold text-primary" routerLink="/reservas" [queryParams]="{ ver: r.code }">{{ tr('Abrir la reserva') }}</a>
                <a class="rounded-[8px] bg-teal-washed px-3 py-2 text-center text-[12.5px] font-bold text-primary" routerLink="/mantenimiento" [queryParams]="{ nueva: 1 }">{{ tr('Reportar una incidencia') }}</a>
              </div>
            </div>
          } @else {
            <div class="p-5">
              <div class="text-[11px] uppercase tracking-[1.4px] text-text-secondary">{{ tr('Participantes') }}</div>
              <ul class="mt-3 space-y-2.5">
                @for (p of c.participants; track p.id) {
                  <li class="flex items-center gap-2.5"><app-avatar [initials]="p.name.slice(0, 1)" [name]="p.name" [size]="28" /><div><div class="text-[12.5px] font-bold text-primary">{{ p.name }}</div><div class="text-[11px] text-text-secondary">{{ p.role ?? '' }}</div></div></li>
                }
              </ul>
            </div>
          }
        }
      </aside>
    </div>

 <ng-template #first>
      @if (kind() === 'internal') {
        <app-empty-state ink="chat" [title]="tr('Habla con tu equipo aquí')" [message]="tr('Con una persona o con un grupo, con fotos y videos. Cada quien lo recibe en su teléfono.')">
          <app-button variant="primary" (pressed)="openNew()">{{ tr('Escribir a alguien') }}</app-button>
        </app-empty-state>
      } @else {
        <app-empty-state ink="suitcase" [title]="tr('Todavía no te escribe ningún huésped')" [message]="tr('Cuando alguien con reserva te escriba, su conversación aparece aquí.')" />
      }
    </ng-template>

    <app-drawer [open]="editing()" (openChange)="editing.set($event)" [label]="tr('Respuestas rápidas')" [width]="460">
      @if (editing()) {
        <div class="flex h-full flex-col">
          <div class="border-b border-divider px-6 py-5">
            <h2 class="font-display text-[20px] font-semibold text-primary">{{ tr('Respuestas rápidas') }}</h2>
            <p class="mt-1 text-[12.5px] text-text-secondary">{{ tr('Se guardan en este navegador para tu empresa.') }}</p>
          </div>
          <ul class="flex-1 space-y-2 overflow-y-auto px-6 py-5">
            @for (r of replies(); track r; let i = $index) {
              <li class="flex items-start gap-2 rounded-[10px] bg-surface-soft px-3 py-2.5 text-[13px]"><span class="flex-1">{{ r }}</span>
                <app-button variant="icon" size="sm" [ariaLabel]="tr('Quitar {0}', r)" (pressed)="removeReply(i)"><app-icon name="trash" [size]="14" /></app-button></li>
            }
          </ul>
          <form class="flex gap-2 border-t border-divider px-6 py-4" (submit)="$event.preventDefault(); addReply()">
            <app-input class="flex-1" [placeholder]="tr('Nueva respuesta')" [value]="newReply()" (valueChange)="newReply.set($event)" [ariaLabel]="tr('Nueva respuesta')" />
            <app-button type="submit" [disabled]="!newReply().trim()">{{ tr('Agregar') }}</app-button>
          </form>
        </div>
      }
    </app-drawer>

    <app-drawer [open]="creating()" (openChange)="creating.set($event)" [label]="tr('Nueva conversación')" [width]="460">
      @if (creating()) {
        <form class="flex h-full flex-col" (submit)="$event.preventDefault(); create()">
          <div class="border-b border-divider px-6 py-5">
            <h2 class="font-display text-[20px] font-semibold text-primary">{{ tr('Nueva conversación') }}</h2>
            <p class="mt-1 text-[12.5px] text-text-secondary">{{ tr('Con una persona o un grupo del equipo.') }}</p>
            <div class="mt-3"><app-input [placeholder]="tr('Nombre del grupo (opcional)')" [value]="groupName()" (valueChange)="groupName.set($event)" [ariaLabel]="tr('Nombre del grupo')" /></div>
          </div>
          <ul class="flex-1 space-y-2 overflow-y-auto px-6 py-5">
            @for (p of people(); track p.id) {
              <li><app-checkbox [checked]="picked().includes(p.id)" (checkedChange)="pick(p.id, $event)">{{ p.name }}{{ p.role ? ' · ' + p.role : '' }}</app-checkbox></li>
            }
          </ul>
          <div class="flex justify-end gap-2.5 border-t border-divider px-6 py-4">
            <app-button variant="tertiary" (pressed)="creating.set(false)">{{ tr('Cancelar') }}</app-button>
            <app-button type="submit" [disabled]="!picked().length">{{ tr('Crear') }}</app-button>
          </div>
        </form>
      }
    </app-drawer>

    @if (viewer(); as v) { <app-media-viewer [items]="v.items" [start]="v.start" (closed)="viewer.set(null)" /> }
  `,
  styles: `
    .shell { height: calc(100dvh - 300px); min-height: 480px; }
    .conv { transition: background-color var(--dur-fast); }
    .conv:hover { background: var(--color-surface-soft); }
    .conv.is-on { background: var(--color-teal-washed); box-shadow: inset 3px 0 0 var(--color-primary); }
    .unread { min-width: 20px; height: 20px; padding: 0 6px; border-radius: 999px; background: var(--color-action); color: var(--color-on-action); font-size: 11px; font-weight: 700; display: inline-flex; align-items: center; justify-content: center; }
    .bubble { padding: 8px 12px 6px; border-radius: 14px 14px 14px 4px; background: var(--color-surface); color: var(--color-text-body); box-shadow: 0 1px 2px rgb(var(--primary-rgb) / 0.06); }
    .bubble.mine { border-radius: 14px 14px 4px 14px; background: var(--color-primary); color: #fff; }
    .chip { display: inline-flex; align-items: center; gap: 4px; padding: 5px 10px; border-radius: 999px; background: var(--color-teal-washed); color: var(--color-primary); font-size: 12px; }
    .thumb { position: relative; width: 64px; height: 64px; flex-shrink: 0; overflow: hidden; border-radius: 10px; background: var(--color-surface-soft); border: 1px solid var(--color-border-card); }
    .thumb img, .thumb video { width: 100%; height: 100%; object-fit: cover; }
    .thumb .vtag { position: absolute; left: 4px; bottom: 4px; display: flex; padding: 3px; border-radius: 99px; color: #fff; background: rgba(0, 30, 36, 0.6); }
    .thumb .drop { position: absolute; top: 3px; right: 3px; display: flex; padding: 3px; border-radius: 99px; color: #fff; background: rgba(0, 30, 36, 0.65); }
    .composer:focus { border-color: var(--color-secondary); box-shadow: 0 0 0 2px rgb(var(--secondary-rgb) / 0.18); }
  `,
})
export class ChatComponent {
  protected readonly tr = tr;
  private readonly api = inject(ChatApi);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);
  private readonly session = inject(SessionStore);
  private readonly scroller = viewChild<ElementRef<HTMLElement>>('scroller');

  readonly c = input<string | undefined>();
  readonly tipo = input<string | undefined>();

  protected readonly canInternal = computed(() => this.session.can('chat.internal'));
  protected readonly canGuest = computed(() => this.session.can('chat.guest') && this.session.hasFeature('guest_chat'));
  protected readonly kinds = computed(() => [
    ...(this.canGuest() ? [{ value: 'guest', label: tr('Huéspedes') }] : []),
    ...(this.canInternal() ? [{ value: 'internal', label: tr('Equipo') }] : []),
  ]);
  protected readonly kind = computed<ConversationKind>(() => {
    const t = this.tipo() === 'equipo' ? 'internal' : this.tipo() === 'huespedes' ? 'guest' : null;
    return t ?? (this.canGuest() ? 'guest' : 'internal');
  });
  protected readonly list = signal<readonly Conversation[] | null>(null);
  protected readonly messages = signal<readonly ChatMessage[] | null>(null);
  protected readonly q = signal('');
  protected readonly draft = signal('');
  /** Fotos y videos elegidos para el próximo mensaje, con su vista previa local. */
  protected readonly pending = signal<{ file: File; url: string; video: boolean }[]>([]);
  protected readonly viewer = signal<{ items: readonly ChatAttachment[]; start: number } | null>(null);
  protected readonly accept = [...CHAT_FILES.image.types, ...CHAT_FILES.video.types].join(',');
  protected readonly maxFiles = CHAT_FILES.max;
  protected readonly sending = signal(false);
  protected readonly selected = computed(() => this.c() ?? null);
  protected readonly current = computed(() => this.list()?.find((x) => x.id === this.selected()) ?? null);
  protected readonly filtered = computed(() => {
    const q = this.q().trim().toLowerCase();
    return (this.list() ?? []).filter((c) => !q || `${c.title} ${c.reservation?.code ?? ''} ${c.reservation?.property_code ?? ''}`.toLowerCase().includes(q));
  });
  /** Ninguna conversación todavía (no es que la búsqueda no encuentre). */
  protected readonly fresh = computed(() => this.list()?.length === 0 && !this.q().trim());
  protected readonly subtitle = computed(() => {
    const n = (this.list() ?? []).reduce((a, c) => a + c.unread, 0);
    return n ? `${n} ${n === 1 ? tr('mensaje sin leer') : tr('mensajes sin leer')}` : tr('Huéspedes y equipo, al día');
  });

  // Respuestas rápidas (por empresa, en este navegador).
  private readonly replyKey = `argos.chat.replies.${this.session.tenant()?.id ?? 'demo'}`;
  protected readonly replies = signal<readonly string[]>(this.loadReplies());
  protected readonly editing = signal(false);
  protected readonly newReply = signal('');
  // Conversacion nueva.
  protected readonly creating = signal(false);
  protected readonly people = signal<readonly ChatPerson[]>([]);
  protected readonly picked = signal<string[]>([]);
  protected readonly groupName = signal('');

  constructor() {
    effect(() => {
      const k = this.kind();
      untracked(() => void this.loadList(k));
    });
    effect(() => {
      const id = this.selected();
      untracked(() => void this.loadMessages(id, true));
    });
    const timer = setInterval(() => {
      void this.loadList(this.kind());
      void this.loadMessages(this.selected(), false);
    }, POLL_MS);
    inject(DestroyRef).onDestroy(() => clearInterval(timer));
  }

  private async loadList(kind: ConversationKind): Promise<void> {
    try {
      this.list.set(await this.api.conversations(kind));
    } catch (e) {
      this.toast.error(toApiError(e).detail);
      this.list.set([]);
    }
  }

  private async loadMessages(id: string | null, reset: boolean): Promise<void> {
    if (!id) {
      this.messages.set(null);
      return;
    }
    if (reset) this.messages.set(null);
    try {
      const page = await this.api.messages(id);
      const before = this.messages()?.length ?? 0;
      this.messages.set(page.items);
      if (reset || page.items.length !== before) this.scrollDown();
      if (this.current()?.unread) {
        await this.api.read(id);
        this.list.update((l) => (l ?? []).map((c) => (c.id === id ? { ...c, unread: 0 } : c)));
      }
    } catch (e) {
      if (reset) this.toast.error(toApiError(e).detail);
    }
  }

  private scrollDown(): void {
    setTimeout(() => {
      const el = this.scroller()?.nativeElement;
      if (el) el.scrollTop = el.scrollHeight;
    });
  }

  protected setKind(v: string): void {
    void this.router.navigate([], { queryParams: { tipo: v === 'internal' ? 'equipo' : 'huespedes', c: null }, queryParamsHandling: 'merge' });
  }

  protected open(id: string | null): void {
    void this.router.navigate([], { queryParams: { c: id }, queryParamsHandling: 'merge' });
  }

  protected enter(e: Event): void {
    const k = e as KeyboardEvent;
    if (k.shiftKey) return;
    k.preventDefault();
    void this.send();
  }

  protected pickFiles(input: HTMLInputElement): void {
    this.add([...(input.files ?? [])]);
    input.value = '';
  }

  /** Pegar una captura o foto en el mensaje la adjunta. */
  protected paste(e: ClipboardEvent): void {
    const files = [...(e.clipboardData?.files ?? [])];
    if (!files.length) return;
    e.preventDefault();
    this.add(files);
  }

  private add(files: File[]): void {
    const room = this.maxFiles - this.pending().length;
    const ok: File[] = [];
    for (const f of files) {
      const problem = attachmentProblem(f);
      if (problem) this.toast.error(problem);
      else ok.push(f);
    }
    if (ok.length > room) this.toast.error(tr('Puedes mandar hasta {0} fotos o videos por mensaje.', this.maxFiles));
    this.pending.update((l) => [...l, ...ok.slice(0, Math.max(0, room)).map((file) => ({ file, url: URL.createObjectURL(file), video: file.type.startsWith('video/') }))]);
  }

  protected unpickFile(i: number): void {
    this.pending.update((l) => {
      URL.revokeObjectURL(l[i].url);
      return l.filter((_, j) => j !== i);
    });
  }

  protected async send(): Promise<void> {
    const id = this.selected();
    const body = this.draft().trim();
    const files = this.pending().map((p) => p.file);
    if (!id || (!body && !files.length) || this.sending()) return;
    this.sending.set(true);
    try {
      const sent = await this.api.send(id, body, files);
      const m = sent[sent.length - 1];
      const ids = new Set(sent.map((x) => x.id));
      for (const p of this.pending()) URL.revokeObjectURL(p.url);
      this.pending.set([]);
      this.messages.update((l) => [...(l ?? []).filter((x) => !ids.has(x.id)), ...sent]);
      this.list.update((l) => (l ?? []).map((c) => (c.id === id ? { ...c, last_message: m, last_message_at: m.created_at } : c)));
      this.draft.set('');
      this.scrollDown();
    } catch (e) {
      this.toast.error(toApiError(e).detail);
    } finally {
      this.sending.set(false);
    }
  }

  protected preview(c: Conversation): string {
    const m = c.last_message;
    if (!m) return tr('Sin mensajes');
    return `${m.mine ? tr('Tú: ') : c.kind === 'internal' ? m.sender_name.split(' ')[0] + ': ' : ''}${m.body ?? (m.attachments[0]?.kind === 'video' ? tr('Video') : m.attachments.length > 1 ? tr('{0} fotos', m.attachments.length) : tr('Foto'))}`;
  }
  protected names(c: Conversation): string {
    return c.participants.map((p) => p.name.split(' ')[0]).join(', ');
  }
  protected when(iso: string | null): string {
    if (!iso) return '';
    const d = new Date(iso);
    return dayLabel(iso) === tr('Hoy') ? d.toLocaleTimeString(LOCALE, { hour: '2-digit', minute: '2-digit', hour12: false }) : d.toLocaleDateString(LOCALE, { day: 'numeric', month: 'short' });
  }
  protected day(iso: string): string {
    return dayLabel(iso);
  }
  protected status(s: string): string {
    return STATUS[s] ?? s;
  }
  protected asDate(k: string): Date {
    return new Date(`${k}T12:00:00`);
  }

  private loadReplies(): readonly string[] {
    try {
      const raw = localStorage.getItem(this.replyKey);
      if (raw) return JSON.parse(raw) as string[];
    } catch {
      /* sin almacenamiento: las de arranque */
    }
    return DEFAULT_REPLIES;
  }
  private saveReplies(list: readonly string[]): void {
    this.replies.set(list);
    try {
      localStorage.setItem(this.replyKey, JSON.stringify(list));
    } catch {
      /* duran hasta recargar */
    }
  }
  protected addReply(): void {
    const r = this.newReply().trim();
    if (!r) return;
    this.saveReplies([...this.replies(), r]);
    this.newReply.set('');
  }
  protected removeReply(i: number): void {
    this.saveReplies(this.replies().filter((_, j) => j !== i));
  }

  protected async openNew(): Promise<void> {
    this.picked.set([]);
    this.groupName.set('');
    this.creating.set(true);
    try {
      const me = this.session.user()?.id;
      this.people.set((await this.api.people()).filter((p) => p.id !== me));
    } catch (e) {
      this.toast.error(toApiError(e).detail);
    }
  }
  protected pick(id: string, on: boolean): void {
    this.picked.update((l) => (on ? [...l.filter((x) => x !== id), id] : l.filter((x) => x !== id)));
  }
  protected async create(): Promise<void> {
    try {
      const c = await this.api.create({ title: this.groupName().trim() || undefined, user_ids: this.picked() });
      this.creating.set(false);
      this.list.update((l) => [c, ...(l ?? [])]);
      this.open(c.id);
    } catch (e) {
      this.toast.error(toApiError(e).detail);
    }
  }
}
