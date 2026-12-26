import { Click, Enter, Interaction, Open, Press, Task, BrowseTheWeb, Expectation } from '@screenplay';
import { Button, Option } from '@support';
import { expect } from '@playwright/test';
import { Composer, FilePicker, GroupName, NewConversationPanel, OpenConversation, Person } from './ui';
import { UploadedFile } from '../../screenplay/interactions';

export const GoToChat = {
  team: () => Task.where('abre el chat del equipo', Open.url('/chat?tipo=equipo')),
  guests: () => Task.where('abre el chat con huéspedes', Open.url('/chat?tipo=huespedes')),
};

export const StartConversation = {
  with: (name: string) =>
    Task.where(
      `empieza una conversación con ${name}`,
      Click.on(Button('Nueva conversación')),
      Click.on(Person(name).inside(NewConversationPanel)),
      Click.on(Button('Crear').inside(NewConversationPanel)),
    ),
  group: (title: string, ...names: string[]) =>
    Task.where(
      `arma el grupo «${title}»`,
      Click.on(Button('Nueva conversación')),
      Enter.theValue(title).into(GroupName),
      ...names.map((n) => Click.on(Person(n).inside(NewConversationPanel))),
      Click.on(Button('Crear').inside(NewConversationPanel)),
    ),
};

export const OpenChatWith = (title: string) => Task.where(`abre «${title}»`, Click.on(OpenConversation(title)));

export const Say = (text: string) =>
  Task.where(`manda «${text}»`, Enter.theValue(text).into(Composer), Click.on(Button('Enviar')));

export const SayWithEnter = (first: string, second: string) =>
  Task.where(
    'escribe dos renglones con Mayús+Enter y manda con Enter',
    Enter.theValue(first).into(Composer),
    Press.key('Shift+Enter'),
    Interaction.where(`sigue escribiendo «${second}»`, async (actor) => {
      await BrowseTheWeb.as(actor).page.keyboard.type(second);
    }),
    Press.key('Enter'),
  );

export const Attach = (...files: UploadedFile[]) =>
  Interaction.where(`adjunta ${files.map((f) => f.name).join(', ')}`, async (actor) => {
    await FilePicker.resolveFor(actor).setInputFiles(files);
  });

/**
 * Corta la relectura periódica de mensajes, para ver solo lo que la pantalla
 * pinta por sí misma al enviar.
 */
export const StopRefreshingMessages = () =>
  Interaction.where('se queda sin la relectura periódica de mensajes', async (actor) => {
    await BrowseTheWeb.as(actor).page.route(/\/chat\/conversations\/[^/]+\/messages\?/, (route) => route.abort());
  });

export const Switch = { to: (label: string) => Click.on(Option(label)) };

/** El chat se relee cada 15 s: lo que llega de otra persona tarda hasta eso. */
export const arrivesWith = (text: string | RegExp): Expectation => ({
  description: `recibe «${text}» sin recargar`,
  check: (l) => expect(l).toContainText(text, { timeout: 20_000 }),
});
