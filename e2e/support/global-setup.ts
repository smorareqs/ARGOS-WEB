import { API_URL } from './env';

/** Falla con una explicación si el ARGOS de pruebas está apagado. */
export default async function globalSetup(): Promise<void> {
  const ok = await fetch(`${API_URL}/health`).then((r) => r.ok, () => false);
  if (!ok) throw new Error('El ARGOS de pruebas está apagado. Enciéndelo con: npm run e2e:up');
}
