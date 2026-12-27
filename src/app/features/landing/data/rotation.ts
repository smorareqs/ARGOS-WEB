import { DestroyRef, Signal, afterNextRender, inject, signal } from '@angular/core';

export interface Rotation {
  readonly index: Signal<number>;
  readonly paused: Signal<boolean>;
  /** Elegir una a mano detiene la rotación: quien eligió quiere verla. */
  go(i: number): void;
  toggle(): void;
}

/**
 * Pasa de una foto a la siguiente cada `ms`. Con "reducir movimiento" empieza
 * en pausa. Se llama desde el constructor de un componente.
 */
export function rotation(length: number, ms: number): Rotation {
  const index = signal(0);
  const paused = signal(false);
  const destroyRef = inject(DestroyRef);
  let timer: ReturnType<typeof setInterval> | undefined;

  const stop = () => {
    clearInterval(timer);
    timer = undefined;
    paused.set(true);
  };
  const start = () => {
    clearInterval(timer);
    timer = setInterval(() => index.update((i) => (i + 1) % length), ms);
    paused.set(false);
  };

  afterNextRender(() => (matchMedia('(prefers-reduced-motion: reduce)').matches ? stop() : start()));
  destroyRef.onDestroy(() => clearInterval(timer));

  return {
    index,
    paused,
    go: (i) => {
      index.set(i);
      stop();
    },
    toggle: () => (paused() ? start() : stop()),
  };
}
