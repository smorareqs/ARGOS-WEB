import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { Router } from '@angular/router';
import { TeamStore } from '../../store/team.store';
import { Invitation, InviteDraft, Member } from '../../models/team.model';
import { RoleKey } from '../../../../core/auth/permissions';
import { SessionStore, initials } from '../../../../core/store/session.store';
import { CanDirective } from '../../../../core/auth/can.directive';
import { RoleStripComponent } from '../../components/role-strip/role-strip.component';
import { MemberDetailComponent } from '../../components/member-detail/member-detail.component';
import { InviteFormComponent } from '../../components/invite-form/invite-form.component';
import { PageHeaderComponent } from '../../../../shared/molecules/page-header/page-header.component';
import { SegmentedComponent } from '../../../../shared/molecules/segmented/segmented.component';
import { FilterChipsComponent } from '../../../../shared/molecules/filter-chips/filter-chips.component';
import { EmptyStateComponent } from '../../../../shared/molecules/empty-state/empty-state.component';
import { ModuleStartComponent, StartStep } from '../../../../shared/molecules/module-start/module-start.component';
import { MenuComponent } from '../../../../shared/molecules/menu/menu.component';
import { DrawerComponent } from '../../../../shared/organisms/drawer/drawer.component';
import {
  CellDefDirective,
  DataTableComponent,
  TableColumn,
} from '../../../../shared/organisms/data-table/data-table.component';
import { AvatarComponent } from '../../../../shared/atoms/avatar/avatar.component';
import { BadgeComponent } from '../../../../shared/atoms/badge/badge.component';
import { ButtonComponent } from '../../../../shared/atoms/button/button.component';
import { IconComponent } from '../../../../shared/atoms/icon/icon.component';
import { InputComponent } from '../../../../shared/atoms/input/input.component';
import { PHOTOS } from '../../../../shared/media/photos';
import { RelativeDatePipe } from '../../../../shared/pipes/relative-date.pipe';

/**
 * Screen · Colaboradores (W-D1 lista con drawer de acciones rápidas y W-O2
 * usuarios, membresías e invitaciones). Filtros de rol, estado y pestaña en
 * la URL.
 */
import { DemoDataNoteComponent } from '../../../../shared/molecules/demo-data-note/demo-data-note.component';
import { tr } from '../../../../core/i18n/i18n';
@Component({
  selector: 'app-team-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    DemoDataNoteComponent,
    CanDirective,
    RoleStripComponent,
    MemberDetailComponent,
    InviteFormComponent,
    PageHeaderComponent,
    SegmentedComponent,
    FilterChipsComponent,
    EmptyStateComponent,
    MenuComponent,
    DrawerComponent,
    DataTableComponent,
    CellDefDirective,
    AvatarComponent,
    BadgeComponent,
    ButtonComponent,
    IconComponent,
    InputComponent,
    RelativeDatePipe,
    ModuleStartComponent,
  ],
  providers: [TeamStore],
  templateUrl: './team.component.html',
  styles: `
    .inv { transition: box-shadow var(--dur-base), transform var(--spring-standard-dur) var(--spring-standard); }
    .inv:hover { box-shadow: var(--shadow-e2); transform: translateY(-2px); }
    .inv.is-new { border-color: var(--color-secondary); animation: flash 2.4s var(--ease-standard); }
    @keyframes flash { 0%, 40% { box-shadow: 0 0 0 6px rgb(var(--secondary-rgb) / 0.22); } }
    .leave { animation: out 220ms var(--ease-exit) both; }
    @keyframes out { to { opacity: 0; transform: scale(0.96); } }
  `,
})
export class TeamComponent {
  protected readonly tr = tr;
  protected readonly store = inject(TeamStore);
  private readonly router = inject(Router);
  private readonly session = inject(SessionStore);

  readonly pestana = input<string | undefined>();
  readonly rol = input<string | undefined>();
  readonly estado = input<string | undefined>();
  readonly ver = input<string | undefined>();
  /** `?invitar=1` abre la invitación (lo usa la guía de Inicio). */
  readonly invitar = input<string | undefined>();

  protected readonly search = signal('');
  protected readonly inviting = signal(false);
  protected readonly rowMenu = signal<string | null>(null);

  protected readonly tab = computed(() => (this.pestana() === 'invitaciones' ? 'invitaciones' : 'miembros'));
  protected readonly roleFilter = computed(() => this.rol() ?? 'all');
  protected readonly statusFilter = computed(() => this.estado() ?? 'all');
  protected readonly results = computed(() => this.store.filter(this.search(), this.roleFilter(), this.statusFilter()));
  protected readonly selected = computed(() => this.store.members().find((m) => m.id === this.ver()) ?? null);

  protected readonly tabs = computed(() => [
    { value: 'miembros', label: tr('Miembros · {0}', this.store.members().length) },
    { value: 'invitaciones', label: tr('Invitaciones · {0}', this.store.invitations().length) },
  ]);

  protected readonly statusChips = computed(() => {
    const all = this.store.filter(this.search(), this.roleFilter(), 'all');
    return [
      { value: 'all', label: tr('Todos'), count: all.length },
      { value: 'active', label: tr('Con acceso'), count: all.filter((m) => m.status === 'active').length, dot: 'var(--color-success)' },
      { value: 'suspended', label: tr('Sin acceso'), count: all.filter((m) => m.status === 'suspended').length, dot: 'var(--color-danger)' },
    ];
  });

  protected readonly columns: TableColumn<Member>[] = [
    { key: 'name', label: tr('Colaborador'), sortable: true, value: (m) => m.full_name },
    { key: 'role', label: tr('Rol'), sortable: true, value: (m) => m.role_name },
    { key: 'props', label: tr('Propiedades'), sortable: true, align: 'right', priority: 'md', value: (m) => m.properties_count },
    { key: 'seen', label: tr('Último acceso'), sortable: true, priority: 'lg', value: (m) => m.last_seen_at ?? '' },
    { key: 'status', label: tr('Estado'), sortable: true, value: (m) => m.status },
    { key: 'actions', label: '', align: 'right', width: '56px' },
  ];
  protected readonly rowKey = (m: Member) => m.id;
  protected readonly ini = initials;

  /** Solo está quien abrió la cuenta: antes de la tabla va cómo se suma el resto. */
  protected readonly alone = computed(() => !this.store.loading() && this.store.members().length <= 1 && !this.store.invitations().length);
  protected readonly startPhoto = PHOTOS.cleaning;
  protected readonly startSteps: readonly StartStep[] = [
    { ink: 'letter', title: tr('Escribes su correo y su rol'), text: tr('Limpieza, mantenimiento, supervisión o el que necesites.') },
    { ink: 'key', title: tr('Elige su contraseña'), text: tr('Le llega un enlace que dura 7 días. Tú nunca ves su contraseña.') },
    { ink: 'badge', title: tr('Entra y ve lo suyo'), text: tr('Cada rol ve solo lo que le toca. Lo ajustas en Configuración.') },
  ];

  constructor() {
    void this.store.load();
    effect(() => {
      if (!this.invitar() || this.store.loading()) return;
      untracked(() => {
        if (this.session.can('users.manage')) this.openInvite();
        this.setParam('invitar', null);
      });
    });
  }

  protected setParam(key: string, value: string | null): void {
    void this.router.navigate([], {
      queryParams: { [key]: value },
      queryParamsHandling: 'merge',
      replaceUrl: key !== 'ver',
    });
  }

  protected setTab(v: string): void {
    this.setParam('pestana', v === 'invitaciones' ? v : null);
  }

  protected openMember(m: Member): void {
    this.setParam('ver', m.id);
  }

  protected openFicha(m: Member): void {
    void this.router.navigate(['/colaboradores', m.id]);
  }

  protected closeMember(open: boolean): void {
    if (!open) this.setParam('ver', null);
  }

  protected openInvite(): void {
    this.store.clearInviteError();
    this.inviting.set(true);
  }

  protected async invite(draft: InviteDraft): Promise<void> {
    if (await this.store.invite(draft)) {
      this.inviting.set(false);
      this.setTab('invitaciones');
    }
  }

  protected changeRole(m: Member, role: RoleKey): void {
    void this.store.changeRole(m, role);
  }

  protected daysLeft(inv: Invitation): number {
    return Math.max(0, Math.ceil((new Date(inv.expires_at).getTime() - Date.now()) / 86_400_000));
  }

  /** Los roles sin alcance por propiedad ven todas; a los demás hay que asignárselas. */
  protected seesAll(m: Member): boolean {
    return this.store.roles().find((r) => r.key === m.role_key)?.scoped === false;
  }

  protected propertyCodes(inv: Invitation): string {
    const map = new Map(this.store.properties().map((p) => [p.id, p.code]));
    return inv.property_ids.map((id) => map.get(id) ?? '—').join(', ');
  }

  protected stop(e: Event): void {
    e.stopPropagation();
  }
}
