import { ChangeDetectionStrategy, Component, ElementRef, Injector, afterNextRender, computed, inject, input, linkedSignal, model } from '@angular/core';
import { Permission } from '../../../../core/auth/permissions';
import { SessionStore } from '../../../../core/store/session.store';
import { InkIconComponent } from '../../../../shared/atoms/ink-icon/ink-icon.component';
import { InkToolComponent } from '../../../../shared/atoms/ink-tool/ink-tool.component';
import { PickTileComponent } from '../../../../shared/molecules/pick-tile/pick-tile.component';
import { SegmentOption, SegmentedComponent } from '../../../../shared/molecules/segmented/segmented.component';
import { AccessPreset, ModuleAccess, isGrantable, permissionLabel, presetKeys, presetOf, roleAccess, setPermission } from '../../models/permission-labels';
import { tr } from '../../../../core/i18n/i18n';

/**
 * Tablero de acceso de un rol. Arriba, los módulos dibujados con una barra de
 * cuánto puede en cada uno, siempre en el mismo lugar: al pasar de un rol a
 * otro se ve qué cambia. Al tocar uno se abre lo que puede hacer ahí, permiso
 * por permiso. Con `editable`, cada permiso es una ficha que se prende y se
 * apaga, y el módulo entero se ajusta de un toque (nada, solo ver, todo). Lo
 * que un permiso necesita se prende o se apaga con él, y se dice.
 *
 * En el teléfono el detalle se abre debajo de la fila que se tocó; con más
 * ancho va al final, para que los módulos no se muevan.
 */
@Component({
  selector: 'app-role-board',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [InkIconComponent, InkToolComponent, PickTileComponent, SegmentedComponent],
  template: `
    <ul class="board" [attr.aria-label]="tr('Acceso por módulo')">
      @for (m of modules(); track m.module) {
        <li>
          <button type="button" class="cell group" [class]="(m.module === current() ? 'is-open on-dark ' : '') + 'is-' + m.level" [attr.aria-pressed]="m.module === current()" (click)="show(m.module)">
            <app-ink-icon [name]="m.ink" [size]="42" />
            <b>{{ m.module }}</b>
            <span class="meter" aria-hidden="true">@for (p of m.items; track p.key) { <i [class.is-on]="$index < filled(m)"></i> }</span>
            <span class="level">{{ levelOf(m) }}</span>
          </button>
        </li>
        @if (m.module === current()) {
          <li class="detail">
            <div class="head">
              <h3 class="section-title">{{ m.module }}</h3>
              @if (editable()) {
                <app-segmented class="presets" [options]="presetsOf(m)" [value]="preset()" (valueChange)="apply(m, $event)" [ariaLabel]="tr('Acceso a {0}', m.module)" />
              }
            </div>
            @if (editable()) {
              <div class="tiles">
                @for (p of m.items; track p.key) {
                  <app-pick-tile [label]="p.label" [ink]="p.ink" [checked]="has().has(p.key)" [disabled]="!grantable(p.key)" (picked)="toggle(p.key, $event)" />
                }
              </div>
              <p class="note" role="status">{{ note() }}</p>
              @if (anyLocked(m)) { <p class="note">{{ tr('Los del candado no los puedes dar porque tú no los tienes.') }}</p> }
            } @else {
              @if (m.can.length) {
                <ul class="can" [attr.aria-label]="tr('Puede')">
                  @for (p of m.can; track p.key) { <li class="group"><app-ink-tool [name]="p.ink" [size]="36" /> {{ p.label }}</li> }
                </ul>
              }
              @if (m.cannot.length) {
                <h4>{{ m.can.length ? tr('No puede') : tr('No entra a este módulo') }}</h4>
                <ul class="can is-off">
                  @for (p of m.cannot; track p.key) { <li><app-ink-tool [name]="p.ink" [size]="26" /> {{ p.label }}</li> }
                </ul>
              }
            }
          </li>
        }
      }
    </ul>
  `,
  styles: `
    :host { display: block; container-type: inline-size; }
    .board { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); grid-auto-flow: dense; gap: 6px; }
    .board > li { display: grid; min-width: 0; }
    .cell { display: flex; min-width: 0; flex-direction: column; align-items: flex-start; padding: 12px 8px; border-radius: var(--radius-card); text-align: left; color: var(--color-primary); transition: background-color var(--dur-fast), color var(--dur-fast); }
    .cell:hover { background: rgb(var(--primary-rgb) / 0.06); }
    b { max-width: 100%; margin: 10px 0 12px; font-size: 12.5px; line-height: 1.3; hyphens: auto; }
    .meter { display: flex; width: 100%; gap: 2px; margin-top: auto; }
    .meter i { height: 6px; flex: 1; border-radius: 2px; background: rgb(var(--primary-rgb) / 0.14); transition: background-color var(--dur-base); }
    .meter .is-on { background: var(--color-primary); }
    .level { margin-top: 7px; font-size: 12.5px; color: var(--color-text-body); }
    .is-none:not(.is-open) app-ink-icon { filter: grayscale(1); opacity: 0.5; }
    .is-none:not(.is-open) b { font-weight: 500; color: var(--color-text-body); }
    .is-open, .is-open:hover { background: var(--color-primary); color: #fff; }
    .is-open .level { color: rgb(255 255 255 / 0.84); }
    .is-open .meter i { background: rgb(255 255 255 / 0.26); }
    .is-open .meter .is-on { background: #fff; }
    .board > .detail { display: block; grid-column: 1 / -1; scroll-margin-block: 90px 130px; margin-bottom: 8px; padding: 16px 12px; border-radius: var(--radius-card); background: rgb(var(--primary-rgb) / 0.05); animation: detail-in var(--dur-base) var(--ease-enter); }
    @keyframes detail-in { from { opacity: 0; transform: translateY(6px); } }
    .head { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px 24px; margin-bottom: 16px; }
    .presets { width: min(100%, 320px); }
    .note { max-width: 68ch; font-size: 14px; line-height: 1.5; color: var(--color-text-body); }
    .note:not(:empty) { margin-top: 14px; }
    .tiles { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
    .can { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 240px), 1fr)); gap: 16px 28px; }
    .can li { display: flex; align-items: center; gap: 14px; font-size: 15px; font-weight: 600; line-height: 1.35; color: var(--color-primary); }
    h4 { margin: 26px 0 14px; padding-top: 18px; border-top: 1px solid rgb(var(--primary-rgb) / 0.12); font-size: 13.5px; font-weight: 700; color: var(--color-text-body); }
    .head + h4 { margin-top: 0; }
    .is-off { gap: 12px 28px; }
    .is-off li { gap: 11px; font-size: 14px; font-weight: 400; color: var(--color-text-body); }
    .is-off app-ink-tool { filter: grayscale(1); opacity: 0.55; }
    @container (min-width: 560px) {
      .board { grid-template-columns: repeat(5, minmax(0, 1fr)); }
      .cell { padding: 14px; }
      b { font-size: 14px; }
      .board > .detail { order: 1; margin: 14px 0 0; padding: 26px 0 8px; border-radius: 0; background: none; border-top: 1px solid rgb(var(--primary-rgb) / 0.14); }
      .tiles { grid-template-columns: repeat(auto-fill, minmax(196px, 1fr)); }
    }
    @container (min-width: 860px) { .board { grid-template-columns: repeat(7, minmax(0, 1fr)); } }
    @container (min-width: 1720px) { .board { grid-template-columns: repeat(13, minmax(0, 1fr)); } }
    @media (prefers-reduced-motion: reduce) { .board > .detail { animation: none; } }
  `,
})
export class RoleBoardComponent {
  protected readonly tr = tr;
  private readonly session = inject(SessionStore);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);

  readonly permissions = model.required<readonly Permission[]>();
  readonly editable = input(false);
  /** Módulo que se tocó. Lo guarda la pantalla: sigue abierto al editar y al cambiar de rol, para poder compararlos. */
  readonly open = model<string | null>(null);

  protected readonly has = computed<ReadonlySet<Permission>>(() => new Set(this.permissions()));
  protected readonly modules = computed(() => roleAccess(this.has()));
  /** Sin haber tocado ninguno, abre donde más puede hacer, sin contar lo suyo (*.own): es lo que define al rol. */
  protected readonly current = computed(() => {
    const weight = (m: ModuleAccess) => m.can.filter((p) => !p.key.endsWith('.own')).length;
    return this.open() ?? this.modules().reduce((top, m) => (weight(m) > weight(top) ? m : top)).module;
  });
  protected readonly preset = computed(() => presetOf(this.modules().find((m) => m.module === this.current())!, this.has(), (p) => this.grantable(p)));

  /** Lo que se movió junto con lo último que se tocó; se borra al ver otro módulo. */
  protected readonly note = linkedSignal<string | null, string>({ source: this.current, computation: () => '' });

  /** Abre un módulo y lo trae a la vista: en pantallas bajas el detalle queda fuera. */
  protected show(module: string): void {
    this.open.set(module);
    afterNextRender(
      () => {
        const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
        this.host.nativeElement.querySelector('.detail')?.scrollIntoView({ block: 'nearest', behavior: calm ? 'auto' : 'smooth' });
      },
      { injector: this.injector },
    );
  }

  protected filled(m: ModuleAccess): number {
    return m.level === 'full' ? m.items.length : m.can.length;
  }
  protected levelOf(m: ModuleAccess): string {
    return m.level === 'full' ? tr('Todo') : m.level === 'none' ? tr('Sin acceso') : tr('{0} de {1}', m.can.length, m.items.length);
  }
  protected presetsOf(m: ModuleAccess): readonly SegmentOption[] {
    const read = presetKeys(m, 'read').length;
    return [
      { value: 'none', label: tr('Nada') },
      ...(read && read < m.items.length ? [{ value: 'read', label: tr('Solo ver') }] : []),
      { value: 'all', label: tr('Todo') },
    ];
  }

  protected grantable(p: Permission): boolean {
    return isGrantable(this.session, p);
  }
  protected anyLocked(m: ModuleAccess): boolean {
    return m.items.some((p) => !this.grantable(p.key));
  }

  protected toggle(p: Permission, on: boolean): void {
    const next = setPermission(this.permissions(), p, on, (x) => this.grantable(x));
    this.permissions.set(next.permissions);
    const also = next.also.map((x) => `«${permissionLabel(x)}»`).join(', ');
    this.note.set(!also ? '' : on ? tr('También prendimos {0}: sin eso no funciona.', also) : tr('También apagamos {0}: sin lo que quitaste no funciona.', also));
  }

  /** Cambia el módulo entero; lo que quien edita no puede dar se queda como está. */
  protected apply(m: ModuleAccess, preset: string): void {
    const want = presetKeys(m, preset as AccessPreset);
    const mine = m.items.map((p) => p.key).filter((k) => this.grantable(k));
    this.permissions.update((l) => [...l.filter((k) => !mine.includes(k)), ...mine.filter((k) => want.includes(k))]);
    this.note.set('');
  }
}
