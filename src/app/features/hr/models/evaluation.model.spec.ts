import catalog from '../services/evaluation-catalog.mock.json';
import { AnswerMap, CatalogTemplate, EvalDefinition, bandFloor, gradeOf, itemsOf, maxScore, meaningOf, missingOf, ratingsOf, toAnswerMap, toAnswers } from './evaluation.model';

const LIST = catalog as unknown as readonly CatalogTemplate[];

function template(key: string): EvalDefinition {
  return LIST.find((c) => c.key === key)!.definition;
}

/** Responde todas las calificaciones para que sumen exactamente `total`. */
function fill(d: EvalDefinition, total: number): AnswerMap {
  const high = d.scale[0].points;
  const low = d.scale.at(-1)!.points;
  const items = ratingsOf(d);
  let extra = total - items.length * low;
  const out: AnswerMap = Object.fromEntries(items.map((it) => {
    const up = Math.min(extra, high - low);
    extra -= up;
    return [it.id, { item_id: it.id, value: low + up, text: null, note: null }];
  }));
  expect(extra).toBe(0);
  return out;
}

describe('evaluaciones: mismas cuentas que la API', () => {
  // Los mismos cortes que prueba el backend (definition_test.go).
  const cases: readonly [string, number, Record<number, string | undefined>][] = [
    ['weekly_performance', 20, { 20: 'Excelente', 17: 'Excelente', 16: 'Bueno', 13: 'Bueno', 12: 'Crítico', 5: 'Crítico' }],
    ['attitude', 65, { 65: undefined, 13: undefined }],
    ['cleaning_quality', 60, { 60: 'Excelente', 54: 'Excelente', 53: 'Regular', 42: 'Regular', 41: 'Inaceptable', 12: 'Inaceptable' }],
    ['laundry_quality', 24, { 24: 'Excelente', 21: 'Excelente', 20: 'Bueno', 16: 'Bueno', 15: 'Crítico', 8: 'Crítico' }],
  ];
  for (const [key, max, cuts] of cases) {
    it(`${key}: el nivel cambia en los mismos puntos que el formato en papel`, () => {
      const d = template(key);
      expect(maxScore(d)).toBe(max);
      for (const [points, label] of Object.entries(cuts)) {
        const r = gradeOf(d, fill(d, +points));
        expect([r.score, r.max, r.band?.label]).toEqual([+points, max, label]);
      }
    });
  }

  it('los puntos de cada nivel son los del papel', () => {
    expect(template('weekly_performance').bands.map((b) => bandFloor(b, 20))).toEqual([17, 13, 0]);
    expect(template('cleaning_quality').bands.map((b) => bandFloor(b, 60))).toEqual([54, 42, 0]);
    expect(template('laundry_quality').bands.map((b) => bandFloor(b, 24))).toEqual([21, 16, 0]);
  });

  it('una calificación opcional sin responder no baja la nota', () => {
    const d = template('laundry_quality');
    const id = ratingsOf(d)[0].id;
    const optional = { ...d, sections: d.sections.map((s) => ({ ...s, items: s.items.map((i) => (i.id === id ? { ...i, required: false } : i)) })) };
    const { [id]: _, ...rest } = fill(d, 24);
    expect(gradeOf(optional, rest)).toMatchObject({ score: 21, max: 21, percent: 100 });
    expect(missingOf(optional, rest).some((i) => i.id === id)).toBe(false);
    expect(missingOf(d, rest).some((i) => i.id === id)).toBe(true);
    expect(gradeOf(d, {})).toEqual({ score: 0, max: 0, percent: 0, band: null });
  });

  it('a la API solo van los puntos con respuesta u observación', () => {
    const d = template('attitude');
    const [a, b, c] = ratingsOf(d).map((i) => i.id);
    const map: AnswerMap = {
      [a]: { item_id: a, value: 5, text: null, note: '  Llega antes  ' },
      [b]: { item_id: b, value: null, text: null, note: '   ' },
      [c]: { item_id: c, value: 3, text: 'no aplica aquí', note: null },
    };
    const sent = toAnswers(d, map);
    expect(sent).toEqual([
      { item_id: a, value: 5, text: null, note: 'Llega antes' },
      { item_id: c, value: 3, text: null, note: null },
    ]);
    expect(toAnswers(d, toAnswerMap(sent))).toEqual(sent);
  });

  it('cada valor dice lo que significa en ese punto', () => {
    const d = template('weekly_performance');
    const it0 = ratingsOf(d)[0];
    expect(meaningOf(d, it0, 4)).toBe(it0.rubric[0]);
    expect(meaningOf(d, it0, 9)).toBe('');
    expect(new Set(itemsOf(d).map((i) => i.id)).size).toBe(itemsOf(d).length);
  });
});
