import { db } from './_lib.js';

// Sirve las fotos subidas desde el back office. ?id=N&s=t (miniatura) | s=f (tamaño completo).
// El CDN de Vercel la guarda un año: la base solo se consulta la primera vez.
export default async function handler(req, res) {
  const id = parseInt(req.query.id, 10);
  if (!Number.isInteger(id) || id < 1) return res.status(400).end();
  try {
    const rows = req.query.s === 't'
      ? await db()`SELECT mime, thumb_img AS b FROM photos WHERE id = ${id}`
      : await db()`SELECT mime, full_img AS b FROM photos WHERE id = ${id}`;
    if (!rows.length) { res.setHeader('Cache-Control', 'no-store'); return res.status(404).end(); }
    const b = rows[0].b;
    const buf = Buffer.isBuffer(b) ? b : typeof b === 'string' ? Buffer.from(b.replace(/^\\x/, ''), 'hex') : Buffer.from(b);
    res.setHeader('Content-Type', rows[0].mime || 'image/jpeg');
    res.setHeader('Cache-Control', 'public, max-age=31536000, s-maxage=31536000, immutable');
    res.status(200).send(buf);
  } catch (e) {
    console.error('photo', e);
    res.setHeader('Cache-Control', 'no-store');
    res.status(500).end();
  }
}
