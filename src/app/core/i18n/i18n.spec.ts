import { TestBed } from '@angular/core/testing';
import { AuthApi } from '../auth/auth-api.service';
import { MockAuthApi } from '../mocks/mock-auth-api';
import { SessionStore } from '../store/session.store';
import { EN } from './en';
import { LANG, pendingLang, tr } from './i18n';
import { LanguageService } from './language.service';

describe('idiomas', () => {
  it('en español devuelve la frase, llena los huecos y no muestra la aclaración', () => {
    expect(LANG).toBe('es');
    expect(document.documentElement.lang).toBe('es');
    expect(tr('Guardar')).toBe('Guardar');
    expect(tr('Revocaste «{0}».', 'Sitio web')).toBe('Revocaste «Sitio web».');
    expect(tr('Entrada##turno')).toBe('Entrada');
    expect(tr('{0} de {1}', 3, undefined)).toBe('3 de ');
  });

  it('cada traducción tiene texto y los mismos huecos que su frase', () => {
    const holes = (s: string) => [...new Set(s.match(/\{\d\}/g) ?? [])].sort().join();
    const wrong = Object.entries(EN).filter(([es, en]) => !en.trim() || holes(es) !== holes(en));
    expect(wrong).toEqual([]);
    expect(Object.keys(EN).length).toBeGreaterThan(3000);
  });
});

describe('LanguageService', () => {
  let api: MockAuthApi;
  let session: SessionStore;

  beforeEach(async () => {
    localStorage.clear();
    sessionStorage.clear();
    TestBed.configureTestingModule({ providers: [{ provide: AuthApi, useClass: MockAuthApi }] });
    api = TestBed.inject(AuthApi) as MockAuthApi;
    session = TestBed.inject(SessionStore);
  });

  it('guarda en la cuenta el idioma elegido antes de entrar', async () => {
    localStorage.setItem('argos.lang.pending', '1');
    expect(pendingLang()).toBe('es');
    const saved = vi.spyOn(api, 'updateMe').mockResolvedValue({ language: 'es' } as never);
    TestBed.inject(LanguageService).sync();
    expect(saved).toHaveBeenCalledWith({ language: 'es' });
    await vi.waitFor(() => expect(pendingLang()).toBeNull());
  });

  it('si no se pudo guardar, lo deja pendiente para la próxima vez', async () => {
    localStorage.setItem('argos.lang.pending', '1');
    vi.spyOn(api, 'updateMe').mockRejectedValue(new Error('sin red'));
    TestBed.inject(LanguageService).sync();
    await Promise.resolve();
    expect(pendingLang()).toBe('es');
  });

  it('sin nada pendiente no llama a la API', () => {
    const saved = vi.spyOn(api, 'updateMe');
    TestBed.inject(LanguageService).sync();
    void TestBed.inject(LanguageService).choose('es');
    expect(saved).not.toHaveBeenCalled();
    expect(session.isAuthenticated()).toBe(false);
  });
});
