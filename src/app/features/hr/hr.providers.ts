import { Provider, inject } from '@angular/core';
import { MOCK_MODULES } from '../../core/tokens/api.tokens';
import { HttpPayrollApi, PayrollApi } from './services/payroll-api.service';
import { MockPayrollApi } from './services/payroll-api.mock';
import { DisciplinaryApi, HttpDisciplinaryApi } from './services/disciplinary-api.service';
import { MockDisciplinaryApi } from './services/disciplinary-api.mock';
import { AttendanceApi, HttpAttendanceApi } from './services/attendance-api.service';
import { MockAttendanceApi } from './services/attendance-api.mock';
import { HttpPlanApi, PlanApi } from './services/plan-api.service';
import { MockPlanApi } from './services/plan-api.mock';
import { EvaluationsApi, HttpEvaluationsApi } from './services/evaluations-api.service';
import { MockEvaluationsApi } from './services/evaluations-api.mock';

/**
 * Servicios de RRHH para las rutas que los usan (RRHH y la ficha del
 * colaborador): nómina, disciplina, turnos, solicitudes y evaluaciones con la bandera `hr`,
 * asistencia con `attendance` (Persona B).
 */
export function hrProviders(): Provider[] {
  return [
    { provide: PayrollApi, useFactory: () => (inject(MOCK_MODULES).hr ? new MockPayrollApi() : new HttpPayrollApi()) },
    { provide: DisciplinaryApi, useFactory: () => (inject(MOCK_MODULES).hr ? new MockDisciplinaryApi() : new HttpDisciplinaryApi()) },
    { provide: AttendanceApi, useFactory: () => (inject(MOCK_MODULES).attendance ? new MockAttendanceApi() : new HttpAttendanceApi()) },
    { provide: PlanApi, useFactory: () => (inject(MOCK_MODULES).hr ? new MockPlanApi() : new HttpPlanApi()) },
    { provide: EvaluationsApi, useFactory: () => (inject(MOCK_MODULES).hr ? new MockEvaluationsApi() : new HttpEvaluationsApi()) },
  ];
}
