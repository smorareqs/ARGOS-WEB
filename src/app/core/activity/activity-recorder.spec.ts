import { ErrorHandler } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { API_BASE_URL } from '../tokens/api.tokens';
import { ActivityRecorder, clean } from './activity-recorder';
import { activityInterceptor } from './activity.interceptor';
import { RecordingErrorHandler } from './recording-error-handler';

describe('ActivityRecorder (lo que acompaña a una sugerencia)', () => {
  let recorder: ActivityRecorder;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([activityInterceptor])),
        provideHttpClientTesting(),
        { provide: API_BASE_URL, useValue: 'http://api' },
        { provide: ErrorHandler, useClass: RecordingErrorHandler },
      ],
    });
    recorder = TestBed.inject(ActivityRecorder);
  });

  it('guarda lo último y olvida lo viejo', () => {
    recorder.add({ kind: 'nav', text: '/vieja' }, new Date(Date.now() - 20 * 60_000));
    for (let i = 0; i < 100; i++) recorder.add({ kind: 'nav', text: `/p${i}` });
    const list = recorder.recent();
    expect(list.length).toBe(80);
    expect(list.at(-1)?.text).toBe('/p99');
    recorder.clear();
    recorder.add({ kind: 'nav', text: '/vieja' }, new Date(Date.now() - 20 * 60_000));
    expect(recorder.recent()).toEqual([]);
  });

  it('anota el botón tocado, no lo que se escribe ni lo privado', () => {
    document.body.innerHTML = `
      <button id="a"><span id="in">Guardar   cambios</span></button>
      <input id="b" value="clave secreta">
      <div data-private><button id="c">4821</button></div>
      <button id="d" aria-label="Cerrar panel"></button>
      <button id="e"><b>Ana Gómez</b><span data-private>2547 89654 0101</span></button>`;
    for (const id of ['in', 'b', 'c', 'd', 'e']) recorder.click(document.getElementById(id));
    expect(recorder.recent().map((e) => e.text)).toEqual(['Guardar cambios', 'Cerrar panel', 'Ana Gómez']);
  });

  it('quita tokens de rutas y parámetros, y deja los identificadores', () => {
    const uuid = '3f2504e0-4f89-41d3-9a0c-0305e82c3301';
    expect(clean(`/propiedades/${uuid}?tab=accesos`)).toBe(`/propiedades/${uuid}?tab=accesos`);
    expect(clean('/invitacion/Zk3vQ9xLm2Rt7Yb1Nc8Wd5Hj0Pf4Gs6Ua')).toBe('/invitacion/…');
    expect(clean('/x?token=abc&dia=2026-12-27&reset_token=zzz')).toBe('/x?token=…&dia=2026-12-27&reset_token=…');
    expect(clean('GET /guests?q=2547896540101&limit=20')).toBe('GET /guests?q=…&limit=20');
    expect(clean('Bearer eyJhbGciOi.eyJzdWIi.c2ln fin')).toBe('Bearer … fin');
    expect(clean('/chunk-ABCDEFGHIJKLMNOPQRSTUVWXYZ1234567.js')).toBe('/chunk-ABCDEFGHIJKLMNOPQRSTUVWXYZ1234567.js');
  });

  it('anota la petición con su id y el motivo, sin el valor que se escribió', () => {
    const http = TestBed.inject(HttpClient);
    const ctrl = TestBed.inject(HttpTestingController);
    http.post('http://api/api/v1/tasks?dia=hoy', { nota: 'privada' }).subscribe({ error: () => undefined });
    const req = ctrl.expectOne('http://api/api/v1/tasks?dia=hoy');
    const id = req.request.headers.get('X-Request-Id');
    req.flush(
      { detail: 'Revisa los datos.', errors: [{ location: 'body.password', message: 'Muy corta.', value: 'hunter2' }] },
      { status: 422, statusText: 'x' },
    );
    const [entry] = recorder.recent();
    expect(entry).toMatchObject({ kind: 'http', method: 'POST', text: '/tasks?dia=hoy', status: 422, request_id: id });
    expect(id).toMatch(/^web-[0-9a-f]{16}$/);
    expect(entry.detail).toBe('Revisa los datos.\nbody.password: Muy corta.');
    expect(JSON.stringify(recorder.recent())).not.toMatch(/hunter2|privada/);

    // Un sondeo que sale bien no llena el registro; otros dominios no se tocan.
    http.get('http://api/api/v1/notifications').subscribe();
    ctrl.expectOne('http://api/api/v1/notifications').flush([]);
    http.get('https://otro/x').subscribe();
    const other = ctrl.expectOne('https://otro/x');
    expect(other.request.headers.has('X-Request-Id')).toBe(false);
    other.flush({});
    expect(recorder.recent().length).toBe(1);
  });

  it('las fallas de la web quedan con su traza y siguen saliendo en la consola', () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    TestBed.inject(ErrorHandler).handleError(new TypeError('x no existe'));
    expect(log).toHaveBeenCalled();
    expect(recorder.recent()[0]).toMatchObject({ kind: 'error', text: 'TypeError: x no existe' });
    expect(recorder.recent()[0].detail).toContain('TypeError');
    log.mockRestore();
  });
});
