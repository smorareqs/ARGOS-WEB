/** Dirección del ARGOS desechable (stack/docker-compose.yml). */
export const WEB_URL = process.env['E2E_WEB_URL'] ?? 'http://localhost:4300';
/** Por IPv4, igual que el navegador (playwright.config.ts). */
export const API_URL = `${WEB_URL.replace('localhost', '127.0.0.1')}/api/v1`;

// Las pruebas crean, cambian y borran datos: jamás contra un servidor real.
if (!['localhost', '127.0.0.1'].includes(new URL(WEB_URL).hostname)) {
  throw new Error(`Las pruebas solo corren contra el ARGOS local, no contra ${WEB_URL}.`);
}
