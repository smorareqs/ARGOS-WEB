import { unitLabel } from './unit-tile.component';

describe('unitLabel', () => {
  it('quita el nombre del edificio al inicio', () => {
    expect(unitLabel('Torre Botánica 1102', 'Torre Botánica')).toBe('1102');
  });

  it('quita el separador que queda después del edificio', () => {
    expect(unitLabel('Hostal Antigua · Hab. 3', 'Hostal Antigua')).toBe('Hab. 3');
  });

  it('quita una palabra del edificio aunque no esté el nombre completo', () => {
    expect(unitLabel('Cayalá 8C', 'Residencial Cayalá')).toBe('8C');
    expect(unitLabel('Penthouse Cayalá', 'Residencial Cayalá')).toBe('Penthouse');
  });

  it('deja el nombre completo sin edificio o si no queda nada', () => {
    expect(unitLabel('Casa del Carmen', null)).toBe('Casa del Carmen');
    expect(unitLabel('Torre Botánica', 'Torre Botánica')).toBe('Torre Botánica');
  });

  it('no corta palabras que solo empiezan igual', () => {
    expect(unitLabel('Marbellas 2', 'Condominio Marbella')).toBe('Marbellas 2');
  });
});
