import { ChangeDetectionStrategy, Component, computed, inject, input, model, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { SessionStore } from '../../../../core/store/session.store';
import { AvatarComponent } from '../../../../shared/atoms/avatar/avatar.component';
import { ButtonComponent } from '../../../../shared/atoms/button/button.component';
import { SelectComponent, SelectOption } from '../../../../shared/atoms/select/select.component';
import { SearchBarComponent } from '../../../../shared/molecules/search-bar/search-bar.component';
import { DrawerComponent } from '../../../../shared/organisms/drawer/drawer.component';
import { canGrant } from '../../models/permission-labels';
import { sortRoles } from '../../models/role-look';
import { RoleDef, RolePerson } from '../../services/settings-api.service';
import { SettingsStore } from '../../store/settings.store';
import { tr } from '../../../../core/i18n/i18n';

/** Con más gente que esto conviene buscar. */
const SEARCH_FROM = 8;

const plain = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

/**
 * Panel con las personas de un rol: quién lo tiene, y dárselo a alguien más sin
 * salir de aquí. Cada cambio se aplica al tocarlo y se deshace desde el aviso.
 * Nadie se cambia el rol a sí mismo, para no quedarse afuera por error.
 */
@Component({
  selector: 'app-role-people',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, AvatarComponent, ButtonComponent, SelectComponent, SearchBarComponent, DrawerComponent],
  template: `
    <app-drawer [(open)]="open" [label]="tr('Personas con este rol')" [width]="460">
      @if (open()) {
        <div class="px-6 pb-8 pt-7">
          <h2 class="pr-10 font-display text-[28px] font-semibold leading-tight tracking-display text-primary">{{ role().name }}</h2>
          @if (canGive()) { <p class="mt-1.5 text-[14px] leading-relaxed text-text-body">{{ tr('Cada persona tiene un rol. Al darle otro, cambia en el momento.') }}</p> }

          <h3>{{ tr('Lo tienen') }}</h3>
          <ul [attr.aria-label]="tr('Lo tienen')">
            @for (p of holders(); track p.id) {
              <li>
                <app-avatar [initials]="p.full_name" [name]="p.full_name" [size]="40" />
                <a class="who" [routerLink]="['/colaboradores', p.id]">{{ p.full_name }}</a>
                @if (isMe(p)) {
                  <span class="text-[13px] text-text-body">{{ tr('Eres tú') }}</span>
                } @else if (canGive()) {
                  <app-select class="w-[168px] flex-none" [compact]="true" [ariaLabel]="tr('Rol de {0}', p.full_name)" [options]="options()" [value]="p.role_key" [disabled]="busy(p)" (changed)="store.giveRole(p, $event)" />
                }
              </li>
            } @empty {
              <li class="text-[14px] text-text-body">{{ tr('Nadie todavía.') }}</li>
            }
          </ul>

          @if (canGive()) {
            <h3>{{ tr('Dárselo a alguien más') }}</h3>
            @if (others().length > limit) { <app-search-bar class="mb-2 block" [placeholder]="tr('Buscar por nombre')" [(value)]="query" /> }
            <ul [attr.aria-label]="tr('Dárselo a alguien más')">
              @for (p of found(); track p.id) {
                <li>
                  <app-avatar [initials]="p.full_name" [name]="p.full_name" [size]="40" />
                  <span class="who">{{ p.full_name }}<small>{{ tr('Hoy es {0}', roleName(p.role_key)) }}</small></span>
                  <app-button size="sm" variant="secondary" [ariaLabel]="tr('Dar este rol a {0}', p.full_name)" [loading]="busy(p)" (pressed)="store.giveRole(p, role().key)">{{ tr('Dar este rol') }}</app-button>
                </li>
              } @empty {
                <li class="text-[14px] text-text-body">{{ query() ? tr('Nadie se llama así en tu equipo.') : tr('No hay nadie más en tu equipo.') }}</li>
              }
            </ul>
            <p class="mt-5 text-[14px] text-text-body">{{ tr('¿Falta alguien?') }} <a class="link" routerLink="/colaboradores">{{ tr('Invítalo desde Colaboradores') }}</a></p>
          }
        </div>
      }
    </app-drawer>
  `,
  styles: `
    h3 { margin: 30px 0 6px; font-size: 15px; font-weight: 700; color: var(--color-primary); }
    li { display: flex; min-height: 64px; align-items: center; gap: 14px; padding-block: 9px; border-top: 1px solid rgb(var(--primary-rgb) / 0.12); }
    .who { min-width: 0; flex: 1; font-size: 14.5px; font-weight: 600; line-height: 1.35; color: var(--color-primary); overflow-wrap: anywhere; }
    small { display: block; font-size: 13px; font-weight: 400; color: var(--color-text-body); }
    a:hover, .link { text-decoration: underline; text-underline-offset: 4px; }
    .link { font-weight: 700; color: var(--color-primary); }
  `,
})
export class RolePeopleComponent {
  protected readonly tr = tr;
  protected readonly store = inject(SettingsStore);
  private readonly session = inject(SessionStore);

  readonly role = input.required<RoleDef>();
  readonly open = model(false);

  protected readonly limit = SEARCH_FROM;
  protected readonly query = signal('');

  /** Solo se dan los roles que no pueden más que quien los da. */
  private readonly givable = computed(() => sortRoles(this.store.roles()).filter((r) => canGrant(this.session, r.permissions)));
  protected readonly canGive = computed(() => this.session.can('users.manage') && this.givable().some((r) => r.key === this.role().key));
  protected readonly options = computed<SelectOption[]>(() => this.givable().map((r) => ({ value: r.key, label: r.name })));

  protected readonly holders = computed(() => this.store.people().filter((p) => p.role_key === this.role().key));
  protected readonly others = computed(() => this.store.people().filter((p) => p.role_key !== this.role().key && !this.isMe(p)));
  protected readonly found = computed(() => {
    const q = plain(this.query().trim());
    return q ? this.others().filter((p) => plain(p.full_name).includes(q)) : this.others();
  });

  protected isMe(p: RolePerson): boolean {
    return p.user_id === this.session.user()?.id;
  }
  protected busy(p: RolePerson): boolean {
    return this.store.busy() === `give-${p.id}`;
  }
  protected roleName(key: string): string {
    return this.store.roles().find((r) => r.key === key)?.name ?? '—';
  }
}
