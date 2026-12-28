import { Injectable, inject, signal } from '@angular/core';
import { ApiClient } from '../http/http-api';

/** Cuántas sugerencias sin ver hay en la consola de ARGOS (contador del menú). */
@Injectable({ providedIn: 'root' })
export class FeedbackInbox {
  private readonly http = inject(ApiClient);
  readonly fresh = signal(0);

  async refresh(): Promise<void> {
    try {
      const res = await this.http.get<{ counts: { new: number } }>('/platform/feedback', { limit: 1 });
      this.fresh.set(res.counts.new);
    } catch {
      // Es solo un contador: la pantalla de sugerencias dirá si algo falla.
    }
  }
}
