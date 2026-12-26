import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { ApiClient } from '../../core/http/http-api';
import { Page } from '../../core/http/page';
import { SessionStore } from '../../core/store/session.store';
import { IconComponent, IconName } from '../../shared/atoms/icon/icon.component';
import { SearchBarComponent } from '../../shared/molecules/search-bar/search-bar.component';
import { tr } from '../../core/i18n/i18n';

interface Hit {
  readonly id: string;
  readonly title: string;
  readonly detail: string;
  readonly path: string;
  readonly query: Readonly<Record<string, string>>;
}
interface Group {
  readonly key: string;
  readonly label: string;
  readonly icon: IconName;
  readonly hits: readonly Hit[];
}
interface Person {
  readonly id: string;
  readonly full_name: string;
  readonly email: string;
  readonly role_name: string;
}

const MAX = 5;
const plain = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

/**
 * Búsqueda global de la barra superior (ux-ui.md §3.2): espera 300 ms, pide
 * dos letras y agrupa por tipo lo que la persona puede ver (propiedades,
 * colaboradores y reservas). Flechas para elegir, Enter para abrir; sin nada
 * elegido, Enter lleva a Propiedades con ese filtro.
 */
@Component({
  selector: 'app-global-search',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconComponent, SearchBarComponent],
  template: `
    <div class="relative" (focusin)="open.set(true)" (focusout)="leave($event)" (keydown)="key($event)">
      <app-search-bar [placeholder]="tr('Buscar propiedad, colaborador…')" [shortcut]="true" [value]="q()" (valueChange)="type($event)"
        listId="busqueda-global" [expanded]="shown()" [activeId]="active() >= 0 ? 'bg-' + active() : null" />
      @if (shown()) {
        <div class="panel absolute inset-x-0 top-full z-40 mt-2 max-h-[min(440px,70dvh)] overflow-y-auto rounded-tile border border-border-card bg-surface p-1.5 shadow-e3">
          <div id="busqueda-global" role="listbox" [attr.aria-label]="tr('Resultados de la búsqueda')">
            @for (g of groups(); track g.key) {
              <div role="group" [attr.aria-label]="g.label">
                <div class="px-2.5 pb-1 pt-2 text-[11.5px] font-bold text-text-secondary" aria-hidden="true">{{ g.label }}</div>
                @for (h of g.hits; track h.id) {
                  @let i = flat().indexOf(h);
                  <div role="option" class="hit" [id]="'bg-' + i" [class.is-on]="i === active()" [attr.aria-selected]="i === active()"
                    (pointerdown)="$event.preventDefault()" (click)="go(h)" (pointerenter)="active.set(i)">
                    <app-icon [name]="g.icon" [size]="16" class="shrink-0 text-text-muted" />
                    <span class="min-w-0 flex-1"><b class="block truncate text-[13px] text-primary">{{ h.title }}</b><span class="block truncate text-[12px] text-text-secondary">{{ h.detail }}</span></span>
                  </div>
                }
              </div>
            }
          </div>
          @if (!flat().length) {
            <p class="px-2.5 py-3 text-[13px] text-text-secondary" role="status">
              {{ failed() ? tr('No pudimos buscar. Intenta de nuevo.') : searching() ? tr('Buscando…') : tr('Nada coincide con «{0}».', q().trim()) }}
            </p>
          }
        </div>
      }
    </div>
  `,
  styles: `
    :host { display: block; }
    .panel { animation: argos-pop var(--spring-snappy-dur) var(--spring-snappy) both; transform-origin: top; }
    .hit { display: flex; align-items: center; gap: 10px; padding: 8px 10px; border-radius: var(--radius-field); cursor: pointer; }
    .hit.is-on { background: var(--color-teal-washed); }
    @media (prefers-reduced-motion: reduce) { .panel { animation: none; } }
  `,
})
export class GlobalSearchComponent {
  protected readonly tr = tr;
  private readonly http = inject(ApiClient);
  private readonly session = inject(SessionStore);
  private readonly router = inject(Router);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  protected readonly q = signal('');
  protected readonly open = signal(false);
  protected readonly active = signal(-1);
  protected readonly groups = signal<readonly Group[]>([]);
  protected readonly searching = signal(false);
  protected readonly failed = signal(false);
  protected readonly flat = computed(() => this.groups().flatMap((g) => g.hits));
  protected readonly shown = computed(() => this.open() && this.q().trim().length >= 2);

  private timer: ReturnType<typeof setTimeout> | undefined;
  private turn = 0;
  /** Las personas de la empresa se piden una vez y se filtran aquí (la API no las busca). */
  private people: { tenant: string; list: Promise<readonly Person[]> } | null = null;

  constructor() {
    inject(DestroyRef).onDestroy(() => clearTimeout(this.timer));
  }

  protected type(v: string): void {
    this.q.set(v);
    this.open.set(true);
    this.active.set(-1);
    clearTimeout(this.timer);
    const turn = ++this.turn;
    const term = v.trim();
    this.failed.set(false);
    if (term.length < 2) {
      this.groups.set([]);
      this.searching.set(false);
      return;
    }
    this.searching.set(true);
    this.timer = setTimeout(() => void this.search(term, turn), 300);
  }

  private async search(term: string, turn: number): Promise<void> {
    const found = await Promise.allSettled([this.properties(term), this.members(term), this.reservations(term)]);
    if (turn !== this.turn) return;
    this.groups.set(found.flatMap((r) => (r.status === 'fulfilled' && r.value?.hits.length ? [r.value] : [])));
    this.failed.set(found.some((r) => r.status === 'rejected'));
    this.searching.set(false);
  }

  private async properties(q: string): Promise<Group | null> {
    if (!this.session.can('properties.read')) return null;
    const page = await this.http.get<Page<{ id: string; code: string; name: string; building_name?: string | null; zone?: string | null }>>('/properties', { q, limit: MAX });
    return {
      key: 'propiedades', label: tr('Propiedades'), icon: 'building',
      hits: page.items.map((p) => ({ id: p.id, title: p.name, detail: [p.code, p.building_name ?? p.zone].filter(Boolean).join(' · '), path: '/propiedades', query: { ver: p.code } })),
    };
  }

  private async members(q: string): Promise<Group | null> {
    const tenant = this.session.tenant()?.id;
    if (!tenant || !this.session.can('users.read')) return null;
    if (this.people?.tenant !== tenant) {
      const list = this.http.get<Page<Person>>(`/tenants/${tenant}/members`, { limit: 200 }).then((p) => p.items);
      this.people = { tenant, list };
      list.catch(() => (this.people = null));
    }
    const words = plain(q).split(/\s+/);
    const hits = (await this.people.list).filter((m) => words.every((w) => plain(`${m.full_name} ${m.email}`).includes(w))).slice(0, MAX);
    return {
      key: 'colaboradores', label: tr('Colaboradores'), icon: 'employees',
      hits: hits.map((m) => ({ id: m.id, title: m.full_name, detail: m.role_name, path: '/colaboradores', query: { ver: m.id } })),
    };
  }

  private async reservations(q: string): Promise<Group | null> {
    if (!this.session.can('reservations.read') || !this.session.hasFeature('reservations')) return null;
    const page = await this.http.get<Page<{ id: string; code: string; guest_name: string | null; property_code: string }>>('/reservations', { q, limit: MAX });
    return {
      key: 'reservas', label: tr('Reservas'), icon: 'calendar-check',
      hits: page.items.map((r) => ({ id: r.id, title: r.guest_name ?? r.code, detail: `${r.code} · ${r.property_code}`, path: '/reservas', query: { ver: r.id } })),
    };
  }

  protected key(e: KeyboardEvent): void {
    const n = this.flat().length;
    if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && n) {
      e.preventDefault();
      this.open.set(true);
      const step = e.key === 'ArrowDown' ? 1 : -1;
      this.active.update((i) => (i < 0 ? (step > 0 ? 0 : n - 1) : (i + step + n) % n));
      setTimeout(() => document.getElementById(`bg-${this.active()}`)?.scrollIntoView({ block: 'nearest' }));
    } else if (e.key === 'Escape') {
      this.open.set(false);
    } else if (e.key === 'Enter') {
      const hit = this.flat()[this.active()];
      const term = this.q().trim();
      if (hit) this.go(hit);
      else if (term && this.session.can('properties.read')) this.leaveTo('/propiedades', { q: term });
    }
  }

  protected leave(e: FocusEvent): void {
    if (!this.host.nativeElement.contains(e.relatedTarget as Node | null)) this.open.set(false);
  }

  protected go(h: Hit): void {
    this.leaveTo(h.path, h.query);
  }

  private leaveTo(path: string, queryParams: Readonly<Record<string, string>>): void {
    this.type('');
    this.open.set(false);
    (document.activeElement as HTMLElement | null)?.blur();
    void this.router.navigate([path], { queryParams });
  }
}
