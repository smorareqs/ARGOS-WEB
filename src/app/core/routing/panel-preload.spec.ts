import { TestBed } from '@angular/core/testing';
import { Route } from '@angular/router';
import { lastValueFrom, of } from 'rxjs';
import { SessionStore } from '../store/session.store';
import { PanelPreload } from './panel-preload';

describe('PanelPreload', () => {
  async function loaded(route: Route, at: string, session: { in: boolean; platform?: boolean }): Promise<boolean> {
    history.replaceState(null, '', at);
    TestBed.configureTestingModule({
      providers: [{ provide: SessionStore, useValue: { isAuthenticated: () => session.in, isPlatform: () => !!session.platform } }],
    });
    let called = false;
    await lastValueFrom(
      TestBed.inject(PanelPreload).preload(route, () => {
        called = true;
        return of(null);
      }),
      { defaultValue: null },
    );
    return called;
  }

  it('en el login adelanta el marco del panel e Inicio, y nada más', async () => {
    expect(await loaded({ path: 'inicio' }, '/login', { in: false })).toBe(true);
    TestBed.resetTestingModule();
    expect(await loaded({ path: 'rrhh' }, '/login', { in: false })).toBe(false);
  });

  it('una sección puede adelantar su pantalla mientras ella misma se está bajando', async () => {
    history.replaceState(null, '', '/login');
    TestBed.configureTestingModule({
      providers: [{ provide: SessionStore, useValue: { isAuthenticated: () => false, isPlatform: () => false } }],
    });
    const strategy = TestBed.inject(PanelPreload);
    const screen = () => strategy.preload({ path: '' }, () => of('pantalla'));
    expect(await lastValueFrom(strategy.preload({ path: 'inicio' }, screen))).toBe('pantalla');
  });

  it('en la landing no adelanta nada', async () => {
    expect(await loaded({ path: 'inicio' }, '/', { in: false })).toBe(false);
  });

  it('dentro del panel adelanta las secciones, pero la administración de ARGOS solo a quien está en ella', async () => {
    expect(await loaded({ path: 'reservas' }, '/inicio', { in: true })).toBe(true);
    TestBed.resetTestingModule();
    expect(await loaded({ path: 'plataforma' }, '/inicio', { in: true })).toBe(false);
  });
});
