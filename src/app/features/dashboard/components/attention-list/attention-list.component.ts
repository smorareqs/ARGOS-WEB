import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { InkIconComponent, InkIconName } from '../../../../shared/atoms/ink-icon/ink-icon.component';
import { AlertKind, DashboardAlert } from '../../models/dashboard.model';
import { tr } from '../../../../core/i18n/i18n';

const KIND_ICON: Record<AlertKind, InkIconName> = {
  incident: 'wrench',
  maintenance: 'wrench',
  late: 'clock',
  inventory: 'box',
};

/**
 * Lo pendiente en Inicio (segunda vuelta, 2026-12-07). Cada alerta es una
 * fila suave con su dibujo a tinta, el aviso en dos líneas como máximo y su
 * acción; "Yo la atiendo" le dice al equipo que alguien ya va. La cabecera de la
 * sección (título y "Ver todas") la pone la página. Una alerta reconocida
 * sigue en la lista hasta resolverse, ya sin ese botón.
 */
@Component({
  selector: 'app-attention-list',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [InkIconComponent],
  template: `
    <ul class="flex flex-col gap-2">
      @for (a of alerts(); track a.id; let i = $index) {
        <li class="row group reveal" [style.--i]="2 + i" animate.leave="row-out">
          <app-ink-icon class="shrink-0" [name]="icon(a.kind)" [size]="34" />
          @let t = split(a.title);
          <p class="title" [title]="a.title">@if (t.lead) {<b>{{ t.lead }}</b>}{{ t.rest }}</p>
          <div class="acts">
            <button type="button" class="act" (click)="act.emit(a)">{{ a.action }}</button>
            @if (canManage() && !a.acknowledged) {
              <button type="button" class="ack" [attr.aria-label]="tr('Yo la atiendo: {0}', a.title)" (click)="ack.emit(a)">{{ tr('Yo la atiendo') }}</button>
            }
          </div>
        </li>
      } @empty {
        <li class="row">
          <app-ink-icon class="shrink-0" name="sun" [size]="34" />
          <p class="title">{{ tr('Todo al día. No hay nada pendiente.') }}</p>
        </li>
      }
    </ul>
  `,
  styles: `
    :host { display: block; }
    .row { display: flex; flex-wrap: wrap; align-items: center; gap: 10px 14px; padding: 12px 14px; border-radius: var(--radius-card);
      background: var(--color-surface); box-shadow: 0 1px 2px rgb(var(--primary-rgb) / 0.05), 0 4px 14px rgb(var(--primary-rgb) / 0.045); }
    .title { flex: 1 1 220px; min-width: 0; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden;
      font-size: 13.5px; line-height: 1.45; color: var(--color-text-body); text-wrap: pretty; }
    .title b { font-weight: 700; color: var(--color-primary); }
    .acts { display: flex; align-items: center; gap: 4px; margin-left: auto; }
    .act { height: 32px; padding: 0 14px; border-radius: var(--radius-field); background: var(--color-teal-washed); color: var(--color-primary);
      font-size: 12.5px; font-weight: 700; transition: background var(--dur-fast), color var(--dur-fast); }
    .act:hover { background: var(--color-primary); color: #fff; }
    .ack { height: 32px; padding: 0 10px; border-radius: var(--radius-field); font-size: 12.5px; font-weight: 600; color: var(--color-text-body); transition: background var(--dur-fast); }
    .ack:hover { background: var(--color-surface-soft); }
    .act:focus-visible, .ack:focus-visible { outline: 2px solid var(--color-primary); outline-offset: 2px; }
  `,
})
export class AttentionListComponent {
  protected readonly tr = tr;
  readonly alerts = input.required<readonly DashboardAlert[]>();
  readonly canManage = input<boolean>(false);

  readonly act = output<DashboardAlert>();
  readonly ack = output<DashboardAlert>();

  /** "Preventivo vencido: Elevador A…" → lo de antes de los dos puntos en negrita, el resto normal. */
  protected split(title: string): { lead: string | null; rest: string } {
    const i = title.indexOf(': ');
    return i > 0 && i < 40 ? { lead: title.slice(0, i), rest: ' ' + title.slice(i + 2) } : { lead: null, rest: title };
  }

  protected icon(kind: AlertKind): InkIconName {
    return KIND_ICON[kind];
  }
}
