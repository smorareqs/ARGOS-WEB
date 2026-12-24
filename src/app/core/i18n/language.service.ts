import { Injectable, inject } from '@angular/core';
import { AuthApi } from '../auth/auth-api.service';
import { toApiError } from '../http/api-error';
import { ToastService } from '../services/toast.service';
import { SessionStore } from '../store/session.store';
import { LANG, Lang, clearPendingLang, isLang, pendingLang, useLang } from './i18n';

/**
 * Idioma de la persona: el que eligió en este navegador y el que guarda su
 * cuenta (`user.language` en /auth/me). La cuenta es la que manda, porque con
 * ese idioma también le llegan los avisos y los correos; lo elegido antes de
 * entrar se guarda en ella al iniciar sesión.
 */
@Injectable({ providedIn: 'root' })
export class LanguageService {
  private readonly api = inject(AuthApi);
  private readonly session = inject(SessionStore);
  private readonly toast = inject(ToastService);

  /** Cambia el idioma del panel; con sesión, también el de la cuenta. */
  async choose(lang: Lang): Promise<void> {
    if (lang === LANG) return;
    if (!this.session.isAuthenticated()) return useLang(lang, false);
    try {
      await this.api.updateMe({ language: lang });
      useLang(lang, true);
    } catch (err) {
      this.toast.error(toApiError(err).detail);
    }
  }

  /** Al entrar al panel: iguala el idioma del navegador y el de la cuenta. */
  sync(): void {
    const saved = this.session.account()?.user.language;
    const chosen = pendingLang();
    if (chosen && chosen !== saved) {
      void this.api.updateMe({ language: chosen }).then((user) => {
        this.session.patchUser(user);
        clearPendingLang();
      }).catch(() => undefined); // se reintenta la próxima vez
      return;
    }
    clearPendingLang();
    if (isLang(saved) && saved !== LANG) useLang(saved, true);
  }
}
