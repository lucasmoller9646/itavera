(function(){
'use strict';
/* =====================================================================================
   Manejo e rastreabilidade · Fazenda Itaverá
   Duplicata do "Registro de manejo" (Rural Bioenergía / Ypoti v3.11) adaptada:
   - uma única fazenda (Itaverá), três registradores (Alejandro, Lucas, Yasmin)
   - base de animais embutida (anca + brinco) com busca em todos os campos de nº
   - novos registros: mortandade vivo/natimorto, nascimento, enfermidade, transferência de pasto,
     transferência entre lotes, protocolo reprodutivo (IATF / diagnóstico), pesagem, perda de brinco
   - módulos: vacinação e auditoria (purgatório), decisão de descarte, desmama, relatórios
   ===================================================================================== */
const APP_VERSION = 'Itaverá 1.6.0';
const ESQUEMA = 'manejo-itavera/1.0';
const ESTANCIA = 'Itaverá';
/* v1.5: usuários vêm da aba "usuarios" da planilha (back-office). Cada pessoa entra uma vez com o seu código pessoal;
   a sessão fica guardada no telefone (funciona sem sinal). Sem sessão: dá para preencher rascunhos, mas não salvar nem ver dados. */
const SESSAO_KEY='itavera.sessao';
function lerSessao(){ try{ const s=JSON.parse(localStorage.getItem(SESSAO_KEY)||'null'); return s&&s.token&&s.nome?s:null; }catch(e){ return null; } }
let SESSAO=lerSessao();
let RESPONDENTES = SESSAO?[SESSAO.nome]:['Sem login'];
function pode(mod){ if(!SESSAO) return false; const m=SESSAO.modulos||[]; return m.includes('todos')||m.includes(mod==='enfermidade'?'medicamento':mod); }
function api(o){ return JSON.stringify(Object.assign({}, o, SESSAO?{token:SESSAO.token, dispositivo:(typeof dispositivoId==='function'?dispositivoId():'')}:{})); }
const TIPO_LABEL = {entrada:'Entrada pasto', salida:'Saída de animais', mortalidad:'Mortandade', nacimiento:'Nascimento', enfermidade:'Enfermidade', medicamento:'Enfermidade e medicação', transf_pasto:'Transferência de pasto', transf_lote:'Transferência entre lotes', reprodutivo:'Protocolo reprodutivo', pesaje_simple:'Pesagem', perdida_boton:'Perda de brinco', auditoria:'Vacinação e auditoria', desmama:'Desmama', descarte:'Decisão de descarte', brincagem:'Brincagem SIAP'};
const TIPOS_FORM = ['entrada','salida','mortalidad','nacimiento','enfermidade','medicamento','transf_pasto','transf_lote','reprodutivo','pesaje_simple','perdida_boton'];
const CAUSAS_MUERTE = ['Abigeato','Acidente','Afogamento','Anemia','Atolado','Cobra','Carbúnculo','Debilitado','Desconhecida','Doença','Enroscado no arame','Fraqueza','Fratura','Hipotermia','Intoxicação','Onça','Lesão','Machucado','Morte súbita','Pneumonia','Parto / distocia','Raio','Tristeza parasitária','Outra'];
const CAUSAS_NATIMORTO = ['Aborto','Nasceu morto','Morreu no parto','Distocia (parto difícil)','Prematuro','Desconhecida','Outra'];
const ENF_TIPOS = ['Manco','Diarreia branca','Diarreia preta','Refugo','Outra'];
const RACAS = {NE:'Nelore', F1:'Simental (F1)', PO:'Simental PO', LE:'Leiteira'};
const UA_KG = 450; // 1 unidade animal = 450 kg
const LOGO_PDF_B64 = ''; // sem logo em PNG: o PDF leva o nome da fazenda em texto
const DEFAULT_MAIL = '';       // e-mail de destino (configure no app ou no servidor)
const DEFAULT_ENDPOINT = 'https://script.google.com/macros/s/AKfycbxru1pHALu_bVPoVP0vSBmRM4ornpbvzHwyPqfY-sWJ2Hpp_m7AlGI9lmh2g_6p9iRc/exec';   // servidor Apps Script da Itaverá (pode ser trocado sem reinstalar: config.json no GitHub)
// As senhas (4 números) ficam só no servidor: o app não as guarda nem leva seus hashes.

const $ = id => document.getElementById(id);
const pad = n => String(n).padStart(2,'0');
const todayISO = () => { const d=new Date(); return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate()); };
const fmtDate = iso => iso ? String(iso).slice(0,10).split('-').reverse().join('/') : '';
const fmtDT = iso => { try{ return new Date(iso).toLocaleString('pt-BR',{day:'2-digit',month:'2-digit',year:'2-digit',hour:'2-digit',minute:'2-digit'}); }catch(e){ return iso; } };
const uuid = () => (crypto.randomUUID ? crypto.randomUUID() : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g,c=>{const r=Math.random()*16|0;return (c==='x'?r:(r&3|8)).toString(16);}));
const slug = s => (s||'').normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[^A-Za-z0-9]+/g,'_').replace(/^_|_$/g,'');
const fmtBytes = b => b<1024? b+' B' : b<1048576 ? (b/1024).toFixed(0)+' KB' : (b/1048576).toFixed(1)+' MB';
const esCamion = t => t==='entrada'||t==='salida';
const esPesaje = t => t==='pesaje_simple';
const usaBalanza = t => esCamion(t)||esPesaje(t);
const UNIDADES_MED=['un.','L','ml','g','mg','µg'];
const PESO_FUENTE_LABEL = {bascula:'balança', historico:'último peso no banco de dados', manual:'escrito à mão', promedio:'média dos pesados'};
const recCamion = r => esCamion(r.tipo_evento) || !!(r.datos && r.datos.camiones && r.datos.camiones.length);
const MESES_PT=['jan','fev','mar','abr','mai','jun','jul','ago','set','out','nov','dez'];
const mesTxt = (y,m) => MESES_PT[(m||1)-1]+'/'+String(y).slice(2);
const anomesTxt = am => { const p=String(am||'').split('-'); return p.length>=2 ? mesTxt(p[0], +p[1]) : (am||''); };
const soloDigitos = s => String(s||'').replace(/\D/g,'');

/* ---------- sem zoom (pinça e duplo toque) em todo o app, menos no mapa de escolha do ponto ---------- */
const zonaZoomLivre = t => !!(t && t.closest && t.closest('#mapa-canvas'));
document.addEventListener('gesturestart', e=>{ if(!zonaZoomLivre(e.target)) e.preventDefault(); }, {passive:false});   // iOS Safari ignora user-scalable=no
document.addEventListener('gesturechange', e=>{ if(!zonaZoomLivre(e.target)) e.preventDefault(); }, {passive:false});
document.addEventListener('touchmove', e=>{ if(e.touches && e.touches.length>1 && !zonaZoomLivre(e.target)) e.preventDefault(); }, {passive:false});
document.addEventListener('dblclick', e=>{ if(!zonaZoomLivre(e.target) && !(e.target.closest && e.target.closest('#guia-svg-wrap'))) e.preventDefault(); }, {passive:false});

/* ---------- configuração (servidor e e-mail podem vir fixos no app) ---------- */
const CFG_KEY = 'itavera.config';
let cfg = {respondente:'', mail:DEFAULT_MAIL, endpoint:DEFAULT_ENDPOINT, mail_custom:false, endpoint_custom:false, tema:'escuro'}; // tema: escuro (padrão) · claro · sistema
function loadCfg(){ try{ const s=localStorage.getItem(CFG_KEY); if(s) cfg=Object.assign(cfg,JSON.parse(s)); }catch(e){}
  if(!cfg.endpoint_custom || !cfg.endpoint) cfg.endpoint=cfg.endpoint_remoto||DEFAULT_ENDPOINT; if(!cfg.mail_custom || !cfg.mail) cfg.mail=cfg.mail_remoto||DEFAULT_MAIL; }
function saveCfg(){ try{ localStorage.setItem(CFG_KEY, JSON.stringify(cfg)); }catch(e){} }
function aplicarTema(){ const t=cfg.tema||'escuro'; const root=document.documentElement; if(t==='sistema') delete root.dataset.theme; else root.dataset.theme = t==='claro' ? 'light' : 'dark';
  const escuro = t==='escuro' || (t==='sistema' && window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches); const m=document.querySelector('meta[name=theme-color]'); if(m) m.setAttribute('content', escuro?'#0C1710':'#04522B'); }

/* ---------- armazenamento local (IndexedDB): registros + base de animais ---------- */
let dbp = null;
function db(){
  if(dbp) return dbp;
  dbp = new Promise((res,rej)=>{
    if(!('indexedDB' in window)) return rej(new Error('Sem IndexedDB'));
    const r = indexedDB.open('manejo-itavera', 1);
    r.onupgradeneeded = e => { const d=e.target.result; if(!d.objectStoreNames.contains('registros')){ const st=d.createObjectStore('registros',{keyPath:'id'}); st.createIndex('estado','estado'); st.createIndex('creado_en','creado_en'); } if(!d.objectStoreNames.contains('base')) d.createObjectStore('base',{keyPath:'k'}); };
    r.onsuccess = e => res(e.target.result);
    r.onerror = e => rej(e.target.error);
  });
  return dbp;
}
async function dbPut(rec){ const d=await db(); return new Promise((res,rej)=>{ const t=d.transaction('registros','readwrite'); t.objectStore('registros').put(rec); t.oncomplete=()=>res(); t.onerror=e=>rej(e.target.error); }); }
async function dbGet(id){ const d=await db(); return new Promise((res,rej)=>{ const r=d.transaction('registros').objectStore('registros').get(id); r.onsuccess=()=>res(r.result); r.onerror=e=>rej(e.target.error); }); }
async function dbAll(){ const d=await db(); return new Promise((res,rej)=>{ const r=d.transaction('registros').objectStore('registros').getAll(); r.onsuccess=()=>res(r.result||[]); r.onerror=e=>rej(e.target.error); }); }
async function dbDel(id){ const d=await db(); return new Promise((res,rej)=>{ const t=d.transaction('registros','readwrite'); t.objectStore('registros').delete(id); t.oncomplete=()=>res(); t.onerror=e=>rej(e.target.error); }); }
async function dbClear(){ const d=await db(); return new Promise((res,rej)=>{ const t=d.transaction('registros','readwrite'); t.objectStore('registros').clear(); t.oncomplete=()=>res(); t.onerror=e=>rej(e.target.error); }); }
async function baseGet(k){ try{ const d=await db(); return await new Promise((res,rej)=>{ const r=d.transaction('base').objectStore('base').get(k); r.onsuccess=()=>res(r.result?r.result.v:null); r.onerror=e=>rej(e.target.error); }); }catch(e){ return null; } }
async function basePut(k,v){ try{ const d=await db(); await new Promise((res,rej)=>{ const t=d.transaction('base','readwrite'); t.objectStore('base').put({k,v}); t.oncomplete=()=>res(); t.onerror=e=>rej(e.target.error); }); }catch(e){ console.warn('base',e); } }
function logEntry(w, accion, detalle){ w.historial=w.historial||[]; w.historial.push({fecha:new Date().toISOString(), accion, version:w.version||1, detalle:detalle||null, app_version:APP_VERSION}); }

/* ---------- ui helpers ---------- */
let toastT;
function toast(msg){ const t=$('toast'); t.textContent=msg; t.classList.add('show'); clearTimeout(toastT); toastT=setTimeout(()=>t.classList.remove('show'),2800); }
const TITULOS={ 'scr-home':'Manejo e rastreabilidade', 'scr-form':'Novo registro', 'scr-done':'Registro salvo', 'scr-config':'Configuração', 'scr-animal':'Consultar animal', 'scr-auditoria':'Vacinação e auditoria', 'scr-descarte':'Decisão de descarte', 'scr-desmama':'Desmama', 'scr-relatorios':'Relatórios do gerente', 'scr-brincagem':'Brincagem SIAP', 'scr-guia':'Guia da Fazenda' };
function show(id){ document.querySelectorAll('.screen').forEach(s=>s.classList.toggle('active', s.id===id)); window.scrollTo(0,0); if(id!=='scr-auditoria'){ const pb=document.getElementById('purg-bar'); if(pb){ pb.classList.add('hidden'); document.body.classList.remove('purg-on'); } } $('actionbar').style.display = (id==='scr-form')?'block':'none'; $('hdr-title').textContent = TITULOS[id]||'Manejo e rastreabilidade'; $('btn-config').textContent = id==='scr-home' ? '⚙' : '⌂'; respFixar(id==='scr-home'); if(id==='scr-home' && typeof atualizacao!=='undefined' && atualizacao) setTimeout(()=>aplicarAtualizacao(false),400); }
function fillSelect(sel, opts, placeholder){ sel.innerHTML=''; if(placeholder){ const o=document.createElement('option'); o.value=''; o.textContent=placeholder; sel.appendChild(o);} opts.forEach(v=>{ const o=document.createElement('option'); o.value=v; o.textContent=v; sel.appendChild(o); }); }
function setSeg(seg, v){ seg.querySelectorAll('button').forEach(b=>b.classList.toggle('on', b.dataset.v===v)); seg.dataset.value=v||''; if(SEGS_RESP.includes(seg.id)) respNota(seg); }
/* Quem registra: definido em Configuração, não se pergunta mais — aparece só "Registra: Lucas · trocar" */
const SEGS_RESP=['seg-respondente','seg-aud-resp','seg-d-resp','seg-w-resp','seg-b-resp'];
function respNota(seg){ const lab=seg.closest('label.f')||seg.parentElement; if(!lab) return; let nota=lab.nextElementSibling; if(!nota||!nota.classList.contains('resp-fixo')){ nota=document.createElement('div'); nota.className='resp-fixo hidden'; lab.after(nota); }
  const fixo=RESPONDENTES.includes(cfg.respondente) && !lab.dataset.aberto && !!seg.dataset.value;
  lab.classList.toggle('hidden', fixo); nota.classList.toggle('hidden', !fixo);
  if(fixo){ nota.innerHTML='Registra: <b></b>'+(SESSAO?'':' <span class="hint">(sem login)</span>'); nota.querySelector('b').textContent=seg.dataset.value; } }
function respFixar(reabrir){ SEGS_RESP.forEach(id=>{ const seg=$(id); if(!seg) return; const lab=seg.closest('label.f')||seg.parentElement; if(reabrir && lab) delete lab.dataset.aberto; if(!seg.dataset.value && RESPONDENTES.includes(cfg.respondente)) setSeg(seg, cfg.respondente); else respNota(seg); }); }
function segVal(id){ return $(id).dataset.value||''; }
function updateNet(){ const p=$('netpill'); const on=navigator.onLine; p.textContent = on?'Com sinal':'Sem sinal'; p.classList.toggle('online',on); p.classList.toggle('offline',!on); }
window.addEventListener('online',()=>{updateNet(); syncPendientes();}); window.addEventListener('offline',updateNet);
const esc = s => String(s==null?'':s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
const el = (tag, cls, txt) => { const e=document.createElement(tag); if(cls) e.className=cls; if(txt!=null) e.textContent=txt; return e; };

/* =====================================================================================
   BASE DE ANIMAIS, LOTES E PASTOS
   Vem embutida no app (window.BASE_ITAVERA, gerada do Excel integrado) e pode ser atualizada do servidor.
   Em cima dela, os registros deste telefone vão corrigindo o estado de cada animal (lote, status, descarte, pesos…).
   ===================================================================================== */
let BASE = {versao:'', gerado_em:'', animais:[], lotes:[], pastos:[], racas:RACAS};
let IDX = {porId:new Map(), porBrinco:new Map(), porAnca:new Map(), digitos:[]}; // índices de busca
let BASE_LOCAL = {lotes:[], pastos:[], animais:{}, lotes_der:[], pasto_hist:[]}; // correções feitas neste telefone (lotes/pastos editados, lote atual dos animais, etc.)
function animalId(a){ return a.id || a.brinco || ''; }
function racaTxt(c){ return RACAS[c] || c || ''; }
function catSexo(a){ return a.sexo==='F'?'F':a.sexo==='M'?'M':''; }
function esVaca(a){ return a.cat==='Vaca'||a.cat==='Novilha'; }
function esBezerro(a){ return /^Bezerr/.test(a.cat||'') ; }
function etiqAnimal(a){ // "Vaca 2602" · "Bez. 242/26" · "Touro 08"
  if(!a) return '—';
  if(a.ano && a.anca) return (a.cat||'Bezerro')+' '+a.anca+'/'+String(a.ano).slice(2);
  if(a.anca) return (a.cat||'Animal')+' '+a.anca;
  if(a.brinco) return (a.cat||'Animal')+' …'+String(a.brinco).replace(/\s+/g,'').slice(-6);
  return a.cat||'Animal';
}
function brincoDe(a){ if(!a) return ''; const l=BASE_LOCAL.animais[animalId(a)]; return (l&&l.brinco)||a.brinco||''; }
function numPrincipal(a){ return a.anca ? (a.ano?a.anca+'/'+String(a.ano).slice(2):a.anca) : (brincoDe(a)||''); }
function brincoCurto(b){ const d=soloDigitos(b); return d.length>8 ? '…'+d.slice(-6) : (b||''); }
function loteNome(a){ const loc=BASE_LOCAL.animais[animalId(a)]; if(loc && loc.lote!==undefined) return loc.lote||''; if(a.l!=null && BASE.lotes[a.l]) return BASE.lotes[a.l].nome; return a.lote||''; }
function loteDe(nome){ return lotesTodos().find(l=>l.nome===nome)||null; }
function lotesTodos(){ // lotes da base + lotes derivados dos registros (transferências, auditorias) + edições feitas neste telefone, em ordem de tempo
  const m=new Map(); (BASE.lotes||[]).forEach(l=>m.set(l.nome,Object.assign({},l)));
  const ev=[].concat((BASE_LOCAL.lotes_der||[]), (BASE_LOCAL.lotes||[]));
  ev.sort((a,b)=>String(a.t||'').localeCompare(String(b.t||'')));
  ev.forEach(l=>{ if(l.apagado){ m.delete(l.nome); return; } const prev=m.get(l.nome)||{nome:l.nome}; const nv=Object.assign({},prev,l); if(l.pasto===undefined||l.pasto===null) nv.pasto=prev.pasto||''; delete nv.apagado; m.set(l.nome,nv); });
  return [...m.values()];
}
function pastosTodos(){ const m=new Map(); (BASE.pastos||[]).forEach(p=>m.set(p.nome,Object.assign({},p))); (BASE_LOCAL.pastos||[]).forEach(p=>{ if(p.apagado){ m.delete(p.nome); return; } m.set(p.nome,Object.assign(m.get(p.nome)||{},p)); }); lotesTodos().forEach(l=>{ if(l.pasto && !m.has(l.pasto)) m.set(l.pasto,{nome:l.pasto}); }); return [...m.values()]; }
function pastoDoLote(nome){ const l=loteDe(nome); return l?(l.pasto||''):''; }
function descItens(d){ d=d||{}; return d.itens&&d.itens.length ? d.itens : (d.animal ? [{animal:d.animal, decisao:d.decisao, motivo:d.motivo||null, obs:d.obs||null, resumo:d.resumo||null}] : []); }   // descarte: v1.4 várias vacas por registro
function cabecasLote(nome){ let n=0; BASE.animais.forEach(a=>{ if(loteNome(a)===nome && !animalFora(a)) n++; }); return n; }
/* lotes com CONTAGEM (estoque do capataz): a lotação usa a contagem por categoria; os animais identificados servem à auditoria */
const PESO_CONT={vaca:410, vaca_po:410, touro:700, novilha:330, femea_desmama:285, macho_desmama:315, macho_recria:340, bezerro:120};   // padrão sem pesagem (vaca 410 e macho desmamado 315: informados pela fazenda)
const CHAVE_CONT={Vaca:'vaca', Touro:'touro', Novilha:'novilha', 'Fêmea desmama':'femea_desmama', 'Macho desmama':'macho_desmama', 'Macho recria':'macho_recria'};
const NOME_CONT={vaca:'vacas', vaca_po:'vacas PO', touro:'touros', bezerro:'bezerros', novilha:'novilhas', femea_desmama:'fêmeas desmama', macho_desmama:'machos desmama', macho_recria:'machos recria'};
function contagemLote(l){ return l&&l.contagem&&Object.keys(l.contagem).length?l.contagem:null; }
function cabContagem(l){ const c=contagemLote(l); return c?Object.values(c).reduce((s,n)=>s+(+n||0),0):0; }
function pesoBezerro(l,data){ const nb=l&&l.bez_nasc; if(!nb) return PESO_CONT.bezerro; const a=new Date(nb[0]+'T12:00'), b=new Date(nb[1]+'T12:00'), d=new Date((data||todayISO())+'T12:00'); const fim=d<b?d:b; const meio=new Date((a.getTime()+Math.max(a.getTime(),fim.getTime()))/2); return Math.min(260, 35+0.74*Math.max(0,(d-meio)/864e5)); }
// peso médio por categoria dos animais identificados no lote que têm pesagem (recria projetada pelo GMD); sem pesagem → padrão
function pesosIdentificados(nome, data){ const m={}; BASE.animais.forEach(a=>{ if(loteNome(a)!==nome || animalFora(a) || !ultimoPeso(a)) return; let k=CHAVE_CONT[a.cat]; if(!k) return; if(k==='vaca' && (a.raca==='PO'||a.po)) k='vaca_po'; (m[k]=m[k]||[]).push(pesoEstimado(a,data)); }); return m; }
function uaContagem(l,data){ const c=contagemLote(l); if(!c) return null; const pi=pesosIdentificados(l.nome,data); let kg=0,cab=0; Object.keys(c).forEach(k=>{ const n=+c[k]||0; cab+=n; const p=pi[k]&&pi[k].length?pi[k].reduce((s,x)=>s+x,0)/pi[k].length:null; kg+=n*(k==='bezerro'?pesoBezerro(l,data):(p||PESO_CONT[k]||300)); }); return {ua:kg/UA_KG, cab, kg}; }
function cabLoteTotal(nome){ const l=loteDe(nome); return cabContagem(l)||cabecasLote(nome); }
function contagemTxt(l){ const c=contagemLote(l); return c?Object.keys(c).filter(k=>+c[k]).map(k=>c[k]+' '+(NOME_CONT[k]||k)).join(' · '):''; }
function loteSub(l){ const ni=cabecasLote(l.nome); return (l.pasto?'pasto '+l.pasto+' · ':'')+(contagemLote(l)?cabContagem(l)+' cab. (contagem '+fmtDate(l.data_contagem)+') · '+ni+' identificados':ni+' cab.')+(l.sugerido?' · sugerido':''); }
function animalFora(a){ const loc=BASE_LOCAL.animais[animalId(a)]||{}; const st=loc.st||a.st||''; return /^Morreu|^Saiu|^Vendid|^Descartad/i.test(st); }
function estadoAnimal(a){ const loc=BASE_LOCAL.animais[animalId(a)]||{}; return loc.st||a.st||'Vivo'; }
function indexar(){
  IDX={porId:new Map(), porBrinco:new Map(), porAnca:new Map(), digitos:[]};
  BASE.animais.forEach((a,i)=>{ const id=animalId(a); if(id) IDX.porId.set(id,a); if(a.brinco) IDX.porBrinco.set(soloDigitos(a.brinco),a); const brL=(BASE_LOCAL.animais[id]||{}).brinco; if(brL) IDX.porBrinco.set(soloDigitos(brL),a); if(a.anca){ const k=String(a.anca).replace(/^0+(?=\d)/,''); if(!IDX.porAnca.has(k)) IDX.porAnca.set(k,[]); IDX.porAnca.get(k).push(a); }
    IDX.digitos.push({a, anca:a.anca?String(a.anca).replace(/^0+(?=\d)/,''):'', brinco:soloDigitos(brL||a.brinco||'')}); });
}
function cargarBaseLocal(){ try{ BASE_LOCAL=Object.assign({lotes:[],pastos:[],animais:{},lotes_der:[],pasto_hist:[]}, JSON.parse(localStorage.getItem('itavera.base_local')||'{}')); }catch(e){} }
function guardarBaseLocal(){ try{ localStorage.setItem('itavera.base_local', JSON.stringify({lotes:BASE_LOCAL.lotes, pastos:BASE_LOCAL.pastos})); }catch(e){} } // só as edições manuais persistem; o resto se recalcula dos registros
function setAnimalLocal(id, cambios){ if(!id) return; BASE_LOCAL.animais[id]=Object.assign(BASE_LOCAL.animais[id]||{}, cambios, {t:new Date().toISOString()}); guardarBaseLocal(); }
function altaAnimal(o){ // animal novo (nº que não estava na base): entra na base local com o que se sabe
  const a=Object.assign({cat:'Animal', st:'Vivo', novo:true}, o); if(!a.id) a.id='NOVO:'+(a.brinco?soloDigitos(a.brinco):(a.anca||'')+'-'+Date.now().toString(36)); BASE.animais.push(a); indexar(); BASE_LOCAL.animais[a.id]=Object.assign(BASE_LOCAL.animais[a.id]||{}, {novo:a, t:new Date().toISOString()}); guardarBaseLocal(); return a; }
async function cargarBase(){
  cargarBaseLocal();
  let b=null; try{ b=await baseGet('base'); }catch(e){}
  const emb=window.BASE_ITAVERA||null;
  if(!b || (emb && String(emb.gerado_em||'')>String(b.gerado_em||'') && !b.servidor)) b=emb;
  BASE=Object.assign({versao:'',gerado_em:'',animais:[],lotes:[],pastos:[],racas:RACAS}, b||{});
  // animais criados neste telefone (novos) voltam para a base
  Object.keys(BASE_LOCAL.animais).forEach(id=>{ const n=BASE_LOCAL.animais[id].novo; if(n && !BASE.animais.some(a=>animalId(a)===id)) BASE.animais.push(n); });
  indexar();
}
function buscarAnimales(q, filtro){ // digita-se parte do nº: casa por anca (começo/igual) e por brinco (fim/contém)
  const d=soloDigitos(q); if(!d) return []; const da=d.replace(/^0+(?=\d)/,''); // anca compara-se sem zeros à esquerda ("08" = "8")
  const out=[];
  for(const it of IDX.digitos){ const a=it.a; if(filtro && !filtro(a)) continue; if(animalFora(a) && !(filtro&&filtro.incluirFora)) { /* mortos/saídos aparecem só se o nº bate exato */ if(it.anca!==da && !(it.brinco&&it.brinco.endsWith(d)&&d.length>=4)) continue; }
    let rank=99, campo='';
    if(it.anca){ if(it.anca===da){ rank=0; campo='anca'; } else if(it.anca.startsWith(da)){ rank=2; campo='anca'; } else if(da.length>=2 && it.anca.includes(da)){ rank=4; campo='anca'; } }
    if(it.brinco && d.length>=3){ const i=it.brinco.indexOf(d); if(i>=0){ const r = it.brinco===d?0 : it.brinco.endsWith(d)?1 : (d.length>=5?3:99); if(r<rank){ rank=r; campo='brinco'; } } }
    if(campo){ out.push({a, rank, campo}); } }
  out.sort((x,y)=>x.rank-y.rank || (y.a.ano||0)-(x.a.ano||0) || String(x.a.anca||'').length-String(y.a.anca||'').length || String(x.a.anca||'').localeCompare(String(y.a.anca||'')));
  return out.slice(0,12);
}
function animalPorNumero(q, filtro){ // resolve um nº digitado: devolve {a} se único, {varios:[...]} se ambíguo, null se não existe
  const d=soloDigitos(q); if(!d) return null;
  const ex=buscarAnimales(d, filtro).filter(x=>x.rank===0 || (x.campo==='brinco' && x.rank<=1 && d.length>=6));
  if(ex.length===1) return {a:ex[0].a}; if(ex.length>1) return {varios:ex.map(x=>x.a)}; return null;
}
function ultimoPeso(a){ const loc=BASE_LOCAL.animais[animalId(a)]||{}; const ps=(a.pesos||[]).concat(loc.pesos||[]); if(!ps.length) return null; const p=ps[ps.length-1]; return {rotulo:p[0], kg:p[1], fecha:p[2]||''}; }
function partosDe(a){ const loc=BASE_LOCAL.animais[animalId(a)]||{}; return (a.partos||[]).concat(loc.partos||[]); }
function filhosDe(a){ return partosDe(a).map(p=>IDX.porId.get(p[2])).filter(Boolean); }
function maeDe(a){ if(a.mae_id) return IDX.porId.get(a.mae_id)||null; if(a.mae){ const c=IDX.porAnca.get(String(a.mae).replace(/^0+(?=\d)/,''))||[]; const v=c.filter(x=>esVaca(x) && (!!x.po)===(!!a.po)); return v.length===1?v[0]:(c.length===1?c[0]:null); } return null; }
function fichaHtml(a, opc){ // ficha do animal: o "outro número" e tudo o que se sabe
  opc=opc||{}; if(!a) return '';
  const loc=BASE_LOCAL.animais[animalId(a)]||{}; const st=estadoAnimal(a); const fora=animalFora(a);
  const rows=[];
  rows.push(['Anca', a.anca ? (a.ano?a.anca+' <span class="sub">(bezerro de '+a.ano+')</span>':a.anca) : '<span class="sub">sem nº de anca na base</span>']);
  const brEf=loc.brinco||a.brinco; rows.push(['Brinco', brEf ? '<span class="mono">'+esc(brEf)+'</span>'+(loc.brinco&&a.brinco&&soloDigitos(loc.brinco)!==soloDigitos(a.brinco)?' <span class="sub">(antes '+esc(a.brinco)+')</span>':'') : '<span class="sub">sem brinco na base</span>']);
  rows.push(['Categoria', esc(a.cat||'—')+(a.po?' · Simental PO':'')+(a.sexo?' · '+(a.sexo==='F'?'fêmea':'macho'):'')]);
  if(a.raca) rows.push(['Raça', esc(racaTxt(a.raca))]);
  if(a.nasc) rows.push(['Nascimento', esc(/^\d{4}-\d{2}/.test(a.nasc)?anomesTxt(a.nasc):a.nasc)]);
  const lote=loteNome(a); rows.push(['Lote', lote ? esc(lote)+(pastoDoLote(lote)?' · pasto '+esc(pastoDoLote(lote)):'') : '<span class="sub">sem lote</span>']);
  if(a.mae||a.mae_id){ const m=maeDe(a); rows.push(['Mãe', m ? esc(etiqAnimal(m))+(m.brinco?' · <span class="mono">'+esc(brincoCurto(m.brinco))+'</span>':'') : esc(a.mae||'')+' <span class="sub">(não localizada na base)</span>']); }
  const up=ultimoPeso(a); if(up) rows.push(['Último peso', up.kg+' kg <span class="sub">'+esc(up.rotulo)+(up.fecha?' · '+fmtDate(up.fecha):'')+'</span>']);
  if(a.prenhe) rows.push(['Prenhez', esc(a.prenhe==='novilha'?'novilha prenhe (lista out/26)':/^\d/.test(a.prenhe)?'prenhe · parto previsto mês '+a.prenhe:a.prenhe)]);
  if(loc.dg) rows.push(['Diagnóstico', esc(loc.dg.resultado==='prenhe'?'PRENHE':'vazia')+' <span class="sub">'+fmtDate(loc.dg.fecha)+'</span>']);
  if(loc.iatf) rows.push(['IATF', esc(loc.iatf.touro||'')+' <span class="sub">'+fmtDate(loc.iatf.fecha)+'</span>']);
  if(loc.score) rows.push(['Score corporal', esc(String(loc.score.valor))+' <span class="sub">desmama '+fmtDate(loc.score.fecha)+'</span>']);
  if((loc.vacinas||[]).length) rows.push(['Vacinas', loc.vacinas.slice(-4).map(v=>esc(v.vacina)+' <span class="sub">'+fmtDate(v.fecha)+'</span>').join(' · ')]);
  if((loc.med||[]).length) rows.push(['Medicamentos', loc.med.slice(-4).map(v=>esc(v.txt)+' <span class="sub">'+fmtDate(v.fecha)+'</span>').join(' · ')]);
  const enf=(loc.enf||[]); if(enf.length) rows.push(['Enfermidades', enf.map(e=>esc(e.tipo)+' <span class="sub">'+fmtDate(e.fecha)+'</span>').join(' · ')]);
  if(a.desc||loc.desc) rows.push(['Descarte', esc(loc.desc?(loc.desc.decisao==='descartar'?'DESCARTAR · '+(loc.desc.motivo||''):'manter ('+fmtDate(loc.desc.fecha)+')'):'na lista de descarte: '+a.desc)]);
  if(a.n_ant) rows.push(['Nº anterior', esc(a.n_ant)]);
  if(a.origem) rows.push(['Origem', esc(a.origem)]);
  if(a.obs) rows.push(['Obs. da base', esc(a.obs)]);
  if(loc.obs) rows.push(['Obs. no app', esc(loc.obs)]);
  if(a.hist && Object.keys(a.hist).length) rows.push(['Partos anteriores', Object.keys(a.hist).sort().map(y=>'<span class="sub">'+y.slice(2)+':</span>'+esc(a.hist[y])).join(' · ')]);
  let partos=''; const ps=partosDe(a);
  if(ps.length){ partos='<div class="partos">'+ps.map(p=>{ const b=IDX.porId.get(p[2]); const morto=p[5]&&/Morreu/.test(p[5]); const up=b?ultimoPeso(b):null; return '<span class="'+(morto?'m':'')+'" title="'+esc(p[2])+'">'+mesTxt(p[0],p[1])+' · '+(b?esc(b.anca||p[2]):esc(p[2]))+' '+(p[3]||'')+' '+esc(racaTxt(p[4]))+(up?' · '+up.kg+' kg':'')+(morto?' ✝':'')+'</span>'; }).join('')+'</div>'; }
  const alertas=[]; if(a.dup) alertas.push('⚠ Há mais de uma vaca com o nº '+a.anca+' na base (RFID diferentes): confira pelo brinco.'); if(a.vs) alertas.push('⚠ Nº da mãe na folha: '+a.vs); if(a.conflito&&a.conflito.length) alertas.push('⚠ Nº escrito de formas diferentes nas listas: '+a.conflito.join(' / ')); if(a.checks) alertas.push('⚠ '+a.checks);
  if(fora) alertas.push('✝ Status: '+st);
  const cls='ficha'+(fora?' bad':(alertas.length?' warn':''));
  return '<div class="'+cls+'"><div class="ft"><b>'+esc(etiqAnimal(a))+'</b><span class="badge '+(fora?'bad':'ok')+'">'+esc(st)+'</span></div><dl>'+rows.map(r=>'<dt>'+r[0]+'</dt><dd>'+r[1]+'</dd>').join('')+'</dl>'+(opc.semPartos?'':partos)+(alertas.length?'<div class="alerta">'+alertas.join('<br>')+'</div>':'')+'</div>';
}
function sugAnimalHtml(x, d){ const a=x.a; const n=numPrincipal(a); const b=soloDigitos(brincoDe(a)); const marca=s=>{ const i=s.indexOf(d); return i<0?esc(s):esc(s.slice(0,i))+'<mark>'+esc(s.slice(i,i+d.length))+'</mark>'+esc(s.slice(i+d.length)); };
  const cat='<span class="cat'+(esBezerro(a)?' b':esVaca(a)?'':' o')+'">'+esc(a.cat||'')+(a.po?' PO':'')+'</span>';
  const extra=[]; if(a.raca) extra.push(racaTxt(a.raca)); const lote=loteNome(a); if(lote) extra.push(lote); const ps=partosDe(a); if(esVaca(a)) extra.push(ps.length?ps.length+' parto'+(ps.length>1?'s':'')+' ('+ps.slice(-2).map(p=>mesTxt(p[0],p[1])).join(', ')+')':'sem partos 25-26'); if(a.mae) extra.push('mãe '+a.mae); const up=ultimoPeso(a); if(up) extra.push(up.kg+' kg'); if(animalFora(a)) extra.push('✝ '+estadoAnimal(a));
  return cat+'<b>'+(x.campo==='anca'?marca(n):esc(n))+'</b>'+(b?' · <span class="mono" style="font-size:13px">'+(x.campo==='brinco'?marca(b):esc(b))+'</span>':'')+'<small>'+esc(extra.join(' · '))+'</small>';
}
/* Autocompletar de animal: ao digitar, lista os animais da base; ao escolher, guarda o id em inp.dataset.id e mostra a ficha.
   opc: {filtro, ficha (elemento onde pôr a ficha), estado (elemento de texto), alElegir(a|null), semFicha, permitirNovo} */
function animalAyuda(inp, box, opc){
  opc=opc||{}; const est=opc.estado||null; const fichaEl=opc.ficha||null;
  const pintarEstado=(txt,color)=>{ if(!est) return; est.textContent=txt||''; est.style.color=color||''; };
  const elegir=(a)=>{ inp.value=numPrincipal(a); inp.dataset.id=animalId(a); box.classList.add('hidden'); if(fichaEl){ fichaEl.innerHTML=fichaHtml(a); fichaEl.classList.remove('hidden'); } pintarEstado(a.brinco&&a.anca?'✓ Anca '+a.anca+' · brinco '+a.brinco:'✓ Na base', 'var(--ok)'); if(opc.alElegir) opc.alElegir(a); dirty=true; };
  const limpar=()=>{ inp.dataset.id=''; if(fichaEl){ fichaEl.classList.add('hidden'); fichaEl.innerHTML=''; } };
  const render=()=>{ const q=inp.value.trim(); const d=soloDigitos(q); if(!d){ box.classList.add('hidden'); limpar(); pintarEstado(''); if(opc.alElegir) opc.alElegir(null); return; }
    const r=buscarAnimales(d, opc.filtro); const ex=r.filter(x=>x.rank===0);
    if(ex.length===1 && d.replace(/^0+(?=\d)/,'')===String(ex[0].a.anca||'').replace(/^0+(?=\d)/,'') && !opc.semAuto){ /* nº de anca exato e único: escolhe sozinho mas deixa a lista aberta para trocar */ inp.dataset.id=animalId(ex[0].a); if(fichaEl){ fichaEl.innerHTML=fichaHtml(ex[0].a); fichaEl.classList.remove('hidden'); } pintarEstado('✓ '+etiqAnimal(ex[0].a)+(ex[0].a.brinco?' · brinco '+ex[0].a.brinco:''),'var(--ok)'); if(opc.alElegir) opc.alElegir(ex[0].a); }
    else { inp.dataset.id=''; if(fichaEl){ fichaEl.classList.add('hidden'); } if(opc.alElegir) opc.alElegir(null);
      if(!r.length) pintarEstado(opc.permitirNovo===false?'Não consta na base.':'Não consta na base: será cadastrado como animal novo com esse nº.', 'var(--warn)'); else if(ex.length>1) pintarEstado(ex.length+' animais com esse nº: escolha na lista (confira pelo brinco ou categoria).', 'var(--warn)'); else pintarEstado(r.length+(r.length===1?' animal encontrado — toque para escolher.':' animais encontrados — toque para escolher.'),''); }
    box.innerHTML=''; r.forEach(x=>{ const b=document.createElement('button'); b.type='button'; b.innerHTML=sugAnimalHtml(x,d); b.addEventListener('mousedown',e=>e.preventDefault()); b.addEventListener('click',()=>elegir(x.a)); box.appendChild(b); });
    box.classList.toggle('hidden', !r.length); };
  inp.addEventListener('input', render); inp.addEventListener('focus', ()=>{ if(inp.value.trim()) render(); });
  inp.addEventListener('blur', ()=>setTimeout(()=>box.classList.add('hidden'),150));
  inp.addEventListener('keydown', e=>{ if(e.key==='Enter'){ const first=box.querySelector('button'); if(first && !box.classList.contains('hidden')){ e.preventDefault(); first.click(); } } if(e.key==='Escape') box.classList.add('hidden'); });
  return { render, elegir, set:(id)=>{ const a=IDX.porId.get(id); if(a) elegir(a); else { inp.dataset.id=''; } }, animal:()=>IDX.porId.get(inp.dataset.id||'')||null };
}
/* Autocompletar de lote / pasto */
function listaAyuda(inp, box, fuente, opc){ // fuente: () => [{nome, sub}]
  opc=opc||{}; const render=()=>{ const q=norm(inp.value); const all=fuente(); const r=(q?all.filter(x=>norm(x.nome).includes(q)):all).slice(0,30); box.innerHTML=''; r.forEach(x=>{ const b=document.createElement('button'); b.type='button'; b.innerHTML='<b></b><small></small>'; b.querySelector('b').textContent=x.nome; b.querySelector('small').textContent=x.sub||''; b.addEventListener('mousedown',e=>e.preventDefault()); b.addEventListener('click',()=>{ inp.value=x.nome; box.classList.add('hidden'); dirty=true; if(opc.alElegir) opc.alElegir(x); inp.dispatchEvent(new Event('change')); }); box.appendChild(b); }); box.classList.toggle('hidden',!r.length); };
  inp.addEventListener('input', render); inp.addEventListener('focus', render); inp.addEventListener('blur', ()=>setTimeout(()=>box.classList.add('hidden'),150));
  inp.addEventListener('keydown', e=>{ if(e.key==='Escape') box.classList.add('hidden'); });
  return {render};
}
const fuenteLotes = () => lotesTodos().map(l=>({nome:l.nome, sub:loteSub(l), lote:l})).sort((a,b)=>a.nome.localeCompare(b.nome));
const fuentePastos = () => pastosTodos().map(p=>({nome:p.nome, sub:(p.ha?p.ha+' ha · ':'')+lotesTodos().filter(l=>l.pasto===p.nome).map(l=>l.nome).join(', '), pasto:p})).sort((a,b)=>a.nome.localeCompare(b.nome));
function loteAyuda(inp, box, opc){ return listaAyuda(inp, box, fuenteLotes, opc); }
function pastoAyuda(inp, box, opc){ return listaAyuda(inp, box, fuentePastos, opc); }
function asegurarLote(nome, pasto){ if(!nome) return; if(!loteDe(nome)){ BASE_LOCAL.lotes.push({nome, pasto:pasto||'', t:new Date().toISOString()}); guardarBaseLocal(); } else if(pasto){ setLotePasto(nome, pasto); } }
function setLotePasto(nome, pasto){ BASE_LOCAL.lotes.push({nome, pasto:pasto||'', t:new Date().toISOString()}); guardarBaseLocal(); }
/* pastos com polígono (do GeoPDF): em que pasto cai um ponto lat/lon */
function dentroAnel(lat,lon,anel){ let c=false; for(let i=0,j=anel.length-1;i<anel.length;j=i++){ const xi=anel[i][0], yi=anel[i][1], xj=anel[j][0], yj=anel[j][1]; if(((yi>lat)!==(yj>lat)) && (lon < (xj-xi)*(lat-yi)/(yj-yi)+xi)) c=!c; } return c; }
function pastoDoPonto(lat,lon){ if(lat==null||lon==null) return null; for(const p of (BASE.pastos||[])){ if(!p.pol) continue; if(p.pol.some(a=>dentroAnel(lat,lon,a)) && !(p.furos||[]).some(a=>dentroAnel(lat,lon,a))) return p; } return null; }
function dentroDaFazenda(lat,lon){ const per=BASE.perimetro; return per&&per.pol ? dentroAnel(lat,lon,per.pol) : null; }
function asegurarPasto(nome, ha){ if(!nome) return; const i=BASE_LOCAL.pastos.findIndex(p=>p.nome===nome); if(i<0 && !(BASE.pastos||[]).some(p=>p.nome===nome)) BASE_LOCAL.pastos.push({nome, ha:ha||null}); else if(ha){ if(i>=0) BASE_LOCAL.pastos[i].ha=ha; else BASE_LOCAL.pastos.push({nome, ha}); } guardarBaseLocal(); }
