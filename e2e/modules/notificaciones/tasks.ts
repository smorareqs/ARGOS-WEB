import { BrowseTheWeb, Click, Interaction, Task } from '@screenplay';
import { Button } from '@support';
import { Bell, Notice } from './ui';

export const OpenTray = () => Task.where('abre la campana', Click.on(Bell));

export const Tap = (text: string | RegExp) => Task.where(`toca el aviso «${text}»`, Click.on(Notice(text).first()));

export const MarkAllRead = () => Task.where('marca todo como leído', Click.on(Button('Marcar todo leído')));

/** Reloj controlable: debe instalarse antes de abrir la página. */
export const ControlTheClock = () =>
  Interaction.where('tiene un reloj que se puede adelantar', (actor) => BrowseTheWeb.as(actor).page.clock.install());

export const LetTimePass = (ms: number) =>
  Interaction.where(`deja pasar ${ms / 1000} segundos sin tocar nada`, (actor) =>
    BrowseTheWeb.as(actor).page.clock.fastForward(ms),
  );
