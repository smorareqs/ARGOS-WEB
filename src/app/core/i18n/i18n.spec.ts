import { TestBed } from '@angular/core/testing';
import { AuthApi } from '../auth/auth-api.service';
import { MockAuthApi } from '../mocks/mock-auth-api';
import { SessionStore } from '../store/session.store';
import { EN } from './en';
import { FR } from './fr';
import { LANG, elides, isOne, pendingLang, tr } from './i18n';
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
    for (const dict of [EN, FR]) {
      const wrong = Object.entries(dict).filter(([es, out]) => !out.trim() || holes(es) !== holes(out));
      expect(wrong).toEqual([]);
      expect(Object.keys(dict).length).toBeGreaterThan(3000);
    }
    expect(Object.keys(FR).sort()).toEqual(Object.keys(EN).sort());
  });

  it('las reglas del francés no tocan el español', () => {
    expect(tr('{0} de {1}', 'Casa', 'Ana')).toBe('Casa de Ana');
    expect(elides('Ana')).toBe(false);
    expect([0, 1, 2].map(isOne)).toEqual([false, true, false]);
    expect(tr('Vence el {0}.', '5 dic')).toBe('Vence el 5 dic.');
  });
});

describe('francés', () => {
  beforeEach(() => {
    vi.resetModules();
    localStorage.setItem('argos.lang', 'fr');
  });
  afterEach(() => {
    localStorage.clear();
    document.documentElement.lang = 'es';
  });

  it('traduce, une «de» con la vocal que sigue y no repite el punto del mes', async () => {
    const fr = await import('./i18n');
    expect(fr.LANG).toBe('fr');
    expect(fr.LOCALE).toBe('fr-FR');
    expect(fr.tr('Guardar')).toBe('Enregistrer');
    expect(fr.tr('Copia de {0}', 'Ana')).toBe("Copie d'Ana");
    expect(fr.tr('Copia de {0}', 'Marta')).toBe('Copie de Marta');
    expect(fr.tr('#{0} quedó para el {1}.', 7, 'lun. 28 déc.')).toBe('#7 planifié pour le lun. 28 déc.');
    expect([0, 1, 2].map(fr.isOne)).toEqual([true, true, false]);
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
