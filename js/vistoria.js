'use strict';
/* =====================================================================
   VISTORIA DE MÁQUINA — ENTREGA e DEVOLUÇÃO (mesmo modelo do checklist em papel)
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
const VS_TIPO = { entrega: { t: 'Entrega', who: 'Quem está retirando', verb: 'recebi' }, devolucao: { t: 'Devolução', who: 'Quem está devolvendo', verb: 'devolvi' } };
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
function vsLoad() { try { return JSON.parse(localStorage.getItem(vsDraftKey()) || 'null'); } catch (e) { return null; } }
function vsClear() { localStorage.removeItem(vsDraftKey()); VS = null; }
function vsNew(tipo) {
  VS = { tipo, entregaId: '', vehicleId: '', maquina: '', placa: '', data: nowISO(), km: '', cliente: '', osRM: '', supervisor: '', itens: {}, extras: [], obs: '', prov: [], respPrazo: '', proxVistoria: '',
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
    return `<div class="vs-wrap"><h1 class="hello">Vistoria de máquina</h1><p class="sub">Escolha o tipo de vistoria</p>
    <div class="bigbtns"><button class="bigbtn green" onclick="vsNew('entrega')"><span class="e">📤</span><b>ENTREGA</b><small>A máquina vai sair para o cliente</small></button>
    <button class="bigbtn blue" onclick="vsNew('devolucao')"><span class="e">📥</span><b>DEVOLUÇÃO</b><small>${ab.length ? ab.length + ' máquina(s) em campo' : 'A máquina está voltando'}</small></button></div></div>`;
  }
  const T = VS_TIPO[VS.tipo], ent = vsEntregaDe(), feitos = VS_KEYS.filter(x => VS.itens[x.k] && VS.itens[x.k].s).length;
  return `<div class="vs-wrap">
  <div class="vs-top"><button class="btn ghost sm" onclick="if(confirm('Sair e apagar esta vistoria?')){vsClear();vsRefresh(true)}">✕ Cancelar</button><span class="wz-tipo ${VS.tipo === 'entrega' ? '' : 'retorno'}">${T.t} de máquina</span><span class="vs-prog" id="vsprog">${feitos}/${VS_KEYS.length} itens</span></div>
  <div class="vsdoc-h"><b>${EMPRESA}</b><span>CHECKLIST DE VISTORIA E CONSERVAÇÃO — ${T.t.toUpperCase()}</span><small>Registro das condições físicas, conservação e avarias</small></div>

  <section class="vssec"><h3>1. Identificação</h3><div class="fgrid">
  ${VS.tipo === 'devolucao' ? `<label class="fld full" style="margin-top:0">Entrega correspondente<select onchange="vsEnt(this.value)"><option value="">— Devolução sem entrega registrada —</option>${vsAbertas().concat(ent && !vsAbertas().includes(ent) ? [ent] : []).map(e => `<option value="${e.id}" ${VS.entregaId === e.id ? 'selected' : ''}>Nº ${e.num} • ${esc(e.maquina)} ${esc(e.placa)} • ${esc(e.cliente || '')} • ${fdate(e.data)}</option>`).join('')}</select></label>` : ''}
  <label class="fld">Máquina da frota<select onchange="vsVeh(this.value)"><option value="">Outra (digitar abaixo)</option>${db.vehicles.map(v => `<option value="${v.id}" ${VS.vehicleId === v.id ? 'selected' : ''}>${v.placa} — ${esc(v.marca + ' ' + v.modelo)}</option>`).join('')}</select></label>
  <label class="fld">Máquina / modelo *<input id="vs_maquina" value="${esc(VS.maquina)}" onchange="vsF('maquina',this.value)" placeholder="Ex.: Empilhadeira Hyster 2,5 t"></label>
  <label class="fld">Placa / nº de série *<input id="vs_placa" value="${esc(VS.placa)}" onchange="vsF('placa',this.value.toUpperCase())"></label>
  <label class="fld">Data da vistoria<input type="datetime-local" value="${VS.data}" onchange="vsF('data',this.value)"></label>
  <label class="fld">Quilometragem / horímetro<input ${kmAttrs("VS.km=kmInput(this);vsSave()")} value="${fmtThousands(VS.km)}"></label>
  <label class="fld">Cliente<input value="${esc(VS.cliente)}" onchange="vsF('cliente',this.value)"></label>
  <label class="fld">Nº OS Rental Manager<input value="${esc(VS.osRM)}" onchange="vsF('osRM',this.value)"></label>
  <label class="fld">Supervisor<input value="${esc(VS.supervisor)}" onchange="vsF('supervisor',this.value)"></label></div></section>

  <section class="vssec"><h3>2. Checklist de inspeção física</h3>
  <p class="vs-or"><b>OK</b> = em boas condições · <b>AV</b> = avaria, dano ou desgaste (descreva e fotografe) · <b>NA</b> = não se aplica / não possui${ent ? ' · <span class="vs-ent">cinza = como estava na entrega</span>' : ''}</p>
  ${VS_GROUPS.map(g => `<div class="vsgrp"><div class="vsgh"><span>${g.l}. ${g.t}</span><button class="btn sm" onclick="vsAllOk('${g.l}')">Restantes = OK</button></div>${g.i.map((t, n) => vsRow(g.l + (n + 1))).join('')}</div>`).join('')}</section>

  <section class="vssec"><h3>3. Outras avarias, danos e desgastes</h3><p class="mut small">Os itens marcados como AV já entram automaticamente. Use aqui para algo que não está na lista.</p>
  ${VS.extras.map((x, i) => `<div class="vsextra"><input placeholder="Item / local" value="${esc(x.local)}" onchange="VS.extras[${i}].local=this.value;vsSave()"><textarea rows="2" placeholder="Descrição detalhada da avaria" onchange="VS.extras[${i}].desc=this.value;vsSave()">${esc(x.desc)}</textarea>
  <div class="row"><label class="btn ghost sm">📷 Foto<input type="file" accept="image/*" capture="environment" hidden onchange="vsPick(this,'ex:${i}')"></label><button class="btn ghost sm danger" onclick="VS.extras.splice(${i},1);vsSave();vsRefresh()">Remover</button></div>${vsThumbs(x.media, 'ex:' + i)}</div>`).join('')}
  <button class="btn ghost sm" onclick="VS.extras.push({local:'',desc:'',media:[]});vsSave();vsRefresh()">+ Adicionar avaria</button></section>

  <section class="vssec"><h3>4. Observações complementares e providências</h3>
  <label class="fld full" style="margin-top:0">Observações<textarea rows="3" onchange="vsF('obs',this.value)">${esc(VS.obs)}</textarea></label>
  <div class="vs-prov"><span>Providência necessária:</span>${VS_PROV.map(p => `<label class="chk"><input type="checkbox" ${VS.prov.includes(p) ? 'checked' : ''} onchange="vsProv('${p}',this.checked)"> ${p}</label>`).join('')}</div>
  <div class="fgrid"><label class="fld">Responsável / prazo<input value="${esc(VS.respPrazo)}" onchange="vsF('respPrazo',this.value)"></label><label class="fld">Próxima vistoria<input type="date" value="${VS.proxVistoria}" onchange="vsF('proxVistoria',this.value)"></label></div></section>

  <section class="vssec"><h3>5. Declaração e validação</h3>
  <div class="vs-sigs">
    <div class="vs-sig" id="vs_vist"><h4>Vistoriador</h4>
      <label class="fld">Nome completo *<input value="${esc(VS.vist.nome)}" onchange="vsF('vist.nome',this.value)"></label>
      ${vsSelfie('vist')}
      <label class="lbl">Assinatura *</label><div class="sig-wrap sm"><canvas id="vsig_vist"></canvas><div class="sig-line">Assine aqui</div></div><button class="btn ghost sm" onclick="vsSigClear('vist')">Apagar assinatura</button>
    </div>
    <div class="vs-sig" id="vs_terc"><h4>${T.who}</h4>
      <label class="fld">Nome completo *<input value="${esc(VS.terc.nome)}" onchange="vsF('terc.nome',this.value)"></label>
      <label class="fld">CPF *<input inputmode="numeric" value="${esc(VS.terc.cpf)}" placeholder="000.000.000-00" oninput="this.value=cpfMask(this.value);this.classList.toggle('bad',this.value.length===14&&!cpfOk(this.value))" onchange="vsF('terc.cpf',this.value)"></label>
      ${vsSelfie('terc')}
      <label class="lbl">Assinatura *</label><div class="sig-wrap sm"><canvas id="vsig_terc"></canvas><div class="sig-line">Assine aqui</div></div><button class="btn ghost sm" onclick="vsSigClear('terc')">Apagar assinatura</button>
    </div></div>
  <p class="vs-decl">${vsDeclText(VS.tipo)}</p></section>
  <div class="wz-foot"><button class="btn huge okb" onclick="vsSubmit()">✅ FINALIZAR ${T.t.toUpperCase()}</button></div></div>`;
}
const vsDeclText = tipo => `Declaro que realizei a vistoria visual da máquina identificada neste documento e que as informações, condições e avarias registradas correspondem ao estado em que ela se encontra na data desta inspeção. ${tipo === 'entrega' ? 'Quem retira' : 'Quem devolve'} declara que ${VS_TIPO[tipo].verb} a máquina nas condições descritas acima. Os registros serão utilizados pela empresa para controle, acompanhamento e gestão da frota.`;
function vsRow(k) {
  const x = VS.itens[k] || {}, ent = vsEntregaDe(), e = ent && ent.itens[k];
  return `<div class="vsrow ${x.s === 'AV' ? 'av' : ''} ${x.s ? 'done' : ''}" id="vsr_${k}"><div class="vsl"><span>${esc(vsKeyT(k))}</span>${e ? `<small class="vs-ent">Entrega: ${e.s}${e.s === 'AV' && e.obs ? ' — ' + esc(e.obs) : ''}</small>` : ''}</div>
  <div class="seg">${['OK', 'AV', 'NA'].map(o => `<button class="${x.s === o ? 'on ' + o : ''}" onclick="vsSet('${k}','${o}')">${o}</button>`).join('')}</div>
  ${x.s === 'AV' ? `<div class="vsav"><textarea rows="2" placeholder="Descreva a avaria: local, tipo e condição *" onchange="vsObs('${k}',this.value)">${esc(x.obs || '')}</textarea><label class="btn ghost sm">📷 Foto da avaria<input type="file" accept="image/*" capture="environment" hidden onchange="vsPick(this,'it:${k}')"></label>${vsThumbs(x.media, 'it:' + k)}</div>` : ''}</div>`;
}
const vsThumbs = (arr, t) => (arr || []).length ? `<div class="thumbs">${arr.map((m, i) => `<div class="th"><img data-media="${m.id}" alt="" onclick="viewImg(this)"><button class="rm" onclick="vsRm('${t}',${i})">✕</button></div>`).join('')}</div>` : '';
const vsSelfie = w => `<div class="vs-selfie">${VS[w].selfie ? `<img data-media="${VS[w].selfie.id}" alt="selfie" onclick="viewImg(this)">` : '<span>🤳</span>'}<label class="btn ${VS[w].selfie ? 'ghost' : 'cam'} sm">${VS[w].selfie ? 'Tirar outra selfie' : 'Tirar selfie *'}<input type="file" accept="image/*" capture="user" hidden onchange="vsPick(this,'sf:${w}')"></label></div>`;

/* ---------- ações ---------- */
function vsF(path, val) { const [a, b] = path.split('.'); if (b) VS[a][b] = val; else VS[a] = val; vsSave(); }
function vsProv(p, on) { VS.prov = VS.prov.filter(x => x !== p); if (on) VS.prov.push(p); vsSave(); }
function vsRowUpd(k) { const el = document.getElementById('vsr_' + k); if (el) { el.outerHTML = vsRow(k); hydrate(document.getElementById('vsr_' + k)); } const p = document.getElementById('vsprog'); if (p) p.textContent = `${VS_KEYS.filter(x => VS.itens[x.k] && VS.itens[x.k].s).length}/${VS_KEYS.length} itens`; }
function vsSet(k, o) { const x = VS.itens[k] || (VS.itens[k] = { media: [], obs: '' }); x.s = o; vsSave(); vsRowUpd(k); }
function vsObs(k, v) { VS.itens[k].obs = v; vsSave(); }
function vsAllOk(l) { VS_KEYS.filter(x => x.g === l && !(VS.itens[x.k] && VS.itens[x.k].s)).forEach(x => { VS.itens[x.k] = { s: 'OK', media: [], obs: '' }; vsRowUpd(x.k); }); vsSave(); }
function vsVeh(id) { VS.vehicleId = id; if (id) { const v = veh(id); VS.maquina = `${v.marca} ${v.modelo}`.trim(); VS.placa = v.placa; VS.km = v.kmAtual; } vsSave(); vsRefresh(); }
function vsEnt(id) {
  VS.entregaId = id; const e = id && byId('vistorias', id);
  if (e) Object.assign(VS, { vehicleId: e.vehicleId || '', maquina: e.maquina, placa: e.placa, cliente: e.cliente, osRM: e.osRM });
  vsSave(); vsRefresh();
}
function vsArr(t) { const [a, b] = t.split(':'); if (a === 'it') return VS.itens[b].media || (VS.itens[b].media = []); if (a === 'ex') return VS.extras[+b].media || (VS.extras[+b].media = []); return null; }
async function vsPick(input, t) {
  const f = input.files[0]; input.value = ''; if (!f) return;
  busy(true, 'Otimizando foto…');
  try {
    const m = await storeFile(f, `${fdt(nowISO())} • ${VS.placa || 'vistoria'} • ${VS_TIPO[VS.tipo].t}`);
    if (m) { const [a, b] = t.split(':'); if (a === 'sf') VS[b].selfie = m; else vsArr(t).push(m); }
  } catch (e) { toast('Erro ao salvar a foto', 'bad'); }
  busy(false); vsSave();
  const [a, b] = t.split(':'); if (a === 'it') vsRowUpd(b); else vsRefresh();
}
function vsRm(t, i) { vsArr(t).splice(i, 1); vsSave(); const [a, b] = t.split(':'); if (a === 'it') vsRowUpd(b); else vsRefresh(); }

/* ---------- assinaturas ---------- */
function vsInitPads() { if (!VS) return; ['vist', 'terc'].forEach(w => vsPad(w)); }
function vsPad(w) {
  const c = document.getElementById('vsig_' + w); if (!c) return;
  const r = c.getBoundingClientRect(), dpr = window.devicePixelRatio || 1;
  c.width = r.width * dpr; c.height = r.height * dpr;
  const x = c.getContext('2d'); x.scale(dpr, dpr); x.lineWidth = 2.4; x.lineCap = 'round'; x.lineJoin = 'round'; x.strokeStyle = x.fillStyle = '#0b1b3a';
  if (VS[w].assinatura) { const img = new Image(); img.onload = () => x.drawImage(img, 0, 0, r.width, r.height); img.src = VS[w].assinatura; }
  let down = false, last = null;
  const pt = e => { const b = c.getBoundingClientRect(); return { x: e.clientX - b.left, y: e.clientY - b.top }; };
  c.onpointerdown = e => { down = true; last = pt(e); c.setPointerCapture(e.pointerId); x.beginPath(); x.arc(last.x, last.y, 1.1, 0, 7); x.fill(); };
  c.onpointermove = e => { if (!down) return; const p = pt(e); x.beginPath(); x.moveTo(last.x, last.y); x.lineTo(p.x, p.y); x.stroke(); last = p; };
  c.onpointerup = c.onpointercancel = () => { if (!down) return; down = false; const o = document.createElement('canvas'); o.width = r.width; o.height = r.height; o.getContext('2d').drawImage(c, 0, 0, r.width, r.height); VS[w].assinatura = o.toDataURL('image/png'); vsSave(); };
}
function vsSigClear(w) { VS[w].assinatura = null; vsSave(); vsPad(w); }

function vsRefresh(top) {
  const y = window.scrollY;
  if (state.user.role === 'motorista') { state.view = 'vistoria'; renderDriver(); } else { if (state.view !== 'vsform') { state.view = 'vsform'; } renderAdmin(); }
  hydrate(); vsInitPads(); window.scrollTo(0, top ? 0 : y);
}

/* ---------- finalizar ---------- */
function vsSubmit() {
  const fail = (msg, id) => { if (id) { const el = document.getElementById(id); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' }); } toast(msg, 'bad'); };
  if (!VS.maquina.trim()) return fail('Informe a máquina / modelo', 'vs_maquina');
  if (!VS.placa.trim()) return fail('Informe a placa ou nº de série', 'vs_placa');
  const falta = VS_KEYS.find(x => !(VS.itens[x.k] && VS.itens[x.k].s));
  if (falta) return fail(`Marque OK, AV ou NA em: ${falta.t}`, 'vsr_' + falta.k);
  const semDesc = VS_KEYS.find(x => VS.itens[x.k].s === 'AV' && !(VS.itens[x.k].obs || '').trim());
  if (semDesc) return fail(`Descreva a avaria em: ${semDesc.t}`, 'vsr_' + semDesc.k);
  const V = VS.vist, Tc = VS.terc;
  if (!V.nome.trim()) return fail('Informe o nome do vistoriador', 'vs_vist');
  if (!V.selfie) return fail('Falta a selfie do vistoriador', 'vs_vist');
  if (!V.assinatura) return fail('Falta a assinatura do vistoriador', 'vs_vist');
  if (Tc.nome.trim().split(/\s+/).length < 2) return fail(`Informe o nome completo de ${VS_TIPO[VS.tipo].who.toLowerCase()}`, 'vs_terc');
  if (!cpfOk(Tc.cpf)) return fail('CPF inválido', 'vs_terc');
  if (!Tc.selfie) return fail(`Falta a selfie de ${VS_TIPO[VS.tipo].who.toLowerCase()}`, 'vs_terc');
  if (!Tc.assinatura) return fail(`Falta a assinatura de ${VS_TIPO[VS.tipo].who.toLowerCase()}`, 'vs_terc');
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
function vsDoc(id) {
  const r = byId('vistorias', id); if (!r) return;
  const T = VS_TIPO[r.tipo], ent = r.entregaId ? byId('vistorias', r.entregaId) : null, dev = r.devolucaoId ? byId('vistorias', r.devolucaoId) : null;
  const avs = [...VS_KEYS.filter(x => r.itens[x.k] && r.itens[x.k].s === 'AV').map(x => ({ local: x.t, desc: r.itens[x.k].obs, media: r.itens[x.k].media || [], nova: (r.novas || []).includes(x.k) })), ...(r.extras || []).filter(e => e.local || e.desc).map(e => ({ ...e, media: e.media || [] }))];
  const X = (k, o) => r.itens[k] && r.itens[k].s === o ? '✕' : '';
  const sig = (h, p, extra) => `<div class="vsd-sig"><div class="vsd-sh">${h}</div><div class="vsd-sb">${p.selfie ? mediaTag(p.selfie, 'vsd-selfie') : ''}<div>${p.assinatura ? `<img class="vsd-ass" src="${p.assinatura}" alt="assinatura">` : ''}<div class="vsd-line">Assinatura</div><p>Nome: <b>${esc(p.nome)}</b></p>${extra || ''}<p>Data: <b>${fdt(r.data)}</b></p></div></div></div>`;
  modal(`<div class="vsdoc">
  <div class="vsd-h"><h1>${EMPRESA}</h1><h2>CHECKLIST DE VISTORIA E CONSERVAÇÃO DE MÁQUINA — ${T.t.toUpperCase()}</h2><p>Registro das condições físicas, conservação e avarias · Nº ${r.num}</p></div>
  <table class="vsd-info"><tr><td colspan="2"><b>Máquina / Modelo:</b> ${esc(r.maquina)}</td><td><b>Placa / série:</b> ${esc(r.placa)}</td></tr>
  <tr><td><b>Data da vistoria:</b> ${fdt(r.data)}</td><td><b>Quilometragem / horímetro:</b> ${r.km ? num(r.km) : '—'}</td><td><b>OS Rental Manager:</b> ${esc(r.osRM || '—')}</td></tr>
  <tr><td colspan="2"><b>Colaborador responsável (vistoriador):</b> ${esc(r.vist.nome)}</td><td><b>Supervisor:</b> ${esc(r.supervisor || '—')}</td></tr>
  <tr><td colspan="2"><b>Cliente:</b> ${esc(r.cliente || '—')}</td><td><b>Tipo:</b> ${r.tipo === 'entrega' ? '■' : '□'} Entrega ${r.tipo === 'devolucao' ? '■' : '□'} Devolução</td></tr></table>
  ${ent ? `<p class="vsd-note">Referente à entrega nº ${ent.num} de ${fdt(ent.data)}. ${(r.novas || []).length ? `<b class="tbad">${r.novas.length} avaria(s) nova(s) em relação à entrega.</b>` : '<b class="tok">Nenhuma avaria nova em relação à entrega.</b>'}</p>` : ''}
  ${dev ? `<p class="vsd-note noprint">Devolvida em ${fdt(dev.data)} — <a onclick="vsDoc('${dev.id}')">ver vistoria de devolução nº ${dev.num}</a></p>` : ''}
  <p class="vsd-or"><b>Orientação:</b> OK = em boas condições; AV = apresenta avaria, dano ou desgaste; NA = não se aplica/não possui. Todo item marcado como AV está descrito no item 3.</p>
  <h3>2. CHECKLIST DE INSPEÇÃO FÍSICA</h3>
  <table class="vsd-ck">${VS_GROUPS.map(g => `<tr class="gh"><th>${g.l}. ${g.t}</th>${ent ? '<th>Entrega</th>' : ''}<th>OK</th><th>AV</th><th>NA</th></tr>${g.i.map((t, n) => { const k = g.l + (n + 1); return `<tr class="${(r.novas || []).includes(k) ? 'nova' : ''}"><td>${esc(t)}</td>${ent ? `<td class="c mut">${ent.itens[k] ? ent.itens[k].s : ''}</td>` : ''}<td class="c">${X(k, 'OK')}</td><td class="c">${X(k, 'AV')}</td><td class="c">${X(k, 'NA')}</td></tr>`; }).join('')}`).join('')}</table>
  <h3>3. REGISTRO DETALHADO DE AVARIAS, DANOS E DESGASTES</h3>
  <table class="vsd-av"><tr><th>Item / Local</th><th>Descrição detalhada da avaria</th><th>Fotos</th></tr>${avs.length ? avs.map((a, i) => `<tr><td>${i + 1}. ${esc(a.local)}${a.nova ? ' <b class="tbad">(nova)</b>' : ''}</td><td>${esc(a.desc)}</td><td><div class="gal mini">${a.media.map(m => mediaTag(m)).join('')}</div></td></tr>`).join('') : '<tr><td colspan="3" class="mut">Nenhuma avaria registrada.</td></tr>'}</table>
  <h3>4. OBSERVAÇÕES COMPLEMENTARES E PROVIDÊNCIAS</h3>
  <table class="vsd-info"><tr><td colspan="2"><b>Observações:</b> ${esc(r.obs || '—')}</td></tr>
  <tr><td colspan="2"><b>Providência necessária:</b> ${VS_PROV.map(p => `${r.prov.includes(p) ? '■' : '□'} ${p}`).join('&nbsp;&nbsp; ')}${r.osId && byId('os', r.osId) ? ` <span class="noprint">→ <a onclick="closeModal();go('os',{open:'${r.osId}'})">OS #${byId('os', r.osId).num}</a></span>` : ''}</td></tr>
  <tr><td><b>Responsável / prazo:</b> ${esc(r.respPrazo || '—')}</td><td><b>Próxima vistoria:</b> ${r.proxVistoria ? fdate(r.proxVistoria) : '—'}</td></tr></table>
  <h3>5. DECLARAÇÃO DE CIÊNCIA E VALIDAÇÃO</h3><p class="vsd-decl">${vsDeclText(r.tipo)}</p>
  <div class="vsd-sigs">${sig('1. COLABORADOR RESPONSÁVEL PELA VISTORIA', r.vist)}${sig('2. ' + T.who.toUpperCase().replace('QUEM ESTÁ ', 'QUEM ESTÁ '), r.terc, `<p>CPF: <b>${esc(r.terc.cpf)}</b></p>`)}</div>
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
  const L = db.vistorias.filter(v => (tp === 'todas' || (tp === 'campo' ? v.status === 'em_campo' : v.tipo === tp)) && (!q || [v.num, v.maquina, v.placa, v.cliente, v.osRM, v.terc.nome, v.terc.cpf, v.vist.nome].join(' ').toLowerCase().includes(q))).sort((a, b) => b.data.localeCompare(a.data));
  const per = db.vistorias.filter(v => inR(v.data, from, to)), novas = sum(per.filter(v => v.tipo === 'devolucao'), v => (v.novas || []).length);
  const draft = vsLoad();
  return {
    title: 'Vistorias de máquinas (entrega e devolução)',
    tools: `${periodSel()}<input class="sel search" placeholder="Buscar máquina, placa, cliente, CPF, OS…" value="${esc(p.q || '')}" onchange="setP('q',this.value)"><button class="btn ghost sm" onclick="vsNovo('devolucao')">📥 Nova devolução</button><button class="btn pri sm" onclick="vsNovo('entrega')">📤 Nova entrega</button>`,
    html: `${draft ? `<div class="hint warn" style="margin-bottom:12px">Você tem uma vistoria de ${VS_TIPO[draft.tipo].t.toLowerCase()} pela metade${draft.placa ? ' — ' + esc(draft.placa) : ''}. <a onclick="VS=null;go('vsform')">Continuar</a></div>` : ''}
    <div class="kpis">${kpi('📤', `Entregas (${state.period} dias)`, per.filter(v => v.tipo === 'entrega').length, '', 'info')}${kpi('📥', `Devoluções (${state.period} dias)`, per.filter(v => v.tipo === 'devolucao').length, '', 'ok')}${kpi('🚜', 'Máquinas em campo', vsAbertas().length, 'entregues e ainda não devolvidas', 'warn')}${kpi('⚠️', 'Avarias novas na devolução', novas, `nos últimos ${state.period} dias`, novas ? 'bad' : 'ok')}</div>
    <div class="chips">${[['todas', 'Todas'], ['entrega', 'Entregas'], ['devolucao', 'Devoluções'], ['campo', 'Em campo']].map(([k, t]) => `<button class="${tp === k ? 'act' : ''}" onclick="setP('tp','${k}')">${t}</button>`).join('')}</div>
    ${card('', L.length ? `<div class="tscroll"><table class="tbl"><thead><tr><th>Nº</th><th>Tipo</th><th>Data</th><th>Máquina</th><th>Cliente / OS</th><th>Retirou / devolveu</th><th>Vistoriador</th><th class="r">Avarias</th><th>Situação</th></tr></thead><tbody>${L.map(v => { const av = VS_KEYS.filter(x => v.itens[x.k] && v.itens[x.k].s === 'AV').length + (v.extras || []).filter(e => e.local || e.desc).length; return `<tr class="click" onclick="vsDoc('${v.id}')"><td>${v.num}</td><td>${badge(VS_TIPO[v.tipo].t, v.tipo === 'entrega' ? 'info' : 'ok')}</td><td>${fdt(v.data)}</td><td><b>${esc(v.placa)}</b><br><small class="mut">${esc(v.maquina)}</small></td><td>${esc(v.cliente || '—')}<br><small class="mut">${v.osRM ? 'OS ' + esc(v.osRM) : ''}</small></td><td>${esc(v.terc.nome)}<br><small class="mut">CPF ${esc(v.terc.cpf)}</small></td><td>${esc(v.vist.nome)}</td><td class="r">${av || '—'}${(v.novas || []).length ? `<br>${badge(v.novas.length + ' nova(s)', 'bad')}` : ''}</td><td>${v.tipo === 'entrega' ? (v.status === 'em_campo' ? badge('Em campo', 'warn') : badge('Devolvida', 'ok')) : badge('Concluída', 'ok')}</td></tr>`; }).join('')}</tbody></table></div>` : empty('Nenhuma vistoria registrada'))}`,
  };
}
function vsNovo(tipo) { const d = vsLoad(); if (d && !confirm(`Existe uma vistoria de ${VS_TIPO[d.tipo].t.toLowerCase()} pela metade. Descartar e começar outra?`)) { VS = d; return go('vsform'); } vsClear(); state.view = 'vsform'; vsNew(tipo); }
function pVsForm() { return { title: 'Vistoria de máquina', tools: `<button class="btn ghost sm" onclick="go('vistorias')">⬅ Lista de vistorias</button>`, html: vsView(), after: vsInitPads }; }

/* ---------- registro ---------- */
function ensureVistorias() { if (!db.vistorias) { db.vistorias = []; db.vsSeq = 1000; save(); } }
(function () {
  const at = NAV.findIndex(n => n.k === 'inspecoes') + 1;
  NAV.splice(at, 0, { k: 'vistorias', t: 'Vistorias de máquinas', i: '🚜', r: ['gestor', 'gerencial'] });
  PAGES.vistorias = pVistorias; PAGES.vsform = pVsForm;
  ICONS.vistorias = '<path d="M3 17h12V9H8l-3 4H3z"/><path d="M15 12h3l3 3v2h-6"/><circle cx="7" cy="18" r="2"/><circle cx="17" cy="18" r="2"/><path d="m9 5 2 2 4-4"/>';
})();
