import { Injectable, inject } from '@angular/core';
import { PreloadingStrategy, Route } from '@angular/router';
import { EMPTY, Observable, catchError, from, switchMap } from 'rxjs';
import { SessionStore } from '../store/session.store';

/** Pantallas de antes de entrar: el panel no las necesita. */
const OUTSIDE = new Set(['login', 'registro', 'restablecer', 'invitacion']);

/**
 * Baja el panel antes de que haga falta, en los ratos libres del navegador.
 *
 * - En el login se adelantan el marco del panel e Inicio: al entrar ya están
 *   en caché y no se bajan en fila después de elegir la empresa.
 * - Dentro del panel se adelantan las demás secciones, de a poco, para que
 *   cambiar de sección no espere a la red.
 * - En la landing no se adelanta nada, y tampoco si el navegador pide ahorrar datos.
 */
@Injectable({ providedIn: 'root' })
export class PanelPreload implements PreloadingStrategy {
  private readonly session = inject(SessionStore);
  private queue: Promise<unknown> = Promise.resolve();

  preload(route: Route, load: () => Observable<unknown>): Observable<unknown> {
    if (!this.wanted(route)) return EMPTY;
    // El turno termina al empezar la descarga, no al acabarla: `load` incluye las
    // rutas hijas, que también piden turno, y esperarla las dejaría trabadas.
    this.queue = this.queue.then(idle);
    // Si falla (sin red), el router lo vuelve a pedir al navegar.
    return from(this.queue).pipe(switchMap(load), catchError(() => EMPTY));
  }

  private wanted(route: Route): boolean {
    const path = route.path ?? '';
    if (OUTSIDE.has(path) || route.pathMatch === 'full') return false;
    if ((navigator as { connection?: { saveData?: boolean } }).connection?.saveData) return false;
    if (!this.session.isAuthenticated()) return location.pathname === '/login' && (path === '' || path === 'inicio');
    return path !== 'plataforma' || this.session.isPlatform();
  }
}

/** Espera a que el navegador no tenga nada que hacer (Safari no tiene requestIdleCallback). */
export function idle(): Promise<void> {
  return new Promise((done) => {
    if (typeof requestIdleCallback === 'function') requestIdleCallback(() => done(), { timeout: 2000 });
    else setTimeout(done, 200);
  });
}
