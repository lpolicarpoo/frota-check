'use strict';
/* =====================================================================
   App: navegação, login, componentes comuns e inicialização
   ===================================================================== */
const state = { user: null, view: '', params: {}, period: 90 };

function go(view, params = {}) {
  state.view = view; state.params = params;
  try { sessionStorage.setItem('fc_nav', JSON.stringify({ u: state.user && state.user.id, view, params, period: state.period })); } catch (e) { }
  closeModal(); render(); window.scrollTo(0, 0);
}
function render() {
  destroyCharts();
  const app = document.getElementById('app');
  if (!state.user) { app.innerHTML = loginView(); return; }
  if (state.user.role === 'motorista') { if (!document.getElementById('dpage')) app.innerHTML = driverShell(); renderDriver(); }
  else { app.innerHTML = adminShell(); renderAdmin(); }
  hydrate();
}
function enter(u) { u.ultimoAcesso = nowISO(); SB.from('profiles').update({ ultimo_acesso: u.ultimoAcesso }).eq('id', u.authId).then(() => { }); state.mustChange = null; state.user = u; go(u.role === 'motorista' ? 'home' : 'painel'); }
async function logout() { try { await SB.auth.signOut(); } catch (e) { } if (RT) SB.removeChannel(RT); ME = null; db = null; SNAP = {}; state.user = null; state.mustChange = null; W = null; MR = null; FU = null; try { sessionStorage.removeItem('fc_nav'); } catch (e) { } document.getElementById('app').innerHTML = ''; render(); }

/* ---------- login com usuário e senha ---------- */
const LG = { fails: 0, until: 0 };
function togglePw(id, b) { const i = document.getElementById(id); i.type = i.type === 'password' ? 'text' : 'password'; b.textContent = i.type === 'password' ? '👁️' : '🙈'; }
const pwInput = (id, ac, ph = '') => `<div class="pw"><input id="${id}" type="password" class="inp-huge sm" autocomplete="${ac}" placeholder="${ph}" required><button type="button" class="eye" onclick="togglePw('${id}',this)" aria-label="Mostrar senha">👁️</button></div>`;
async function doLogin() {
  const err = t => { document.getElementById('lg_err').textContent = t; };
  if (Date.now() < LG.until) return err(`Muitas tentativas erradas. Aguarde ${Math.ceil((LG.until - Date.now()) / 1000)} segundos.`);
  const l = normLogin(document.getElementById('lg_user').value), p = document.getElementById('lg_pw').value;
  if (!l || !p) return err('Digite usuário e senha.');
  busy(true, 'Entrando…');
  const { error } = await SB.auth.signInWithPassword({ email: loginEmail(l), password: p });
  busy(false);
  if (error) {
    if (++LG.fails >= 5) { LG.until = Date.now() + 30000; LG.fails = 0; }
    document.getElementById('lg_pw').value = '';
    return err(/banned/i.test(error.message) ? 'Seu acesso está bloqueado. Fale com o gestor da frota.' : /fetch|network/i.test(error.message) ? 'Sem conexão com a internet.' : 'Usuário ou senha errados.');
  }
  LG.fails = 0; afterAuth();
}
async function afterAuth() {
  busy(true, 'Carregando dados…');
  try {
    const { data: { user } } = await SB.auth.getUser();
    const { data: me, error } = await SB.from('profiles').select('*').eq('id', user.id).single();
    if (error || !me || !me.ativo) { busy(false); await logout(); return toast('Seu acesso está bloqueado ou não foi encontrado. Fale com o gestor.', 'bad'); }
    ME = me;
    const { D } = await cloudLoad(); db = D; await loadUsers();
    initCloudData();
    ensureExtras(); ensureVistorias();
    startRealtime(); media.flush();
    busy(false);
    const u = db.users.find(x => x.authId === me.id);
    if (me.trocar_senha) { state.mustChange = u.id; render(); return; }
    const n = (() => { try { return JSON.parse(sessionStorage.getItem('fc_nav') || 'null'); } catch (e) { return null; } })();
    if (n && n.u === u.id && n.view) {
      state.user = u; state.view = n.view; state.params = n.params || {}; state.period = n.period || 90;
      if (u.role === 'motorista' && state.view === 'wizard') { W = getDraft(); if (!W) state.view = 'home'; }
      if (['manut', 'abastecer', 'ok', 'servico'].includes(state.view)) state.view = 'home';
      render(); return;
    }
    enter(u);
  } catch (e) { busy(false); console.error(e); toast('Não foi possível carregar os dados. Verifique a internet.', 'bad'); state.user = null; render(); }
}
function pwRuleErr(nova, conf) {
  if (nova.length < 6) return 'A senha precisa ter pelo menos 6 letras ou números.';
  if (nova !== conf) return 'As duas senhas não são iguais. Digite de novo.';
  return null;
}
function changePwView() {
  const u = byId('users', state.mustChange);
  return `<div class="login"><div class="login-hero"><span class="logo xl">🔑</span><h1>Primeiro acesso</h1><p>Troque a senha provisória por uma senha só sua.</p></div>
  <form class="login-box" onsubmit="event.preventDefault();doFirstChange()">
    <div class="wz-head"><div><h2>Olá, ${esc(u.nome.split(' ')[0])}! Crie sua senha</h2></div></div>
    <p class="mut">Não conte sua senha para ninguém.</p>
    <label class="lbl-big">🔒 Senha nova</label>${pwInput('np1', 'new-password')}
    <label class="lbl-big">🔒 Repita a senha nova</label>${pwInput('np2', 'new-password')}
    <ul class="rules"><li>✔ Pelo menos 6 letras ou números</li><li>✔ Diferente da senha que o gestor passou</li></ul>
    <p id="lg_err" class="lg-err"></p>
    <button class="btn huge pri">SALVAR E ENTRAR ✅</button>
    <p class="center"><a onclick="logout()">Voltar</a></p>
  </form></div>`;
}
async function doFirstChange() {
  const u = byId('users', state.mustChange), a = document.getElementById('np1').value, b = document.getElementById('np2').value;
  const e = pwRuleErr(a, b); if (e) { document.getElementById('lg_err').textContent = e; return; }
  busy(true, 'Salvando…');
  const { error } = await SB.auth.updateUser({ password: a });
  if (error) { busy(false); document.getElementById('lg_err').textContent = /different|same/i.test(error.message) ? 'A senha nova precisa ser diferente da senha provisória.' : 'Não foi possível salvar: ' + error.message; return; }
  await SB.from('profiles').update({ trocar_senha: false, senha_em: nowISO() }).eq('id', u.authId);
  busy(false); u.trocarSenha = false; toast('Senha criada! 👍', 'ok'); enter(u);
}
function changeOwnPw() {
  modal(`<h2>🔑 Alterar minha senha</h2><form class="form" onsubmit="event.preventDefault();saveOwnPw()">
  <label class="lbl-big">Senha atual</label>${pwInput('op0', 'current-password')}
  <label class="lbl-big">Senha nova</label>${pwInput('op1', 'new-password')}
  <label class="lbl-big">Repita a senha nova</label>${pwInput('op2', 'new-password')}
  <p id="lg_err" class="lg-err"></p><div class="factions"><button class="btn pri">💾 Salvar</button></div></form>`);
}
async function saveOwnPw() {
  const u = state.user, err = t => document.getElementById('lg_err').textContent = t;
  const a = document.getElementById('op1').value, e = pwRuleErr(a, document.getElementById('op2').value); if (e) return err(e);
  busy(true, 'Salvando…');
  const chk = await SB.auth.signInWithPassword({ email: loginEmail(u.login), password: document.getElementById('op0').value });
  if (chk.error) { busy(false); return err('A senha atual está errada.'); }
  const { error } = await SB.auth.updateUser({ password: a });
  busy(false);
  if (error) return err(/different|same/i.test(error.message) ? 'A senha nova precisa ser diferente da atual.' : error.message);
  await SB.from('profiles').update({ senha_em: nowISO() }).eq('id', u.authId);
  closeModal(); toast('Senha alterada', 'ok');
}

function avatar(u) {
  const ini = (u.nome || '?').split(' ').filter(Boolean).slice(0, 2).map(s => s[0]).join('').toUpperCase();
  const h = [...(u.id || 'x')].reduce((s, c) => s + c.charCodeAt(0), 0) % 360;
  return `<span class="av" style="background:hsl(${h} 45% 42%)">${esc(ini)}</span>`;
}

function loginView() {
  if (state.mustChange && db && byId('users', state.mustChange)) return changePwView();
  return `<div class="login">
    <div class="login-hero"><span class="logo xl">FC</span><h1>FrotaCheck</h1><p>Checklist de saída e retorno, manutenção, custos e viabilidade da frota.</p></div>
    <form class="login-box" onsubmit="event.preventDefault();doLogin()"><h2>Entrar</h2>
    <label class="lbl-big" for="lg_user">👤 Usuário</label><input id="lg_user" class="inp-huge sm" autocomplete="username" autocapitalize="none" autocorrect="off" spellcheck="false" required>
    <label class="lbl-big" for="lg_pw">🔒 Senha</label>${pwInput('lg_pw', 'current-password')}
    <p id="lg_err" class="lg-err" role="alert"></p>
    <button class="btn huge pri">ENTRAR ➜</button>
    <p class="mut center">Esqueceu a senha? Fale com o gestor da frota.</p>
    </form></div>`;
}

/* ---------- modal, toast, carregando ---------- */
function modal(html, o = {}) {
  closeModal();
  const m = document.createElement('div'); m.className = 'modal-bg';
  m.innerHTML = `<div class="modal ${o.wide ? 'wide' : ''} ${o.cls || ''}" role="dialog" aria-modal="true"><button class="x" onclick="${o.onX || 'closeModal()'}" aria-label="Fechar">✕</button>${html}</div>`;
  if (!o.lock) m.addEventListener('mousedown', e => { if (e.target === m) closeModal(); });
  document.body.appendChild(m); document.body.classList.add('modal-open'); hydrate(m);
  return m;
}
function closeModal() { document.querySelectorAll('.modal-bg').forEach(m => m.remove()); document.body.classList.remove('modal-open'); }
function toast(t, c = '') {
  const el = document.createElement('div'); el.className = 'toast ' + c; el.textContent = t;
  document.body.appendChild(el); requestAnimationFrame(() => el.classList.add('in'));
  setTimeout(() => { el.classList.remove('in'); setTimeout(() => el.remove(), 300); }, 3200);
}
function busy(on, t = 'Aguarde…') {
  let b = document.getElementById('busy');
  if (on) { if (!b) { b = document.createElement('div'); b.id = 'busy'; document.body.appendChild(b); } b.innerHTML = `<div><span class="spin"></span>${esc(t)}</div>`; }
  else if (b) b.remove();
}
function viewImg(el) {
  if (!el.src) return;
  const m = document.createElement('div'); m.className = 'lightbox'; m.innerHTML = `<img src="${el.src}" alt="">`;
  m.onclick = () => m.remove(); document.body.appendChild(m);
}

/* ---------- gráficos ---------- */
const charts = [];
function mkChart(id, cfg) { const el = document.getElementById(id); if (!el || !window.Chart) return; charts.push(new Chart(el, cfg)); }
function destroyCharts() { while (charts.length) charts.pop().destroy(); }

/* ---------- início ---------- */
(async function boot() {
  if (window.Chart) { Chart.defaults.font.family = 'Inter,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif'; Chart.defaults.color = '#5f6d7d'; }
  const { data: { session } } = await SB.auth.getSession();
  if (session) afterAuth(); else render();
})();
