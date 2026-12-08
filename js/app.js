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
function enter(u) { u.ultimoAcesso = nowISO(); save(); state.mustChange = null; state.user = u; go(u.role === 'motorista' ? 'home' : 'painel'); }
function login(id) { enter(byId('users', id)); }
function logout() { state.user = null; state.mustChange = null; W = null; MR = null; FU = null; try { sessionStorage.removeItem('fc_nav'); } catch (e) { } document.getElementById('app').innerHTML = ''; render(); }

/* ---------- login com usuário e senha ---------- */
const LG = { fails: 0, until: 0 };
function togglePw(id, b) { const i = document.getElementById(id); i.type = i.type === 'password' ? 'text' : 'password'; b.textContent = i.type === 'password' ? '👁️' : '🙈'; }
const pwInput = (id, ac, ph = '') => `<div class="pw"><input id="${id}" type="password" class="inp-huge sm" autocomplete="${ac}" placeholder="${ph}" required><button type="button" class="eye" onclick="togglePw('${id}',this)" aria-label="Mostrar senha">👁️</button></div>`;
function doLogin() {
  const err = t => { document.getElementById('lg_err').textContent = t; };
  if (Date.now() < LG.until) return err(`Muitas tentativas erradas. Aguarde ${Math.ceil((LG.until - Date.now()) / 1000)} segundos.`);
  const l = normLogin(document.getElementById('lg_user').value), p = document.getElementById('lg_pw').value;
  const u = db.users.find(x => x.login === l);
  if (!u || !checkPw(u, p)) {
    if (++LG.fails >= 5) { LG.until = Date.now() + 30000; LG.fails = 0; }
    document.getElementById('lg_pw').value = ''; return err('Usuário ou senha errados.');
  }
  if (u.ativo === false) return err('Seu acesso está bloqueado. Fale com o gestor da frota.');
  LG.fails = 0;
  if (u.trocarSenha) { state.mustChange = u.id; render(); return; }
  enter(u);
}
function pwRuleErr(u, nova, conf) {
  if (nova.length < 4) return 'A senha precisa ter pelo menos 4 letras ou números.';
  if (nova !== conf) return 'As duas senhas não são iguais. Digite de novo.';
  if (checkPw(u, nova)) return 'A senha nova precisa ser diferente da senha atual.';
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
    <ul class="rules"><li>✔ Pelo menos 4 letras ou números</li><li>✔ Diferente da senha que o gestor passou</li></ul>
    <p id="lg_err" class="lg-err"></p>
    <button class="btn huge pri">SALVAR E ENTRAR ✅</button>
    <p class="center"><a onclick="logout()">Voltar</a></p>
  </form></div>`;
}
function doFirstChange() {
  const u = byId('users', state.mustChange), a = document.getElementById('np1').value, b = document.getElementById('np2').value;
  const e = pwRuleErr(u, a, b);
  if (e) { document.getElementById('lg_err').textContent = e; return; }
  setPassword(u, a, false); save(); toast('Senha criada! 👍', 'ok'); enter(u);
}
function changeOwnPw() {
  modal(`<h2>🔑 Alterar minha senha</h2><form class="form" onsubmit="event.preventDefault();saveOwnPw()">
  <label class="lbl-big">Senha atual</label>${pwInput('op0', 'current-password')}
  <label class="lbl-big">Senha nova</label>${pwInput('op1', 'new-password')}
  <label class="lbl-big">Repita a senha nova</label>${pwInput('op2', 'new-password')}
  <p id="lg_err" class="lg-err"></p><div class="factions"><button class="btn pri">💾 Salvar</button></div></form>`);
}
function saveOwnPw() {
  const u = state.user, err = t => document.getElementById('lg_err').textContent = t;
  if (!checkPw(u, document.getElementById('op0').value)) return err('A senha atual está errada.');
  const e = pwRuleErr(u, document.getElementById('op1').value, document.getElementById('op2').value); if (e) return err(e);
  setPassword(u, document.getElementById('op1').value, false); save(); closeModal(); toast('Senha alterada', 'ok');
}

function avatar(u) {
  const ini = (u.nome || '?').split(' ').filter(Boolean).slice(0, 2).map(s => s[0]).join('').toUpperCase();
  const h = [...(u.id || 'x')].reduce((s, c) => s + c.charCodeAt(0), 0) % 360;
  return `<span class="av" style="background:hsl(${h} 45% 42%)">${esc(ini)}</span>`;
}

function loginView() {
  if (state.mustChange && byId('users', state.mustChange)) return changePwView();
  const demo = Object.entries(DEMO_CRED).map(([id, [l, p]]) => { const u = byId('users', id); return u ? `<tr><td>${ROLES[u.role].icon} ${esc(u.nome)}</td><td><b>${l}</b></td><td><code>${p}</code></td></tr>` : ''; }).join('');
  return `<div class="login">
    <div class="login-hero"><span class="logo xl">FC</span><h1>FrotaCheck</h1><p>Checklist de saída e retorno, manutenção, custos e viabilidade da frota.</p></div>
    <form class="login-box" onsubmit="event.preventDefault();doLogin()"><h2>Entrar</h2>
    <label class="lbl-big" for="lg_user">👤 Usuário</label><input id="lg_user" class="inp-huge sm" autocomplete="username" autocapitalize="none" autocorrect="off" spellcheck="false" required>
    <label class="lbl-big" for="lg_pw">🔒 Senha</label>${pwInput('lg_pw', 'current-password')}
    <p id="lg_err" class="lg-err" role="alert"></p>
    <button class="btn huge pri">ENTRAR ➜</button>
    <p class="mut center">Esqueceu a senha? Fale com o gestor da frota.</p>
    ${/^(localhost|127\.0\.0\.1|\[::1\]|.*\.local)$/.test(location.hostname) || location.protocol === 'file:' || /^(192\.168|10\.)/.test(location.hostname) ? `<details class="demo-note"><summary>Acessos de demonstração</summary><p>Senhas iniciais dos dados de exemplo. Motoristas precisam trocar a senha no primeiro acesso.</p><table class="tbl compact">${demo}</table><a onclick="resetDemo()">Restaurar dados de demonstração</a></details>` : ''}
    </form></div>`;
}

/* ---------- modal, toast, carregando ---------- */
function modal(html, o = {}) {
  closeModal();
  const m = document.createElement('div'); m.className = 'modal-bg';
  m.innerHTML = `<div class="modal ${o.wide ? 'wide' : ''}" role="dialog" aria-modal="true"><button class="x" onclick="closeModal()" aria-label="Fechar">✕</button>${html}</div>`;
  m.addEventListener('mousedown', e => { if (e.target === m) closeModal(); });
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
(function boot() {
  db = loadDB();
  if (!db) { db = seed(); save(); }
  migrateUsers();
  ensureMaster();
  ensureExtras();
  ensureVistorias();
  if (window.Chart) { Chart.defaults.font.family = 'system-ui,-apple-system,"Segoe UI",Roboto,sans-serif'; Chart.defaults.color = '#5f6d7d'; }
  try {
    const n = JSON.parse(sessionStorage.getItem('fc_nav') || 'null');
    const nu = n && n.u && byId('users', n.u);
    if (nu && !nu.trocarSenha && nu.ativo !== false) {
      state.user = byId('users', n.u); state.view = n.view; state.params = n.params || {}; state.period = n.period || 90;
      if (state.user.role === 'motorista' && state.view === 'wizard') { W = getDraft(); if (!W) state.view = 'home'; }
      if (['manut', 'abastecer', 'ok', 'servico'].includes(state.view)) state.view = 'home';
    }
  } catch (e) { }
  render();
})();
