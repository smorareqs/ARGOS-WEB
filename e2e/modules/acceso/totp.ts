import { createHmac } from 'node:crypto';

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

/** El código de 6 dígitos que mostraría la app de autenticación (RFC 6238, SHA-1, 30 s). */
export function totpCode(secret: string, at = Date.now()): string {
  const bits = [...secret.replace(/\s+/g, '').replace(/=+$/, '')]
    .map((c) => ALPHABET.indexOf(c).toString(2).padStart(5, '0'))
    .join('');
  const key = Buffer.from((bits.match(/.{8}/g) ?? []).map((b) => parseInt(b, 2)));
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(at / 30_000)));
  const hash = createHmac('sha1', key).update(counter).digest();
  const offset = hash[hash.length - 1] & 0x0f;
  return String((hash.readUInt32BE(offset) & 0x7fffffff) % 1_000_000).padStart(6, '0');
}

/** Último paso de 30 s que ya se escribió, por clave. */
const spent = new Map<string, number>();

/**
 * El siguiente código que la API aún acepta: cada uno sirve una sola vez. Se
 * tolera el paso anterior y el siguiente, así que tres seguidos salen sin
 * esperar; si no queda ninguno, espera al próximo cambio como una persona.
 */
export async function freshCode(secret: string): Promise<string> {
  for (;;) {
    const now = Date.now();
    const step = Math.floor(now / 30_000);
    // El paso anterior caduca con el vigente: no usarlo si está por cambiar.
    const oldest = 30_000 - (now % 30_000) > 8_000 ? step - 1 : step;
    const next = Math.max(oldest, (spent.get(secret) ?? 0) + 1);
    if (next <= step + 1) {
      spent.set(secret, next);
      return totpCode(secret, next * 30_000);
    }
    await new Promise((done) => setTimeout(done, 500));
  }
}

/** Un código que seguro no sirve ahora (ni en las ventanas vecinas). */
export function wrongCode(secret: string): string {
  const now = Date.now();
  const valid = new Set([-60_000, -30_000, 0, 30_000, 60_000].map((d) => totpCode(secret, now + d)));
  let n = 0;
  while (valid.has(String(n).padStart(6, '0'))) n++;
  return String(n).padStart(6, '0');
}
