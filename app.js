/* Mi panel: app personal (trabajo, facultad, finanzas, salud, iglesia). */
(() => {
'use strict';
const C = window.APP_CONFIG || {};
const sb = (C.SUPABASE_URL && C.SUPABASE_ANON_KEY && window.supabase)
  ? window.supabase.createClient(C.SUPABASE_URL, C.SUPABASE_ANON_KEY, { auth: { persistSession: true, autoRefreshToken: true } })
  : null;

/* ---------- utilidades ---------- */
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad = n => String(n).padStart(2, '0');
const ymd = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const parse = s => { const [y, m, d] = String(s).split('-').map(Number); return new Date(y, (m || 1) - 1, d || 1); };
const today = () => ymd(new Date());
const addDays = (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return ymd(d); };
const daysTo = s => Math.round((parse(s) - parse(today())) / 864e5);
const money = n => new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS', maximumFractionDigits: 0 }).format(n || 0);
const fmtD = s => parse(s).toLocaleDateString('es-AR', { weekday: 'short', day: 'numeric', month: 'short' });
const rel = n => n === 0 ? 'hoy' : n === 1 ? 'mañana' : n === -1 ? 'ayer' : n > 0 ? `en ${n} días` : `hace ${-n} días`;
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const dim = (y, m) => new Date(y, m + 1, 0).getDate();
const WD = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
const opts = (list, sel) => list.map(([v, l]) => `<option value="${esc(v)}"${String(v) === String(sel) ? ' selected' : ''}>${esc(l)}</option>`).join('');
const wdOpts = sel => opts(WD.map((w, i) => [i, w]), sel);

const I = {
  trash: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg>',
  edit: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 20h4L19 9l-4-4L4 16v4z"/></svg>',
  check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><path d="M5 12l5 5 9-10"/></svg>',
  prev: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M15 6l-6 6 6 6"/></svg>',
  next: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 6l6 6-6 6"/></svg>',
  trabajo: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 13h18"/></svg>',
  facultad: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M2 9l10-5 10 5-10 5z"/><path d="M6 11v5c3 2.5 9 2.5 12 0v-5"/></svg>',
  finanzas: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="6" width="20" height="13" rx="2"/><path d="M16 12.5h2M2 10h20"/></svg>',
  salud: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.5-7 10-7 10z"/></svg>',
  iglesia: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2v6M9 5h6M5 21V12l7-4 7 4v9M10 21v-4a2 2 0 0 1 4 0v4M3 21h18"/></svg>'
};
const SECS = [
  { id: 'trabajo', name: 'Trabajo' }, { id: 'facultad', name: 'Facultad' }, { id: 'finanzas', name: 'Finanzas' },
  { id: 'salud', name: 'Salud y hábitos' }, { id: 'iglesia', name: 'Iglesia' }
];
const TABS = [{ id: 'inicio', name: 'Inicio' }, { id: 'calendario', name: 'Calendario' }, ...SECS];
const sc = id => `--sc:var(--c-${id})`;
const CAT = {
  gasto: ['Comida', 'Súper', 'Transporte', 'Alquiler', 'Servicios', 'Fijos', 'Salidas', 'Facultad', 'Salud', 'Ropa', 'Iglesia', 'Otros'],
  ingreso: ['Sueldo', 'Freelance', 'Beca', 'Regalo', 'Otros']
};
const ESTADOS = ['Pendiente', 'Cursando', 'Regular', 'Aprobada'];
const MOODS = ['Muy mal', 'Mal', 'Normal', 'Bien', 'Excelente'];

/* ---------- datos: caché local + Supabase ---------- */
const CK = 'mi-panel-cache-v1', PK = 'mi-panel-pending-v1';
let items = new Map(), pending = [], user = null;
const lsGet = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch (e) { return d; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } };
function loadCache() {
  const c = lsGet(CK, null);
  if (c && (!sb || (user && c.user === user.id))) items = new Map((c.items || []).map(x => [x.id, x]));
  pending = sb ? lsGet(PK, []) : [];
}
const saveCache = () => lsSet(CK, { user: user?.id || 'local', items: [...items.values()] });
const savePending = () => lsSet(PK, pending);
const setSync = t => { $('sync').textContent = t; };

let flushing = false;
async function flush() {
  if (!sb || !user || flushing) return;
  flushing = true;
  try {
    while (pending.length) {
      const p = pending[0];
      const r = p.op === 'put'
        ? await sb.from('items').upsert({ id: p.it.id, kind: p.it.kind, data: p.it, updated_at: new Date().toISOString() })
        : await sb.from('items').delete().eq('id', p.id);
      if (r.error) throw r.error;
      pending.shift(); savePending();
    }
    setSync('');
  } catch (e) {
    setSync('Sin conexión: se guarda cuando vuelva');
  } finally { flushing = false; }
}
async function pull() {
  if (!sb || !user) return;
  await flush();
  if (pending.length) return;
  const all = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await sb.from('items').select('id,data').range(from, from + 999);
    if (error) { setSync('No se pudo actualizar'); return; }
    all.push(...data);
    if (data.length < 1000) break;
  }
  items = new Map(all.map(r => [r.id, r.data]));
  saveCache(); render();
}
function put(it, quiet) {
  items.set(it.id, it); saveCache();
  if (!quiet) render();
  if (sb) { pending = pending.filter(p => !(p.op === 'put' && p.it.id === it.id)); pending.push({ op: 'put', it }); savePending(); flush(); }
}
function drop(id, label, noUndo) {
  const it = items.get(id); if (!it) return;
  items.delete(id); saveCache(); render();
  if (sb) { pending = pending.filter(p => !(p.op === 'put' && p.it.id === id)); pending.push({ op: 'del', id }); savePending(); flush(); }
  if (!noUndo) toast(`${label} borrado`, () => put(it));
}
const of = k => [...items.values()].filter(x => x.kind === k);
const DEF = { id: 'settings', kind: 'settings', total: 0, habitHour: '21:00', budget: {}, verse: '',
  notif: { trabajo: true, facultad: true, finanzas: true, salud: true, iglesia: true, habitos: true } };
const S = () => { const s = items.get('settings') || {}; return { ...DEF, ...s, notif: { ...DEF.notif, ...(s.notif || {}) }, budget: { ...(s.budget || {}) } }; };
const setS = patch => put({ ...S(), ...patch, tz: Intl.DateTimeFormat().resolvedOptions().timeZone });
const dayLog = d => items.get('day-' + d) || { id: 'day-' + d, kind: 'day', date: d, water: 0, sleep: '', mood: '' };

/* ---------- aviso con deshacer ---------- */
let tt = null, undoFn = null;
function toast(msg, fn) {
  $('toast-t').textContent = msg; undoFn = fn;
  $('toast-u').hidden = !fn;
  $('toast').style.display = 'flex'; clearTimeout(tt);
  tt = setTimeout(() => { $('toast').style.display = 'none'; }, 6000);
}
$('toast-u').onclick = () => { undoFn && undoFn(); undoFn = null; $('toast').style.display = 'none'; };

/* ---------- agenda: todo lo que pasa en un día ---------- */
function fixedDue(f, y, m) { return ymd(new Date(y, m, Math.min(+f.day || 1, dim(y, m)))); }
function eventsOn(d) {
  const dow = parse(d).getDay(), [y, m] = d.split('-').map(Number), ym = d.slice(0, 7);
  const ev = [];
  of('task').filter(t => !t.done && t.date === d).forEach(t => ev.push({ sec: 'trabajo', t: t.text, time: t.time, s: 'Tarea' + (t.project ? ' · ' + t.project : '') }));
  of('exam').filter(e => e.date === d).forEach(e => ev.push({ sec: 'facultad', t: `${e.type} de ${e.text}`, time: e.time, s: 'Examen' }));
  of('class').filter(c => +c.wd === dow).forEach(c => ev.push({ sec: 'facultad', t: c.text, time: c.start, s: 'Clase' + (c.place ? ' · ' + c.place : '') }));
  of('fixed').filter(f => fixedDue(f, y, m - 1) === d && !(f.paid || []).includes(ym)).forEach(f => ev.push({ sec: 'finanzas', t: 'Vence ' + f.text, s: money(f.amt) }));
  of('appt').filter(a => a.date === d).forEach(a => ev.push({ sec: 'salud', t: a.text, time: a.time, s: 'Turno' }));
  of('meet').filter(c => +c.wd === dow).forEach(c => ev.push({ sec: 'iglesia', t: c.text, time: c.time, s: 'Reunión' + (c.place ? ' · ' + c.place : '') }));
  of('cevent').filter(e => e.date === d).forEach(e => ev.push({ sec: 'iglesia', t: e.text, time: e.time, s: e.type || 'Evento' }));
  return ev.sort((a, b) => (a.time || '99') < (b.time || '99') ? -1 : 1);
}
const evRow = e => `<li><span class="dotc" style="${sc(e.sec)}"></span><div class="grow"><span class="t">${esc(e.t)}</span><span class="meta">${e.time ? `<b>${esc(e.time)} h</b>` : ''}<span>${esc(e.s)}</span></span></div></li>`;

/* ---------- piezas comunes ---------- */
const rowBtns = (edit = true) => `${edit ? `<button class="ico" data-a="edit" aria-label="Editar">${I.edit}</button>` : ''}<button class="ico" data-a="del" aria-label="Borrar">${I.trash}</button>`;
const empty = t => `<li class="empty">${t}</li>`;
const shead = (id, name, extra = '') => `<div class="shead" style="${sc(id)}"><span class="badge">${I[id]}</span><h2>${esc(name)}</h2></div>${extra}`;
function habitsToday() { const hs = of('habit'), t = today(); return { hs, done: hs.filter(h => (h.days || []).includes(t)).length }; }
function monthTotals(ym) {
  const mv = of('tx').filter(x => (x.date || '').slice(0, 7) === ym);
  const inn = mv.filter(x => x.type === 'ingreso').reduce((s, x) => s + x.amt, 0);
  const out = mv.filter(x => x.type === 'gasto').reduce((s, x) => s + x.amt, 0);
  return { mv, inn, out };
}
function nextMeet() {
  const ms = of('meet'); if (!ms.length) return null;
  const now = new Date(), hm = pad(now.getHours()) + ':' + pad(now.getMinutes());
  for (let i = 0; i < 8; i++) {
    const d = addDays(today(), i), dow = parse(d).getDay();
    const m = ms.filter(x => +x.wd === dow && (i > 0 || (x.time || '23:59') >= hm)).sort((a, b) => (a.time || '') < (b.time || '') ? -1 : 1)[0];
    if (m) return { m, d, i };
  }
  return null;
}

/* ---------- pantallas ---------- */
const V = {};
let tf = 'pend', showPast = false, prayFilter = 'open';
let fm = new Date(); fm.setDate(1);
let cm = new Date(); cm.setDate(1);
let selDay = today();

V.inicio = () => {
  const h = new Date().getHours();
  const hello = h < 6 ? 'Buenas noches' : h < 13 ? 'Buen día' : h < 20 ? 'Buenas tardes' : 'Buenas noches';
  const pend = of('task').filter(t => !t.done), due = pend.filter(t => t.date && daysTo(t.date) <= 0);
  const ex = of('exam').filter(e => daysTo(e.date) >= 0).sort((a, b) => a.date < b.date ? -1 : 1)[0];
  const { inn, out } = monthTotals(today().slice(0, 7));
  const { hs, done } = habitsToday();
  const nm = nextMeet();
  const t = today(), evs = eventsOn(t);
  const up = [];
  for (let i = 1; i <= 7; i++) { const d = addDays(t, i); eventsOn(d).forEach(e => up.push({ ...e, d })); }
  const log = dayLog(t);
  return `<section class="hero"><h2>${hello}</h2><p>${esc(new Date().toLocaleDateString('es-AR', { weekday: 'long', day: 'numeric', month: 'long' }))}</p>
    <div class="today">
      <a href="#trabajo"><span class="k">Trabajo</span><span class="big">${pend.length}</span><span class="s">${pend.length ? `pendientes · ${due.length} para hoy` : 'todo al día'}</span></a>
      <a href="#facultad"><span class="k">Facultad</span><span class="big">${ex ? (daysTo(ex.date) === 0 ? 'Hoy' : daysTo(ex.date) + ' d') : '—'}</span><span class="s">${ex ? esc(`${ex.type} de ${ex.text}`) : 'sin exámenes'}</span></a>
      <a href="#finanzas"><span class="k">Balance del mes</span><span class="big m">${money(inn - out)}</span><span class="s">gastaste ${money(out)}</span></a>
      <a href="#salud"><span class="k">Hábitos hoy</span><span class="big">${done}/${hs.length}</span><span class="s">${hs.length ? (done === hs.length ? '¡completos!' : `te faltan ${hs.length - done}`) : 'sumá hábitos'}</span></a>
      <a href="#iglesia"><span class="k">Iglesia</span><span class="big">${nm ? (nm.i === 0 ? 'Hoy' : nm.i === 1 ? 'Mañana' : WD[parse(nm.d).getDay()].slice(0, 3)) : '—'}</span><span class="s">${nm ? esc(nm.m.text + (nm.m.time ? ' · ' + nm.m.time + ' h' : '')) : 'cargá tus reuniones'}</span></a>
    </div></section>
  <div class="cols">
    <section class="card blush"><div class="head"><h3>Hoy</h3><span class="sub">${evs.length} cosas</span></div>
      <ul class="list">${evs.length ? evs.map(evRow).join('') : empty('Nada agendado para hoy.')}</ul>
      ${hs.length ? `<div class="chips">${hs.map(x => `<button class="ghost" data-h="${esc(x.id)}" data-d="${t}" aria-pressed="${(x.days || []).includes(t)}">${esc(x.text)}</button>`).join('')}</div>` : ''}
      <div class="chips"><span class="sub">Agua</span><button class="ghost" data-a="water" data-n="-1" aria-label="Un vaso menos">−</button><b>${log.water || 0} ${log.water === 1 ? 'vaso' : 'vasos'}</b><button class="ghost" data-a="water" data-n="1" aria-label="Un vaso más">+</button></div>
    </section>
    <section class="card"><div class="head"><h3>Próximos 7 días</h3></div>
      <ul class="list">${up.length ? up.map(e => evRow({ ...e, s: fmtD(e.d) + ' · ' + e.s })).join('') : empty('Semana tranquila.')}</ul>
      ${S().verse ? `<p class="note" style="font-size:15px"><b>Versículo de la semana:</b> ${esc(S().verse)}</p>` : ''}
    </section>
  </div>`;
};

V.calendario = () => {
  const y = cm.getFullYear(), m = cm.getMonth(), first = new Date(y, m, 1);
  const start = new Date(y, m, 1 - ((first.getDay() + 6) % 7));
  const cells = [...Array(42)].map((_, i) => { const d = new Date(start); d.setDate(start.getDate() + i); return d; });
  const t = today(), evs = eventsOn(selDay);
  return `<div class="shead"><h2>Calendario</h2></div>
  <section class="card">
    <div class="head"><div class="mnav"><button class="ico" data-a="cprev" aria-label="Mes anterior">${I.prev}</button><span>${esc(cm.toLocaleDateString('es-AR', { month: 'long', year: 'numeric' }))}</span><button class="ico" data-a="cnext" aria-label="Mes siguiente">${I.next}</button></div>
      <button class="ghost" data-a="ctoday">Hoy</button></div>
    <div class="cal">${['L', 'M', 'M', 'J', 'V', 'S', 'D'].map(w => `<span class="wd">${w}</span>`).join('')}
      ${cells.map(d => { const s = ymd(d), secs = [...new Set(eventsOn(s).map(e => e.sec))];
        return `<button data-day="${s}" class="${d.getMonth() !== m ? 'out' : ''} ${s === t ? 'now' : ''}" aria-pressed="${s === selDay}" aria-label="${esc(fmtD(s))}, ${secs.length} secciones">${d.getDate()}<span class="dots">${secs.map(x => `<i style="${sc(x)}"></i>`).join('')}</span></button>`; }).join('')}
    </div>
    <div class="legend">${SECS.map(x => `<span><i class="dotc" style="${sc(x.id)}"></i>${x.name}</span>`).join('')}</div>
  </section>
  <section class="card blush"><div class="head"><h3>${esc(parse(selDay).toLocaleDateString('es-AR', { weekday: 'long', day: 'numeric', month: 'long' }))}</h3><span class="sub">${rel(daysTo(selDay))}</span></div>
    <ul class="list">${evs.length ? evs.map(evRow).join('') : empty('Nada este día.')}</ul>
    <form class="add" data-form="quick">
      <select id="q-type" aria-label="Qué querés agendar">${opts([['task', 'Tarea'], ['exam', 'Examen'], ['appt', 'Turno'], ['cevent', 'Iglesia']], 'task')}</select>
      <input type="text" id="q-text" placeholder="Qué es" aria-label="Qué es" required>
      <input type="time" id="q-time" aria-label="Hora">
      <button class="btn">Agendar</button>
    </form>
  </section>`;
};

V.trabajo = () => {
  const all = of('task'), projs = [...new Set(all.map(t => t.project).filter(Boolean))];
  let l = all;
  l = tf === 'done' ? l.filter(t => t.done) : tf === 'hoy' ? l.filter(t => !t.done && t.date && daysTo(t.date) <= 0) : tf === 'pend' ? l.filter(t => !t.done) : l;
  const pr = { alta: 0, media: 1, baja: 2 };
  l.sort((a, b) => (a.done - b.done) || ((a.date || '9') < (b.date || '9') ? -1 : (a.date || '9') > (b.date || '9') ? 1 : pr[a.prio] - pr[b.prio]));
  return `${shead('trabajo', 'Trabajo')}
  <section class="card blush">
    <div class="head"><h3>Tareas</h3><span class="sub"><b>${all.filter(t => t.done).length}</b> de <b>${all.length}</b> hechas</span></div>
    <form class="add" data-form="task">
      <input type="text" id="t-text" placeholder="Nueva tarea" aria-label="Nueva tarea" required>
      <input type="text" id="t-proj" list="projs" placeholder="Proyecto (opcional)" aria-label="Proyecto" style="flex:0 1 180px">
      <input type="date" id="t-date" aria-label="Fecha límite">
      <input type="time" id="t-time" aria-label="Hora">
      <select id="t-prio" aria-label="Prioridad">${opts([['alta', 'Alta'], ['media', 'Media'], ['baja', 'Baja']], 'media')}</select>
      <button class="btn">Agregar</button>
    </form>
    <datalist id="projs">${projs.map(p => `<option value="${esc(p)}">`).join('')}</datalist>
    <div class="chips">${[['pend', 'Pendientes'], ['hoy', 'Para hoy y vencidas'], ['done', 'Hechas'], ['all', 'Todas']].map(([k, n]) => `<button class="ghost" data-a="tf" data-f="${k}" aria-pressed="${tf === k}">${n}</button>`).join('')}</div>
    <ul class="list">${l.length ? l.map(t => { const d = t.date ? daysTo(t.date) : null;
      return `<li class="${t.done ? 'done' : ''}" data-id="${esc(t.id)}"><button class="chk" data-a="toggle" aria-label="Marcar como hecha">${I.check}</button>
        <div class="grow"><span class="t" data-f="text">${esc(t.text)}</span><span class="meta"><span class="pill p-${esc(t.prio)}">${esc(t.prio)}</span>${t.project ? `<span class="pill">${esc(t.project)}</span>` : ''}${t.date ? `<span class="${!t.done && d < 0 ? 'late' : !t.done && d <= 1 ? 'soon' : ''}">${fmtD(t.date)}${t.time ? ' ' + esc(t.time) : ''} · ${rel(d)}</span>` : ''}</span></div>${rowBtns()}</li>`; }).join('')
      : empty(all.length ? 'Nada con este filtro.' : 'Sin tareas. Cargá la primera arriba.')}</ul>
  </section>`;
};

V.facultad = () => {
  const ms = of('subject'), ap = ms.filter(m => m.state === 'Aprobada'), st = S();
  const tot = Math.max(st.total || 0, ms.length);
  const gr = ap.filter(m => m.grade > 0);
  const ex = of('exam').filter(e => showPast || daysTo(e.date) >= 0).sort((a, b) => a.date < b.date ? -1 : 1);
  const order = { Cursando: 0, Regular: 1, Pendiente: 2, Aprobada: 3 };
  const ml = [...ms].sort((a, b) => order[a.state] - order[b.state] || a.text.localeCompare(b.text));
  const cl = of('class').sort((a, b) => ((+a.wd + 6) % 7) - ((+b.wd + 6) % 7) || ((a.start || '') < (b.start || '') ? -1 : 1));
  return `${shead('facultad', 'Facultad')}
  <section class="card nude">
    <div class="head"><span class="sub"><b>${ap.length}</b> de <b>${tot}</b> aprobadas${tot ? ` · ${Math.round(ap.length / tot * 100)}%` : ''}</span><span class="sub">${gr.length ? `Promedio <b>${(gr.reduce((s, m) => s + +m.grade, 0) / gr.length).toFixed(2)}</b>` : ''}</span></div>
    <div class="bar-t"><i style="width:${tot ? ap.length / tot * 100 : 0}%"></i></div>
    <label class="sub">Materias de la carrera <input class="in" id="f-total" type="number" min="1" value="${st.total || ''}" style="width:90px;margin-left:6px"></label>
  </section>
  <div class="cols">
  <section class="card nude"><div class="head"><h3>Exámenes y entregas</h3></div>
    <form class="add" data-form="exam">
      <input type="text" id="e-text" list="mats" placeholder="Materia" aria-label="Materia" required>
      <select id="e-type" aria-label="Tipo">${opts(['Parcial', 'Final', 'TP', 'Recuperatorio', 'Entrega'].map(x => [x, x]), 'Parcial')}</select>
      <input type="date" id="e-date" aria-label="Fecha" required>
      <input type="time" id="e-time" aria-label="Hora">
      <button class="btn">Agregar</button>
    </form>
    <datalist id="mats">${ms.map(m => `<option value="${esc(m.text)}">`).join('')}</datalist>
    <ul class="list">${ex.length ? ex.map(e => { const d = daysTo(e.date); return `<li data-id="${esc(e.id)}" style="${d < 0 ? 'opacity:.55' : ''}">
      <div class="when"><div class="big" style="${d >= 0 && d <= 7 ? 'color:var(--warn)' : ''}">${d < 0 ? '✓' : d}</div><div class="note">${d < 0 ? 'pasó' : d === 1 ? 'día' : 'días'}</div></div>
      <div class="grow"><span class="t" data-f="text">${esc(e.text)}</span><span class="meta"><span class="pill">${esc(e.type)}</span><span>${fmtD(e.date)}${e.time ? ' ' + esc(e.time) : ''} · ${rel(d)}</span></span></div>${rowBtns()}</li>`; }).join('') : empty('No hay exámenes próximos.')}</ul>
    <button class="ghost" data-a="past" aria-pressed="${showPast}" style="align-self:start">${showPast ? 'Ocultar pasados' : 'Ver pasados'}</button>
  </section>
  <section class="card"><div class="head"><h3>Horario de cursada</h3></div>
    <form class="add" data-form="class">
      <input type="text" id="c-text" list="mats" placeholder="Materia" aria-label="Materia" required>
      <select id="c-wd" aria-label="Día">${wdOpts(1)}</select>
      <input type="time" id="c-start" aria-label="Desde" required>
      <input type="time" id="c-end" aria-label="Hasta">
      <input type="text" id="c-place" placeholder="Aula (opcional)" aria-label="Aula" style="flex:0 1 150px">
      <button class="btn">Agregar</button>
    </form>
    <ul class="list">${cl.length ? cl.map(c => `<li data-id="${esc(c.id)}"><div class="when"><b>${esc(WD[c.wd].slice(0, 3))}</b></div>
      <div class="grow"><span class="t" data-f="text">${esc(c.text)}</span><span class="meta"><span>${esc(c.start)}${c.end ? '–' + esc(c.end) : ''} h</span>${c.place ? `<span>${esc(c.place)}</span>` : ''}</span></div>${rowBtns()}</li>`).join('') : empty('Cargá tus días y horarios de clase.')}</ul>
  </section>
  </div>
  <section class="card"><div class="head"><h3>Materias</h3><span class="note">Tocá el estado para cambiarlo</span></div>
    <form class="add" data-form="subject">
      <input type="text" id="m-text" placeholder="Nombre de la materia" aria-label="Nombre de la materia" required>
      <select id="m-state" aria-label="Estado">${opts(['Cursando', 'Regular', 'Aprobada', 'Pendiente'].map(x => [x, x]), 'Cursando')}</select>
      <input type="number" id="m-grade" min="1" max="10" step="0.5" placeholder="Nota" aria-label="Nota">
      <button class="btn">Agregar</button>
    </form>
    <ul class="list">${ml.length ? ml.map(m => `<li data-id="${esc(m.id)}"><div class="grow"><span class="t" data-f="text">${esc(m.text)}</span></div>
      <button class="pill e-${esc(m.state)}" data-a="cycle">${esc(m.state)}</button>
      <input class="in" type="number" min="1" max="10" step="0.5" value="${m.grade ? esc(m.grade) : ''}" placeholder="Nota" aria-label="Nota de ${esc(m.text)}" data-a="grade" style="width:78px">${rowBtns()}</li>`).join('') : empty('Cargá las materias de tu carrera.')}</ul>
  </section>`;
};

V.finanzas = () => {
  const ym = ymd(fm).slice(0, 7), y = fm.getFullYear(), m = fm.getMonth();
  const { mv, inn, out } = monthTotals(ym), st = S();
  const by = {}; mv.filter(x => x.type === 'gasto').forEach(x => { by[x.cat] = (by[x.cat] || 0) + x.amt; });
  const cats = [...new Set([...Object.keys(by), ...Object.keys(st.budget).filter(k => st.budget[k] > 0)])]
    .map(c => [c, by[c] || 0, +st.budget[c] || 0]).sort((a, b) => b[1] - a[1]);
  const mx = Math.max(1, ...cats.map(c => Math.max(c[1], c[2])));
  const fx = of('fixed').sort((a, b) => a.day - b.day);
  const goals = of('goal');
  const l = [...mv].sort((a, b) => a.date < b.date ? 1 : -1);
  return `${shead('finanzas', 'Finanzas', `<div class="mnav"><button class="ico" data-a="fprev" aria-label="Mes anterior">${I.prev}</button><span>${esc(fm.toLocaleDateString('es-AR', { month: 'long', year: 'numeric' }))}</span><button class="ico" data-a="fnext" aria-label="Mes siguiente">${I.next}</button></div>`)}
  <section class="card wine">
    <div class="figs"><div><span class="sub">Ingresos</span><b class="pos">${money(inn)}</b></div><div><span class="sub">Gastos</span><b class="neg">${money(out)}</b></div><div><span class="sub">Balance</span><b class="${inn - out < 0 ? 'neg' : 'pos'}">${money(inn - out)}</b></div></div>
    <form class="add" data-form="tx">
      <select id="x-kind" aria-label="Tipo">${opts([['gasto', 'Gasto'], ['ingreso', 'Ingreso']], 'gasto')}</select>
      <input type="number" id="x-amt" min="0" step="0.01" placeholder="Monto" aria-label="Monto" required>
      <select id="x-cat" aria-label="Categoría">${opts(CAT.gasto.map(c => [c, c]), 'Comida')}</select>
      <input type="text" id="x-text" placeholder="Detalle (opcional)" aria-label="Detalle">
      <input type="date" id="x-date" aria-label="Fecha" value="${today()}" required>
      <button class="btn">Agregar</button>
    </form>
  </section>
  <div class="cols">
  <section class="card blush"><div class="head"><h3>Gastos por categoría</h3></div>
    <div>${cats.length ? cats.map(([c, v, b]) => `<div class="cat"><span>${esc(c)}</span><div class="bar-t"><i style="width:${v / mx * 100}%;${b && v > b ? 'background:var(--neg)' : ''}"></i></div><span class="${b && v > b ? 'over' : ''}">${money(v)}${b ? ' / ' + money(b) : ''}</span></div>`).join('') : '<p class="empty">Sin gastos este mes.</p>'}</div>
    <details class="more"><summary>Presupuesto mensual por categoría</summary>
      <div style="display:grid;gap:6px">${CAT.gasto.map(c => `<label class="row"><span>${c}</span><input class="in" type="number" min="0" step="1000" data-a="budget" data-c="${c}" value="${st.budget[c] || ''}" placeholder="Sin límite" style="width:140px"></label>`).join('')}</div>
    </details>
  </section>
  <section class="card nude"><div class="head"><h3>Gastos fijos y suscripciones</h3></div>
    <form class="add" data-form="fixed">
      <input type="text" id="g-text" placeholder="Ej. alquiler, Netflix" aria-label="Gasto fijo" required>
      <input type="number" id="g-amt" min="0" step="0.01" placeholder="Monto" aria-label="Monto" required>
      <input type="number" id="g-day" min="1" max="31" placeholder="Día que vence" aria-label="Día de vencimiento" required style="width:140px">
      <button class="btn">Agregar</button>
    </form>
    <ul class="list">${fx.length ? fx.map(f => { const paid = (f.paid || []).includes(ym), due = fixedDue(f, y, m), d = daysTo(due);
      return `<li class="${paid ? 'done' : ''}" data-id="${esc(f.id)}"><button class="chk" data-a="paid" aria-label="Marcar pagado este mes">${I.check}</button>
      <div class="grow"><span class="t" data-f="text">${esc(f.text)}</span><span class="meta"><b>${money(f.amt)}</b><span class="${!paid && d < 0 ? 'late' : !paid && d <= 3 ? 'soon' : ''}">${paid ? 'pagado' : `vence ${fmtD(due)} · ${rel(d)}`}</span></span></div>${rowBtns()}</li>`; }).join('') : empty('Cargá lo que pagás todos los meses.')}</ul>
    <p class="note">Al marcarlo como pagado se suma solo a tus gastos del mes.</p>
  </section>
  </div>
  <div class="cols">
  <section class="card"><div class="head"><h3>Metas de ahorro</h3></div>
    <form class="add" data-form="goal">
      <input type="text" id="s-text" placeholder="Ej. viaje, notebook" aria-label="Meta" required>
      <input type="number" id="s-target" min="1" placeholder="Objetivo" aria-label="Objetivo" required>
      <select id="s-cur" aria-label="Moneda">${opts([['ARS', 'Pesos'], ['USD', 'Dólares']], 'ARS')}</select>
      <button class="btn">Agregar</button>
    </form>
    <ul class="list">${goals.length ? goals.map(g => { const p = Math.min(100, (g.saved || 0) / g.target * 100), f = n => g.cur === 'USD' ? 'US$ ' + Math.round(n).toLocaleString('es-AR') : money(n);
      return `<li data-id="${esc(g.id)}" style="flex-wrap:wrap"><div class="grow" style="flex-basis:100%"><div class="head"><span class="t" data-f="text">${esc(g.text)}</span><span class="sub"><b>${f(g.saved || 0)}</b> de ${f(g.target)} · ${Math.round(p)}%</span></div><div class="bar-t"><i style="width:${p}%"></i></div></div>
      <input class="in" type="number" step="0.01" placeholder="Sumar o restar" aria-label="Monto para ${esc(g.text)}" data-a="gamt" style="flex:1">
      <button class="ghost" data-a="gadd">Sumar</button>${rowBtns()}</li>`; }).join('') : empty('Poné una meta y andá sumando lo que ahorrás.')}</ul>
  </section>
  <section class="card"><div class="head"><h3>Movimientos</h3><span class="sub">${mv.length}</span></div>
    <ul class="list">${l.length ? l.map(x => `<li data-id="${esc(x.id)}"><div class="grow"><span class="t" data-f="text">${esc(x.text || x.cat)}</span><span class="meta"><span class="pill">${esc(x.cat)}</span><span>${fmtD(x.date)}</span></span></div>
      <b class="${x.type === 'ingreso' ? 'pos' : 'neg'}" style="white-space:nowrap">${x.type === 'ingreso' ? '+' : '−'}${money(x.amt)}</b>${rowBtns(false)}</li>`).join('') : empty('No hay movimientos este mes.')}</ul>
  </section>
  </div>`;
};

function streak(days) {
  const s = new Set(days || []); const d = new Date(); let n = 0;
  if (!s.has(ymd(d))) d.setDate(d.getDate() - 1);
  while (s.has(ymd(d))) { n++; d.setDate(d.getDate() - 1); }
  return n;
}
V.salud = () => {
  const hs = of('habit').sort((a, b) => a.created - b.created);
  const ds = [...Array(7)].map((_, i) => { const d = new Date(); d.setDate(d.getDate() - 6 + i); return d; }), wk = ds.map(ymd);
  const tot = hs.reduce((s, x) => s + (x.days || []).filter(d => wk.includes(d)).length, 0);
  const t = today(), log = dayLog(t);
  const ap = of('appt').filter(a => daysTo(a.date) >= -1).sort((a, b) => (a.date + (a.time || '')) < (b.date + (b.time || '')) ? -1 : 1);
  const meds = of('med').sort((a, b) => (a.time || '') < (b.time || '') ? -1 : 1);
  return `${shead('salud', 'Salud y hábitos')}
  <section class="card blush"><div class="head"><h3>Hábitos</h3><span class="sub">${hs.length ? `Esta semana: <b>${Math.round(tot / (hs.length * 7) * 100)}%</b>` : ''}</span></div>
    <form class="add" data-form="habit"><input type="text" id="h-text" placeholder="Nuevo hábito (ej. tomar 2 litros de agua)" aria-label="Nuevo hábito" required><button class="btn">Agregar</button></form>
    ${hs.length ? `<div class="week"><span></span>${ds.map((d, i) => `<span class="d ${i === 6 ? 'now' : ''}">${esc(d.toLocaleDateString('es-AR', { weekday: 'narrow' }))}<br>${d.getDate()}</span>`).join('')}<span class="streak">racha</span>
      ${hs.map(x => `<div class="hn" data-id="${esc(x.id)}"><span class="t" data-f="text">${esc(x.text)}</span><button class="ico" data-a="edit" aria-label="Editar">${I.edit}</button><button class="ico" data-a="del" aria-label="Borrar">${I.trash}</button></div>
        ${wk.map(d => `<button class="dot" data-h="${esc(x.id)}" data-d="${d}" aria-pressed="${(x.days || []).includes(d)}" aria-label="${esc(x.text)} el ${esc(fmtD(d))}"></button>`).join('')}
        <span class="streak"><b>${streak(x.days)}</b> d</span>`).join('')}</div>` : '<p class="empty">Sumá hábitos como dormir 8 horas, entrenar o leer, y marcalos cada día.</p>'}
  </section>
  <div class="cols">
  <section class="card nude"><div class="head"><h3>Registro de hoy</h3></div>
    <div class="row"><span>Agua</span><span class="chips"><button class="ghost" data-a="water" data-n="-1" aria-label="Un vaso menos">−</button><b>${log.water || 0} ${log.water === 1 ? 'vaso' : 'vasos'}</b><button class="ghost" data-a="water" data-n="1" aria-label="Un vaso más">+</button></span></div>
    <label class="row"><span>Horas de sueño</span><input class="in" type="number" min="0" max="24" step="0.5" data-a="sleep" value="${esc(log.sleep)}" style="width:100px"></label>
    <div class="row" style="flex-wrap:wrap"><span>Ánimo</span><span class="chips">${MOODS.map(x => `<button class="ghost" data-a="mood" data-v="${x}" aria-pressed="${log.mood === x}">${x}</button>`).join('')}</span></div>
  </section>
  <section class="card"><div class="head"><h3>Turnos y controles</h3></div>
    <form class="add" data-form="appt">
      <input type="text" id="a-text" placeholder="Turno (ej. dentista)" aria-label="Turno" required>
      <input type="date" id="a-date" aria-label="Fecha" required><input type="time" id="a-time" aria-label="Hora">
      <button class="btn">Agregar</button>
    </form>
    <ul class="list">${ap.length ? ap.map(a => { const d = daysTo(a.date); return `<li data-id="${esc(a.id)}"><div class="grow"><span class="t" data-f="text">${esc(a.text)}</span><span class="meta"><span class="${d <= 2 ? 'soon' : ''}">${fmtD(a.date)}${a.time ? ' · ' + esc(a.time) + ' h' : ''} · ${rel(d)}</span></span></div>${rowBtns()}</li>`; }).join('') : empty('Sin turnos próximos.')}</ul>
  </section>
  </div>
  <section class="card"><div class="head"><h3>Medicación y suplementos</h3><span class="note">Te aviso a la hora que pongas</span></div>
    <form class="add" data-form="med">
      <input type="text" id="d-text" placeholder="Ej. vitamina D" aria-label="Medicación" required>
      <input type="time" id="d-time" aria-label="Hora" required>
      <button class="btn">Agregar</button>
    </form>
    <ul class="list">${meds.length ? meds.map(x => { const tk = (x.days || []).includes(t); return `<li class="${tk ? 'done' : ''}" data-id="${esc(x.id)}"><button class="chk" data-a="medtake" aria-label="Tomada hoy">${I.check}</button><div class="grow"><span class="t" data-f="text">${esc(x.text)}</span><span class="meta">${esc(x.time)} h · ${tk ? 'tomada hoy' : 'pendiente hoy'}</span></div>${rowBtns()}</li>`; }).join('') : empty('Nada cargado.')}</ul>
  </section>`;
};

V.iglesia = () => {
  const ms = of('meet').sort((a, b) => ((+a.wd + 6) % 7) - ((+b.wd + 6) % 7) || ((a.time || '') < (b.time || '') ? -1 : 1));
  const ev = of('cevent').filter(e => daysTo(e.date) >= 0).sort((a, b) => a.date < b.date ? -1 : 1);
  const rd = of('reading').sort((a, b) => a.created - b.created), rdn = rd.filter(r => r.done).length;
  const pr = of('prayer').filter(p => prayFilter === 'all' || (prayFilter === 'open' ? !p.answered : p.answered)).sort((a, b) => b.created - a.created);
  const st = S();
  return `${shead('iglesia', 'Iglesia')}
  <section class="card wine"><div class="head"><h3>Versículo de la semana</h3></div>
    <textarea class="in" id="verse" rows="2" placeholder="Escribí el versículo que querés tener presente" aria-label="Versículo de la semana" style="width:100%;resize:vertical">${esc(st.verse)}</textarea>
  </section>
  <div class="cols">
  <section class="card blush"><div class="head"><h3>Reuniones de cada semana</h3></div>
    <form class="add" data-form="meet">
      <input type="text" id="r-text" placeholder="Ej. culto, célula, ensayo" aria-label="Reunión" required>
      <select id="r-wd" aria-label="Día">${wdOpts(0)}</select>
      <input type="time" id="r-time" aria-label="Hora">
      <input type="text" id="r-place" placeholder="Lugar (opcional)" aria-label="Lugar" style="flex:0 1 150px">
      <button class="btn">Agregar</button>
    </form>
    <ul class="list">${ms.length ? ms.map(c => `<li data-id="${esc(c.id)}"><div class="when"><b>${esc(WD[c.wd].slice(0, 3))}</b></div><div class="grow"><span class="t" data-f="text">${esc(c.text)}</span><span class="meta">${c.time ? `<span>${esc(c.time)} h</span>` : ''}${c.place ? `<span>${esc(c.place)}</span>` : ''}</span></div>${rowBtns()}</li>`).join('') : empty('Cargá tus reuniones y te aviso antes.')}</ul>
  </section>
  <section class="card nude"><div class="head"><h3>Eventos y servicio</h3></div>
    <form class="add" data-form="cevent">
      <select id="v-type" aria-label="Tipo">${opts(['Evento', 'Servicio', 'Retiro', 'Ensayo', 'Campamento'].map(x => [x, x]), 'Evento')}</select>
      <input type="text" id="v-text" placeholder="Qué es" aria-label="Qué es" required>
      <input type="date" id="v-date" aria-label="Fecha" required><input type="time" id="v-time" aria-label="Hora">
      <button class="btn">Agregar</button>
    </form>
    <ul class="list">${ev.length ? ev.map(e => { const d = daysTo(e.date); return `<li data-id="${esc(e.id)}"><div class="grow"><span class="t" data-f="text">${esc(e.text)}</span><span class="meta"><span class="pill">${esc(e.type)}</span><span class="${d <= 2 ? 'soon' : ''}">${fmtD(e.date)}${e.time ? ' · ' + esc(e.time) + ' h' : ''} · ${rel(d)}</span></span></div>${rowBtns()}</li>`; }).join('') : empty('Sin eventos próximos.')}</ul>
  </section>
  </div>
  <div class="cols">
  <section class="card"><div class="head"><h3>Plan de lectura</h3><span class="sub">${rd.length ? `<b>${rdn}</b> de <b>${rd.length}</b>` : ''}</span></div>
    ${rd.length ? `<div class="bar-t"><i style="width:${rdn / rd.length * 100}%"></i></div>` : ''}
    <form class="add" data-form="reading"><input type="text" id="l-text" placeholder="Ej. Juan 1-3 (o varios separados por coma)" aria-label="Lectura" required><button class="btn">Agregar</button></form>
    <ul class="list">${rd.length ? rd.map(r => `<li class="${r.done ? 'done' : ''}" data-id="${esc(r.id)}"><button class="chk" data-a="toggle" aria-label="Marcar leída">${I.check}</button><div class="grow"><span class="t" data-f="text">${esc(r.text)}</span></div>${rowBtns()}</li>`).join('') : empty('Armá tu plan: cargá los capítulos que querés leer.')}</ul>
  </section>
  <section class="card blush"><div class="head"><h3>Pedidos de oración</h3></div>
    <form class="add" data-form="prayer"><input type="text" id="o-text" placeholder="Por quién o por qué orar" aria-label="Pedido de oración" required><button class="btn">Agregar</button></form>
    <div class="chips">${[['open', 'Pendientes'], ['done', 'Respondidos'], ['all', 'Todos']].map(([k, n]) => `<button class="ghost" data-a="pf" data-f="${k}" aria-pressed="${prayFilter === k}">${n}</button>`).join('')}</div>
    <ul class="list">${pr.length ? pr.map(p => `<li class="${p.answered ? 'done' : ''}" data-id="${esc(p.id)}"><button class="chk" data-a="answered" aria-label="Marcar como respondido">${I.check}</button><div class="grow"><span class="t" data-f="text">${esc(p.text)}</span><span class="meta">${esc(fmtD(p.date))}${p.answered ? ' · respondido' : ''}</span></div>${rowBtns()}</li>`).join('') : empty('Nada por acá.')}</ul>
  </section>
  </div>`;
};

V.ajustes = () => {
  const st = S();
  const standalone = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  const can = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
  const perm = can ? Notification.permission : 'no';
  const isIOS = /iPhone|iPad|iPod/.test(navigator.userAgent);
  return `<div class="shead"><h2>Ajustes</h2></div>
  <section class="card blush"><div class="head"><h3>Notificaciones</h3><span class="sub">${perm === 'granted' ? '<b>Activadas en este celu</b>' : 'Desactivadas'}</span></div>
    ${!sb ? '<p class="note">La app está en modo prueba: para recibir avisos hay que conectarla a tu base de datos (ver la guía de instalación).</p>' : ''}
    ${isIOS && !standalone ? `<p>En iPhone los avisos solo funcionan con la app instalada:</p><ol class="steps"><li>Abrí esta página en <b>Safari</b>.</li><li>Tocá el botón <b>Compartir</b> (el cuadrado con la flecha).</li><li>Elegí <b>Agregar a pantalla de inicio</b>.</li><li>Abrí la app desde el ícono nuevo y volvé a esta pantalla.</li></ol>`
      : can ? `<button class="btn" data-a="push" ${sb ? '' : 'disabled'}>${perm === 'granted' ? 'Volver a conectar este celu' : 'Activar notificaciones'}</button>
        <button class="btn alt" data-a="ptest" ${perm === 'granted' ? '' : 'disabled'}>Probar un aviso</button>` : '<p class="note">Este navegador no permite notificaciones.</p>'}
    <p class="note" id="push-msg" role="status"></p>
    <div>${[['trabajo', 'Tareas que vencen'], ['facultad', 'Exámenes y entregas'], ['finanzas', 'Vencimientos de gastos fijos'], ['salud', 'Turnos y medicación'], ['iglesia', 'Reuniones y eventos de la iglesia'], ['habitos', 'Recordatorio de hábitos']].map(([k, n]) =>
      `<label class="row"><span>${n}</span><input type="checkbox" class="sw" data-a="nt" data-k="${k}" ${st.notif[k] ? 'checked' : ''}></label>`).join('')}
      <label class="row"><span>Hora del recordatorio de hábitos</span><input class="in" type="time" id="habit-hour" value="${esc(st.habitHour)}" style="width:120px"></label></div>
    <p class="note">Cuándo te aviso: tareas el día que vencen a las 9 y una hora antes si tienen hora; exámenes 3 días antes, el día anterior a las 20 y el mismo día a las 8; turnos y eventos el día anterior a las 20 y 2 horas antes; reuniones de la iglesia 1 hora antes; gastos fijos 2 días antes y el día del vencimiento; medicación a su hora.</p>
  </section>
  <section class="card"><div class="head"><h3>Cuenta</h3></div>
    <p class="sub">${sb ? `Entraste como <b>${esc(user?.email || '')}</b>` : 'Modo prueba: los datos quedan solo en este dispositivo.'}</p>
    <div class="chips"><button class="ghost" data-a="copy">Copiar mis datos</button>${sb ? '<button class="ghost" data-a="logout">Cerrar sesión</button>' : ''}</div>
  </section>`;
};

/* ---------- dibujo y navegación ---------- */
let view = 'inicio';
function route() {
  const h = location.hash.slice(1);
  view = V[h] ? h : 'inicio';
  render(); window.scrollTo(0, 0);
}
function render() {
  if ($('app').hidden) return;
  $('tabs').innerHTML = TABS.map(t => `<a href="#${t.id}" ${view === t.id ? 'aria-current="page"' : ''} style="${SECS.find(s => s.id === t.id) ? sc(t.id) : ''}">${SECS.find(s => s.id === t.id) ? '<i></i>' : ''}${t.name}</a>`).join('');
  // conservar lo que se está escribiendo en los formularios
  const keep = {}, act = document.activeElement?.id;
  $('view').querySelectorAll('form.add [id]').forEach(e => { keep[e.id] = e.value; });
  const editing = $('view').querySelector('input[data-f]');
  if (editing) return;
  $('view').innerHTML = `<div class="stack">${V[view]()}</div>`;
  Object.entries(keep).forEach(([id, v]) => { const e = $(id); if (e && v !== '') e.value = v; });
  if (act && $(act) && $('view').contains($(act))) $(act).focus();
  const xk = $('x-kind'); if (xk) fillCats();
  document.querySelector('.tabs [aria-current]')?.scrollIntoView({ block: 'nearest', inline: 'center' });
}
function fillCats() { const sel = $('x-cat'), cur = sel.value; sel.innerHTML = opts(CAT[$('x-kind').value].map(c => [c, c]), cur); }

/* ---------- formularios ---------- */
const val = id => ($(id)?.value || '').trim();
const FORMS = {
  task: () => ({ kind: 'task', text: val('t-text'), project: val('t-proj'), date: val('t-date'), time: val('t-time'), prio: val('t-prio'), done: false }),
  exam: () => ({ kind: 'exam', text: val('e-text'), type: val('e-type'), date: val('e-date'), time: val('e-time') }),
  class: () => ({ kind: 'class', text: val('c-text'), wd: +val('c-wd'), start: val('c-start'), end: val('c-end'), place: val('c-place') }),
  subject: () => ({ kind: 'subject', text: val('m-text'), state: val('m-state'), grade: +val('m-grade') || null }),
  tx: () => { const amt = +val('x-amt'); if (!(amt > 0)) return null; const d = val('x-date') || today(); fm = new Date(+d.slice(0, 4), +d.slice(5, 7) - 1, 1);
    return { kind: 'tx', type: val('x-kind'), amt, cat: val('x-cat'), text: val('x-text'), date: d }; },
  fixed: () => ({ kind: 'fixed', text: val('g-text'), amt: +val('g-amt') || 0, day: Math.min(31, Math.max(1, +val('g-day') || 1)), paid: [] }),
  goal: () => ({ kind: 'goal', text: val('s-text'), target: +val('s-target') || 1, cur: val('s-cur'), saved: 0 }),
  habit: () => ({ kind: 'habit', text: val('h-text'), days: [] }),
  appt: () => ({ kind: 'appt', text: val('a-text'), date: val('a-date'), time: val('a-time') }),
  med: () => ({ kind: 'med', text: val('d-text'), time: val('d-time'), days: [] }),
  meet: () => ({ kind: 'meet', text: val('r-text'), wd: +val('r-wd'), time: val('r-time'), place: val('r-place') }),
  cevent: () => ({ kind: 'cevent', type: val('v-type'), text: val('v-text'), date: val('v-date'), time: val('v-time') }),
  prayer: () => ({ kind: 'prayer', text: val('o-text'), date: today(), answered: false }),
  quick: () => { const k = val('q-type'), text = val('q-text'), time = val('q-time');
    return k === 'task' ? { kind: 'task', text, date: selDay, time, prio: 'media', done: false }
      : k === 'exam' ? { kind: 'exam', text, type: 'Parcial', date: selDay, time }
      : k === 'appt' ? { kind: 'appt', text, date: selDay, time }
      : { kind: 'cevent', type: 'Evento', text, date: selDay, time }; }
};
$('view').addEventListener('submit', e => {
  const f = e.target.closest('form[data-form]'); if (!f) return;
  e.preventDefault();
  const k = f.dataset.form;
  if (k === 'reading') { // varias lecturas separadas por coma
    val('l-text').split(',').map(s => s.trim()).filter(Boolean).forEach((t, i) => put({ id: uid(), kind: 'reading', text: t, done: false, created: Date.now() + i }, true));
  } else {
    const it = FORMS[k](); if (!it || !it.text && k !== 'tx') return;
    put({ id: uid(), created: Date.now(), ...it }, true);
  }
  f.querySelectorAll('input[type=text],input[type=number],input[type=time],textarea').forEach(i => { i.value = ''; });
  if (k !== 'tx') f.querySelectorAll('input[type=date]').forEach(i => { i.value = ''; });
  render();
  const first = $('view').querySelector(`form[data-form="${k}"] input[type=text]`); if (first && window.matchMedia('(hover:hover)').matches) first.focus();
});

/* ---------- toques en listas ---------- */
const NAMES = { task: 'Tarea', exam: 'Examen', class: 'Clase', subject: 'Materia', tx: 'Movimiento', fixed: 'Gasto fijo', goal: 'Meta', habit: 'Hábito', appt: 'Turno', med: 'Medicación', meet: 'Reunión', cevent: 'Evento', reading: 'Lectura', prayer: 'Pedido' };
function toggleDay(arr, d) { const s = new Set(arr || []); s.has(d) ? s.delete(d) : s.add(d); const keep = addDays(today(), -400); return [...s].filter(v => v >= keep).sort(); }
$('view').addEventListener('click', e => {
  const day = e.target.closest('[data-day]');
  if (day) { selDay = day.dataset.day; const d = parse(selDay); if (d.getMonth() !== cm.getMonth()) cm = new Date(d.getFullYear(), d.getMonth(), 1); render(); return; }
  const hb = e.target.closest('[data-h]');
  if (hb) { const x = items.get(hb.dataset.h); if (x) put({ ...x, days: toggleDay(x.days, hb.dataset.d) }); return; }
  const b = e.target.closest('[data-a]'); if (!b || b.tagName === 'INPUT') return;
  const a = b.dataset.a;
  const nav = { fprev: () => { fm = new Date(fm.getFullYear(), fm.getMonth() - 1, 1); }, fnext: () => { fm = new Date(fm.getFullYear(), fm.getMonth() + 1, 1); },
    cprev: () => { cm = new Date(cm.getFullYear(), cm.getMonth() - 1, 1); }, cnext: () => { cm = new Date(cm.getFullYear(), cm.getMonth() + 1, 1); },
    ctoday: () => { cm = new Date(); cm.setDate(1); selDay = today(); }, past: () => { showPast = !showPast; },
    tf: () => { tf = b.dataset.f; }, pf: () => { prayFilter = b.dataset.f; } };
  if (nav[a]) { nav[a](); render(); return; }
  if (a === 'water') { const l = dayLog(today()); put({ ...l, water: Math.max(0, (l.water || 0) + +b.dataset.n) }); return; }
  if (a === 'mood') { const l = dayLog(today()); put({ ...l, mood: l.mood === b.dataset.v ? '' : b.dataset.v }); return; }
  if (a === 'push') { enablePush(); return; }
  if (a === 'ptest') { testPush(); return; }
  if (a === 'logout') { sb.auth.signOut(); return; }
  if (a === 'copy') { navigator.clipboard?.writeText(JSON.stringify([...items.values()], null, 1)).then(() => toast('Datos copiados'), () => toast('No se pudo copiar')); return; }
  const row = b.closest('[data-id]'), it = row && items.get(row.dataset.id); if (!it) return;
  if (a === 'toggle') put({ ...it, done: !it.done });
  if (a === 'answered') put({ ...it, answered: !it.answered });
  if (a === 'medtake') put({ ...it, days: toggleDay(it.days, today()) });
  if (a === 'cycle') put({ ...it, state: ESTADOS[(ESTADOS.indexOf(it.state) + 1) % ESTADOS.length] });
  if (a === 'del') drop(it.id, NAMES[it.kind] || 'Elemento');
  if (a === 'paid') {
    const ym = ymd(fm).slice(0, 7), txId = `fx-${it.id}-${ym}`, paid = new Set(it.paid || []);
    if (paid.has(ym)) { paid.delete(ym); if (items.has(txId)) drop(txId, 'Movimiento', true); }
    else { paid.add(ym); put({ id: txId, kind: 'tx', type: 'gasto', amt: it.amt, cat: 'Fijos', text: it.text, date: fixedDue(it, fm.getFullYear(), fm.getMonth()), created: Date.now() }, true); }
    put({ ...it, paid: [...paid] });
  }
  if (a === 'gadd') { const inp = row.querySelector('[data-a=gamt]'), n = +inp.value; if (n) put({ ...it, saved: Math.max(0, (it.saved || 0) + n) }); }
  if (a === 'edit') {
    const sp = row.querySelector('[data-f=text]'); if (!sp || sp.tagName === 'INPUT') return;
    const inp = document.createElement('input'); inp.className = 'in'; inp.value = it.text || ''; inp.dataset.f = 'text'; inp.setAttribute('aria-label', 'Editar texto');
    sp.replaceWith(inp); inp.focus(); inp.select();
    let done = false; const fin = ok => { if (done) return; done = true; const v = inp.value.trim(); inp.remove(); if (ok && v && v !== it.text) put({ ...it, text: v }); else render(); };
    inp.addEventListener('keydown', k => { if (k.key === 'Enter') fin(true); if (k.key === 'Escape') fin(false); });
    inp.addEventListener('blur', () => fin(true));
  }
});
$('view').addEventListener('change', e => {
  const el = e.target, a = el.dataset.a;
  if (el.id === 'x-kind') { fillCats(); return; }
  if (el.id === 'f-total') { setS({ total: +el.value || 0 }); return; }
  if (el.id === 'habit-hour') { setS({ habitHour: el.value || '21:00' }); return; }
  if (el.id === 'verse') { setS({ verse: el.value.trim() }); return; }
  if (a === 'nt') { const st = S(); setS({ notif: { ...st.notif, [el.dataset.k]: el.checked } }); return; }
  if (a === 'budget') { const st = S(); setS({ budget: { ...st.budget, [el.dataset.c]: +el.value || 0 } }); return; }
  if (a === 'sleep') { const l = dayLog(today()); put({ ...l, sleep: el.value }); return; }
  if (a === 'grade') { const it = items.get(el.closest('[data-id]').dataset.id); if (it) put({ ...it, grade: +el.value || null }); }
});

/* ---------- notificaciones ---------- */
const pmsg = t => { const m = $('push-msg'); if (m) m.textContent = t; };
function b64u(s) { const p = '='.repeat((4 - s.length % 4) % 4), b = atob((s + p).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(b, c => c.charCodeAt(0)); }
async function enablePush() {
  try {
    pmsg('Pidiendo permiso…');
    const perm = await Notification.requestPermission();
    if (perm !== 'granted') { pmsg('No diste permiso. Podés activarlo desde Configuración del iPhone > Notificaciones > Mi panel.'); return; }
    const reg = await navigator.serviceWorker.ready;
    let sub = await reg.pushManager.getSubscription();
    if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64u(C.VAPID_PUBLIC_KEY) });
    const j = sub.toJSON();
    const { error } = await sb.from('push_subs').upsert({ endpoint: j.endpoint, sub: j });
    if (error) throw error;
    setS({});
    render(); pmsg('Listo: este celu va a recibir tus avisos.');
  } catch (err) { pmsg('No se pudo activar: ' + (err.message || err)); }
}
async function testPush() {
  try { const reg = await navigator.serviceWorker.ready; await reg.showNotification('Mi panel', { body: 'Así te van a llegar los avisos.', icon: 'icons/icon-192.png' }); pmsg('Te mandé un aviso de prueba.'); }
  catch (err) { pmsg('No se pudo mostrar: ' + (err.message || err)); }
}

/* ---------- arranque y entrada ---------- */
function showApp() { $('auth').hidden = true; $('app').hidden = false; loadCache(); route(); }
function showAuth() { $('app').hidden = true; $('auth').hidden = false; }
let signup = false;
$('auth-switch').onclick = () => { signup = !signup; $('auth-go').textContent = signup ? 'Crear cuenta' : 'Entrar'; $('auth-switch').textContent = signup ? 'Ya tengo cuenta: entrar' : 'No tengo cuenta: crear una'; $('auth-pass').autocomplete = signup ? 'new-password' : 'current-password'; };
$('auth-form').addEventListener('submit', async e => {
  e.preventDefault();
  const email = $('auth-email').value.trim(), password = $('auth-pass').value, msg = $('auth-msg');
  msg.textContent = 'Un segundo…';
  const r = signup ? await sb.auth.signUp({ email, password }) : await sb.auth.signInWithPassword({ email, password });
  if (r.error) { msg.textContent = r.error.message === 'Invalid login credentials' ? 'Email o contraseña incorrectos.' : r.error.message; return; }
  if (signup && !r.data.session) { msg.textContent = 'Te mandamos un mail para confirmar la cuenta. Confirmalo y después entrá acá.'; return; }
  msg.textContent = '';
});

async function boot() {
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => { });
  addEventListener('hashchange', route);
  if (!sb) { user = { id: 'local' }; showApp(); setSync('Modo prueba'); return; }
  sb.auth.onAuthStateChange((ev, session) => {
    if (session?.user) { const changed = user?.id !== session.user.id; user = session.user; if (changed || $('app').hidden) { showApp(); pull(); } }
    else { user = null; items = new Map(); pending = []; lsSet(CK, null); lsSet(PK, []); showAuth(); }
  });
  addEventListener('online', flush);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && user) { pull(); render(); } });
}
boot();
})();
