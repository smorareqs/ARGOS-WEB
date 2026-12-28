import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { DatePipe, NgTemplateOutlet } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { ConfirmService } from '../../../../core/services/confirm.service';
import { ToastService } from '../../../../core/services/toast.service';
import { initials } from '../../../../core/store/session.store';
import { AuditRecord, auditPhrase } from '../../../../core/http/audit-api';
import { TabOption, TabsComponent } from '../../../../shared/molecules/tabs/tabs.component';
import { EmptyStateComponent } from '../../../../shared/molecules/empty-state/empty-state.component';
import { MenuComponent } from '../../../../shared/molecules/menu/menu.component';
import { PickerPerson, UserPickerComponent } from '../../../../shared/molecules/user-picker/user-picker.component';
import { DrawerComponent } from '../../../../shared/organisms/drawer/drawer.component';
import { AvatarComponent } from '../../../../shared/atoms/avatar/avatar.component';
import { BadgeComponent } from '../../../../shared/atoms/badge/badge.component';
import { ButtonComponent } from '../../../../shared/atoms/button/button.component';
import { IconComponent } from '../../../../shared/atoms/icon/icon.component';
import { HeaderFact, PageHeaderComponent } from '../../../../shared/molecules/page-header/page-header.component';
import { SelectComponent } from '../../../../shared/atoms/select/select.component';
import { SpinnerComponent } from '../../../../shared/atoms/spinner/spinner.component';
import { InkToolComponent } from '../../../../shared/atoms/ink-tool/ink-tool.component';
import { RelativeDatePipe } from '../../../../shared/pipes/relative-date.pipe';
import { PropertyPageStore } from '../../store/property-page.store';
import { ChecklistItem, ChecklistTemplate, PropertyDraft, TYPE_LABEL, coordsText } from '../../models/property.model';
import { gapsOf, statusOf } from '../../models/property-status';
import { PropertyCoverComponent } from '../../components/property-cover/property-cover.component';
import { PropertyFormComponent } from '../../components/property-form/property-form.component';
import { AccessPanelComponent } from '../../components/access-panel/access-panel.component';
import { placeOf } from '../../components/property-card/property-card.component';
import { isOne, tr } from '../../../../core/i18n/i18n';

type Tab = 'datos' | 'acceso' | 'checklist' | 'asignados' | 'propietarios' | 'historial';

const IN_PROPERTY: Record<string, string> = {
  'property.created': tr('dio de alta la propiedad'),
  'property.updated': tr('editó los datos'),
  'property.deleted': tr('borró la propiedad'),
  'property.access_viewed': tr('consultó la información de acceso'),
  'property.assignments_changed': tr('cambió los asignados'),
  'property.owners_changed': tr('cambió los propietarios'),
};

const FIELD_LABEL: Record<string, string> = {
  code: tr('código'), name: tr('nombre'), type: tr('tipo'), building_id: tr('edificio'), address: tr('dirección'), zone: tr('zona'),
  lat: tr('ubicación'), bedrooms: tr('habitaciones'), bathrooms: tr('baños'), max_guests: tr('huéspedes'),
  checklist_template_id: tr('checklist'), cover_file_id: tr('foto'), notes: tr('notas'), is_active: tr('estado'), has_access_info: tr('acceso'),
};

/**
 * Screen · Ficha de propiedad (W-C2, /propiedades/CODIGO). detail-page: volver
 * y saltar a otra propiedad, portada (foto o escena), identidad con lo que le
 * falta para operar, Editar y menú (Desactivar, Borrar), y pestañas Datos,
 * Acceso (con quién lo consultó), Checklist, Asignados, Propietarios e
 * Historial (bitácora de la propiedad). Las pestañas viven en `?seccion=`.
 */
@Component({
  selector: 'app-property-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    DatePipe,
    PageHeaderComponent,
    NgTemplateOutlet,
    RouterLink,
    TabsComponent,
    EmptyStateComponent,
    MenuComponent,
    UserPickerComponent,
    DrawerComponent,
    AvatarComponent,
    BadgeComponent,
    ButtonComponent,
    IconComponent,
    SelectComponent,
    SpinnerComponent,
    InkToolComponent,
    RelativeDatePipe,
    PropertyCoverComponent,
    PropertyFormComponent,
    AccessPanelComponent,
  ],
  providers: [PropertyPageStore],
  templateUrl: './property-page.component.html',
  styles: `
    :host { display: block; }
    .crumbs { display: flex; flex-wrap: wrap; align-items: center; gap: 4px; margin-bottom: 8px; font-size: 12.5px; font-weight: 600; color: var(--color-text-muted); }
    .crumbs a { border-radius: 4px; color: var(--color-teal-muted); transition: color var(--dur-fast); }
    .crumbs a:hover { color: var(--color-primary); }
    .crumbs a:focus-visible, .thumb-btn:focus-visible { outline: 2px solid var(--color-primary); outline-offset: 2px; }
    .thumb { position: relative; flex-shrink: 0; width: 72px; height: 56px; overflow: hidden; border-radius: var(--radius-tile); box-shadow: var(--shadow-e1); }
    @media (min-width: 640px) { .thumb { width: 104px; height: 76px; } }
    .thumb-btn { position: absolute; right: 4px; bottom: 4px; display: grid; place-items: center; width: 28px; height: 28px;
      border-radius: var(--radius-sm); background: rgba(255,255,255,.92); color: var(--color-primary); box-shadow: var(--shadow-e1); transition: transform var(--dur-fast); }
    .thumb-btn:hover { transform: scale(1.06); }
    .link:hover { color: var(--color-primary); }
    .link { color: var(--color-teal-muted); }
    .timeline li::before { content: ''; position: absolute; left: 19px; top: 34px; bottom: 2px; width: 2px; background: var(--color-divider); }
    .timeline li:last-child::before { display: none; }
  `,
})
export class PropertyPageComponent {
  protected readonly tr = tr;
  protected readonly store = inject(PropertyPageStore);
  private readonly router = inject(Router);
  private readonly confirm = inject(ConfirmService);
  private readonly toast = inject(ToastService);

  /** Parámetro de ruta y query param (withComponentInputBinding). */
  readonly code = input.required<string>();
  readonly seccion = input<string | undefined>();

  protected readonly editing = signal(false);
  protected readonly menu = signal(false);
  protected readonly accessDraft = signal('');
  protected readonly draftTeam = signal<readonly string[]>([]);
  protected readonly ini = initials;

  constructor() {
    effect(() => {
      const code = this.code();
      untracked(() => void this.store.load(code));
    });
    // El selector de equipo arranca con la lista actual de la pestaña.
    effect(() => {
      const p = this.store.property();
      const tab = this.tab();
      untracked(() => {
        if (!p) return;
        this.draftTeam.set((tab === 'propietarios' ? p.owners : p.assigned).map((x) => x.user_id));
      });
    });
  }

  protected readonly tab = computed<Tab>(() => {
    const s = this.seccion() as Tab | undefined;
    const allowed = this.tabOptions().map((t) => t.value);
    return s && allowed.includes(s) ? s : 'datos';
  });

  protected readonly tabOptions = computed<TabOption[]>(() => {
    const p = this.store.property();
    return [
      { value: 'datos', ink: 'house' as const, label: tr('Datos') },
      ...(this.store.canSeeAccess() ? [{ value: 'acceso', ink: 'key' as const, label: tr('Acceso') }] : []),
      { value: 'checklist', ink: 'clipboard' as const, label: tr('Checklist') },
      { value: 'asignados', ink: 'people' as const, label: tr('Asignados'), count: p?.assigned.length ?? null, attention: true },
      { value: 'propietarios', ink: 'badge' as const, label: tr('Propietarios'), count: p?.owners.length ?? null },
      ...(this.store.canAudit() ? [{ value: 'historial', ink: 'notebook' as const, label: tr('Historial') }] : []),
    ].map((t) => (t.value === 'asignados' ? { ...t, attention: (t.count ?? 0) === 0 } : t));
  });

  protected readonly status = computed(() => statusOf(this.store.property()!));
  protected readonly gaps = computed(() => gapsOf(this.store.property()!));
  protected readonly typeLabel = computed(() => TYPE_LABEL[this.store.property()!.type]);
  protected readonly place = computed(() => placeOf(this.store.property()!));

  /** Cifras cortas de la cabecera: tipo, lugar y capacidad. */
  protected readonly headerFacts = computed<HeaderFact[]>(() => {
    const p = this.store.property()!;
    const facts: HeaderFact[] = [{ label: this.typeLabel() }, { label: p.zone ?? p.building_zone ?? p.address ?? tr('Sin ubicación') }];
    if (p.bedrooms !== null) facts.push({ value: p.bedrooms, label: isOne(p.bedrooms) ? tr('habitación') : tr('habitaciones') });
    if (p.bathrooms !== null) facts.push({ value: p.bathrooms, label: isOne(p.bathrooms) ? tr('baño') : tr('baños') });
    if (p.max_guests !== null) facts.push({ value: p.max_guests, label: isOne(p.max_guests) ? tr('huésped') : tr('huéspedes') });
    return facts;
  });

  protected readonly switchOptions = computed(() =>
    this.store.all().map((x) => ({ value: x.code, label: `${x.code} · ${x.name}` })),
  );

  protected readonly templateOptions = computed(() => [
    { value: '', label: tr('Sin checklist') },
    ...this.store.templates().map((t) => ({ value: t.id, label: t.name + (t.is_default ? tr(' (por defecto)') : '') })),
  ]);

  protected readonly dataCards = computed(() => {
    const p = this.store.property()!;
    const coords = coordsText(p.lat, p.lng);
    return [
      {
        title: tr('Básicos'),
        rows: [
          { label: tr('Código'), value: p.code },
          { label: tr('Tipo'), value: TYPE_LABEL[p.type] },
          { label: tr('Habitaciones'), value: p.bedrooms?.toString() ?? '' },
          { label: tr('Baños'), value: p.bathrooms?.toString() ?? '' },
          { label: tr('Huéspedes'), value: p.max_guests?.toString() ?? '' },
        ],
      },
      {
        title: tr('Ubicación'),
        rows: [
          { label: tr('Edificio'), value: p.building_name ?? '' },
          { label: tr('Zona'), value: p.zone ?? '' },
          { label: tr('Dirección'), value: p.address ?? '' },
          {
            label: tr('Mapa'),
            value: coords ? tr('Abrir en Google Maps') : '',
            href: coords ? `https://www.google.com/maps/search/?api=1&query=${p.lat},${p.lng}` : undefined,
          },
        ],
      },
    ] as { title: string; rows: { label: string; value: string; href?: string }[] }[];
  });

  private readonly peopleById = computed(() => new Map(this.store.people().map((x) => [x.user_id, x])));

  protected roleOf(userId: string): string {
    return this.peopleById().get(userId)?.role_name ?? '';
  }

  /** Asignables: quien ejecuta tareas primero; propietarios: el rol owner primero. */
  protected pickerPeople(kind: 'assigned' | 'owners'): PickerPerson[] {
    return this.store
      .people()
      .filter((x) => (kind === 'owners' ? x.role_key === 'owner' || this.draftTeam().includes(x.user_id) : x.role_key !== 'owner'))
      .map((x) => ({ id: x.user_id, name: x.full_name, detail: `${x.role_name} · ${x.email}`, muted: x.status === 'suspended' }));
  }

  protected teamDirty(kind: 'assigned' | 'owners'): boolean {
    const p = this.store.property();
    if (!p) return false;
    const cur = (kind === 'owners' ? p.owners : p.assigned).map((x) => x.user_id).sort();
    const next = [...this.draftTeam()].sort();
    return cur.join() !== next.join();
  }

  protected resetTeam(): void {
    const p = this.store.property();
    if (p) this.draftTeam.set((this.tab() === 'propietarios' ? p.owners : p.assigned).map((x) => x.user_id));
  }

  protected saveTeam(kind: 'assigned' | 'owners'): void {
    void this.store.setTeam(kind, this.draftTeam());
  }

  protected sectionsOf(t: ChecklistTemplate): { title: string; items: ChecklistItem[] }[] {
    const out: { title: string; items: ChecklistItem[] }[] = [];
    for (const it of t.items) {
      const last = out[out.length - 1];
      if (last && last.title === it.section) last.items.push(it);
      else out.push({ title: it.section, items: [it] });
    }
    return out;
  }

  /** Dentro de la ficha la propiedad ya se sabe: "editó los datos" basta. */
  protected phrase(r: AuditRecord): string {
    const text = IN_PROPERTY[r.action] ?? auditPhrase(r);
    return text.replace(/^./, (c) => c.toLowerCase());
  }

  /** "Cambió: nombre, huéspedes" a partir del antes y el después. */
  protected changes(r: AuditRecord): string | null {
    if (r.action !== 'property.updated' || !r.before || !r.after) return null;
    const keys = Object.keys(FIELD_LABEL).filter((k) => JSON.stringify(r.before![k]) !== JSON.stringify(r.after![k]));
    if (r.after['access_info_changed']) keys.push('has_access_info');
    const labels = [...new Set(keys.map((k) => FIELD_LABEL[k]))];
    return labels.length ? tr('Cambió {0}', labels.join(', ')) : null;
  }

  protected setTab(v: string): void {
    void this.router.navigate([], { queryParams: { seccion: v === 'datos' ? null : v }, replaceUrl: true });
  }

  protected go(code: string): void {
    void this.router.navigate(['/propiedades', code], { queryParamsHandling: 'preserve' });
  }

  protected back(): void {
    void this.router.navigate(['/propiedades']);
  }

  protected reload(): void {
    void this.store.load(this.code());
  }

  protected openEdit(): void {
    this.store.clearSaveError();
    this.editing.set(true);
  }

  protected async saveData(draft: PropertyDraft): Promise<void> {
    const before = this.store.property()?.code;
    if (await this.store.update(draft)) {
      this.editing.set(false);
      if (before && draft.code !== before) void this.router.navigate(['/propiedades', draft.code], { replaceUrl: true });
    }
  }

  protected setTemplate(id: string): void {
    void this.store.update({ checklist_template_id: id || null }, 'checklist', id ? tr('Checklist actualizado.') : tr('La propiedad quedó sin checklist.'));
  }

  protected async saveAccess(): Promise<void> {
    if (await this.store.update({ access_info: this.accessDraft().trim() }, 'acceso', tr('Acceso guardado y cifrado.'))) this.accessDraft.set('');
  }

  protected async clearAccess(): Promise<void> {
    const ok = await this.confirm.ask({
      title: tr('¿Borrar la información de acceso?'),
      message: tr('El equipo dejará de ver llaves, códigos y wifi de esta propiedad.'),
      confirmLabel: tr('Borrar acceso'),
      tone: 'danger',
    });
    if (ok) void this.store.update({ access_info: null }, 'acceso', tr('Acceso borrado.'));
  }

  protected pickPhoto(e: Event): void {
    const input = e.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      this.toast.error(tr('La foto pesa más de 5 MB. Usa una más liviana.'));
      return;
    }
    void this.store.uploadCover(file);
  }

  protected removePhoto(): void {
    this.menu.set(false);
    void this.store.update({ cover_file_id: null }, 'foto', tr('Foto quitada. Se muestra la ilustración.'));
  }

  protected async toggleActive(): Promise<void> {
    this.menu.set(false);
    const p = this.store.property()!;
    if (p.is_active) {
      const ok = await this.confirm.ask({
        title: tr('¿Desactivar {0}?', p.code),
        message: tr('Deja de aparecer para programar limpiezas. Sus datos e historial se conservan.'),
        confirmLabel: tr('Desactivar'),
      });
      if (!ok) return;
    }
    void this.store.update({ is_active: !p.is_active }, 'estado', p.is_active ? tr('Propiedad desactivada.') : tr('Propiedad activada.'));
  }

  protected async remove(): Promise<void> {
    this.menu.set(false);
    const p = this.store.property()!;
    const ok = await this.confirm.ask({
      title: tr('¿Borrar {0}?', p.name),
      message: tr('Desaparece de la lista y el código queda libre. Su historial se conserva en la bitácora.'),
      confirmLabel: tr('Borrar propiedad'),
      tone: 'danger',
    });
    if (ok && (await this.store.remove())) void this.router.navigate(['/propiedades']);
  }
}
