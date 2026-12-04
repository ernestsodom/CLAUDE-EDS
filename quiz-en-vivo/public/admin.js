// Panel de administración: concursos, preguntas, alternativas e imágenes.
let token = localStorage.getItem('qv_admin') || '';
let quiz = null;      // concurso en edición
let cur = 0;          // pregunta seleccionada
let dirty = false, saveTimer = null;

async function api(method, url, body) {
  const opts = { method, headers: { 'x-admin-token': token } };
  if (body instanceof FormData) opts.body = body;
  else if (body) { opts.body = JSON.stringify(body); opts.headers['content-type'] = 'application/json'; }
  const r = await fetch(url, opts);
  if (r.status === 401) { show('login'); throw new Error('No autorizado'); }
  const data = await r.json();
  if (!r.ok) throw new Error(data.error || 'Error');
  return data;
}

function show(id) {
  for (const s of ['login', 'home', 'edit', 'results']) $('#' + s).classList.toggle('hidden', s !== id);
}

// ---------- Login ----------
$('#loginForm').onsubmit = async e => {
  e.preventDefault();
  const r = await fetch('/api/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ password: $('#pw').value }) });
  if (!r.ok) return toast('Clave incorrecta');
  token = (await r.json()).token;
  localStorage.setItem('qv_admin', token);
  loadHome();
};
$('#logout').onclick = () => { localStorage.removeItem('qv_admin'); token = ''; show('login'); };

// ---------- Inicio ----------
async function loadHome() {
  const [quizzes, games] = await Promise.all([api('GET', '/api/quizzes'), api('GET', '/api/games')]);
  show('home');
  $('#quizList').innerHTML = quizzes.map(q => `
    <div class="card quiz-card">
      <div class="muted">${q.questions} pregunta${q.questions === 1 ? '' : 's'}</div>
      <h3>${esc(q.title)}</h3>
      <div class="actions">
        <button class="btn-primary btn-sm" data-present="${q.id}">▶ Presentar</button>
        <button class="btn-sm" data-edit="${q.id}">✏️ Editar</button>
        <button class="btn-ghost btn-sm" data-del="${q.id}">🗑</button>
      </div>
    </div>`).join('') || '<p class="muted">Aún no hay concursos.</p>';
  $('#delAllGames').classList.toggle('hidden', !games.length);
  $('#gameList').innerHTML = games.length
    ? '<tr><th>Fecha</th><th>Concurso</th><th>PIN</th><th>Jugadores</th><th>Votos</th><th></th></tr>' +
      games.map(g => `<tr><td>${new Date(g.startedAt).toLocaleString('es-CL')}</td><td>${esc(g.title)}</td><td>${g.pin}</td>
        <td>${g.players}</td><td>${g.answers}</td>
        <td><button class="btn-sm" data-res="${g.id}">📊 Ver</button> <button class="btn-sm btn-ghost" data-delgame="${g.id}" title="Borrar partida">🗑</button> ${g.live ? `<a class="btn btn-sm btn-ghost" href="/host.html?pin=${g.pin}">Reabrir</a>` : ''}</td></tr>`).join('')
    : '<tr><td class="muted">Todavía no se ha jugado ninguna partida.</td></tr>';
}
$('#home').onclick = async e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.edit) openEditor(b.dataset.edit);
  if (b.dataset.present) present(b.dataset.present);
  if (b.dataset.res) openResults(b.dataset.res);
  if (b.dataset.delgame && confirm('¿Borrar esta partida y todos sus votos? No se puede deshacer.')) {
    await api('DELETE', '/api/games/' + b.dataset.delgame); toast('Partida borrada'); loadHome();
  }
  if (b.id === 'delAllGames' && confirm('¿Borrar TODAS las partidas jugadas y sus votos? No se puede deshacer.')) {
    const r = await api('DELETE', '/api/games'); toast(`${r.deleted} partida${r.deleted === 1 ? '' : 's'} borrada${r.deleted === 1 ? '' : 's'}`); loadHome();
  }
  if (b.dataset.del && confirm('¿Eliminar este concurso?')) { await api('DELETE', '/api/quizzes/' + b.dataset.del); loadHome(); }
};
$('#newQuiz').onclick = async () => {
  const q = await api('POST', '/api/quizzes', { title: 'Nuevo concurso', questions: [blankQuestion()] });
  openEditor(q.id);
};

async function present(quizId) {
  try {
    const { pin } = await api('POST', '/api/games', { quizId });
    location.href = '/host.html?pin=' + pin;
  } catch (e) { toast(e.message); }
}

// ---------- Editor ----------
const blankQuestion = () => ({
  text: '', image: null, time: 20,
  options: [0, 1, 2, 3].map(i => ({ text: '', image: null, correct: i === 0 })),
});

async function openEditor(id) {
  quiz = await api('GET', '/api/quizzes/' + id);
  if (!quiz.questions.length) quiz.questions.push(blankQuestion());
  cur = 0; dirty = false;
  $('#title').value = quiz.title;
  $('#saveState').textContent = 'Guardado';
  show('edit');
  render();
}

function markDirty() {
  dirty = true;
  $('#saveState').textContent = 'Cambios sin guardar…';
  clearTimeout(saveTimer);
  saveTimer = setTimeout(saveQuiz, 1200); // autoguardado
}
async function saveQuiz() {
  clearTimeout(saveTimer);
  if (!quiz) return;
  quiz.title = $('#title').value;
  const saved = await api('PUT', '/api/quizzes/' + quiz.id, quiz);
  // conservar ids asignados por el servidor
  saved.questions.forEach((q, i) => { if (quiz.questions[i]) quiz.questions[i].id = q.id; });
  dirty = false;
  $('#saveState').textContent = '✓ Guardado';
  renderSlides();
}
$('#saveBtn').onclick = () => saveQuiz().then(() => toast('Guardado'));
$('#title').oninput = markDirty;
$('#back').onclick = async () => { if (dirty) await saveQuiz(); loadHome(); };
$('#presentBtn').onclick = async () => {
  const bad = quiz.questions.findIndex(q => !q.text.trim() || q.options.length < 2 || !q.options.some(o => o.correct));
  if (bad >= 0) { cur = bad; render(); return toast(`Revisa la pregunta ${bad + 1}: falta texto, alternativas o respuesta correcta`, 3500); }
  await saveQuiz();
  present(quiz.id);
};
$('#addQ').onclick = () => { quiz.questions.push(blankQuestion()); cur = quiz.questions.length - 1; markDirty(); render(); };

function renderSlides() {
  $('#slides').innerHTML = quiz.questions.map((q, i) => `
    <div class="slide ${i === cur ? 'active' : ''}" data-i="${i}">
      <div class="n">${i + 1} · Quiz · ${q.time}s</div>
      <div class="t">${esc(q.text) || '<span class="muted">(sin texto)</span>'}</div>
      <div class="thumb" style="${q.image ? `background-image:url('${esc(q.image)}')` : ''}">${q.image ? '' : 'sin imagen'}</div>
    </div>`).join('');
}
$('#slides').onclick = e => { const s = e.target.closest('.slide'); if (s) { cur = +s.dataset.i; render(); } };

function render() {
  renderSlides();
  const q = quiz.questions[cur];
  $('#canvas').innerHTML = `
    <input class="qtext" id="qtext" placeholder="Escribe tu pregunta" value="${esc(q.text)}">
    <div class="imgbox ${q.image ? 'has' : ''}" id="qimg" style="${q.image ? `background-image:url('${esc(q.image)}')` : ''}">
      ${q.image ? '' : '<div><div style="font-size:2.4rem">🖼️</div><b>Agregar imagen</b><div class="muted">Haz clic o arrastra una imagen aquí</div></div>'}
      ${q.image ? '<div class="tools"><button class="btn-sm" data-act="chgimg">Cambiar</button><button class="btn-sm btn-danger" data-act="rmimg">Quitar</button></div>' : ''}
    </div>
    <div class="opts">
      ${q.options.map((o, i) => `
        <div class="opt-edit opt-${i}" data-o="${i}">
          <span class="ico">${ICONS[i]}</span>
          <div class="oimg ${o.image ? 'has' : ''}" data-act="oimg" title="Imagen de la alternativa" style="${o.image ? `background-image:url('${esc(o.image)}')` : ''}">📷<span class="x" data-act="rmoimg">✕</span></div>
          <input type="text" data-act="otext" placeholder="Alternativa ${i + 1}${i < 2 ? '' : ' (opcional)'}" value="${esc(o.text)}">
          <button class="correct ${o.correct ? 'on' : ''}" data-act="correct" title="Marcar como correcta">${o.correct ? '✓' : ''}</button>
          ${q.options.length > 2 ? '<button class="rm btn-sm" data-act="rmopt" title="Quitar alternativa">✕</button>' : ''}
        </div>`).join('')}
    </div>
    <div class="qbar">
      ${q.options.length < 6 ? '<button class="btn-ghost" data-act="addopt">＋ Añadir más respuestas</button>' : ''}
      <label>⏱ <select id="qtime">${[5, 10, 15, 20, 30, 45, 60, 90, 120].map(t => `<option ${t === q.time ? 'selected' : ''} value="${t}">${t} segundos</option>`).join('')}</select></label>
      <button class="btn-ghost" data-act="up" ${cur === 0 ? 'disabled' : ''}>↑ Subir</button>
      <button class="btn-ghost" data-act="down" ${cur === quiz.questions.length - 1 ? 'disabled' : ''}>↓ Bajar</button>
      <button class="btn-ghost" data-act="dup">⧉ Duplicar</button>
      <button class="btn-danger" data-act="delq">🗑 Eliminar pregunta</button>
    </div>`;
  $('#qtext').oninput = e => { q.text = e.target.value; markDirty(); $$('.slide .t')[cur].textContent = q.text; };
  $('#qtime').onchange = e => { q.time = +e.target.value; markDirty(); renderSlides(); };
  $$('[data-act=otext]').forEach(inp => inp.oninput = e => { q.options[+e.target.closest('[data-o]').dataset.o].text = e.target.value; markDirty(); });

  // arrastrar y soltar imagen de la pregunta
  const box = $('#qimg');
  box.ondragover = e => { e.preventDefault(); box.style.borderColor = '#ffb23d'; };
  box.ondragleave = () => { box.style.borderColor = ''; };
  box.ondrop = async e => { e.preventDefault(); const f = e.dataTransfer.files[0]; if (f) { q.image = await uploadFile(f); markDirty(); render(); } };
}

$('#canvas').onclick = async e => {
  const el = e.target.closest('[data-act], #qimg');
  if (!el) return;
  const q = quiz.questions[cur];
  const act = el.dataset.act || 'qimg';
  const oi = el.closest('[data-o]') ? +el.closest('[data-o]').dataset.o : -1;
  e.stopPropagation();
  switch (act) {
    case 'otext': return;
    case 'qimg': if (q.image) return; // con imagen se usan los botones
    // falls through
    case 'chgimg': { const url = await pickImage(); if (url) { q.image = url; break; } return; }
    case 'rmimg': q.image = null; break;
    case 'oimg': { if (e.target.dataset.act === 'rmoimg') return; const url = await pickImage(); if (url) { q.options[oi].image = url; break; } return; }
    case 'rmoimg': q.options[oi].image = null; break;
    case 'correct': q.options[oi].correct = !q.options[oi].correct; break;
    case 'rmopt': q.options.splice(oi, 1); break;
    case 'addopt': q.options.push({ text: '', image: null, correct: false }); break;
    case 'up': [quiz.questions[cur - 1], quiz.questions[cur]] = [quiz.questions[cur], quiz.questions[cur - 1]]; cur--; break;
    case 'down': [quiz.questions[cur + 1], quiz.questions[cur]] = [quiz.questions[cur], quiz.questions[cur + 1]]; cur++; break;
    case 'dup': { const c = JSON.parse(JSON.stringify(q)); delete c.id; quiz.questions.splice(cur + 1, 0, c); cur++; break; }
    case 'delq':
      if (!confirm('¿Eliminar esta pregunta?')) return;
      quiz.questions.splice(cur, 1);
      if (!quiz.questions.length) quiz.questions.push(blankQuestion());
      cur = Math.min(cur, quiz.questions.length - 1); break;
    default: return;
  }
  markDirty(); render();
};

function pickImage() {
  return new Promise(resolve => {
    const f = $('#file');
    f.value = '';
    f.onchange = async () => resolve(f.files[0] ? await uploadFile(f.files[0]) : null);
    f.click();
  });
}
async function uploadFile(file) {
  const fd = new FormData(); fd.append('image', file);
  toast('Subiendo imagen…', 1200);
  try { return (await api('POST', '/api/upload', fd)).url; }
  catch (e) { toast(e.message); return null; }
}

// ---------- Resultados de partidas ----------
async function openResults(id) {
  const g = await api('GET', '/api/games/' + id);
  show('results');
  $('#resTitle').textContent = `${g.title} · ${new Date(g.startedAt).toLocaleString('es-CL')}`;
  $('#resBody').innerHTML = `
    <div class="card"><h3>🏆 Ranking</h3>
      ${g.leaderboard.map((p, i) => `<div>${i + 1}. <b>${esc(p.name)}</b> — ${p.score} pts</div>`).join('') || '<span class="muted">Sin jugadores</span>'}
    </div>
    ${g.questions.map((q, i) => {
      const total = q.counts.reduce((a, b) => a + b, 0) || 1;
      return `<div class="card bars" style="margin-top:1rem"><h3>${i + 1}. ${esc(q.text)}</h3>
        ${q.options.map((o, j) => `<div class="row opt-${j}"><span>${ICONS[j]}</span>
          <div><div>${esc(o.text)} ${o.correct ? '✅' : ''}</div><div class="bar" style="width:${(q.counts[j] / total) * 100}%"></div></div>
          <b>${q.counts[j]}</b></div>`).join('')}</div>`;
    }).join('')}`;
}
$('#back2').onclick = loadHome;

// Inicio
token ? loadHome().catch(() => show('login')) : show('login');
window.addEventListener('beforeunload', e => { if (dirty) { saveQuiz(); e.preventDefault(); } });
