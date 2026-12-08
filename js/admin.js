'use strict';
/* =====================================================================
   Áreas GESTOR DE FROTA, FINANCEIRO e GERENCIAL
   ===================================================================== */
const NAV = [
  { k: 'painel', t: 'Painel', i: '🏠', r: ['gestor', 'financeiro', 'gerencial'] },
  { k: 'viabilidade', t: 'Viabilidade por veículo', i: '⚖️', r: ['gerencial'] },
  { k: 'gargalos', t: 'Gargalos e melhorias', i: '🚦', r: ['gerencial', 'gestor'] },
  { k: 'motoristas', t: 'Análise de motoristas', i: '🧑‍✈️', r: ['gerencial', 'gestor'] },
  { sep: 'Operação', r: ['gestor', 'gerencial'] },
  { k: 'veiculos', t: 'Veículos', i: '🚚', r: ['gestor', 'gerencial'] },
  { k: 'inspecoes', t: 'Inspeções (checklists)', i: '📋', r: ['gestor', 'gerencial'] },
  { k: 'os', t: 'Manutenções (OS)', i: '🔧', r: ['gestor', 'gerencial'] },
  { k: 'plano', t: 'Plano de manutenção', i: '🗓️', r: ['gestor', 'gerencial'] },
  { k: 'abastecimento', t: 'Abastecimento', i: '⛽', r: ['gestor', 'financeiro', 'gerencial'] },
  { k: 'delegar', t: 'Delegar tarefas', i: '📌', r: ['gestor', 'gerencial'] },
  { k: 'vencimentos', t: 'Documentos e vencimentos', i: '📄', r: ['gestor', 'gerencial'] },
  { k: 'relatorios', t: 'Relatórios', i: '🖨️', r: ['gestor', 'gerencial'] },
  { sep: 'Financeiro', r: ['financeiro', 'gerencial'] },
  { k: 'lancamentos', t: 'Receitas e despesas', i: '💵', r: ['financeiro', 'gerencial'] },
  { k: 'financiamentos', t: 'Financiamentos e dívidas', i: '🏦', r: ['financeiro', 'gerencial'] },
  { sep: 'Sistema', r: ['gerencial', 'gestor'] },
  { k: 'usuarios', t: 'Usuários e senhas', i: '👥', r: ['gerencial', 'gestor'] },
];
const isMaster = () => state.user && state.user.role === 'master';
const can = (...roles) => isMaster() || roles.includes(state.user.role);
const navFor = role => NAV.filter(n => role === 'master' || n.r.includes(role));

/* ---------- helpers de UI ---------- */
const kpi = (i, t, v, s = '', c = '') => `<div class="kpi ${c}"><span class="ki">${i}</span><div><small>${t}</small><b>${v}</b>${s ? `<em>${s}</em>` : ''}</div></div>`;
const vOpts = (sel, all) => (all != null ? `<option value="">${all}</option>` : '') + db.vehicles.map(v => `<option value="${v.id}" ${v.id === sel ? 'selected' : ''}>${v.placa} — ${esc(v.modelo)}</option>`).join('');
const uOpts = (sel, role, all) => (all != null ? `<option value="">${all}</option>` : '') + db.users.filter(u => !role || u.role === role).map(u => `<option value="${u.id}" ${u.id === sel ? 'selected' : ''}>${esc(u.nome)}</option>`).join('');
const opts = (arr, sel) => arr.map(o => { const [val, t] = Array.isArray(o) ? o : [o, o]; return `<option value="${esc(val)}" ${String(val) === String(sel ?? '') ? 'selected' : ''}>${esc(t)}</option>`; }).join('');
const formData = id => { const f = document.getElementById(id), o = Object.fromEntries(new FormData(f)); f.querySelectorAll('[data-km]').forEach(i => { if (i.name) o[i.name] = onlyDigits(i.value); }); return o; };
const kmIn = (name, val, extra = '') => `<input name="${name}" ${kmAttrs('kmInput(this);this.nextElementSibling.textContent=kmWords(this.value)')} value="${fmtThousands(val)}" ${extra}><small class="kmw">${kmWords(val)}</small>`;
const fld = (label, inner, cls = '') => `<label class="fld ${cls}"><span>${label}</span>${inner}</label>`;
const inp = (name, val = '', type = 'text', extra = '') => `<input name="${name}" type="${type}" value="${esc(val ?? '')}" ${extra}>`;
const periodSel = () => `<select class="sel" onchange="state.period=+this.value;render()">${[30, 60, 90].map(p => `<option value="${p}" ${state.period === p ? 'selected' : ''}>Últimos ${p} dias</option>`).join('')}</select>`;
const setP = (k, v) => { state.params[k] = v; render(); };
const vlink = v => `<a class="plk" onclick="go('veiculo',{id:'${v.id}'})">${v.placa}</a>`;
const empty = t => `<div class="empty">${t}</div>`;
const card = (title, body, tools = '', cls = '') => `<section class="card ${cls}">${title ? `<div class="card-h"><h3>${title}</h3>${tools}</div>` : ''}${body}</section>`;
const CC = { pri: '#0d6e4f', acc: '#e09a00', bad: '#d1372b', info: '#2a6fdb', mut: '#a3adb8', ok: '#1f9d55', pur: '#7a4fd0', teal: '#139a9a', pink: '#c2417f' };
function chartCfg(type, labels, datasets, o = {}) {
  const fmt = v => o.money ? money0(v) : o.pct ? num(v, 0) + '%' : num(v, o.dec || 0);
  const valAxis = { stacked: !!o.stacked, ticks: { callback: fmt }, grid: { color: '#eef1f4' } }, catAxis = { stacked: !!o.stacked, grid: { display: false } };
  return {
    type, data: { labels, datasets },
    options: {
      responsive: true, maintainAspectRatio: false, indexAxis: o.h ? 'y' : 'x',
      plugins: { legend: { position: 'bottom', labels: { boxWidth: 12, usePointStyle: true } }, tooltip: { callbacks: { label: c => `${c.dataset.label || c.label}: ${fmt(c.raw)}` } } },
      scales: type === 'doughnut' ? {} : (o.h ? { x: valAxis, y: catAxis } : { x: catAxis, y: valAxis }),
    },
  };
}
function downloadCSV(name, rows) {
  const csv = '﻿' + rows.map(r => r.map(c => { const s = typeof c === 'number' ? String(c).replace('.', ',') : String(c ?? ''); return /[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; }).join(';')).join('\n');
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' })); a.download = name + '.csv'; a.click();
}

/* ---------- casca ---------- */
function adminShell() {
  const u = state.user;
  const nav = navFor(u.role);
  const nOS = db.os.filter(o => o.status === 'aberta').length;
  return `<div class="shell"><aside class="side" id="side">
    <div class="brand"><span class="logo">FC</span><div><b>FrotaCheck</b><small>Gestão de frota e serviços</small></div></div>
    <nav>${nav.map(n => n.sep ? `<div class="nsep">${n.sep}</div>` : `<a class="${state.view === n.k || (n.k === 'veiculos' && state.view === 'veiculo') ? 'act' : ''}" onclick="closeSide();go('${n.k}')"><span class="ni">${icon(n.k) || n.i}</span><span>${n.t}</span>${n.k === 'os' && nOS ? `<em class="nb">${nOS}</em>` : ''}</a>`).join('')}</nav>
    <div class="side-foot">${avatar(u)}<div><b>${esc(u.nome)}</b><small>${ROLES[u.role].nome}</small></div><button class="btn ghost sm" onclick="changeOwnPw()" title="Alterar minha senha">${icon('key', 16)}</button><button class="btn ghost sm" onclick="logout()" title="Sair">${icon('logout', 16)}</button></div>
  </aside><div class="side-bg" onclick="closeSide()"></div>
  <main class="main"><header class="top"><button class="menu" onclick="openSide()" aria-label="Menu">☰</button><h1 id="ptitle"></h1><div class="top-r" id="ptools"></div></header><div id="page" class="page"></div></main></div>`;
}
function openSide() { document.body.classList.add('side-open'); }
function closeSide() { document.body.classList.remove('side-open'); }
function renderAdmin() {
  const allowed = navFor(state.user.role).filter(n => n.k).map(n => n.k);
  if (can('gestor', 'gerencial')) allowed.push('veiculo', 'vsform');
  if (!allowed.includes(state.view)) state.view = 'painel';
  const out = PAGES[state.view]();
  document.getElementById('ptitle').textContent = out.title;
  document.getElementById('ptools').innerHTML = out.tools || '';
  document.getElementById('page').innerHTML = out.html;
  if (out.after) out.after();
}

const PAGES = {
  painel() { return state.user.role === 'financeiro' ? pFinPainel() : can('gerencial') ? pExec() : pGestor(); },
  viabilidade: pViab, gargalos: pGargalos, motoristas: pMotoristas, veiculos: pVeiculos, veiculo: pVeiculo, inspecoes: pInspecoes,
  os: pOS, plano: pPlano, abastecimento: pAbast, delegar: pDelegar, vencimentos: pVenc, relatorios: pRel,
  lancamentos: pLanc, financiamentos: pFinanc, usuarios: pUsers,
};

/* =================== PAINEL DO GESTOR =================== */
function pGestor() {
  const V = db.vehicles, cnt = k => V.filter(v => v.status === k).length;
  const al = alerts(), pv = db.plans.map(planInfo), { from, to } = range();
  const osA = db.os.filter(o => ['aberta', 'agendada', 'em_execucao'].includes(o.status));
  const osC = db.os.filter(o => o.status === 'concluida' && inR(o.dataConclusao, from, to));
  const prox = pv.filter(x => x.st !== 'ok').sort((a, b) => (a.previsao || '').localeCompare(b.previsao || '')).slice(0, 8);
  const ckHoje = db.checklists.filter(c => c.data.startsWith(TODAY));
  return {
    title: 'Painel da frota', tools: periodSel(),
    html: `<div class="kpis">
      ${kpi('🚚', 'Frota', V.length, `${cnt('disponivel')} disponíveis`)}
      ${kpi('🛣️', 'Em uso agora', cnt('em_uso'), `${ckHoje.length} checklists hoje`, 'info')}
      ${kpi('🔧', 'Em oficina / parados', cnt('manutencao') + cnt('parado'), cnt('parado') ? `${cnt('parado')} parado(s) aguardando` : '', cnt('manutencao') + cnt('parado') ? 'warn' : '')}
      ${kpi('📋', 'OS em aberto', osA.length, `${osA.filter(o => o.status === 'aberta').length} aguardando análise`, osA.some(o => o.status === 'aberta') ? 'bad' : '')}
      ${kpi('🗓️', 'Preventivas vencidas', pv.filter(x => x.st === 'vencido').length, `${pv.filter(x => x.st === 'proximo').length} próximas (15 dias)`, pv.some(x => x.st === 'vencido') ? 'bad' : 'ok')}
      ${kpi('💸', 'Gasto com manutenção', money0(sum(osC, osCost)), `${osC.filter(o => o.tipo === 'corretiva').length} corretivas • ${osC.filter(o => o.tipo === 'preventiva').length} preventivas`)}
    </div>
    <div class="cols">
      ${card('⚠️ Precisa da sua atenção', al.length ? `<div class="alerts">${al.slice(0, 12).map(a => `<button class="alert ${a.n}" onclick="${a.go}"><span class="ai">${a.i}</span><span><b>${esc(a.t)}</b><small>${esc(a.s || '')}</small></span><span class="go">›</span></button>`).join('')}</div>` : empty('Tudo em ordem 👌'), al.length > 12 ? `<small class="mut">+${al.length - 12}</small>` : '')}
      ${card('🚚 Status da frota agora', `<div class="vgrid">${V.map(vehMini).join('')}</div>`)}
    </div>
    <div class="cols">
      ${card('💸 Gasto de manutenção por mês', '<div class="ch"><canvas id="chM"></canvas></div>')}
      ${card('🔮 Previsão de manutenções', prox.length ? `<table class="tbl compact"><thead><tr><th>Veículo</th><th>Item</th><th>Previsão</th><th></th></tr></thead><tbody>${prox.map(x => `<tr><td>${vlink(x.v)}</td><td>${esc(x.p.item)}</td><td>${x.st === 'vencido' ? '<b class="tbad">Vencido</b>' : fdate(x.previsao)}</td><td>${badge(PLANST[x.st].t, PLANST[x.st].c)}</td></tr>`).join('')}</tbody></table>` : empty('Nenhuma manutenção prevista para os próximos 15 dias'), `<button class="btn ghost sm" onclick="go('plano')">Ver plano</button>`)}
    </div>`,
    after() {
      const M = monthsBack(4);
      const f = (m, t) => sum(db.os.filter(o => o.status === 'concluida' && o.tipo === t && (o.dataConclusao || '').startsWith(m.k)), osCost);
      mkChart('chM', chartCfg('bar', M.map(m => m.t), [
        { label: 'Corretiva', data: M.map(m => f(m, 'corretiva')), backgroundColor: CC.bad, borderRadius: 4 },
        { label: 'Preventiva', data: M.map(m => f(m, 'preventiva')), backgroundColor: CC.pri, borderRadius: 4 },
      ], { money: true, stacked: true }));
    },
  };
}
function vehMini(v) {
  const st = VSTATUS[v.status] || VSTATUS.disponivel;
  const os = db.os.find(o => o.vehicleId === v.id && ['em_execucao', 'aberta'].includes(o.status));
  return `<button class="vmini ${st.c}" onclick="go('veiculo',{id:'${v.id}'})">${vehIcon(v)}<div><b class="placa sm">${v.placa}</b><small>${esc(v.modelo)}</small><small>${num(v.kmAtual)} km</small></div>
  <div class="vm-r">${badge(st.t, st.c)}<small>${v.motoristaAtual ? '👤 ' + esc(usr(v.motoristaAtual).nome.split(' ')[0]) : os ? '🔧 OS #' + os.num : ''}</small></div></button>`;
}

/* =================== PAINEL FINANCEIRO =================== */
function monthTotals(k) {
  const fins = db.fin.filter(f => (f.data || '').startsWith(k));
  const rec = sum(fins.filter(f => f.tipo === 'receita'), f => f.valor);
  const desp = sum(fins.filter(f => f.tipo === 'despesa'), f => f.valor);
  const comb = sum(db.fuel.filter(f => (f.data || '').startsWith(k)), f => f.valor);
  const manut = sum(db.os.filter(o => o.status === 'concluida' && (o.dataConclusao || '').startsWith(k)), osCost);
  const financ = sum(db.financings.filter(f => f.parcelasPagas < f.parcelas), f => f.parcelaValor);
  return { rec, desp, comb, manut, financ, custo: desp + comb + manut + financ };
}
function pFinPainel() {
  const { from, to } = range();
  const fins = db.fin.filter(f => inR(f.data, from, to));
  const rec = sum(fins.filter(f => f.tipo === 'receita'), f => f.valor), desp = sum(fins.filter(f => f.tipo === 'despesa'), f => f.valor);
  const comb = sum(db.fuel.filter(f => inR(f.data, from, to)), f => f.valor);
  const manut = sum(db.os.filter(o => o.status === 'concluida' && inR(o.dataConclusao, from, to)), osCost);
  const ativos = db.financings.filter(f => f.parcelasPagas < f.parcelas);
  const saldo = sum(ativos, f => (f.parcelas - f.parcelasPagas) * f.parcelaValor);
  const parcMes = sum(ativos, f => f.parcelaValor);
  const prox = ativos.map(f => { const d = new Date(TODAY + 'T12:00:00'); let x = new Date(d.getFullYear(), d.getMonth(), f.diaVenc || 10); if (ymd(x) < TODAY) x = new Date(d.getFullYear(), d.getMonth() + 1, f.diaVenc || 10); return { f, d: ymd(x) }; }).sort((a, b) => a.d.localeCompare(b.d));
  const last = [...db.fin].sort((a, b) => b.data.localeCompare(a.data)).slice(0, 8);
  return {
    title: 'Painel financeiro', tools: periodSel() + `<button class="btn pri sm" onclick="finForm(null,'despesa')">+ Despesa</button><button class="btn ok sm" onclick="finForm(null,'receita')">+ Recebimento</button>`,
    html: `<div class="kpis">
      ${kpi('💰', 'Recebido (faturamento)', money0(rec), `${fins.filter(f => f.tipo === 'receita').length} lançamentos`, 'ok')}
      ${kpi('🧾', 'Despesas lançadas', money0(desp), 'pedágio, seguro, salários, multas…')}
      ${kpi('⛽', 'Combustível', money0(comb))}
      ${kpi('🔧', 'Manutenção', money0(manut))}
      ${kpi('🏦', 'Saldo devedor', money0(saldo), `${ativos.length} contratos ativos`, 'warn')}
      ${kpi('📆', 'Parcelas por mês', money0(parcMes))}
    </div>
    <div class="cols">
      ${card('📊 Recebido x gasto por mês', '<div class="ch"><canvas id="chF"></canvas></div>')}
      ${card('📆 Próximas parcelas', prox.length ? `<table class="tbl compact"><tbody>${prox.map(x => `<tr><td><b>${fdate(x.d)}</b></td><td>${esc(x.f.credor)}<br><small class="mut">${x.f.vehicleId ? veh(x.f.vehicleId).placa : 'Geral'} • ${FIN_TIPOS[x.f.tipo]}</small></td><td class="r">${money(x.f.parcelaValor)}</td></tr>`).join('')}</tbody></table>` : empty('Nenhuma parcela em aberto'), `<button class="btn ghost sm" onclick="go('financiamentos')">Ver todos</button>`)}
    </div>
    ${card('🕑 Últimos lançamentos', finTable(last, false), `<button class="btn ghost sm" onclick="go('lancamentos')">Ver todos</button>`)}`,
    after() {
      const M = monthsBack(4), T = M.map(m => monthTotals(m.k));
      mkChart('chF', chartCfg('bar', M.map(m => m.t), [
        { label: 'Recebido', data: T.map(t => t.rec), backgroundColor: CC.ok, borderRadius: 4 },
        { label: 'Gasto total', data: T.map(t => t.custo), backgroundColor: CC.bad, borderRadius: 4 },
      ], { money: true }));
    },
  };
}

/* =================== VISÃO EXECUTIVA (GERENCIAL) =================== */
function pExec() {
  const { L, tot } = fleetStats(); const R = recs();
  const cats = {}; L.forEach(s => Object.entries(s.despCats).forEach(([k, v]) => cats[k] = (cats[k] || 0) + v));
  const rank = [['Combustível', tot.comb], ['Manutenção corretiva', tot.corr], ['Manutenção preventiva', tot.prev], ['Financiamentos e dívidas', tot.financ], ...Object.entries(cats)].sort((a, b) => b[1] - a[1]);
  const maxR = rank[0] ? rank[0][1] : 1;
  const { from, to } = range();
  const bigOS = db.os.filter(o => o.status === 'concluida' && inR(o.dataConclusao, from, to)).sort((a, b) => osCost(b) - osCost(a)).slice(0, 5);
  return {
    title: 'Visão gerencial', tools: periodSel(),
    html: `<div class="kpis">
      ${kpi('💰', 'Faturamento', money0(tot.rec), `${num(tot.kmRod)} km rodados`, 'ok')}
      ${kpi('💸', 'Custo total', money0(tot.custo), `${money(tot.cpk)} por km`)}
      ${kpi(tot.lucro >= 0 ? '📈' : '📉', 'Resultado', money0(tot.lucro), `margem ${pct(tot.margem)}`, tot.lucro >= 0 ? 'ok' : 'bad')}
      ${kpi('🚦', 'Uso da frota', pct(tot.util), `disponibilidade ${pct(tot.disp)}`, tot.util < .6 ? 'warn' : '')}
      ${kpi('😴', 'Dias úteis ociosos', num(tot.idle), 'veículo pronto e sem trabalho', tot.idle > db.vehicles.length * 10 ? 'warn' : '')}
      ${kpi('🔧', 'Dias em oficina', num(tot.maint), `${pct(tot.corr / Math.max(1, tot.corr + tot.prev))} do gasto foi corretivo`, tot.corr > tot.prev ? 'warn' : '')}
    </div>
    ${card('⚖️ Resultado por veículo', `<div class="vcards">${L.map(s => `<button class="vres ${s.parecer.c}" onclick="go('veiculo',{id:'${s.v.id}'})"><div class="vr-h">${vehIcon(s.v)}<b class="placa sm">${s.v.placa}</b>${badge(s.parecer.t, s.parecer.c)}</div><b class="vr-l">${money0(s.lucro)}</b><small>margem ${pct(s.margem)} • uso ${pct(s.util)}</small><div class="ubar"><i class="u" style="width:${s.use / Math.max(1, s.use + s.maint + s.idle) * 100}%"></i><i class="m" style="width:${s.maint / Math.max(1, s.use + s.maint + s.idle) * 100}%"></i><i class="i" style="width:${s.idle / Math.max(1, s.use + s.maint + s.idle) * 100}%"></i></div></button>`).join('')}</div><p class="legend"><i class="u"></i>Rodando <i class="m"></i>Oficina <i class="i"></i>Ocioso</p>`, `<button class="btn ghost sm" onclick="go('viabilidade')">Detalhar</button>`)}
    <div class="cols">
      ${card('💰 Faturamento x custo por veículo', '<div class="ch"><canvas id="chRV"></canvas></div>')}
      ${card('🧾 Para onde vai o dinheiro (maiores despesas)', `<div class="rank">${rank.slice(0, 8).map(([k, v]) => `<div class="rk"><span>${esc(k)}</span><div class="rkb"><i style="width:${v / maxR * 100}%"></i></div><b>${money0(v)}</b></div>`).join('')}</div>
        ${bigOS.length ? `<h4>Maiores serviços de oficina</h4><table class="tbl compact"><tbody>${bigOS.map(o => `<tr onclick="osForm('${o.id}')" class="click"><td>${veh(o.vehicleId).placa}</td><td>${esc(o.descricao)}</td><td>${badge(o.tipo, o.tipo === 'corretiva' ? 'bad' : 'ok')}</td><td class="r">${money0(osCost(o))}</td></tr>`).join('')}</tbody></table>` : ''}`)}
    </div>
    <div class="cols">
      ${card('🚦 Principais gargalos', `<div class="recs">${R.slice(0, 5).map(recHtml).join('')}</div>`, `<button class="btn ghost sm" onclick="go('gargalos')">Ver todos (${R.length})</button>`)}
      ${card('📊 Mês a mês', '<div class="ch"><canvas id="chMM"></canvas></div>')}
    </div>
    ${card('🛠️ Operação agora', pGestorMini())}`,
    after() {
      mkChart('chRV', chartCfg('bar', L.map(s => s.v.placa), [
        { label: 'Faturamento', data: L.map(s => Math.round(s.rec)), backgroundColor: CC.ok, borderRadius: 4 },
        { label: 'Custo total', data: L.map(s => Math.round(s.custo)), backgroundColor: CC.bad, borderRadius: 4 },
      ], { money: true }));
      const M = monthsBack(4), T = M.map(m => monthTotals(m.k));
      mkChart('chMM', chartCfg('bar', M.map(m => m.t), [
        { label: 'Faturamento', data: T.map(t => t.rec), backgroundColor: CC.ok, borderRadius: 4 },
        { label: 'Custo', data: T.map(t => t.custo), backgroundColor: CC.bad, borderRadius: 4 },
        { label: 'Resultado', data: T.map(t => t.rec - t.custo), type: 'line', borderColor: CC.info, backgroundColor: CC.info, tension: .3 },
      ], { money: true }));
    },
  };
}
function pGestorMini() {
  const V = db.vehicles, cnt = k => V.filter(v => v.status === k).length;
  const osA = db.os.filter(o => ['aberta', 'agendada', 'em_execucao'].includes(o.status)).length;
  const venc = db.plans.map(planInfo).filter(x => x.st === 'vencido').length;
  const docs = vencimentos().filter(x => x.dias <= 30).length;
  return `<div class="minis"><button onclick="go('veiculos')"><b>${cnt('em_uso')}</b>em uso</button><button onclick="go('veiculos')"><b>${cnt('disponivel')}</b>disponíveis</button><button onclick="go('os')"><b>${cnt('manutencao') + cnt('parado')}</b>em oficina/parados</button><button onclick="go('os')"><b>${osA}</b>OS abertas</button><button onclick="go('plano',{f:'vencido'})"><b>${venc}</b>preventivas vencidas</button><button onclick="go('vencimentos')"><b>${docs}</b>vencimentos em 30 dias</button></div>`;
}
const recHtml = r => `<div class="rec ${r.n}"><span class="ri">${r.i}</span><div><b>${esc(r.t)}</b><p>${esc(r.s)}</p></div></div>`;

/* =================== VIABILIDADE =================== */
function pViab() {
  const { L, tot } = fleetStats();
  return {
    title: 'Viabilidade por veículo', tools: periodSel() + `<button class="btn ghost sm" onclick="exportViab()">⬇️ CSV</button>`,
    html: `<p class="lead">O resultado de cada veículo = <b>faturamento</b> − (combustível + manutenção + despesas lançadas + parcelas de financiamento/dívida do período). Parecer: <b class="tok">Viável</b> margem ≥ 12% • <b class="twarn">Atenção</b> 0 a 12% • <b class="tbad">Inviável</b> negativo.</p>
    <div class="cols">${card('Resultado no período', '<div class="ch"><canvas id="chL"></canvas></div>')}${card('Como cada veículo usou os dias', '<div class="ch"><canvas id="chU"></canvas></div>')}</div>
    ${card('Detalhamento', `<div class="tscroll"><table class="tbl"><thead><tr><th>Veículo</th><th class="r">Faturamento</th><th class="r">Combustível</th><th class="r">Manutenção<br><small>corr. / prev.</small></th><th class="r">Despesas</th><th class="r">Financ./dívidas</th><th class="r">Resultado</th><th class="r">Margem</th><th class="r">Custo/km</th><th class="r">Fat./km</th><th class="r">Dias<br><small>uso/ofic./ocioso</small></th><th>Parecer</th></tr></thead><tbody>
    ${L.map(s => `<tr class="click" onclick="go('veiculo',{id:'${s.v.id}'})"><td>${vehIcon(s.v)} <b>${s.v.placa}</b><br><small class="mut">${esc(s.v.modelo)}</small></td><td class="r">${money0(s.rec)}</td><td class="r">${money0(s.comb)}</td><td class="r">${money0(s.manut)}<br><small class="mut">${money0(s.corr)} / ${money0(s.prev)}</small></td><td class="r">${money0(s.desp)}</td><td class="r">${money0(s.financ)}</td><td class="r"><b class="${s.lucro >= 0 ? 'tok' : 'tbad'}">${money0(s.lucro)}</b></td><td class="r">${pct(s.margem)}</td><td class="r">${money(s.cpk)}</td><td class="r">${money(s.rpk)}</td><td class="r">${s.use} / ${s.maint} / <b class="${s.idle > s.days * .3 ? 'twarn' : ''}">${s.idle}</b></td><td>${badge(s.parecer.t, s.parecer.c)}</td></tr>`).join('')}
    <tr class="tot"><td>Frota</td><td class="r">${money0(tot.rec)}</td><td class="r">${money0(tot.comb)}</td><td class="r">${money0(tot.corr + tot.prev)}</td><td class="r">${money0(tot.desp)}</td><td class="r">${money0(tot.financ)}</td><td class="r">${money0(tot.lucro)}</td><td class="r">${pct(tot.margem)}</td><td class="r">${money(tot.cpk)}</td><td class="r">${money(tot.kmRod ? tot.rec / tot.kmRod : 0)}</td><td class="r">${tot.use} / ${tot.maint} / ${tot.idle}</td><td></td></tr>
    </tbody></table></div>`)}`,
    after() {
      mkChart('chL', chartCfg('bar', L.map(s => s.v.placa), [{ label: 'Resultado', data: L.map(s => Math.round(s.lucro)), backgroundColor: L.map(s => s.lucro >= 0 ? CC.ok : CC.bad), borderRadius: 4 }], { money: true }));
      mkChart('chU', chartCfg('bar', L.map(s => s.v.placa), [
        { label: 'Rodando', data: L.map(s => s.use), backgroundColor: CC.pri },
        { label: 'Na oficina', data: L.map(s => s.maint), backgroundColor: CC.acc },
        { label: 'Ocioso (dia útil)', data: L.map(s => s.idle), backgroundColor: CC.mut },
      ], { stacked: true, h: true }));
    },
  };
}
function exportViab() {
  const { L } = fleetStats();
  downloadCSV('viabilidade', [['Placa', 'Modelo', 'Faturamento', 'Combustível', 'Manut. corretiva', 'Manut. preventiva', 'Despesas', 'Financiamentos', 'Resultado', 'Margem %', 'Km', 'Custo/km', 'Dias uso', 'Dias oficina', 'Dias ociosos', 'Parecer'],
    ...L.map(s => [s.v.placa, s.v.modelo, s.rec.toFixed(2), s.comb.toFixed(2), s.corr.toFixed(2), s.prev.toFixed(2), s.desp.toFixed(2), s.financ.toFixed(2), s.lucro.toFixed(2), (s.margem * 100).toFixed(1), s.kmRod, s.cpk.toFixed(2), s.use, s.maint, s.idle, s.parecer.t])]);
}

/* =================== GARGALOS =================== */
function pGargalos() {
  const R = recs(), { L } = fleetStats(), wd = fleetIdleByWeekday();
  const todo = {}; db.plans.map(planInfo).filter(x => x.st !== 'ok').forEach(x => (todo[x.v.id] = todo[x.v.id] || []).push(x));
  const agenda = Object.entries(todo).map(([vid, xs]) => { const first = xs.map(x => x.previsao).sort()[0]; const s = suggestDay(vid, first); return { v: veh(vid), xs, s, first }; }).sort((a, b) => a.s.d.localeCompare(b.s.d));
  return {
    title: 'Gargalos e melhorias', tools: periodSel(),
    html: `<div class="cols">
      ${card('🚦 O que está travando o resultado', R.length ? `<div class="recs">${R.map(recHtml).join('')}</div>` : empty('Nenhum gargalo relevante 🎉'))}
      <div>
      ${card('📅 Veículos ociosos por dia da semana', '<div class="ch sm"><canvas id="chW"></canvas></div><p class="mut small">Soma de veículos sem viagem e fora da oficina em cada dia da semana no período. Agende manutenção nos dias mais altos.</p>')}
      ${card('⏳ Tempo parado em oficina', `<table class="tbl compact"><thead><tr><th>Veículo</th><th class="r">Dias</th><th class="r">Quebras</th><th class="r">Dias rodando por quebra</th></tr></thead><tbody>${L.map(s => `<tr><td>${vlink(s.v)}</td><td class="r">${s.maint}</td><td class="r">${s.nCorr}</td><td class="r">${s.nCorr ? num(s.use / s.nCorr, 0) : '—'}</td></tr>`).join('')}</tbody></table>`)}
      </div>
    </div>
    ${card('🗓️ Agenda sugerida de preventivas (nos dias em que o veículo costuma ficar parado)', agenda.length ? `<div class="tscroll"><table class="tbl"><thead><tr><th>Veículo</th><th>Itens</th><th>Prazo</th><th>Sugestão</th><th></th></tr></thead><tbody>${agenda.map(a => `<tr><td>${vlink(a.v)}</td><td>${a.xs.map(x => `${esc(x.p.item)} ${badge(PLANST[x.st].t, PLANST[x.st].c)}`).join('<br>')}</td><td>${a.xs.some(x => x.st === 'vencido') ? '<b class="tbad">Já vencido</b>' : fdate(a.first)}</td><td><b>${WD[weekday(a.s.d)]}, ${fdate(a.s.d)}</b><br><small class="mut">fica ocioso em ${pct(a.s.r)} das ${WD[weekday(a.s.d)].toLowerCase()}s</small></td><td>${can('gestor', 'gerencial') ? `<button class="btn pri sm" onclick="genPrev('${a.v.id}',${esc(JSON.stringify(a.xs.map(x => x.p.id)))})">Agendar OS</button>` : ''}</td></tr>`).join('')}</tbody></table></div>` : empty('Nenhuma preventiva para agendar'))}`,
    after() {
      mkChart('chW', chartCfg('bar', wd.map(x => WD[x.w].slice(0, 3)), [{ label: 'Veículos ociosos', data: wd.map(x => x.c), backgroundColor: wd.map(x => x.w === 0 ? '#d6dbe1' : CC.acc), borderRadius: 4 }]));
    },
  };
}

/* =================== MOTORISTAS =================== */
function pMotoristas() {
  const S = driverStats();
  return {
    title: 'Análise de motoristas', tools: periodSel(),
    html: `<p class="lead">Nota de 0 a 100 baseada em: economia de combustível comparada à referência do veículo, quebras logo após as viagens do motorista, checklists sem retorno e CNH em dia. Informar problemas no checklist <b>conta a favor</b>.</p>
    ${card('', `<div class="tscroll"><table class="tbl"><thead><tr><th>#</th><th>Motorista</th><th class="r">Viagens</th><th class="r">Km</th><th class="r">Checklists</th><th class="r">Problemas informados</th><th class="r">Consumo</th><th class="r">vs. referência</th><th class="r">Perda est. combustível</th><th class="r">Quebras pós-viagem</th><th>CNH</th><th class="r">Nota</th></tr></thead><tbody>
    ${S.map((d, i) => `<tr class="click" onclick="driverDetail('${d.u.id}')"><td>${i + 1}</td><td>${avatar(d.u)} <b>${esc(d.u.nome)}</b></td><td class="r">${d.trips}</td><td class="r">${num(d.km)}</td><td class="r">${d.cks}</td><td class="r">${d.nc}</td><td class="r">${d.kml ? num(d.kml, 2) + ' km/L' : '—'}</td><td class="r">${d.eff ? `<b class="${d.eff >= 1 ? 'tok' : d.eff < .93 ? 'tbad' : 'twarn'}">${d.eff >= 1 ? '+' : ''}${num((d.eff - 1) * 100, 1)}%</b>` : '—'}</td><td class="r">${d.perda ? money0(d.perda) : '—'}</td><td class="r">${d.corr}</td><td>${d.cnhD == null ? '—' : vencBadge(d.cnhD)}</td><td class="r"><span class="score ${d.score >= 80 ? 'ok' : d.score >= 65 ? 'warn' : 'bad'}">${d.score}</span></td></tr>`).join('')}
    </tbody></table></div>`)}
    <div class="cols">${card('Nota dos motoristas', '<div class="ch sm"><canvas id="chD"></canvas></div>')}${card('Km rodados', '<div class="ch sm"><canvas id="chDK"></canvas></div>')}</div>`,
    after() {
      mkChart('chD', chartCfg('bar', S.map(d => d.u.nome.split(' ')[0]), [{ label: 'Nota', data: S.map(d => d.score), backgroundColor: S.map(d => d.score >= 80 ? CC.ok : d.score >= 65 ? CC.acc : CC.bad), borderRadius: 4 }], { h: true }));
      mkChart('chDK', chartCfg('bar', S.map(d => d.u.nome.split(' ')[0]), [{ label: 'Km', data: S.map(d => d.km), backgroundColor: CC.info, borderRadius: 4 }], { h: true }));
    },
  };
}
function driverDetail(id) {
  const d = driverStats().find(x => x.u.id === id); const u = d.u; const { from, to } = range();
  const tr = A().T.filter(t => t.userId === id && inR(t.saida.data, from, to)).sort((a, b) => b.saida.data.localeCompare(a.saida.data)).slice(0, 15);
  const ncs = db.checklists.filter(c => c.userId === id && (c.nc || []).length && inR(c.data, from, to));
  modal(`<h2>${avatar(u)} ${esc(u.nome)} <span class="score ${d.score >= 80 ? 'ok' : d.score >= 65 ? 'warn' : 'bad'}">${d.score}</span></h2>
  <div class="kpis sm">${kpi('🛣️', 'Viagens', d.trips)}${kpi('📏', 'Km', num(d.km))}${kpi('⛽', 'Consumo', d.kml ? num(d.kml, 2) + ' km/L' : '—', d.eff ? `${num((d.eff - 1) * 100, 1)}% vs ref.` : '')}${kpi('🔧', 'Quebras pós-viagem', d.corr)}${kpi('🪪', 'CNH', u.cnh || '—', u.cnhVenc ? 'vence ' + fdate(u.cnhVenc) : '')}</div>
  <h3>Últimas viagens</h3><table class="tbl compact"><thead><tr><th>Saída</th><th>Veículo</th><th class="r">Km</th><th>Retorno</th></tr></thead><tbody>${tr.map(t => `<tr><td>${fdt(t.saida.data)}</td><td>${veh(t.vehicleId).placa}</td><td class="r">${num(t.km)}</td><td>${t.retorno ? fdt(t.retorno.data) : badge('Em viagem', 'info')}</td></tr>`).join('')}</tbody></table>
  <h3>Problemas que informou (${ncs.length})</h3>${ncs.length ? `<ul class="nclist">${ncs.map(c => `<li><a onclick="checklistDetail('${c.id}')">${fdate(c.data)} • ${veh(c.vehicleId).placa}</a>: ${c.nc.map(n => esc(n.t)).join(', ')}</li>`).join('')}</ul>` : '<p class="mut">Nenhum.</p>'}`, { wide: true });
}

/* =================== VEÍCULOS =================== */
function pVeiculos() {
  const { from, to } = range();
  return {
    title: 'Veículos', tools: `<input class="sel search" placeholder="🔎 Buscar placa ou modelo" oninput="filterRows(this.value,'#vtbl tbody tr')">${can('gestor', 'gerencial') ? `<button class="btn pri sm" onclick="newVehicle()">+ Cadastrar veículo</button>` : ''}`,
    html: card('', `<div class="tscroll"><table class="tbl" id="vtbl"><thead><tr><th>Veículo</th><th>Categoria</th><th class="r">KM atual</th><th>Status</th><th>Motorista</th><th>Próxima preventiva</th><th>Vencimentos</th><th class="r">Gasto manut. (${state.period}d)</th></tr></thead><tbody>
    ${db.vehicles.map(v => {
      const pv = db.plans.filter(p => p.vehicleId === v.id).map(planInfo).sort((a, b) => ({ vencido: 0, proximo: 1, ok: 2 }[a.st] - { vencido: 0, proximo: 1, ok: 2 }[b.st]) || (a.previsao || '').localeCompare(b.previsao || ''))[0];
      const vc = vencimentos().filter(x => x.vid === v.id)[0];
      const gm = sum(db.os.filter(o => o.vehicleId === v.id && o.status === 'concluida' && inR(o.dataConclusao, from, to)), osCost);
      const st = VSTATUS[v.status];
      return `<tr class="click" onclick="go('veiculo',{id:'${v.id}'})"><td>${vehIcon(v)} <b class="placa sm">${v.placa}</b> <span class="mut">${esc(v.marca)} ${esc(v.modelo)} ${v.ano || ''}</span></td><td>${esc(v.cat || '')}</td><td class="r">${num(v.kmAtual)}</td><td>${badge(st.t, st.c)}</td><td>${v.motoristaAtual ? esc(usr(v.motoristaAtual).nome) : `<span class="mut">${esc(usr(v.motoristaPadrao).nome)} (padrão)</span>`}</td><td>${pv ? `${badge(PLANST[pv.st].t, PLANST[pv.st].c)} <small>${esc(pv.p.item)}</small>` : '—'}</td><td>${vc ? `${vencBadge(vc.dias)} <small>${esc(vc.o === 'Seguro' ? 'Seguro' : vc.tipo)}</small>` : '—'}</td><td class="r">${money0(gm)}</td></tr>`;
    }).join('')}</tbody></table></div>`),
  };
}
function filterRows(q, sel) { q = q.toLowerCase(); document.querySelectorAll(sel).forEach(tr => tr.style.display = tr.textContent.toLowerCase().includes(q) ? '' : 'none'); }
function newVehicle() { modal(`<h2>Cadastrar veículo</h2>${vehicleForm(null)}`, { wide: true }); }

function pVeiculo() {
  const v = byId('vehicles', state.params.id);
  if (!v) return { title: 'Veículo', html: empty('Veículo não encontrado') };
  const tab = state.params.tab || 'resumo'; const { from, to } = range(); const s = vStats(v, from, to);
  const tabs = [['resumo', '📊 Resumo'], ['dados', '📝 Dados e documentos'], ['plano', '🗓️ Plano'], ['manut', '🔧 Manutenções'], ['insp', '📋 Inspeções'], ['abast', '⛽ Abastecimentos'], ['serv', '🧰 Serviços externos']];
  if (can('financeiro', 'gerencial')) tabs.push(['fin', '💰 Financeiro']);
  const st = VSTATUS[v.status];
  let body = '', after = null;
  if (tab === 'resumo') {
    const pv = db.plans.filter(p => p.vehicleId === v.id).map(planInfo).filter(x => x.st !== 'ok');
    const lastOS = db.os.filter(o => o.vehicleId === v.id).sort((a, b) => b.dataAbertura.localeCompare(a.dataAbertura)).slice(0, 5);
    const vc = vencimentos().filter(x => x.vid === v.id);
    body = `<div class="kpis">
      ${kpi('🔢', 'KM atual', num(v.kmAtual), `${num(avgKmDay(v.id), 0)} km/dia (30d)`)}
      ${kpi('🚦', 'Uso no período', pct(s.util), `${s.use} rodando • ${s.maint} oficina • ${s.idle} ocioso`, s.util < .55 ? 'warn' : '')}
      ${kpi('⛽', 'Consumo', s.kml ? num(s.kml, 2) + ' km/L' : '—', `referência ${num(v.consumoRef, 2)} km/L`, s.kml && s.kml < v.consumoRef * .92 ? 'warn' : '')}
      ${kpi('🔧', 'Manutenção', money0(s.manut), `${s.nCorr} corretivas • ${s.nPrev} preventivas`)}
      ${kpi('💸', 'Custo por km', money(s.cpk), `custo total ${money0(s.custo)}`)}
      ${can('financeiro', 'gerencial') ? kpi(s.lucro >= 0 ? '📈' : '📉', 'Resultado', money0(s.lucro), `margem ${pct(s.margem)} • ${s.parecer.t}`, s.parecer.c) : ''}
    </div>
    <div class="cols">
      ${card('🗓️ Manutenções a fazer', pv.length ? `<table class="tbl compact"><tbody>${pv.map(x => `<tr><td>${esc(x.p.item)}</td><td>${x.st === 'vencido' ? '<b class="tbad">Vencido</b>' : 'Previsto ' + fdate(x.previsao)}</td><td>${badge(PLANST[x.st].t, PLANST[x.st].c)}</td></tr>`).join('')}</tbody></table>${can('gestor', 'gerencial') ? `<button class="btn pri sm" onclick="genPrev('${v.id}',${esc(JSON.stringify(pv.map(x => x.p.id)))})">Gerar OS preventiva com estes itens</button>` : ''}` : empty('Plano em dia ✅'))}
      ${card('📄 Vencimentos', vc.length ? `<table class="tbl compact"><tbody>${vc.map(x => `<tr><td>${esc(x.o === 'Seguro' ? 'Seguro' : x.tipo)}</td><td>${fdate(x.venc)}</td><td>${vencBadge(x.dias)}</td></tr>`).join('')}</tbody></table>` : empty('Nenhum documento cadastrado'))}
    </div>
    ${card('🔧 Últimas ordens de serviço', osTable(lastOS))}`;
  } else if (tab === 'dados') body = card('', vehicleForm(v));
  else if (tab === 'plano') body = card('', planTable(db.plans.filter(p => p.vehicleId === v.id).map(planInfo), false), `<button class="btn pri sm" onclick="planForm(null,'${v.id}')">+ Item no plano</button>`);
  else if (tab === 'manut') body = card('', osTable(db.os.filter(o => o.vehicleId === v.id).sort((a, b) => b.dataAbertura.localeCompare(a.dataAbertura))), `<button class="btn pri sm" onclick="osForm(null,{vehicleId:'${v.id}'})">+ Nova OS</button>`);
  else if (tab === 'serv') body = card('', svTable((db.servicos || []).filter(x => x.vehicleId === v.id).sort((a, b) => (b.data || '').localeCompare(a.data || ''))), can('gestor', 'gerencial') ? `<button class="btn pri sm" onclick="servicoForm()">+ Novo serviço</button>` : '');
  else if (tab === 'insp') body = card('', ckTable(db.checklists.filter(c => c.vehicleId === v.id).sort((a, b) => b.data.localeCompare(a.data)).slice(0, 100)));
  else if (tab === 'abast') {
    const F = db.fuel.filter(f => f.vehicleId === v.id).sort((a, b) => a.data.localeCompare(b.data));
    body = card('Consumo ao longo do tempo (km/L)', '<div class="ch sm"><canvas id="chVF"></canvas></div>') + card('', fuelTable([...F].reverse()), `<button class="btn pri sm" onclick="fuelForm('${v.id}')">+ Abastecimento</button>`);
    after = () => mkChart('chVF', chartCfg('line', F.filter(f => f.kmTrecho).map(f => fdate(f.data).slice(0, 5)), [
      { label: 'km/L', data: F.filter(f => f.kmTrecho).map(f => +(f.kmTrecho / f.litros).toFixed(2)), borderColor: CC.pri, backgroundColor: CC.pri, tension: .3 },
      { label: 'Referência', data: F.filter(f => f.kmTrecho).map(() => v.consumoRef), borderColor: CC.mut, borderDash: [5, 5], pointRadius: 0 },
    ], { dec: 2 }));
  } else if (tab === 'fin') {
    const fins = db.fin.filter(f => f.vehicleId === v.id).sort((a, b) => b.data.localeCompare(a.data));
    const fc = db.financings.filter(f => f.vehicleId === v.id);
    body = `<div class="kpis">${kpi('💰', 'Faturamento', money0(s.rec), '', 'ok')}${kpi('💸', 'Custo total', money0(s.custo))}${kpi('📈', 'Resultado', money0(s.lucro), pct(s.margem), s.parecer.c)}${kpi('🏷️', 'Valor de aquisição', money0(v.valorAquisicao))}</div>
    ${fc.length ? card('🏦 Financiamentos e dívidas', fc.map(finCard).join('')) : ''}
    ${card('Lançamentos', finTable(fins, true), `<button class="btn pri sm" onclick="finForm(null,'despesa','${v.id}')">+ Despesa</button><button class="btn ok sm" onclick="finForm(null,'receita','${v.id}')">+ Recebimento</button>`)}`;
  }
  return {
    title: `${v.placa} — ${v.marca} ${v.modelo}`,
    tools: `${periodSel()}${can('gestor', 'gerencial') ? `<select class="sel" onchange="setVStatus('${v.id}',this.value)">${Object.entries(VSTATUS).map(([k, x]) => `<option value="${k}" ${v.status === k ? 'selected' : ''}>${x.t}</option>`).join('')}</select>` : ''}`,
    html: `<div class="vhead">${vehIcon(v)}<div><b class="placa">${v.placa}</b><span>${esc(v.marca)} ${esc(v.modelo)} • ${v.ano || ''} • ${esc(v.cat || '')}</span></div>${badge(st.t, st.c)}${v.motoristaAtual ? `<span class="chip">👤 ${esc(usr(v.motoristaAtual).nome)}</span>` : ''}<button class="btn ghost sm" onclick="go('veiculos')">← Todos</button></div>
    <div class="tabs">${tabs.map(([k, t]) => `<button class="${tab === k ? 'act' : ''}" onclick="go('veiculo',{id:'${v.id}',tab:'${k}'})">${t}</button>`).join('')}</div>${body}`,
    after,
  };
}
function setVStatus(id, st) {
  const v = byId('vehicles', id);
  if (v.status === 'em_uso' && st !== 'em_uso' && !confirm('Este veículo está com um motorista (sem checklist de retorno). Mudar mesmo assim?')) return render();
  v.status = st; if (st !== 'em_uso') v.motoristaAtual = null; save(); toast('Status atualizado', 'ok'); render();
}
function vehicleForm(v) {
  const isNew = !v;
  v = v || { tipo: 'pesado', status: 'disponivel', docs: [{ tipo: 'CRLV / Licenciamento', numero: '', vencimento: '' }, { tipo: 'Aferição do tacógrafo (INMETRO)', numero: '', vencimento: '' }], seguro: {}, psi: 100, consumoRef: 3 };
  const sg = v.seguro || {};
  const dis = can('gestor', 'gerencial') ? '' : 'disabled';
  return `<form id="vform" class="form" onsubmit="event.preventDefault();saveVehicle('${isNew ? '' : v.id}')"><fieldset ${dis}>
  <h4>Identificação</h4><div class="fgrid">
    ${fld('Placa *', inp('placa', v.placa, 'text', 'required maxlength="8" style="text-transform:uppercase"'))}${fld('Marca', inp('marca', v.marca))}${fld('Modelo *', inp('modelo', v.modelo, 'text', 'required'))}${fld('Ano', inp('ano', v.ano, 'number'))}
    ${fld('Categoria', inp('cat', v.cat, 'text', 'placeholder="Ex.: Truck baú"'))}${fld('Porte', `<select name="tipo">${opts(Object.entries(TIPOS_VEIC), v.tipo)}</select>`)}${fld('RENAVAM', inp('renavam', v.renavam))}${fld('Chassi', inp('chassi', v.chassi))}
    ${fld('KM atual', kmIn('kmAtual', v.kmAtual))}${fld('Motorista padrão', `<select name="motoristaPadrao">${uOpts(v.motoristaPadrao, 'motorista', '—')}</select>`)}${fld('Valor de aquisição (R$)', inp('valorAquisicao', v.valorAquisicao, 'number', 'step="0.01"'))}
  </div>
  <h4>Dados do veículo (documento / seguro)</h4><div class="fgrid">
    ${fld('Ano modelo', inp('anoModelo', v.anoModelo, 'number'))}${fld('Combustível', `<select name="combustivel">${opts(['', 'Flex', 'Gasolina', 'Etanol', 'Diesel', 'GNV', 'Elétrico', 'Híbrido'], v.combustivel || '')}</select>`)}${fld('Lotação (pessoas)', inp('lotacao', v.lotacao, 'number'))}${fld('Código FIPE', inp('codFipe', v.codFipe, 'text', 'placeholder="000000-0"'))}
    ${fld('Tipo de utilização', inp('tipoUso', v.tipoUso, 'text', 'placeholder="Ex.: Comercial - Atividade profissional"'))}${fld('Dispositivo em comodato', inp('comodato', v.comodato))}${fld('Condição exclusiva', inp('condicaoExclusiva', v.condicaoExclusiva))}
    ${['chassiRemarcado:Chassi remarcado', 'zeroKm:Zero km', 'blindado:Veículo blindado', 'kitGas:Kit gás', 'isencaoFiscal:Isenção fiscal'].map(x => { const [k, t] = x.split(':'); return fld(t, `<select name="${k}">${opts([['nao', 'Não'], ['sim', 'Sim']], v[k] === 'sim' ? 'sim' : 'nao')}</select>`); }).join('')}
  </div>
  <h4>Óleos, filtros e pneus</h4><div class="fgrid">
    ${fld('Óleo do motor', inp('oleoMotor', v.oleoMotor, 'text', 'placeholder="Ex.: 15W40 CK-4 — 38 L"'))}${fld('Óleo câmbio / diferencial', inp('oleoCambio', v.oleoCambio))}
    ${fld('Filtro de óleo', inp('filtroOleo', v.filtroOleo))}${fld('Filtro de ar', inp('filtroAr', v.filtroAr))}${fld('Filtro de combustível', inp('filtroComb', v.filtroComb))}${fld('Filtro de cabine', inp('filtroCabine', v.filtroCabine))}
    ${fld('Calibragem recomendada (PSI)', inp('psi', v.psi, 'number'))}${fld('Consumo de referência (km/L)', inp('consumoRef', v.consumoRef, 'number', 'step="0.1"'))}
  </div>
  <h4>Seguro</h4><div class="fgrid">
    ${fld('Seguradora', inp('seg_seguradora', sg.seguradora))}${fld('Apólice', inp('seg_apolice', sg.apolice))}${fld('Vencimento', inp('seg_vencimento', sg.vencimento, 'date'))}${fld('Prêmio anual (R$)', inp('seg_premio', sg.premio, 'number', 'step="0.01"'))}
  </div>
  <h4>Documentos e vencimentos</h4><div id="docrows">${(v.docs || []).map(docRow).join('')}</div>
  <button type="button" class="btn ghost sm" onclick="document.getElementById('docrows').insertAdjacentHTML('beforeend',docRow({tipo:'',numero:'',vencimento:''}))">+ Documento</button>
  ${fld('Observações', `<textarea name="obs" rows="2">${esc(v.obs || '')}</textarea>`, 'full')}
  </fieldset>${dis ? '' : `<div class="factions">${!isNew && can('gerencial') ? `<button type="button" class="btn ghost danger" onclick="delVehicle('${v.id}')">Excluir veículo</button>` : ''}<button class="btn pri">💾 Salvar</button></div>`}</form>`;
}
const docRow = d => `<div class="docrow"><input placeholder="Documento (ex.: CRLV)" class="d_tipo" value="${esc(d.tipo)}"><input placeholder="Número" class="d_num" value="${esc(d.numero)}"><input type="date" class="d_venc" value="${esc(d.vencimento)}"><button type="button" class="btn ghost sm" onclick="this.parentNode.remove()">✕</button></div>`;
function saveVehicle(id) {
  const f = formData('vform'); const placa = (f.placa || '').toUpperCase().trim();
  if (db.vehicles.some(x => x.placa === placa && x.id !== id)) return toast('Já existe um veículo com esta placa', 'bad');
  const isNew = !id; const v = isNew ? { id: uid(), status: 'disponivel', motoristaAtual: null } : byId('vehicles', id);
  Object.assign(v, {
    placa, marca: f.marca, modelo: f.modelo, ano: +f.ano || '', cat: f.cat, tipo: f.tipo, renavam: f.renavam, chassi: f.chassi, kmAtual: +f.kmAtual || 0,
    motoristaPadrao: f.motoristaPadrao, valorAquisicao: +f.valorAquisicao || 0, oleoMotor: f.oleoMotor, oleoCambio: f.oleoCambio, filtroOleo: f.filtroOleo,
    filtroAr: f.filtroAr, filtroComb: f.filtroComb, filtroCabine: f.filtroCabine, psi: +f.psi || 0, consumoRef: +f.consumoRef || 0, obs: f.obs,
    anoModelo: +f.anoModelo || '', combustivel: f.combustivel, lotacao: +f.lotacao || '', codFipe: f.codFipe, tipoUso: f.tipoUso, comodato: f.comodato, condicaoExclusiva: f.condicaoExclusiva,
    chassiRemarcado: f.chassiRemarcado, zeroKm: f.zeroKm, blindado: f.blindado, kitGas: f.kitGas, isencaoFiscal: f.isencaoFiscal,
    seguro: { seguradora: f.seg_seguradora, apolice: f.seg_apolice, vencimento: f.seg_vencimento, premio: +f.seg_premio || 0 },
    docs: [...document.querySelectorAll('#docrows .docrow')].map(r => ({ tipo: r.querySelector('.d_tipo').value.trim(), numero: r.querySelector('.d_num').value, vencimento: r.querySelector('.d_venc').value })).filter(d => d.tipo),
  });
  if (isNew) { db.vehicles.push(v); planTpl(v.tipo).forEach(p => db.plans.push({ id: uid(), vehicleId: v.id, item: p.item, intervaloKm: p.km, intervaloDias: p.dias, ultimoKm: v.kmAtual, ultimaData: TODAY, custoEstimado: p.custo })); }
  save(); closeModal(); toast(isNew ? 'Veículo cadastrado com plano de manutenção padrão' : 'Veículo salvo', 'ok'); go('veiculo', { id: v.id, tab: isNew ? 'resumo' : 'dados' });
}
function delVehicle(id) {
  if (!confirm('Excluir este veículo e todo o histórico dele (checklists, OS, abastecimentos, lançamentos)? Não dá para desfazer.')) return;
  db.vehicles = db.vehicles.filter(v => v.id !== id);
  ['checklists', 'os', 'plans', 'fuel', 'fin', 'tasks'].forEach(c => db[c] = db[c].filter(x => x.vehicleId !== id));
  db.financings.forEach(f => { if (f.vehicleId === id) f.vehicleId = ''; });
  save(); toast('Veículo excluído'); go('veiculos');
}

/* =================== INSPEÇÕES =================== */
function pInspecoes() {
  const p = state.params;
  const L = db.checklists.filter(c => (!p.vid || c.vehicleId === p.vid) && (!p.tipo || c.tipo === p.tipo) && (!p.nc || (c.nc || []).length) && (!p.uid || c.userId === p.uid)).sort((a, b) => b.data.localeCompare(a.data));
  const hoje = db.checklists.filter(c => c.data.startsWith(TODAY));
  const semRet = A().T.filter(t => !t.retorno && t.saida.data.slice(0, 10) < TODAY);
  return {
    title: 'Inspeções (checklists)',
    tools: `<select class="sel" onchange="setP('vid',this.value)">${vOpts(p.vid, 'Todos os veículos')}</select><select class="sel" onchange="setP('uid',this.value)">${uOpts(p.uid, 'motorista', 'Todos os motoristas')}</select><select class="sel" onchange="setP('tipo',this.value)">${opts([['', 'Saída e retorno'], ['saida', 'Saída'], ['retorno', 'Retorno'], ['extra', 'Extra']], p.tipo)}</select><label class="chk"><input type="checkbox" ${p.nc ? 'checked' : ''} onchange="setP('nc',this.checked)"> Só com problema</label>`,
    html: `<div class="kpis">${kpi('📋', 'Checklists hoje', hoje.length)}${kpi('⚠️', 'Com problema (filtro)', L.filter(c => (c.nc || []).length).length, `de ${L.length}`)}${kpi('⏳', 'Saídas sem retorno (dias anteriores)', semRet.length, semRet.map(t => veh(t.vehicleId).placa).join(', '), semRet.length ? 'warn' : '')}</div>
    ${card('', ckTable(L.slice(0, 200)) + (L.length > 200 ? `<p class="mut">Mostrando 200 de ${L.length}. Use os filtros.</p>` : ''))}`,
  };
}
function ckTable(L) {
  if (!L.length) return empty('Nenhum checklist encontrado');
  return `<div class="tscroll"><table class="tbl"><thead><tr><th>Data</th><th>Tipo</th><th>Veículo</th><th>Motorista</th><th class="r">KM</th><th>Comb.</th><th>Problemas</th><th>Fotos</th><th>OS</th></tr></thead><tbody>${L.map(c => {
    const nf = Object.keys(c.fotos || {}).length; const os = c.osId ? byId('os', c.osId) : null;
    return `<tr class="click" onclick="checklistDetail('${c.id}')"><td>${fdt(c.data)}</td><td>${badge(TIPO_CK[c.tipo].replace('Checklist de ', ''), c.tipo === 'saida' ? 'ok' : c.tipo === 'retorno' ? 'info' : 'mut')}</td><td><b>${veh(c.vehicleId).placa}</b></td><td>${esc(usr(c.userId).nome)}</td><td class="r">${num(c.km)}</td><td>${fuelTxt(c.combustivel)}</td><td>${(c.nc || []).length ? `<span class="tbad">⚠️ ${c.nc.map(n => esc(n.t)).join(', ')}</span>` : '<span class="tok">✔ OK</span>'}</td><td>${nf ? '📸 ' + nf : '—'}</td><td>${os ? badge('#' + os.num, OSSTATUS[os.status].c) : ''}</td></tr>`;
  }).join('')}</tbody></table></div>`;
}
function checklistDetail(id) {
  const c = byId('checklists', id); const v = veh(c.vehicleId);
  const s = c.tipo === 'retorno' ? db.checklists.find(x => x.tipo === 'saida' && x.tripId === c.tripId) : null;
  const os = c.osId ? byId('os', c.osId) : null;
  const tires = c.pneus ? Object.entries(c.pneus) : [];
  const canAdmin = state.user.role !== 'motorista';
  modal(`<div class="ckd">
  <h2>${TIPO_CK[c.tipo]} — ${v.placa}</h2>
  <p class="mut">${fdt(c.data)} • ${esc(usr(c.userId).nome)} • KM ${num(c.km)}${s ? ` (rodou ${num(c.km - s.km)} km desde ${fdt(s.data)})` : ''} • Combustível ${fuelTxt(c.combustivel)}${c.inicio ? ` • iniciado ${fdt(c.inicio)}` : ''}</p>
  ${c.demo ? '<p class="hint">Registro de demonstração (gerado sem fotos).</p>' : ''}
  <div class="ident">${c.selfie ? `<figure>${mediaTag(c.selfie, 'selfie-lg')}<figcaption>Selfie</figcaption></figure>` : ''}${c.assinatura ? `<figure><img class="sig-lg" src="${c.assinatura}" alt="assinatura"><figcaption>Assinatura</figcaption></figure>` : ''}</div>
  <h3>${(c.nc || []).length ? `⚠️ Não conformidades (${c.nc.length})` : '✅ Sem não conformidades'}</h3>
  ${(c.nc || []).map(n => `<div class="ncbox"><b>👎 ${esc(n.t)}</b>${n.obs ? `<p>${esc(n.obs)}</p>` : ''}${(n.media || []).length ? `<div class="gal">${n.media.map(m => mediaTag(m)).join('')}</div>` : ''}</div>`).join('')}
  ${canAdmin && (c.nc || []).length ? (os ? `<p><button class="btn ghost sm" onclick="closeModal();osForm('${os.id}')">🔧 Ver OS #${os.num} (${OSSTATUS[os.status].t})</button></p>` : `<p><button class="btn pri sm" onclick="ckToOS('${c.id}')">🔧 Abrir OS</button></p>`) : ''}
  ${Object.keys(c.fotos || {}).length ? `<h3>📸 Fotos do veículo</h3><div class="gal lbl">${ANGLES.filter(a => c.fotos[a.k]).map(a => `<figure>${mediaTag(c.fotos[a.k])}<figcaption>${a.t}</figcaption></figure>`).join('')}</div>` : ''}
  ${(c.videos || []).length ? `<h3>🎥 Vídeos</h3><div class="gal">${c.videos.map(m => mediaTag(m)).join('')}</div>` : ''}
  ${tires.length ? `<h3>🛞 Pneus</h3><table class="tbl compact"><thead><tr><th>Posição</th><th>Estado</th><th class="r">Calibragem</th></tr></thead><tbody>${tires.map(([k, t]) => `<tr><td>${TIRE_NAMES[k]}</td><td>${t.ok ? '<span class="tok">✔ Bom</span>' : '<span class="tbad">✖ Problema</span>'}</td><td class="r">${t.psi} PSI ${v.psi && Math.abs(t.psi - v.psi) / v.psi > .1 ? badge(`ref. ${v.psi}`, 'warn') : ''}</td></tr>`).join('')}</tbody></table>` : ''}
  ${c.itens && Object.keys(c.itens).length ? `<h3>🔍 Itens inspecionados</h3><div class="itgrid">${CK_GROUPS.map(g => `<div><h4>${g.icon} ${g.g}</h4>${g.itens.map(i => { const x = c.itens[i.k]; return `<div class="it ${x && x.ok === false ? 'nok' : ''}">${x ? (x.ok ? '✔' : '✖') : '–'} ${esc(i.t)}</div>`; }).join('')}</div>`).join('')}</div>` : ''}
  ${c.obs ? `<h3>Observação</h3><p>${esc(c.obs)}</p>` : ''}
  <div class="factions noprint">${isMaster() ? `<button class="btn ghost danger" onclick="ckDel('${c.id}')">Excluir checklist</button>` : ''}<button class="btn ghost" onclick="window.print()">🖨️ Imprimir</button></div></div>`, { wide: true });
}
function ckDel(id) {
  if (!isMaster()) return;
  const c = byId('checklists', id); if (!confirm(`Excluir o checklist de ${TIPO_CK[c.tipo]} de ${veh(c.vehicleId).placa} (${fdt(c.data)})? Não dá para desfazer.`)) return;
  db.checklists = db.checklists.filter(x => x.id !== id); db.os.forEach(o => { if (o.checklistId === id) o.checklistId = null; });
  save(); closeModal(); render(); toast('Checklist excluído');
}
function ckToOS(id) {
  const c = byId('checklists', id);
  const os = createOS({ vehicleId: c.vehicleId, tipo: 'corretiva', origem: 'checklist', solicitanteId: c.userId, categoria: 'Inspeção', descricao: 'Problemas no checklist: ' + c.nc.map(n => n.t).join('; '), prioridade: c.nc.some(n => GRAVE.includes(n.k)) ? 'alta' : 'media', km: c.km, media: c.nc.flatMap(n => n.media || []), checklistId: c.id });
  c.osId = os.id; save(); closeModal(); osForm(os.id);
}

/* =================== ORDENS DE SERVIÇO =================== */
function pOS() {
  const p = state.params, st = p.st || 'ativas';
  const G = { ativas: o => ['aberta', 'agendada', 'em_execucao'].includes(o.status), aberta: o => o.status === 'aberta', agendada: o => o.status === 'agendada', em_execucao: o => o.status === 'em_execucao', concluida: o => o.status === 'concluida', todas: () => true };
  const base = db.os.filter(o => (!p.tipo || o.tipo === p.tipo) && (!p.vid || o.vehicleId === p.vid));
  const L = base.filter(G[st]).sort((a, b) => b.dataAbertura.localeCompare(a.dataAbertura));
  const open = p.open; delete p.open;
  const labels = { ativas: 'Em andamento', aberta: 'Aguardando análise', agendada: 'Agendadas', em_execucao: 'Em execução', concluida: 'Concluídas', todas: 'Todas' };
  return {
    title: 'Manutenções (ordens de serviço)',
    tools: `<select class="sel" onchange="setP('vid',this.value)">${vOpts(p.vid, 'Todos os veículos')}</select><select class="sel" onchange="setP('tipo',this.value)">${opts([['', 'Corretiva e preventiva'], ['corretiva', 'Corretiva'], ['preventiva', 'Preventiva']], p.tipo)}</select><button class="btn pri sm" onclick="osForm(null)">+ Nova OS</button>`,
    html: `<div class="chips">${Object.keys(G).map(k => `<button class="${st === k ? 'act' : ''}" onclick="setP('st','${k}')">${labels[k]} <em>${base.filter(G[k]).length}</em></button>`).join('')}</div>${card('', osTable(L.slice(0, 300)))}`,
    after() { if (open) osForm(open); },
  };
}
function osTable(L) {
  if (!L.length) return empty('Nenhuma ordem de serviço');
  return `<div class="tscroll"><table class="tbl"><thead><tr><th>Nº</th><th>Veículo</th><th>Tipo</th><th>Problema / serviço</th><th>Origem</th><th>Prioridade</th><th>Status</th><th>Abertura</th><th>Dias parado</th><th class="r">Custo</th></tr></thead><tbody>${L.map(o => {
    const dp = o.dataInicio ? diffDays(o.dataInicio, o.dataConclusao || TODAY) + 1 : '';
    return `<tr class="click" onclick="osForm('${o.id}')"><td><b>#${o.num}</b></td><td>${veh(o.vehicleId).placa}</td><td>${badge(o.tipo === 'corretiva' ? 'Corretiva' : 'Preventiva', o.tipo === 'corretiva' ? 'bad' : 'ok')}</td><td>${esc(o.categoria ? o.categoria + ': ' : '')}${esc(o.descricao)}${(o.media || []).length ? ` <span class="mut">📎${o.media.length}</span>` : ''}</td><td><small>${ORIGEM[o.origem] || ''}<br>${esc(usr(o.solicitanteId).nome)}</small></td><td>${badge(PRIOR[o.prioridade] ? PRIOR[o.prioridade].t : '', PRIOR[o.prioridade] ? PRIOR[o.prioridade].c : '')}</td><td>${badge(OSSTATUS[o.status].t, OSSTATUS[o.status].c)}</td><td>${fdate(o.dataAbertura)}</td><td class="r">${dp}</td><td class="r">${osCost(o) ? money0(osCost(o)) : '—'}</td></tr>`;
  }).join('')}</tbody></table></div>`;
}
let OSM = [];
function osForm(id, preset = {}) {
  const o = id ? byId('os', id) : { tipo: 'corretiva', status: 'aberta', prioridade: 'media', dataAbertura: nowISO(), origem: 'gestor', solicitanteId: state.user.id, media: [], planIds: [], ...preset };
  if (!o) return;
  if (!id && o.vehicleId && o.km == null) o.km = veh(o.vehicleId).kmAtual;
  OSM = [...(o.media || [])];
  const ck = o.checklistId ? byId('checklists', o.checklistId) : null;
  const cats = [...new Set(['Revisão preventiva', 'Inspeção', ...MCATS.map(c => c.t), o.categoria].filter(Boolean))];
  const forn = [...new Set(db.os.map(x => x.fornecedor).filter(Boolean))];
  modal(`<h2>${id ? `OS #${o.num}` : 'Nova ordem de serviço'} ${id ? badge(OSSTATUS[o.status].t, OSSTATUS[o.status].c) : ''}</h2>
  ${id ? `<p class="mut">${ORIGEM[o.origem] || ''} • aberta por ${esc(usr(o.solicitanteId).nome)} em ${fdt(o.dataAbertura)}${ck ? ` • <a onclick="checklistDetail('${ck.id}')">ver checklist</a>` : ''}</p>` : ''}
  ${(o.media || []).length && o.origem !== 'gestor' ? `<div class="gal">${o.media.map(m => mediaTag(m)).join('')}</div>` : ''}
  <form id="osform" class="form" onsubmit="event.preventDefault();saveOS('${id || ''}')"><div class="fgrid">
    ${fld('Veículo *', `<select name="vehicleId" required onchange="document.getElementById('osplans').innerHTML=osPlans(this.value,[])">${vOpts(o.vehicleId, 'Selecione')}</select>`)}
    ${fld('Tipo', `<select name="tipo">${opts([['corretiva', 'Corretiva (conserto)'], ['preventiva', 'Preventiva (plano)']], o.tipo)}</select>`)}
    ${fld('Categoria', `<select name="categoria">${opts(cats, o.categoria)}</select>`)}
    ${fld('Prioridade', `<select name="prioridade">${opts(Object.entries(PRIOR).map(([k, x]) => [k, x.t]), o.prioridade)}</select>`)}
    ${fld('Status', `<select name="status">${opts(Object.entries(OSSTATUS).map(([k, x]) => [k, x.t]), o.status)}</select>`)}
    ${fld('Aberta em', inp('dataAbertura', o.dataAbertura, 'datetime-local'))}
    ${fld('Início do serviço / agendado para', inp('dataInicio', o.dataInicio, 'datetime-local'))}
    ${fld('Concluída em', inp('dataConclusao', o.dataConclusao, 'datetime-local'))}
    ${fld('KM', kmIn('km', o.km))}
    ${fld('Oficina / fornecedor', inp('fornecedor', o.fornecedor, 'text', 'list="fornList"') + `<datalist id="fornList">${forn.map(f => `<option value="${esc(f)}">`).join('')}</datalist>`)}
    ${fld('Custo de peças (R$)', inp('custoPecas', o.custoPecas, 'number', 'step="0.01" oninput="osTot()"'))}
    ${fld('Custo de mão de obra (R$)', inp('custoMaoObra', o.custoMaoObra, 'number', 'step="0.01" oninput="osTot()"'))}
  </div>
  <p class="ostot">Total: <b id="osTotal">${money(osCost(o))}</b></p>
  ${fld('Problema / serviço solicitado *', `<textarea name="descricao" rows="2" required>${esc(o.descricao || '')}</textarea>`, 'full')}
  ${fld('Peças trocadas e serviços feitos', `<textarea name="pecas" rows="2">${esc(o.pecas || '')}</textarea>`, 'full')}
  ${fld('Observações do gestor', `<textarea name="obs" rows="2">${esc(o.obs || '')}</textarea>`, 'full')}
  <div id="osplans">${osPlans(o.vehicleId, o.planIds || [])}</div>
  <h4>Anexos (fotos, vídeos, orçamento, nota fiscal)</h4><div id="osmedia">${osMediaHtml()}</div>
  <label class="btn ghost sm">📎 Anexar<input type="file" multiple accept="image/*,video/*,application/pdf" hidden onchange="osPick(this)"></label>
  <div class="factions">${id ? `<button type="button" class="btn ghost danger" onclick="delOS('${id}')">Excluir</button>` : ''}<button type="button" class="btn ghost" onclick="closeModal()">Cancelar</button><button class="btn pri">💾 Salvar</button></div></form>`, { wide: true });
}
function osTot() { const f = formData('osform'); document.getElementById('osTotal').textContent = money((+f.custoPecas || 0) + (+f.custoMaoObra || 0)); }
function osPlans(vid, sel) {
  const P = vid ? db.plans.filter(p => p.vehicleId === vid).map(planInfo) : [];
  if (!P.length) return '';
  return `<h4>Itens do plano preventivo atendidos nesta OS <small class="mut">(ao concluir, o plano é atualizado)</small></h4><div class="planchk">${P.map(x => `<label><input type="checkbox" name="plan" value="${x.p.id}" ${sel.includes(x.p.id) ? 'checked' : ''}> ${esc(x.p.item)} ${badge(PLANST[x.st].t, PLANST[x.st].c)}</label>`).join('')}</div>`;
}
const osMediaHtml = () => OSM.length ? `<div class="thumbs">${OSM.map((m, i) => `<div class="th ${m.type}">${mediaTag(m)}<button type="button" class="rm" onclick="OSM.splice(${i},1);document.getElementById('osmedia').innerHTML=osMediaHtml();hydrate()">✕</button></div>`).join('')}</div>` : '<p class="mut small">Nenhum anexo.</p>';
async function osPick(input) {
  const files = [...input.files]; input.value = ''; busy(true, 'Salvando anexos…');
  for (const f of files) { const m = await storeFile(f, `${fdt(nowISO())} • ${state.user.nome}`); if (m) OSM.push(m); }
  busy(false); document.getElementById('osmedia').innerHTML = osMediaHtml(); hydrate();
}
function saveOS(id) {
  const f = formData('osform');
  if (!f.vehicleId) return toast('Escolha o veículo', 'bad');
  const planIds = [...document.querySelectorAll('#osform input[name=plan]:checked')].map(i => i.value);
  const o = id ? byId('os', id) : createOS({ vehicleId: f.vehicleId, origem: state.params.origem || 'gestor' });
  if (!id && f.tipo === 'preventiva' && planIds.length) o.origem = 'plano';
  Object.assign(o, {
    vehicleId: f.vehicleId, tipo: f.tipo, categoria: f.categoria, prioridade: f.prioridade, status: f.status, dataAbertura: f.dataAbertura || o.dataAbertura,
    dataInicio: f.dataInicio, dataConclusao: f.dataConclusao, km: +f.km || 0, fornecedor: f.fornecedor, custoPecas: +f.custoPecas || 0, custoMaoObra: +f.custoMaoObra || 0,
    descricao: f.descricao, pecas: f.pecas, obs: f.obs, planIds, media: OSM,
  });
  const v = veh(o.vehicleId);
  const others = () => db.os.some(x => x.id !== o.id && x.vehicleId === v.id && x.status === 'em_execucao');
  if (o.status === 'em_execucao') { if (!o.dataInicio) o.dataInicio = nowISO(); if (v.status !== 'em_uso') v.status = 'manutencao'; }
  if (o.status === 'concluida') {
    if (!o.dataInicio) o.dataInicio = o.dataAbertura;
    if (!o.dataConclusao) o.dataConclusao = nowISO();
    if (!others() && ['manutencao', 'parado'].includes(v.status)) v.status = 'disponivel';
    planIds.forEach(pid => { const p = byId('plans', pid); if (p) { p.ultimoKm = o.km || v.kmAtual; p.ultimaData = o.dataConclusao.slice(0, 10); } });
    if (o.km > v.kmAtual) v.kmAtual = o.km;
  }
  if (o.status === 'cancelada' && ['manutencao', 'parado'].includes(v.status) && !others()) v.status = 'disponivel';
  save(); closeModal(); toast(`OS #${o.num} salva`, 'ok'); render();
}
function delOS(id) {
  if (!confirm('Excluir esta ordem de serviço?')) return;
  db.os = db.os.filter(o => o.id !== id); db.checklists.forEach(c => { if (c.osId === id) c.osId = null; });
  save(); closeModal(); toast('OS excluída'); render();
}

/* =================== PLANO DE MANUTENÇÃO =================== */
function pPlano() {
  const p = state.params;
  const all = db.plans.map(planInfo);
  const L = all.filter(x => (!p.f || x.st === p.f) && (!p.vid || x.v.id === p.vid));
  const byV = {}; all.filter(x => x.st !== 'ok').forEach(x => (byV[x.v.id] = byV[x.v.id] || []).push(x));
  return {
    title: 'Plano de manutenção preventiva',
    tools: `<select class="sel" onchange="setP('vid',this.value)">${vOpts(p.vid, 'Todos os veículos')}</select><select class="sel" onchange="setP('f',this.value)">${opts([['', 'Todos os status'], ['vencido', 'Vencidos'], ['proximo', 'Próximos'], ['ok', 'Em dia']], p.f)}</select><button class="btn pri sm" onclick="planForm(null)">+ Item no plano</button>`,
    html: `<div class="kpis">${kpi('🔴', 'Vencidos', all.filter(x => x.st === 'vencido').length, '', 'bad')}${kpi('🟡', 'Próximos', all.filter(x => x.st === 'proximo').length, 'em até 15 dias ou 10% do intervalo', 'warn')}${kpi('🟢', 'Em dia', all.filter(x => x.st === 'ok').length, '', 'ok')}${kpi('💰', 'Custo previsto (vencidos + próximos)', money0(sum(all.filter(x => x.st !== 'ok'), x => x.p.custoEstimado)))}</div>
    ${Object.keys(byV).length ? card('⚡ Agendar por veículo', `<div class="sched">${Object.entries(byV).map(([vid, xs]) => { const s = suggestDay(vid); return `<div class="sch"><b>${veh(vid).placa}</b><span>${xs.length} ${xs.length > 1 ? 'itens' : 'item'} • ${xs.filter(x => x.st === 'vencido').length} vencido(s)</span><small>Sugestão: ${WD[weekday(s.d)]} ${fdate(s.d)} (dia que costuma ficar parado)</small><button class="btn pri sm" onclick="genPrev('${vid}',${esc(JSON.stringify(xs.map(x => x.p.id)))})">Gerar OS</button></div>`; }).join('')}</div>`) : ''}
    ${card('', planTable(L, true))}
    <p class="mut small">A previsão de data usa a média de km/dia de cada veículo nos últimos 30 dias, ou o prazo em dias — o que vier primeiro.</p>`,
  };
}
function planTable(L, showV) {
  if (!L.length) return empty('Nenhum item');
  L = [...L].sort((a, b) => ({ vencido: 0, proximo: 1, ok: 2 }[a.st] - { vencido: 0, proximo: 1, ok: 2 }[b.st]) || (a.previsao || '').localeCompare(b.previsao || ''));
  const ed = can('gestor', 'gerencial');
  return `<div class="tscroll"><table class="tbl"><thead><tr>${showV ? '<th>Veículo</th>' : ''}<th>Item</th><th>A cada</th><th>Última vez</th><th>Próxima</th><th>Falta</th><th>Previsão</th><th>Status</th><th class="r">Custo est.</th><th></th></tr></thead><tbody>${L.map(x => `<tr>
    ${showV ? `<td>${vlink(x.v)}</td>` : ''}<td><b>${esc(x.p.item)}</b></td><td>${x.p.intervaloKm ? num(x.p.intervaloKm) + ' km' : ''}${x.p.intervaloKm && x.p.intervaloDias ? ' ou ' : ''}${x.p.intervaloDias ? x.p.intervaloDias + ' dias' : ''}</td>
    <td>${num(x.p.ultimoKm)} km<br><small class="mut">${fdate(x.p.ultimaData)}</small></td><td>${x.nextKm ? num(x.nextKm) + ' km' : ''}<br><small class="mut">${fdate(x.nextDate)}</small></td>
    <td class="${x.st === 'vencido' ? 'tbad' : x.st === 'proximo' ? 'twarn' : ''}">${x.faltaKm != null ? num(x.faltaKm) + ' km' : ''}<br><small>${x.faltaDias != null ? x.faltaDias + ' dias' : ''}</small></td>
    <td>${x.st === 'vencido' ? '<b class="tbad">Agora</b>' : fdate(x.previsao)}</td><td>${badge(PLANST[x.st].t, PLANST[x.st].c)}</td><td class="r">${money0(x.p.custoEstimado)}</td>
    <td class="nowrap">${ed ? `<button class="btn ghost sm" onclick="genPrev('${x.v.id}',['${x.p.id}'])" title="Gerar OS">🔧</button><button class="btn ghost sm" onclick="planForm('${x.p.id}')" title="Editar">✏️</button>` : ''}</td></tr>`).join('')}</tbody></table></div>`;
}
function genPrev(vid, planIds) {
  const items = planIds.map(id => byId('plans', id)).filter(Boolean); const s = suggestDay(vid);
  osForm(null, { vehicleId: vid, tipo: 'preventiva', origem: 'plano', categoria: 'Revisão preventiva', prioridade: 'baixa', status: 'agendada', dataInicio: s.d + 'T08:00', descricao: 'Preventiva: ' + items.map(p => p.item).join(', '), planIds, custoPecas: sum(items, p => p.custoEstimado) });
}
function planForm(id, vid) {
  const p = id ? byId('plans', id) : { vehicleId: vid || '', item: '', intervaloKm: 10000, intervaloDias: 180, ultimoKm: vid ? veh(vid).kmAtual : '', ultimaData: TODAY, custoEstimado: 0 };
  modal(`<h2>${id ? 'Editar item do plano' : 'Novo item no plano'}</h2>
  <form id="pform" class="form" onsubmit="event.preventDefault();savePlan('${id || ''}')"><div class="fgrid">
  ${fld('Veículo', `<select name="vehicleId">${id ? vOpts(p.vehicleId) : vOpts(p.vehicleId, '★ Todos os veículos')}</select>`)}
  ${fld('Item / serviço *', inp('item', p.item, 'text', 'required list="planItems"') + `<datalist id="planItems">${PLAN_TPL.map(t => `<option value="${esc(t.item)}">`).join('')}</datalist>`)}
  ${fld('A cada (km)', kmIn('intervaloKm', p.intervaloKm))}${fld('Ou a cada (dias)', inp('intervaloDias', p.intervaloDias, 'number'))}
  ${fld('Última vez — KM', kmIn('ultimoKm', p.ultimoKm, 'placeholder="KM atual do veículo"'))}${fld('Última vez — data', inp('ultimaData', p.ultimaData, 'date'))}
  ${fld('Custo estimado (R$)', inp('custoEstimado', p.custoEstimado, 'number', 'step="0.01"'))}
  </div><div class="factions">${id ? `<button type="button" class="btn ghost danger" onclick="if(confirm('Remover item do plano?')){db.plans=db.plans.filter(x=>x.id!=='${id}');save();closeModal();render()}">Remover</button>` : ''}<button class="btn pri">💾 Salvar</button></div></form>`);
}
function savePlan(id) {
  const f = formData('pform');
  const mk = vid => ({ vehicleId: vid, item: f.item, intervaloKm: +f.intervaloKm || 0, intervaloDias: +f.intervaloDias || 0, ultimoKm: f.ultimoKm !== '' ? +f.ultimoKm : veh(vid).kmAtual, ultimaData: f.ultimaData || TODAY, custoEstimado: +f.custoEstimado || 0 });
  if (id) Object.assign(byId('plans', id), mk(f.vehicleId));
  else (f.vehicleId ? [f.vehicleId] : db.vehicles.map(v => v.id)).forEach(vid => db.plans.push({ id: uid(), ...mk(vid) }));
  save(); closeModal(); toast('Plano salvo', 'ok'); render();
}

/* =================== ABASTECIMENTO =================== */
function pAbast() {
  const { from, to } = range(); const p = state.params;
  const F = db.fuel.filter(f => inR(f.data, from, to) && (!p.vid || f.vehicleId === p.vid)).sort((a, b) => b.data.localeCompare(a.data));
  const lt = sum(F, f => f.litros), vl = sum(F, f => f.valor), km = sum(F, f => f.kmTrecho);
  const per = db.vehicles.map(v => { const x = F.filter(f => f.vehicleId === v.id); const l = sum(x, f => f.litros), k = sum(x, f => f.kmTrecho); return { v, l, val: sum(x, f => f.valor), kml: l ? k / l : 0 }; }).filter(x => x.l);
  return {
    title: 'Controle de abastecimento', tools: `${periodSel()}<select class="sel" onchange="setP('vid',this.value)">${vOpts(p.vid, 'Todos os veículos')}</select><button class="btn pri sm" onclick="fuelForm()">+ Abastecimento</button>`,
    html: `<div class="kpis">${kpi('🛢️', 'Litros', num(lt))}${kpi('💵', 'Gasto', money0(vl))}${kpi('🏷️', 'Preço médio', lt ? money(vl / lt) + '/L' : '—')}${kpi('📏', 'Consumo médio', lt ? num(km / lt, 2) + ' km/L' : '—')}${kpi('💸', 'Combustível por km', km ? money(vl / km) : '—')}</div>
    ${card('⛽ Consumo por veículo', `<div class="tscroll"><table class="tbl"><thead><tr><th>Veículo</th><th class="r">Litros</th><th class="r">Gasto</th><th class="r">Consumo real</th><th class="r">Referência</th><th>Situação</th></tr></thead><tbody>${per.map(x => { const d = x.v.consumoRef ? x.kml / x.v.consumoRef - 1 : 0; return `<tr><td>${vlink(x.v)} <span class="mut">${esc(x.v.modelo)}</span></td><td class="r">${num(x.l)}</td><td class="r">${money0(x.val)}</td><td class="r"><b>${num(x.kml, 2)} km/L</b></td><td class="r">${num(x.v.consumoRef, 2)} km/L</td><td>${d < -.08 ? badge(`${num(d * 100, 1)}% pior`, 'bad') : d < -.03 ? badge(`${num(d * 100, 1)}%`, 'warn') : badge('Normal', 'ok')}</td></tr>`; }).join('')}</tbody></table></div>`)}
    ${card('Abastecimentos', fuelTable(F.slice(0, 200)))}`,
  };
}
function fuelTable(F) {
  if (!F.length) return empty('Nenhum abastecimento');
  return `<div class="tscroll"><table class="tbl"><thead><tr><th>Data</th><th>Veículo</th><th>Motorista</th><th class="r">KM</th><th class="r">Trecho</th><th class="r">Litros</th><th class="r">R$/L</th><th class="r">Valor</th><th class="r">km/L</th><th>Posto</th><th></th></tr></thead><tbody>${F.map(f => `<tr><td>${fdt(f.data)}</td><td>${veh(f.vehicleId).placa}</td><td>${esc(usr(f.userId).nome)}</td><td class="r">${num(f.km)}</td><td class="r">${f.kmTrecho ? num(f.kmTrecho) : '—'}</td><td class="r">${num(f.litros, 1)}</td><td class="r">${money(f.preco)}</td><td class="r">${money(f.valor)}</td><td class="r">${f.kmTrecho ? num(f.kmTrecho / f.litros, 2) : '—'}</td><td>${esc(f.posto || '')}</td><td class="nowrap">${(f.media || []).length ? `<button class="btn ghost sm" onclick="showFuelMedia('${f.id}')">📄</button>` : ''}${can('gestor', 'gerencial') ? `<button class="btn ghost sm" onclick="fuelForm(null,'${f.id}')" title="Editar">✏️</button>` : ''}</td></tr>`).join('')}</tbody></table></div>`;
}
function showFuelMedia(id) { const f = byId('fuel', id); modal(`<h2>Cupom — ${veh(f.vehicleId).placa} ${fdt(f.data)}</h2><div class="gal">${f.media.map(m => mediaTag(m)).join('')}</div>`); }
function fuelForm(vid, id) {
  const e = id ? byId('fuel', id) : null;
  OSM = e ? [...(e.media || [])] : [];
  modal(`<h2>${e ? 'Editar abastecimento' : 'Registrar abastecimento'}</h2><form id="fform" class="form" onsubmit="event.preventDefault();saveFuelForm('${id || ''}')"><div class="fgrid">
  ${fld('Veículo *', `<select name="vehicleId" required>${vOpts(e ? e.vehicleId : vid, 'Selecione')}</select>`)}${fld('Motorista', `<select name="userId">${uOpts(e ? e.userId : '', 'motorista', '—')}</select>`)}
  ${fld('Data e hora', inp('data', e ? e.data : nowISO(), 'datetime-local'))}${fld('KM *', kmIn('km', e ? e.km : '', 'required'))}
  ${fld('Litros *', inp('litros', e ? e.litros : '', 'number', 'step="0.01" required'))}${fld('Valor total (R$) *', inp('valor', e ? e.valor : '', 'number', 'step="0.01" required'))}
  ${fld('Posto', inp('posto', e ? e.posto : ''))}</div>
  <div id="osmedia">${osMediaHtml()}</div><label class="btn ghost sm">📎 Cupom / nota<input type="file" accept="image/*,application/pdf" hidden onchange="osPick(this)"></label>
  <div class="factions">${e ? `<button type="button" class="btn ghost danger" onclick="delFuel('${id}')">Excluir</button>` : ''}<button class="btn pri">💾 Salvar</button></div></form>`);
}
function saveFuelForm(id) {
  const f = formData('fform'); const v = veh(f.vehicleId);
  const rec = { vehicleId: f.vehicleId, userId: f.userId, data: f.data || nowISO(), km: +f.km, litros: +f.litros, valor: +f.valor, posto: f.posto, media: OSM };
  if (id) {
    const e = byId('fuel', id); Object.assign(e, rec);
    const last = db.fuel.filter(x => x.vehicleId === e.vehicleId && x.km < e.km && x.id !== e.id).sort((a, b) => b.km - a.km)[0];
    e.kmTrecho = last ? e.km - last.km : 0; e.preco = e.litros ? +(e.valor / e.litros).toFixed(3) : 0; save();
  } else {
    if (+f.km < v.kmAtual && !confirm(`KM menor que o atual do veículo (${num(v.kmAtual)}). Salvar mesmo assim?`)) return;
    saveFuel(rec);
  }
  closeModal(); toast('Abastecimento salvo', 'ok'); render();
}
function delFuel(id) { if (!confirm('Excluir este abastecimento?')) return; db.fuel = db.fuel.filter(x => x.id !== id); save(); closeModal(); render(); toast('Abastecimento excluído'); }

/* =================== DELEGAR =================== */
function pDelegar() {
  const T = [...db.tasks].sort((a, b) => (a.status === 'pendente' ? 0 : 1) - (b.status === 'pendente' ? 0 : 1) || a.data.localeCompare(b.data));
  return {
    title: 'Delegar tarefas aos motoristas',
    html: `${card('📌 Nova tarefa', `<form id="tform" class="form" onsubmit="event.preventDefault();saveTask()"><div class="fgrid">
      ${fld('Motorista *', `<select name="userId" required>${uOpts('', 'motorista', 'Selecione')}</select>`)}${fld('Veículo *', `<select name="vehicleId" required>${vOpts('', 'Selecione')}</select>`)}
      ${fld('O que fazer', `<select name="tipo">${opts(Object.entries(TASK_TIPOS).map(([k, x]) => [k, x.t]), 'inspecao_saida')}</select>`)}${fld('Quando', inp('data', TODAY, 'date'))}
      ${fld('Recado para o motorista', inp('obs', '', 'text', 'placeholder="Ex.: sair às 8h para o cliente X"'), 'full')}
      </div><div class="factions"><button class="btn pri">📤 Enviar para o motorista</button></div></form><p class="mut small">A tarefa aparece na tela inicial do motorista. Inspeções abrem o checklist já com o veículo escolhido.</p>`)}
    ${card('Tarefas', T.length ? `<div class="tscroll"><table class="tbl"><thead><tr><th>Quando</th><th>Motorista</th><th>Veículo</th><th>Tarefa</th><th>Recado</th><th>Status</th><th></th></tr></thead><tbody>${T.map(t => `<tr><td>${fdate(t.data)}</td><td>${esc(usr(t.userId).nome)}</td><td>${veh(t.vehicleId).placa}</td><td>${TASK_TIPOS[t.tipo].i} ${TASK_TIPOS[t.tipo].t}</td><td>${esc(t.obs || '')}</td><td>${t.status === 'feita' ? badge('Feita ' + fdt(t.feitaEm), 'ok') : t.data < TODAY ? badge('Atrasada', 'bad') : badge('Pendente', 'warn')}</td><td><button class="btn ghost sm" onclick="db.tasks=db.tasks.filter(x=>x.id!=='${t.id}');save();render()">✕</button></td></tr>`).join('')}</tbody></table></div>` : empty('Nenhuma tarefa'))}`,
  };
}
function saveTask() { const f = formData('tform'); db.tasks.push({ id: uid(), ...f, status: 'pendente', criadoPor: state.user.id }); save(); toast('Tarefa enviada ao motorista', 'ok'); render(); }

/* =================== VENCIMENTOS =================== */
function pVenc() {
  const L = vencimentos();
  return {
    title: 'Documentos e vencimentos',
    html: `<div class="kpis">${kpi('🔴', 'Vencidos', L.filter(x => x.dias < 0).length, '', 'bad')}${kpi('🟡', 'Vencem em 30 dias', L.filter(x => x.dias >= 0 && x.dias <= 30).length, '', 'warn')}${kpi('🟢', 'Em dia', L.filter(x => x.dias > 30).length, '', 'ok')}</div>
    ${card('', `<div class="tscroll"><table class="tbl"><thead><tr><th>Tipo</th><th>Veículo / pessoa</th><th>Documento</th><th>Vencimento</th><th>Situação</th></tr></thead><tbody>${L.map(x => `<tr ${x.vid ? `class="click" onclick="go('veiculo',{id:'${x.vid}',tab:'dados'})"` : ''}><td>${x.o === 'CNH' ? '🪪' : x.o === 'Seguro' ? '🛡️' : '📄'} ${x.o}</td><td><b>${esc(x.ref)}</b></td><td>${esc(x.tipo)}</td><td>${fdate(x.venc)}</td><td>${vencBadge(x.dias)}</td></tr>`).join('')}</tbody></table></div>`)}
    <p class="mut small">Para alterar, abra o veículo (aba Dados e documentos) ou o usuário.</p>`,
  };
}

/* =================== RELATÓRIOS =================== */
function pRel() {
  const p = state.params; const rt = p.rt || 'manutencao';
  const from = p.from || addDays(TODAY, -(state.period - 1)), to = p.to || TODAY;
  const types = [['manutencao', '🔧 Manutenções (corretiva x preventiva)'], ['inspecoes', '📋 Inspeções e não conformidades'], ['abastecimento', '⛽ Abastecimento'], ['custos', '💸 Custo por veículo']];
  let html = '', after = null, rows = [];
  if (rt === 'manutencao') {
    const O = db.os.filter(o => o.status === 'concluida' && inR(o.dataConclusao, from, to) && (!p.vid || o.vehicleId === p.vid) && (!p.tipo || o.tipo === p.tipo)).sort((a, b) => a.dataConclusao.localeCompare(b.dataConclusao));
    const C = O.filter(o => o.tipo === 'corretiva'), P = O.filter(o => o.tipo === 'preventiva');
    const dias = sum(O, o => diffDays(o.dataInicio || o.dataAbertura, o.dataConclusao) + 1);
    const vs = db.vehicles.filter(v => !p.vid || v.id === p.vid).map(v => { const x = O.filter(o => o.vehicleId === v.id); const c = x.filter(o => o.tipo === 'corretiva'), pr = x.filter(o => o.tipo === 'preventiva'); return { v, nc: c.length, cc: sum(c, osCost), np: pr.length, cp: sum(pr, osCost), d: sum(x, o => diffDays(o.dataInicio || o.dataAbertura, o.dataConclusao) + 1), pe: sum(x, o => +o.custoPecas || 0), mo: sum(x, o => +o.custoMaoObra || 0) }; });
    const cats = {}; C.forEach(o => cats[o.categoria || 'Outros'] = (cats[o.categoria || 'Outros'] || 0) + osCost(o));
    rows = [['OS', 'Conclusão', 'Placa', 'Tipo', 'Categoria', 'Descrição', 'Oficina', 'Peças', 'Mão de obra', 'Total', 'Dias parado'], ...O.map(o => [o.num, fdate(o.dataConclusao), veh(o.vehicleId).placa, o.tipo, o.categoria, o.descricao, o.fornecedor, o.custoPecas, o.custoMaoObra, osCost(o), diffDays(o.dataInicio || o.dataAbertura, o.dataConclusao) + 1])];
    html = `<div class="kpis">${kpi('🔧', 'OS concluídas', O.length)}${kpi('🔴', 'Corretivas', C.length, money0(sum(C, osCost)), 'bad')}${kpi('🟢', 'Preventivas', P.length, money0(sum(P, osCost)), 'ok')}${kpi('📊', '% do gasto corretivo', pct(sum(C, osCost) / Math.max(1, sum(O, osCost))), 'ideal: abaixo de 30–40%', sum(C, osCost) > sum(P, osCost) ? 'warn' : '')}${kpi('⏳', 'Dias parados em oficina', dias)}${kpi('💰', 'Custo total', money0(sum(O, osCost)), `peças ${money0(sum(O, o => +o.custoPecas || 0))} • m.o. ${money0(sum(O, o => +o.custoMaoObra || 0))}`)}</div>
    <div class="cols">${card('Corretiva x preventiva por veículo', '<div class="ch"><canvas id="chR1"></canvas></div>')}${card('Corretivas por tipo de problema', '<div class="ch"><canvas id="chR2"></canvas></div>')}</div>
    ${card('Resumo por veículo', `<div class="tscroll"><table class="tbl"><thead><tr><th>Veículo</th><th class="r">Corretivas</th><th class="r">Custo corretivo</th><th class="r">Preventivas</th><th class="r">Custo preventivo</th><th class="r">% corretivo</th><th class="r">Peças</th><th class="r">Mão de obra</th><th class="r">Dias parado</th></tr></thead><tbody>${vs.map(x => `<tr><td><b>${x.v.placa}</b> <span class="mut">${esc(x.v.modelo)}</span></td><td class="r">${x.nc}</td><td class="r">${money0(x.cc)}</td><td class="r">${x.np}</td><td class="r">${money0(x.cp)}</td><td class="r">${x.cc + x.cp ? `<b class="${x.cc / (x.cc + x.cp) > .6 ? 'tbad' : ''}">${pct(x.cc / (x.cc + x.cp))}</b>` : '—'}</td><td class="r">${money0(x.pe)}</td><td class="r">${money0(x.mo)}</td><td class="r">${x.d}</td></tr>`).join('')}</tbody></table></div>`)}
    ${card('Ordens de serviço no período', osTable([...O].reverse()))}`;
    after = () => {
      mkChart('chR1', chartCfg('bar', vs.map(x => x.v.placa), [{ label: 'Corretiva', data: vs.map(x => x.cc), backgroundColor: CC.bad, borderRadius: 4 }, { label: 'Preventiva', data: vs.map(x => x.cp), backgroundColor: CC.pri, borderRadius: 4 }], { money: true, stacked: true }));
      const ce = Object.entries(cats).sort((a, b) => b[1] - a[1]);
      mkChart('chR2', chartCfg('doughnut', ce.map(c => c[0]), [{ data: ce.map(c => c[1]), backgroundColor: [CC.bad, CC.acc, CC.info, CC.pur, CC.teal, CC.pink, CC.mut, CC.pri] }], { money: true }));
    };
  } else if (rt === 'inspecoes') {
    const L = db.checklists.filter(c => inR(c.data, from, to) && (!p.vid || c.vehicleId === p.vid));
    const items = {}; L.forEach(c => (c.nc || []).forEach(n => items[n.t] = (items[n.t] || 0) + 1));
    const ie = Object.entries(items).sort((a, b) => b[1] - a[1]);
    const by = db.vehicles.filter(v => !p.vid || v.id === p.vid).map(v => { const x = L.filter(c => c.vehicleId === v.id); return { v, n: x.length, s: x.filter(c => c.tipo === 'saida').length, r: x.filter(c => c.tipo === 'retorno').length, nc: x.filter(c => (c.nc || []).length).length }; });
    rows = [['Data', 'Tipo', 'Placa', 'Motorista', 'KM', 'Combustível', 'Não conformidades'], ...L.map(c => [fdt(c.data), c.tipo, veh(c.vehicleId).placa, usr(c.userId).nome, c.km, fuelTxt(c.combustivel), (c.nc || []).map(n => n.t).join(' | ')])];
    html = `<div class="kpis">${kpi('📋', 'Checklists', L.length)}${kpi('⚠️', 'Com não conformidade', L.filter(c => (c.nc || []).length).length, pct(L.filter(c => (c.nc || []).length).length / Math.max(1, L.length)), 'warn')}${kpi('🔁', 'Problema mais comum', ie[0] ? ie[0][0] : '—', ie[0] ? ie[0][1] + ' vezes' : '')}</div>
    <div class="cols">${card('Problemas mais encontrados', ie.length ? `<div class="rank">${ie.slice(0, 10).map(([k, v]) => `<div class="rk"><span>${esc(k)}</span><div class="rkb"><i style="width:${v / ie[0][1] * 100}%"></i></div><b>${v}</b></div>`).join('')}</div>` : empty('Nenhum'))}
    ${card('Por veículo', `<table class="tbl compact"><thead><tr><th>Veículo</th><th class="r">Saídas</th><th class="r">Retornos</th><th class="r">Com problema</th></tr></thead><tbody>${by.map(x => `<tr><td>${x.v.placa}</td><td class="r">${x.s}</td><td class="r">${x.r}</td><td class="r">${x.nc}</td></tr>`).join('')}</tbody></table>`)}</div>
    ${card('Checklists com não conformidade', ckTable(L.filter(c => (c.nc || []).length).sort((a, b) => b.data.localeCompare(a.data))))}`;
  } else if (rt === 'abastecimento') {
    const F = db.fuel.filter(f => inR(f.data, from, to) && (!p.vid || f.vehicleId === p.vid)).sort((a, b) => a.data.localeCompare(b.data));
    rows = [['Data', 'Placa', 'Motorista', 'KM', 'Trecho', 'Litros', 'R$/L', 'Valor', 'km/L', 'Posto'], ...F.map(f => [fdt(f.data), veh(f.vehicleId).placa, usr(f.userId).nome, f.km, f.kmTrecho, f.litros, f.preco, f.valor, f.kmTrecho ? +(f.kmTrecho / f.litros).toFixed(2) : '', f.posto])];
    html = `<div class="kpis">${kpi('🛢️', 'Litros', num(sum(F, f => f.litros)))}${kpi('💵', 'Gasto', money0(sum(F, f => f.valor)))}${kpi('📏', 'Consumo médio', sum(F, f => f.litros) ? num(sum(F, f => f.kmTrecho) / sum(F, f => f.litros), 2) + ' km/L' : '—')}</div>${card('', fuelTable([...F].reverse()))}`;
  } else {
    const L = db.vehicles.filter(v => !p.vid || v.id === p.vid).map(v => vStats(v, from, to));
    const fin = can('gerencial');
    rows = [['Placa', 'Km', 'Combustível', 'Manut. corretiva', 'Manut. preventiva', 'Despesas', 'Financiamentos', 'Custo total', 'Custo/km', ...(fin ? ['Faturamento', 'Resultado'] : [])], ...L.map(s => [s.v.placa, s.kmRod, s.comb.toFixed(2), s.corr.toFixed(2), s.prev.toFixed(2), s.desp.toFixed(2), s.financ.toFixed(2), s.custo.toFixed(2), s.cpk.toFixed(2), ...(fin ? [s.rec.toFixed(2), s.lucro.toFixed(2)] : [])])];
    html = card('', `<div class="tscroll"><table class="tbl"><thead><tr>${rows[0].map((h, i) => `<th class="${i ? 'r' : ''}">${h}</th>`).join('')}</tr></thead><tbody>${L.map(s => `<tr><td><b>${s.v.placa}</b></td><td class="r">${num(s.kmRod)}</td><td class="r">${money0(s.comb)}</td><td class="r">${money0(s.corr)}</td><td class="r">${money0(s.prev)}</td><td class="r">${money0(s.desp)}</td><td class="r">${money0(s.financ)}</td><td class="r"><b>${money0(s.custo)}</b></td><td class="r">${money(s.cpk)}</td>${fin ? `<td class="r">${money0(s.rec)}</td><td class="r"><b class="${s.lucro >= 0 ? 'tok' : 'tbad'}">${money0(s.lucro)}</b></td>` : ''}</tr>`).join('')}</tbody></table></div>`) + card('Custo por veículo', '<div class="ch"><canvas id="chR3"></canvas></div>');
    after = () => mkChart('chR3', chartCfg('bar', L.map(s => s.v.placa), [
      { label: 'Combustível', data: L.map(s => s.comb), backgroundColor: CC.info }, { label: 'Corretiva', data: L.map(s => s.corr), backgroundColor: CC.bad },
      { label: 'Preventiva', data: L.map(s => s.prev), backgroundColor: CC.pri }, { label: 'Despesas', data: L.map(s => s.desp), backgroundColor: CC.acc }, { label: 'Financiamentos', data: L.map(s => s.financ), backgroundColor: CC.pur },
    ], { money: true, stacked: true }));
  }
  window._REL = { rows, name: `relatorio_${rt}_${from}_${to}` };
  return {
    title: 'Relatórios',
    tools: `<button class="btn ghost sm" onclick="downloadCSV(_REL.name,_REL.rows)">⬇️ Excel (CSV)</button><button class="btn pri sm" onclick="window.print()">🖨️ Imprimir / PDF</button>`,
    html: `<div class="filters noprint"><select class="sel" onchange="setP('rt',this.value)">${opts(types, rt)}</select>
      <label>De <input type="date" class="sel" value="${from}" onchange="setP('from',this.value)"></label><label>até <input type="date" class="sel" value="${to}" onchange="setP('to',this.value)"></label>
      <select class="sel" onchange="setP('vid',this.value)">${vOpts(p.vid, 'Todos os veículos')}</select>
      ${rt === 'manutencao' ? `<select class="sel" onchange="setP('tipo',this.value)">${opts([['', 'Corretiva e preventiva'], ['corretiva', 'Só corretiva'], ['preventiva', 'Só preventiva']], p.tipo)}</select>` : ''}</div>
    <div class="print-h"><b>FrotaCheck — ${types.find(t => t[0] === rt)[1].slice(2)}</b><span>Período: ${fdate(from)} a ${fdate(to)}${p.vid ? ' • ' + veh(p.vid).placa : ''} • Emitido em ${fdt(nowISO())} por ${esc(state.user.nome)}</span></div>${html}`,
    after,
  };
}

/* =================== FINANCEIRO: LANÇAMENTOS =================== */
function pLanc() {
  const p = state.params; const { from, to } = range();
  const L = db.fin.filter(f => inR(f.data, from, to) && (!p.vid || f.vehicleId === p.vid) && (!p.tipo || f.tipo === p.tipo) && (!p.cat || f.categoria === p.cat)).sort((a, b) => b.data.localeCompare(a.data));
  const rec = sum(L.filter(f => f.tipo === 'receita'), f => f.valor), desp = sum(L.filter(f => f.tipo === 'despesa'), f => f.valor);
  const cats = [...new Set(db.fin.map(f => f.categoria))].sort();
  const cli = {}; L.filter(f => f.tipo === 'receita').forEach(f => cli[f.cliente || '—'] = (cli[f.cliente || '—'] || 0) + f.valor);
  const ce = Object.entries(cli).sort((a, b) => b[1] - a[1]);
  return {
    title: 'Receitas e despesas',
    tools: `${periodSel()}<button class="btn pri sm" onclick="finForm(null,'despesa')">+ Despesa extra</button><button class="btn ok sm" onclick="finForm(null,'receita')">+ Recebimento de cliente</button>`,
    html: `<div class="filters"><select class="sel" onchange="setP('vid',this.value)">${vOpts(p.vid, 'Todos os veículos')}</select><select class="sel" onchange="setP('tipo',this.value)">${opts([['', 'Receitas e despesas'], ['receita', 'Só receitas'], ['despesa', 'Só despesas']], p.tipo)}</select><select class="sel" onchange="setP('cat',this.value)">${opts([['', 'Todas as categorias'], ...cats], p.cat)}</select></div>
    <div class="kpis">${kpi('💰', 'Recebido', money0(rec), '', 'ok')}${kpi('🧾', 'Despesas lançadas', money0(desp), '', 'bad')}${kpi('⚖️', 'Saldo dos lançamentos', money0(rec - desp), 'sem combustível, oficina e parcelas')}</div>
    ${ce.length ? card('🏢 Faturamento por cliente', `<div class="rank">${ce.map(([k, v]) => `<div class="rk"><span>${esc(k)}</span><div class="rkb ok"><i style="width:${v / ce[0][1] * 100}%"></i></div><b>${money0(v)}</b></div>`).join('')}</div>`) : ''}
    ${card('', finTable(L, true))}`,
  };
}
function finTable(L, edit) {
  if (!L.length) return empty('Nenhum lançamento');
  return `<div class="tscroll"><table class="tbl"><thead><tr><th>Data</th><th>Tipo</th><th>Veículo</th><th>Categoria</th><th>Descrição</th><th>Cliente / NF</th><th class="r">Valor</th>${edit ? '<th></th>' : ''}</tr></thead><tbody>${L.map(f => `<tr ${edit ? `class="click" onclick="finForm('${f.id}')"` : ''}><td>${fdate(f.data)}</td><td>${badge(f.tipo === 'receita' ? 'Receita' : 'Despesa', f.tipo === 'receita' ? 'ok' : 'bad')}</td><td>${f.vehicleId ? veh(f.vehicleId).placa : 'Geral'}</td><td>${esc(f.categoria)}</td><td>${esc(f.descricao)}</td><td>${esc(f.cliente || '')}${f.nf ? ` <small class="mut">NF ${esc(f.nf)}</small>` : ''}</td><td class="r"><b class="${f.tipo === 'receita' ? 'tok' : ''}">${money(f.valor)}</b></td>${edit ? '<td>✏️</td>' : ''}</tr>`).join('')}</tbody></table></div>`;
}
function finForm(id, tipo, vid) {
  const f = id ? byId('fin', id) : { tipo, vehicleId: vid || '', categoria: tipo === 'receita' ? 'Frete' : 'Pedágio', data: TODAY, valor: '', descricao: '', cliente: '', nf: '' };
  const clientes = [...new Set(db.fin.map(x => x.cliente).filter(Boolean))];
  modal(`<h2>${f.tipo === 'receita' ? '💰 Recebimento de cliente' : '🧾 Despesa extra'}</h2>
  <form id="finform" class="form" onsubmit="event.preventDefault();saveFin('${id || ''}','${f.tipo}')"><div class="fgrid">
  ${fld('Veículo', `<select name="vehicleId">${vOpts(f.vehicleId, 'Geral (sem veículo)')}</select>`)}
  ${fld('Categoria', `<select name="categoria">${opts(f.tipo === 'receita' ? REC_CATS : DESP_CATS, f.categoria)}</select>`)}
  ${fld('Data', inp('data', f.data, 'date', 'required'))}${fld('Valor (R$) *', inp('valor', f.valor, 'number', 'step="0.01" required'))}
  ${f.tipo === 'receita' ? fld('Cliente', inp('cliente', f.cliente, 'text', 'list="cliList"') + `<datalist id="cliList">${clientes.map(c => `<option value="${esc(c)}">`).join('')}</datalist>`) + fld('Nota fiscal', inp('nf', f.nf)) : ''}
  ${fld('Descrição', inp('descricao', f.descricao), 'full')}
  </div><div class="factions">${id ? `<button type="button" class="btn ghost danger" onclick="if(confirm('Excluir lançamento?')){db.fin=db.fin.filter(x=>x.id!=='${id}');save();closeModal();render()}">Excluir</button>` : ''}<button class="btn pri">💾 Salvar</button></div></form>`);
}
function saveFin(id, tipo) {
  const f = formData('finform'); const x = { tipo, vehicleId: f.vehicleId, categoria: f.categoria, data: f.data, valor: +f.valor, descricao: f.descricao, cliente: f.cliente || '', nf: f.nf || '' };
  if (id) Object.assign(byId('fin', id), x); else db.fin.push({ id: uid(), ...x });
  save(); closeModal(); toast('Lançamento salvo', 'ok'); render();
}

/* =================== FINANCIAMENTOS E DÍVIDAS =================== */
function pFinanc() {
  const ativos = db.financings.filter(f => f.parcelasPagas < f.parcelas);
  return {
    title: 'Financiamentos e dívidas ativas', tools: `<button class="btn pri sm" onclick="financForm()">+ Novo contrato / dívida</button>`,
    html: `<div class="kpis">${kpi('🏦', 'Saldo devedor total', money0(sum(ativos, f => (f.parcelas - f.parcelasPagas) * f.parcelaValor)), '', 'warn')}${kpi('📆', 'Parcelas por mês', money0(sum(ativos, f => f.parcelaValor)))}${kpi('📄', 'Contratos ativos', ativos.length)}${kpi('⚠️', 'Dívidas com fornecedores', money0(sum(ativos.filter(f => f.tipo === 'divida'), f => (f.parcelas - f.parcelasPagas) * f.parcelaValor)))}</div>
    <div class="fcards">${db.financings.map(finCard).join('') || empty('Nenhum contrato')}</div>`,
  };
}
function finCard(f) {
  const saldo = (f.parcelas - f.parcelasPagas) * f.parcelaValor, pr = f.parcelasPagas / Math.max(1, f.parcelas);
  return `<div class="fcard ${f.parcelasPagas >= f.parcelas ? 'done' : ''}"><div class="fc-h"><b>${esc(f.credor)}</b>${badge(FIN_TIPOS[f.tipo], f.tipo === 'divida' ? 'bad' : 'info')}</div>
  <small class="mut">${f.vehicleId ? veh(f.vehicleId).placa + ' — ' + esc(veh(f.vehicleId).modelo) : 'Geral'}${f.obs ? ' • ' + esc(f.obs) : ''}</small>
  <div class="prog sm"><div style="width:${pr * 100}%"></div></div>
  <div class="fc-g"><span>Parcelas<b>${f.parcelasPagas}/${f.parcelas}</b></span><span>Valor parcela<b>${money(f.parcelaValor)}</b></span><span>Saldo devedor<b>${money0(saldo)}</b></span><span>Vencimento<b>dia ${f.diaVenc || '—'}</b></span></div>
  ${can('financeiro', 'gerencial') ? `<div class="row">${f.parcelasPagas < f.parcelas ? `<button class="btn ok sm" onclick="payParc('${f.id}')">✔ Registrar parcela paga</button>` : badge('Quitado', 'ok')}<button class="btn ghost sm" onclick="financForm('${f.id}')">✏️ Editar</button></div>` : ''}</div>`;
}
function payParc(id) { const f = byId('financings', id); if (f.parcelasPagas >= f.parcelas) return; f.parcelasPagas++; save(); toast(`Parcela ${f.parcelasPagas}/${f.parcelas} registrada`, 'ok'); render(); }
function financForm(id) {
  const f = id ? byId('financings', id) : { tipo: 'financiamento', credor: '', vehicleId: '', valorTotal: '', parcelas: 12, parcelaValor: '', parcelasPagas: 0, inicio: TODAY, diaVenc: 10, obs: '' };
  modal(`<h2>${id ? 'Editar contrato' : 'Novo financiamento / dívida'}</h2><form id="fcform" class="form" onsubmit="event.preventDefault();saveFinanc('${id || ''}')"><div class="fgrid">
  ${fld('Tipo', `<select name="tipo">${opts(Object.entries(FIN_TIPOS), f.tipo)}</select>`)}${fld('Credor *', inp('credor', f.credor, 'text', 'required placeholder="Banco, fornecedor…"'))}
  ${fld('Veículo', `<select name="vehicleId">${vOpts(f.vehicleId, 'Geral (sem veículo)')}</select>`)}${fld('Valor total (R$)', inp('valorTotal', f.valorTotal, 'number', 'step="0.01"'))}
  ${fld('Nº de parcelas', inp('parcelas', f.parcelas, 'number', 'min="1" required'))}${fld('Valor da parcela (R$) *', inp('parcelaValor', f.parcelaValor, 'number', 'step="0.01" required'))}
  ${fld('Parcelas já pagas', inp('parcelasPagas', f.parcelasPagas, 'number', 'min="0"'))}${fld('Dia do vencimento', inp('diaVenc', f.diaVenc, 'number', 'min="1" max="31"'))}
  ${fld('Início', inp('inicio', f.inicio, 'date'))}${fld('Observação', inp('obs', f.obs), 'full')}
  </div><div class="factions">${id ? `<button type="button" class="btn ghost danger" onclick="if(confirm('Excluir contrato?')){db.financings=db.financings.filter(x=>x.id!=='${id}');save();closeModal();render()}">Excluir</button>` : ''}<button class="btn pri">💾 Salvar</button></div></form>`);
}
function saveFinanc(id) {
  const f = formData('fcform');
  const x = { tipo: f.tipo, credor: f.credor, vehicleId: f.vehicleId, valorTotal: +f.valorTotal || 0, parcelas: +f.parcelas || 1, parcelaValor: +f.parcelaValor || 0, parcelasPagas: Math.min(+f.parcelasPagas || 0, +f.parcelas || 1), diaVenc: +f.diaVenc || 10, inicio: f.inicio, obs: f.obs };
  if (id) Object.assign(byId('financings', id), x); else db.financings.push({ id: uid(), ...x });
  save(); closeModal(); toast('Contrato salvo', 'ok'); render();
}

/* =================== USUÁRIOS =================== */
/* master: cria/edita/exclui qualquer usuário • gerencial: todos menos master • gestor de frota: só motoristas */
const canEditUser = u => (u && u.role === 'master') ? false : isMaster() || (state.user.role === 'gerencial' && (!u || u.role !== 'master')) || (state.user.role === 'gestor' && (!u || u.role === 'motorista'));
const rolesICanSet = () => Object.keys(ROLES).filter(k => k !== 'master' && (isMaster() || state.user.role === 'gerencial' || k === 'motorista'));
function pUsers() {
  const L = db.users.filter(u => can('gerencial') || u.role === 'motorista' || u.id === state.user.id);
  const delBtn = u => canEditUser(u) && u.id !== state.user.id ? `<button class="btn ghost sm danger" onclick="event.stopPropagation();delUser('${u.id}')" title="Excluir usuário">🗑️</button>` : '';
  return {
    title: 'Usuários e senhas', tools: `<input class="sel search" placeholder="🔎 Buscar" oninput="filterRows(this.value,'#utbl tbody tr')"><button class="btn pri sm" onclick="userForm()">+ Novo ${can('gerencial') ? 'usuário' : 'motorista'}</button>`,
    html: `<p class="lead">Cada pessoa entra com <b>usuário e senha</b>. Você cria o usuário com uma <b>senha provisória</b> e entrega para a pessoa; no primeiro acesso ela é obrigada a criar uma senha só dela. Esqueceu a senha? Abra o usuário e gere uma nova senha provisória.</p>
    ${card('', `<div class="tscroll"><table class="tbl" id="utbl"><thead><tr><th>Nome</th><th>Usuário</th><th>Perfil</th><th>Acesso</th><th>Senha</th><th>Último acesso</th><th>CNH</th><th></th></tr></thead><tbody>${L.map(u => `<tr ${canEditUser(u) && u.id !== state.user.id ? `class="click" onclick="userForm('${u.id}')"` : ''}><td>${avatar(u)} <b>${esc(u.nome)}</b>${u.id === state.user.id ? ' <small class="mut">(você)</small>' : ''}</td><td><code>${esc(u.login || '')}</code></td><td>${ROLES[u.role].icon} ${ROLES[u.role].nome}</td><td>${u.ativo === false ? badge('Bloqueado', 'bad') : badge('Ativo', 'ok')}</td><td>${u.trocarSenha ? badge('Provisória — troca no 1º acesso', 'warn') : badge('Definida pelo usuário', 'ok')}<br><small class="mut">${fdt(u.senhaEm)}</small></td><td>${u.ultimoAcesso ? fdt(u.ultimoAcesso) : '<span class="mut">Nunca entrou</span>'}</td><td>${u.cnhVenc ? `${esc(u.cnh || '')} ${vencBadge(diffDays(TODAY, u.cnhVenc))}` : '—'}</td><td class="nowrap">${canEditUser(u) && u.id !== state.user.id ? '✏️ ' + delBtn(u) : u.id === state.user.id ? `<button class="btn ghost sm" onclick="changeOwnPw()">🔑 Minha senha</button>` : ''}</td></tr>`).join('')}</tbody></table></div>`)}
    ${card('O que cada perfil acessa', `<table class="tbl compact"><tbody>
      <tr><td><b>🚚 Motorista</b></td><td>Checklist de saída, retorno e inspeção extra (fotos, vídeos, pneus, vazamentos, selfie e assinatura); pedido de manutenção; registro de abastecimento; tarefas delegadas.</td></tr>
      <tr><td><b>🛠️ Gestor de frota</b></td><td>Painel da frota, veículos e documentos, inspeções, ordens de serviço, plano preventivo, abastecimento, delegação de tarefas, vencimentos, relatórios, análise de motoristas e gargalos.</td></tr>
      <tr><td><b>💰 Financeiro</b></td><td>Recebimentos de clientes por veículo, despesas extras, financiamentos e dívidas ativas, abastecimento.</td></tr>
      <tr><td><b>📊 Gerencial</b></td><td>Tudo acima + viabilidade de cada veículo, lucro/prejuízo, maiores despesas, dias ociosos, gargalos e usuários (exceto master).</td></tr>
      <tr><td><b>👑 Master</b></td><td>Acesso total ao sistema. Cria, edita, bloqueia e exclui qualquer usuário, inclusive gerenciais e outros masters.</td></tr></tbody></table>`)}`,
  };
}
function userForm(id) {
  const u = id ? byId('users', id) : { nome: '', login: '', role: 'motorista', cnh: '', cnhVenc: '', ativo: true };
  if (!canEditUser(u) || id === state.user.id) return;
  const roles = rolesICanSet().map(k => [k, ROLES[k].nome]);
  modal(`<h2>${id ? 'Editar usuário' : 'Novo usuário'}</h2><form id="uform" class="form" onsubmit="event.preventDefault();saveUser('${id || ''}')" autocomplete="off"><div class="fgrid">
  ${fld('Nome completo *', inp('nome', u.nome, 'text', `required ${id ? '' : `oninput="const l=this.form.login;if(!l.dataset.t)l.value=normLogin(this.value.split(' ')[0])"`}`))}
  ${fld('Usuário (para entrar) *', inp('login', u.login, 'text', 'required autocapitalize="none" spellcheck="false" oninput="this.dataset.t=1" placeholder="ex.: joao"'))}
  ${fld('Perfil', `<select name="role">${opts(roles, u.role)}</select>`)}
  ${fld('Acesso', `<select name="ativo">${opts([['1', 'Ativo'], ['0', 'Bloqueado']], u.ativo === false ? '0' : '1')}</select>`)}
  ${fld('Categoria CNH', inp('cnh', u.cnh))}${fld('Vencimento CNH', inp('cnhVenc', u.cnhVenc, 'date'))}</div>
  <h4>${id ? 'Redefinir senha' : 'Senha provisória *'}</h4>
  <div class="pwgen">${inp('senha', id ? '' : randomPin(), 'text', `${id ? '' : 'required'} minlength="6" autocomplete="off" placeholder="${id ? 'Deixe vazio para manter a senha atual' : ''}"`)}<button type="button" class="btn ghost sm" onclick="this.form.senha.value=randomPin()">🎲 Gerar</button></div>
  <p class="mut small">A pessoa entra com esta senha e é obrigada a trocar por uma senha só dela no primeiro acesso.</p>
  <div class="factions">${id ? `<button type="button" class="btn ghost danger" onclick="delUser('${id}')">Excluir</button>` : ''}<button type="button" class="btn ghost" onclick="closeModal()">Cancelar</button><button class="btn pri">💾 Salvar</button></div></form>`);
}
async function saveUser(id) {
  const f = formData('uform'), login = normLogin(f.login);
  if (!login) return toast('Informe o usuário (só letras, números, ponto ou traço)', 'bad');
  if (db.users.some(x => x.login === login && x.id !== id)) return toast(`O usuário "${login}" já existe. Escolha outro.`, 'bad');
  if ((!id || f.senha) && (f.senha || '').length < 6) return toast('A senha provisória precisa ter pelo menos 6 caracteres', 'bad');
  if (!rolesICanSet().includes(f.role)) return toast('Você não tem permissão para dar este perfil', 'bad');
  if (id && !canEditUser(byId('users', id))) return toast('Você não tem permissão para alterar este usuário', 'bad');
  const extra = { cnh: f.cnh, cnhVenc: f.cnhVenc, ...(id ? {} : { criadoPor: state.user.id }) };
  if (id) { const o = byId('users', id); ['eff', 'criadoPor'].forEach(k => { if (o[k] !== undefined && extra[k] === undefined) extra[k] = o[k]; }); }
  busy(true, 'Salvando…');
  try {
    if (id) await adminUsers({ action: 'update', app_id: id, nome: f.nome.trim(), login, role: f.role, ativo: f.ativo === '1', extra, password: f.senha || undefined });
    else await adminUsers({ action: 'create', app_id: uid(), nome: f.nome.trim(), login, role: f.role, ativo: f.ativo === '1', extra, password: f.senha, trocar: true });
    await loadUsers();
  } catch (e) { busy(false); return toast(e.message, 'bad'); }
  busy(false); closeModal(); render();
  if (f.senha) modal(`<h2>✅ Acesso ${id ? 'redefinido' : 'criado'}</h2><p>Entregue estes dados para <b>${esc(f.nome)}</b>:</p>
    <div class="cred"><span>Usuário</span><b>${esc(login)}</b><span>Senha provisória</span><b>${esc(f.senha)}</b></div>
    <p class="mut">No primeiro acesso o sistema vai pedir para criar uma senha nova. Depois disso, nem o gestor sabe a senha dela.</p>
    <div class="factions"><button class="btn pri" onclick="closeModal()">Entendi</button></div>`);
  else toast('Usuário salvo', 'ok');
}
async function delUser(id) {
  const u = byId('users', id);
  if (!u || u.role === 'master') return toast('O usuário master não pode ser excluído', 'bad');
  if (!canEditUser(u) || id === state.user.id) return;
  const uses = db.checklists.some(c => c.userId === id) || db.fuel.some(f => f.userId === id) || (db.servicos || []).some(s => s.motoristaId === id);
  if (!confirm(`EXCLUIR DEFINITIVAMENTE ${u.nome} (${u.login})?${uses ? '\n\nO histórico (checklists, abastecimentos, serviços) continua guardado, mas sem o cadastro do usuário.' : ''}\n\nNão dá para desfazer.`)) return;
  busy(true, 'Excluindo…');
  try { await adminUsers({ action: 'delete', app_id: id }); await loadUsers(); } catch (e) { busy(false); return toast(e.message, 'bad'); }
  busy(false);
  db.tasks = db.tasks.filter(t => !(t.userId === id && t.status === 'pendente'));
  db.vehicles.forEach(v => { if (v.motoristaPadrao === id) v.motoristaPadrao = null; });
  save(); closeModal(); render(); toast('Usuário excluído');
}
