import { Injectable, inject } from '@angular/core';
import { ROLE_NAMES } from '../../../core/auth/permissions';
import { SessionStore } from '../../../core/store/session.store';
import { mockTenantKey } from '../../../core/mocks/demo-seed';
import { opsProperties } from '../../../core/mocks/demo-ops';
import { MockTable, isoFromToday, latency, uid } from '../../../core/mocks/mock-utils';
import { ApiError } from '../../../core/http/api-error';
import { Page } from '../../../core/http/page';
import { dayKey } from '../../../shared/utils/time';
import { Area } from '../models/plan.model';
import {
  CatalogTemplate,
  EvalAnswer,
  EvalPerson,
  EvalTemplate,
  EvalTemplateDraft,
  Evaluation,
  EvaluationContent,
  EvaluationDetail,
  EvaluationDraft,
  gradeOf,
  itemsOf,
  missingOf,
  ratingsOf,
  toAnswerMap,
} from '../models/evaluation.model';
import { DemoStaff, demoStaff } from './hr-demo';
import { EvaluationFilter, EvaluationsApi, UnitOption } from './evaluations-api.service';

type CatalogRow = Omit<CatalogTemplate, 'adopted'>;

const AREA_OF: Record<string, Area> = {
  [ROLE_NAMES.cleaner]: 'housekeeping',
  [ROLE_NAMES.maintenance]: 'maintenance',
  [ROLE_NAMES.security]: 'security',
  [ROLE_NAMES.supervisor]: 'admin',
};

const invalid = (location: string, message: string) => new ApiError(422, 'Revisa los datos.', [{ location, message }]);

/** Evaluaciones simuladas por empresa (localStorage) para el modo demo. */
@Injectable()
export class MockEvaluationsApi extends EvaluationsApi {
  private readonly session = inject(SessionStore);
  private rows: CatalogRow[] | null = null;

  private get tenant(): string {
    return mockTenantKey(this.session.tenant());
  }
  /** La copia de las plantillas de ARGOS solo se descarga en modo demo. */
  private async argos(): Promise<CatalogRow[]> {
    this.rows ??= (await import('./evaluation-catalog.mock.json')).default as unknown as CatalogRow[];
    return this.rows;
  }
  private async templatesTable(): Promise<MockTable<EvalTemplate>> {
    const rows = await this.argos();
    const t = this.tenant;
    return new MockTable<EvalTemplate>(`evaluation_templates_${t}`, () => (t === 'tn_garrent' ? rows.map((r) => fromCatalog(r, `evt_${r.key}`, r.name)) : []));
  }
  private async table(): Promise<MockTable<EvaluationDetail>> {
    const rows = await this.argos();
    const t = this.tenant;
    return new MockTable<EvaluationDetail>(`evaluations_${t}`, () => (t === 'tn_garrent' ? seed(rows, demoStaff(t)) : []));
  }

  async list(f: EvaluationFilter = {}): Promise<Page<Evaluation>> {
    await latency(350, 650);
    const items = (await this.table())
      .all()
      .filter((e) => this.sees(e) && (!f.employee_id || e.employee_id === f.employee_id) && (!f.template_id || e.template_id === f.template_id) && (!f.pending || (e.shared && !e.acknowledged_at)))
      .sort((a, b) => b.evaluated_on.localeCompare(a.evaluated_on) || b.created_at.localeCompare(a.created_at))
      .map((e) => this.withCan(e));
    return { items, next_cursor: null };
  }

  async get(id: string): Promise<EvaluationDetail> {
    await latency(200, 400);
    return this.withCan(await this.find(id));
  }

  async create(d: EvaluationDraft): Promise<EvaluationDetail> {
    await latency(450, 750);
    const t = (await this.templatesTable()).all().find((x) => x.id === d.template_id);
    if (!t) throw new ApiError(404, 'El formato no existe.');
    const who = this.team().find((e) => e.id === d.employee_id);
    if (!who) throw invalid('body.employee_id', 'Elige a un colaborador activo de tu área.');
    const now = new Date().toISOString();
    const e: EvaluationDetail = {
      ...person(who), id: uid('ev'), template_id: t.id, template_name: t.name, definition: t.definition, shared: t.definition.share_with_employee,
      evaluator_id: this.session.user()?.id ?? null, evaluator_name: this.session.user()?.nombre ?? 'Tú',
      acknowledged_at: null, acknowledgement_note: null, created_at: now, updated_at: now, can: { edit: true, acknowledge: false },
      ...this.content(t.definition, d),
    };
    (await this.table()).update((list) => [e, ...list]);
    return e;
  }

  async update(id: string, c: EvaluationContent): Promise<EvaluationDetail> {
    await latency(400, 700);
    const cur = await this.editable(id);
    const next = { ...cur, ...this.content(cur.definition, c), updated_at: new Date().toISOString() };
    (await this.table()).update((list) => list.map((x) => (x.id === id ? next : x)));
    return this.withCan(next);
  }

  async remove(id: string): Promise<void> {
    await latency(300, 500);
    await this.editable(id);
    (await this.table()).update((list) => list.filter((x) => x.id !== id));
  }

  async acknowledge(id: string, note: string | null): Promise<EvaluationDetail> {
    await latency(300, 500);
    const cur = await this.find(id);
    if (!this.withCan(cur).can.acknowledge) throw new ApiError(404, 'La evaluación no existe.');
    const next = { ...cur, acknowledged_at: new Date().toISOString(), acknowledgement_note: note?.trim() || null };
    (await this.table()).update((list) => list.map((x) => (x.id === id ? next : x)));
    return this.withCan(next);
  }

  async people(): Promise<EvalPerson[]> {
    await latency(200, 400);
    const all = (await this.table()).all();
    return this.team().map((e) => {
      const p = person(e);
      const days = all.filter((x) => x.employee_id === e.id).map((x) => x.evaluated_on).sort();
      return { employee_id: p.employee_id, user_id: p.user_id, full_name: p.employee_name, position: p.position, area: p.area, last_evaluated: days.at(-1) ?? null };
    });
  }

  async units(): Promise<UnitOption[]> {
    return opsProperties(this.tenant).map(({ id, code, name }) => ({ id, code, name }));
  }

  async templates(): Promise<EvalTemplate[]> {
    await latency(250, 450);
    const all = (await this.table()).all();
    return (await this.templatesTable())
      .all()
      .map((t) => ({ ...t, evaluations_count: all.filter((e) => e.template_id === t.id).length }))
      .sort((a, b) => a.name.localeCompare(b.name, 'es'));
  }

  async createTemplate(d: EvalTemplateDraft): Promise<EvalTemplate> {
    await latency(400, 700);
    await this.checkTemplate(d, null);
    const now = new Date().toISOString();
    const t: EvalTemplate = { ...d, id: uid('evt'), catalog_key: null, evaluations_count: 0, created_at: now, updated_at: now };
    (await this.templatesTable()).update((list) => [...list, t]);
    return t;
  }

  async updateTemplate(id: string, d: EvalTemplateDraft): Promise<EvalTemplate> {
    await latency(400, 700);
    await this.checkTemplate(d, id);
    const next = (await this.templatesTable()).update((list) => list.map((t) => (t.id === id ? { ...t, ...d, updated_at: new Date().toISOString() } : t)));
    return next.find((t) => t.id === id)!;
  }

  async removeTemplate(id: string): Promise<void> {
    await latency(300, 500);
    (await this.templatesTable()).update((list) => list.filter((t) => t.id !== id));
    (await this.table()).update((list) => list.map((e) => (e.template_id === id ? { ...e, template_id: null } : e)));
  }

  async catalog(): Promise<CatalogTemplate[]> {
    await latency(250, 450);
    const mine = new Set((await this.templatesTable()).all().map((t) => t.catalog_key));
    return (await this.argos()).map((c) => ({ ...c, adopted: mine.has(c.key) }));
  }

  async adopt(key: string): Promise<EvalTemplate> {
    await latency(350, 600);
    const c = (await this.argos()).find((x) => x.key === key);
    if (!c) throw new ApiError(404, 'Esa plantilla de ARGOS no existe.');
    const table = await this.templatesTable();
    const names = new Set(table.all().map((t) => t.name.toLowerCase()));
    let name = c.name;
    for (let n = 2; names.has(name.toLowerCase()); n++) name = `${c.name} (${n})`;
    const t = fromCatalog(c, uid('evt'), name);
    table.update((list) => [...list, t]);
    return t;
  }

  // --- Reglas ---

  /** Personas que evalúa quien entró: todas, o las de su área. */
  private team(): DemoStaff[] {
    const staff = demoStaff(this.tenant).filter((e) => e.user_id !== this.session.user()?.id);
    if (this.session.can('hr.evaluations.manage')) return staff;
    const role = this.session.user()?.roleKey;
    const area = role === 'housekeeper' ? 'housekeeping' : role === 'maintenance_lead' ? 'maintenance' : null;
    if (role === 'supervisor') return staff;
    return staff.filter((e) => AREA_OF[e.role] === area);
  }
  private sees(e: Evaluation): boolean {
    if (e.user_id === this.session.user()?.id) return e.shared;
    return this.team().some((x) => x.id === e.employee_id);
  }
  private withCan(e: EvaluationDetail): EvaluationDetail {
    const me = this.session.user()?.id;
    const mine = e.user_id === me;
    const edit = !mine && !e.acknowledged_at && (this.session.can('hr.evaluations.manage') || e.evaluator_id === me);
    return { ...e, can: { edit, acknowledge: mine && e.shared && !e.acknowledged_at } };
  }
  private async find(id: string): Promise<EvaluationDetail> {
    const e = (await this.table()).all().find((x) => x.id === id);
    if (!e || !this.sees(e)) throw new ApiError(404, 'La evaluación no existe.');
    return e;
  }
  private async editable(id: string): Promise<EvaluationDetail> {
    const e = await this.find(id);
    if (e.acknowledged_at) throw new ApiError(409, 'El colaborador ya dio su acuse: la evaluación no se puede cambiar.');
    return e;
  }
  private content(def: EvaluationDetail['definition'], c: EvaluationContent) {
    if (c.evaluated_on > dayKey()) throw invalid('body.evaluated_on', 'La fecha no es válida o es futura.');
    const map = toAnswerMap(c.answers);
    const missing = missingOf(def, map)[0];
    if (missing) throw invalid(`body.answers.${missing.id}`, `Falta responder “${missing.label}”.`);
    const r = gradeOf(def, map);
    if (!r.max) throw invalid('body.answers', 'Califica al menos un punto.');
    const unit = c.property_id ? opsProperties(this.tenant).find((p) => p.id === c.property_id) : null;
    return {
      evaluated_on: c.evaluated_on, answers: c.answers, score: r.score, max_score: r.max, percent: r.percent,
      result_label: r.band?.label ?? null, result_tone: r.band?.tone ?? null,
      property_id: unit?.id ?? null, property_code: unit?.code ?? null, property_name: unit?.name ?? null,
    };
  }
  private async checkTemplate(d: EvalTemplateDraft, id: string | null): Promise<void> {
    const taken = (await this.templatesTable()).all().some((t) => t.id !== id && t.name.toLowerCase() === d.name.trim().toLowerCase());
    if (taken) throw invalid('body.name', 'Ya hay un formato con ese nombre.');
    if (!ratingsOf(d.definition).length) throw invalid('body.definition.sections', 'Agrega al menos un punto que se califique con la escala.');
  }
}

function person(e: DemoStaff) {
  return { employee_id: e.id, user_id: e.user_id, employee_name: e.full_name, position: e.position, area: AREA_OF[e.role] ?? ('other' as Area) };
}

function fromCatalog(c: CatalogRow, id: string, name: string): EvalTemplate {
  const at = isoFromToday(-40);
  return { id, name, description: c.description, catalog_key: c.key, definition: c.definition, evaluations_count: 0, created_at: at, updated_at: at };
}

/** Unas evaluaciones de limpieza y mantenimiento, una con acuse. */
function seed(rows: readonly CatalogRow[], staff: readonly DemoStaff[]): EvaluationDetail[] {
  const cleaners = staff.filter((e) => AREA_OF[e.role] === 'housekeeping');
  const techs = staff.filter((e) => AREA_OF[e.role] === 'maintenance');
  const make = (n: number, key: string, who: DemoStaff | undefined, days: number, low: Record<string, number>, texts: Record<string, string> = {}, ack: string | null = null): EvaluationDetail | null => {
    const c = rows.find((r) => r.key === key);
    if (!c || !who) return null;
    const answers: EvalAnswer[] = itemsOf(c.definition).map((it) => ({
      item_id: it.id, note: null,
      value: it.type === 'text' ? null : (low[it.id] ?? (it.type === 'rating' ? c.definition.scale[0].points : it.type === 'number' ? it.max : 0)),
      text: it.type === 'text' ? (texts[it.id] ?? null) : null,
    }));
    const r = gradeOf(c.definition, toAnswerMap(answers));
    const at = isoFromToday(-days, 16);
    return {
      ...person(who), id: `ev_${n}`, template_id: `evt_${key}`, template_name: c.name, definition: c.definition, shared: c.definition.share_with_employee,
      evaluator_id: null, evaluator_name: 'Elena Cux', property_id: null, property_code: null, property_name: null, evaluated_on: dayKey(-days), answers,
      score: r.score, max_score: r.max, percent: r.percent, result_label: r.band?.label ?? null, result_tone: r.band?.tone ?? null,
      acknowledged_at: ack ? isoFromToday(-days + 1, 8) : null, acknowledgement_note: ack, created_at: at, updated_at: at, can: { edit: false, acknowledge: false },
    };
  };
  return [
    make(1, 'cleaning_quality', cleaners[0], 1, { polvo: 4, ducha: 4, basura: 4 }, { notas: 'Quedó una marca de agua en el espejo del baño principal.' }),
    make(2, 'weekly_performance', cleaners[0], 2, { semana_evaluada: 3, recursos: 3 }, { fortalezas: 'Terminó todas las unidades a tiempo.' }),
    make(3, 'weekly_performance', cleaners[1], 3, { checklists: 2, calidad: 3, tiempo: 2, recursos: 3, reportes: 2, resultado: 1 }, { corregir: 'Marcar el checklist en cada paso, no al final.' }),
    make(4, 'attitude', techs[0], 5, { puntualidad: 4, receptividad: 3, comunicacion: 4 }),
    make(5, 'weekly_performance', cleaners[0], 9, { semana_evaluada: 2, tiempo: 2, recursos: 3, reportes: 3 }, { corregir: 'Se pasó del tiempo en dos salidas.' }, 'De acuerdo. Voy a organizar mejor el orden de la limpieza.'),
  ].filter((e): e is EvaluationDetail => e !== null);
}
