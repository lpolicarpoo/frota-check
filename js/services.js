'use strict';
/* =====================================================================
   SERVIÇOS EXTERNOS (remoção, entrega, coleta…) ligados à OS do Rental Manager
   + controle de EQUIPAMENTOS E ACESSÓRIOS (paleteira, cabos, tartaruga, macaco…)
   ===================================================================== */
const SVSTATUS = { agendado: { t: 'Agendado', c: 'info' }, em_execucao: { t: 'Em execução', c: 'warn' }, concluido: { t: 'Concluído', c: 'ok' }, cancelado: { t: 'Cancelado', c: 'mut' } };
const SVTIPOS = ['Remoção', 'Entrega', 'Coleta', 'Transporte', 'Movimentação / içamento', 'Outro'];
const ITEM_CATS = ['Movimentação de carga', 'Amarração', 'Içamento', 'Calço / apoio', 'Ferramentas', 'Sinalização / EPI', 'Outros'];
const CAT_ICO = { 'Movimentação de carga': '🛒', 'Amarração': '⛓️', 'Içamento': '🏗️', 'Calço / apoio': '🪵', 'Ferramentas': '🔧', 'Sinalização / EPI': '🚧', 'Outros': '📦' };
let SVID = null;
const curSv = () => (db.servicos || []).find(s => s.id === SVID);
const svItem = id => (db.itens || []).find(i => i.id === id) || { id, nome: '(item excluído)', codigo: '', qtd: 0, categoria: 'Outros' };
const itemThumb = (it, cls = '') => it.foto ? `<img class="ithumb ${cls}" data-media="${it.foto.id}" alt="" onclick="viewImg(this)">` : `<span class="ithumb ${cls} emo">${CAT_ICO[it.categoria] || '📦'}</span>`;

/* ---------- dados iniciais ---------- */
function seedItens() {
  const L = [['Paleteira hidráulica 2,5 t', 'Movimentação de carga', 2, 3200], ['Tartaruga de carga (patins) 6 t', 'Movimentação de carga', 8, 890], ['Macaco hidráulico 10 t', 'Içamento', 2, 650],
    ['Talha manual de corrente 3 t', 'Içamento', 1, 1450], ['Cabo de aço 3 m', 'Amarração', 4, 180], ['Cinta de amarração com catraca 5 t', 'Amarração', 10, 120],
    ['Corrente com gancho 8 mm', 'Amarração', 6, 210], ['Manilha 3/4"', 'Amarração', 12, 45], ['Dormente de madeira', 'Calço / apoio', 20, 60],
    ['Rolete de transporte', 'Movimentação de carga', 6, 140], ['Pé de cabra', 'Ferramentas', 2, 90], ['Cone de sinalização', 'Sinalização / EPI', 8, 45]];
  return L.map((x, i) => ({ id: 'it' + (i + 1), codigo: 'EQ-' + String(i + 1).padStart(3, '0'), nome: x[0], categoria: x[1], qtd: x[2], valorUnit: x[3], foto: null, obs: '', ativo: true }));
}
function svBuildSaida(itens, data, km) { const o = { data, km, ok: true, itens: {} }; itens.forEach(x => o.itens[x.itemId] = { qtd: x.qtd, media: [] }); return o; }
function svBuildRet(itens, data, km, over = {}) { const o = { data, km, ok: true, assinatura: null, itens: {} }; itens.forEach(x => o.itens[x.itemId] = { qtd: x.qtd, estado: 'ok', avariada: 0, obs: '', media: [], ...(over[x.itemId] || {}) }); return o; }
function seedServicos() {
  const S = []; let n = 500; const km = id => veh(id).kmAtual || 0;
  const mk = o => { S.push({ id: uid(), num: ++n, tipo: 'Remoção', local: '', valor: 0, descricao: '', fotosExtras: [], status: 'agendado', saida: null, retorno: null, criadoPor: 'g1', criadoEm: nowISO(), demo: true, ...o }); };
  let d = addDays(TODAY, -12), it = [{ itemId: 'it1', qtd: 1 }, { itemId: 'it2', qtd: 4 }, { itemId: 'it6', qtd: 6 }, { itemId: 'it9', qtd: 8 }];
  mk({ osRM: '24518', cliente: 'Grupo Alfa Alimentos', local: 'Rod. Anhanguera, km 92 — Jundiaí/SP', data: d + 'T08:00', vehicleId: 'v2', motoristaId: 'u2', valor: 4800, descricao: 'Remoção de 2 câmaras frias desmontadas', itens: it, status: 'concluido', saida: svBuildSaida(it, d + 'T07:40', km('v2') - 1800), retorno: svBuildRet(it, d + 'T17:10', km('v2') - 1640), concluidoEm: d + 'T17:10' });
  d = addDays(TODAY, -5); it = [{ itemId: 'it2', qtd: 4 }, { itemId: 'it3', qtd: 1 }, { itemId: 'it5', qtd: 2 }, { itemId: 'it9', qtd: 6 }, { itemId: 'it7', qtd: 2 }];
  mk({ osRM: '24602', cliente: 'Construtora Pilar', local: 'Av. das Indústrias, 1450 — Campinas/SP', data: d + 'T07:30', vehicleId: 'v6', motoristaId: 'u2', valor: 3900, descricao: 'Remoção de gerador 180 kVA do canteiro', itens: it, status: 'concluido', saida: svBuildSaida(it, d + 'T07:10', km('v6') - 700), retorno: svBuildRet(it, d + 'T16:40', km('v6') - 560, { it2: { qtd: 3, obs: 'Uma tartaruga ficou presa embaixo do gerador no cliente' }, it5: { estado: 'avariado', avariada: 1, obs: 'Cabo desfiado na ponta' } }), concluidoEm: d + 'T16:40' });
  it = [{ itemId: 'it1', qtd: 1 }, { itemId: 'it6', qtd: 4 }, { itemId: 'it12', qtd: 4 }];
  mk({ osRM: '24655', tipo: 'Entrega', cliente: 'Atacadão Sul Distribuidora', local: 'Rua Industrial, 300 — Sumaré/SP', data: TODAY + 'T07:00', vehicleId: 'v1', motoristaId: 'u1', valor: 2600, descricao: 'Entrega de 3 empilhadeiras locadas', itens: it, status: 'em_execucao', saida: svBuildSaida(it, TODAY + 'T06:50', km('v1')) });
  it = [{ itemId: 'it2', qtd: 6 }, { itemId: 'it4', qtd: 1 }, { itemId: 'it6', qtd: 8 }, { itemId: 'it9', qtd: 10 }];
  mk({ osRM: '24671', cliente: 'Cooperativa AgroVale', local: 'Estrada Municipal, s/n — Holambra/SP', data: TODAY + 'T13:00', vehicleId: 'v3', motoristaId: 'u3', valor: 5200, descricao: 'Remoção de transformador e quadro elétrico', itens: it });
  it = [{ itemId: 'it10', qtd: 4 }, { itemId: 'it11', qtd: 1 }, { itemId: 'it12', qtd: 4 }];
  mk({ osRM: '24690', tipo: 'Coleta', cliente: 'Mercantil Boa Vista', local: 'Rua do Comércio, 85 — Valinhos/SP', data: addDays(TODAY, 2) + 'T09:00', vehicleId: 'v5', motoristaId: 'u4', valor: 1300, descricao: 'Coleta de 2 compressores', itens: it });
  return S;
}
function ensureExtras() {
  let ch = false;
  if (!db.itens) { db.itens = seedItens(); ch = true; }
  if (!db.servicos) {
    db.servicos = seedServicos(); db.svSeq = 600; ch = true;
    db.servicos.filter(s => s.status === 'concluido' && s.valor).forEach(s => db.fin.push({ id: uid(), vehicleId: s.vehicleId, tipo: 'receita', categoria: 'Serviço', descricao: `Serviço externo (${s.tipo}) — OS RM ${s.osRM}`, valor: s.valor, data: s.concluidoEm.slice(0, 10), cliente: s.cliente, nf: '', servicoId: s.id }));
  }
  if (ch) save();
}

/* ---------- cálculos ---------- */
const svSaidaQtd = (s, iid) => { const x = s.saida && s.saida.itens && s.saida.itens[iid]; return x ? +x.qtd : +((s.itens.find(y => y.itemId === iid) || {}).qtd || 0); };
const svFalt = (s, iid) => { const r = s.retorno && s.retorno.itens && s.retorno.itens[iid]; return r ? Math.max(0, svSaidaQtd(s, iid) - (+r.qtd || 0)) : 0; };
function pendencias() {
  const P = [];
  (db.servicos || []).filter(s => s.status === 'concluido' && s.retorno).forEach(s => Object.entries(s.retorno.itens || {}).forEach(([iid, r]) => {
    if (r.resolvido) return; const falt = svFalt(s, iid), avar = r.estado === 'avariado' ? (+r.avariada || 1) : 0;
    if (falt || avar) P.push({ s, iid, r, falt, avar });
  }));
  return P;
}
function itemStatus() {
  const M = {}; (db.itens || []).forEach(i => M[i.id] = { i, campo: 0, falt: 0, avar: 0, onde: [] });
  (db.servicos || []).forEach(s => {
    if (s.status === 'em_execucao' && s.saida && s.saida.ok) s.itens.forEach(x => { const m = M[x.itemId]; if (!m) return; const q = svSaidaQtd(s, x.itemId); if (q) { m.campo += q; m.onde.push(s); } });
  });
  pendencias().forEach(p => { const m = M[p.iid]; if (m) { m.falt += p.falt; m.avar += p.avar; } });
  Object.values(M).forEach(m => m.disp = Math.max(0, (+m.i.qtd || 0) - m.campo - m.falt - m.avar));
  return M;
}
function svAlerts() {
  const a = []; if (!db.servicos) return a;
  pendencias().forEach(p => a.push({ n: 'bad', i: '🧰', t: `${svItem(p.iid).nome}: ${[p.falt ? p.falt + ' faltando' : '', p.avar ? p.avar + ' com avaria' : ''].filter(Boolean).join(' e ')}`, s: `Serviço OS RM ${p.s.osRM} — ${p.s.cliente}`, go: `servicoDetail('${p.s.id}')` }));
  db.servicos.filter(s => s.status === 'agendado' && s.data && s.data.slice(0, 10) < TODAY).forEach(s => a.push({ n: 'warn', i: '🧰', t: `Serviço atrasado — OS RM ${s.osRM}`, s: `${s.cliente} • previsto para ${fdt(s.data)}`, go: `servicoDetail('${s.id}')` }));
  return a;
}

/* =================== MOTORISTA =================== */
function dSvHome() {
  if (!db.servicos) return '';
  const u = state.user;
  const L = db.servicos.filter(s => s.motoristaId === u.id && ['agendado', 'em_execucao'].includes(s.status)).sort((a, b) => (a.data || '').localeCompare(b.data || ''));
  if (!L.length) return '';
  return `<h2 class="dsec">🧰 Seus serviços externos</h2>` + L.map(s => `<button class="dtask sv ${s.status}" onclick="SVID='${s.id}';go('servico')"><span class="ti">${s.status === 'agendado' ? '🧰' : '🔄'}</span><span class="tt"><b>${esc(s.tipo)} — OS ${esc(s.osRM)}</b><small>${esc(s.cliente)} • ${veh(s.vehicleId).placa} • ${s.data && s.data.slice(0, 10) === TODAY ? 'Hoje ' + s.data.slice(11, 16) : fdt(s.data)}</small></span><span class="go sm">${s.status === 'agendado' ? 'INICIAR' : 'FINALIZAR'}</span></button>`).join('');
}
function dServico() {
  const s = curSv(); if (!s) { state.view = 'home'; return dHome(); }
  const v = veh(s.vehicleId), u = state.user;
  const head = `<div class="wz-top"><button class="btn ghost sm" onclick="go('home')">⬅ Voltar</button><span class="wz-tipo sv">${esc(s.tipo)}</span><span class="placa sm">${v.placa}</span></div>
  <div class="svhead"><small>OS Rental Manager</small><b>${esc(s.osRM)}</b><span>${esc(s.cliente)}</span>${s.local ? `<small>📍 ${esc(s.local)}</small>` : ''}<small>🕑 ${fdt(s.data)}</small>${s.descricao ? `<p>${esc(s.descricao)}</p>` : ''}</div>`;
  if (s.status === 'agendado') {
    if (!(v.status === 'em_uso' && v.motoristaAtual === u.id)) {
      return head + `<div class="dcard warnc"><b>📋 Primeiro faça o checklist de saída do veículo ${v.placa}.</b>
      <p>${v.status === 'disponivel' ? 'Depois do checklist, volte aqui para conferir os itens do serviço.' : v.status === 'em_uso' ? 'Este veículo está com outro motorista. Fale com o gestor.' : `Este veículo está ${VSTATUS[v.status].t.toLowerCase()}. Fale com o gestor.`}</p>
      ${v.status === 'disponivel' ? `<button class="btn huge pri" onclick="startChecklist('saida','${v.id}')">🟢 FAZER CHECKLIST DE SAÍDA</button>` : ''}</div>`;
    }
    const sd = s.saida || (s.saida = { itens: {}, km: '', ok: false });
    const extra = (db.itens || []).filter(i => i.ativo !== false && !s.itens.some(x => x.itemId === i.id));
    return head + `<div class="wz-head"><span class="wz-ico">📦</span><div><small>Saída</small><h2>Confira e fotografe os itens</h2></div></div>
    <p class="wz-say">Tire uma foto de cada item que vai levar. Ajuste a quantidade se precisar.</p>
    ${s.itens.map(x => {
      const it = svItem(x.itemId), st = sd.itens[x.itemId] || (sd.itens[x.itemId] = { qtd: x.qtd, media: [] });
      return `<div class="ck-item ${st.qtd && st.media.length ? 'ok' : ''}" id="sv_${x.itemId}"><div class="ck-main">${itemThumb(it)}<div class="ck-txt"><b>${esc(it.nome)}</b><small>${esc(it.codigo)} • pedido: ${x.qtd}</small></div></div>
      <div class="qty"><span>Quantidade levando</span><button onclick="svQty('s','${x.itemId}',-1)">−</button><b>${st.qtd}</b><button onclick="svQty('s','${x.itemId}',1)">+</button></div>
      ${st.qtd ? `<div class="ck-nok plain">${mediaPicker('svs:' + x.itemId, st.media, false)}</div>` : ''}</div>`;
    }).join('')}
    ${extra.length ? `<label class="lbl">➕ Levar outro item</label><select class="sel big" onchange="svAddItem(this.value)"><option value="">Escolha…</option>${extra.map(i => `<option value="${i.id}">${esc(i.nome)}</option>`).join('')}</select>` : ''}
    <div class="field-big" style="margin-top:16px"><label>🔢 KM na saída</label><input class="inp-huge" ${kmAttrs("curSv().saida.km=kmInput(this);kmLive(this," + v.kmAtual + ")")} onchange="save()" value="${fmtThousands(sd.km || v.kmAtual)}"><div class="kmlive">${kmLiveHtml(sd.km || v.kmAtual, v.kmAtual)}</div></div>
    <div class="wz-foot"><button class="btn huge pri" onclick="svConfirmSaida()">✅ CONFIRMAR SAÍDA DOS ITENS</button></div>`;
  }
  if (s.status === 'em_execucao') {
    const rt = s.retorno || (s.retorno = { itens: {}, km: '', assinatura: null, ok: false });
    return head + `<div class="wz-head"><span class="wz-ico">🔄</span><div><small>Retorno</small><h2>Confira o que voltou</h2></div></div>
    <p class="wz-say">Para cada item: diga quantos voltaram, se voltou bom ou com avaria, e tire uma foto.</p>
    ${s.itens.filter(x => svSaidaQtd(s, x.itemId) > 0).map(x => {
      const it = svItem(x.itemId), sq = svSaidaQtd(s, x.itemId);
      const r = rt.itens[x.itemId] || (rt.itens[x.itemId] = { qtd: sq, estado: 'ok', avariada: 0, obs: '', media: [] });
      const falt = sq - r.qtd;
      return `<div class="ck-item ${falt > 0 ? 'nok' : r.estado === 'avariado' ? 'warnb' : r.media.length ? 'ok' : ''}" id="sv_${x.itemId}"><div class="ck-main">${itemThumb(it)}<div class="ck-txt"><b>${esc(it.nome)}</b><small>${esc(it.codigo)} • saíram: <b>${sq}</b></small></div></div>
      <div class="qty"><span>Quantos voltaram</span><button onclick="svQty('r','${x.itemId}',-1)">−</button><b>${r.qtd}</b><button onclick="svQty('r','${x.itemId}',1)">+</button></div>
      ${falt > 0 ? `<div class="falt">❌ Faltando ${falt}</div>` : ''}
      ${r.qtd > 0 ? `<div class="ck-btns wide"><button class="yes ${r.estado === 'ok' ? 'on' : ''}" onclick="svEst('${x.itemId}','ok')">👍<span>Voltou bom</span></button><button class="no ${r.estado === 'avariado' ? 'on' : ''}" onclick="svEst('${x.itemId}','avariado')">⚠️<span>Com avaria</span></button></div>` : ''}
      ${r.estado === 'avariado' && r.qtd > 0 ? `<div class="qty"><span>Quantos com avaria</span><button onclick="svQty('a','${x.itemId}',-1)">−</button><b>${r.avariada}</b><button onclick="svQty('a','${x.itemId}',1)">+</button></div>` : ''}
      <div class="ck-nok plain"><textarea rows="2" placeholder="${falt > 0 ? 'O que aconteceu com o item que faltou? (obrigatório)' : r.estado === 'avariado' ? 'Qual é a avaria? (obrigatório)' : 'Observação (opcional)'}" onchange="curSv().retorno.itens['${x.itemId}'].obs=this.value;save()">${esc(r.obs)}</textarea>${r.qtd > 0 ? mediaPicker('svr:' + x.itemId, r.media, true) : ''}</div></div>`;
    }).join('')}
    <div class="dstep"><span class="n">📸</span>Fotos do serviço (local, carga) — se quiser</div>${mediaPicker('svx', s.fotosExtras || (s.fotosExtras = []), true)}
    <div class="field-big" style="margin-top:16px"><label>🔢 KM na chegada</label><input class="inp-huge" ${kmAttrs("curSv().retorno.km=kmInput(this);kmLive(this," + v.kmAtual + ")")} onchange="save()" value="${fmtThousands(rt.km)}" placeholder="${fmtThousands(v.kmAtual)}"><div class="kmlive">${kmLiveHtml(rt.km, v.kmAtual)}</div></div>
    <label class="lbl-big">✍️ Assinatura</label><div class="sig-wrap"><canvas id="sig"></canvas><div class="sig-line">Assine aqui com o dedo</div></div>
    <div class="row center"><button class="btn ghost" onclick="sigClear()">🧽 Apagar e assinar de novo</button></div>
    <div class="wz-foot"><button class="btn huge okb" onclick="svFinish()">✅ FINALIZAR SERVIÇO</button></div>`;
  }
  return head + `<div class="dcard"><b>Este serviço está ${SVSTATUS[s.status].t.toLowerCase()}.</b></div>`;
}
function svQty(f, iid, d) {
  const s = curSv();
  if (f === 's') { const x = s.saida.itens[iid]; x.qtd = clamp(x.qtd + d, 0, 999); }
  if (f === 'r') { const r = s.retorno.itens[iid]; r.qtd = clamp(r.qtd + d, 0, svSaidaQtd(s, iid)); r.avariada = Math.min(r.avariada, r.qtd); }
  if (f === 'a') { const r = s.retorno.itens[iid]; r.avariada = clamp(r.avariada + d, 1, Math.max(1, r.qtd)); }
  save(); dRender();
}
function svEst(iid, e) { const r = curSv().retorno.itens[iid]; r.estado = e; if (e === 'avariado' && !r.avariada) r.avariada = 1; if (e === 'ok') r.avariada = 0; save(); dRender(); }
function svAddItem(id) { if (!id) return; const s = curSv(); s.itens.push({ itemId: id, qtd: 1, extra: true }); s.saida.itens[id] = { qtd: 1, media: [] }; save(); dRender(); }
function svConfirmSaida() {
  const s = curSv(), v = veh(s.vehicleId), sd = s.saida;
  const nf = s.itens.find(x => sd.itens[x.itemId].qtd > 0 && !sd.itens[x.itemId].media.length);
  if (nf) { document.getElementById('sv_' + nf.itemId).scrollIntoView({ behavior: 'smooth', block: 'center' }); return toast('Tire a foto de: ' + svItem(nf.itemId).nome, 'bad'); }
  if (!s.itens.some(x => sd.itens[x.itemId].qtd > 0)) return toast('Nenhum item com quantidade', 'bad');
  const km = +onlyDigits(sd.km || v.kmAtual);
  if (km < v.kmAtual) return toast(`KM menor que o último registrado (${num(v.kmAtual)})`, 'bad');
  sd.km = km; sd.ok = true; sd.data = nowISO(); sd.userId = state.user.id; s.status = 'em_execucao'; v.kmAtual = Math.max(v.kmAtual, km);
  save(); go('ok', { t: 'Saída registrada! 🧰', s: 'Bom serviço. Na volta, toque no serviço na tela inicial para conferir os itens.' });
}
function svFinish() {
  const s = curSv(), v = veh(s.vehicleId), rt = s.retorno;
  for (const x of s.itens.filter(x => svSaidaQtd(s, x.itemId) > 0)) {
    const r = rt.itens[x.itemId], it = svItem(x.itemId), el = () => document.getElementById('sv_' + x.itemId).scrollIntoView({ behavior: 'smooth', block: 'center' });
    if (r.qtd > 0 && !r.media.length) { el(); return toast('Tire a foto de: ' + it.nome, 'bad'); }
    if ((svFalt(s, x.itemId) > 0 || r.estado === 'avariado') && !r.obs.trim()) { el(); return toast('Explique o que aconteceu com: ' + it.nome, 'bad'); }
  }
  const km = +onlyDigits(rt.km);
  if (!km) return toast('Digite o KM na chegada', 'bad');
  if (km < (s.saida.km || 0)) return toast(`KM menor que o da saída (${num(s.saida.km)})`, 'bad');
  if (!rt.assinatura) return toast('Assine no quadro', 'bad');
  rt.km = km; rt.ok = true; rt.data = nowISO(); rt.userId = state.user.id; s.status = 'concluido'; s.concluidoEm = rt.data; v.kmAtual = Math.max(v.kmAtual, km);
  if (+s.valor > 0 && !db.fin.some(f => f.servicoId === s.id)) db.fin.push({ id: uid(), vehicleId: s.vehicleId, tipo: 'receita', categoria: 'Serviço', descricao: `Serviço externo (${s.tipo}) — OS RM ${s.osRM}`, valor: +s.valor, data: TODAY, cliente: s.cliente, nf: '', servicoId: s.id });
  save();
  const pend = pendencias().filter(p => p.s.id === s.id).length;
  go('ok', { t: 'Serviço finalizado! ✅', s: pend ? `Você informou ${pend} item(ns) faltando ou com avaria. O gestor já foi avisado.` : 'Todos os itens voltaram. Obrigado!' });
}

/* =================== GESTÃO =================== */
function pServicos() {
  const p = state.params, st = p.st || 'abertos', q = (p.q || '').toLowerCase();
  const G = { abertos: s => ['agendado', 'em_execucao'].includes(s.status), agendado: s => s.status === 'agendado', em_execucao: s => s.status === 'em_execucao', concluido: s => s.status === 'concluido', cancelado: s => s.status === 'cancelado', todos: () => true };
  const LB = { abertos: 'Em aberto', agendado: 'Agendados', em_execucao: 'Em execução', concluido: 'Concluídos', cancelado: 'Cancelados', todos: 'Todos' };
  const base = db.servicos.filter(s => (!p.vid || s.vehicleId === p.vid) && (!p.uid || s.motoristaId === p.uid) && (!q || [s.osRM, s.cliente, s.local, s.tipo, s.num].join(' ').toLowerCase().includes(q)));
  const L = base.filter(G[st]).sort((a, b) => (b.data || '').localeCompare(a.data || ''));
  const P = pendencias(), M = itemStatus(), { from, to } = range();
  const conc = db.servicos.filter(s => s.status === 'concluido' && inR(s.concluidoEm, from, to));
  const open = p.open; delete p.open;
  return {
    title: 'Serviços externos',
    tools: `${periodSel()}<input class="sel search" placeholder="Buscar OS Rental Manager, cliente…" value="${esc(p.q || '')}" onchange="setP('q',this.value)"><select class="sel" onchange="setP('vid',this.value)">${vOpts(p.vid, 'Todos os veículos')}</select><select class="sel" onchange="setP('uid',this.value)">${uOpts(p.uid, 'motorista', 'Todos os motoristas')}</select><button class="btn ghost sm" onclick="exportSv()">⬇️ CSV</button><button class="btn pri sm" onclick="servicoForm()">+ Novo serviço</button>`,
    html: `<div class="kpis">${kpi('🗓️', 'Agendados', db.servicos.filter(s => s.status === 'agendado').length, '', 'info')}${kpi('🔄', 'Em execução', db.servicos.filter(s => s.status === 'em_execucao').length, '', 'warn')}${kpi('✅', `Concluídos (${state.period} dias)`, conc.length, money0(sum(conc, s => s.valor)) + ' faturados', 'ok')}${kpi('📦', 'Itens em campo agora', sum(Object.values(M), m => m.campo), 'paleteiras, cabos, tartarugas…')}${kpi('⚠️', 'Pendências de itens', P.length, sum(P, x => x.falt) + ' faltando • ' + sum(P, x => x.avar) + ' com avaria', P.length ? 'bad' : 'ok')}</div>
    ${P.length ? card('Pendências de equipamentos (faltando ou com avaria)', pendTable(P)) : ''}
    <div class="chips">${Object.keys(G).map(k => `<button class="${st === k ? 'act' : ''}" onclick="setP('st','${k}')">${LB[k]} <em>${base.filter(G[k]).length}</em></button>`).join('')}</div>
    ${card('', svTable(L))}`,
    after() { if (open) servicoDetail(open); },
  };
}
function svTable(L) {
  if (!L.length) return empty('Nenhum serviço encontrado');
  return `<div class="tscroll"><table class="tbl"><thead><tr><th>Nº</th><th>OS Rental Manager</th><th>Tipo</th><th>Cliente / local</th><th>Data</th><th>Veículo</th><th>Motorista</th><th class="r">Itens</th><th>Status</th><th>Pendências</th><th class="r">Valor</th></tr></thead><tbody>${L.map(s => {
    const pd = pendencias().filter(p => p.s.id === s.id);
    return `<tr class="click" onclick="servicoDetail('${s.id}')"><td>${s.num}</td><td><b>${esc(s.osRM)}</b></td><td>${esc(s.tipo)}</td><td>${esc(s.cliente)}<br><small class="mut">${esc(s.local || '')}</small></td><td>${fdt(s.data)}</td><td>${veh(s.vehicleId).placa}</td><td>${esc(usr(s.motoristaId).nome)}</td><td class="r">${sum(s.itens, x => svSaidaQtd(s, x.itemId))}</td><td>${badge(SVSTATUS[s.status].t, SVSTATUS[s.status].c)}</td><td>${pd.length ? badge(pd.length + ' pendência(s)', 'bad') : s.status === 'concluido' ? badge('OK', 'ok') : ''}</td><td class="r">${s.valor ? money0(s.valor) : '—'}</td></tr>`;
  }).join('')}</tbody></table></div>`;
}
function pendTable(P) {
  return `<div class="tscroll"><table class="tbl"><thead><tr><th>Item</th><th>Serviço</th><th>Motorista</th><th class="r">Faltando</th><th class="r">Com avaria</th><th>O que aconteceu</th><th></th></tr></thead><tbody>${P.map(p => `<tr><td>${itemThumb(svItem(p.iid), 'sm')} <b>${esc(svItem(p.iid).nome)}</b></td><td><a onclick="servicoDetail('${p.s.id}')">OS RM ${esc(p.s.osRM)}</a><br><small class="mut">${esc(p.s.cliente)} • ${fdate(p.s.concluidoEm)}</small></td><td>${esc(usr(p.s.motoristaId).nome)}</td><td class="r">${p.falt ? `<b class="tbad">${p.falt}</b>` : '—'}</td><td class="r">${p.avar ? `<b class="twarn">${p.avar}</b>` : '—'}</td><td>${esc(p.r.obs || '')}</td>
  <td class="nowrap"><button class="btn ghost sm" onclick="resolvePend('${p.s.id}','${p.iid}','ok')">${p.falt ? 'Encontrado' : 'Reparado'}</button><button class="btn ghost sm danger" onclick="resolvePend('${p.s.id}','${p.iid}','baixa')">Dar baixa</button></td></tr>`).join('')}</tbody></table></div>`;
}
function resolvePend(sid, iid, acao) {
  const s = byId('servicos', sid), r = s.retorno.itens[iid], it = svItem(iid), falt = svFalt(s, iid), avar = r.estado === 'avariado' ? (+r.avariada || 1) : 0;
  const msg = acao === 'baixa' ? `Dar baixa de ${falt + avar} unidade(s) de "${it.nome}" no estoque (perda / descarte)?` : `Marcar "${it.nome}" como ${falt ? 'encontrado / devolvido' : 'reparado'}?`;
  const obs = prompt(msg + '\n\nObservação (opcional):', ''); if (obs === null) return;
  if (acao === 'baixa' && db.itens.some(i => i.id === iid)) it.qtd = Math.max(0, (+it.qtd || 0) - falt - avar);
  r.resolvido = true; r.resolucao = { acao, obs, por: state.user.id, em: nowISO() };
  save(); toast('Pendência resolvida', 'ok'); closeModal(); render();
}
function exportSv() {
  downloadCSV('servicos_externos', [['Nº', 'OS Rental Manager', 'Tipo', 'Cliente', 'Local', 'Data', 'Placa', 'Motorista', 'Status', 'Item', 'Qtd saída', 'Qtd retorno', 'Faltando', 'Com avaria', 'Obs', 'Valor'],
    ...db.servicos.flatMap(s => s.itens.map(x => { const r = s.retorno && s.retorno.itens[x.itemId]; return [s.num, s.osRM, s.tipo, s.cliente, s.local, fdt(s.data), veh(s.vehicleId).placa, usr(s.motoristaId).nome, SVSTATUS[s.status].t, svItem(x.itemId).nome, s.saida ? svSaidaQtd(s, x.itemId) : x.qtd, r ? r.qtd : '', svFalt(s, x.itemId), r && r.estado === 'avariado' ? r.avariada : '', r ? r.obs : '', s.valor]; }))]);
}
function servicoForm(id) {
  const s = id ? byId('servicos', id) : { tipo: 'Remoção', data: TODAY + 'T08:00', itens: [], status: 'agendado', valor: '', osRM: '', cliente: '', local: '', descricao: '' };
  if (id && s.status !== 'agendado' && !isMaster()) return toast('Só é possível editar serviços agendados', 'bad');
  const M = itemStatus(), q = iid => (s.itens.find(x => x.itemId === iid) || {}).qtd || '';
  const clientes = [...new Set([...db.servicos.map(x => x.cliente), ...db.fin.map(f => f.cliente)].filter(Boolean))];
  modal(`<h2>${id ? `Editar serviço nº ${s.num}` : 'Novo serviço externo'}</h2>
  <form id="svform" class="form" onsubmit="event.preventDefault();saveServico('${id || ''}')"><div class="fgrid">
  ${fld('Nº da OS no Rental Manager *', inp('osRM', s.osRM, 'text', 'required placeholder="Ex.: 24710"'))}${fld('Tipo de serviço', `<select name="tipo">${opts(SVTIPOS, s.tipo)}</select>`)}
  ${fld('Cliente *', inp('cliente', s.cliente, 'text', 'required list="svCli"') + `<datalist id="svCli">${clientes.map(c => `<option value="${esc(c)}">`).join('')}</datalist>`)}${fld('Data e hora', inp('data', s.data, 'datetime-local'))}
  ${fld('Veículo *', `<select name="vehicleId" required>${vOpts(s.vehicleId, 'Selecione')}</select>`)}${fld('Motorista *', `<select name="motoristaId" required>${uOpts(s.motoristaId, 'motorista', 'Selecione')}</select>`)}
  ${fld('Valor do serviço (R$)', inp('valor', s.valor, 'number', 'step="0.01"'))}${fld('Local / endereço', inp('local', s.local), 'full')}
  ${fld('Descrição', `<textarea name="descricao" rows="2">${esc(s.descricao)}</textarea>`, 'full')}</div>
  <h4>Equipamentos e acessórios que vão no serviço</h4>
  <div class="tscroll"><table class="tbl compact"><thead><tr><th>Item</th><th>Categoria</th><th class="r">Disponível</th><th class="r">Quantidade</th></tr></thead><tbody>${db.itens.filter(i => i.ativo !== false).map(i => `<tr><td>${itemThumb(i, 'sm')} ${esc(i.nome)} <small class="mut">${esc(i.codigo)}</small></td><td>${esc(i.categoria)}</td><td class="r">${M[i.id].disp + (+q(i.id) && s.status === 'em_execucao' ? +q(i.id) : 0)}</td><td class="r"><input type="number" min="0" class="qin" data-item="${i.id}" value="${q(i.id)}"></td></tr>`).join('')}</tbody></table></div>
  <p class="mut small">O motorista fotografa cada item na saída e na volta. Quando a quantidade não bate, o sistema abre uma pendência.</p>
  <div class="factions"><button type="button" class="btn ghost" onclick="closeModal()">Cancelar</button><button class="btn pri">Salvar</button></div></form>`, { wide: true });
}
function saveServico(id) {
  const f = formData('svform');
  const itens = [...document.querySelectorAll('#svform .qin')].map(i => ({ itemId: i.dataset.item, qtd: +i.value || 0 })).filter(x => x.qtd > 0);
  if (!f.osRM.trim() || !f.cliente.trim() || !f.vehicleId || !f.motoristaId) return toast('Preencha OS, cliente, veículo e motorista', 'bad');
  if (!itens.length) return toast('Escolha pelo menos um equipamento', 'bad');
  if (db.servicos.some(x => x.osRM.trim() === f.osRM.trim() && x.id !== id && x.status !== 'cancelado') && !confirm(`Já existe um serviço com a OS ${f.osRM}. Salvar mesmo assim?`)) return;
  const M = itemStatus(), over = itens.filter(x => x.qtd > M[x.itemId].disp);
  if (over.length && !confirm('Quantidade maior que a disponível para: ' + over.map(x => svItem(x.itemId).nome).join(', ') + '. Salvar mesmo assim?')) return;
  const s = id ? byId('servicos', id) : { id: uid(), num: ++db.svSeq, status: 'agendado', saida: null, retorno: null, fotosExtras: [], criadoPor: state.user.id, criadoEm: nowISO() };
  Object.assign(s, { osRM: f.osRM.trim(), tipo: f.tipo, cliente: f.cliente.trim(), data: f.data, vehicleId: f.vehicleId, motoristaId: f.motoristaId, valor: +f.valor || 0, local: f.local, descricao: f.descricao, itens });
  if (!id) db.servicos.push(s);
  save(); closeModal(); toast(id ? 'Serviço atualizado' : `Serviço nº ${s.num} criado — já aparece para o motorista`, 'ok'); render();
}
function servicoDetail(id) {
  const s = byId('servicos', id); if (!s) return;
  const pd = pendencias().filter(p => p.s.id === s.id), kmR = s.retorno && s.retorno.ok ? s.retorno.km - s.saida.km : null;
  const canEdit = can('gestor', 'gerencial');
  modal(`<div class="ckd"><h2>Serviço nº ${s.num} · OS Rental Manager ${esc(s.osRM)} ${badge(SVSTATUS[s.status].t, SVSTATUS[s.status].c)}</h2>
  <div class="infogrid"><div><small>Tipo</small><b>${esc(s.tipo)}</b></div><div><small>Cliente</small><b>${esc(s.cliente)}</b></div><div><small>Local</small><b>${esc(s.local || '—')}</b></div><div><small>Data prevista</small><b>${fdt(s.data)}</b></div>
  <div><small>Veículo</small><b>${veh(s.vehicleId).placa}</b></div><div><small>Motorista</small><b>${esc(usr(s.motoristaId).nome)}</b></div><div><small>Valor</small><b>${s.valor ? money(s.valor) : '—'}</b></div><div><small>Saída / retorno</small><b>${s.saida && s.saida.ok ? fdt(s.saida.data) : '—'} → ${s.retorno && s.retorno.ok ? fdt(s.retorno.data) : '—'}</b>${kmR != null ? `<small>${num(kmR)} km rodados</small>` : ''}</div></div>
  ${s.descricao ? `<p>${esc(s.descricao)}</p>` : ''}
  ${s.demo ? '<p class="hint">Registro de demonstração (gerado sem fotos).</p>' : ''}
  <h3>Equipamentos e acessórios</h3>
  <div class="tscroll"><table class="tbl"><thead><tr><th>Item</th><th class="r">Pedido</th><th>Saída</th><th>Retorno</th><th>Situação</th></tr></thead><tbody>${s.itens.map(x => {
    const it = svItem(x.itemId), so = s.saida && s.saida.itens[x.itemId], r = s.retorno && s.retorno.itens[x.itemId], falt = svFalt(s, x.itemId), p = pd.find(y => y.iid === x.itemId);
    const sit = !r || !s.retorno.ok ? (s.status === 'em_execucao' ? badge('Em campo', 'warn') : '') : r.resolvido ? badge(r.resolucao.acao === 'baixa' ? 'Baixado do estoque' : 'Resolvido', 'mut') : falt ? badge(`${falt} faltando`, 'bad') : r.estado === 'avariado' ? badge(`${r.avariada} com avaria`, 'warn') : badge('Voltou OK', 'ok');
    return `<tr><td>${itemThumb(it, 'sm')} <b>${esc(it.nome)}</b><br><small class="mut">${esc(it.codigo)}${x.extra ? ' • incluído pelo motorista' : ''}</small></td><td class="r">${x.qtd}</td>
    <td>${so ? `<b>${so.qtd}</b>${so.media.length ? `<div class="gal mini">${so.media.map(m => mediaTag(m)).join('')}</div>` : ''}` : '—'}</td>
    <td>${r && s.retorno.ok ? `<b>${r.qtd}</b>${r.obs ? `<br><small>${esc(r.obs)}</small>` : ''}${r.media.length ? `<div class="gal mini">${r.media.map(m => mediaTag(m)).join('')}</div>` : ''}` : '—'}</td>
    <td>${sit}${p && canEdit ? `<div class="row"><button class="btn ghost sm" onclick="resolvePend('${s.id}','${x.itemId}','ok')">${falt ? 'Encontrado' : 'Reparado'}</button><button class="btn ghost sm danger" onclick="resolvePend('${s.id}','${x.itemId}','baixa')">Dar baixa</button></div>` : ''}${r && r.resolvido && r.resolucao.obs ? `<br><small class="mut">${esc(r.resolucao.obs)}</small>` : ''}</td></tr>`;
  }).join('')}</tbody></table></div>
  ${(s.fotosExtras || []).length ? `<h3>Fotos do serviço</h3><div class="gal">${s.fotosExtras.map(m => mediaTag(m)).join('')}</div>` : ''}
  ${s.retorno && s.retorno.assinatura ? `<h3>Assinatura do motorista</h3><img class="sig-lg" src="${s.retorno.assinatura}" alt="assinatura">` : ''}
  <div class="factions noprint">
    ${(isMaster() || (canEdit && s.status === 'agendado')) ? `<button class="btn ghost danger" onclick="delServico('${s.id}')">Excluir</button>` : ''}
    ${canEdit && ['agendado', 'em_execucao'].includes(s.status) ? `<button class="btn ghost" onclick="cancelServico('${s.id}')">Cancelar serviço</button>` : ''}
    <button class="btn ghost" onclick="window.print()">Imprimir</button>
    ${canEdit && (s.status === 'agendado' || isMaster()) ? `<button class="btn pri" onclick="servicoForm('${s.id}')">Editar</button>` : ''}</div></div>`, { wide: true });
}
function cancelServico(id) { const s = byId('servicos', id); if (!confirm(`Cancelar o serviço OS ${s.osRM}?${s.status === 'em_execucao' ? '\nOs itens que estão em campo voltam a contar como disponíveis.' : ''}`)) return; s.status = 'cancelado'; save(); closeModal(); render(); toast('Serviço cancelado'); }
function delServico(id) { if (!confirm('Excluir este serviço definitivamente?')) return; db.servicos = db.servicos.filter(s => s.id !== id); db.fin = db.fin.filter(f => f.servicoId !== id); save(); closeModal(); render(); toast('Serviço excluído'); }

/* ---------- catálogo de equipamentos ---------- */
function pEquip() {
  const M = itemStatus(), P = pendencias(), L = Object.values(M).filter(m => m.i.ativo !== false || state.params.inativos);
  return {
    title: 'Equipamentos e acessórios',
    tools: `<input class="sel search" placeholder="Buscar item" oninput="filterRows(this.value,'#eqtbl tbody tr')"><button class="btn pri sm" onclick="itemForm()">+ Novo item</button>`,
    html: `<div class="kpis">${kpi('📦', 'Tipos de item', L.length)}${kpi('🔢', 'Peças no total', sum(L, m => m.i.qtd))}${kpi('🚚', 'Em campo agora', sum(L, m => m.campo), 'em serviços em execução', 'warn')}${kpi('⚠️', 'Faltando / com avaria', sum(L, m => m.falt + m.avar), P.length + ' pendência(s)', P.length ? 'bad' : 'ok')}${kpi('💰', 'Valor do inventário', money0(sum(L, m => m.i.qtd * (m.i.valorUnit || 0))))}</div>
    ${P.length ? card('Pendências', pendTable(P)) : ''}
    ${card('', `<div class="tscroll"><table class="tbl" id="eqtbl"><thead><tr><th>Item</th><th>Código</th><th>Categoria</th><th class="r">Total</th><th class="r">Em campo</th><th class="r">Faltando</th><th class="r">Avariado</th><th class="r">Disponível</th><th class="r">Valor unit.</th><th>Onde está</th></tr></thead><tbody>${L.map(m => `<tr class="click" onclick="itemForm('${m.i.id}')"><td>${itemThumb(m.i, 'sm')} <b>${esc(m.i.nome)}</b>${m.i.ativo === false ? ' ' + badge('Inativo', 'mut') : ''}</td><td>${esc(m.i.codigo)}</td><td>${esc(m.i.categoria)}</td><td class="r">${m.i.qtd}</td><td class="r">${m.campo || '—'}</td><td class="r">${m.falt ? `<b class="tbad">${m.falt}</b>` : '—'}</td><td class="r">${m.avar ? `<b class="twarn">${m.avar}</b>` : '—'}</td><td class="r"><b class="${m.disp ? 'tok' : 'tbad'}">${m.disp}</b></td><td class="r">${money(m.i.valorUnit)}</td><td>${m.onde.map(s => `<a onclick="event.stopPropagation();servicoDetail('${s.id}')">${veh(s.vehicleId).placa} · OS ${esc(s.osRM)}</a>`).join('<br>') || '<span class="mut">Na base</span>'}</td></tr>`).join('')}</tbody></table></div>`)}`,
  };
}
let ITF = null;
function itemForm(id) {
  const i = id ? byId('itens', id) : { codigo: 'EQ-' + String((db.itens.length || 0) + 1).padStart(3, '0'), nome: '', categoria: 'Movimentação de carga', qtd: 1, valorUnit: '', obs: '', ativo: true, foto: null };
  ITF = i.foto || null;
  modal(`<h2>${id ? 'Editar item' : 'Novo equipamento / acessório'}</h2><form id="itform" class="form" onsubmit="event.preventDefault();saveItem('${id || ''}')">
  <div class="itphoto" id="itphoto">${itPhotoHtml()}</div>
  <div class="fgrid">${fld('Nome *', inp('nome', i.nome, 'text', 'required placeholder="Ex.: Paleteira hidráulica"'))}${fld('Código / patrimônio', inp('codigo', i.codigo))}
  ${fld('Categoria', `<select name="categoria">${opts(ITEM_CATS, i.categoria)}</select>`)}${fld('Quantidade total', inp('qtd', i.qtd, 'number', 'min="0"'))}
  ${fld('Valor unitário (R$)', inp('valorUnit', i.valorUnit, 'number', 'step="0.01"'))}${fld('Situação', `<select name="ativo">${opts([['1', 'Ativo'], ['0', 'Inativo']], i.ativo === false ? '0' : '1')}</select>`)}
  ${fld('Observações', inp('obs', i.obs), 'full')}</div>
  <div class="factions">${id ? `<button type="button" class="btn ghost danger" onclick="delItem('${id}')">Excluir</button>` : ''}<button type="button" class="btn ghost" onclick="closeModal()">Cancelar</button><button class="btn pri">Salvar</button></div></form>`);
}
const itPhotoHtml = () => `${ITF ? `<img data-media="${ITF.id}" alt="">` : '<span class="emo">📦</span>'}<label class="btn ghost sm">${ITF ? 'Trocar foto' : 'Adicionar foto'}<input type="file" accept="image/*" hidden onchange="itPick(this)"></label>`;
async function itPick(input) { const f = input.files[0]; input.value = ''; if (!f) return; busy(true, 'Otimizando foto…'); const m = await storeFile(f, ''); busy(false); if (m) { ITF = m; const b = document.getElementById('itphoto'); b.innerHTML = itPhotoHtml(); hydrate(b); } }
function saveItem(id) {
  const f = formData('itform');
  const i = id ? byId('itens', id) : { id: uid() };
  Object.assign(i, { nome: f.nome.trim(), codigo: f.codigo.trim(), categoria: f.categoria, qtd: +f.qtd || 0, valorUnit: +f.valorUnit || 0, obs: f.obs, ativo: f.ativo === '1', foto: ITF });
  if (!id) db.itens.push(i);
  save(); closeModal(); toast('Item salvo', 'ok'); render();
}
function delItem(id) {
  const used = db.servicos.some(s => s.itens.some(x => x.itemId === id));
  if (used && !isMaster()) { if (confirm('Este item já foi usado em serviços. Para não perder o histórico ele será INATIVADO. Continuar?')) { byId('itens', id).ativo = false; save(); closeModal(); render(); } return; }
  if (!confirm(`Excluir este item definitivamente?${used ? '\nEle aparece em serviços antigos; o histórico continua, mas sem o cadastro.' : ''}`)) return;
  db.itens = db.itens.filter(i => i.id !== id); save(); closeModal(); render(); toast('Item excluído');
}

/* ---------- registro no menu ---------- */
(function () {
  const at = NAV.findIndex(n => n.k === 'plano') + 1;
  NAV.splice(at, 0, { k: 'servicos', t: 'Serviços externos', i: '🧰', r: ['gestor', 'gerencial'] }, { k: 'equipamentos', t: 'Equipamentos e acessórios', i: '📦', r: ['gestor', 'gerencial'] });
  PAGES.servicos = pServicos; PAGES.equipamentos = pEquip;
})();
