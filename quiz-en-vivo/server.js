// Quiz en Vivo — servidor (Express + Socket.io)
// Admin crea preguntas/alternativas con imágenes; el presentador muestra un QR;
// los celulares votan (1 voto por pregunta y por teléfono) y los resultados se ven en vivo.

const path = require('path');
const fs = require('fs');
const os = require('os');
const crypto = require('crypto');
const http = require('http');
const express = require('express');
const multer = require('multer');
const QRCode = require('qrcode');
const { Server } = require('socket.io');

const PORT = Number(process.env.PORT) || 3000;
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'camping';
const PUBLIC_URL = (process.env.PUBLIC_URL
  || (process.env.RAILWAY_PUBLIC_DOMAIN ? 'https://' + process.env.RAILWAY_PUBLIC_DOMAIN : '')
  || process.env.RENDER_EXTERNAL_URL || '').replace(/\/$/, '');
const DATA_DIR = process.env.DATA_DIR || process.env.RAILWAY_VOLUME_MOUNT_PATH || path.join(__dirname, 'data');
const UPLOAD_DIR = path.join(DATA_DIR, 'uploads');
const DB_FILE = path.join(DATA_DIR, 'db.json');

fs.mkdirSync(UPLOAD_DIR, { recursive: true });

// ---------- Persistencia (archivo JSON) ----------
let db;
if (fs.existsSync(DB_FILE)) {
  db = JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
} else {
  db = { quizzes: [require('./seed')], games: [] };
}
let saveTimer = null;
function save() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    const tmp = DB_FILE + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(db, null, 2));
    fs.renameSync(tmp, DB_FILE);
  }, 200);
}
save();

const uid = () => crypto.randomBytes(8).toString('hex');
const adminToken = crypto.createHmac('sha256', 'quiz-en-vivo').update(ADMIN_PASSWORD).digest('hex');

// ---------- Utilidades ----------
function lanAddress() {
  for (const list of Object.values(os.networkInterfaces())) {
    for (const a of list || []) if (a.family === 'IPv4' && !a.internal) return a.address;
  }
  return 'localhost';
}
function baseUrl(req) {
  if (PUBLIC_URL) return PUBLIC_URL;
  const host = req.headers['x-forwarded-host'] || req.headers.host || `localhost:${PORT}`;
  const proto = req.headers['x-forwarded-proto'] || 'http';
  // Si el presentador abre "localhost", el QR debe apuntar a la IP de la red local.
  const fixedHost = host.startsWith('localhost') || host.startsWith('127.') ? host.replace(/^[^:]+/, lanAddress()) : host;
  return `${proto}://${fixedHost}`;
}
function parseCookies(header = '') {
  return Object.fromEntries(header.split(';').map(c => c.trim().split('=').map(decodeURIComponent)).filter(p => p[0]));
}
function sanitizeQuiz(input, existing = {}) {
  const str = (v, max) => String(v ?? '').slice(0, max);
  return {
    id: existing.id || uid(),
    title: str(input.title, 120) || 'Concurso sin título',
    createdAt: existing.createdAt || Date.now(),
    updatedAt: Date.now(),
    questions: (Array.isArray(input.questions) ? input.questions : []).slice(0, 100).map(q => ({
      id: q.id || uid(),
      text: str(q.text, 200),
      image: q.image ? str(q.image, 300) : null,
      time: Math.min(240, Math.max(5, Number(q.time) || 20)),
      options: (Array.isArray(q.options) ? q.options : []).slice(0, 6).map(o => ({
        text: str(o.text, 120),
        image: o.image ? str(o.image, 300) : null,
        correct: !!o.correct,
      })),
    })),
  };
}

// ---------- HTTP ----------
const app = express();
app.use(express.json({ limit: '1mb' }));

function requireAdmin(req, res, next) {
  if (req.headers['x-admin-token'] === adminToken) return next();
  res.status(401).json({ error: 'No autorizado' });
}

// Cookie de identidad anónima del teléfono (sin registro).
app.get(['/play', '/play.html'], (req, res, next) => {
  const cookies = parseCookies(req.headers.cookie);
  if (!cookies.qv_id) {
    res.setHeader('Set-Cookie', `qv_id=${uid()}${uid()}; Path=/; Max-Age=31536000; SameSite=Lax; HttpOnly`);
  }
  req.url = '/play.html';
  next();
});
app.get('/health', (req, res) => res.json({ ok: true }));
app.get('/', (req, res) => res.redirect('/admin.html'));
app.get(['/admin', '/host'], (req, res) => res.redirect(req.path + '.html' + (req.url.includes('?') ? req.url.slice(req.url.indexOf('?')) : '')));
app.use(express.static(path.join(__dirname, 'public')));
app.use('/uploads', express.static(UPLOAD_DIR, { maxAge: '7d' }));

app.post('/api/login', (req, res) => {
  if (req.body && req.body.password === ADMIN_PASSWORD) return res.json({ token: adminToken });
  res.status(401).json({ error: 'Clave incorrecta' });
});

app.get('/api/quizzes', requireAdmin, (req, res) => {
  res.json(db.quizzes.map(q => ({ id: q.id, title: q.title, questions: q.questions.length, updatedAt: q.updatedAt })));
});
app.post('/api/quizzes', requireAdmin, (req, res) => {
  const quiz = sanitizeQuiz(req.body || {});
  db.quizzes.push(quiz); save();
  res.json(quiz);
});
app.get('/api/quizzes/:id', requireAdmin, (req, res) => {
  const quiz = db.quizzes.find(q => q.id === req.params.id);
  quiz ? res.json(quiz) : res.status(404).json({ error: 'No existe' });
});
app.put('/api/quizzes/:id', requireAdmin, (req, res) => {
  const i = db.quizzes.findIndex(q => q.id === req.params.id);
  if (i < 0) return res.status(404).json({ error: 'No existe' });
  db.quizzes[i] = sanitizeQuiz(req.body || {}, db.quizzes[i]); save();
  res.json(db.quizzes[i]);
});
app.delete('/api/quizzes/:id', requireAdmin, (req, res) => {
  db.quizzes = db.quizzes.filter(q => q.id !== req.params.id); save();
  res.json({ ok: true });
});

const upload = multer({
  storage: multer.diskStorage({
    destination: UPLOAD_DIR,
    filename: (req, file, cb) => cb(null, uid() + (path.extname(file.originalname).toLowerCase().replace(/[^.a-z0-9]/g, '') || '.jpg')),
  }),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (req, file, cb) => cb(null, /^image\/(png|jpe?g|gif|webp|avif)$/.test(file.mimetype)),
});
app.post('/api/upload', requireAdmin, upload.single('image'), (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'Imagen no válida (png, jpg, gif, webp; máx 10 MB)' });
  res.json({ url: '/uploads/' + req.file.filename });
});

// Partidas
app.post('/api/games', requireAdmin, (req, res) => {
  const quiz = db.quizzes.find(q => q.id === (req.body || {}).quizId);
  if (!quiz || !quiz.questions.length) return res.status(400).json({ error: 'El concurso no tiene preguntas' });
  let pin;
  do { pin = String(100000 + crypto.randomInt(900000)); } while (live.has(pin));
  const game = {
    id: uid(), pin, quizId: quiz.id, title: quiz.title, startedAt: Date.now(),
    questions: JSON.parse(JSON.stringify(quiz.questions)), // copia congelada
    players: {}, answers: [],
  };
  db.games.push(game); save();
  live.set(pin, { game, phase: 'lobby', qIndex: -1, startedAt: 0, deadline: 0, timer: null });
  res.json({ pin, gameId: game.id });
});
app.get('/api/games', requireAdmin, (req, res) => {
  res.json(db.games.slice().reverse().map(g => ({
    id: g.id, pin: g.pin, title: g.title, startedAt: g.startedAt,
    players: Object.keys(g.players).length, answers: g.answers.length, live: live.has(g.pin) && live.get(g.pin).game.id === g.id,
  })));
});
// Borrar partidas pasadas (una o todas). Si alguna está en vivo, se cierra y se avisa a las pantallas.
function closeLive(game) {
  const s = live.get(game.pin);
  if (!s || s.game.id !== game.id) return;
  clearTimeout(s.timer);
  io.to('host:' + game.pin).emit('ended');
  io.to('play:' + game.pin).emit('ended');
  live.delete(game.pin);
}
app.delete('/api/games/:id', requireAdmin, (req, res) => {
  const g = db.games.find(x => x.id === req.params.id);
  if (!g) return res.status(404).json({ error: 'No existe' });
  closeLive(g);
  db.games = db.games.filter(x => x !== g); save();
  res.json({ ok: true });
});
app.delete('/api/games', requireAdmin, (req, res) => {
  const n = db.games.length;
  db.games.forEach(closeLive);
  db.games = []; save();
  res.json({ ok: true, deleted: n });
});
app.get('/api/games/:id', requireAdmin, (req, res) => {
  const g = db.games.find(x => x.id === req.params.id);
  if (!g) return res.status(404).json({ error: 'No existe' });
  res.json({
    id: g.id, title: g.title, startedAt: g.startedAt,
    questions: g.questions.map((q, i) => ({ ...q, counts: countsFor(g, i) })),
    leaderboard: leaderboard(g, 1000),
  });
});
app.get('/api/games/:pin/qr', requireAdmin, async (req, res) => {
  const url = `${baseUrl(req)}/play?pin=${req.params.pin}`;
  const qr = await QRCode.toDataURL(url, { margin: 1, width: 600, color: { dark: '#1b1035', light: '#ffffff' } });
  res.json({ url, qr });
});

// ---------- Juego en vivo ----------
const live = new Map(); // pin -> estado en memoria

function countsFor(game, qIndex) {
  const q = game.questions[qIndex];
  const counts = q.options.map(() => 0);
  for (const a of game.answers) if (a.qIndex === qIndex) counts[a.option]++;
  return counts;
}
function leaderboard(game, n = 5) {
  return Object.entries(game.players)
    .map(([id, p]) => ({ id, name: p.name, score: p.score, streak: p.streak || 0 }))
    .sort((a, b) => b.score - a.score)
    .slice(0, n);
}
function publicQuestion(q, withCorrect) {
  return {
    id: q.id, text: q.text, image: q.image, time: q.time,
    options: q.options.map(o => ({ text: o.text, image: o.image, ...(withCorrect ? { correct: o.correct } : {}) })),
  };
}
function stateFor(s, role, voterId) {
  const g = s.game;
  const base = {
    pin: g.pin, title: g.title, phase: s.phase, qIndex: s.qIndex, total: g.questions.length,
    players: Object.keys(g.players).length, deadline: s.deadline, serverNow: Date.now(),
  };
  if (s.qIndex >= 0 && s.phase !== 'lobby') {
    const reveal = s.phase !== 'question';
    base.question = publicQuestion(g.questions[s.qIndex], reveal);
    base.answered = g.answers.filter(a => a.qIndex === s.qIndex).length;
    if (reveal) base.counts = countsFor(g, s.qIndex);
  }
  if (role === 'host' && s.phase === 'lobby') base.names = Object.values(g.players).map(p => p.name);
  if (s.phase === 'results' && isCheckpoint(s)) base.checkpoint = true; // lo que sigue es el ranking
  if (s.phase === 'results' || s.phase === 'ranking' || s.phase === 'final') {
    // Nunca se envían los ids a los clientes (son la cookie de cada teléfono).
    // Ranking (top 10) a pantalla completa tras la 3ª y la penúltima pregunta; al final, completo en el celular.
    const n = s.phase === 'final' ? (role === 'player' ? 1e6 : 10) : s.phase === 'ranking' ? 10 : 5;
    base.leaderboard = leaderboard(g, n).map(p => ({ name: p.name, score: p.score, streak: p.streak, ...(p.id === voterId ? { me: true } : {}) }));
  }
  if (role === 'player' && voterId) {
    const me = g.players[voterId];
    base.me = me ? { name: me.name, score: me.score, rank: leaderboard(g, 1e6).findIndex(p => p.id === voterId) + 1 } : null;
    const mine = g.answers.find(a => a.qIndex === s.qIndex && a.voterId === voterId);
    base.myAnswer = mine ? { option: mine.option, correct: s.phase !== 'question' ? mine.correct : undefined, points: s.phase !== 'question' ? mine.points : undefined } : null;
  }
  return base;
}
function broadcast(s) {
  io.to('host:' + s.game.pin).emit('state', stateFor(s, 'host'));
  for (const sock of io.sockets.adapter.rooms.get('play:' + s.game.pin) || []) {
    const so = io.sockets.sockets.get(sock);
    if (so) so.emit('state', stateFor(s, 'player', so.data.voterId));
  }
}
// Tras la 3ª y la penúltima pregunta se muestra el ranking a pantalla completa.
function isCheckpoint(s) {
  const last = s.game.questions.length - 1;
  return s.qIndex < last && (s.qIndex === 2 || s.qIndex === last - 1);
}
function goQuestion(s, i) {
  clearTimeout(s.timer);
  s.phase = 'question'; s.qIndex = i;
  const q = s.game.questions[i];
  s.startedAt = Date.now() + 3000; // 3 s de "¡Prepárate!"
  s.deadline = s.startedAt + q.time * 1000;
  s.timer = setTimeout(() => reveal(s), s.deadline - Date.now() + 300);
  broadcast(s);
}
function reveal(s) {
  if (s.phase !== 'question') return;
  clearTimeout(s.timer);
  s.phase = 'results';
  broadcast(s);
}

const server = http.createServer(app);
const io = new Server(server, { cors: { origin: false } });

io.on('connection', socket => {
  const cookies = parseCookies(socket.handshake.headers.cookie);
  socket.data.voterId = cookies.qv_id || null;

  socket.on('host:join', ({ pin, token } = {}, ack = () => {}) => {
    const s = live.get(String(pin));
    if (token !== adminToken) return ack({ error: 'No autorizado' });
    if (!s) return ack({ error: 'Partida no encontrada' });
    socket.join('host:' + s.game.pin);
    socket.data.hostPin = s.game.pin;
    ack({ ok: true });
    socket.emit('state', stateFor(s, 'host'));
  });

  socket.on('host:action', ({ action } = {}) => {
    const s = live.get(socket.data.hostPin);
    if (!s) return;
    const total = s.game.questions.length;
    if (action === 'next') {
      if (s.phase === 'question') return reveal(s);
      if (s.phase === 'results' && isCheckpoint(s)) { s.phase = 'ranking'; return broadcast(s); }
      if (s.qIndex + 1 < total) return goQuestion(s, s.qIndex + 1);
      s.phase = 'final'; clearTimeout(s.timer); s.game.endedAt = Date.now(); save(); return broadcast(s);
    }
    if (action === 'reveal') return reveal(s);
    if (action === 'restart') {
      clearTimeout(s.timer);
      s.game.answers = []; for (const p of Object.values(s.game.players)) { p.score = 0; p.streak = 0; }
      s.phase = 'lobby'; s.qIndex = -1; save(); return broadcast(s);
    }
  });

  socket.on('player:join', ({ pin, name } = {}, ack = () => {}) => {
    const s = live.get(String(pin || '').trim());
    if (!s) return ack({ error: 'No encontramos ese PIN. Revisa el código.' });
    if (!socket.data.voterId) return ack({ error: 'Tu navegador bloquea cookies. Actívalas para poder votar.' });
    const g = s.game;
    const id = socket.data.voterId;
    const clean = String(name || '').trim().slice(0, 24);
    if (!g.players[id]) {
      g.players[id] = { name: clean || 'Campista ' + (Object.keys(g.players).length + 1), score: 0, streak: 0, joinedAt: Date.now() };
      save();
    } else if (clean) {
      g.players[id].name = clean;
    }
    socket.join('play:' + g.pin);
    socket.data.playPin = g.pin;
    ack({ ok: true, name: g.players[id].name });
    broadcast(s);
  });

  socket.on('player:answer', ({ option } = {}, ack = () => {}) => {
    const s = live.get(socket.data.playPin);
    const id = socket.data.voterId;
    if (!s || !id || !s.game.players[id]) return ack({ error: 'Primero únete a la partida' });
    if (s.phase !== 'question') return ack({ error: 'La pregunta está cerrada' });
    const now = Date.now();
    if (now < s.startedAt) return ack({ error: 'Espera a que aparezcan las alternativas' });
    if (now > s.deadline) return ack({ error: 'Se acabó el tiempo' });
    const g = s.game;
    const q = g.questions[s.qIndex];
    const opt = Number(option);
    if (!Number.isInteger(opt) || opt < 0 || opt >= q.options.length) return ack({ error: 'Alternativa inválida' });
    // Un solo voto por teléfono y por pregunta.
    if (g.answers.some(a => a.qIndex === s.qIndex && a.voterId === id)) return ack({ error: 'Ya votaste en esta pregunta' });
    const correct = !!q.options[opt].correct;
    const ms = now - s.startedAt;
    const player = g.players[id];
    player.streak = correct ? (player.streak || 0) + 1 : 0;
    const points = correct ? Math.round(500 + 500 * Math.max(0, 1 - ms / (q.time * 1000))) : 0;
    player.score += points;
    g.answers.push({ qIndex: s.qIndex, questionId: q.id, voterId: id, option: opt, correct, points, ms, at: now });
    save();
    ack({ ok: true });
    socket.emit('state', stateFor(s, 'player', id));
    io.to('host:' + g.pin).emit('state', stateFor(s, 'host'));
    // Si todos respondieron, se revela antes.
    const answered = g.answers.filter(a => a.qIndex === s.qIndex).length;
    if (answered >= Object.keys(g.players).length) setTimeout(() => reveal(s), 800);
  });
});

server.listen(PORT, () => {
  console.log(`Quiz en Vivo corriendo en http://localhost:${PORT}`);
  console.log(`  Admin:     http://localhost:${PORT}/admin.html   (clave: ${process.env.ADMIN_PASSWORD ? '***' : ADMIN_PASSWORD})`);
  console.log(`  Celulares: ${PUBLIC_URL || 'http://' + lanAddress() + ':' + PORT}/play`);
});
