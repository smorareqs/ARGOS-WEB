import { FeedbackDetail, device, report, timeline } from './feedback';

const base: FeedbackDetail = {
  id: '1', title: 'No guarda la tarea', description: 'Le doy guardar y nada.', status: 'new',
  company: { id: 'g', name: 'Garrent', logo_url: null }, author: { id: 'm', name: 'María Ramos', email: 'm@g.gt' }, role: 'Limpieza',
  route: '/itinerario?dia=2026-12-27', screen: 'Itinerario · Nueva tarea', platform: 'web', errors: 2, has_screenshot: false,
  handled_by: null, handled_at: null, created_at: '2026-12-27T18:00:10Z', screenshot_url: null, screenshot_expires_at: null,
  viewport: '390x844', user_agent: '', app_version: 'ABC', language: 'es',
  activity: [
    { at: '2026-12-27T18:00:00.000Z', kind: 'nav', text: '/itinerario' },
    { at: '2026-12-27T18:00:02.000Z', kind: 'http', text: '/tasks', method: 'POST', status: 500, duration_ms: 40, request_id: 'web-1', detail: 'Error interno del servidor.' },
    { at: '2026-12-27T18:00:03.000Z', kind: 'http', text: '/tasks', method: 'POST', status: 422, duration_ms: 12, request_id: 'web-2', detail: 'Elige una propiedad.' },
  ],
  server_log: [
    { at: '2026-12-27T18:00:02.010Z', method: 'POST', path: '/api/v1/tasks', status: 500, duration_ms: 38, request_id: 'web-1', error: 'column "x" does not exist' },
    { at: '2026-12-27T18:00:03.010Z', method: 'POST', path: '/api/v1/tasks', status: 422, duration_ms: 10, request_id: 'web-2', error: 'Elige una propiedad.' },
    { at: '2026-12-27T18:00:01.000Z', method: 'GET', path: '/api/v1/x', status: 404, duration_ms: 3, request_id: 'otra', error: 'No existe.' },
  ],
};

describe('sugerencias en la consola', () => {
  it('une cada petición con su causa en el servidor, en orden', () => {
    const steps = timeline(base);
    expect(steps.map((s) => s.label)).toEqual(['Abrió', 'Servidor', 'Pidió', 'Pidió']);
    expect(steps[2]).toMatchObject({ bad: true, cause: 'column "x" does not exist', detail: 'Error interno del servidor.' });
    // Lo que el servidor ya le dijo a la persona no se repite.
    expect(steps[3].cause).toBe('');
    expect(steps[0].bad).toBe(false);
  });

  it('el reporte lleva lo necesario para arreglarlo', () => {
    const md = report(base);
    for (const part of ['# No guarda la tarea', 'Garrent', 'María Ramos, Limpieza', '/itinerario?dia=2026-12-27', 'Causa en el servidor: column "x" does not exist', 'request_id: web-1'])
      expect(md).toContain(part);
    expect(report({ ...base, activity: [], server_log: [], author: null })).toContain('Sin registros.');
  });

  it('dice el navegador y el equipo', () => {
    expect(device('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36')).toBe('Chrome 143 en Windows');
    expect(device('Mozilla/5.0 (Windows NT 10.0) AppleWebKit/537.36 Chrome/143.0.0.0 Safari/537.36 Edg/143.0.0.0')).toBe('Edge 143 en Windows');
    expect(device('Mozilla/5.0 (iPhone; CPU iPhone OS 19_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/19.1 Mobile/15E148 Safari/604.1')).toBe('Safari 19 en iPhone');
    expect(device('Dart/3.9 (dart:io)')).toBe('Dart/3.9 (dart:io)');
    expect(device('')).toBe('—');
  });
});
