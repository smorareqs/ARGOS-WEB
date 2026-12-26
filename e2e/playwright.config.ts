import { defineConfig } from '@playwright/test';
import { readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { WEB_URL } from './support/env';

const modules = join(__dirname, 'modules');

/** Un proyecto por módulo: `npm run e2e -- --project=reservas`. */
const projects = readdirSync(modules)
  .filter((name) => statSync(join(modules, name)).isDirectory())
  .map((name) => ({ name, testDir: join(modules, name), outputDir: join(__dirname, '.artifacts', 'results', name) }));

export default defineConfig({
  testMatch: '**/*.spec.ts',
  reporter: [['list'], ['html', { outputFolder: '.artifacts/report', open: 'never' }]],
  globalSetup: './support/global-setup.ts',
  // Los archivos corren en paralelo; las pruebas de un mismo archivo, en orden.
  workers: Number(process.env['E2E_WORKERS'] ?? 4),
  // Sin reintentos: una prueba que falla a veces es un problema que hay que ver.
  retries: 0,
  forbidOnly: !!process.env['CI'],
  timeout: 45_000,
  expect: { timeout: 10_000 },
  use: {
    baseURL: WEB_URL,
    // Sin internet: las fotos y tipografías externas no deciden una prueba. Y localhost solo por IPv4: por
    // IPv6 lo atiende el relevo de WSL en Windows, que a ratos deja conexiones colgadas.
    launchOptions: { args: ['--host-resolver-rules=MAP localhost 127.0.0.1, MAP * ~NOTFOUND, EXCLUDE 127.0.0.1'] },
    viewport: { width: 1440, height: 900 },
    locale: 'es-GT',
    timezoneId: 'America/Guatemala',
    actionTimeout: 10_000,
    navigationTimeout: 20_000,
    contextOptions: { reducedMotion: 'reduce' },
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
  },
  projects,
});
