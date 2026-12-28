// Capturas del panel para la landing: la pantalla es la real; solo cambia lo que responde la API,
// que cuenta el sábado 26 de diciembre de la historia. Uso y rutas en README.md (misma carpeta).
//   PW=… node --experimental-strip-types panel.cjs <carpeta> <es,en,fr> <ruta=nombre> ...
const { chromium } = require('playwright'); const path = require('path'); const { pathToFileURL } = require('url');
const [out, langs, ...routes] = process.argv.slice(2);
const base = process.env.BASE || 'http://localhost:4300';
const DAY = '2026-12-26'; const NOW = `${DAY}T12:34:00-06:00`;
const I18N = path.resolve(__dirname, '../../../../../src/app/core/i18n');
let n = 1; const id = () => `00000000-0000-4000-8000-${String(n++).padStart(12, '0')}`;
const L = (es, en, fr) => ({ es, en, fr });
const PEOPLE = [['Ana López', 'c'], ['Marta Díaz', 'c'], ['Emily Carter', 'c'], ['Julien Roy', 'c'], ['Luis Pérez', 'm'], ['Carlos Ruiz', 'a']].map(([name, k]) => ({ id: id(), name, k }));
const P = { 'ANT-02': 'Casa del Arco', 'ANT-05': 'Casa Jacaranda', 'ANT-07': 'Loft Santa Clara', 'ANT-09': 'Casa de la Fuente', 'MIA-4B': 'Ocean Loft 4B', 'SAN-01': 'La Jolla Cottage', 'TRE-07': 'Chalet du Village', 'BNF-03': 'Cascade Cabin' };
const pid = Object.fromEntries(Object.keys(P).map((c) => [c, id()]));
const at = (d, h) => `${d}T${h}:00-06:00`;
const plus = (h, m) => { const t = +h.slice(0, 2) * 60 + +h.slice(3) + m; return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`; };
// día, persona, inicio, fin, tipo, propiedad, estado hoy, avance
const T = [
  ['21', 0, '09:00', '11:00', 'touch_up', 'ANT-05'], ['21', 1, '11:00', '14:00', 'checkout_cleaning', 'ANT-09'], ['21', 2, '10:00', '13:00', 'checkout_cleaning', 'MIA-4B'], ['21', 3, '09:30', '12:00', 'deep_cleaning', 'TRE-07'],
  ['22', 0, '11:00', '14:00', 'checkout_cleaning', 'ANT-02'], ['22', 1, '09:00', '11:00', 'inspection', 'ANT-07'], ['22', 3, '11:00', '14:00', 'checkout_cleaning', 'BNF-03'], ['22', 2, '09:00', '11:00', 'touch_up', 'SAN-01'],
  ['23', 0, '09:00', '12:00', 'deep_cleaning', 'ANT-07'], ['23', 1, '11:00', '14:00', 'checkout_cleaning', 'ANT-05'], ['23', 2, '11:00', '14:00', 'checkout_cleaning', 'SAN-01'], ['23', 4, '09:00', '10:30', 'maintenance', 'ANT-09'],
  ['24', 0, '11:00', '14:00', 'checkout_cleaning', 'ANT-09'], ['24', 1, '09:00', '11:00', 'touch_up', 'ANT-02'], ['24', 3, '10:00', '12:00', 'touch_up', 'TRE-07'], ['24', 2, '09:00', '11:30', 'deep_cleaning', 'MIA-4B'],
  ['25', 1, '11:00', '14:00', 'checkout_cleaning', 'ANT-07'], ['25', 3, '11:00', '14:00', 'checkout_cleaning', 'BNF-03'],
  [DAY.slice(8), 0, '08:30', '10:30', 'touch_up', 'ANT-07', 'done', 1], [DAY.slice(8), 0, '11:00', '14:30', 'checkout_cleaning', 'ANT-02', 'in_progress', 0.6], [DAY.slice(8), 1, '09:00', '11:00', 'deep_cleaning', 'ANT-05', 'done', 1], [DAY.slice(8), 1, '12:00', '14:30', 'checkout_cleaning', 'ANT-09', 'in_progress', 0.25],
  [DAY.slice(8), 2, '09:00', '11:30', 'checkout_cleaning', 'MIA-4B', 'done', 1], [DAY.slice(8), 2, '14:00', '16:00', 'touch_up', 'SAN-01', 'pending', 0], [DAY.slice(8), 3, '09:30', '11:30', 'checkout_cleaning', 'BNF-03', 'done', 1], [DAY.slice(8), 3, '13:00', '15:00', 'inspection', 'TRE-07', 'pending', 0], [DAY.slice(8), 4, '12:15', '13:15', 'maintenance', 'ANT-02', 'in_progress', 0.5],
  ['27', 0, '11:00', '14:00', 'checkout_cleaning', 'ANT-05', 'pending', 0], ['27', 1, '09:00', '11:00', 'touch_up', 'ANT-02', 'pending', 0], ['27', 2, '11:00', '14:00', 'checkout_cleaning', 'SAN-01', 'pending', 0], ['27', 3, '10:00', '12:30', 'deep_cleaning', 'TRE-07', 'pending', 0],
];
const tasks = T.map(([d, w, s, e, type, code, st = 'validated', pr = 1], i) => {
  const date = `2026-12-${d}`; const p = PEOPLE[w]; const done = st === 'done' || st === 'validated'; const total = 12;
  return { id: id(), number: 390 + i, type, status: st, priority: 'normal', property_id: pid[code], property_code: code, property_name: P[code], property_address: '', lat: null, lng: null, building_id: null, building_name: null,
    assignee_id: p.id, assignee_name: p.name, date, start: s, end: e, late: false, checklist: [{ name: 'x', total, done: Math.round(total * pr) }], photos: 0, started_at: st === 'pending' ? null : at(date, plus(s, 4)), finished_at: done ? at(date, plus(e, -12)) : null, validated_at: st === 'validated' ? at(date, plus(e, 40)) : null,
    reservation_id: null, reservation_code: null, ticket_id: null, notes: null, completion_notes: null, consumption: [], discrepancy: null, timeline: [], created_at: at(date, '07:00'), updated_at: at(date, '07:00') };
});
const TK = [
  [47, 'ANT-09', null, L('Cambiar el foco del pasillo', 'Replace the hallway bulb', 'Changer l’ampoule du couloir'), 'low', 'open', 1, null, null, '11:52', 'electrical'],
  [46, 'TRE-07', L('Cerradura de la entrada', 'Front door lock', 'Serrure de l’entrée'), L('La puerta principal no cierra bien', 'The front door does not close well', 'La porte d’entrée ferme mal'), 'medium', 'open', 3, null, null, '10:40', 'hospitality'],
  [39, 'SAN-01', L('Persianas', 'Blinds', 'Stores'), L('Persiana atorada en la sala', 'Living room blind is stuck', 'Store coincé dans le salon'), 'low', 'open', 2, null, null, '07:58', 'furniture'],
  [43, 'ANT-07', L('Cerradura digital', 'Smart lock', 'Serrure connectée'), L('Cambiar pilas de la cerradura', 'Replace the lock batteries', 'Changer les piles de la serrure'), 'medium', 'assigned', 0, 4, null, '08:30', 'hospitality'],
  [48, 'ANT-05', L('Horno', 'Oven', 'Four'), L('El horno tarda en calentar', 'The oven is slow to heat up', 'Le four met du temps à chauffer'), 'medium', 'in_progress', 1, 4, null, '11:20', 'appliance'],
  [38, 'SAN-01', L('Regadera', 'Shower', 'Douche'), L('Poca presión en la regadera', 'Low shower pressure', 'Peu de pression à la douche'), 'low', 'resolved', 2, null, 'Bay Appliance Repair', '07:10', 'plumbing'],
  [45, 'MIA-4B', L('Lavadora', 'Washing machine', 'Lave-linge'), L('La lavadora no centrifuga', 'The washing machine will not spin', 'Le lave-linge n’essore pas'), 'medium', 'assigned', 2, null, 'Bay Appliance Repair', '09:20', 'appliance'],
  [44, 'ANT-05', L('Calentador de agua', 'Water heater', 'Chauffe-eau'), L('Revisión del calentador', 'Water heater check', 'Contrôle du chauffe-eau'), 'low', 'assigned', 0, 4, null, '08:15', 'water'],
  [42, 'ANT-02', L('Aire acondicionado', 'Air conditioner', 'Climatisation'), L('El aire no enfría', 'The air conditioner is not cooling', 'La climatisation ne refroidit pas'), 'high', 'in_progress', 0, 4, null, '12:08', 'hvac'],
  [41, 'ANT-07', L('Lavamanos del baño', 'Bathroom sink', 'Lavabo de la salle de bain'), L('Fuga en el lavamanos', 'Leak under the sink', 'Fuite sous le lavabo'), 'high', 'resolved', 0, 4, null, '08:50', 'plumbing'],
  [40, 'BNF-03', L('Chimenea de gas', 'Gas fireplace', 'Cheminée à gaz'), L('La chimenea no enciende', 'The fireplace will not light', 'La cheminée ne s’allume pas'), 'medium', 'resolved', 3, null, 'Rocky Mountain Gas', '07:35', 'hvac'],
];
const V = id();
// Calendario de la portada: propiedad, huésped, entra, noches, canal (d directo, a Airbnb, b Booking).
const ST = [
  ['ANT-02', 'Lucía Morales', '2026-12-26', 3, 'd'], ['ANT-02', 'Pierre Gagnon', '2026-12-31', 4, 'a'], ['ANT-02', 'Ana Castellanos', '2027-01-07', 4, 'b'],
  ['BNF-03', 'Ethan Walker', '2026-12-26', 5, 'b'], ['BNF-03', 'Hannah Clarke', '2027-01-02', 6, 'a'], ['BNF-03', 'Liam Foster', '2027-01-11', 4, 'd'],
  ['MIA-4B', 'Emma Collins', '2026-12-26', 4, 'a'], ['MIA-4B', 'Noah Bennett', '2027-01-01', 5, 'b'], ['MIA-4B', 'Olivia Hart', '2027-01-08', 6, 'a'],
  ['SAN-01', 'Daniel Reyes', '2026-12-27', 5, 'b'], ['SAN-01', 'Grace Miller', '2027-01-03', 4, 'a'], ['SAN-01', 'Lucas Ward', '2027-01-10', 5, 'd'],
  ['TRE-07', 'Chloé Tremblay', '2026-12-28', 6, 'a'], ['TRE-07', 'Samuel Roy', '2027-01-05', 4, 'd'], ['TRE-07', 'Mia Thompson', '2027-01-12', 4, 'a'],
];
const CH = { d: ['Directo', 'direct'], a: ['Airbnb', 'airbnb'], b: ['Booking.com', 'booking'] };
const addDays = (d, k) => new Date(Date.parse(`${d}T12:00:00Z`) + k * 864e5).toISOString().slice(0, 10);
const stays = (channels) => ST.map(([code, guest, from, nights, k], i) => {
  const c = channels.find((x) => x.kind === CH[k][1]) ?? { id: k, name: CH[k][0], kind: CH[k][1] };
  return { id: id(), code: `ARG-${4200 + i}`, property_id: pid[code], property_code: code, property_name: P[code], channel_id: c.id, channel_name: c.name, channel_kind: c.kind, requires_deposit: k === 'd', has_checkin: k === 'd', source: k === 'd' ? 'manual' : 'ical',
    external_ref: null, external_summary: null, primary_guest_id: id(), guest_name: guest, guest_email: null, guests_count: 2, guests_pending: 0, status: 'confirmed', incomplete: false, check_in_date: from, check_out_date: addDays(from, nights), check_in_time: '15:00', check_out_time: '11:00', nights,
    checked_in_at: null, checked_out_at: null, adults: 2, children: 0, total_amount: null, currency: 'USD', deposit_amount: null, deposit_status: 'not_required', notes: null, cancelled_at: null, cancel_reason: null, created_at: NOW };
});
/** Lo de hoy por persona: el mismo reparto que muestra el itinerario. */
const mine = (p) => tasks.filter((t) => t.date === DAY && t.assignee_id === p.id);
const tickets = (lang) => TK.map(([number, code, asset, title, urgency, status, rep, who, vendor, h, cat]) => ({ id: id(), number, property_id: pid[code], property_code: code, property_name: P[code], building_id: null, building_name: null, asset_id: asset ? id() : null, asset_name: asset?.[lang] ?? null, asset_category: asset ? cat : null, plan_id: null, plan_name: null,
  title: title[lang], description: '', urgency, status, reported_by_user_id: PEOPLE[rep].id, reporter_name: PEOPLE[rep].name, assigned_to: who == null ? null : PEOPLE[who].id, assignee_name: who == null ? null : PEOPLE[who].name, vendor_id: vendor ? V : null, vendor_name: vendor, task_id: null, scheduled_for: null, resolution: null, cost: null, photos_count: 1, resolved_at: status === 'resolved' ? at(DAY, '11:30') : null, closed_at: null, created_at: at(DAY, h), updated_at: at(DAY, h) }));
const act = (action, entity, label, code, who, h) => ({ id: id(), actor_id: who == null ? null : PEOPLE[who].id, actor_name: who == null ? null : PEOPLE[who].name, actor_email: null, actor_role: null, action, entity, entity_id: id(), entity_label: label, property_id: code ? pid[code] : null, property_code: code, property_name: code ? P[code] : null, before: null, after: null, ip: null, user_agent: 'x', created_at: at(DAY, h) });
const alert = (type, severity, code, message, h) => ({ id: id(), type, severity, status: 'active', entity_type: 'asset', entity_id: id(), property_id: code ? pid[code] : null, property_code: code, property_name: code ? P[code] : null, message, created_at: at(DAY, h), updated_at: at(DAY, h), acknowledged_at: null, acknowledged_by_name: null, resolved_at: null, resolved_by_name: null });
const plan = (code, asset, name, due, state) => ({ id: id(), asset_id: id(), asset_name: asset, asset_category: 'water', property_id: pid[code], property_code: code, building_name: null, name, frequency_days: 30, responsible_user_id: null, responsible_name: null, vendor_id: null, vendor_name: null, last_done_at: null, next_due_at: due, lead_days: 5, is_active: true, due_state: state, open_ticket_id: null, open_ticket_number: null, created_at: NOW, updated_at: NOW });
const dashboard = (lang, d) => {
  const x = (es, en, fr) => L(es, en, fr)[lang];
  const pin = (code, status, building = null) => ({ id: pid[code] ?? id(), code, name: P[code] ?? code, type: building ? 'apartment' : 'house', building, zone: null, lat: null, lng: null, open_tickets: status === 'incident' ? 1 : 0, status });
  return { ...d, date: DAY, alerts: { open: 3, high: 1, fresh: 3, by_type: [] },
    top_alerts: [alert('asset_failure', 'high', 'ANT-02', x('Aire acondicionado en ANT-02: en reparación', 'Air conditioner in ANT-02: under repair', 'Climatisation à ANT-02 : en réparation'), '12:10'), alert('maintenance_overdue', 'medium', 'BNF-03', x('Chimenea de gas en BNF-03: revisión anual', 'Gas fireplace in BNF-03: yearly check', 'Cheminée à gaz à BNF-03 : contrôle annuel'), '08:00'), alert('low_stock', 'medium', null, x('Shampoo 30 ml: 12 de 40 en Bodega central', 'Shampoo 30 ml: 12 of 40 in Main storeroom', 'Shampooing 30 ml : 12 sur 40 à la réserve centrale'), '07:40')],
    incidents: { open: 5, urgent: 1, unassigned: 2 },
    upcoming: [plan('ANT-05', x('Calentador de agua', 'Water heater', 'Chauffe-eau'), x('Revisión mensual', 'Monthly check', 'Contrôle mensuel'), '2026-12-28', 'upcoming'), plan('MIA-4B', x('Aire acondicionado', 'Air conditioner', 'Climatisation'), x('Limpieza de filtros', 'Filter cleaning', 'Nettoyage des filtres'), '2026-12-30', 'upcoming'), plan('TRE-07', x('Calefacción', 'Heating', 'Chauffage'), x('Prueba de arranque', 'Start-up test', 'Essai de démarrage'), '2027-01-04', 'ok')],
    pins: [pin('ANT-02', 'cleaning'), pin('ANT-05', 'ready'), pin('ANT-07', 'occupied'), pin('ANT-09', 'cleaning'), pin('MIA-4B', 'ready'), pin('SAN-01', 'occupied'), pin('TRE-07', 'occupied'), pin('BNF-03', 'ready'), pin('MB-3B', 'occupied', 'Condominio Marbella'), pin('MB-5A', 'ready', 'Condominio Marbella'), pin('MB-7C', 'occupied', 'Condominio Marbella')].map((p) => p.building ? { ...p, name: p.code.replace('MB-', '') } : p),
    activity: [act('ticket.started', 'maintenance_ticket', x('El aire no enfría', 'The air conditioner is not cooling', 'La climatisation ne refroidit pas'), 'ANT-02', 4, '12:22'), act('ticket.assigned', 'maintenance_ticket', x('El aire no enfría', 'The air conditioner is not cooling', 'La climatisation ne refroidit pas'), 'ANT-02', 5, '12:11'), act('ticket.created', 'maintenance_ticket', x('El aire no enfría', 'The air conditioner is not cooling', 'La climatisation ne refroidit pas'), 'ANT-02', 0, '12:08'), act('task.started', 'task', P['ANT-09'], 'ANT-09', 1, '12:04'), act('task.completed', 'task', P['BNF-03'], 'BNF-03', 3, '11:18'), act('task.completed', 'task', P['MIA-4B'], 'MIA-4B', 2, '11:16')],
    tasks: { available: true, done: 4, total: 9, in_progress: 3, late: 0, pending: 2, in_field: 3, ranking: PEOPLE.slice(0, 4).map((p) => ({ user_id: p.id, full_name: p.name, done: mine(p).filter((t) => t.status === 'done').length, total: mine(p).length, score: null })) },
    reservations: { available: true, arrivals: 4, departures: 4, in_house: 5, incomplete: 0, checkin_time: '15:00' } };
};
(async () => {
  const D = { es: {}, en: (await import(pathToFileURL(path.join(I18N, 'en.ts')))).EN, fr: (await import(pathToFileURL(path.join(I18N, 'fr.ts')))).FR };
  const b = await chromium.launch();
  await Promise.all(langs.split(',').map(async (lang, i) => {
    const t = (s) => D[lang][s] ?? s; const role = { c: t('Colaborador de limpieza'), m: t('Mantenimiento'), a: t('Administrador') };
    const c = await b.newContext({ viewport: { width: 1440, height: +(process.env.H || 900) }, deviceScaleFactor: +(process.env.SCALE || 1), timezoneId: 'America/Guatemala', reducedMotion: 'reduce' });
    await c.addInitScript((l) => localStorage.setItem('argos.lang', l), lang);
    const p = await c.newPage(); await p.waitForTimeout(i * 400);
    p.on('pageerror', (e) => console.log('PAGEERR', lang, String(e).slice(0, 200))); p.on('console', (m) => m.type() === 'error' && console.log('ERR', lang, m.text().slice(0, 160)));
    const json = (g, f) => p.route(g, async (r) => { if (r.request().method() !== 'GET') return r.fallback(); await r.fulfill({ json: await f(r) }); });
    await json(/\/api\/v1\/dashboard$/, async (r) => dashboard(lang, await (await r.fetch()).json()));
    await json(/\/api\/v1\/tasks\?from=/, () => ({ items: tasks, next_cursor: null }));
    await json(/\/api\/v1\/tasks\/assignables/, () => PEOPLE.slice(0, 5).map((x) => ({ id: x.id, name: x.name, initials: '', role: role[x.k], scoped: false, property_ids: [] })));
    await json(/\/api\/v1\/tickets\?limit/, () => ({ items: tickets(lang), next_cursor: null }));
    await json(/\/api\/v1\/maintenance\/plans/, () => ({ items: [] })); await json(/\/api\/v1\/maintenance\/schedule/, () => ({ from: DAY, to: '2027-01-01', today: DAY, items: [], unscheduled: [] }));
    await json(/\/api\/v1\/maintenance\/assignables/, () => PEOPLE.slice(4, 5).map((x) => ({ id: x.id, name: x.name, role: role[x.k] })));
    await json(/\/api\/v1\/reservations\/[0-9a-f-]{36}$/, async (r) => {
      const d = await (await r.fetch()).json(); const g = d.guests[0]; const doc = { document_type: 'passport', document_number: 'X4829103', nationality: 'MX', registered: true, missing: [], phone: '+52 55 1234 5678' };
      return { ...d, code: 'ARG-4M8T2W', property_id: pid['ANT-02'], property_code: 'ANT-02', property_name: P['ANT-02'], check_in_date: DAY, check_out_date: '2026-12-29', nights: 3, guest_name: 'Lucía Morales', guest_email: 'lucia.morales@example.com', guests_count: 1, guests_pending: 0, adults: 2, total_amount: null, deposit_amount: 200, deposit_status: 'received',
        guests: [{ ...g, ...doc, full_name: 'Lucía Morales', email: 'lucia.morales@example.com' }],
        deposit: { ...d.deposit, amount: 200, status: 'received', received: 200, balance: 200 } };
    });
    if (process.env.CALENDARIO) {
      const codes = [...new Set(ST.map(([code]) => code))]; let channels = [];
      await json(/\/api\/v1\/channels$/, async (r) => { const d = await (await r.fetch()).json(); channels = d.items; return { ...d, items: d.items.filter((x) => Object.values(CH).some(([, kind]) => kind === x.kind)) }; });
      await json(/\/api\/v1\/properties\?limit/, async (r) => { const d = await (await r.fetch()).json(); return { ...d, items: codes.map((code) => ({ ...d.items[0], id: pid[code], code, name: P[code], building_id: null, building_name: null })) }; });
      await json(/\/api\/v1\/reservations\/today/, () => ({ available: true, arrivals: 4, departures: 4, in_house: 5, incomplete: 0, checkin_time: '15:00' }));
      await json(/\/api\/v1\/reservations\?/, () => ({ items: stays(channels), next_cursor: null }));
    }
    await p.goto(base + '/login', { waitUntil: 'load' });
    await p.fill('#login-email', 'carlos.ruiz@argos.gt'); await p.fill('#login-password', process.env.PW); await p.click('form button[type=submit]');
    await p.locator('.tenant-card', { hasText: 'Costa Limpia' }).click(); await p.waitForURL(/inicio/);
    await p.clock.setFixedTime(new Date(NOW));
    for (const r of routes) {
      const k = r.lastIndexOf('='); const name = r.slice(k + 1);
      await p.goto(base + '/' + r.slice(0, k), { waitUntil: 'networkidle' }).catch(() => {}); await p.waitForTimeout(1300);
      if (process.env.CSS) await p.addStyleTag({ content: process.env.CSS });
      await p.waitForTimeout(150); await p.screenshot({ path: `${out}/${name}-${lang}.png` });
    }
    await c.close();
  }));
  await b.close();
})();
