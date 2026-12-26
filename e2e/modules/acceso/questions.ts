import { CallTheApi, Question } from '@screenplay';

interface Me {
  readonly user: { readonly full_name: string; readonly phone: string | null; readonly language: string | null; readonly totp_enabled: boolean };
  readonly tenant: { readonly name: string } | null;
}

/** Lo que la API guarda de la cuenta de quien pregunta. */
export const TheSavedAccount = () =>
  Question.about('lo que quedó guardado en su cuenta', async (actor) => (await CallTheApi.as(actor).get<Me>('/auth/me')).user);
