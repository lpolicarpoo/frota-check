'use strict';
/* =====================================================================
   FrotaCheck — núcleo: utilidades, constantes, armazenamento, cálculos
   ===================================================================== */

/* ---------- utilidades ---------- */
const pad = n => String(n).padStart(2, '0');
const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const TODAY = ymd(new Date());
const addDays = (s, n) => { const d = new Date(s.slice(0, 10) + 'T12:00:00'); d.setDate(d.getDate() + n); return ymd(d); };
const diffDays = (a, b) => Math.round((new Date(b.slice(0, 10) + 'T12:00:00') - new Date(a.slice(0, 10) + 'T12:00:00')) / 864e5);
const nowISO = () => { const d = new Date(); return ymd(d) + 'T' + pad(d.getHours()) + ':' + pad(d.getMinutes()); };
const weekday = s => new Date(s.slice(0, 10) + 'T12:00:00').getDay();
const WD = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
const MES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const uid = () => Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-3);
const sum = (a, f = x => x) => a.reduce((s, x) => s + (+f(x) || 0), 0);
const money = v => (+v || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const money0 = v => (+v || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0, minimumFractionDigits: 0 });
const num = (v, d = 0) => (+v || 0).toLocaleString('pt-BR', { maximumFractionDigits: d, minimumFractionDigits: d });
const pct = v => num((v || 0) * 100, 1) + '%';
const fdate = s => s ? `${s.slice(8, 10)}/${s.slice(5, 7)}/${s.slice(0, 4)}` : '—';
const fdt = s => s ? fdate(s) + (s.length > 10 ? ' ' + s.slice(11, 16) : '') : '—';
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const inR = (s, from, to) => !!s && s.slice(0, 10) >= from && s.slice(0, 10) <= to;
const badge = (t, c = '') => `<span class="badge ${c}">${esc(t)}</span>`;
/* ---------- números com separador de milhar automático (117213 → 117.213) ---------- */
const onlyDigits = s => String(s ?? '').replace(/\D/g, '');
const fmtThousands = s => onlyDigits(s).replace(/^0+(?=\d)/, '').replace(/\B(?=(\d{3})+(?!\d))/g, '.');
/* formata enquanto digita, mantendo o cursor no lugar; devolve só os dígitos */
function kmInput(el) {
  const fromEnd = el.value.length - (el.selectionEnd ?? el.value.length);
  el.value = fmtThousands(el.value);
  const p = Math.max(0, el.value.length - fromEnd);
  try { el.setSelectionRange(p, p); } catch (e) { }
  return onlyDigits(el.value);
}
/* "117 mil e 213 km" — ajuda a não confundir dezenas com centenas de milhares */
function kmWords(n) {
  n = +onlyDigits(n); if (!n) return '';
  const mil = Math.floor(n / 1000), r = n % 1000;
  if (!mil) return `${r} km`;
  return `${num(mil)} mil${r ? ' e ' + r : ''} km`;
}
const kmAttrs = (oninput = '') => `type="text" inputmode="numeric" autocomplete="off" data-km oninput="${oninput}"`;

function rng(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

/* ---------- senhas (SHA-256 com sal, funciona também em http na rede local) ---------- */
function sha256(str) {
  const ror = (x, n) => (x >>> n) | (x << (32 - n));
  const K = [], H = []; let n = 2, c = 0;
  const isP = n => { for (let i = 2; i * i <= n; i++) if (n % i === 0) return false; return true; };
  while (c < 64) { if (isP(n)) { if (c < 8) H[c] = (Math.pow(n, 1 / 2) * 4294967296) | 0; K[c] = (Math.pow(n, 1 / 3) * 4294967296) | 0; c++; } n++; }
  const b = new TextEncoder().encode(str), l = b.length, len = ((l + 9 + 63) >> 6) << 6;
  const m = new Uint8Array(len); m.set(b); m[l] = 0x80;
  const dv = new DataView(m.buffer); dv.setUint32(len - 4, (l * 8) >>> 0); dv.setUint32(len - 8, Math.floor(l * 8 / 4294967296));
  const h = H.slice(), w = new Int32Array(64);
  for (let i = 0; i < len; i += 64) {
    for (let t = 0; t < 16; t++) w[t] = dv.getInt32(i + t * 4);
    for (let t = 16; t < 64; t++) {
      const s0 = ror(w[t - 15], 7) ^ ror(w[t - 15], 18) ^ (w[t - 15] >>> 3), s1 = ror(w[t - 2], 17) ^ ror(w[t - 2], 19) ^ (w[t - 2] >>> 10);
      w[t] = (w[t - 16] + s0 + w[t - 7] + s1) | 0;
    }
    let [a, bb, cc, d, e, f, g, hh] = h;
    for (let t = 0; t < 64; t++) {
      const t1 = (hh + (ror(e, 6) ^ ror(e, 11) ^ ror(e, 25)) + ((e & f) ^ (~e & g)) + K[t] + w[t]) | 0;
      const t2 = ((ror(a, 2) ^ ror(a, 13) ^ ror(a, 22)) + ((a & bb) ^ (a & cc) ^ (bb & cc))) | 0;
      hh = g; g = f; f = e; e = (d + t1) | 0; d = cc; cc = bb; bb = a; a = (t1 + t2) | 0;
    }
    [a, bb, cc, d, e, f, g, hh].forEach((x, k) => h[k] = (h[k] + x) | 0);
  }
  return h.map(x => (x >>> 0).toString(16).padStart(8, '0')).join('');
}
function hashPw(senha, salt) { let x = salt + ':' + senha; for (let i = 0; i < 300; i++) x = sha256(salt + x); return x; }
function setPassword(u, senha, provisoria) { u.salt = uid() + uid(); u.senhaHash = hashPw(senha, u.salt); u.trocarSenha = !!provisoria; u.senhaEm = nowISO(); }
const checkPw = (u, senha) => !!u.senhaHash && hashPw(senha, u.salt) === u.senhaHash;
const normLogin = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').trim().toLowerCase().replace(/[^a-z0-9._@-]/g, '');
/* usuário master (administrador do sistema). Só o hash da senha fica no código. */
const MASTER = { id: 'm1', nome: 'Lucas', login: 'lucas@novarental.net.br', role: 'master', salt: 'd6443ee7b0646c67c44ee9db2602eee9', senhaHash: 'a40a4fbafff8e936550b4c5f9e21f9949c1e812e7e7a76efa497ab28eaa8f360' };
function ensureMaster() {
  if (db.users.some(u => u.login === MASTER.login)) return;
  db.users.unshift({ ...MASTER, ativo: true, trocarSenha: false, senhaEm: nowISO() }); save();
}
function randomPin() { const a = new Uint32Array(1); crypto.getRandomValues(a); return String(100000 + a[0] % 900000); }
/* acessos de demonstração (motoristas trocam a senha no 1º acesso) */
const DEMO_CRED = { u1: ['joao', '1234'], u2: ['carlos', '1234'], u3: ['marcos', '1234'], u4: ['antonio', '1234'], g1: ['fernanda', 'gestor123'], f1: ['ricardo', 'fin123'], d1: ['patricia', 'admin123'] };
function migrateUsers() {
  let ch = false;
  db.users.forEach(u => {
    if (u.login) return;
    const d = DEMO_CRED[u.id], base = d ? d[0] : normLogin(u.nome.split(' ')[0]) || 'usuario';
    let l = base, i = 2; while (db.users.some(x => x !== u && x.login === l)) l = base + i++;
    u.login = l; u.ativo = true; setPassword(u, d ? d[1] : '1234', u.role === 'motorista' || !d); ch = true;
  });
  if (ch) save();
}

/* ---------- constantes de negócio ---------- */
const ROLES = {
  motorista: { nome: 'Motorista', icon: '🚚' },
  gestor: { nome: 'Gestor de Frota', icon: '🛠️' },
  financeiro: { nome: 'Financeiro', icon: '💰' },
  gerencial: { nome: 'Gerencial', icon: '📊' },
  master: { nome: 'Master (administrador)', icon: '👑' },
};
const VSTATUS = {
  disponivel: { t: 'Disponível', c: 'ok' }, em_uso: { t: 'Em uso', c: 'info' },
  manutencao: { t: 'Em manutenção', c: 'warn' }, parado: { t: 'Parado', c: 'bad' },
};
const OSSTATUS = {
  aberta: { t: 'Aberta', c: 'bad' }, agendada: { t: 'Agendada', c: 'info' },
  em_execucao: { t: 'Em execução', c: 'warn' }, concluida: { t: 'Concluída', c: 'ok' }, cancelada: { t: 'Cancelada', c: 'mut' },
};
const PRIOR = { baixa: { t: 'Pode rodar', c: 'ok' }, media: { t: 'Média', c: 'info' }, alta: { t: 'Alta', c: 'warn' }, parado: { t: 'Veículo parado', c: 'bad' } };
const ORIGEM = { motorista: 'Pedido do motorista', checklist: 'Checklist', gestor: 'Gestor', plano: 'Plano preventivo' };
const FUEL_LEVELS = [{ v: 0, t: 'Vazio' }, { v: 25, t: '1/4' }, { v: 50, t: '1/2' }, { v: 75, t: '3/4' }, { v: 100, t: 'Cheio' }];
const fuelTxt = v => (FUEL_LEVELS.find(f => f.v === v) || { t: '—' }).t;
const TIPOS_VEIC = { pesado: 'Pesado (cavalo / truck)', medio: 'Médio (3/4, toco)', leve: 'Leve (utilitário / furgão)' };
const vehIcon = v => `<span class="vico">${v.tipo === 'leve' ? '🚐' : v.tipo === 'medio' ? '🚚' : '🚛'}</span>`;

const CK_GROUPS = [
  { g: 'Vazamentos e óleo', icon: '🛢️', itens: [
    { k: 'vaz_motor', t: 'Vazamento de óleo no motor', h: 'Olhe embaixo do motor. Pingando = Problema', icon: '💧' },
    { k: 'mel_motor', t: 'Motor melado de óleo', h: 'Motor todo sujo / melado de óleo = Problema', icon: '🫗' },
    { k: 'vaz_cambio', t: 'Vazamento no câmbio', h: 'Olhe embaixo, no meio do veículo', icon: '⚙️' },
    { k: 'vaz_dif', t: 'Vazamento no diferencial', h: 'Eixo de trás, perto das rodas', icon: '🔩' },
    { k: 'vaz_hid', t: 'Vazamento de óleo da direção / hidráulico', h: 'Perto da roda da frente e da bomba', icon: '🛞' },
    { k: 'vaz_agua', t: 'Vazamento de água do radiador', h: 'Água verde / rosa no chão = Problema', icon: '🌡️' },
    { k: 'vaz_comb', t: 'Vazamento de combustível', h: 'Cheiro forte de diesel ou pingando no tanque', icon: '⛽' },
  ] },
  { g: 'Níveis', icon: '📏', itens: [
    { k: 'nivel_oleo', t: 'Nível do óleo do motor', h: 'Puxe a vareta. Tem que estar entre MIN e MAX', icon: '🛢️' },
    { k: 'nivel_agua', t: 'Nível da água do radiador', h: 'Olhe o reservatório (motor frio)', icon: '💦' },
    { k: 'nivel_freio', t: 'Fluido / ar do freio', h: 'Reservatório ou manômetro de ar no painel', icon: '🛑' },
    { k: 'arla', t: 'Arla 32', h: 'Luz do Arla apagada no painel', icon: '🧪' },
  ] },
  { g: 'Luzes', icon: '💡', itens: [
    { k: 'farol', t: 'Faróis (baixo e alto)', h: 'Acenda e olhe na frente', icon: '🔦' },
    { k: 'seta', t: 'Setas e pisca-alerta', h: 'Esquerda, direita e alerta', icon: '↔️' },
    { k: 'luz_freio', t: 'Luz de freio', h: 'Peça ajuda ou veja o reflexo', icon: '🔴' },
    { k: 'luz_re', t: 'Luz e alarme de ré', h: 'Engate a ré e confira', icon: '⏪' },
  ] },
  { g: 'Segurança', icon: '🛡️', itens: [
    { k: 'freio', t: 'Freio', h: 'Teste devagar antes de sair', icon: '🛑' },
    { k: 'freio_mao', t: 'Freio de estacionamento', h: 'Segura o veículo parado?', icon: '🅿️' },
    { k: 'buzina', t: 'Buzina', h: 'Toque a buzina', icon: '📯' },
    { k: 'cinto', t: 'Cinto de segurança', h: 'Trava e solta normal?', icon: '🔒' },
    { k: 'retrovisor', t: 'Retrovisores', h: 'Inteiros e regulados', icon: '🪞' },
    { k: 'parabrisa', t: 'Para-brisa e limpador', h: 'Sem trinca, limpador funcionando', icon: '🧽' },
    { k: 'extintor', t: 'Extintor', h: 'No lugar, ponteiro no verde, na validade', icon: '🧯' },
    { k: 'triangulo', t: 'Triângulo, macaco e chave de roda', h: 'Tudo dentro do veículo?', icon: '⚠️' },
  ] },
  { g: 'Cabine e lataria', icon: '🚛', itens: [
    { k: 'lataria', t: 'Lataria (amassado / risco novo)', h: 'Dê uma volta olhando tudo', icon: '🔍' },
    { k: 'painel_alerta', t: 'Luz de defeito acesa no painel', h: 'Alguma luz amarela ou vermelha acesa = Problema', icon: '🚨' },
    { k: 'banco', t: 'Bancos e cabine', h: 'Banco firme, cabine em ordem', icon: '💺' },
    { k: 'limpeza', t: 'Limpeza da cabine', h: 'Cabine limpa e sem lixo', icon: '🧹' },
  ] },
  { g: 'Documentos', icon: '📄', itens: [
    { k: 'crlv', t: 'Documento do veículo (CRLV)', h: 'Documento no veículo ou no celular', icon: '📄' },
    { k: 'tacografo', t: 'Tacógrafo funcionando', h: 'Disco / registro funcionando', icon: '⏱️' },
  ] },
];
const CK_ITEMS = CK_GROUPS.flatMap(g => g.itens);
const itemLabel = k => k === 'pneus' ? 'Pneu com problema' : (CK_ITEMS.find(i => i.k === k) || { t: k }).t;
const GRAVE = ['freio', 'freio_mao', 'vaz_comb', 'vaz_motor', 'painel_alerta', 'nivel_freio', 'pneus'];

const ANGLES = [
  { k: 'frente', t: 'Frente', icon: '⬆️', req: true },
  { k: 'traseira', t: 'Traseira', icon: '⬇️', req: true },
  { k: 'lat_esq', t: 'Lado do motorista', icon: '⬅️', req: true },
  { k: 'lat_dir', t: 'Lado do passageiro', icon: '➡️', req: true },
  { k: 'painel', t: 'Painel (KM e combustível)', icon: '🎛️', req: true },
  { k: 'motor', t: 'Motor / embaixo (vazamentos)', icon: '⚙️', req: false },
  { k: 'cabine', t: 'Dentro da cabine', icon: '💺', req: false },
  { k: 'carga', t: 'Carroceria / baú', icon: '📦', req: false },
];

const TIRE_NAMES = {
  DE: 'Dianteiro esquerdo', DD: 'Dianteiro direito',
  TEE: 'Tração esq. externo', TEI: 'Tração esq. interno', TDI: 'Tração dir. interno', TDE: 'Tração dir. externo',
  T2EE: '2º eixo esq. externo', T2EI: '2º eixo esq. interno', T2DI: '2º eixo dir. interno', T2DE: '2º eixo dir. externo',
  TE: 'Traseiro esquerdo', TD: 'Traseiro direito', EST: 'Estepe',
};
const TIRE_LAYOUT = {
  pesado: [{ y: 26, dual: false, k: ['DE', 'DD'] }, { y: 150, dual: true, k: ['TEE', 'TEI', 'TDI', 'TDE'] }, { y: 205, dual: true, k: ['T2EE', 'T2EI', 'T2DI', 'T2DE'] }],
  medio: [{ y: 26, dual: false, k: ['DE', 'DD'] }, { y: 180, dual: true, k: ['TEE', 'TEI', 'TDI', 'TDE'] }],
  leve: [{ y: 26, dual: false, k: ['DE', 'DD'] }, { y: 180, dual: false, k: ['TE', 'TD'] }],
};
const tirePositions = v => (TIRE_LAYOUT[v.tipo] || TIRE_LAYOUT.pesado).flatMap(a => a.k).concat('EST').map(k => ({ k, t: TIRE_NAMES[k] }));

const MCATS = [
  { k: 'motor', t: 'Motor', i: '🔥' }, { k: 'freio', t: 'Freio', i: '🛑' }, { k: 'pneu', t: 'Pneu', i: '🛞' },
  { k: 'oleo', t: 'Vazamento de óleo', i: '💧' }, { k: 'eletrica', t: 'Luzes / elétrica', i: '💡' },
  { k: 'suspensao', t: 'Suspensão / barulho', i: '🔩' }, { k: 'lataria', t: 'Lataria / vidro', i: '🚛' },
  { k: 'cabine', t: 'Cabine / ar', i: '❄️' }, { k: 'outro', t: 'Outro', i: '❓' },
];
const URG = [
  { k: 'baixa', t: 'Sim, pode rodar', i: '🟢' },
  { k: 'alta', t: 'Roda com cuidado', i: '🟡' },
  { k: 'parado', t: 'Não! Está parado', i: '🔴' },
];
const TASK_TIPOS = {
  inspecao_saida: { t: 'Fazer checklist de saída', i: '🟢' },
  inspecao_extra: { t: 'Fazer inspeção extra', i: '🔍' },
  levar_oficina: { t: 'Levar veículo para a oficina', i: '🔧' },
  rota: { t: 'Usar este veículo na rota', i: '🛣️' },
};
const DESP_CATS = ['Motorista (salário e encargos)', 'Pedágio', 'Seguro', 'IPVA / Licenciamento', 'Multa', 'Rastreamento', 'Lavagem', 'Pneus', 'Estacionamento', 'Diárias / alimentação', 'Outros'];
const REC_CATS = ['Frete', 'Locação do veículo', 'Serviço', 'Outros'];
const FIN_TIPOS = { financiamento: 'Financiamento', leasing: 'Leasing', consorcio: 'Consórcio', divida: 'Dívida ativa' };
const PLAN_TPL_LEVE = [
  { item: 'Troca de óleo do motor', km: 10000, dias: 365, custo: 280 },
  { item: 'Filtro de óleo', km: 10000, dias: 365, custo: 45 },
  { item: 'Filtro de ar do motor', km: 20000, dias: 365, custo: 60 },
  { item: 'Filtro de cabine (ar-condicionado)', km: 15000, dias: 365, custo: 60 },
  { item: 'Filtro de combustível', km: 20000, dias: 730, custo: 70 },
  { item: 'Revisão de freios (pastilhas / discos)', km: 20000, dias: 365, custo: 450 },
  { item: 'Alinhamento e balanceamento', km: 10000, dias: 180, custo: 150 },
  { item: 'Velas de ignição', km: 40000, dias: 730, custo: 180 },
  { item: 'Fluido de freio', km: 30000, dias: 730, custo: 150 },
  { item: 'Correia dentada', km: 60000, dias: 1460, custo: 650 },
];
const planTpl = tipo => tipo === 'leve' ? PLAN_TPL_LEVE : PLAN_TPL;
const PLAN_TPL = [
  { item: 'Troca de óleo do motor', km: 10000, dias: 180, custo: 1200 },
  { item: 'Filtro de óleo', km: 10000, dias: 180, custo: 180 },
  { item: 'Lubrificação / engraxamento', km: 5000, dias: 30, custo: 180 },
  { item: 'Filtro de combustível e separador', km: 20000, dias: 365, custo: 320 },
  { item: 'Filtro de ar', km: 30000, dias: 365, custo: 420 },
  { item: 'Revisão de freios (lonas / pastilhas)', km: 30000, dias: 180, custo: 1500 },
  { item: 'Alinhamento e balanceamento', km: 15000, dias: 120, custo: 450 },
  { item: 'Óleo do câmbio e diferencial', km: 80000, dias: 730, custo: 1900 },
];

/* ---------- armazenamento de mídia (IndexedDB) ---------- */
const MAX_VIDEO = 80 * 1048576;
const media = {
  _p: null, urls: {},
  db() {
    return this._p || (this._p = new Promise((res, rej) => {
      const r = indexedDB.open('frotacheck_media', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('m');
      r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
    }));
  },
  async put(blob) {
    const id = 'm_' + uid(); const d = await this.db();
    await new Promise((res, rej) => { const t = d.transaction('m', 'readwrite'); t.objectStore('m').put(blob, id); t.oncomplete = res; t.onerror = () => rej(t.error); });
    return id;
  },
  async get(id) {
    try { const d = await this.db(); return await new Promise(res => { const r = d.transaction('m').objectStore('m').get(id); r.onsuccess = () => res(r.result); r.onerror = () => res(null); }); }
    catch (e) { return null; }
  },
  async url(id) {
    if (this.urls[id]) return this.urls[id];
    const b = await this.get(id); if (!b) return null;
    return (this.urls[id] = URL.createObjectURL(b));
  },
};
async function hydrate(root = document) {
  for (const el of root.querySelectorAll('[data-media]:not([data-h])')) {
    el.dataset.h = 1;
    const u = await media.url(el.dataset.media);
    if (u) { if (el.tagName === 'A') el.href = u; else el.src = u; }
    else el.classList.add('missing');
  }
}
/* Comprime a foto no próprio celular (máx. 1280 px, JPEG 72%) e carimba data/hora + placa */
async function compressImage(file, max = 1280, q = 0.72, stamp = '') {
  try {
    const bmp = await createImageBitmap(file);
    let w = bmp.width, h = bmp.height; const s = Math.min(1, max / Math.max(w, h));
    w = Math.round(w * s); h = Math.round(h * s);
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const x = c.getContext('2d'); x.drawImage(bmp, 0, 0, w, h);
    if (stamp) {
      const fs = Math.max(14, Math.round(w / 45));
      x.fillStyle = 'rgba(0,0,0,.55)'; x.fillRect(0, h - fs * 1.8, w, fs * 1.8);
      x.fillStyle = '#fff'; x.font = `600 ${fs}px system-ui,sans-serif`; x.fillText(stamp, fs * .6, h - fs * .6);
    }
    const b = await new Promise(r => c.toBlob(r, 'image/jpeg', q));
    return b && b.size < file.size ? b : (b || file);
  } catch (e) { return file; }
}
async function storeFile(f, stamp = '') {
  if (f.type.startsWith('image/')) { const b = await compressImage(f, 1280, .72, stamp); const id = await media.put(b); return { id, type: 'image', size: b.size }; }
  if (f.type.startsWith('video/')) {
    if (f.size > MAX_VIDEO) { toast(`Vídeo muito grande (${num(f.size / 1048576)} MB). Grave no máximo 60 segundos.`, 'bad'); return null; }
    const id = await media.put(f); return { id, type: 'video', size: f.size };
  }
  if (f.type === 'application/pdf') { const id = await media.put(f); return { id, type: 'pdf', size: f.size, name: f.name }; }
  toast('Tipo de arquivo não aceito', 'bad'); return null;
}
function mediaTag(m, cls = '') {
  if (m.type === 'video') return `<video class="${cls}" data-media="${m.id}" controls playsinline preload="metadata"></video>`;
  if (m.type === 'pdf') return `<a class="pdf ${cls}" data-media="${m.id}" target="_blank">📄 ${esc(m.name || 'PDF')}</a>`;
  return `<img class="${cls}" data-media="${m.id}" alt="" onclick="viewImg(this)">`;
}

/* ---------- banco de dados local ---------- */
const STORE = 'frotacheck_db_v1';
let db = null;
let _cache = null;
function loadDB() { try { const s = localStorage.getItem(STORE); if (s) return JSON.parse(s); } catch (e) { } return null; }
function save() { _cache = null; try { localStorage.setItem(STORE, JSON.stringify(db)); } catch (e) { toast('⚠️ Não foi possível salvar: armazenamento cheio', 'bad'); } }
function resetDemo() {
  if (!confirm('Apagar todos os dados e recarregar a demonstração?')) return;
  try { localStorage.removeItem(STORE); Object.keys(localStorage).filter(k => k.startsWith('fc_')).forEach(k => localStorage.removeItem(k)); } catch (e) { }
  try { indexedDB.deleteDatabase('frotacheck_media'); } catch (e) { }
  try { sessionStorage.clear(); } catch (e) { }
  location.reload();
}
const byId = (col, id) => db[col].find(x => x.id === id);
const veh = id => byId('vehicles', id) || { placa: '—', modelo: '', marca: '', kmAtual: 0 };
const usr = id => byId('users', id) || { nome: '—' };
const osCost = o => (+o.custoPecas || 0) + (+o.custoMaoObra || 0);
function createOS(o) {
  const x = {
    id: uid(), num: ++db.seq, origem: 'gestor', solicitanteId: state.user && state.user.id, prioridade: 'media', status: 'aberta',
    dataAbertura: nowISO(), dataInicio: '', dataConclusao: '', km: veh(o.vehicleId).kmAtual, fornecedor: '', custoPecas: 0, custoMaoObra: 0,
    pecas: '', media: [], planIds: [], obs: '', categoria: '', ...o,
  };
  db.os.push(x); return x;
}

/* ---------- dados de demonstração ---------- */
function seed() {
  const R = rng(20261202), ri = (a, b) => Math.floor(a + R() * (b - a + 1)), rf = (a, b) => a + R() * (b - a), pick = a => a[Math.floor(R() * a.length)];
  const D = { users: [], vehicles: [], checklists: [], os: [], plans: [], fuel: [], fin: [], financings: [], tasks: [], seq: 1000, version: 1 };
  D.users = [
    { id: 'u1', nome: 'João Silva', role: 'motorista', cnh: 'E', cnhVenc: addDays(TODAY, 210), eff: 1.04 },
    { id: 'u2', nome: 'Carlos Souza', role: 'motorista', cnh: 'E', cnhVenc: addDays(TODAY, 18), eff: .87 },
    { id: 'u3', nome: 'Marcos Lima', role: 'motorista', cnh: 'E', cnhVenc: addDays(TODAY, 400), eff: 1 },
    { id: 'u4', nome: 'Antônio Pereira', role: 'motorista', cnh: 'D', cnhVenc: addDays(TODAY, 95), eff: .96 },
    { id: 'g1', nome: 'Fernanda Costa', role: 'gestor' },
    { id: 'f1', nome: 'Ricardo Alves', role: 'financeiro' },
    { id: 'd1', nome: 'Patrícia Rocha', role: 'gerencial' },
  ];
  D.users.forEach(u => { u.login = DEMO_CRED[u.id][0]; u.ativo = true; setPassword(u, DEMO_CRED[u.id][1], u.role === 'motorista'); });
  const drivers = D.users.filter(u => u.role === 'motorista');
  const effOf = id => D.users.find(u => u.id === id).eff;
  const VS = [
    { id: 'v1', placa: 'RTA-4B21', marca: 'Volvo', modelo: 'FH 540 6x4', ano: 2021, cat: 'Cavalo mecânico', tipo: 'pesado', km0: 185000, cons: 2.3, rate: 6.2, util: .85, drv: 'u1', psi: 110, corrP: .02, mult: 1.2, premio: 18000, valor: 990000, sal: 6800, oleo: '15W40 API CK-4 — 38 L', seg: 140, crlv: 120, taco: 25, antt: 300 },
    { id: 'v2', placa: 'QPL-7H03', marca: 'Mercedes-Benz', modelo: 'Atego 2426 6x2', ano: 2019, cat: 'Truck baú', tipo: 'pesado', km0: 243000, cons: 3.1, rate: 5.0, util: .75, drv: 'u2', psi: 105, corrP: .025, mult: 1, premio: 12500, valor: 420000, sal: 6200, oleo: '15W40 API CI-4 — 28 L', seg: 12, crlv: 200, taco: 160, antt: 90 },
    { id: 'v3', placa: 'SBX-2E55', marca: 'Scania', modelo: 'R 450 6x2', ano: 2022, cat: 'Cavalo mecânico', tipo: 'pesado', km0: 98000, cons: 2.5, rate: 6.4, util: .72, drv: 'u3', psi: 110, corrP: .012, mult: 1.25, premio: 17000, valor: 780000, sal: 6800, oleo: '10W40 Scania LDF-4 — 40 L', seg: 230, crlv: 160, taco: 280, antt: 410 },
    { id: 'v4', placa: 'PXA-9C12', marca: 'Volkswagen', modelo: 'Delivery 11.180', ano: 2018, cat: 'Caminhão 3/4 baú', tipo: 'medio', km0: 312000, cons: 4.6, rate: 3.9, util: .5, drv: 'u4', psi: 95, corrP: .03, mult: .8, premio: 7200, valor: 260000, sal: 4800, oleo: '15W40 API CI-4 — 15 L', seg: 60, crlv: -3, taco: 75, antt: 150 },
    { id: 'v5', placa: 'RHE-3F87', marca: 'Iveco', modelo: 'Daily 35-150', ano: 2020, cat: 'Utilitário furgão', tipo: 'leve', km0: 141000, cons: 8.5, rate: 3.4, util: .8, drv: 'u4', psi: 65, corrP: .015, mult: .6, premio: 5200, valor: 230000, sal: 4600, oleo: '5W30 ACEA C3 — 7,5 L', seg: 330, crlv: 250, taco: 0, antt: 500 },
    { id: 'v6', placa: 'OKD-5J40', marca: 'Ford', modelo: 'Cargo 2429 6x2', ano: 2014, cat: 'Truck graneleiro', tipo: 'pesado', km0: 521000, cons: 2.9, rate: 4.6, util: .38, drv: 'u2', psi: 105, corrP: .065, mult: 1.6, premio: 9800, valor: 210000, sal: 6200, oleo: '15W40 API CI-4 — 24 L', seg: 45, crlv: 22, taco: 9, antt: 70 },
  ];
  const clientes = ['Atacadão Sul Distribuidora', 'Grupo Alfa Alimentos', 'Distribuidora Rio Verde', 'Cooperativa AgroVale', 'Construtora Pilar', 'Mercantil Boa Vista'];
  const fornec = ['Oficina Diesel Forte', 'Auto Center Rodovia', 'Concessionária autorizada', 'Borracharia Pneu Bom', 'Elétrica Rota 101'];
  const postos = ['Posto Estrela BR-101', 'Posto Rodoanel', 'Posto Trevo Norte', 'Base própria (tanque)'];
  const corr = [
    ['motor', 'Troca da bomba d\'água'], ['freio', 'Troca de lonas e tambor de freio'], ['oleo', 'Vazamento no retentor do diferencial'],
    ['eletrica', 'Alternador não carregando'], ['suspensao', 'Troca de amortecedores e buchas'], ['pneu', 'Pneu estourado — troca e conserto'],
    ['motor', 'Reparo no turbo (perda de força)'], ['oleo', 'Vazamento na junta do cárter'], ['freio', 'Vazamento de ar no sistema de freio'],
    ['motor', 'Embreagem patinando — troca do kit'], ['eletrica', 'Pane no motor de partida'],
  ];
  const fin = (vehicleId, tipo, categoria, descricao, valor, data, cliente = '') => D.fin.push({ id: uid(), vehicleId, tipo, categoria, descricao, valor: +(+valor).toFixed(2), data, cliente, nf: tipo === 'receita' ? String(ri(10000, 99999)) : '' });
  const newOS = o => { const x = { id: uid(), num: ++D.seq, origem: 'gestor', solicitanteId: 'g1', prioridade: 'media', media: [], pecas: '', obs: '', planIds: [], dataInicio: '', dataConclusao: '', fornecedor: '', custoPecas: 0, custoMaoObra: 0, ...o }; D.os.push(x); return x; };
  const chassi = () => '9' + Array.from({ length: 16 }, () => 'ABCDEFGHJKLMNPRSTUVWXYZ0123456789'[ri(0, 32)]).join('');

  for (const s of VS) {
    const v = {
      id: s.id, placa: s.placa, marca: s.marca, modelo: s.modelo, ano: s.ano, cat: s.cat, tipo: s.tipo,
      renavam: String(ri(10000000000, 99999999999)), chassi: chassi(), kmAtual: 0, status: 'disponivel',
      motoristaPadrao: s.drv, motoristaAtual: null, psi: s.psi, consumoRef: s.cons, oleoMotor: s.oleo,
      oleoCambio: s.tipo === 'leve' ? '75W80 sintético' : '80W90 API GL-5', filtroOleo: 'FO-' + ri(1000, 9999), filtroAr: 'FA-' + ri(1000, 9999),
      filtroComb: 'FC-' + ri(1000, 9999), filtroCabine: 'FCB-' + ri(100, 999), valorAquisicao: s.valor,
      seguro: { seguradora: pick(['Rota Seguros', 'Segura Mais', 'Protege Cargas']), apolice: String(ri(1000000, 9999999)), vencimento: addDays(TODAY, s.seg), premio: s.premio },
      docs: [
        { tipo: 'CRLV / Licenciamento', numero: String(ri(100000000, 999999999)), vencimento: addDays(TODAY, s.crlv) },
        { tipo: 'Aferição do tacógrafo (INMETRO)', numero: '', vencimento: s.taco ? addDays(TODAY, s.taco) : '' },
        { tipo: 'RNTRC (ANTT)', numero: String(ri(10000000, 99999999)), vencimento: addDays(TODAY, s.antt) },
      ].filter(d => d.vencimento),
      obs: '',
    };
    D.vehicles.push(v);
    let km = s.km0, lastPrev = km - ri(1500, 7000), lastPrevDate = addDays(TODAY, -100), lastLub = km - ri(500, 3000), sinceFuel = 0, busyUntil = '', weekRev = 0, cliente = pick(clientes);
    for (let i = -95; i <= -1; i++) {
      const day = addDays(TODAY, i), wd = weekday(day);
      if (wd === 1 && weekRev > 0) { fin(v.id, 'receita', 'Frete', 'Fretes da semana', weekRev, addDays(day, -1), cliente); weekRev = 0; cliente = pick(clientes); }
      if (busyUntil && day <= busyUntil) continue;
      if (km - lastPrev >= 10000 && wd !== 0) {
        newOS({ vehicleId: v.id, tipo: 'preventiva', origem: 'plano', categoria: 'Revisão preventiva', descricao: 'Revisão preventiva: óleo do motor, filtros e lubrificação', status: 'concluida', prioridade: 'baixa', dataAbertura: addDays(day, -3) + 'T09:00', dataInicio: day + 'T07:30', dataConclusao: day + 'T16:30', km, fornecedor: pick(fornec.slice(0, 3)), custoPecas: Math.round(ri(800, 1600) * s.mult), custoMaoObra: Math.round(ri(250, 600) * s.mult), pecas: `Óleo ${s.oleo}; filtro de óleo; filtro de combustível; graxa` });
        lastPrev = km; lastLub = km; lastPrevDate = day; continue;
      }
      if (wd !== 0 && R() < s.corrP) {
        const dur = ri(1, s.id === 'v6' ? 7 : 4), end = addDays(day, dur - 1), c = pick(corr);
        newOS({ vehicleId: v.id, tipo: 'corretiva', origem: R() < .6 ? 'motorista' : 'checklist', solicitanteId: s.drv, categoria: MCATS.find(m => m.k === c[0]).t, descricao: c[1], status: 'concluida', prioridade: pick(['media', 'alta', 'parado']), dataAbertura: day + 'T07:20', dataInicio: day + 'T09:00', dataConclusao: end + 'T17:30', km, fornecedor: pick(fornec), custoPecas: Math.round(ri(300, 4200) * s.mult), custoMaoObra: Math.round(ri(250, 1700) * s.mult), pecas: c[1] });
        busyUntil = end; continue;
      }
      if (wd === 0 || R() > s.util) continue;
      const drv = R() < .8 ? s.drv : pick(drivers).id;
      const dist = s.tipo === 'leve' ? ri(70, 240) : s.tipo === 'medio' ? ri(100, 320) : ri(160, 520);
      const tripId = uid();
      D.checklists.push({ id: uid(), tripId, tipo: 'saida', vehicleId: v.id, userId: drv, data: `${day}T0${ri(5, 7)}:${pad(ri(0, 59))}`, km, combustivel: pick([75, 100, 100]), nc: [], demo: true });
      const nc = [];
      if (R() < .07) { const k = pick(['vaz_motor', 'mel_motor', 'luz_freio', 'vaz_dif', 'lataria', 'painel_alerta', 'pneus', 'vaz_hid']); nc.push({ k, t: itemLabel(k), obs: 'Informado no retorno', media: [] }); }
      D.checklists.push({ id: uid(), tripId, tipo: 'retorno', vehicleId: v.id, userId: drv, data: `${day}T${ri(16, 19)}:${pad(ri(0, 59))}`, km: km + dist, combustivel: pick([25, 50, 50, 75]), nc, demo: true });
      km += dist; sinceFuel += dist;
      weekRev += dist * s.rate * rf(.85, 1.15) + ri(120, 380);
      if (sinceFuel >= (s.tipo === 'leve' ? 380 : 650)) {
        const litros = sinceFuel / (s.cons * effOf(drv) * rf(.95, 1.05)), preco = rf(5.98, 6.39);
        D.fuel.push({ id: uid(), vehicleId: v.id, userId: drv, data: `${day}T${ri(12, 15)}:${pad(ri(0, 59))}`, km, kmTrecho: sinceFuel, litros: +litros.toFixed(1), preco: +preco.toFixed(2), valor: +(litros * preco).toFixed(2), posto: pick(postos), media: [] });
        sinceFuel = 0;
      }
    }
    if (weekRev > 0) fin(v.id, 'receita', 'Frete', 'Fretes da semana', weekRev, addDays(TODAY, -1), cliente);
    v.kmAtual = km;
    for (const m of [-85, -55, -25]) {
      const d = addDays(TODAY, m);
      fin(v.id, 'despesa', 'Motorista (salário e encargos)', 'Salário + encargos do motorista', s.sal, addDays(d, 5));
      if (s.tipo !== 'leve') fin(v.id, 'despesa', 'Pedágio', 'Pedágios do mês', ri(s.tipo === 'medio' ? 300 : 900, s.tipo === 'medio' ? 800 : 2600), d);
      fin(v.id, 'despesa', 'Seguro', 'Parcela do seguro', s.premio / 12, d);
      fin(v.id, 'despesa', 'Rastreamento', 'Mensalidade do rastreador', 129.9, d);
      fin(v.id, 'despesa', 'Lavagem', 'Lavagem completa', s.tipo === 'leve' ? 90 : 220, addDays(d, 9));
      if (R() < .45) fin(v.id, 'despesa', 'Multa', pick(['Excesso de velocidade', 'Estacionamento irregular', 'Avançar sinal vermelho']), pick([130.16, 195.23, 293.47]), addDays(d, 12));
    }
    for (const p of PLAN_TPL) {
      let ultimoKm, ultimaData;
      if (p.item === 'Troca de óleo do motor' || p.item === 'Filtro de óleo') { ultimoKm = lastPrev; ultimaData = lastPrevDate; }
      else if (p.item.startsWith('Lubrificação')) { ultimoKm = lastLub; ultimaData = addDays(TODAY, -ri(8, 40)); }
      else { ultimoKm = km - ri(Math.round(p.km * .15), Math.round(p.km * 1.08)); ultimaData = addDays(TODAY, -ri(20, Math.round(p.dias * .95))); }
      D.plans.push({ id: uid(), vehicleId: v.id, item: p.item, intervaloKm: p.km, intervaloDias: p.dias, ultimoKm, ultimaData, custoEstimado: Math.round(p.custo * s.mult) });
    }
  }
  fin('v4', 'despesa', 'IPVA / Licenciamento', 'IPVA 2026 — parcela', 1850, addDays(TODAY, -40));
  fin('v6', 'despesa', 'Pneus', '2 pneus recapados', 2380, addDays(TODAY, -33));

  /* situação atual */
  const v1 = D.vehicles[0], tripId = uid();
  D.checklists.push({ id: uid(), tripId, tipo: 'saida', vehicleId: 'v1', userId: 'u1', data: TODAY + 'T06:42', km: v1.kmAtual, combustivel: 100, nc: [], demo: true });
  v1.status = 'em_uso'; v1.motoristaAtual = 'u1';
  newOS({ vehicleId: 'v2', tipo: 'corretiva', origem: 'motorista', solicitanteId: 'u2', categoria: 'Motor', descricao: 'Embreagem patinando na subida, cheiro de queimado', status: 'em_execucao', prioridade: 'parado', dataAbertura: addDays(TODAY, -2) + 'T07:10', dataInicio: addDays(TODAY, -2) + 'T10:00', km: D.vehicles[1].kmAtual, fornecedor: 'Oficina Diesel Forte', custoPecas: 5400, custoMaoObra: 1800, pecas: 'Kit embreagem (platô, disco, rolamento) — orçamento aprovado' });
  D.vehicles[1].status = 'manutencao';
  newOS({ vehicleId: 'v4', tipo: 'corretiva', origem: 'motorista', solicitanteId: 'u4', categoria: 'Suspensão / barulho', descricao: 'Barulho forte na suspensão da frente quando passa em buraco', status: 'aberta', prioridade: 'alta', dataAbertura: TODAY + 'T07:05', km: D.vehicles[3].kmAtual });
  D.tasks = [
    { id: uid(), vehicleId: 'v3', userId: 'u3', tipo: 'inspecao_saida', data: TODAY, obs: 'Rota Campinas — sair às 8h', status: 'pendente', criadoPor: 'g1' },
    { id: uid(), vehicleId: 'v4', userId: 'u4', tipo: 'levar_oficina', data: addDays(TODAY, 1), obs: 'Auto Center Rodovia — barulho na suspensão', status: 'pendente', criadoPor: 'g1' },
    { id: uid(), vehicleId: 'v6', userId: 'u2', tipo: 'inspecao_extra', data: addDays(TODAY, 1), obs: 'Conferir vazamento no diferencial', status: 'pendente', criadoPor: 'g1' },
  ];
  D.financings = [
    { id: uid(), tipo: 'financiamento', credor: 'Banco Exemplo — FINAME', vehicleId: 'v1', valorTotal: 990000, parcelas: 60, parcelaValor: 16500, parcelasPagas: 22, inicio: addDays(TODAY, -22 * 30), diaVenc: 10, obs: '' },
    { id: uid(), tipo: 'financiamento', credor: 'Banco Exemplo — CDC', vehicleId: 'v3', valorTotal: 566400, parcelas: 48, parcelaValor: 11800, parcelasPagas: 10, inicio: addDays(TODAY, -300), diaVenc: 15, obs: '' },
    { id: uid(), tipo: 'leasing', credor: 'Leasing Exemplo S.A.', vehicleId: 'v5', valorTotal: 122400, parcelas: 36, parcelaValor: 3400, parcelasPagas: 20, inicio: addDays(TODAY, -600), diaVenc: 5, obs: '' },
    { id: uid(), tipo: 'divida', credor: 'Pneus Rota Sul (fornecedor)', vehicleId: 'v6', valorTotal: 28600, parcelas: 6, parcelaValor: 4766.67, parcelasPagas: 2, inicio: addDays(TODAY, -60), diaVenc: 20, obs: 'Compra de 8 pneus 295/80 R22,5' },
  ];
  return D;
}

/* ---------- cálculos / análises ---------- */
function A() {
  if (_cache) return _cache;
  const T = trips(), U = {};
  db.vehicles.forEach(v => U[v.id] = { use: new Set(), maint: new Set() });
  T.forEach(t => { if (!U[t.vehicleId]) return; const end = t.retorno ? t.retorno.data.slice(0, 10) : TODAY; for (let d = t.saida.data.slice(0, 10), n = 0; d <= end && n < 60; d = addDays(d, 1), n++) U[t.vehicleId].use.add(d); });
  db.os.forEach(o => {
    if (!U[o.vehicleId] || !o.dataInicio || !['em_execucao', 'concluida'].includes(o.status)) return;
    const end = o.dataConclusao ? o.dataConclusao.slice(0, 10) : TODAY;
    for (let d = o.dataInicio.slice(0, 10), n = 0; d <= end && n < 120; d = addDays(d, 1), n++) U[o.vehicleId].maint.add(d);
  });
  return (_cache = { T, U });
}
function trips() {
  const ret = {}; db.checklists.forEach(c => { if (c.tipo === 'retorno' && c.tripId) ret[c.tripId] = c; });
  return db.checklists.filter(c => c.tipo === 'saida').map(s => { const r = ret[s.tripId]; return { tripId: s.tripId, vehicleId: s.vehicleId, userId: s.userId, saida: s, retorno: r || null, km: r ? Math.max(0, r.km - s.km) : 0 }; });
}
const openTrip = vid => { const t = A().T.filter(t => t.vehicleId === vid && !t.retorno).sort((a, b) => b.saida.data.localeCompare(a.saida.data))[0]; return t ? t.saida : null; };
function range() { return { from: addDays(TODAY, -(state.period - 1)), to: TODAY }; }

function vStats(v, from, to) {
  const { T, U } = A(); const u = U[v.id] || { use: new Set(), maint: new Set() };
  const os = db.os.filter(o => o.vehicleId === v.id && o.status === 'concluida' && inR(o.dataConclusao, from, to));
  const corr = sum(os.filter(o => o.tipo === 'corretiva'), osCost), prev = sum(os.filter(o => o.tipo === 'preventiva'), osCost);
  const fu = db.fuel.filter(f => f.vehicleId === v.id && inR(f.data, from, to));
  const comb = sum(fu, f => f.valor), litros = sum(fu, f => f.litros), kmFuel = sum(fu, f => f.kmTrecho);
  const fins = db.fin.filter(f => f.vehicleId === v.id && inR(f.data, from, to));
  const desp = sum(fins.filter(f => f.tipo === 'despesa'), f => f.valor), rec = sum(fins.filter(f => f.tipo === 'receita'), f => f.valor);
  const days = diffDays(from, to) + 1;
  const financ = sum(db.financings.filter(f => f.vehicleId === v.id && f.parcelasPagas < f.parcelas), f => f.parcelaValor) * days / 30;
  let use = 0, maint = 0, idle = 0, sundays = 0;
  for (let d = from; d <= to; d = addDays(d, 1)) {
    if (u.maint.has(d)) maint++; else if (u.use.has(d)) use++; else if (weekday(d) !== 0) idle++; else sundays++;
  }
  const kmRod = sum(T.filter(t => t.vehicleId === v.id && inR(t.saida.data, from, to)), t => t.km);
  const custo = corr + prev + comb + desp + financ, lucro = rec - custo;
  const margem = rec ? lucro / rec : (custo ? -1 : 0);
  const util = use / Math.max(1, use + maint + idle);
  let parecer = { t: 'Viável', c: 'ok' };
  if (margem < 0) parecer = { t: 'Inviável', c: 'bad' }; else if (margem < .12) parecer = { t: 'Atenção', c: 'warn' };
  return {
    v, corr, prev, manut: corr + prev, nCorr: os.filter(o => o.tipo === 'corretiva').length, nPrev: os.filter(o => o.tipo === 'preventiva').length,
    comb, litros, kml: litros ? kmFuel / litros : 0, desp, rec, financ, custo, lucro, margem, kmRod,
    cpk: kmRod ? custo / kmRod : 0, rpk: kmRod ? rec / kmRod : 0, use, maint, idle, util, days, parecer,
    despCats: fins.filter(f => f.tipo === 'despesa').reduce((m, f) => (m[f.categoria] = (m[f.categoria] || 0) + f.valor, m), {}),
  };
}
function fleetStats() {
  const { from, to } = range();
  const L = db.vehicles.map(v => vStats(v, from, to));
  const t = k => sum(L, s => s[k]);
  const tot = { rec: t('rec'), custo: t('custo'), lucro: t('lucro'), comb: t('comb'), corr: t('corr'), prev: t('prev'), desp: t('desp'), financ: t('financ'), kmRod: t('kmRod'), use: t('use'), maint: t('maint'), idle: t('idle') };
  tot.margem = tot.rec ? tot.lucro / tot.rec : 0; tot.cpk = tot.kmRod ? tot.custo / tot.kmRod : 0;
  tot.disp = (tot.use + tot.idle) / Math.max(1, tot.use + tot.idle + tot.maint);
  tot.util = tot.use / Math.max(1, tot.use + tot.idle + tot.maint);
  return { L, tot, from, to };
}
function avgKmDay(vid) {
  const from = addDays(TODAY, -30);
  return sum(A().T.filter(t => t.vehicleId === vid && inR(t.saida.data, from, TODAY)), t => t.km) / 30;
}
function planInfo(p) {
  const v = veh(p.vehicleId);
  const nextKm = p.intervaloKm ? +p.ultimoKm + +p.intervaloKm : null;
  const nextDate = p.intervaloDias && p.ultimaData ? addDays(p.ultimaData, +p.intervaloDias) : null;
  const faltaKm = nextKm != null ? nextKm - (v.kmAtual || 0) : null;
  const faltaDias = nextDate ? diffDays(TODAY, nextDate) : null;
  const kmDay = avgKmDay(p.vehicleId);
  const byKm = faltaKm != null && kmDay > 0 ? addDays(TODAY, Math.max(0, Math.floor(faltaKm / kmDay))) : null;
  let previsao = [byKm, nextDate].filter(Boolean).sort()[0] || null;
  let st = 'ok';
  if ((faltaKm != null && faltaKm <= 0) || (faltaDias != null && faltaDias <= 0)) { st = 'vencido'; previsao = TODAY; }
  else if ((faltaKm != null && faltaKm <= p.intervaloKm * .1) || (faltaDias != null && faltaDias <= 15) || (previsao && diffDays(TODAY, previsao) <= 15)) st = 'proximo';
  return { p, v, nextKm, nextDate, faltaKm, faltaDias, previsao, st };
}
const PLANST = { vencido: { t: 'Vencido', c: 'bad' }, proximo: { t: 'Próximo', c: 'warn' }, ok: { t: 'Em dia', c: 'ok' } };

/* Dia da semana em que o veículo costuma ficar parado (melhor dia para preventiva) */
function idleWeekdays(vid, days = 60) {
  const { U } = A(); const u = U[vid]; const cnt = Array(7).fill(0), tot = Array(7).fill(0);
  for (let i = 1; i <= days; i++) { const d = addDays(TODAY, -i), w = weekday(d); tot[w]++; if (!u.use.has(d) && !u.maint.has(d)) cnt[w]++; }
  return cnt.map((c, w) => ({ w, r: tot[w] ? c / tot[w] : 0 }));
}
function suggestDay(vid, before) {
  const best = idleWeekdays(vid).filter(x => x.w !== 0).sort((a, b) => b.r - a.r)[0];
  for (let i = 1; i <= 14; i++) { const d = addDays(TODAY, i); if (weekday(d) === best.w) return (!before || d <= before || i <= 7) ? { d, r: best.r } : { d: addDays(TODAY, 1), r: best.r }; }
  return { d: addDays(TODAY, 1), r: 0 };
}

function vencimentos() {
  const L = [];
  db.vehicles.forEach(v => {
    (v.docs || []).forEach(d => d.vencimento && L.push({ o: 'Documento', ref: v.placa, vid: v.id, tipo: d.tipo, venc: d.vencimento }));
    if (v.seguro && v.seguro.vencimento) L.push({ o: 'Seguro', ref: v.placa, vid: v.id, tipo: `Apólice ${v.seguro.apolice || ''} — ${v.seguro.seguradora || ''}`, venc: v.seguro.vencimento });
  });
  db.users.filter(u => u.cnhVenc).forEach(u => L.push({ o: 'CNH', ref: u.nome, tipo: `CNH categoria ${u.cnh || ''}`, venc: u.cnhVenc }));
  L.forEach(x => x.dias = diffDays(TODAY, x.venc));
  return L.sort((a, b) => a.dias - b.dias);
}
const vencBadge = d => d < 0 ? badge(`Vencido há ${-d} d`, 'bad') : d <= 30 ? badge(`Vence em ${d} d`, 'warn') : badge(`${d} dias`, 'ok');

function alerts() {
  const a = [];
  db.os.filter(o => o.status === 'aberta').forEach(o => a.push({ n: o.prioridade === 'parado' || o.prioridade === 'alta' ? 'bad' : 'warn', i: '🔧', t: `OS #${o.num} aguardando análise — ${veh(o.vehicleId).placa}`, s: o.descricao, go: `go('os',{open:'${o.id}'})` }));
  db.vehicles.filter(v => v.status === 'parado').forEach(v => a.push({ n: 'bad', i: '⛔', t: `${v.placa} está PARADO`, s: 'Motorista informou que o veículo não pode rodar', go: `go('veiculo',{id:'${v.id}'})` }));
  const pv = db.plans.map(planInfo);
  db.vehicles.forEach(v => { const n = pv.filter(x => x.v.id === v.id && x.st === 'vencido').length; if (n) a.push({ n: 'warn', i: '🗓️', t: `${v.placa}: ${n} ${n > 1 ? 'itens' : 'item'} de preventiva vencido${n > 1 ? 's' : ''}`, s: pv.filter(x => x.v.id === v.id && x.st === 'vencido').map(x => x.p.item).join(', '), go: `go('plano',{f:'vencido'})` }); });
  vencimentos().filter(x => x.dias <= 30).forEach(x => a.push({ n: x.dias < 0 ? 'bad' : 'warn', i: x.o === 'CNH' ? '🪪' : x.o === 'Seguro' ? '🛡️' : '📄', t: `${x.o} ${x.dias < 0 ? 'VENCIDO' : 'vence em ' + x.dias + ' dias'} — ${x.ref}`, s: x.tipo, go: `go('vencimentos')` }));
  db.checklists.filter(c => (c.nc || []).length && !c.osId && diffDays(c.data, TODAY) <= 7).forEach(c => a.push({ n: 'warn', i: '📋', t: `Checklist com problema sem OS — ${veh(c.vehicleId).placa}`, s: c.nc.map(n => n.t).join(', '), go: `checklistDetail('${c.id}')` }));
  if (typeof svAlerts === 'function') a.push(...svAlerts());
  return a.sort((x, y) => (x.n === 'bad' ? 0 : 1) - (y.n === 'bad' ? 0 : 1));
}

function driverStats() {
  const { from, to } = range(); const T = A().T;
  return db.users.filter(u => u.role === 'motorista').map(u => {
    const tr = T.filter(t => t.userId === u.id && inR(t.saida.data, from, to));
    const km = sum(tr, t => t.km);
    const cks = db.checklists.filter(c => c.userId === u.id && inR(c.data, from, to));
    const nc = sum(cks, c => (c.nc || []).length);
    const fu = db.fuel.filter(f => f.userId === u.id && inR(f.data, from, to) && f.kmTrecho);
    const litros = sum(fu, f => f.litros);
    const eff = litros ? sum(fu, f => f.kmTrecho / (veh(f.vehicleId).consumoRef || 1)) / litros : null;
    const kml = litros ? sum(fu, f => f.kmTrecho) / litros : null;
    const corr = db.os.filter(o => o.tipo === 'corretiva' && inR(o.dataAbertura, from, to) && tr.some(t => t.vehicleId === o.vehicleId && diffDays(t.saida.data, o.dataAbertura) >= 0 && diffDays(t.saida.data, o.dataAbertura) <= 2)).length;
    const pend = tr.filter(t => !t.retorno && t.saida.data.slice(0, 10) < TODAY).length;
    const cnhD = u.cnhVenc ? diffDays(TODAY, u.cnhVenc) : null;
    let score = 80 + (eff ? (eff - 1) * 150 : 0) - corr * 2 + Math.min(8, nc * 2) - pend * 5 - (cnhD != null && cnhD < 0 ? 15 : 0);
    score = Math.round(clamp(score, 0, 100));
    const custoComb = sum(fu, f => f.valor);
    const perda = eff && eff < 1 ? custoComb * (1 - eff) : 0;
    return { u, trips: tr.length, km, cks: cks.length, nc, kml, eff, corr, pend, cnhD, score, perda, custoComb };
  }).sort((a, b) => b.score - a.score);
}

function recs() {
  const { L, tot } = fleetStats(); const out = [];
  const avgCpk = tot.cpk;
  L.forEach(s => {
    const p = s.v.placa;
    if (s.parecer.c === 'bad') out.push({ n: 'bad', i: '📉', t: `${p} está dando prejuízo`, s: `Resultado de ${money0(s.lucro)} no período (margem ${pct(s.margem)}). Maiores pesos: ${topCosts(s)}. Avaliar renegociar dívida, aumentar uso em rotas melhores ou vender/substituir o veículo.` });
    if (s.util < .55) out.push({ n: 'warn', i: '😴', t: `${p} fica muito tempo parado sem trabalhar`, s: `${s.idle} dias úteis ocioso (uso de ${pct(s.util)}). Realocar para outra rota/cliente, compartilhar com outra base ou usar esses dias para fazer as preventivas.` });
    if (s.manut > 0 && s.corr / s.manut > .6 && s.nCorr >= 2) out.push({ n: 'warn', i: '🔧', t: `${p}: manutenção mais corretiva que preventiva`, s: `${pct(s.corr / s.manut)} do gasto de oficina foi corretivo (${s.nCorr} quebras). Reduzir intervalos do plano preventivo e reforçar o checklist de vazamentos e freios.` });
    if (s.maint / Math.max(1, s.days) > .08) out.push({ n: 'warn', i: '⏳', t: `${p}: tempo alto em oficina`, s: `${s.maint} dias parado em manutenção. Negociar prazo (SLA) com a oficina, ter peças críticas em estoque e agendar serviços em dias ociosos.` });
    if (avgCpk && s.cpk > avgCpk * 1.3 && s.kmRod > 0) out.push({ n: 'warn', i: '💸', t: `${p}: custo por km ${pct(s.cpk / avgCpk - 1)} acima da média`, s: `${money(s.cpk)}/km contra ${money(avgCpk)}/km da frota.` });
    if (s.kml && s.v.consumoRef && s.kml < s.v.consumoRef * .92) out.push({ n: 'warn', i: '⛽', t: `${p}: consumo pior que o esperado`, s: `${num(s.kml, 2)} km/L contra referência de ${num(s.v.consumoRef, 2)} km/L. Verificar calibragem, bicos injetores e forma de dirigir.` });
  });
  const pv = db.plans.map(planInfo).filter(x => x.st === 'vencido');
  if (pv.length) out.push({ n: 'bad', i: '🗓️', t: `${pv.length} itens de manutenção preventiva vencidos`, s: 'Preventiva vencida vira quebra e veículo parado. Use a agenda sugerida abaixo, nos dias em que cada veículo costuma ficar parado.' });
  const ds = driverStats().filter(d => d.eff && d.eff < .93);
  ds.forEach(d => out.push({ n: 'warn', i: '🧑‍✈️', t: `${d.u.nome}: consumo ${pct(1 - d.eff)} acima do esperado`, s: `Perda estimada de ${money0(d.perda)} em combustível no período. Recomendar treinamento de direção econômica.` }));
  const wd = fleetIdleByWeekday();
  const best = wd.filter(x => x.w !== 0).sort((a, b) => b.c - a.c)[0];
  if (best) out.push({ n: 'info', i: '📅', t: `${WD[best.w]} é o dia com mais veículos ociosos`, s: `Concentre preventivas, alinhamento e lavagem às ${WD[best.w].toLowerCase()}s para não tirar caminhão de rota.` });
  return out.sort((a, b) => ({ bad: 0, warn: 1, info: 2 }[a.n] - { bad: 0, warn: 1, info: 2 }[b.n]));
}
function topCosts(s) {
  const c = [['combustível', s.comb], ['manutenção', s.manut], ['financiamento/dívidas', s.financ], ...Object.entries(s.despCats).map(([k, v]) => [k.toLowerCase(), v])];
  return c.sort((a, b) => b[1] - a[1]).slice(0, 3).map(x => `${x[0]} (${money0(x[1])})`).join(', ');
}
function fleetIdleByWeekday() {
  const { from, to } = range(); const { U } = A(); const c = Array(7).fill(0);
  for (let d = from; d <= to; d = addDays(d, 1)) db.vehicles.forEach(v => { const u = U[v.id]; if (!u.use.has(d) && !u.maint.has(d)) c[weekday(d)]++; });
  return c.map((n, w) => ({ w, c: n }));
}
function monthsBack(n) {
  const out = []; const d = new Date(TODAY + 'T12:00:00'); d.setDate(1);
  for (let i = n - 1; i >= 0; i--) { const x = new Date(d); x.setMonth(d.getMonth() - i); out.push({ k: `${x.getFullYear()}-${pad(x.getMonth() + 1)}`, t: `${MES[x.getMonth()]}/${String(x.getFullYear()).slice(2)}` }); }
  return out;
}
