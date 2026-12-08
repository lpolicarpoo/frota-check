'use strict';
/* =====================================================================
   Área do MOTORISTA — telas grandes, ícones, áudio e poucas palavras
   ===================================================================== */
let W = null;   // checklist em andamento
let MR = null;  // pedido de manutenção em andamento
let FU = null;  // abastecimento em andamento

const DRAFT = () => 'fc_draft_' + state.user.id;
function saveDraft() { if (!W) return; try { localStorage.setItem(DRAFT(), JSON.stringify(W)); } catch (e) { } }
function clearDraft() { try { localStorage.removeItem(DRAFT()); } catch (e) { } }
function getDraft() { try { return JSON.parse(localStorage.getItem(DRAFT()) || 'null'); } catch (e) { return null; } }
function resumeDraft() { W = getDraft(); if (W) go('wizard'); }

function dictate(key) {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) { toast('Este celular não permite falar para escrever aqui. Digite ou grave um vídeo.', 'warn'); return; }
  const r = new SR(); r.lang = 'pt-BR'; r.interimResults = false;
  r.onresult = e => {
    const t = e.results[0][0].transcript;
    if (key === 'mr') MR.desc = (MR.desc ? MR.desc + ' ' : '') + t;
    else if (key === 'obs') W.obs = (W.obs ? W.obs + ' ' : '') + t;
    else if (key.startsWith('item:')) { const k = key.slice(5); W.itens[k].obs = (W.itens[k].obs ? W.itens[k].obs + ' ' : '') + t; }
    else if (key.startsWith('pneu:')) { const k = key.slice(5); W.pneus[k].obs = (W.pneus[k].obs ? W.pneus[k].obs + ' ' : '') + t; }
    saveDraft(); dRender();
  };
  r.onerror = () => toast('Não entendi. Tente de novo.', 'warn');
  r.start(); toast('🎤 Pode falar…');
}
const micBtn = key => `<button class="btn ghost sm mic" onclick="dictate('${key}')">🎤 Falar</button>`;

function driverShell() {
  const u = state.user;
  return `<div class="drv"><header class="dtop"><div class="brand-s"><span class="logo">FC</span> FrotaCheck</div>
  <div class="dwho">${avatar(u)}<span>${esc(u.nome.split(' ')[0])}</span><button class="btn ghost sm" onclick="changeOwnPw()" aria-label="Alterar senha">🔑</button><button class="btn ghost sm" onclick="logout()">Sair</button></div></header>
  <main id="dpage" class="dpage"></main></div>`;
}
function renderDriver() {
  const p = document.getElementById('dpage');
  const views = { home: dHome, wizard: dWizard, manut: dManut, abastecer: dFuel, historico: dHistory, ok: dSuccess, servico: dServico, vistoria: vsView };
  p.innerHTML = (views[state.view] || dHome)();
  if (state.view === 'wizard' && W && STEPS[W.step].k === 'assinatura') initSig();
  if (state.view === 'vistoria') setTimeout(vsInitPads);
  if (state.view === 'servico' && curSv() && curSv().status === 'em_execucao') initSig(curSv().retorno);
}
function dRender() { const y = window.scrollY; renderDriver(); hydrate(); window.scrollTo(0, y); }

/* ---------------- início ---------------- */
function dHome() {
  const u = state.user;
  const mine = db.vehicles.filter(v => v.status === 'em_uso' && v.motoristaAtual === u.id);
  const tasks = db.tasks.filter(t => t.userId === u.id && t.status === 'pendente').sort((a, b) => a.data.localeCompare(b.data));
  const draft = getDraft();
  return `
  <h1 class="hello">Olá, ${esc(u.nome.split(' ')[0])} 👋</h1>
  <p class="sub">O que você vai fazer agora?</p>
  ${draft ? `<div class="dcard warnc"><b>📝 Você tem um checklist pela metade</b><p>${draft.tipo === 'retorno' ? 'Retorno' : draft.tipo === 'extra' ? 'Inspeção extra' : 'Saída'}${draft.vehicleId ? ' — ' + veh(draft.vehicleId).placa : ''}</p>
    <div class="row"><button class="btn pri" onclick="resumeDraft()">▶ Continuar</button><button class="btn ghost" onclick="if(confirm('Apagar o checklist pela metade?')){clearDraft();render()}">Apagar</button></div></div>` : ''}
  ${mine.map(v => `<div class="dcard infoc"><div class="dveh">${vehIcon(v)}<div><small>Você está com o veículo</small><b class="placa">${v.placa}</b><span>${esc(v.marca + ' ' + v.modelo)}</span></div></div></div>`).join('')}
  ${tasks.length ? `<h2 class="dsec">📌 O gestor pediu para você</h2>` + tasks.map(t => `<button class="dtask" onclick="doTask('${t.id}')"><span class="ti">${TASK_TIPOS[t.tipo].i}</span><span class="tt"><b>${TASK_TIPOS[t.tipo].t}</b><small>${veh(t.vehicleId).placa} • ${t.data === TODAY ? 'Hoje' : fdate(t.data)}${t.obs ? ' • ' + esc(t.obs) : ''}</small></span><span class="go">➜</span></button>`).join('') : ''}
  ${dSvHome()}
  <div class="bigbtns">
    <button class="bigbtn green" onclick="startChecklist('saida')"><span class="e">🟢</span><b>SAÍDA</b><small>Vou sair com o veículo</small></button>
    <button class="bigbtn blue" ${mine.length ? '' : 'disabled'} onclick="startChecklist('retorno')"><span class="e">🏁</span><b>RETORNO</b><small>${mine.length ? 'Cheguei, vou devolver' : 'Nenhum veículo com você'}</small></button>
    <button class="bigbtn orange" onclick="MR=null;go('manut')"><span class="e">🔧</span><b>MANUTENÇÃO</b><small>O veículo tem problema</small></button>
    <button class="bigbtn gray" onclick="FU=null;go('abastecer')"><span class="e">⛽</span><b>ABASTECI</b><small>Registrar abastecimento</small></button>
  </div>
  <button class="bigbtn wide navy" onclick="VS=null;go('vistoria')"><span class="e">🚜</span><div><b>VISTORIA DE MÁQUINA</b><small>Entrega ou devolução para o cliente</small></div></button>
  <button class="btn ghost block" onclick="go('historico')">📜 Meus checklists e pedidos</button>`;
}
function doTask(id) {
  const t = byId('tasks', id);
  if (t.tipo === 'inspecao_saida') return startChecklist('saida', t.vehicleId, t.id);
  if (t.tipo === 'inspecao_extra') return startChecklist('extra', t.vehicleId, t.id);
  modal(`<h2>${TASK_TIPOS[t.tipo].i} ${TASK_TIPOS[t.tipo].t}</h2><p class="big">${veh(t.vehicleId).placa} — ${esc(veh(t.vehicleId).modelo)}</p><p>${esc(t.obs || '')}</p>
  <button class="btn huge pri" onclick="finishTask('${t.id}')">✅ Já fiz</button>`);
}
function finishTask(id) { const t = byId('tasks', id); t.status = 'feita'; t.feitaEm = nowISO(); save(); closeModal(); toast('Tarefa concluída 👍', 'ok'); render(); }

/* ---------------- checklist (assistente passo a passo) ---------------- */
const STEPS = [
  { k: 'veiculo', t: 'Escolha o veículo', i: '🚚', say: 'Toque no veículo que você vai inspecionar.' },
  { k: 'km', t: 'KM e combustível', i: '⛽', say: 'Digite os quilômetros que aparecem no painel. Depois toque no nível do combustível.' },
  { k: 'itens', t: 'Inspeção', i: '🔍', say: 'Para cada item, toque no polegar verde se estiver tudo bem. Toque no vermelho se tiver problema, e tire uma foto do problema.' },
  { k: 'pneus', t: 'Pneus e calibragem', i: '🛞', say: 'Olhe cada pneu. Meça a calibragem e ajuste o número com os botões mais e menos.' },
  { k: 'fotos', t: 'Fotos do veículo', i: '📸', say: 'Tire uma foto de cada lado do veículo. As fotos marcadas como obrigatórias precisam ser tiradas.' },
  { k: 'video', t: 'Vídeo (se quiser)', i: '🎥', say: 'Se quiser, grave um vídeo dando uma volta no veículo. Se não quiser, toque em próximo.' },
  { k: 'selfie', t: 'Sua selfie', i: '🤳', say: 'Tire uma foto do seu rosto, com a câmera da frente.' },
  { k: 'assinatura', t: 'Assinatura', i: '✍️', say: 'Assine com o dedo dentro do quadro branco.' },
  { k: 'resumo', t: 'Conferir e enviar', i: '✅', say: 'Confira as informações e toque em enviar.' },
];
const TIPO_CK = { saida: 'Checklist de SAÍDA', retorno: 'Checklist de RETORNO', extra: 'Inspeção extra' };

function startChecklist(tipo, vehicleId = null, taskId = null) {
  const d = getDraft();
  if (d && !confirm('Você tem um checklist pela metade. Começar um novo vai apagar ele. Continuar?')) return;
  W = { tipo, step: 0, vehicleId, taskId, km: '', combustivel: null, itens: {}, pneus: {}, fotos: {}, videos: [], selfie: null, assinatura: null, obs: '', inicio: nowISO() };
  if (!W.vehicleId && tipo === 'retorno') { const m = wzVehicles(); if (m.length === 1) W.vehicleId = m[0].id; }
  if (!W.vehicleId && tipo === 'saida') { const m = wzVehicles(); const pad_ = m.find(v => v.motoristaPadrao === state.user.id); if (pad_) W.vehicleId = pad_.id; }
  if (W.vehicleId && (tipo === 'retorno' || taskId)) W.step = 1;
  saveDraft(); go('wizard');
}
function wzVehicles() {
  if (W.tipo === 'retorno') return db.vehicles.filter(v => v.status === 'em_uso' && v.motoristaAtual === state.user.id);
  if (W.tipo === 'extra') return db.vehicles;
  return db.vehicles.filter(v => v.status === 'disponivel' || v.id === W.vehicleId);
}
function dWizard() {
  if (!W) return dHome();
  const s = STEPS[W.step], total = STEPS.length;
  return `<div class="wz">
  <div class="wz-top"><button class="btn ghost sm" onclick="wzBack()">⬅ Voltar</button><span class="wz-tipo ${W.tipo}">${TIPO_CK[W.tipo]}</span>${W.vehicleId ? `<span class="placa sm">${veh(W.vehicleId).placa}</span>` : ''}</div>
  <div class="prog"><div style="width:${(W.step + 1) / total * 100}%"></div></div>
  <div class="wz-head"><span class="wz-ico">${s.i}</span><div><small>Passo ${W.step + 1} de ${total}</small><h2>${s.t}</h2></div></div>
  <p class="wz-say">${s.say}</p>
  <div class="wz-body">${STEP_RENDER[s.k]()}</div>
  <div class="wz-foot"><button class="btn huge ${s.k === 'resumo' ? 'okb' : 'pri'}" onclick="wzNext()">${s.k === 'resumo' ? '✅ ENVIAR CHECKLIST' : 'PRÓXIMO ➜'}</button></div></div>`;
}
function wzBack() {
  if (W.step === 0) { go('home'); toast('Checklist guardado. Você pode continuar depois.'); return; }
  W.step--; saveDraft(); renderDriver(); hydrate(); window.scrollTo(0, 0);
}
function wzNext() {
  const err = validateStep();
  if (err) { toast(err, 'bad'); return; }
  if (STEPS[W.step].k === 'resumo') return submitChecklist();
  W.step++; saveDraft(); renderDriver(); hydrate(); window.scrollTo(0, 0);
}
function wzNC() {
  const nc = [];
  CK_ITEMS.forEach(i => { const s = W.itens[i.k]; if (s && s.ok === false) nc.push({ k: i.k, t: i.t, obs: s.obs || '', media: s.media || [] }); });
  Object.entries(W.pneus).forEach(([k, s]) => { if (s.ok === false) nc.push({ k: 'pneus', t: 'Pneu ' + TIRE_NAMES[k].toLowerCase(), obs: s.obs || '', media: s.media || [] }); });
  return nc;
}
function validateStep() {
  const k = STEPS[W.step].k, v = veh(W.vehicleId);
  if (k === 'veiculo' && !W.vehicleId) return 'Escolha o veículo';
  if (k === 'km') {
    if (!W.km) return 'Digite o KM do painel';
    if (+W.km < v.kmAtual) return `O KM não pode ser menor que ${num(v.kmAtual)}`;
    const ref = W.tipo === 'retorno' ? (openTrip(v.id) || {}).km || v.kmAtual : v.kmAtual;
    if (+W.km - ref > 2500 && !confirm(`Você digitou ${num(+W.km - ref)} km a mais que o último registro. Está certo?`)) return 'Confira o KM';
    if (W.combustivel == null) return 'Toque no nível do combustível';
  }
  if (k === 'itens') {
    const miss = CK_ITEMS.filter(i => !W.itens[i.k] || W.itens[i.k].ok == null);
    if (miss.length) { const el = document.getElementById('ck_' + miss[0].k); el && el.scrollIntoView({ behavior: 'smooth', block: 'center' }); return `Falta responder ${miss.length} ${miss.length > 1 ? 'itens' : 'item'}`; }
    const nf = CK_ITEMS.find(i => W.itens[i.k].ok === false && !(W.itens[i.k].media || []).length);
    if (nf) { const el = document.getElementById('ck_' + nf.k); el && el.scrollIntoView({ behavior: 'smooth', block: 'center' }); return 'Tire uma foto do problema: ' + nf.t; }
  }
  if (k === 'pneus') {
    const pos = tirePositions(v);
    const miss = pos.filter(p => !W.pneus[p.k] || W.pneus[p.k].ok == null);
    if (miss.length) return `Falta responder ${miss.length} pneu${miss.length > 1 ? 's' : ''}`;
    const nf = pos.find(p => W.pneus[p.k].ok === false && !(W.pneus[p.k].media || []).length);
    if (nf) return 'Tire uma foto do pneu: ' + nf.t;
  }
  if (k === 'fotos') { const m = ANGLES.filter(a => a.req && !W.fotos[a.k]); if (m.length) return 'Falta foto: ' + m.map(a => a.t).join(', '); }
  if (k === 'selfie' && !W.selfie) return 'Tire a selfie';
  if (k === 'assinatura' && !W.assinatura) return 'Assine dentro do quadro';
  return null;
}

const STEP_RENDER = {
  veiculo() {
    const list = wzVehicles();
    if (!list.length) return `<div class="empty">😕 Nenhum veículo disponível agora.<br>Fale com o gestor da frota.</div>`;
    return `<div class="vpick">${list.map(v => `<button class="vcard ${W.vehicleId === v.id ? 'sel' : ''}" onclick="W.vehicleId='${v.id}';W.pneus={};saveDraft();dRender()">${vehIcon(v)}<b class="placa">${v.placa}</b><span>${esc(v.marca + ' ' + v.modelo)}</span><small>${num(v.kmAtual)} km</small>${W.vehicleId === v.id ? '<i class="chk">✔</i>' : ''}</button>`).join('')}</div>`;
  },
  km() {
    const v = veh(W.vehicleId); const s = W.tipo === 'retorno' ? openTrip(v.id) : null;
    const rod = s && W.km ? +W.km - s.km : null;
    return `<div class="field-big"><label>🔢 KM do painel</label>
      <input class="inp-huge" ${kmAttrs("W.km=kmInput(this);saveDraft();kmLive(this," + v.kmAtual + ")")} value="${fmtThousands(W.km)}" placeholder="${fmtThousands(v.kmAtual)}" onchange="dRender()">
      <div class="kmlive" id="kmlive">${kmLiveHtml(W.km, v.kmAtual)}</div>
      <small>Último KM registrado: <b>${num(v.kmAtual)}</b>${s ? ` • Na saída: <b>${num(s.km)}</b>` : ''}${rod != null && rod >= 0 ? ` • Rodou: <b>${num(rod)} km</b>` : ''}</small></div>
    <label class="lbl-big">⛽ Combustível agora</label>
    <div class="fuel">${FUEL_LEVELS.map(f => `<button class="fuel-b ${W.combustivel === f.v ? 'sel' : ''}" onclick="W.combustivel=${f.v};saveDraft();dRender()"><span class="gauge"><i style="height:${Math.max(f.v, 4)}%"></i></span><b>${f.t}</b></button>`).join('')}</div>`;
  },
  itens() {
    return CK_GROUPS.map(g => `<div class="ck-group"><h3>${g.icon} ${g.g} <small>${g.itens.filter(i => W.itens[i.k] && W.itens[i.k].ok != null).length}/${g.itens.length}</small></h3>${g.itens.map(ckItem).join('')}</div>`).join('');
  },
  pneus() {
    const v = veh(W.vehicleId), pos = tirePositions(v);
    pos.forEach(p => { if (!W.pneus[p.k]) W.pneus[p.k] = { ok: null, psi: v.psi || 100, obs: '', media: [] }; });
    return `<div class="tire-wrap">${tireDiagram(v, W.pneus)}<div class="tire-info"><p>Calibragem recomendada</p><b class="psi-ref">${v.psi} PSI</b><small>Estepe também!</small></div></div>
    ${pos.map(p => {
      const t = W.pneus[p.k]; const dev = v.psi && Math.abs(t.psi - v.psi) / v.psi > .1;
      return `<div class="ck-item tire ${t.ok === true ? 'ok' : ''} ${t.ok === false ? 'nok' : ''}" id="tr_${p.k}">
        <div class="ck-main"><span class="ck-ico">🛞</span><div class="ck-txt"><b>${p.t}</b><small>Careca, corte, bolha ou murcho = Problema</small></div>
        <div class="ck-btns"><button class="yes ${t.ok === true ? 'on' : ''}" onclick="setTire('${p.k}',true)">👍<span>Bom</span></button><button class="no ${t.ok === false ? 'on' : ''}" onclick="setTire('${p.k}',false)">👎<span>Problema</span></button></div></div>
        <div class="psi ${dev ? 'dev' : ''}"><span>Calibragem</span><button onclick="psiAdj('${p.k}',-5)">−</button><input type="number" inputmode="numeric" value="${t.psi}" onchange="W.pneus['${p.k}'].psi=+this.value;saveDraft();dRender()"><button onclick="psiAdj('${p.k}',5)">+</button><span>PSI</span>${dev ? '<em>⚠️ Fora do recomendado — calibre antes de sair</em>' : ''}</div>
        ${t.ok === false ? `<div class="ck-nok"><textarea rows="2" placeholder="O que tem no pneu? (opcional)" oninput="W.pneus['${p.k}'].obs=this.value;saveDraft()">${esc(t.obs || '')}</textarea>${micBtn('pneu:' + p.k)}${mediaPicker('pneu:' + p.k, t.media)}</div>` : ''}
      </div>`;
    }).join('')}`;
  },
  fotos() {
    const done = ANGLES.filter(a => W.fotos[a.k]).length;
    return `<p class="hint">📷 ${done} de ${ANGLES.length} fotos. Toque no quadro para abrir a câmera.</p><div class="angles">${ANGLES.map(a => {
      const m = W.fotos[a.k];
      return `<label class="angle ${m ? 'done' : ''} ${a.req ? 'req' : ''}">${m ? `<img data-media="${m.id}" alt="">` : `<span class="ai">${angleSvg(a.k)}</span>`}
        <b>${a.t}</b><small>${m ? '✔ Pronto — toque para refazer' : a.req ? '★ Obrigatória' : 'Opcional'}</small>
        <input type="file" accept="image/*" capture="environment" hidden onchange="onPick(this,'foto:${a.k}')"></label>`;
    }).join('')}</div>`;
  },
  video() {
    return `<label class="bigpick"><span>🎥</span><b>Gravar vídeo</b><small>Dê uma volta no veículo filmando devagar (até 60 segundos)</small><input type="file" accept="video/*" capture="environment" hidden onchange="onPick(this,'videos')"></label>
    ${W.videos.length ? mediaThumbs(W.videos, 'videos') : '<p class="hint center">Nenhum vídeo. Se não quiser gravar, toque em PRÓXIMO.</p>'}`;
  },
  selfie() {
    return `<label class="selfie ${W.selfie ? 'done' : ''}">${W.selfie ? `<img data-media="${W.selfie.id}" alt="">` : '<span>🤳</span>'}<b>${W.selfie ? 'Tirar de novo' : 'Tirar selfie'}</b><input type="file" accept="image/*" capture="user" hidden onchange="onPick(this,'selfie')"></label>
    <p class="hint center">A selfie confirma quem fez o checklist.</p>`;
  },
  assinatura() {
    return `<div class="sig-wrap"><canvas id="sig"></canvas><div class="sig-line">✍️ Assine aqui com o dedo</div></div>
    <div class="row center"><button class="btn ghost" onclick="sigClear()">🧽 Apagar e assinar de novo</button></div>
    <p class="decl">Ao assinar, declaro que fiz a inspeção e que as informações são verdadeiras.</p>`;
  },
  resumo() {
    const v = veh(W.vehicleId), nc = wzNC(), nf = Object.keys(W.fotos).length + nc.reduce((s, n) => s + n.media.length, 0);
    const s = W.tipo === 'retorno' ? openTrip(v.id) : null;
    const psiDev = Object.entries(W.pneus).filter(([, t]) => v.psi && Math.abs(t.psi - v.psi) / v.psi > .1).length;
    return `<div class="sum">
      <div class="sum-row"><span>${vehIcon(v)} Veículo</span><b>${v.placa} — ${esc(v.modelo)}</b></div>
      <div class="sum-row"><span>🔢 KM</span><b>${num(W.km)}${s ? ` (rodou ${num(+W.km - s.km)} km)` : ''}</b></div>
      <div class="sum-row"><span>⛽ Combustível</span><b>${fuelTxt(W.combustivel)}</b></div>
      <div class="sum-row"><span>📸 Fotos / 🎥 Vídeos</span><b>${nf} / ${W.videos.length + nc.reduce((s, n) => s + n.media.filter(m => m.type === 'video').length, 0)}</b></div>
      ${psiDev ? `<div class="sum-row warn"><span>🛞 Pneus fora da calibragem</span><b>${psiDev}</b></div>` : ''}
      <div class="sum-row ${nc.length ? 'bad' : 'ok'}"><span>${nc.length ? '⚠️' : '✅'} Problemas encontrados</span><b>${nc.length}</b></div>
      ${nc.length ? `<ul class="nclist">${nc.map(n => `<li>👎 ${esc(n.t)}${n.obs ? ' — ' + esc(n.obs) : ''}</li>`).join('')}</ul><p class="hint warn">🔧 Um pedido de manutenção vai ser aberto automático para o gestor.</p>` : ''}
      <div class="sum-sig">${W.selfie ? `<img class="selfie-sm" data-media="${W.selfie.id}" alt="selfie">` : ''}<img class="sig-sm" src="${W.assinatura}" alt="assinatura"></div>
      <label class="lbl">Observação (se quiser)</label><textarea rows="2" oninput="W.obs=this.value;saveDraft()">${esc(W.obs)}</textarea>${micBtn('obs')}
    </div>`;
  },
};
/* mostra o KM por extenso e avisa na hora se parece errado (casa a mais / a menos) */
function kmLiveHtml(val, ultimo) {
  const n = +onlyDigits(val); if (!n) return '';
  let warn = '';
  if (ultimo && n < ultimo) warn = `<em class="bad">⚠️ Menor que o último (${num(ultimo)}). Confira os números.</em>`;
  else if (ultimo && n - ultimo > 5000) warn = `<em class="bad">⚠️ ${num(n - ultimo)} km a mais que o último. Tem número sobrando?</em>`;
  return `<b>${kmWords(n)}</b>${warn}`;
}
function kmLive(el, ultimo) { const b = el.parentNode.querySelector('.kmlive'); if (b) b.innerHTML = kmLiveHtml(el.value, ultimo); }

function ckItem(i) {
  const st = W.itens[i.k], ok = st && st.ok === true, nok = st && st.ok === false;
  return `<div class="ck-item ${ok ? 'ok' : ''} ${nok ? 'nok' : ''}" id="ck_${i.k}">
  <div class="ck-main"><span class="ck-ico">${i.icon}</span><div class="ck-txt"><b>${i.t}</b><small>${i.h || ''}</small></div>
  <div class="ck-btns"><button class="yes ${ok ? 'on' : ''}" onclick="setItem('${i.k}',true)">👍<span>Tudo bem</span></button><button class="no ${nok ? 'on' : ''}" onclick="setItem('${i.k}',false)">👎<span>Problema</span></button></div></div>
  ${nok ? `<div class="ck-nok"><textarea rows="2" placeholder="Conte o problema (opcional)" oninput="W.itens['${i.k}'].obs=this.value;saveDraft()">${esc(st.obs || '')}</textarea>${micBtn('item:' + i.k)}${mediaPicker('item:' + i.k, st.media || [])}</div>` : ''}</div>`;
}
function setItem(k, ok) { const s = W.itens[k] || (W.itens[k] = { ok: null, obs: '', media: [] }); s.ok = ok; saveDraft(); dRender(); }
function setTire(k, ok) { W.pneus[k].ok = ok; saveDraft(); dRender(); }
function psiAdj(k, d) { W.pneus[k].psi = Math.max(0, (+W.pneus[k].psi || 0) + d); saveDraft(); dRender(); }

function tireDiagram(v, st) {
  const L = TIRE_LAYOUT[v.tipo] || TIRE_LAYOUT.pesado, H = L[L.length - 1].y + 70;
  const col = k => { const s = st[k]; return !s || s.ok == null ? '#b8c2cc' : s.ok ? '#1f9d55' : '#d1372b'; };
  let t = '';
  L.forEach(a => {
    const xs = a.dual ? [6, 30, 136, 160] : [16, 150];
    a.k.forEach((k, i) => t += `<rect x="${xs[i]}" y="${a.y}" width="22" height="44" rx="5" fill="${col(k)}"/><text x="${xs[i] + 11}" y="${a.y + 26}" font-size="8" fill="#fff" text-anchor="middle" font-weight="700">${k.replace('T2', '2')}</text>`);
    t += `<rect x="${a.dual ? 52 : 38}" y="${a.y + 19}" width="${a.dual ? 84 : 112}" height="6" fill="#6b7785"/>`;
  });
  return `<svg class="tire-svg" viewBox="0 0 188 ${H + 40}" role="img" aria-label="Posição dos pneus">
    <rect x="44" y="4" width="100" height="62" rx="12" fill="#e7ecf1" stroke="#9aa6b2"/><text x="94" y="40" font-size="10" text-anchor="middle" fill="#5f6d7d">CABINE</text>
    <rect x="50" y="70" width="88" height="${H - 76}" rx="6" fill="#f4f6f9" stroke="#c3ccd6"/>${t}
    <circle cx="94" cy="${H + 18}" r="16" fill="${col('EST')}"/><text x="94" y="${H + 21}" font-size="8" fill="#fff" text-anchor="middle" font-weight="700">EST</text></svg>`;
}
function angleSvg(k) {
  const truck = '<rect x="8" y="14" width="34" height="20" rx="3" fill="#cfd8e2"/><rect x="42" y="18" width="14" height="16" rx="3" fill="#9fb0c2"/><circle cx="18" cy="36" r="5" fill="#556"/><circle cx="48" cy="36" r="5" fill="#556"/>';
  const cam = { frente: [60, 26, '⬅'], traseira: [2, 26, '➡'], lat_esq: [32, 4, '⬇'], lat_dir: [32, 46, '⬆'] }[k];
  if (!cam) return { painel: '🎛️', motor: '⚙️', cabine: '💺', carga: '📦' }[k] || '📷';
  return `<svg viewBox="0 0 66 50" width="66" height="50">${truck}<text x="${cam[0]}" y="${cam[1] + 4}" font-size="12" text-anchor="middle">📷</text></svg>`;
}

/* -------- mídia do motorista -------- */
function mediaPicker(key, arr = [], allowVideo = true) {
  return `<div class="mpick"><label class="btn cam">📷 Foto<input type="file" accept="image/*" capture="environment" hidden onchange="onPick(this,'${key}')"></label>
  ${allowVideo ? `<label class="btn cam">🎥 Vídeo<input type="file" accept="video/*" capture="environment" hidden onchange="onPick(this,'${key}')"></label>` : ''}
  <label class="btn ghost sm">🖼️ Galeria<input type="file" accept="image/*${allowVideo ? ',video/*' : ''}" multiple hidden onchange="onPick(this,'${key}')"></label></div>${mediaThumbs(arr, key)}`;
}
function mediaThumbs(arr, key) {
  if (!arr || !arr.length) return '';
  return `<div class="thumbs">${arr.map((m, i) => `<div class="th">${m.type === 'video' ? `<video data-media="${m.id}" muted playsinline preload="metadata"></video><span class="vt">▶</span>` : `<img data-media="${m.id}" alt="" onclick="viewImg(this)">`}${key ? `<button class="rm" onclick="rmMedia('${key}',${i})" aria-label="Remover">✕</button>` : ''}</div>`).join('')}</div>`;
}
function mediaArr(key) {
  const [t, k] = key.split(':');
  if (t === 'item') return W.itens[k].media || (W.itens[k].media = []);
  if (t === 'pneu') return W.pneus[k].media || (W.pneus[k].media = []);
  if (t === 'videos') return W.videos;
  if (t === 'mreq') return MR.media;
  if (t === 'fuel') return FU.media;
  if (t === 'svs') return curSv().saida.itens[k].media;
  if (t === 'svr') return curSv().retorno.itens[k].media;
  if (t === 'svx') return curSv().fotosExtras || (curSv().fotosExtras = []);
  return [];
}
function stampText() {
  const vid = (state.view === 'servico' && curSv() && curSv().vehicleId) || (W && W.vehicleId) || (MR && MR.vehicleId) || (FU && FU.vehicleId);
  return `${fdt(nowISO())} • ${vid ? veh(vid).placa : ''} • ${state.user.nome}`;
}
async function onPick(input, key) {
  const files = [...input.files]; input.value = ''; if (!files.length) return;
  busy(true, files.some(f => f.type.startsWith('video')) ? 'Salvando vídeo…' : 'Otimizando foto…');
  try {
    for (const f of files) {
      const m = await storeFile(f, stampText()); if (!m) continue;
      const [t, k] = key.split(':');
      if (t === 'foto') W.fotos[k] = m; else if (t === 'selfie') W.selfie = m; else mediaArr(key).push(m);
    }
  } catch (e) { toast('Erro ao salvar o arquivo', 'bad'); }
  busy(false); if (key.startsWith('sv')) save(); else saveDraft(); dRender();
}
function rmMedia(key, i) { mediaArr(key).splice(i, 1); if (key.startsWith('sv')) save(); else saveDraft(); dRender(); }

/* -------- assinatura -------- */
let SIG = null;
function initSig(o = W) {
  const c = document.getElementById('sig'); if (!c) return;
  const r = c.getBoundingClientRect(), dpr = window.devicePixelRatio || 1;
  c.width = r.width * dpr; c.height = r.height * dpr;
  const x = c.getContext('2d'); x.scale(dpr, dpr); x.lineWidth = 2.6; x.lineCap = 'round'; x.lineJoin = 'round'; x.strokeStyle = x.fillStyle = '#0b1b3a';
  SIG = { c, x, o };
  if (o.assinatura) { const img = new Image(); img.onload = () => x.drawImage(img, 0, 0, r.width, r.height); img.src = o.assinatura; }
  let down = false, last = null;
  const pt = e => { const b = c.getBoundingClientRect(); return { x: e.clientX - b.left, y: e.clientY - b.top }; };
  c.onpointerdown = e => { down = true; last = pt(e); c.setPointerCapture(e.pointerId); x.beginPath(); x.arc(last.x, last.y, 1.2, 0, 7); x.fill(); };
  c.onpointermove = e => { if (!down) return; const p = pt(e); x.beginPath(); x.moveTo(last.x, last.y); x.lineTo(p.x, p.y); x.stroke(); last = p; };
  c.onpointerup = c.onpointercancel = () => {
    if (!down) return; down = false;
    const o = document.createElement('canvas'); o.width = r.width; o.height = r.height; o.getContext('2d').drawImage(c, 0, 0, r.width, r.height);
    SIG.o.assinatura = o.toDataURL('image/png'); if (SIG.o === W) saveDraft(); else save();
  };
}
function sigClear() { if (!SIG) return; SIG.x.clearRect(0, 0, SIG.c.width, SIG.c.height); SIG.o.assinatura = null; if (SIG.o === W) saveDraft(); else save(); }

/* -------- envio do checklist -------- */
function submitChecklist() {
  const v = veh(W.vehicleId), nc = wzNC(), u = state.user;
  const c = {
    id: uid(), tripId: null, tipo: W.tipo, vehicleId: v.id, userId: u.id, data: nowISO(), inicio: W.inicio, km: +W.km, combustivel: W.combustivel,
    itens: W.itens, pneus: W.pneus, fotos: W.fotos, videos: W.videos, selfie: W.selfie, assinatura: W.assinatura, obs: W.obs, nc, osId: null,
  };
  if (W.tipo === 'saida') { c.tripId = uid(); v.status = 'em_uso'; v.motoristaAtual = u.id; }
  else if (W.tipo === 'retorno') { const s = openTrip(v.id); c.tripId = s ? s.tripId : uid(); v.status = 'disponivel'; v.motoristaAtual = null; }
  v.kmAtual = Math.max(v.kmAtual, c.km);
  if (nc.length) {
    const grave = nc.some(n => GRAVE.includes(n.k));
    const os = createOS({ vehicleId: v.id, tipo: 'corretiva', origem: 'checklist', solicitanteId: u.id, categoria: 'Inspeção', descricao: `Problemas no checklist de ${W.tipo}: ` + nc.map(n => n.t + (n.obs ? ` (${n.obs})` : '')).join('; '), prioridade: grave ? 'alta' : 'media', km: c.km, media: nc.flatMap(n => n.media || []), checklistId: c.id });
    c.osId = os.id;
  }
  db.checklists.push(c);
  if (W.taskId) { const t = byId('tasks', W.taskId); if (t) { t.status = 'feita'; t.feitaEm = c.data; } }
  save(); clearDraft();
  const tipo = W.tipo; W = null;
  go('ok', { t: tipo === 'saida' ? 'Boa viagem! 🚚' : tipo === 'retorno' ? 'Veículo devolvido!' : 'Inspeção registrada!', s: nc.length ? `Você informou ${nc.length} problema${nc.length > 1 ? 's' : ''}. O gestor já foi avisado.` : 'Checklist enviado com sucesso.' });
}
function dSuccess() {
  const p = state.params || {};
  return `<div class="success"><div class="ok-ico">✅</div><h1>${esc(p.t || 'Enviado!')}</h1><p>${esc(p.s || '')}</p><button class="btn huge pri" onclick="go('home')">🏠 Voltar ao início</button></div>`;
}

/* ---------------- pedido de manutenção ---------------- */
function dManut() {
  const u = state.user;
  if (!MR) { const mine = db.vehicles.find(v => v.motoristaAtual === u.id) || db.vehicles.find(v => v.motoristaPadrao === u.id); MR = { vehicleId: mine ? mine.id : null, cat: null, urg: null, media: [], desc: '', km: '' }; }
  return `<div class="wz">
  <div class="wz-top"><button class="btn ghost sm" onclick="go('home')">⬅ Voltar</button><span class="wz-tipo manut">Pedido de manutenção</span></div>
  <div class="wz-head"><span class="wz-ico">🔧</span><div><h2>Qual é o problema?</h2></div></div>
  <div class="dstep"><span class="n">1</span>Qual veículo?</div>
  <div class="vpick sm">${db.vehicles.map(v => `<button class="vcard ${MR.vehicleId === v.id ? 'sel' : ''}" onclick="MR.vehicleId='${v.id}';dRender()">${vehIcon(v)}<b class="placa">${v.placa}</b><span>${esc(v.modelo)}</span>${MR.vehicleId === v.id ? '<i class="chk">✔</i>' : ''}</button>`).join('')}</div>
  <div class="dstep"><span class="n">2</span>Onde está o problema?</div>
  <div class="cats">${MCATS.map(c => `<button class="cat ${MR.cat === c.k ? 'sel' : ''}" onclick="MR.cat='${c.k}';dRender()"><span>${c.i}</span><b>${c.t}</b></button>`).join('')}</div>
  <div class="dstep"><span class="n">3</span>Dá para rodar?</div>
  <div class="urg">${URG.map(x => `<button class="urg-b ${x.k} ${MR.urg === x.k ? 'sel' : ''}" onclick="MR.urg='${x.k}';dRender()"><span>${x.i}</span><b>${x.t}</b></button>`).join('')}</div>
  <div class="dstep"><span class="n">4</span>Fotos e vídeos do problema</div>
  ${mediaPicker('mreq', MR.media)}
  <div class="dstep"><span class="n">5</span>Explique (se quiser)</div>
  <textarea rows="3" placeholder="Ex.: barulho na roda da frente quando freia" oninput="MR.desc=this.value">${esc(MR.desc)}</textarea>${micBtn('mr')}
  <div class="field-big sm"><label>🔢 KM agora (se souber)</label><input class="inp-huge" ${kmAttrs("MR.km=kmInput(this);kmLive(this," + (MR.vehicleId ? veh(MR.vehicleId).kmAtual : 0) + ")")} value="${fmtThousands(MR.km)}" placeholder="${MR.vehicleId ? fmtThousands(veh(MR.vehicleId).kmAtual) : ''}"><div class="kmlive">${kmLiveHtml(MR.km, MR.vehicleId ? veh(MR.vehicleId).kmAtual : 0)}</div></div>
  <div class="wz-foot"><button class="btn huge orange" onclick="submitManut()">📤 ENVIAR PEDIDO</button></div></div>`;
}
function submitManut() {
  const err = !MR.vehicleId ? 'Escolha o veículo' : !MR.cat ? 'Toque onde está o problema' : !MR.urg ? 'Diga se dá para rodar' : !MR.media.length ? 'Tire pelo menos uma foto ou vídeo do problema' : null;
  if (err) { toast(err, 'bad'); return; }
  const v = veh(MR.vehicleId), cat = MCATS.find(c => c.k === MR.cat);
  if (MR.km && +MR.km > v.kmAtual) v.kmAtual = +MR.km;
  const os = createOS({ vehicleId: v.id, tipo: 'corretiva', origem: 'motorista', solicitanteId: state.user.id, categoria: cat.t, descricao: MR.desc || `Problema em: ${cat.t}`, prioridade: MR.urg, km: MR.km ? +MR.km : v.kmAtual, media: MR.media });
  if (MR.urg === 'parado' && v.status !== 'em_uso') v.status = 'parado';
  save(); MR = null;
  go('ok', { t: 'Pedido enviado! 🔧', s: `Pedido nº ${os.num}. O gestor da frota vai analisar.` });
}

/* ---------------- abastecimento ---------------- */
function dFuel() {
  const u = state.user;
  if (!FU) { const mine = db.vehicles.find(v => v.motoristaAtual === u.id) || db.vehicles.find(v => v.motoristaPadrao === u.id); FU = { vehicleId: mine ? mine.id : null, km: '', litros: '', valor: '', posto: '', media: [] }; }
  const pl = FU.litros && FU.valor ? FU.valor / FU.litros : 0;
  return `<div class="wz">
  <div class="wz-top"><button class="btn ghost sm" onclick="go('home')">⬅ Voltar</button><span class="wz-tipo fuel">Abastecimento</span></div>
  <div class="wz-head"><span class="wz-ico">⛽</span><div><h2>Registrar abastecimento</h2></div></div>
  <div class="vpick sm">${db.vehicles.map(v => `<button class="vcard ${FU.vehicleId === v.id ? 'sel' : ''}" onclick="FU.vehicleId='${v.id}';dRender()">${vehIcon(v)}<b class="placa">${v.placa}</b>${FU.vehicleId === v.id ? '<i class="chk">✔</i>' : ''}</button>`).join('')}</div>
  <div class="grid2">
    <div class="field-big sm"><label>🔢 KM do painel</label><input class="inp-huge" ${kmAttrs("FU.km=kmInput(this);kmLive(this," + (FU.vehicleId ? veh(FU.vehicleId).kmAtual : 0) + ")")} value="${fmtThousands(FU.km)}" placeholder="${FU.vehicleId ? fmtThousands(veh(FU.vehicleId).kmAtual) : ''}"><div class="kmlive">${kmLiveHtml(FU.km, FU.vehicleId ? veh(FU.vehicleId).kmAtual : 0)}</div></div>
    <div class="field-big sm"><label>🛢️ Litros</label><input type="number" inputmode="decimal" step="0.1" class="inp-huge" value="${esc(FU.litros)}" oninput="FU.litros=this.value" onchange="dRender()"></div>
    <div class="field-big sm"><label>💵 Valor total (R$)</label><input type="number" inputmode="decimal" step="0.01" class="inp-huge" value="${esc(FU.valor)}" oninput="FU.valor=this.value" onchange="dRender()"></div>
    <div class="field-big sm"><label>📍 Posto</label><input class="inp-huge" value="${esc(FU.posto)}" oninput="FU.posto=this.value" placeholder="Nome do posto"></div>
  </div>
  ${pl ? `<p class="hint">Preço por litro: <b>${money(pl)}</b></p>` : ''}
  <div class="dstep"><span class="n">📄</span>Foto do cupom / nota</div>
  ${mediaPicker('fuel', FU.media, false)}
  <div class="wz-foot"><button class="btn huge pri" onclick="submitFuel()">✅ SALVAR</button></div></div>`;
}
function submitFuel() {
  const v = veh(FU.vehicleId);
  const err = !FU.vehicleId ? 'Escolha o veículo' : !FU.km ? 'Digite o KM' : +FU.km < v.kmAtual ? `KM menor que o último (${num(v.kmAtual)})` : !(+FU.litros > 0) ? 'Digite os litros' : !(+FU.valor > 0) ? 'Digite o valor' : null;
  if (err) { toast(err, 'bad'); return; }
  saveFuel({ vehicleId: v.id, userId: state.user.id, data: nowISO(), km: +FU.km, litros: +FU.litros, valor: +FU.valor, posto: FU.posto, media: FU.media });
  FU = null; go('ok', { t: 'Abastecimento salvo! ⛽', s: '' });
}
function saveFuel(f) {
  const last = db.fuel.filter(x => x.vehicleId === f.vehicleId && x.km < f.km).sort((a, b) => b.km - a.km)[0];
  f.kmTrecho = last ? f.km - last.km : 0;
  f.preco = f.litros ? +(f.valor / f.litros).toFixed(3) : 0;
  db.fuel.push({ id: uid(), ...f });
  const v = veh(f.vehicleId); if (f.km > v.kmAtual) v.kmAtual = f.km;
  save();
}

/* ---------------- histórico ---------------- */
function dHistory() {
  const u = state.user;
  const cks = db.checklists.filter(c => c.userId === u.id).sort((a, b) => b.data.localeCompare(a.data)).slice(0, 25);
  const os = db.os.filter(o => o.solicitanteId === u.id && o.origem === 'motorista').sort((a, b) => b.dataAbertura.localeCompare(a.dataAbertura)).slice(0, 10);
  return `<div class="wz-top"><button class="btn ghost sm" onclick="go('home')">⬅ Voltar</button></div>
  <h2 class="dsec">🔧 Meus pedidos de manutenção</h2>
  ${os.length ? os.map(o => `<div class="hist"><span class="hi">🔧</span><span><b>${veh(o.vehicleId).placa} — ${esc(o.categoria)}</b><small>${fdt(o.dataAbertura)} • nº ${o.num}</small></span>${badge(OSSTATUS[o.status].t, OSSTATUS[o.status].c)}</div>`).join('') : '<p class="hint">Nenhum pedido.</p>'}
  <h2 class="dsec">📋 Meus checklists</h2>
  ${cks.map(c => `<button class="hist" onclick="checklistDetail('${c.id}')"><span class="hi">${c.tipo === 'saida' ? '🟢' : c.tipo === 'retorno' ? '🏁' : '🔍'}</span><span><b>${veh(c.vehicleId).placa} — ${TIPO_CK[c.tipo]}</b><small>${fdt(c.data)} • ${num(c.km)} km</small></span>${(c.nc || []).length ? badge(c.nc.length + ' problema(s)', 'bad') : badge('OK', 'ok')}</button>`).join('')}`;
}
