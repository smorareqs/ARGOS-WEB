import { BrowseTheWeb, Question } from '@screenplay';

/** Cuántos píxeles se sale la página hacia los lados. */
export const TheHorizontalOverflow = () =>
  Question.about('cuánto se desborda la página hacia los lados', (actor) =>
    BrowseTheWeb.as(actor).page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth),
  );
