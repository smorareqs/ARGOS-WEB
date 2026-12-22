/** Entorno de producción.
 *  Regla de arquitectura: estas constantes NO se importan en las features.
 *  Se consumen vía InjectionToken (ver core/tokens/api.tokens.ts). */
export const environment = {
  production: true,
  /** La API se sirve en el mismo dominio que la web (CloudFront manda `/api/*`
   *  al backend), así el mismo build sirve en cualquier dirección. */
  apiBaseUrl: globalThis.location?.origin ?? '',
  mocks: { auth: false, dashboard: false, properties: false, team: false, demoRequests: false,
    itinerary: false, inventory: false, maintenance: false, reservations: false, sharedAreas: false, parking: false, hr: false, attendance: false, metrics: false, alerts: false, audit: false, settings: false, billing: false, notifications: false, chat: false },
  /** Logos de las empresas de demostración (DEMO_TENANT_LOGOS). */
  demoTenantLogos: false,
};
