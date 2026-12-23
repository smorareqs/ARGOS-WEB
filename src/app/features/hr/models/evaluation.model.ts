/**
 * Evaluaciones del personal (fase07.md §4.8, API de Persona A). Mismos nombres
 * que la API, más las cuentas que la pantalla hace en vivo mientras se evalúa.
 */
import { Area } from './plan.model';

export type EvalItemType = 'rating' | 'choice' | 'number' | 'text';
export type EvalTone = 'success' | 'warning' | 'danger';

/** Un valor de la escala, de mayor a menor. */
export interface ScaleLevel {
  readonly points: number;
  readonly label: string;
  readonly description: string;
}

export interface EvalItem {
  readonly id: string;
  readonly type: EvalItemType;
  readonly label: string;
  readonly help: string;
  readonly required: boolean;
  readonly allow_note: boolean;
  /** Qué significa cada valor, en el orden de `scale`. Vacío = sin descripción. */
  readonly rubric: readonly string[];
  readonly options: readonly string[];
  readonly min: number | null;
  readonly max: number | null;
}

export interface EvalSection {
  readonly id: string;
  readonly title: string;
  readonly items: readonly EvalItem[];
}

/** Nivel del resultado: se alcanza desde ese porcentaje del máximo. */
export interface ResultBand {
  readonly min_percent: number;
  readonly label: string;
  readonly detail: string;
  readonly tone: EvalTone;
}

export interface EvalDefinition {
  readonly instructions: string;
  readonly share_with_employee: boolean;
  readonly asks_property: boolean;
  readonly scale: readonly ScaleLevel[];
  readonly sections: readonly EvalSection[];
  readonly bands: readonly ResultBand[];
}

export interface EvalTemplate {
  readonly id: string;
  readonly name: string;
  readonly description: string | null;
  /** Plantilla de ARGOS de la que salió; null = propia. */
  readonly catalog_key: string | null;
  readonly definition: EvalDefinition;
  readonly evaluations_count: number;
  readonly created_at: string;
  readonly updated_at: string;
}

export interface EvalTemplateDraft {
  readonly name: string;
  readonly description: string | null;
  readonly definition: EvalDefinition;
}

/** Plantilla de ARGOS, lista para copiar. */
export interface CatalogTemplate {
  readonly key: string;
  readonly name: string;
  readonly description: string;
  readonly definition: EvalDefinition;
  readonly adopted: boolean;
}

/** `value`: puntos (rating), posición de la opción desde 0 (choice) o la nota (number). */
export interface EvalAnswer {
  readonly item_id: string;
  readonly value: number | null;
  readonly text: string | null;
  readonly note: string | null;
}

export interface Evaluation {
  readonly id: string;
  readonly template_id: string | null;
  readonly template_name: string;
  readonly employee_id: string;
  readonly user_id: string;
  readonly employee_name: string;
  readonly position: string;
  readonly area: Area;
  readonly evaluator_id: string | null;
  readonly evaluator_name: string | null;
  readonly property_id: string | null;
  readonly property_code: string | null;
  readonly property_name: string | null;
  readonly evaluated_on: string;
  readonly score: number;
  readonly max_score: number;
  readonly percent: number;
  readonly result_label: string | null;
  readonly result_tone: EvalTone | null;
  /** El colaborador la ve y da su acuse. */
  readonly shared: boolean;
  readonly acknowledged_at: string | null;
  readonly acknowledgement_note: string | null;
  readonly created_at: string;
  readonly updated_at: string;
  readonly can: { readonly edit: boolean; readonly acknowledge: boolean };
}

export interface EvaluationDetail extends Evaluation {
  readonly definition: EvalDefinition;
  readonly answers: readonly EvalAnswer[];
}

export interface EvaluationContent {
  readonly evaluated_on: string;
  readonly property_id: string | null;
  readonly answers: readonly EvalAnswer[];
}

export interface EvaluationDraft extends EvaluationContent {
  readonly template_id: string;
  readonly employee_id: string;
}

/** Alguien a quien se puede evaluar. */
export interface EvalPerson {
  readonly employee_id: string;
  readonly user_id: string;
  readonly full_name: string;
  readonly position: string;
  readonly area: Area;
  readonly last_evaluated: string | null;
}

/** Respuestas en edición, por id del punto. */
export type AnswerMap = Readonly<Record<string, EvalAnswer>>;

export interface EvalResult {
  readonly score: number;
  readonly max: number;
  readonly percent: number;
  readonly band: ResultBand | null;
}

export const TONE_COLOR: Record<EvalTone, string> = {
  success: 'var(--color-success)',
  warning: 'var(--color-warning)',
  danger: 'var(--color-danger)',
};

export function itemsOf(d: EvalDefinition): EvalItem[] {
  return d.sections.flatMap((s) => s.items);
}

export function ratingsOf(d: EvalDefinition): EvalItem[] {
  return itemsOf(d).filter((i) => i.type === 'rating');
}

/** Puntaje más alto posible si se califica todo. */
export function maxScore(d: EvalDefinition): number {
  return ratingsOf(d).length * topPoints(d);
}

function topPoints(d: EvalDefinition): number {
  return Math.max(0, ...d.scale.map((l) => l.points));
}

/** Puntos desde los que se alcanza un nivel ("17 a 20"). */
export function bandFloor(b: ResultBand, max: number): number {
  return Math.ceil((b.min_percent * max) / 100);
}

export function toAnswerMap(answers: readonly EvalAnswer[]): AnswerMap {
  return Object.fromEntries(answers.map((a) => [a.item_id, a]));
}

function answered(it: EvalItem, a: EvalAnswer | undefined): boolean {
  return it.type === 'text' ? !!a?.text?.trim() : a?.value !== null && a?.value !== undefined;
}

/**
 * Mismo cálculo que la API: solo suman los puntos rating, y uno opcional sin
 * calificar no cuenta en el máximo.
 */
export function gradeOf(d: EvalDefinition, answers: AnswerMap): EvalResult {
  let score = 0;
  let max = 0;
  for (const it of ratingsOf(d)) {
    const v = answers[it.id]?.value;
    if (v === null || v === undefined) continue;
    score += v;
    max += topPoints(d);
  }
  const bands = [...d.bands].sort((a, b) => b.min_percent - a.min_percent);
  const band = max ? (bands.find((b) => score * 100 >= b.min_percent * max) ?? null) : null;
  return { score, max, percent: max ? Math.round((score * 100) / max) : 0, band };
}

/** Puntos obligatorios sin responder, en orden. */
export function missingOf(d: EvalDefinition, answers: AnswerMap): EvalItem[] {
  return itemsOf(d).filter((it) => it.required && !answered(it, answers[it.id]));
}

/** Lo que se manda a la API: solo puntos con respuesta u observación. */
export function toAnswers(d: EvalDefinition, answers: AnswerMap): EvalAnswer[] {
  const out: EvalAnswer[] = [];
  for (const it of itemsOf(d)) {
    const a = answers[it.id];
    if (!a) continue;
    const text = it.type === 'text' ? a.text?.trim() || null : null;
    const value = it.type === 'text' ? null : a.value;
    const note = it.allow_note ? a.note?.trim() || null : null;
    if (value !== null || text !== null || note !== null) out.push({ item_id: it.id, value, text, note });
  }
  return out;
}

/** Descripción de un valor en ese punto (la del punto manda sobre la de la escala). */
export function meaningOf(d: EvalDefinition, it: EvalItem, points: number): string {
  const i = d.scale.findIndex((l) => l.points === points);
  return i < 0 ? '' : it.rubric[i] || d.scale[i].description;
}
