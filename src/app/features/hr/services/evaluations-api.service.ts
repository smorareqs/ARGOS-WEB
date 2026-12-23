import { Injectable, inject } from '@angular/core';
import { ApiClient } from '../../../core/http/http-api';
import { Page } from '../../../core/http/page';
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

export interface EvaluationFilter {
  readonly employee_id?: string;
  readonly template_id?: string;
  readonly pending?: boolean;
  readonly cursor?: string;
}

/** Unidad para los formatos que preguntan cuál se revisó. */
export interface UnitOption {
  readonly id: string;
  readonly code: string;
  readonly name: string;
}

/** Servicio puro de evaluaciones (fase07.md §4.8, API de Persona A). Sin estado. */
export abstract class EvaluationsApi {
  abstract list(filter?: EvaluationFilter): Promise<Page<Evaluation>>;
  abstract get(id: string): Promise<EvaluationDetail>;
  abstract create(draft: EvaluationDraft): Promise<EvaluationDetail>;
  abstract update(id: string, content: EvaluationContent): Promise<EvaluationDetail>;
  abstract remove(id: string): Promise<void>;
  abstract acknowledge(id: string, note: string | null): Promise<EvaluationDetail>;
  /** A quién puede evaluar quien pregunta. */
  abstract people(): Promise<EvalPerson[]>;
  abstract units(): Promise<UnitOption[]>;
  abstract templates(): Promise<EvalTemplate[]>;
  abstract createTemplate(draft: EvalTemplateDraft): Promise<EvalTemplate>;
  abstract updateTemplate(id: string, draft: EvalTemplateDraft): Promise<EvalTemplate>;
  abstract removeTemplate(id: string): Promise<void>;
  /** Plantillas de ARGOS. */
  abstract catalog(): Promise<CatalogTemplate[]>;
  abstract adopt(key: string): Promise<EvalTemplate>;
}

@Injectable()
export class HttpEvaluationsApi extends EvaluationsApi {
  private readonly http = inject(ApiClient);

  list(filter: EvaluationFilter = {}): Promise<Page<Evaluation>> {
    const params: Record<string, string> = { limit: '50' };
    if (filter.employee_id) params['employee_id'] = filter.employee_id;
    if (filter.template_id) params['template_id'] = filter.template_id;
    if (filter.pending) params['pending'] = 'true';
    if (filter.cursor) params['cursor'] = filter.cursor;
    return this.http.get<Page<Evaluation>>('/evaluations', params);
  }
  get(id: string): Promise<EvaluationDetail> {
    return this.http.get<EvaluationDetail>(`/evaluations/${id}`);
  }
  create(draft: EvaluationDraft): Promise<EvaluationDetail> {
    return this.http.post<EvaluationDetail>('/evaluations', draft);
  }
  update(id: string, content: EvaluationContent): Promise<EvaluationDetail> {
    return this.http.put<EvaluationDetail>(`/evaluations/${id}`, content);
  }
  remove(id: string): Promise<void> {
    return this.http.delete<void>(`/evaluations/${id}`);
  }
  acknowledge(id: string, note: string | null): Promise<EvaluationDetail> {
    return this.http.post<EvaluationDetail>(`/evaluations/${id}/acknowledge`, { note });
  }
  async people(): Promise<EvalPerson[]> {
    return [...(await this.http.get<Page<EvalPerson>>('/evaluations/people')).items];
  }
  async units(): Promise<UnitOption[]> {
    const page = await this.http.get<Page<UnitOption>>('/properties', { limit: '500', active: 'true' });
    return page.items.map(({ id, code, name }) => ({ id, code, name }));
  }
  async templates(): Promise<EvalTemplate[]> {
    return [...(await this.http.get<Page<EvalTemplate>>('/evaluation-templates')).items];
  }
  createTemplate(draft: EvalTemplateDraft): Promise<EvalTemplate> {
    return this.http.post<EvalTemplate>('/evaluation-templates', draft);
  }
  updateTemplate(id: string, draft: EvalTemplateDraft): Promise<EvalTemplate> {
    return this.http.put<EvalTemplate>(`/evaluation-templates/${id}`, draft);
  }
  removeTemplate(id: string): Promise<void> {
    return this.http.delete<void>(`/evaluation-templates/${id}`);
  }
  async catalog(): Promise<CatalogTemplate[]> {
    return [...(await this.http.get<Page<CatalogTemplate>>('/evaluation-catalog')).items];
  }
  adopt(key: string): Promise<EvalTemplate> {
    return this.http.post<EvalTemplate>(`/evaluation-catalog/${key}/adopt`);
  }
}
