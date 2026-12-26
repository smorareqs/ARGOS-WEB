// Enciende, reinicia o apaga el ARGOS desechable de las pruebas.
//   node e2e/stack/stack.mjs up      construye lo que cambió y arranca con datos nuevos
//   node e2e/stack/stack.mjs reset   datos nuevos, sin reconstruir (segundos)
//   node e2e/stack/stack.mjs down    apaga y borra todo
import { spawnSync } from 'node:child_process';
import { mkdirSync, readdirSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const mail = join(here, '..', '.artifacts', 'mail');
const HEALTH = 'http://localhost:4300/api/v1/health';

function compose(...args) {
  const r = spawnSync('docker', ['compose', '-f', join(here, 'docker-compose.yml'), ...args], { stdio: 'inherit' });
  if (r.error) throw r.error;
  if (r.status !== 0) process.exit(r.status ?? 1);
}

async function ready() {
  for (let i = 0; i < 90; i++) {
    const ok = await fetch(HEALTH).then((r) => r.ok, () => false);
    if (ok) return;
    await new Promise((r) => setTimeout(r, 1000));
  }
  console.error(`La API no respondió en ${HEALTH}. Mira: docker compose -p argos-e2e logs`);
  process.exit(1);
}

const command = process.argv[2];
if (!['up', 'reset', 'down'].includes(command)) {
  console.error('Uso: node e2e/stack/stack.mjs up | reset | down');
  process.exit(1);
}

if (command === 'up') compose('build');
compose('down', '-v', '--remove-orphans');
if (command !== 'down') {
  // La carpeta se vacía sin borrarla: el contenedor la tiene montada.
  mkdirSync(mail, { recursive: true });
  for (const f of readdirSync(mail)) rmSync(join(mail, f), { force: true });
  compose('up', '-d');
  await ready();
  console.log('ARGOS de pruebas listo en http://localhost:4300');
}
