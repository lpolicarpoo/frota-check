'use strict';
/* =====================================================================
   VISTORIA DE VEÍCULO — ENTREGA (retirada por funcionário/motorista) e DEVOLUÇÃO
   Mesmo modelo do checklist em papel + fotos do veículo + assinatura/selfie
   em tela própria na conclusão + local (GPS) da retirada/devolução.
   ===================================================================== */
const EMPRESA = 'NOVA RENTAL';
const VS_GROUPS = [
  { l: 'A', t: 'LATARIA E PARTE EXTERNA', i: ['Capô', 'Para-choque dianteiro', 'Para-choque traseiro', 'Portas dianteiras', 'Portas traseiras', 'Laterais direita e esquerda', 'Paralamas', 'Teto', 'Porta-malas / tampa traseira', 'Pintura em geral', 'Retrovisores externos', 'Maçanetas e fechaduras'] },
  { l: 'B', t: 'VIDROS, ILUMINAÇÃO E ACESSÓRIOS EXTERNOS', i: ['Para-brisa', 'Vidros laterais', 'Vidro traseiro', 'Faróis', 'Lanternas traseiras', 'Luzes de sinalização', 'Limpadores de para-brisa', 'Antena'] },
  { l: 'C', t: 'RODAS, PNEUS E COMPONENTES', i: ['Pneus dianteiros', 'Pneus traseiros', 'Estepe', 'Rodas / aros', 'Calotas', 'Parafusos de roda', 'Macaco e chave de roda'] },
  { l: 'D', t: 'INTERIOR E CONSERVAÇÃO DA CABINE', i: ['Banco do motorista — assento', 'Banco do motorista — encosto', 'Banco do passageiro — assento', 'Banco do passageiro — encosto', 'Bancos traseiros — assento', 'Bancos traseiros — encosto', 'Revestimentos / tecido / couro', 'Cintos de segurança', 'Forro interno do teto', 'Painel', 'Volante', 'Tapetes', 'Forração do piso', 'Portas e revestimentos internos', 'Maçanetas e comandos internos', 'Porta-luvas e compartimentos', 'Higiene e limpeza interna'] },
  { l: 'E', t: 'CONSERVAÇÃO GERAL E ITENS COMPLEMENTARES', i: ['Bateria', 'Ar-condicionado / ventilação', 'Rádio / multimídia', 'Funcionamento dos comandos', 'Porta-malas', 'Triângulo de sinalização', 'Extintor (quando aplicável)', 'Chave principal e reserva', 'Limpeza e conservação geral'] },
];
const VS_KEYS = VS_GROUPS.flatMap(g => g.i.map((t, n) => ({ k: g.l + (n + 1), t, g: g.l })));
const VS_PROV = ['Reparo', 'Orçamento', 'Acompanhamento', 'Sem necessidade imediata', 'Encaminhar à manutenção'];
const VS_TIPO = {
  entrega: { t: 'Entrega', who: 'Quem está retirando', verb: 'recebi', acao: 'retirada' },
  devolucao: { t: 'Devolução', who: 'Quem está devolvendo', verb: 'devolvi', acao: 'devolução' },
};
/* fotos gerais do veículo: [chave, rótulo, obrigatória] */
const VS_FOTOS = [['frente', 'Frente', 1], ['traseira', 'Traseira', 1], ['lesq', 'Lateral esquerda', 1], ['ldir', 'Lateral direita', 1], ['painel', 'Painel / hodômetro', 1], ['interior', 'Interior', 0], ['outras', 'Outras fotos', 0]];
const vsKeyT = k => (VS_KEYS.find(x => x.k === k) || { t: k }).t;
let VS = null;

/* ---------- CPF ---------- */
const cpfMask = v => { const d = onlyDigits(v).slice(0, 11); return d.replace(/^(\d{3})(\d)/, '$1.$2').replace(/^(\d{3})\.(\d{3})(\d)/, '$1.$2.$3').replace(/\.(\d{3})(\d{1,2})$/, '.$1-$2'); };
function cpfOk(v) {
  const d = onlyDigits(v); if (d.length !== 11 || /^(\d)\1+$/.test(d)) return false;
  const dv = n => { let s = 0; for (let i = 0; i < n; i++) s += +d[i] * (n + 1 - i); const r = (s * 10) % 11; return r === 10 ? 0 : r; };
  return dv(9) === +d[9] && dv(10) === +d[10];
}

/* ---------- rascunho ---------- */
const vsDraftKey = () => 'fc_vs_' + state.user.id;
function vsSave() { try { localStorage.setItem(vsDraftKey(), JSON.stringify(VS)); } catch (e) { toast('Pouco espaço no aparelho', 'bad'); } }
function vsLoad() { try { const d = JSON.parse(localStorage.getItem(vsDraftKey()) || 'null'); if (d && !d.fotos) d.fotos = {}; return d; } catch (e) { return null; } }
function vsClear() { localStorage.removeItem(vsDraftKey()); VS = null; }
function vsNew(tipo) {
  VS = { tipo, entregaId: '', vehicleId: '', maquina: '', placa: '', data: nowISO(), km: '', cliente: '', osRM: '', supervisor: '', itens: {}, fotos: {}, extras: [], obs: '', prov: [], respPrazo: '', proxVistoria: '',
    vist: { nome: state.user.nome, selfie: null, assinatura: null }, terc: { nome: '', cpf: '', selfie: null, assinatura: null }, inicio: nowISO() };
  vsSave(); vsRefresh(true);
}
const vsAbertas = () => (db.vistorias || []).filter(v => v.tipo === 'entrega' && v.status === 'em_campo');
const vsEntregaDe = () => VS && VS.entregaId ? byId('vistorias', VS.entregaId) : null;

/* ---------- tela ---------- */
function vsView() {
  if (!VS) VS = vsLoad();
  if (!VS) {
    const ab = vsAbertas();
    return `<div class="vs-wrap"><h1 class="hello">Vistoria de veículo</h1><p class="sub">Escolha o tipo de vistoria</p>
    <div class="bigbtns"><button class="bigbtn green" onclick="vsNew('entrega')"><span class="e">📤</span><b>ENTREGA</b><small>Funcionário ou motorista vai retirar o veículo</small></button>
    <button class="bigbtn blue" onclick="vsNew('devolucao')"><span class="e">📥</span><b>DEVOLUÇÃO</b><small>${ab.length ? ab.length + ' veículo(s) retirado(s)' : 'O veículo está sendo devolvido'}</small></button></div></div>`;
  }
  const T = VS_TIPO[VS.tipo], ent = vsEntregaDe(), feitos = VS_KEYS.filter(x => VS.itens[x.k] && VS.itens[x.k].s).length;
  return `<div class="vs-wrap">
  <div class="vs-top"><button class="btn ghost sm" onclick="if(confirm('Sair e apagar esta vistoria?')){vsClear();vsRefresh(true)}">✕ Cancelar</button><span class="wz-tipo ${VS.tipo === 'entrega' ? '' : 'retorno'}">${T.t} de veículo</span><span class="vs-prog" id="vsprog">${feitos}/${VS_KEYS.length} itens</span></div>
  <div class="vsdoc-h"><b>${EMPRESA}</b><span>CHECKLIST DE VISTORIA E CONSERVAÇÃO — ${T.t.toUpperCase()}</span><small>Registro das condições físicas, conservação e avarias</small></div>

  <section class="vssec"><h3>1. Identificação</h3><div class="fgrid">
  ${VS.tipo === 'devolucao' ? `<label class="fld full" style="margin-top:0">Entrega (retirada) correspondente<select onchange="vsEnt(this.value)"><option value="">— Devolução sem retirada registrada —</option>${vsAbertas().concat(ent && !vsAbertas().includes(ent) ? [ent] : []).map(e => `<option value="${e.id}" ${VS.entregaId === e.id ? 'selected' : ''}>Nº ${e.num} • ${esc(e.maquina)} ${esc(e.placa)} • ${esc(e.terc.nome || '')} • ${fdate(e.data)}</option>`).join('')}</select></label>` : ''}
  <label class="fld">Veículo da frota<select onchange="vsVeh(this.value)"><option value="">Outro (digitar abaixo)</option>${db.vehicles.map(v => `<option value="${v.id}" ${VS.vehicleId === v.id ? 'selected' : ''}>${v.placa} — ${esc(v.marca + ' ' + v.modelo)}</option>`).join('')}</select></label>
  <label class="fld">Veículo / modelo *<input id="vs_maquina" value="${esc(VS.maquina)}" onchange="vsF('maquina',this.value)" placeholder="Ex.: Fiat Mobi Trekking 1.0"></label>
  <label class="fld">Placa / nº de série *<input id="vs_placa" value="${esc(VS.placa)}" onchange="vsF('placa',this.value.toUpperCase())"></label>
  <label class="fld">Data da vistoria<input type="datetime-local" value="${VS.data}" onchange="vsF('data',this.value)"></label>
  <label class="fld">Quilometragem / horímetro<input ${kmAttrs("VS.km=kmInput(this);vsSave()")} value="${fmtThousands(VS.km)}"></label>
  <label class="fld">Cliente / destino<input value="${esc(VS.cliente)}" onchange="vsF('cliente',this.value)"></label>
  <label class="fld">Nº OS Rental Manager<input value="${esc(VS.osRM)}" onchange="vsF('osRM',this.value)"></label>
  <label class="fld">Supervisor<input value="${esc(VS.supervisor)}" onchange="vsF('supervisor',this.value)"></label></div></section>

  <section class="vssec" id="vs_fotos"><h3>2. Fotos do veículo</h3><p class="mut small">Tire na hora ou escolha da galeria as fotos que já foram tiradas. As marcadas com * são obrigatórias.</p>
  <div class="vsfotos">${VS_FOTOS.map(f => vsFotoBox(f[0])).join('')}</div></section>

  <section class="vssec"><h3>3. Checklist de inspeção física</h3>
  <p class="vs-or"><b>OK</b> = em boas condições · <b>AV</b> = avaria, dano ou desgaste (descreva e fotografe) · <b>NA</b> = não se aplica / não possui${ent ? ' · <span class="vs-ent">cinza = como estava na retirada</span>' : ''}</p>
  ${VS_GROUPS.map(g => `<div class="vsgrp"><div class="vsgh"><span>${g.l}. ${g.t}</span><button class="btn sm" onclick="vsAllOk('${g.l}')">Restantes = OK</button></div>${g.i.map((t, n) => vsRow(g.l + (n + 1))).join('')}</div>`).join('')}</section>

  <section class="vssec"><h3>4. Outras avarias, danos e desgastes</h3><p class="mut small">Os itens marcados como AV já entram automaticamente. Use aqui para algo que não está na lista.</p>
  ${VS.extras.map((x, i) => `<div class="vsextra"><input placeholder="Item / local" value="${esc(x.local)}" onchange="VS.extras[${i}].local=this.value;vsSave()"><textarea rows="2" placeholder="Descrição detalhada da avaria" onchange="VS.extras[${i}].desc=this.value;vsSave()">${esc(x.desc)}</textarea>
  <div class="row"><label class="btn ghost sm">📷 Foto<input type="file" accept="image/*" hidden onchange="vsPick(this,'ex:${i}')"></label><button class="btn ghost sm danger" onclick="VS.extras.splice(${i},1);vsSave();vsRefresh()">Remover</button></div>${vsThumbs(x.media, 'ex:' + i)}</div>`).join('')}
  <button class="btn ghost sm" onclick="VS.extras.push({local:'',desc:'',media:[]});vsSave();vsRefresh()">+ Adicionar avaria</button></section>

  <section class="vssec"><h3>5. Observações complementares e providências</h3>
  <label class="fld full" style="margin-top:0">Observações<textarea rows="3" onchange="vsF('obs',this.value)">${esc(VS.obs)}</textarea></label>
  <div class="vs-prov"><span>Providência necessária:</span>${VS_PROV.map(p => `<label class="chk"><input type="checkbox" ${VS.prov.includes(p) ? 'checked' : ''} onchange="vsProv('${p}',this.checked)"> ${p}</label>`).join('')}</div>
  <div class="fgrid"><label class="fld">Responsável / prazo<input value="${esc(VS.respPrazo)}" onchange="vsF('respPrazo',this.value)"></label><label class="fld">Próxima vistoria<input type="date" value="${VS.proxVistoria}" onchange="vsF('proxVistoria',this.value)"></label></div></section>

  <section class="vssec"><h3>6. Declaração e validação</h3>
  <div class="vs-sigs">
    <div class="vs-sig" id="vs_vist"><h4>Vistoriador</h4>
      <label class="fld">Nome completo *<input value="${esc(VS.vist.nome)}" onchange="vsF('vist.nome',this.value)"></label>${vsSt('vist')}</div>
    <div class="vs-sig" id="vs_terc"><h4>${T.who}</h4>
      <label class="fld">Nome completo *<input value="${esc(VS.terc.nome)}" onchange="vsF('terc.nome',this.value)"></label>
      <label class="fld">CPF *<input inputmode="numeric" value="${esc(VS.terc.cpf)}" placeholder="000.000.000-00" oninput="this.value=cpfMask(this.value);this.classList.toggle('bad',this.value.length===14&&!cpfOk(this.value))" onchange="vsF('terc.cpf',this.value)"></label>${vsSt('terc')}</div></div>
  <div class="hint" style="margin-top:12px">✍️🤳📍 Ao tocar em <b>Finalizar</b>, abre uma tela para cada pessoa <b>assinar</b> e depois <b>tirar a selfie</b>. Em seguida o aparelho registra o <b>local da ${T.acao}</b> pelo GPS — permita o acesso à localização quando o celular pedir.</div>
  <p class="vs-decl">${vsDeclText(VS.tipo)}</p></section>
  <div class="wz-foot"><button class="btn huge okb" onclick="vsSubmit()">✅ FINALIZAR ${T.t.toUpperCase()}</button></div></div>`;
}
const vsDeclText = tipo => `Declaro que realizei a vistoria visual do veículo identificado neste documento e que as informações, condições e avarias registradas correspondem ao estado em que ele se encontra na data desta inspeção. ${tipo === 'entrega' ? 'Quem retira' : 'Quem devolve'} declara que ${VS_TIPO[tipo].verb} o veículo nas condições descritas acima. Os registros, fotos e o local da ${VS_TIPO[tipo].acao} serão utilizados pela empresa para controle, acompanhamento e gestão da frota.`;
const vsSt = w => { const P = VS[w]; return P.assinatura || P.selfie ? `<div class="vs-st">${P.selfie ? `<img data-media="${P.selfie.id}" alt="selfie">` : ''}<span>${P.assinatura ? '✓ Assinado' : ''}${P.selfie ? ' ✓ Selfie' : ''}</span></div>` : '<div class="vs-st mut">Assinatura e selfie são feitas ao finalizar.</div>'; };
function vsRow(k) {
  const x = VS.itens[k] || {}, ent = vsEntregaDe(), e = ent && ent.itens[k];
  return `<div class="vsrow ${x.s === 'AV' ? 'av' : ''} ${x.s ? 'done' : ''}" id="vsr_${k}"><div class="vsl"><span>${esc(vsKeyT(k))}</span>${e ? `<small class="vs-ent">Retirada: ${e.s}${e.s === 'AV' && e.obs ? ' — ' + esc(e.obs) : ''}</small>` : ''}</div>
  <div class="seg">${['OK', 'AV', 'NA'].map(o => `<button class="${x.s === o ? 'on ' + o : ''}" onclick="vsSet('${k}','${o}')">${o}</button>`).join('')}</div>
  ${x.s === 'AV' ? `<div class="vsav"><textarea rows="2" placeholder="Descreva a avaria: local, tipo e condição *" onchange="vsObs('${k}',this.value)">${esc(x.obs || '')}</textarea><label class="btn ghost sm">📷 Foto da avaria<input type="file" accept="image/*" hidden onchange="vsPick(this,'it:${k}')"></label>${vsThumbs(x.media, 'it:' + k)}</div>` : ''}</div>`;
}
function vsFotoBox(k) {
  const [, t, req] = VS_FOTOS.find(f => f[0] === k), a = VS.fotos[k] || [];
  return `<div class="vsfoto ${a.length ? 'done' : req ? 'req' : ''}" id="vsf_${k}"><div class="vsfh"><b>${t}${req ? ' *' : ''}</b>${a.length ? `<span class="tok">✓ ${a.length}</span>` : ''}</div>${vsThumbs(a, 'ft:' + k)}
  <label class="btn ${a.length ? 'ghost' : 'cam'} sm">📷 ${a.length ? 'Mais uma' : 'Adicionar foto'}<input type="file" accept="image/*" ${k === 'outras' || k === 'interior' ? 'multiple' : ''} hidden onchange="vsPick(this,'ft:${k}')"></label></div>`;
}
const vsThumbs = (arr, t) => (arr || []).length ? `<div class="thumbs">${arr.map((m, i) => `<div class="th"><img data-media="${m.id}" alt="" onclick="viewImg(this)"><button class="rm" onclick="vsRm('${t}',${i})">✕</button></div>`).join('')}</div>` : '';

/* ---------- ações ---------- */
function vsF(path, val) { const [a, b] = path.split('.'); if (b) VS[a][b] = val; else VS[a] = val; vsSave(); }
function vsProv(p, on) { VS.prov = VS.prov.filter(x => x !== p); if (on) VS.prov.push(p); vsSave(); }
function vsRowUpd(k) { const el = document.getElementById('vsr_' + k); if (el) { el.outerHTML = vsRow(k); hydrate(document.getElementById('vsr_' + k)); } const p = document.getElementById('vsprog'); if (p) p.textContent = `${VS_KEYS.filter(x => VS.itens[x.k] && VS.itens[x.k].s).length}/${VS_KEYS.length} itens`; }
function vsFotoUpd(k) { const el = document.getElementById('vsf_' + k); if (el) { el.outerHTML = vsFotoBox(k); hydrate(document.getElementById('vsf_' + k)); } }
function vsSet(k, o) { const x = VS.itens[k] || (VS.itens[k] = { media: [], obs: '' }); x.s = o; vsSave(); vsRowUpd(k); }
function vsObs(k, v) { VS.itens[k].obs = v; vsSave(); }
function vsAllOk(l) { VS_KEYS.filter(x => x.g === l && !(VS.itens[x.k] && VS.itens[x.k].s)).forEach(x => { VS.itens[x.k] = { s: 'OK', media: [], obs: '' }; vsRowUpd(x.k); }); vsSave(); }
function vsVeh(id) { VS.vehicleId = id; if (id) { const v = veh(id); VS.maquina = `${v.marca} ${v.modelo}`.trim(); VS.placa = v.placa; VS.km = v.kmAtual; } vsSave(); vsRefresh(); }
function vsEnt(id) {
  VS.entregaId = id; const e = id && byId('vistorias', id);
  if (e) Object.assign(VS, { vehicleId: e.vehicleId || '', maquina: e.maquina, placa: e.placa, cliente: e.cliente, osRM: e.osRM });
  vsSave(); vsRefresh();
}
function vsArr(t) {
  const [a, b] = t.split(':');
  if (a === 'it') return VS.itens[b].media || (VS.itens[b].media = []);
  if (a === 'ex') return VS.extras[+b].media || (VS.extras[+b].media = []);
  if (a === 'ft') return VS.fotos[b] || (VS.fotos[b] = []);
  return null;
}
function vsAfterMedia(t) { const [a, b] = t.split(':'); if (a === 'it') vsRowUpd(b); else if (a === 'ft') vsFotoUpd(b); else vsRefresh(); }
async function vsPick(input, t) {
  const files = [...input.files]; input.value = ''; if (!files.length) return;
  const [a, b] = t.split(':'), lbl = a === 'ft' ? VS_FOTOS.find(f => f[0] === b)[1] : 'Avaria';
  busy(true, files.length > 1 ? `Otimizando ${files.length} fotos…` : 'Otimizando foto…');
  for (const f of files) {
    try {
      const m = await storeFile(f, `${fdt(nowISO())} • ${VS.placa || 'vistoria'} • ${VS_TIPO[VS.tipo].t} • ${lbl}`);
      if (m) vsArr(t).push(m);
    } catch (e) { toast('Erro ao salvar a foto', 'bad'); }
  }
  busy(false); vsSave(); vsAfterMedia(t);
}
function vsRm(t, i) { vsArr(t).splice(i, 1); vsSave(); vsAfterMedia(t); }

function vsRefresh(top) {
  const y = window.scrollY;
  if (state.user.role === 'motorista') { state.view = 'vistoria'; renderDriver(); } else { if (state.view !== 'vsform') { state.view = 'vsform'; } renderAdmin(); }
  hydrate(); window.scrollTo(0, top ? 0 : y);
}

/* ---------- finalizar: validação ---------- */
function vsValidate() {
  const fail = (msg, id) => { if (id) { const el = document.getElementById(id); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' }); } toast(msg, 'bad'); return false; };
  if (!VS.maquina.trim()) return fail('Informe o veículo / modelo', 'vs_maquina');
  if (!VS.placa.trim()) return fail('Informe a placa ou nº de série', 'vs_placa');
  const semFoto = VS_FOTOS.find(f => f[2] && !(VS.fotos[f[0]] || []).length);
  if (semFoto) return fail(`Falta a foto do veículo: ${semFoto[1]}`, 'vsf_' + semFoto[0]);
  const falta = VS_KEYS.find(x => !(VS.itens[x.k] && VS.itens[x.k].s));
  if (falta) return fail(`Marque OK, AV ou NA em: ${falta.t}`, 'vsr_' + falta.k);
  const semDesc = VS_KEYS.find(x => VS.itens[x.k].s === 'AV' && !(VS.itens[x.k].obs || '').trim());
  if (semDesc) return fail(`Descreva a avaria em: ${semDesc.t}`, 'vsr_' + semDesc.k);
  if (!VS.vist.nome.trim()) return fail('Informe o nome do vistoriador', 'vs_vist');
  if (VS.terc.nome.trim().split(/\s+/).length < 2) return fail(`Informe o nome completo de ${VS_TIPO[VS.tipo].who.toLowerCase()}`, 'vs_terc');
  if (!cpfOk(VS.terc.cpf)) return fail('CPF inválido', 'vs_terc');
  return true;
}

/* ---------- conclusão em tela própria: assinatura → selfie (cada pessoa) → local ---------- */
const VCC_STEPS = ['vist:sig', 'vist:selfie', 'terc:sig', 'terc:selfie', 'geo:'];
let VCC = null;
function vsSubmit() {
  if (!vsValidate()) return;
  VCC = { i: 0, tok: 0, stream: null, retake: false, geo: null, geoErr: null, geoP: null };
  vsGeoStart(); vsCcStep();
}
function vsCcStep() {
  vsCamStop();
  const [w, k] = VCC_STEPS[VCC.i].split(':'), P = VS[w];
  const who = w === 'vist' ? 'Vistoriador' : VS_TIPO[VS.tipo].who;
  const bar = `<div class="cc-steps">${VCC_STEPS.map((s, i) => `<span class="${i < VCC.i ? 'ok' : i === VCC.i ? 'on' : ''}"></span>`).join('')}</div><div class="cc-n">Etapa ${VCC.i + 1} de ${VCC_STEPS.length}</div>`;
  let body;
  if (k === 'sig') body = `<h2>✍️ Assinatura — ${who}</h2><p class="cc-who">${esc(P.nome)}${w === 'terc' ? ' • CPF ' + esc(P.cpf) : ''}</p>
    <div class="cc-sig"><canvas id="ccsig"></canvas><div class="sig-line">Assine aqui com o dedo</div></div>
    <div class="cc-act"><button class="btn ghost" onclick="vsCcSigClear()">Apagar</button><button class="btn pri" onclick="vsCcSigOk('${w}')">Confirmar assinatura ➜</button></div>`;
  else if (k === 'selfie') body = `<h2>🤳 Selfie — ${who}</h2><p class="cc-who">${esc(P.nome)}</p><div class="cc-cam" id="cccam"><span class="spin"></span></div><div class="cc-act" id="ccact"></div>`;
  else body = `<h2>📍 Local da ${VS_TIPO[VS.tipo].acao}</h2><div id="ccgeo"></div>`;
  modal(bar + body + (VCC.i ? `<button class="btn ghost sm cc-back" onclick="VCC.i--;VCC.retake=false;vsCcStep()">⬅ Voltar</button>` : ''), { lock: true, cls: 'cc', onX: 'vsCcCancel()' });
  if (k === 'sig') vsCcPad(w); else if (k === 'selfie') vsCamStart(w); else vsGeoShow();
}
function vsCcCancel() { vsCamStop(); closeModal(); VCC = null; toast('Conclusão interrompida — o que foi preenchido continua salvo.'); vsRefresh(); }

/* assinatura */
function vsCcPad(w) {
  const c = document.getElementById('ccsig'); if (!c) return;
  const r = c.getBoundingClientRect(), dpr = window.devicePixelRatio || 1;
  c.width = r.width * dpr; c.height = r.height * dpr;
  const x = c.getContext('2d'); x.scale(dpr, dpr); x.lineWidth = 2.6; x.lineCap = 'round'; x.lineJoin = 'round'; x.strokeStyle = x.fillStyle = '#0b1b3a';
  VCC.sig = VS[w].assinatura || null; VCC.sigW = r.width; VCC.sigH = r.height;
  if (VCC.sig) { const img = new Image(); img.onload = () => x.drawImage(img, 0, 0, r.width, r.height); img.src = VCC.sig; }
  let down = false, last = null;
  const pt = e => { const b = c.getBoundingClientRect(); return { x: e.clientX - b.left, y: e.clientY - b.top }; };
  c.onpointerdown = e => { e.preventDefault(); down = true; last = pt(e); try { c.setPointerCapture(e.pointerId); } catch (_) { } x.beginPath(); x.arc(last.x, last.y, 1.2, 0, 7); x.fill(); };
  c.onpointermove = e => { if (!down) return; e.preventDefault(); const p = pt(e); x.beginPath(); x.moveTo(last.x, last.y); x.lineTo(p.x, p.y); x.stroke(); last = p; };
  c.onpointerup = c.onpointercancel = () => { if (!down) return; down = false; const o = document.createElement('canvas'); o.width = r.width; o.height = r.height; o.getContext('2d').drawImage(c, 0, 0, r.width, r.height); VCC.sig = o.toDataURL('image/png'); };
  c.addEventListener('touchmove', e => e.preventDefault(), { passive: false });
}
function vsCcSigClear() { const c = document.getElementById('ccsig'); if (!c) return; c.getContext('2d').clearRect(0, 0, c.width, c.height); VCC.sig = null; }
function vsCcSigOk(w) {
  if (!VCC.sig) return toast('Faça a assinatura no quadro', 'bad');
  VS[w].assinatura = VCC.sig; VS[w].assinadoEm = nowISO(); vsSave(); VCC.i++; vsCcStep();
}

/* selfie: câmera frontal ao vivo dentro da tela; se o aparelho não deixar, abre a câmera do sistema */
function vsCamStop() { if (VCC && VCC.stream) { VCC.stream.getTracks().forEach(t => t.stop()); VCC.stream = null; } }
async function vsCamStart(w) {
  const box = document.getElementById('cccam'), act = document.getElementById('ccact'), P = VS[w], tok = ++VCC.tok;
  const fileBtn = (txt, cls) => `<label class="btn ${cls}">📷 ${txt}<input type="file" accept="image/*" capture="user" hidden onchange="vsCcFile(this,'${w}')"></label>`;
  if (P.selfie && !VCC.retake) {
    box.innerHTML = `<img class="cc-prev" data-media="${P.selfie.id}" alt="selfie">`; hydrate(box);
    act.innerHTML = `<button class="btn ghost" onclick="VCC.retake=true;vsCamStart('${w}')">🔄 Tirar outra</button><button class="btn pri" onclick="vsCcNext()">Confirmar selfie ➜</button>`;
    return;
  }
  const fallback = msg => { box.innerHTML = `<div class="cc-ph">🤳${msg ? `<small>${msg}</small>` : ''}</div>`; act.innerHTML = fileBtn('Abrir câmera frontal', 'cam'); };
  if (!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia)) return fallback('');
  let s;
  try { s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 1280 } }, audio: false }); }
  catch (e) { if (VCC && VCC.tok === tok) fallback('Não foi possível abrir a câmera nesta tela. Toque no botão abaixo.'); return; }
  if (!VCC || VCC.tok !== tok || !document.getElementById('cccam')) { s.getTracks().forEach(t => t.stop()); return; }
  VCC.stream = s;
  box.innerHTML = '<video id="ccvid" autoplay playsinline muted></video><div class="cc-oval"></div>';
  const v = document.getElementById('ccvid'); v.srcObject = s; v.play().catch(() => { });
  act.innerHTML = `${fileBtn('Câmera do celular', 'ghost')}<button class="btn cam" onclick="vsCcShot('${w}')">📸 Tirar selfie</button>`;
}
async function vsCcSave(w, blob) {
  busy(true, 'Salvando selfie…');
  try {
    const m = await storeFile(blob, `${fdt(nowISO())} • Selfie • ${VS[w].nome}`);
    if (m) { VS[w].selfie = m; vsSave(); }
  } catch (e) { toast('Erro ao salvar a selfie', 'bad'); }
  busy(false); vsCamStop(); VCC.retake = false; vsCamStart(w);
}
function vsCcShot(w) {
  const v = document.getElementById('ccvid'); if (!v || !v.videoWidth) return toast('A câmera ainda está abrindo…');
  const c = document.createElement('canvas'); c.width = v.videoWidth; c.height = v.videoHeight;
  const x = c.getContext('2d'); x.translate(c.width, 0); x.scale(-1, 1); x.drawImage(v, 0, 0);
  c.toBlob(b => b ? vsCcSave(w, b) : toast('Erro ao capturar', 'bad'), 'image/jpeg', .9);
}
function vsCcFile(input, w) { const f = input.files[0]; input.value = ''; if (f) vsCcSave(w, f); }
function vsCcNext() { const [w] = VCC_STEPS[VCC.i].split(':'); if (!VS[w].selfie) return toast('Tire a selfie', 'bad'); VCC.i++; VCC.retake = false; vsCcStep(); }

/* localização (GPS do aparelho) */
function vsGeoStart() {
  const cc = VCC; cc.geo = null; cc.geoErr = null;
  if (!navigator.geolocation) { cc.geoErr = 'Este aparelho/navegador não oferece localização'; cc.geoP = Promise.resolve(); return; }
  cc.geoP = new Promise(res => navigator.geolocation.getCurrentPosition(p => {
    cc.geo = { lat: +p.coords.latitude.toFixed(6), lng: +p.coords.longitude.toFixed(6), prec: Math.round(p.coords.accuracy), em: nowISO() };
    res(); cc.addrP = vsGeoAddr(cc);
  }, e => {
    cc.geoErr = e.code === 1 ? 'A permissão de localização foi negada' : e.code === 3 ? 'O GPS demorou demais para responder' : 'Localização indisponível no momento';
    res();
  }, { enableHighAccuracy: true, timeout: 20000, maximumAge: 15000 }));
}
async function vsGeoAddr(cc) {
  const g = cc.geo; if (!g) return;
  try {
    const ctl = new AbortController(); setTimeout(() => ctl.abort(), 7000);
    const r = await fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=18&accept-language=pt-BR&lat=${g.lat}&lon=${g.lng}`, { signal: ctl.signal });
    const j = await r.json(), a = j.address || {};
    g.end = [[a.road, a.house_number].filter(Boolean).join(', '), a.suburb || a.neighbourhood, a.city || a.town || a.village || a.municipality, a.state].filter(Boolean).join(' – ') || j.display_name || '';
  } catch (e) { g.end = g.end || ''; }
  if (VCC === cc && document.getElementById('ccgeo')) vsGeoShow();
}
const geoMapUrl = g => `https://www.google.com/maps?q=${g.lat},${g.lng}`;
async function vsGeoShow() {
  const el = document.getElementById('ccgeo'); if (!el) return;
  const cc = VCC;
  if (!cc.geo && !cc.geoErr) {
    el.innerHTML = `<div class="cc-geo-wait"><span class="spin"></span> Obtendo a localização pelo GPS…<small>Se o celular perguntar, toque em <b>Permitir</b>.</small></div>`;
    await cc.geoP; if (VCC === cc) vsGeoShow(); return;
  }
  const done = `<button class="btn okb huge" onclick="vsFinish()">✅ CONCLUIR E SALVAR</button>`;
  if (cc.geo) {
    const g = cc.geo, d = 0.0025;
    el.innerHTML = `<iframe class="cc-map" loading="lazy" src="https://www.openstreetmap.org/export/embed.html?bbox=${g.lng - d},${g.lat - d},${g.lng + d},${g.lat + d}&layer=mapnik&marker=${g.lat},${g.lng}" title="Mapa"></iframe>
    <div class="cc-geo"><b>${g.end ? esc(g.end) : g.end === '' ? 'Endereço não identificado' : 'Buscando endereço…'}</b><small>${g.lat}, ${g.lng} • precisão de ~${num(g.prec)} m • ${fdt(g.em)}</small>
    ${g.prec > 150 ? '<small class="twarn">Precisão baixa. Se puder, vá para um local aberto e toque em Atualizar.</small>' : ''}</div>
    <div class="cc-act"><button class="btn ghost" onclick="vsGeoStart();vsGeoShow()">🔄 Atualizar</button>${done}</div>`;
  } else {
    el.innerHTML = `<div class="hint warn"><b>⚠️ ${esc(cc.geoErr)}.</b><br>Para registrar o local, permita a localização para este site (no navegador: cadeado ao lado do endereço → Localização → Permitir; no celular: Ajustes → Privacidade → Localização) e toque em “Tentar de novo”.</div>
    <div class="cc-act"><button class="btn ghost" onclick="if(confirm('Concluir sem registrar o local? A vistoria ficará marcada como SEM LOCALIZAÇÃO.'))vsFinish()">Concluir sem local</button><button class="btn pri" onclick="vsGeoStart();vsGeoShow()">🔄 Tentar de novo</button></div>`;
  }
}
async function vsFinish() {
  const cc = VCC; if (!cc || cc.fim) return; cc.fim = true;
  if (cc.geo && cc.geo.end === undefined && cc.addrP) { busy(true, 'Registrando o endereço…'); await Promise.race([cc.addrP, new Promise(r => setTimeout(r, 4000))]); busy(false); }
  if (VCC !== cc) return;
  VS.geo = VCC.geo ? { ...VCC.geo } : { erro: VCC.geoErr || 'Localização não registrada', em: nowISO() };
  vsCamStop(); closeModal(); VCC = null; vsSave(); vsRecord();
}

/* ---------- grava a vistoria ---------- */
function vsRecord() {
  const ent = vsEntregaDe();
  const rec = { ...JSON.parse(JSON.stringify(VS)), id: uid(), num: ++db.vsSeq, km: +onlyDigits(VS.km) || 0, vist: { ...VS.vist, userId: state.user.id }, criadoEm: nowISO(), status: VS.tipo === 'entrega' ? 'em_campo' : 'concluida' };
  rec.novas = ent ? VS_KEYS.filter(x => rec.itens[x.k].s === 'AV' && (!ent.itens[x.k] || ent.itens[x.k].s !== 'AV')).map(x => x.k) : [];
  db.vistorias.push(rec);
  if (ent) { ent.status = 'devolvida'; ent.devolucaoId = rec.id; }
  if (rec.vehicleId) {
    const v = veh(rec.vehicleId); if (rec.km > (v.kmAtual || 0)) v.kmAtual = rec.km;
    const av = VS_KEYS.filter(x => rec.itens[x.k].s === 'AV');
    if (rec.prov.includes('Encaminhar à manutenção') && (av.length || rec.extras.length)) {
      const os = createOS({ vehicleId: rec.vehicleId, tipo: 'corretiva', origem: 'checklist', solicitanteId: state.user.id, categoria: 'Inspeção', prioridade: 'media', km: rec.km || v.kmAtual,
        descricao: `Vistoria de ${VS_TIPO[rec.tipo].t.toLowerCase()} nº ${rec.num}: ` + [...av.map(x => `${x.t} (${rec.itens[x.k].obs})`), ...rec.extras.filter(e => e.local || e.desc).map(e => `${e.local} (${e.desc})`)].join('; '),
        media: [...av.flatMap(x => rec.itens[x.k].media || []), ...rec.extras.flatMap(e => e.media || [])] });
      rec.osId = os.id;
    }
  }
  save(); vsClear();
  toast(`Vistoria de ${VS_TIPO[rec.tipo].t.toLowerCase()} nº ${rec.num} registrada`, 'ok');
  if (state.user.role === 'motorista') go('home'); else go('vistorias');
  vsDoc(rec.id);
}

/* ---------- documento (igual ao modelo em papel) ---------- */
const vsGeoTxt = (g, link = true) => !g ? '—' : g.erro ? `<b class="tbad">SEM LOCALIZAÇÃO</b> — ${esc(g.erro)}` : `${g.end ? esc(g.end) + ' — ' : ''}${g.lat}, ${g.lng} (±${num(g.prec)} m)${link ? ` <a class="noprint" href="${geoMapUrl(g)}" target="_blank" rel="noopener">ver no mapa</a>` : ''}`;
function vsDoc(id) {
  const r = byId('vistorias', id); if (!r) return;
  const T = VS_TIPO[r.tipo], ent = r.entregaId ? byId('vistorias', r.entregaId) : null, dev = r.devolucaoId ? byId('vistorias', r.devolucaoId) : null;
  const avs = [...VS_KEYS.filter(x => r.itens[x.k] && r.itens[x.k].s === 'AV').map(x => ({ local: x.t, desc: r.itens[x.k].obs, media: r.itens[x.k].media || [], nova: (r.novas || []).includes(x.k) })), ...(r.extras || []).filter(e => e.local || e.desc).map(e => ({ ...e, media: e.media || [] }))];
  const fotos = VS_FOTOS.flatMap(([k, t]) => ((r.fotos || {})[k] || []).map(m => ({ m, t })));
  const X = (k, o) => r.itens[k] && r.itens[k].s === o ? '✕' : '';
  const sig = (h, p, extra) => `<div class="vsd-sig"><div class="vsd-sh">${h}</div><div class="vsd-sb">${p.selfie ? mediaTag(p.selfie, 'vsd-selfie') : ''}<div>${p.assinatura ? `<img class="vsd-ass" src="${p.assinatura}" alt="assinatura">` : ''}<div class="vsd-line">Assinatura</div><p>Nome: <b>${esc(p.nome)}</b></p>${extra || ''}<p>Data: <b>${fdt(p.assinadoEm || r.data)}</b></p></div></div></div>`;
  modal(`<div class="vsdoc">
  <div class="vsd-h"><h1>${EMPRESA}</h1><h2>CHECKLIST DE VISTORIA E CONSERVAÇÃO DE VEÍCULO — ${T.t.toUpperCase()}</h2><p>Registro das condições físicas, conservação e avarias · Nº ${r.num}</p></div>
  <table class="vsd-info"><tr><td colspan="2"><b>Veículo / Modelo:</b> ${esc(r.maquina)}</td><td><b>Placa / série:</b> ${esc(r.placa)}</td></tr>
  <tr><td><b>Data da vistoria:</b> ${fdt(r.data)}</td><td><b>Quilometragem / horímetro:</b> ${r.km ? num(r.km) : '—'}</td><td><b>OS Rental Manager:</b> ${esc(r.osRM || '—')}</td></tr>
  <tr><td colspan="2"><b>Colaborador responsável (vistoriador):</b> ${esc(r.vist.nome)}</td><td><b>Supervisor:</b> ${esc(r.supervisor || '—')}</td></tr>
  <tr><td colspan="2"><b>Cliente / destino:</b> ${esc(r.cliente || '—')}</td><td><b>Tipo:</b> ${r.tipo === 'entrega' ? '■' : '□'} Entrega ${r.tipo === 'devolucao' ? '■' : '□'} Devolução</td></tr>
  <tr><td colspan="3"><b>📍 Local da ${T.acao}:</b> ${vsGeoTxt(r.geo)}${r.geo && r.geo.em && !r.geo.erro ? ` <small class="mut">registrado em ${fdt(r.geo.em)}</small>` : ''}</td></tr>
  ${ent && ent.geo ? `<tr><td colspan="3"><b>📍 Local da retirada (entrega nº ${ent.num}):</b> ${vsGeoTxt(ent.geo)}</td></tr>` : ''}</table>
  ${ent ? `<p class="vsd-note">Referente à entrega (retirada) nº ${ent.num} de ${fdt(ent.data)}. ${(r.novas || []).length ? `<b class="tbad">${r.novas.length} avaria(s) nova(s) em relação à retirada.</b>` : '<b class="tok">Nenhuma avaria nova em relação à retirada.</b>'}</p>` : ''}
  ${dev ? `<p class="vsd-note noprint">Devolvido em ${fdt(dev.data)} — <a onclick="vsDoc('${dev.id}')">ver vistoria de devolução nº ${dev.num}</a></p>` : ''}
  <h3>FOTOS DO VEÍCULO</h3>
  ${fotos.length ? `<div class="vsd-fotos">${fotos.map(f => `<figure>${mediaTag(f.m)}<figcaption>${esc(f.t)}</figcaption></figure>`).join('')}</div>` : '<p class="mut small">Nenhuma foto geral registrada.</p>'}
  <p class="vsd-or"><b>Orientação:</b> OK = em boas condições; AV = apresenta avaria, dano ou desgaste; NA = não se aplica/não possui. Todo item marcado como AV está descrito no item 3.</p>
  <h3>2. CHECKLIST DE INSPEÇÃO FÍSICA</h3>
  <table class="vsd-ck">${VS_GROUPS.map(g => `<tr class="gh"><th>${g.l}. ${g.t}</th>${ent ? '<th>Retirada</th>' : ''}<th>OK</th><th>AV</th><th>NA</th></tr>${g.i.map((t, n) => { const k = g.l + (n + 1); return `<tr class="${(r.novas || []).includes(k) ? 'nova' : ''}"><td>${esc(t)}</td>${ent ? `<td class="c mut">${ent.itens[k] ? ent.itens[k].s : ''}</td>` : ''}<td class="c">${X(k, 'OK')}</td><td class="c">${X(k, 'AV')}</td><td class="c">${X(k, 'NA')}</td></tr>`; }).join('')}`).join('')}</table>
  <h3>3. REGISTRO DETALHADO DE AVARIAS, DANOS E DESGASTES</h3>
  <table class="vsd-av"><tr><th>Item / Local</th><th>Descrição detalhada da avaria</th><th>Fotos</th></tr>${avs.length ? avs.map((a, i) => `<tr><td>${i + 1}. ${esc(a.local)}${a.nova ? ' <b class="tbad">(nova)</b>' : ''}</td><td>${esc(a.desc)}</td><td><div class="gal mini">${a.media.map(m => mediaTag(m)).join('')}</div></td></tr>`).join('') : '<tr><td colspan="3" class="mut">Nenhuma avaria registrada.</td></tr>'}</table>
  <h3>4. OBSERVAÇÕES COMPLEMENTARES E PROVIDÊNCIAS</h3>
  <table class="vsd-info"><tr><td colspan="2"><b>Observações:</b> ${esc(r.obs || '—')}</td></tr>
  <tr><td colspan="2"><b>Providência necessária:</b> ${VS_PROV.map(p => `${r.prov.includes(p) ? '■' : '□'} ${p}`).join('&nbsp;&nbsp; ')}${r.osId && byId('os', r.osId) ? ` <span class="noprint">→ <a onclick="closeModal();go('os',{open:'${r.osId}'})">OS #${byId('os', r.osId).num}</a></span>` : ''}</td></tr>
  <tr><td><b>Responsável / prazo:</b> ${esc(r.respPrazo || '—')}</td><td><b>Próxima vistoria:</b> ${r.proxVistoria ? fdate(r.proxVistoria) : '—'}</td></tr></table>
  <h3>5. DECLARAÇÃO DE CIÊNCIA E VALIDAÇÃO</h3><p class="vsd-decl">${vsDeclText(r.tipo)}</p>
  <div class="vsd-sigs">${sig('1. COLABORADOR RESPONSÁVEL PELA VISTORIA', r.vist)}${sig('2. ' + T.who.toUpperCase(), r.terc, `<p>CPF: <b>${esc(r.terc.cpf)}</b></p>`)}</div>
  <div class="vsd-foot">${EMPRESA} • CONTROLE E GESTÃO DE FROTA</div>
  <div class="factions noprint">${isMaster() ? `<button class="btn ghost danger" onclick="vsDel('${r.id}')">Excluir</button>` : ''}${r.tipo === 'entrega' && r.status === 'em_campo' ? `<button class="btn ghost" onclick="vsDevolver('${r.id}')">📥 Registrar devolução</button>` : ''}<button class="btn pri" onclick="window.print()">🖨️ Imprimir / salvar PDF</button></div></div>`, { wide: true });
}
function vsDevolver(id) { closeModal(); VS = vsLoad(); if (VS && !confirm('Existe uma vistoria pela metade. Substituir?')) return vsRefresh(); vsClear(); vsNew('devolucao'); vsEnt(id); }
function vsDel(id) {
  if (!isMaster() || !confirm('Excluir esta vistoria definitivamente?')) return;
  const r = byId('vistorias', id);
  db.vistorias.forEach(x => { if (x.devolucaoId === id) { x.devolucaoId = null; x.status = 'em_campo'; } if (x.entregaId === id) x.entregaId = ''; });
  db.vistorias = db.vistorias.filter(x => x.id !== id); save(); closeModal(); render(); toast(`Vistoria nº ${r.num} excluída`);
}

/* ---------- lista (gestão) ---------- */
function pVistorias() {
  const p = state.params, tp = p.tp || 'todas', q = (p.q || '').toLowerCase(), { from, to } = range();
  const L = db.vistorias.filter(v => (tp === 'todas' || (tp === 'campo' ? v.status === 'em_campo' : v.tipo === tp)) && (!q || [v.num, v.maquina, v.placa, v.cliente, v.osRM, v.terc.nome, v.terc.cpf, v.vist.nome, v.geo && v.geo.end].join(' ').toLowerCase().includes(q))).sort((a, b) => b.data.localeCompare(a.data));
  const per = db.vistorias.filter(v => inR(v.data, from, to)), novas = sum(per.filter(v => v.tipo === 'devolucao'), v => (v.novas || []).length);
  const draft = vsLoad();
  const loc = v => !v.geo ? '<span class="mut">—</span>' : v.geo.erro ? badge('Sem local', 'bad') : `<a href="${geoMapUrl(v.geo)}" target="_blank" rel="noopener" onclick="event.stopPropagation()" title="${esc(v.geo.end || '')}">📍 ${esc((v.geo.end || 'Ver no mapa').split(' – ').slice(0, 2).join(' – '))}</a>`;
  return {
    title: 'Vistorias de veículos (entrega e devolução)',
    tools: `${periodSel()}<input class="sel search" placeholder="Buscar veículo, placa, pessoa, CPF, local, OS…" value="${esc(p.q || '')}" onchange="setP('q',this.value)"><button class="btn ghost sm" onclick="vsNovo('devolucao')">📥 Nova devolução</button><button class="btn pri sm" onclick="vsNovo('entrega')">📤 Nova entrega</button>`,
    html: `${draft ? `<div class="hint warn" style="margin-bottom:12px">Você tem uma vistoria de ${VS_TIPO[draft.tipo].t.toLowerCase()} pela metade${draft.placa ? ' — ' + esc(draft.placa) : ''}. <a onclick="VS=null;go('vsform')">Continuar</a></div>` : ''}
    <div class="kpis">${kpi('📤', `Entregas (${state.period} dias)`, per.filter(v => v.tipo === 'entrega').length, '', 'info')}${kpi('📥', `Devoluções (${state.period} dias)`, per.filter(v => v.tipo === 'devolucao').length, '', 'ok')}${kpi('🚗', 'Veículos retirados', vsAbertas().length, 'entregues e ainda não devolvidos', 'warn')}${kpi('⚠️', 'Avarias novas na devolução', novas, `nos últimos ${state.period} dias`, novas ? 'bad' : 'ok')}</div>
    <div class="chips">${[['todas', 'Todas'], ['entrega', 'Entregas'], ['devolucao', 'Devoluções'], ['campo', 'Retirados']].map(([k, t]) => `<button class="${tp === k ? 'act' : ''}" onclick="setP('tp','${k}')">${t}</button>`).join('')}</div>
    ${card('', L.length ? `<div class="tscroll"><table class="tbl"><thead><tr><th>Nº</th><th>Tipo</th><th>Data</th><th>Veículo</th><th>Retirou / devolveu</th><th>Local</th><th>Vistoriador</th><th class="r">Avarias</th><th>Situação</th></tr></thead><tbody>${L.map(v => { const av = VS_KEYS.filter(x => v.itens[x.k] && v.itens[x.k].s === 'AV').length + (v.extras || []).filter(e => e.local || e.desc).length; return `<tr class="click" onclick="vsDoc('${v.id}')"><td>${v.num}</td><td>${badge(VS_TIPO[v.tipo].t, v.tipo === 'entrega' ? 'info' : 'ok')}</td><td>${fdt(v.data)}</td><td><b>${esc(v.placa)}</b><br><small class="mut">${esc(v.maquina)}</small></td><td>${esc(v.terc.nome)}<br><small class="mut">CPF ${esc(v.terc.cpf)}</small></td><td>${loc(v)}</td><td>${esc(v.vist.nome)}</td><td class="r">${av || '—'}${(v.novas || []).length ? `<br>${badge(v.novas.length + ' nova(s)', 'bad')}` : ''}</td><td>${v.tipo === 'entrega' ? (v.status === 'em_campo' ? badge('Retirado', 'warn') : badge('Devolvido', 'ok')) : badge('Concluída', 'ok')}</td></tr>`; }).join('')}</tbody></table></div>` : empty('Nenhuma vistoria registrada'))}`,
  };
}
function vsNovo(tipo) { const d = vsLoad(); if (d && !confirm(`Existe uma vistoria de ${VS_TIPO[d.tipo].t.toLowerCase()} pela metade. Descartar e começar outra?`)) { VS = d; return go('vsform'); } vsClear(); state.view = 'vsform'; vsNew(tipo); }
function pVsForm() { return { title: 'Vistoria de veículo', tools: `<button class="btn ghost sm" onclick="go('vistorias')">⬅ Lista de vistorias</button>`, html: vsView() }; }

/* ---------- registro ---------- */
function ensureVistorias() { if (!db.vistorias) { db.vistorias = []; db.vsSeq = 1000; save(); } }
(function () {
  const at = NAV.findIndex(n => n.k === 'inspecoes') + 1;
  NAV.splice(at, 0, { k: 'vistorias', t: 'Vistorias (entrega/devolução)', i: '🚗', r: ['gestor', 'gerencial'] });
  PAGES.vistorias = pVistorias; PAGES.vsform = pVsForm;
  ICONS.vistorias = '<path d="M3 17h12V9H8l-3 4H3z"/><path d="M15 12h3l3 3v2h-6"/><circle cx="7" cy="18" r="2"/><circle cx="17" cy="18" r="2"/><path d="m9 5 2 2 4-4"/>';
})();
