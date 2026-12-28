import { HttpErrorResponse, HttpInterceptorFn, HttpResponse } from '@angular/common/http';
import { inject } from '@angular/core';
import { tap } from 'rxjs';
import { API_BASE_URL } from '../tokens/api.tokens';
import { FieldError } from '../http/api-error';
import { ActivityRecorder, requestId } from './activity-recorder';

/** Sondeos que se repiten solos: si salen bien no cuentan nada. */
const QUIET = /^\/(notifications|auth\/refresh)\b/;

/**
 * Anota cada petición a la API (nunca su cuerpo) y le pone un `X-Request-Id`, que
 * es el mismo que queda en los logs del servidor. Va después de `authInterceptor`,
 * así que un reintento por sesión vencida se ve como lo que es: dos peticiones.
 */
export const activityInterceptor: HttpInterceptorFn = (req, next) => {
  const base = `${inject(API_BASE_URL)}/api/v1`;
  if (!req.urlWithParams.startsWith(base)) return next(req);

  const recorder = inject(ActivityRecorder);
  const id = requestId();
  const started = new Date();
  const text = req.urlWithParams.slice(base.length);
  const add = (status: number, detail?: string) =>
    recorder.add(
      { kind: 'http', text, method: req.method, status, duration_ms: Date.now() - started.getTime(), request_id: id, detail },
      started,
    );

  return next(req.clone({ setHeaders: { 'X-Request-Id': id } })).pipe(
    tap({
      next: (e) => {
        if (e instanceof HttpResponse && !QUIET.test(text)) add(e.status);
      },
      error: (e: unknown) => add(e instanceof HttpErrorResponse ? e.status : 0, reason(e)),
    }),
  );
};

/** Solo el mensaje y los campos: el 422 también trae el valor escrito, y ese no se guarda. */
function reason(e: unknown): string | undefined {
  if (!(e instanceof HttpErrorResponse)) return undefined;
  if (e.status === 0) return e.message;
  const body = e.error as { detail?: string; errors?: readonly FieldError[] } | null;
  const fields = (Array.isArray(body?.errors) ? body.errors : []).map((f) => `${f.location}: ${f.message}`);
  return [body?.detail, ...fields].filter(Boolean).join('\n') || undefined;
}
