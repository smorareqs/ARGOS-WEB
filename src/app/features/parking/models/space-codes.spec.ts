import { parseSpaceCodes } from './space-codes';

describe('parseSpaceCodes', () => {
  it('acepta uno, varios y rangos', () => {
    expect(parseSpaceCodes(' e-1 ')).toEqual(['E-1']);
    expect(parseSpaceCodes('E-1, V-2, E-1')).toEqual(['E-1', 'V-2']);
    expect(parseSpaceCodes('E-08 a E-11')).toEqual(['E-08', 'E-09', 'E-10', 'E-11']);
    expect(parseSpaceCodes('1 al 3, V-01 a 02')).toEqual(['1', '2', '3', 'V-01', 'V-02']);
    expect(parseSpaceCodes(' , ')).toEqual([]);
  });

  it('rechaza rangos que no se entienden o demasiados espacios', () => {
    expect(parseSpaceCodes('E-10 a E-1')).toBeNull();
    expect(parseSpaceCodes('E-1 a V-9')).toBeNull();
    expect(parseSpaceCodes('1 a 101')).toBeNull();
    expect(parseSpaceCodes('1 a 60, V-1 a V-60')).toBeNull();
  });
});
