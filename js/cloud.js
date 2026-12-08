'use strict';
/* =====================================================================
   NUVEM (Supabase): login, dados compartilhados em tempo real e fotos
   ===================================================================== */
const SB_URL = 'https://ttedjvihggxsqtcowljy.supabase.co';
const SB_KEY = 'sb_publishable_QjrFlyiFvu3nSw9OvKh16w_o99dDaSh'; // chave pública (o acesso é protegido por RLS)
const SB = window.supabase.createClient(SB_URL, SB_KEY, { auth: { persistSession: true, autoRefreshToken: true } });
const loginEmail = l => (l.includes('@') ? l : `${l}@usuarios.frotacheck.app`).toLowerCase();
const NO_SYNC = ['users'];
let SNAP = {}, ME = null, SYNC = { t: null, busy: false, fail: false, again: false };

/* ---------- usuários (tabela profiles) ---------- */
const profToUser = p => ({ ...(p.extra || {}), id: p.app_id, authId: p.id, login: p.login, nome: p.nome, role: p.role, ativo: p.ativo, trocarSenha: p.trocar_senha, senhaEm: p.senha_em, ultimoAcesso: p.ultimo_acesso });
async function loadUsers() {
  const { data, error } = await SB.from('profiles').select('*').order('nome');
  if (error) throw error;
  db.users = data.map(profToUser);
}
async function adminUsers(body) {
  const { data: { session } } = await SB.auth.getSession();
  const r = await fetch(`${SB_URL}/functions/v1/admin-users`, { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: SB_KEY, Authorization: `Bearer ${session.access_token}` }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({ error: 'Falha de comunicação' }));
  if (!r.ok || j.error) throw new Error(j.error || 'Erro ' + r.status);
  return j;
}

/* ---------- carregar todos os registros ---------- */
async function cloudLoad() {
  const rows = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await SB.from('records').select('collection,id,data').range(from, from + 999);
    if (error) throw error;
    rows.push(...data); if (data.length < 1000) break;
  }
  const D = { users: [], vehicles: [], checklists: [], os: [], plans: [], fuel: [], fin: [], financings: [], tasks: [], seq: 1000, version: 2 };
  SNAP = {};
  for (const r of rows) {
    if (r.collection === '_meta') { D[r.id] = r.data.v; (SNAP._meta ||= {})[r.id] = JSON.stringify(r.data.v); continue; }
    (D[r.collection] ||= []).push(r.data); (SNAP[r.collection] ||= {})[r.id] = JSON.stringify(r.data);
  }
  return { D, empty: !rows.length };
}
function initCloudData() {
  // sistema online começa limpo (sem dados de demonstração), só com o catálogo de equipamentos de exemplo
  const def = { vehicles: [], checklists: [], os: [], plans: [], fuel: [], fin: [], financings: [], tasks: [], servicos: [], vistorias: [], seq: 1000, svSeq: 600, vsSeq: 1000 };
  let ch = false;
  for (const [k, v] of Object.entries(def)) if (db[k] === undefined) { db[k] = v; ch = true; }
  if (!db.itens) { db.itens = seedItens(); ch = true; }
  if (ch) save();
}

/* ---------- salvar: grava local e envia as diferenças para a nuvem ---------- */
function save() {
  _cache = null;
  try { localStorage.setItem(STORE + '_' + (ME ? ME.id : 'x'), JSON.stringify({ ...db, users: [] })); } catch (e) { }
  clearTimeout(SYNC.t); SYNC.t = setTimeout(cloudSync, 350);
}
async function cloudSync() {
  if (!ME || !db) return;
  if (SYNC.busy) { SYNC.again = true; return; }
  SYNC.busy = true;
  const up = [], del = [], next = {};
  for (const [col, val] of Object.entries(db)) {
    if (NO_SYNC.includes(col)) continue;
    if (Array.isArray(val)) {
      const prev = SNAP[col] || {}, now = next[col] = {};
      for (const o of val) { if (!o || !o.id) continue; const s = JSON.stringify(o); now[o.id] = s; if (prev[o.id] !== s) up.push({ collection: col, id: String(o.id), data: o }); }
      for (const id of Object.keys(prev)) if (!(id in now)) del.push([col, id]);
    } else if (val !== undefined && typeof val !== 'function') {
      const s = JSON.stringify(val); (next._meta ||= {})[col] = s;
      if ((SNAP._meta || {})[col] !== s) up.push({ collection: '_meta', id: col, data: { v: val } });
    }
  }
  let ok = true;
  try {
    for (let i = 0; i < up.length; i += 300) { const { error } = await SB.from('records').upsert(up.slice(i, i + 300)); if (error) throw error; }
    for (const [col, id] of del) { const { error } = await SB.from('records').delete().eq('collection', col).eq('id', id); if (error) throw error; }
    for (const c of Object.keys(next)) SNAP[c] = next[c];
    for (const c of Object.keys(SNAP)) if (!(c in next)) delete SNAP[c];
  } catch (e) { ok = false; console.warn('sync', e); }
  SYNC.busy = false; setSyncState(!ok);
  if (!ok) { clearTimeout(SYNC.t); SYNC.t = setTimeout(cloudSync, 8000); }
  else if (SYNC.again) { SYNC.again = false; cloudSync(); }
  media.flush();
}
function setSyncState(fail) {
  if (SYNC.fail === fail) return; SYNC.fail = fail;
  document.body.classList.toggle('offline', fail);
  if (fail) toast('Sem conexão: os dados ficam guardados no aparelho e serão enviados quando a internet voltar', 'bad');
  else toast('Dados sincronizados ✔', 'ok');
}
window.addEventListener('online', () => cloudSync());
window.addEventListener('beforeunload', e => { if (SYNC.busy || SYNC.fail || SYNC.t && ME && pendingChanges()) { e.preventDefault(); e.returnValue = ''; } });
function pendingChanges() {
  for (const [col, val] of Object.entries(db || {})) if (Array.isArray(val) && !NO_SYNC.includes(col)) for (const o of val) if (o && o.id && (SNAP[col] || {})[o.id] !== JSON.stringify(o)) return true;
  return false;
}

/* ---------- tempo real: mudanças feitas por outras pessoas ---------- */
let RT = null, RT_T = null;
function startRealtime() {
  if (RT) SB.removeChannel(RT);
  RT = SB.channel('frotacheck')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'records' }, p => {
      const r = p.new && p.new.collection ? p.new : p.old; if (!r || !r.collection) return;
      if (r.collection === '_meta') { if (p.new && p.new.data) { db[r.id] = Math.max(+db[r.id] || 0, +p.new.data.v || 0); (SNAP._meta ||= {})[r.id] = JSON.stringify(db[r.id]); } return; }
      const arr = db[r.collection] || (db[r.collection] = []), i = arr.findIndex(x => x.id === r.id);
      if (p.eventType === 'DELETE') { if (i >= 0) arr.splice(i, 1); if (SNAP[r.collection]) delete SNAP[r.collection][r.id]; }
      else { const s = JSON.stringify(p.new.data); if ((SNAP[r.collection] || {})[r.id] === s) return; if (i >= 0) arr[i] = p.new.data; else arr.push(p.new.data); (SNAP[r.collection] ||= {})[r.id] = s; }
      softRender();
    })
    .on('postgres_changes', { event: '*', schema: 'public', table: 'profiles' }, () => loadUsers().then(softRender).catch(() => { }))
    .subscribe();
}
function softRender() {
  _cache = null; clearTimeout(RT_T);
  RT_T = setTimeout(() => {
    const a = document.activeElement, typing = a && ['INPUT', 'TEXTAREA', 'SELECT'].includes(a.tagName);
    if (!state.user || document.querySelector('.modal-bg') || typing || ['wizard', 'vistoria', 'vsform', 'servico', 'manut', 'abastecer'].includes(state.view)) return;
    const y = window.scrollY; render(); window.scrollTo(0, y);
  }, 600);
}

/* ---------- fotos e vídeos: cópia local + Supabase Storage ---------- */
const UPQ = 'fc_upload_queue';
const upq = () => { try { return JSON.parse(localStorage.getItem(UPQ) || '[]'); } catch (e) { return []; } };
const setUpq = q => localStorage.setItem(UPQ, JSON.stringify(q));
const _localPut = media.put.bind(media);
media.put = async function (blob) {
  const id = await _localPut(blob);
  setUpq([...upq(), id]); this.flush();
  return id;
};
media.flush = async function () {
  if (this._fl) return; this._fl = true;
  try {
    for (const id of upq()) {
      const b = await this.get(id); if (!b) { setUpq(upq().filter(x => x !== id)); continue; }
      const { error } = await SB.storage.from('media').upload(id, b, { contentType: b.type || 'application/octet-stream', upsert: false });
      if (error && !/exist|duplicate/i.test(error.message)) break;
      setUpq(upq().filter(x => x !== id));
    }
  } catch (e) { }
  this._fl = false;
};
media.url = async function (id) {
  if (this.urls[id]) return this.urls[id];
  let b = await this.get(id);
  if (!b) {
    const { data } = await SB.storage.from('media').download(id);
    if (!data) return null;
    b = data;
    try { const d = await this.db(); const t = d.transaction('m', 'readwrite'); t.objectStore('m').put(b, id); } catch (e) { }
  }
  return (this.urls[id] = URL.createObjectURL(b));
};

/* ---------- sem senhas locais: tudo pelo Supabase Auth ---------- */
function migrateUsers() { }
function ensureMaster() { }
