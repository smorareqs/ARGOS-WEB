import { execFileSync } from 'node:child_process';
import { Cast, NewCompany, Stage, token } from '@support';
import { Question } from '@screenplay';

/**
 * El paso del tiempo no se puede pedir por la API (lo hace el ciclo diario del
 * worker), así que se deja escrito en la base desechable de las pruebas, y solo
 * sobre una empresa creada por la prueba.
 */
function sql(statement: string): void {
  execFileSync('docker', ['exec', 'argos-e2e-db-1', 'psql', '-U', 'argos', '-d', 'argos', '-v', 'ON_ERROR_STOP=1', '-q', '-c', statement], {
    stdio: ['ignore', 'ignore', 'pipe'],
  });
}

const uuid = (v: string) => {
  if (!/^[0-9a-f-]{36}$/.test(v)) throw new Error(`No es un id: ${v}`);
  return v;
};

export interface Debt {
  readonly number: string;
}

/** Deja la empresa con una factura de Q 224.00 vencida hace `days` días. */
export function owesAnInvoice(company: NewCompany, status: 'past_due' | 'suspended', days = 3): Debt {
  const number = `ARG-E2E-${token().toUpperCase()}`;
  const id = uuid(company.id);
  sql(`
    UPDATE shared.subscriptions SET status = '${status}', status_changed_at = now(), trial_ends_at = NULL WHERE tenant_id = '${id}';
    INSERT INTO shared.invoices (tenant_id, subscription_id, plan_id, number, description, period_start, period_end,
                                 subtotal, tax, total, currency, status, due_at)
    SELECT tenant_id, id, plan_id, '${number}', 'Plan de prueba', now() - interval '1 month', now(),
           200, 24, 224, 'GTQ', 'open', now() - interval '${Math.round(days)} days'
    FROM shared.subscriptions WHERE tenant_id = '${id}';`);
  return { number };
}

/** Como si hubiera llegado el fin del período de una suscripción cancelada. */
export function subscriptionEnded(company: NewCompany): void {
  sql(`UPDATE shared.subscriptions SET status = 'cancelled', status_changed_at = now(), trial_ends_at = NULL
       WHERE tenant_id = '${uuid(company.id)}';`);
}

export interface Plan {
  readonly id: string;
  readonly name: string;
  readonly key: string;
}

/** Plan propio con precio. Los planes son de toda la plataforma: hay que retirarlo al terminar. */
export async function aPricedPlan(stage: Stage): Promise<Plan> {
  const id = token();
  return stage.apiOf(Cast.paula).post<Plan>('/platform/plans', {
    key: `e2e_${id}`,
    name: `Plan ${id}`,
    description: 'Solo para pruebas',
    price_monthly: 150,
    price_yearly: 1500,
    limits: { max_properties: null, max_users: null, features: ['reservations', 'parking', 'shared_areas', 'guest_chat', 'payroll', 'smart_locks'] },
    sort_order: 90,
  });
}

export async function retire(stage: Stage, plan: Plan): Promise<void> {
  await stage.apiOf(Cast.paula).patch(`/platform/plans/${plan.id}`, { is_active: false });
}

export const subscription = (stage: Stage, company: NewCompany) =>
  Question.about(`la suscripción de ${company.name}`, async () => {
    const o = await stage.apiOf(company.admin).get<{
      subscription: { status: string; plan_key: string; cancel_at_period_end: boolean; read_only: boolean };
    }>('/billing/subscription');
    return o.subscription;
  });
