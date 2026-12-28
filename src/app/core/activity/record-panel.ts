import { DestroyRef, inject } from '@angular/core';
import { NavigationEnd, Router } from '@angular/router';
import { ActivityRecorder } from './activity-recorder';

/** Mientras viva el panel, anota las pantallas que se abren y los botones que se tocan. */
export function recordPanel(): void {
  const recorder = inject(ActivityRecorder);
  const router = inject(Router);
  // En captura: hay botones que no dejan subir su clic.
  const click = (e: Event) => recorder.click(e.target);
  document.addEventListener('click', click, true);
  const nav = router.events.subscribe((e) => {
    if (e instanceof NavigationEnd) recorder.add({ kind: 'nav', text: e.urlAfterRedirects });
  });
  inject(DestroyRef).onDestroy(() => {
    document.removeEventListener('click', click, true);
    nav.unsubscribe();
    recorder.clear();
  });
}
