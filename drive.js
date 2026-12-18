/* Mi Comercio · inicio de sesión con Google + base de datos en Google Drive.
   Cada dueño guarda sus datos en SU Drive (archivo mi-comercio-datos.json).
   Cada cambio se guarda al instante (lee, fusiona y escribe) y se consulta cada 15 s. */
(function () {
'use strict';
const C = window.CONFIG || {};
const SCOPE = 'https://www.googleapis.com/auth/drive.file openid email profile';
const NAME = 'mi-comercio-datos.json';
const API = 'https://www.googleapis.com/drive/v3', UP = 'https://www.googleapis.com/upload/drive/v3';
const ls = {
  get: k => { try { return localStorage.getItem(k) } catch (e) { return null } },
  set: (k, v) => { try { localStorage.setItem(k, v) } catch (e) {} },
  del: k => { try { localStorage.removeItem(k) } catch (e) {} }
};
let tc, cb = { ok() {}, err() {} }, token = null, exp = 0, user = null, fid = null, D = {};
let dirty = false, busy = false, again = false, ver = null, ft = null, pt = null;
let onStatus = () => {}, onRevoked = () => {};
const subs = new Set();
const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const load = src => new Promise((ok, ko) => {
  const s = document.createElement('script'); s.src = src; s.async = true;
  s.onload = ok; s.onerror = () => ko(new Error('No se pudo cargar ' + src)); document.head.appendChild(s);
});

/* ---------- Google: sesión ---------- */
async function init() {
  if (tc) return;
  if (!(window.google && google.accounts && google.accounts.oauth2)) await load('https://accounts.google.com/gsi/client');
  tc = google.accounts.oauth2.initTokenClient({
    client_id: C.CLIENT_ID, scope: SCOPE,
    callback: r => cb.ok(r), error_callback: e => cb.err(e)
  });
}
function getToken(interactive) {
  if (token && Date.now() < exp - 60000) return Promise.resolve(token);
  return new Promise((ok, ko) => {
    cb.ok = r => {
      if (r.error) return ko(new Error(r.error));
      token = r.access_token; exp = Date.now() + (+r.expires_in || 3600) * 1000; ok(token);
    };
    cb.err = e => ko(new Error((e && e.type) || 'popup'));
    tc.requestAccessToken({ prompt: interactive ? 'select_account' : '', login_hint: ls.get('g_email') || undefined });
  });
}
async function userinfo() {
  const r = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', { headers: { Authorization: 'Bearer ' + token } });
  const u = await r.json();
  user = { id: u.sub, email: (u.email || '').toLowerCase(), name: u.name || u.email, given: u.given_name || u.name, pic: u.picture };
  ls.set('g_email', user.email);
  return user;
}
async function signIn() { await init(); await getToken(true); return userinfo(); }
async function resume() {
  try { if (!ls.get('g_email')) return null; await init(); await getToken(false); return await userinfo(); }
  catch (e) { return null; }
}
function reconnect() { return getToken(true); }
function signOut() {
  stop(); token = null; exp = 0; user = null;
  try { Object.keys(localStorage).filter(k => k.indexOf('mc_') === 0 || k === 'g_email').forEach(k => localStorage.removeItem(k)); } catch (e) {}
}

/* ---------- Google Drive ---------- */
async function api(url, o, retry = true) {
  o = o || {};
  const t = await getToken(false);
  const r = await fetch(url, { ...o, headers: { ...(o.headers || {}), Authorization: 'Bearer ' + t } });
  if (r.status === 401 && retry) { token = null; return api(url, o, false); }
  if (!r.ok) {
    const e = new Error('Drive ' + r.status); e.status = r.status;
    try { const j = await r.json(); e.reason = (j.error && ((j.error.errors && j.error.errors[0] && j.error.errors[0].reason) || j.error.status)) || ''; } catch (_) {}
    throw e;
  }
  return r;
}
const readFile = async () => { const r = await api(`${API}/files/${fid}?alt=media`); const t = await r.text(); return t ? JSON.parse(t) : {}; };
const metaVer = async () => (await (await api(`${API}/files/${fid}?fields=version`)).json()).version;
const writeFile = async d => (await (await api(`${UP}/files/${fid}?uploadType=media&fields=version`, {
  method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(d) })).json()).version;
async function findMine() {
  const q = encodeURIComponent(`name='${NAME}' and trashed=false and 'me' in owners`);
  const r = await (await api(`${API}/files?q=${q}&fields=files(id,name)&orderBy=createdTime`)).json();
  return r.files || [];
}
async function createFile(data) {
  const b = '----mc' + Date.now();
  const body = `--${b}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify({ name: NAME, mimeType: 'application/json' })}\r\n--${b}\r\nContent-Type: application/json\r\n\r\n${JSON.stringify(data)}\r\n--${b}--`;
  return (await api(`${UP}/files?uploadType=multipart&fields=id,version`, { method: 'POST', headers: { 'Content-Type': 'multipart/related; boundary=' + b }, body })).json();
}
async function share(email) {
  await api(`${API}/files/${fid}/permissions?sendNotificationEmail=true`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ role: 'writer', type: 'user', emailAddress: email }) });
}
async function revoke(email) {
  const r = await (await api(`${API}/files/${fid}/permissions?fields=permissions(id,emailAddress,role)`)).json();
  const p = (r.permissions || []).find(x => (x.emailAddress || '').toLowerCase() === email.toLowerCase() && x.role !== 'owner');
  if (p) await api(`${API}/files/${fid}/permissions/${p.id}`, { method: 'DELETE' });
}
async function pick() {
  if (!(window.google && google.picker)) {
    await load('https://apis.google.com/js/api.js');
    await new Promise(r => gapi.load('picker', r));
  }
  const t = await getToken(false);
  return new Promise(ok => {
    const v = new google.picker.DocsView(google.picker.ViewId.DOCS).setMimeTypes('application/json').setOwnedByMe(false).setIncludeFolders(false);
    new google.picker.PickerBuilder().addView(v).setOAuthToken(t).setDeveloperKey(C.API_KEY).setAppId(C.APP_ID)
      .setTitle('Elige el archivo mi-comercio-datos')
      .setCallback(d => { if (d.action === 'picked') ok(d.docs[0].id); else if (d.action === 'cancel') ok(null); })
      .build().setVisible(true);
  });
}

/* ---------- Fusión de cambios (varios dispositivos a la vez) ---------- */
function merge(a, b) {
  const o = {};
  for (const c of new Set([...Object.keys(a || {}), ...Object.keys(b || {})])) {
    o[c] = {};
    const x = (a && a[c]) || {}, y = (b && b[c]) || {};
    for (const id of new Set([...Object.keys(x), ...Object.keys(y)])) {
      const p = x[id], q = y[id];
      o[c][id] = !p ? q : !q ? p : (q._u > p._u ? q : p);
    }
  }
  return o;
}
function prune(d) {
  const lim = Date.now() - 30 * 864e5;
  for (const c in d) for (const id in d[c]) if (d[c][id]._d && d[c][id]._u < lim) delete d[c][id];
  return d;
}

/* ---------- Sincronización ---------- */
const ckey = () => 'mc_cache_' + fid;
const saveCache = () => ls.set(ckey(), JSON.stringify(D));
const notify = () => subs.forEach(f => { try { f(); } catch (e) { console.error(e); } });
function stop() { clearInterval(pt); clearTimeout(ft); fid = null; D = {}; dirty = false; ls.del('mc_file'); }
function fail(e) {
  const bad = e.status === 404 || (e.status === 403 && /forbidden|insufficient|notFound|appNotAuthorized/i.test(e.reason || ''));
  if (!bad) return false;
  stop(); onRevoked(); return true;
}
function changed() {
  dirty = true; ls.set('mc_dirty_' + fid, '1'); saveCache(); notify(); onStatus('Guardando…');
  clearTimeout(ft); ft = setTimeout(flush, 350);
}
async function flush() {
  if (!fid) return;
  if (busy) { again = true; return; }
  busy = true;
  try {
    D = prune(merge(D, await readFile()));
    ver = await writeFile(D); dirty = false; ls.del('mc_dirty_' + fid); saveCache(); notify(); onStatus('Sincronizado');
  } catch (e) {
    if (!fail(e)) {
      onStatus(/popup|interaction|access_denied/.test(e.message) ? 'Toca aquí para reconectar con Google' : 'Sin conexión · se reintentará');
      clearTimeout(ft); ft = setTimeout(flush, 15000);
    }
  } finally { busy = false; if (again) { again = false; flush(); } }
}
async function pull(force) {
  if (!fid || busy || (dirty && !force)) return;
  try {
    const v = await metaVer();
    if (v !== ver || force) { D = prune(merge(D, await readFile())); ver = v; saveCache(); notify(); }
    onStatus('Sincronizado');
  } catch (e) { if (!fail(e)) onStatus('Sin conexión'); }
}
async function open(id) {
  stop(); fid = id; ls.set('mc_file', id);
  try {
    try { D = JSON.parse(ls.get(ckey()) || '{}'); } catch (e) { D = {}; }
    const remote = await readFile();
    D = prune(merge(D, remote)); ver = await metaVer(); saveCache();
    dirty = ls.get('mc_dirty_' + fid) === '1';
    pt = setInterval(() => pull(), 15000);
    notify(); onStatus('Sincronizado');
    if (dirty) flush();
  } catch (e) { stop(); throw e; }
}
if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => { if (!document.hidden) pull(); });

/* ---------- Interfaz de base de datos (documentos y colecciones) ---------- */
const strip = r => { const x = { ...r }; delete x._u; delete x._d; return x; };
const docSnap = (id, r) => ({ id, exists: !!r && !r._d, data: () => (r && !r._d ? strip(r) : undefined) });
const snapOf = c => ({ docs: Object.entries(D[c] || {}).filter(e => !e[1]._d).map(e => docSnap(e[0], e[1])) });
function reg(f) { subs.add(f); f(); return () => subs.delete(f); }
function ref(c, id) {
  return {
    id, path: c + '/' + id,
    get: async () => docSnap(id, D[c] && D[c][id]),
    set: async d => { (D[c] = D[c] || {})[id] = { ...d, _u: Date.now() }; changed(); },
    update: async d => {
      const cur = D[c] && D[c][id];
      if (!cur || cur._d) throw new Error('El registro no existe');
      D[c][id] = { ...cur, ...d, _u: Date.now() }; changed();
    },
    delete: async () => { (D[c] = D[c] || {})[id] = { _d: true, _u: Date.now() }; changed(); },
    onSnapshot: next => reg(() => next(docSnap(id, D[c] && D[c][id])))
  };
}
const db = {
  doc: p => { const s = p.split('/'); return ref(s[0], s[1]); },
  collection: c => ({
    doc: id => ref(c, id || newId()),
    add: async d => { const r = ref(c, newId()); await r.set(d); return r; },
    onSnapshot: next => reg(() => next(snapOf(c)))
  })
};

window.Drive = {
  init, signIn, resume, reconnect, signOut, findMine, createFile, open, share, revoke, pick, pull, db,
  user: () => user, fileId: () => fid, flushNow: () => flush(), close: stop,
  setHandlers: (s, r) => { onStatus = s; onRevoked = r; },
  _merge: merge
};
})();
