// Robot de avisos: corre cada 15 minutos (GitHub Actions), revisa lo que cargaste
// y manda a tu celu los avisos que tocan. No guarda nada fuera de tu base de datos.
import webpush from 'web-push';

const { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY } = process.env;
const VAPID_SUBJECT = process.env.VAPID_SUBJECT || 'mailto:avisos@example.com';
const DRY = process.argv.includes('--dry');
const WINDOW_MIN = 180; // si el robot se atrasa, igual manda avisos de hasta 3 horas antes

const pad = n => String(n).padStart(2, '0');
const WD = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const money = n => new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS', maximumFractionDigits: 0 }).format(n || 0);

// Fechas "de reloj" (sin zona) como minutos, para comparar fácil.
const toMin = (date, time = '00:00') => { const [y, m, d] = date.split('-').map(Number); const [h, mi] = time.split(':').map(Number); return Date.UTC(y, m - 1, d, h || 0, mi || 0) / 60000; };
const addDays = (date, n) => { const [y, m, d] = date.split('-').map(Number); const t = new Date(Date.UTC(y, m - 1, d + n)); return `${t.getUTCFullYear()}-${pad(t.getUTCMonth() + 1)}-${pad(t.getUTCDate())}`; };
const shift = (date, time, minutes) => { const t = new Date((toMin(date, time) + minutes) * 60000); return [`${t.getUTCFullYear()}-${pad(t.getUTCMonth() + 1)}-${pad(t.getUTCDate())}`, `${pad(t.getUTCHours())}:${pad(t.getUTCMinutes())}`]; };
const dow = date => new Date(toMin(date) * 60000).getUTCDay();
const dim = (y, m) => new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
function localNow(tz, now = new Date()) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(now).map(x => [x.type, x.value]));
  return { date: `${p.year}-${p.month}-${p.day}`, time: `${p.hour}:${p.minute}` };
}

// Todos los avisos posibles alrededor de "hoy" para una persona.
export function reminders(items, now) {
  const st = items.find(x => x.kind === 'settings') || {};
  const on = k => (st.notif || {})[k] !== false;
  const out = [];
  const add = (cat, key, date, time, title, body, url) => { if (on(cat)) out.push({ key, at: toMin(date, time), title, body, url }); };
  const T = now.date, days = [-1, 0, 1, 2, 3, 4].map(n => addDays(T, n));
  const when = (date, time) => (date === T ? 'hoy' : date === addDays(T, 1) ? 'mañana' : WD[dow(date)]) + (time ? ` a las ${time}` : '');
  for (const x of items) {
    if (x.kind === 'task' && !x.done && x.date) {
      add('trabajo', `task-${x.id}-${x.date}-d`, x.date, '09:00', 'Hoy vence', x.text, '#trabajo');
      if (x.time) add('trabajo', `task-${x.id}-${x.date}-h`, ...shift(x.date, x.time, -60), 'En 1 hora', x.text, '#trabajo');
    }
    if (x.kind === 'exam' && x.date) {
      const name = `${x.type} de ${x.text}`;
      add('facultad', `exam-${x.id}-${x.date}-3`, addDays(x.date, -3), '10:00', 'Faltan 3 días', name, '#facultad');
      add('facultad', `exam-${x.id}-${x.date}-1`, addDays(x.date, -1), '20:00', 'Mañana tenés ' + x.type.toLowerCase(), name + (x.time ? ` a las ${x.time}` : ''), '#facultad');
      add('facultad', `exam-${x.id}-${x.date}-0`, x.date, '08:00', 'Hoy: ' + name, '¡Éxitos!', '#facultad');
    }
    if ((x.kind === 'appt' || x.kind === 'cevent') && x.date) {
      const cat = x.kind === 'appt' ? 'salud' : 'iglesia', url = '#' + cat;
      const name = x.kind === 'cevent' && x.type && x.type !== 'Evento' ? `${x.type}: ${x.text}` : x.text;
      add(cat, `${x.kind}-${x.id}-${x.date}-1`, addDays(x.date, -1), '20:00', 'Mañana', name + (x.time ? ` a las ${x.time}` : ''), url);
      if (x.time) add(cat, `${x.kind}-${x.id}-${x.date}-h`, ...shift(x.date, x.time, -120), 'En 2 horas', `${name} a las ${x.time}`, url);
    }
    if (x.kind === 'meet') {
      for (const d of days) if (dow(d) === +x.wd) {
        if (x.time) add('iglesia', `meet-${x.id}-${d}`, ...shift(d, x.time, -60), x.text + ' en 1 hora', `Hoy a las ${x.time}${x.place ? ' · ' + x.place : ''}`, '#iglesia');
        else add('iglesia', `meet-${x.id}-${d}`, d, '09:00', 'Hoy: ' + x.text, x.place || '', '#iglesia');
      }
    }
    if (x.kind === 'fixed') {
      const [y, m] = T.split('-').map(Number);
      for (const [yy, mm] of [[y, m - 1], [m === 12 ? y + 1 : y, m % 12]]) {
        const ym = `${yy}-${pad(mm + 1)}`; if ((x.paid || []).includes(ym)) continue;
        const due = `${ym}-${pad(Math.min(+x.day || 1, dim(yy, mm)))}`;
        add('finanzas', `fixed-${x.id}-${ym}-2`, addDays(due, -2), '09:00', 'Vence en 2 días', `${x.text} · ${money(x.amt)}`, '#finanzas');
        add('finanzas', `fixed-${x.id}-${ym}-0`, due, '09:00', 'Hoy vence ' + x.text, money(x.amt), '#finanzas');
      }
    }
    if (x.kind === 'med' && x.time && !(x.days || []).includes(T)) add('salud', `med-${x.id}-${T}`, T, x.time, 'Hora de tu ' + x.text, 'Marcala como tomada en la app', '#salud');
  }
  const hs = items.filter(x => x.kind === 'habit'), left = hs.filter(h => !(h.days || []).includes(T));
  if (hs.length && left.length) add('habitos', `habits-${T}`, T, st.habitHour || '21:00', left.length === 1 ? 'Te falta 1 hábito hoy' : `Te faltan ${left.length} hábitos hoy`, left.map(h => h.text).join(', '), '#salud');
  return out;
}
export function due(list, now, sent) {
  const n = toMin(now.date, now.time);
  return list.filter(r => r.at <= n && r.at > n - WINDOW_MIN && !sent.has(r.key));
}

async function rest(path, init = {}) {
  const r = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, { ...init, headers: { apikey: SUPABASE_SERVICE_ROLE_KEY, Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`, 'Content-Type': 'application/json', ...(init.headers || {}) } });
  if (!r.ok) throw new Error(`${path}: ${r.status} ${await r.text()}`);
  return r.status === 204 || init.method === 'DELETE' ? null : r.json();
}
async function all(path) {
  const out = [];
  for (let from = 0; ; from += 1000) {
    const page = await rest(path, { headers: { Range: `${from}-${from + 999}` } });
    out.push(...page); if (page.length < 1000) return out;
  }
}

async function main() {
  if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY || !VAPID_PUBLIC_KEY || !VAPID_PRIVATE_KEY) { console.log('Faltan claves: revisá los secrets del repositorio.'); process.exit(1); }
  webpush.setVapidDetails(VAPID_SUBJECT, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY);
  const subs = await all('push_subs?select=endpoint,user_id,sub');
  if (!subs.length) { console.log('Nadie activó notificaciones todavía.'); return; }
  const users = [...new Set(subs.map(s => s.user_id))];
  const since = new Date(Date.now() - 3 * 864e5).toISOString();
  let total = 0;
  for (const uid of users) {
    const items = (await all(`items?select=data&user_id=eq.${uid}`)).map(r => r.data);
    const st = items.find(x => x.kind === 'settings') || {};
    const now = localNow(st.tz || 'America/Argentina/Buenos_Aires');
    const sent = new Set((await all(`sent?select=key&user_id=eq.${uid}&sent_at=gte.${since}`)).map(r => r.key));
    const list = due(reminders(items, now), now, sent);
    for (const r of list) {
      if (!DRY) {
        // Primero se anota, así nunca llega dos veces el mismo aviso.
        await rest('sent', { method: 'POST', headers: { Prefer: 'resolution=ignore-duplicates,return=minimal' }, body: JSON.stringify({ user_id: uid, key: r.key }) });
        for (const s of subs.filter(s => s.user_id === uid)) {
          try { await webpush.sendNotification(s.sub, JSON.stringify({ title: r.title, body: r.body, tag: r.key, url: './' + (r.url || '') }), { TTL: 3600 }); }
          catch (e) {
            if (e.statusCode === 404 || e.statusCode === 410) await rest(`push_subs?endpoint=eq.${encodeURIComponent(s.endpoint)}`, { method: 'DELETE' });
            else console.log('Error al enviar:', e.statusCode || e.message);
          }
        }
      }
      total++;
    }
  }
  // Limpieza: borra el registro de avisos de hace más de 30 días.
  if (!DRY) await rest(`sent?sent_at=lt.${new Date(Date.now() - 30 * 864e5).toISOString()}`, { method: 'DELETE' });
  console.log(`Avisos enviados: ${total}`);
}

if (import.meta.url === `file://${process.argv[1]}`) main().catch(e => { console.error(e.message); process.exit(1); });
