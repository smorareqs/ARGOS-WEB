import { AuditRecord, auditPhrase } from '../../../core/http/audit-api';

/** La frase con que ARGOS anota esa acción, en minúscula para seguir al nombre. */
export function activity(action: string, label: string): string {
  const phrase = auditPhrase({ action, entity: action.split('.')[0], entity_label: label } as AuditRecord);
  return phrase.charAt(0).toLowerCase() + phrase.slice(1);
}
