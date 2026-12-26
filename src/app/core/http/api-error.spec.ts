import { ApiError } from './api-error';

describe('ApiError.rest', () => {
  const field = (location: string, message: string) => ({ location, message });

  it('sin errores de campo devuelve el detalle', () => {
    expect(new ApiError(409, 'Ya existe.').rest('name')).toBe('Ya existe.');
  });

  it('calla lo que el formulario ya muestra junto al campo', () => {
    const e = new ApiError(422, 'Revisa.', [field('body.name', 'Muy largo.')]);
    expect(e.rest('name')).toBeNull();
  });

  it('dice lo que ningún campo muestra, sin repetir', () => {
    const e = new ApiError(422, 'Revisa.', [field('body.name', 'Muy largo.'), field('body.guest', 'No está hospedado.'), field('body.date', 'No está hospedado.')]);
    expect(e.rest('name')).toBe('No está hospedado.');
  });
});
