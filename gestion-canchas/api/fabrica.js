const { sql, currentUser, isFabrica, fabricaData, send, handler } = require('./_lib');
// Panel de Fábrica. GET: proyectos de Atila (solo lectura) y compromisos de otros clientes.
// PUT { upserts, deletes }: crea, edita o elimina compromisos de otros clientes. Lo que viene de Atila nunca se escribe aquí.
const ISO = /^\d{4}-\d{2}-\d{2}$/, INS = ['', 'ambos', 'cristales', 'arena', 'ninguno'];
const txt = (v, n) => String(v == null ? '' : v).trim().slice(0, n);
const fecha = v => ISO.test(String(v || '')) ? v : '';
module.exports = handler(async (req, res) => {
  const me = await currentUser(req);
  if (!me) return send(res, 401, { error: 'Sesión vencida. Vuelve a ingresar.' });
  if (!isFabrica(me)) return send(res, 403, { error: 'No tienes acceso a Fábrica.' });
  if (req.method === 'GET') return send(res, 200, await fabricaData());
  if (req.method !== 'PUT') return send(res, 405, { error: 'Método no permitido' });
  const { upserts = [], deletes = [] } = req.body || {};
  const ok = [], errors = [];
  for (const u of Array.isArray(upserts) ? upserts : []) {
    if (!u || typeof u !== 'object') continue;
    const c = { id: txt(u.id, 40), cliente: txt(u.cliente, 80), pais: txt(u.pais, 60), lugar: txt(u.lugar, 120), club: txt(u.club, 120),
      canchas: Math.max(1, Math.min(999, Math.round(+u.canchas || 1))), insumos: INS.includes(u.insumos) ? u.insumos : '',
      constr: fecha(u.constr), partida: fecha(u.partida), entrega: fecha(u.entrega), nota: txt(u.nota, 300) };
    if (!c.id || c.id.startsWith('atila-') || !c.cliente || !c.pais || !c.lugar) { errors.push('Faltan datos del compromiso.'); continue; }
    if (/^atila\b/i.test(c.cliente)) { errors.push('Los compromisos de Atila llegan solos desde su plataforma; no se cargan a mano.'); continue; }
    ok.push({ id: c.id, data: c });
  }
  if (ok.length) await sql`insert into entidades (tipo, id, data, actualizado)
    select 'compromiso', x.id, x.data, now() from jsonb_to_recordset(${JSON.stringify(ok)}::jsonb) as x(id text, data jsonb)
    on conflict (tipo, id) do update set data = excluded.data, actualizado = now()`;
  const del = (Array.isArray(deletes) ? deletes : []).map(d => txt(d, 40)).filter(d => d && !d.startsWith('atila-'));
  if (del.length) await sql`delete from entidades where tipo = 'compromiso' and id = any(${del})`;
  send(res, 200, { ...(await fabricaData()), errors });
});
