import { Injectable, inject } from '@angular/core';
import { ApiClient } from '../../../core/http/http-api';
import { Page } from '../../../core/http/page';
import {
  ApproveBody,
  Area,
  EmployeeRequest,
  PlanDay,
  RequestStatus,
  RequestType,
  Roster,
  RotationOwner,
  ShiftDraft,
  ShiftTemplate,
  VacationBalance,
} from '../models/plan.model';

export interface RequestFilter {
  readonly status?: RequestStatus;
  readonly type?: RequestType;
  readonly employee_id?: string;
}

/**
 * Servicio puro de turnos, cuadro de turnos y solicitudes (fase07.md §4.3 y
 * §4.4, API de Persona A). Sin estado.
 */
export abstract class PlanApi {
  abstract requests(filter?: RequestFilter): Promise<EmployeeRequest[]>;
  abstract approve(id: string, body: ApproveBody): Promise<EmployeeRequest>;
  abstract reject(id: string, note: string): Promise<EmployeeRequest>;
  abstract cancel(id: string): Promise<EmployeeRequest>;
  abstract balance(employeeId: string): Promise<VacationBalance>;
  abstract roster(from: string, to: string, area?: Area): Promise<Roster>;
  /** Arma celdas del cuadro; devuelve el cuadro de las personas tocadas entre el primer y el último día. */
  abstract plan(days: readonly PlanDay[]): Promise<Roster>;
  /** Copia lo armado en los 7 días desde `from` a los 7 días desde `to` (sin permisos, asuetos ni notas). */
  abstract copyWeek(from: string, to: string, area?: Area): Promise<Roster>;
  abstract shifts(): Promise<ShiftTemplate[]>;
  abstract createShift(draft: ShiftDraft): Promise<ShiftTemplate>;
  abstract updateShift(id: string, draft: Partial<ShiftDraft>): Promise<ShiftTemplate>;
  /** Colaboradores activos con su rotación. */
  abstract rotations(): Promise<RotationOwner[]>;
  abstract setRotation(employeeId: string, startsOn: string, slots: readonly (string | null)[]): Promise<RotationOwner>;
  abstract clearRotation(employeeId: string): Promise<RotationOwner>;
}

type EmployeeRow = RotationOwner & { readonly termination_date: string | null };

function owner(e: EmployeeRow): RotationOwner {
  return { id: e.id, full_name: e.full_name, position: e.position, area: e.area, rotation: e.rotation };
}

@Injectable()
export class HttpPlanApi extends PlanApi {
  private readonly http = inject(ApiClient);

  async requests(filter: RequestFilter = {}): Promise<EmployeeRequest[]> {
    const params: Record<string, string> = { limit: '300' };
    if (filter.status) params['status'] = filter.status;
    if (filter.type) params['type'] = filter.type;
    if (filter.employee_id) params['employee_id'] = filter.employee_id;
    return [...(await this.http.get<Page<EmployeeRequest>>('/hr/requests', params)).items];
  }
  approve(id: string, body: ApproveBody): Promise<EmployeeRequest> {
    return this.http.post(`/hr/requests/${id}/approve`, body);
  }
  reject(id: string, note: string): Promise<EmployeeRequest> {
    return this.http.post(`/hr/requests/${id}/reject`, { note });
  }
  cancel(id: string): Promise<EmployeeRequest> {
    return this.http.post(`/hr/requests/${id}/cancel`);
  }
  balance(employeeId: string): Promise<VacationBalance> {
    return this.http.get('/hr/vacation-balance', { employee_id: employeeId });
  }
  roster(from: string, to: string, area?: Area): Promise<Roster> {
    return this.http.get('/roster', area ? { from, to, area } : { from, to });
  }
  plan(days: readonly PlanDay[]): Promise<Roster> {
    return this.http.post('/roster/plan', { days });
  }
  copyWeek(from: string, to: string, area?: Area): Promise<Roster> {
    return this.http.post('/roster/plan/copy', area ? { from, to, area } : { from, to });
  }
  async shifts(): Promise<ShiftTemplate[]> {
    return [...(await this.http.get<Page<ShiftTemplate>>('/shift-templates')).items];
  }
  createShift(draft: ShiftDraft): Promise<ShiftTemplate> {
    return this.http.post('/shift-templates', draft);
  }
  updateShift(id: string, draft: Partial<ShiftDraft>): Promise<ShiftTemplate> {
    return this.http.patch(`/shift-templates/${id}`, draft);
  }
  async rotations(): Promise<RotationOwner[]> {
    const page = await this.http.get<Page<EmployeeRow>>('/employees', { limit: '500' });
    return page.items.filter((e) => !e.termination_date).map(owner);
  }
  async setRotation(employeeId: string, startsOn: string, slots: readonly (string | null)[]): Promise<RotationOwner> {
    return owner(await this.http.put<EmployeeRow>(`/employees/${employeeId}/rotation`, { starts_on: startsOn, slots }));
  }
  async clearRotation(employeeId: string): Promise<RotationOwner> {
    return owner(await this.http.delete<EmployeeRow>(`/employees/${employeeId}/rotation`));
  }
}
