import { Injectable, computed, inject, signal } from '@angular/core';
import { ToastService } from '../../../core/services/toast.service';
import { SessionStore } from '../../../core/store/session.store';
import { ApiError, toApiError } from '../../../core/http/api-error';
import { EvaluationsApi, UnitOption } from '../services/evaluations-api.service';
import {
  CatalogTemplate,
  EvalPerson,
  EvalTemplate,
  EvalTemplateDraft,
  Evaluation,
  EvaluationContent,
  EvaluationDetail,
  EvaluationDraft,
} from '../models/evaluation.model';
import { tr } from '../../../core/i18n/i18n';

/**
 * Tienda de Evaluaciones (fase07.md §4.8): la usan la pestaña de RRHH y la
 * ficha del colaborador. `load` admite dejar fija a una persona.
 */
@Injectable()
export class EvaluationsStore {
  private readonly api = inject(EvaluationsApi);
  private readonly toast = inject(ToastService);
  private readonly session = inject(SessionStore);

  readonly canManage = computed(() => this.session.can('hr.evaluations.manage'));
  readonly canEvaluate = computed(() => this.session.canAny(['hr.evaluations.team', 'hr.evaluations.manage']));

  readonly list = signal<readonly Evaluation[] | null>(null);
  readonly next = signal<string | null>(null);
  readonly people = signal<readonly EvalPerson[]>([]);
  readonly units = signal<readonly UnitOption[]>([]);
  readonly templates = signal<readonly EvalTemplate[] | null>(null);
  readonly catalog = signal<readonly CatalogTemplate[] | null>(null);
  readonly detail = signal<EvaluationDetail | null>(null);
  readonly error = signal<string | null>(null);
  readonly detailError = signal<string | null>(null);
  readonly busy = signal<string | null>(null);
  readonly saveError = signal<ApiError | null>(null);

  /** Filtros de la lista (los aplica la API). */
  readonly person = signal('');
  readonly template = signal('');
  readonly pending = signal(false);

  private seq = 0;

  async load(): Promise<void> {
    if (!this.canEvaluate()) return;
    this.error.set(null);
    try {
      const [templates, people] = await Promise.all([this.api.templates(), this.api.people(), this.reload()]);
      this.templates.set(templates);
      this.people.set(people);
    } catch (e) {
      this.error.set(toApiError(e).detail);
    }
  }

  /** Vuelve a pedir la lista con los filtros puestos. */
  async reload(): Promise<void> {
    const seq = ++this.seq;
    const page = await this.api.list(this.filter());
    if (seq !== this.seq) return;
    this.list.set(page.items);
    this.next.set(page.next_cursor);
  }

  async filterBy(patch: { person?: string; template?: string; pending?: boolean }): Promise<void> {
    if (patch.person !== undefined) this.person.set(patch.person);
    if (patch.template !== undefined) this.template.set(patch.template);
    if (patch.pending !== undefined) this.pending.set(patch.pending);
    await this.guard('filter', () => this.reload());
  }

  async more(): Promise<void> {
    const cursor = this.next();
    if (!cursor) return;
    await this.guard('more', async () => {
      const page = await this.api.list({ ...this.filter(), cursor });
      this.list.update((l) => [...(l ?? []), ...page.items]);
      this.next.set(page.next_cursor);
    });
  }

  async open(id: string): Promise<void> {
    if (this.detail()?.id !== id) this.detail.set(null);
    this.detailError.set(null);
    try {
      this.detail.set(await this.api.get(id));
    } catch (e) {
      this.detailError.set(toApiError(e).detail);
    }
  }

  async loadUnits(): Promise<void> {
    if (this.units().length) return;
    try {
      this.units.set(await this.api.units());
    } catch {
      this.units.set([]);
    }
  }

  async create(d: EvaluationDraft, shared: boolean): Promise<EvaluationDetail | null> {
    return this.save('evaluation', () => this.api.create(d), shared ? tr('Evaluación guardada. La persona la ve en la app para dar su acuse.') : tr('Evaluación guardada. Es interna: la persona no la ve.'));
  }
  async update(id: string, c: EvaluationContent): Promise<EvaluationDetail | null> {
    return this.save('evaluation', () => this.api.update(id, c), tr('Evaluación corregida.'));
  }
  async acknowledge(id: string, note: string | null): Promise<EvaluationDetail | null> {
    return this.save('ack', () => this.api.acknowledge(id, note), tr('Diste tu acuse.'));
  }
  async remove(e: Evaluation): Promise<boolean> {
    return this.guard('remove', async () => {
      await this.api.remove(e.id);
      this.toast.success(tr('Evaluación borrada.'));
      await this.refresh();
    });
  }

  // --- Formatos ---

  async loadCatalog(): Promise<void> {
    if (!this.canManage()) return;
    await this.guard('catalog', async () => this.catalog.set(await this.api.catalog()));
  }

  async adopt(c: CatalogTemplate): Promise<EvalTemplate | null> {
    let copy: EvalTemplate | null = null;
    await this.guard(`adopt:${c.key}`, async () => {
      copy = await this.api.adopt(c.key);
      this.toast.success(tr('“{0}” ya está en tus formatos.', copy.name));
      await this.refreshTemplates();
    });
    return copy;
  }

  async saveTemplate(id: string | null, d: EvalTemplateDraft): Promise<EvalTemplate | null> {
    this.busy.set('template');
    this.saveError.set(null);
    try {
      const t = id ? await this.api.updateTemplate(id, d) : await this.api.createTemplate(d);
      this.toast.success(id ? tr('Formato guardado. Las evaluaciones ya hechas no cambian.') : tr('Formato “{0}” creado.', t.name));
      await this.refreshTemplates();
      return t;
    } catch (e) {
      this.saveError.set(toApiError(e));
      return null;
    } finally {
      this.busy.set(null);
    }
  }

  async removeTemplate(t: EvalTemplate): Promise<boolean> {
    return this.guard(`template:${t.id}`, async () => {
      await this.api.removeTemplate(t.id);
      this.toast.success(tr('Formato borrado.'));
      if (this.template() === t.id) this.template.set('');
      await Promise.all([this.refreshTemplates(), this.reload()]);
    });
  }

  private filter() {
    return { employee_id: this.person() || undefined, template_id: this.template() || undefined, pending: this.pending() };
  }

  private async refreshTemplates(): Promise<void> {
    this.templates.set(await this.api.templates());
    if (this.canManage()) this.catalog.set(await this.api.catalog());
  }

  private async refresh(): Promise<void> {
    const [people] = await Promise.all([this.canEvaluate() ? this.api.people() : Promise.resolve([]), this.reload()]);
    this.people.set(people);
  }

  /** Guarda una evaluación; los errores de campo quedan en `saveError`. */
  private async save(key: string, fn: () => Promise<EvaluationDetail>, ok: string): Promise<EvaluationDetail | null> {
    this.busy.set(key);
    this.saveError.set(null);
    try {
      const e = await fn();
      this.toast.success(ok);
      this.detail.set(e);
      void this.refresh().catch(() => undefined);
      return e;
    } catch (err) {
      this.saveError.set(toApiError(err));
      return null;
    } finally {
      this.busy.set(null);
    }
  }

  private async guard(key: string, fn: () => Promise<unknown>): Promise<boolean> {
    this.busy.set(key);
    try {
      await fn();
      return true;
    } catch (e) {
      this.toast.error(toApiError(e).detail);
      return false;
    } finally {
      this.busy.set(null);
    }
  }
}
