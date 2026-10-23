/* ---------- estado do formulário ---------- */
let step=1, tipo=null, fotos={animal:null, boton:null, perdida:null, nacimiento:null, medic:null, enfermidade:null}, balanza=null, baston=null, balanzas=[], bastones=[], camiones=[], cotas=[], ubicacion=null;
const esMovimiento = () => usaBalanza(tipo) && !esPesaje(tipo);
let inc={just:{}, modo:'', manual:{}, hist:{}, hist_msg:'', hist_buscado:false}; // passo de inconformidades
let medBrincos=[''], medItems=[{nombre:'',dosis:'',unidad:''}], medBrincoAyudas=[]; // carga simples: N animais × M medicamentos
let enfAnimais=[''], tlAnimais=[''], repIatf=[{animal:'',touro:''}], repDg=[{animal:'',resultado:''}]; // listas de animais dos novos registros
let enfIds={}, tlIds={}, repIds={}, medIds={}; // nº digitado -> id do animal escolhido na lista (quando o nº é ambíguo)
let provManual=false, avisoFaltas=''; // procedência escolhida à mão (se não, sai da COTA); aviso de dados faltantes já mostrado
let medArchivo=null; // carga em massa de medicamentos: {nombre, filas:[{brinco,medicamento,dosis,unidad,...}], errores:[]}
const incVacio=()=>({just:{}, modo:'', manual:{}, hist:{}, hist_msg:'', hist_buscado:false});
const MAX_PRECINTO=3;
const fotosCamion=c=>Array.isArray(c.fotos)?c.fotos.filter(Boolean):(c.foto?[c.foto]:[]);
function esEntradaCamion(){ return tipo==='entrada'; }
function esExterno(){ return esEntradaCamion() && segVal('seg-proveniencia')==='externo'; }
function autoProveniencia(){ if(provManual || !esEntradaCamion()) return; let v='';
  for(const c of cotas){ const cp=(c.texto&&window.CotaParser)?window.CotaParser.parseCota(c.texto.trim()):null; const eo=cp&&cp.parse_ok?String(cp.establecimiento_origen||'').replace(/^0+/,''):''; if(eo){ v=(cfg.codigos_grupo||[]).map(x=>String(x).replace(/^0+/,'')).includes(eo)?(v||'empresa'):'externo'; } }
  if(v && v!==segVal('seg-proveniencia')){ setSeg($('seg-proveniencia'), v); renderCamiones(); } }
let formId=null;       // id do rascunho / registro em edição
let editing=null;      // wrapper original quando se edita um registro existente
let dirty=false;
/* Salvamento automático: toda mudança do formulário é gravada sozinha no telefone (a cada 2 s, ao sair e ao minimizar o app)
   e uma cópia sobe para a nuvem quando há sinal. As gravações do formulário passam por uma única fila para que
   um salvamento atrasado nunca pise o registro final. */
let colaGuardado=Promise.resolve(), autoOff=false, autoEnCurso=false;
function enCola(fn){ const p=colaGuardado.then(()=>fn()); colaGuardado=p.catch(()=>{}); return p; }
function formActivo(){ const f=document.getElementById('scr-form'); return !!(f&&f.classList.contains('active')); }
async function autoGuardar(){ if(autoOff||autoEnCurso||!dirty||!formActivo()) return; autoEnCurso=true; try{ await enCola(()=>saveDraft('auto')); }catch(e){ console.warn('autosave',e); } finally{ autoEnCurso=false; } }

/* ---------- arquivo da balança: só identificação e peso ---------- */
const norm = s => String(s||'').normalize('NFD').replace(/[̀-ͯ]/g,'').toUpperCase().replace(/\s+/g,' ').trim();
function splitLine(line, delim){ const out=[]; let cur='', q=false; for(let i=0;i<line.length;i++){ const ch=line[i]; if(q){ if(ch==='"'){ if(line[i+1]==='"'){ cur+='"'; i++; } else q=false; } else cur+=ch; } else { if(ch==='"') q=true; else if(ch===delim){ out.push(cur); cur=''; } else cur+=ch; } } out.push(cur); return out; }
function decodeText(buf){ try{ return new TextDecoder('utf-8',{fatal:true}).decode(buf); }catch(e){ return new TextDecoder('windows-1252').decode(buf); } }
const esIde = v => /^\d{8,20}$/.test(String(v||'').replace(/\s+/g,''));
const esPeso = v => { const n=Number(String(v||'').replace(',','.')); return v!=='' && !isNaN(n) && n>=1 && n<=3000; };
const esNroDoc = v => /^\d{5,20}$/.test(String(v||'').trim());
function parseBalanza(text, nombre){
  text=text.replace(/^﻿/,''); const lines=text.split(/\r\n|\n|\r/).filter(l=>l.trim().length);
  if(lines.length<1) throw new Error('O arquivo está vazio.');
  const head=lines[0]; const delim=[';',',','\t','|'].map(d=>({d,n:(head.match(new RegExp(d==='|'?'\\|':d,'g'))||[]).length})).sort((a,b)=>b.n-a.n)[0].d;
  const cols=splitLine(head,delim).map(s=>s.trim()); const ncols=cols.map(norm);
  // 1) pelo nome da coluna
  const idNames=['IDE','ID','EID','RFID','VID','TAG','CARAVANA','BOTON','BRINCO','IDENTIFICACION','IDENTIFICACAO','ID ANIMAL','ANIMAL ID','ELECTRONIC ID','EID (ELECTRONIC ID)'];
  let iIde=ncols.findIndex(c=>['IDE','EID','RFID','ELECTRONIC ID','EID (ELECTRONIC ID)','ID ELECTRONICO','ID ELETRONICO','IDENTIFICACION ELECTRONICA','IDENTIFICACAO ELETRONICA'].includes(c)); if(iIde<0) iIde=ncols.findIndex(c=>idNames.includes(c)); if(iIde<0) iIde=ncols.findIndex(c=>/\b(IDE|EID|RFID)\b/.test(c));
  let iPeso=ncols.findIndex(c=>['PESO','PESO (KG)','PESO KG','WEIGHT','WEIGHT (KG)','KG','LIVE WEIGHT','PESO VIVO'].includes(c)); if(iPeso<0) iPeso=ncols.findIndex(c=>/PESO|WEIGHT/.test(c) && !/ANT|PREV|GAN|DIF|PROM|MED/.test(c));
  let hasHeader = iIde>=0 || iPeso>=0 || !cols.some(esIde);
  // 2) pelo conteúdo (se o cabeçalho não ajuda ou não existe)
  const dataStart = hasHeader?1:0; const sample=lines.slice(dataStart, dataStart+40).map(l=>splitLine(l,delim).map(s=>s.trim()));
  const score=(fn)=>cols.map((_,i)=>sample.filter(f=>fn(f[i])).length);
  { const sc=score(esIde); const best=Math.max(...sc); if(iIde<0 || (best>0 && sc[iIde]*2<best)) { if(best>0) iIde=sc.indexOf(best); } }
  if(iPeso<0){ const sc=score(esPeso).map((n,i)=>i===iIde?-1:n); const best=Math.max(...sc); if(best>0) iPeso=sc.indexOf(best); }
  if(iIde<0) throw new Error('Não encontro uma coluna com identificações (brinco de 8 a 20 dígitos). Colunas: '+cols.filter(Boolean).join(', '));
  const EXTRAS={ raza:c=>c==='RAZA'||c==='RACA', sexo:c=>c==='SEXO', categoria:c=>c==='CATEGORIA', proveedor:c=>c==='PROVEEDOR'||c==='PROVEDOR'||c==='FORNECEDOR', nacimiento:c=>c==='NAC'||c==='NAC:'||c==='NACIMIENTO'||c==='NASCIMENTO'||c==='FECHA NAC'||c==='DATA NASC' }; const iExtra={}; Object.keys(EXTRAS).forEach(k=>{ const i=ncols.findIndex(EXTRAS[k]); if(i>=0 && i!==iIde && i!==iPeso) iExtra[k]=i; });
  const iCota=ncols.findIndex(c=>/\bCOTA\b/.test(c)&&!/ARCHIVO|ARQUIVO/.test(c)); let iGuia=ncols.findIndex(c=>/GUIA/.test(c)&&!/COMPRA|VENTA|VENDA|PROVEEDOR|FORNECEDOR/.test(c)); if(iGuia<0) iGuia=ncols.findIndex(c=>/GUIA/.test(c)); const iFecha=ncols.findIndex(c=>c==='FECHA'||c==='DATA'||c==='DATE');
  const animales=[], invalidos=[], duplicados=[], seen=new Set(); const cotas=new Map(), guias=new Map(), fechas=new Set(); const cuenta=(m,v)=>m.set(v,(m.get(v)||0)+1);
  for(let r=dataStart;r<lines.length;r++){
    const f=splitLine(lines[r],delim).map(s=>s.trim()); if(f.every(x=>!x)) continue;
    const rawIde=f[iIde]||''; const ide=rawIde.replace(/\s+/g,''); const pesoTxt=iPeso>=0?(f[iPeso]||'').replace(',','.'):''; const peso=pesoTxt===''?null:Number(pesoTxt);
    if(!esIde(ide)){ invalidos.push({fila:r+1, ide:rawIde}); continue; }
    if(iCota>=0&&esNroDoc(f[iCota])) cuenta(cotas,f[iCota].trim()); if(iGuia>=0&&esNroDoc(f[iGuia])) cuenta(guias,f[iGuia].trim()); if(iFecha>=0&&f[iFecha]) fechas.add(f[iFecha]);
    if(seen.has(ide)){ duplicados.push({fila:r+1, ide}); continue; } seen.add(ide);
    const an={ ide, peso_kg:(peso===null||isNaN(peso)||peso<=0)?null:peso }; Object.keys(iExtra).forEach(k=>{ const v=(f[iExtra[k]]||'').trim(); if(v) an[k]=v.slice(0,40); }); animales.push(an);
  }
  if(!animales.length) throw new Error('O arquivo não tem nenhuma identificação válida.');
  const pesos=animales.map(a=>a.peso_kg).filter(p=>p!==null);
  const unico=m=>{ if(m.size!==1) return null; return [...m.keys()][0]; };
  const sinPeso=animales.filter(a=>a.peso_kg===null).map(a=>a.ide);
  const avisos=[]; if(iPeso<0) avisos.push('O arquivo não tem coluna de peso: carregam-se só as identificações.'); else if(sinPeso.length) avisos.push(sinPeso.length+(sinPeso.length===1?' animal sem peso':' animais sem peso')+' no arquivo: '+sinPeso.slice(0,8).join(', ')+(sinPeso.length>8?' …':''));
  if(invalidos.length) avisos.push(invalidos.length+(invalidos.length===1?' linha sem identificação válida':' linhas sem identificação válida')+' (ignoradas).'); if(duplicados.length) avisos.push(duplicados.length+(duplicados.length===1?' identificação repetida':' identificações repetidas')+' (contam uma vez).');
  const nomCol=i=>(hasHeader&&cols[i])?cols[i]:('coluna '+(i+1));
  return { nombre, columna_ide:nomCol(iIde), columna_peso:iPeso>=0?nomCol(iPeso):null, filas:lines.length-dataStart, animales, invalidos, duplicados, ids_sin_peso:sinPeso, avisos,
    cota_archivo:unico(cotas), guia_archivo:unico(guias), fecha_pesaje:fechas.size===1?[...fechas][0]:null,
    peso_total_kg:pesos.length?+pesos.reduce((a,b)=>a+b,0).toFixed(1):null, peso_promedio_kg:pesos.length?+(pesos.reduce((a,b)=>a+b,0)/pesos.length).toFixed(1):null, sin_peso:animales.length-pesos.length };
}
function renderCsv(){
  const p=$('csv-panel'), kv=$('csv-kv'); if(!balanza){ p.classList.add('hidden'); $('csv-warn').classList.add('hidden'); return; }
  const rows=[['Arquivo'+(balanzas.length>1?'s':''),balanzas.length>1?balanzas.length+' arquivos consolidados por brinco e peso':balanza.nombre],['Colunas usadas','ID: '+balanza.columna_ide+' · Peso: '+(balanza.columna_peso||'não encontrada')],['Animais',balanza.animales.length+' com identificação válida'+(balanza.sin_peso?' ('+balanza.sin_peso+' sem peso)':'')],['Peso',balanza.peso_promedio_kg!==null?balanza.peso_promedio_kg+' kg de média · '+balanza.peso_total_kg+' kg no total':'—']];
  if(balanza.cota_archivo) rows.push(['COTA no arquivo',balanza.cota_archivo]); if(balanza.guia_archivo) rows.push(['Guia no arquivo',balanza.guia_archivo]); if(balanza.fecha_pesaje) rows.push(['Data no arquivo',balanza.fecha_pesaje]);
  const warn=$('csv-warn'); const av=balanza.avisos||[]; if(av.length){ warn.innerHTML=av.map(()=>'<div></div>').join(''); warn.querySelectorAll('div').forEach((d,i)=>d.textContent='⚠ '+av[i]); warn.classList.remove('hidden'); } else warn.classList.add('hidden');
  kv.innerHTML=''; rows.forEach(([k,v])=>{ kv.appendChild(el('dt',null,k)); kv.appendChild(el('dd',null,v)); });
  const dd=el('dd','mono', balanza.animales.slice(0,300).map(a=>a.ide+(a.peso_kg!==null?'  '+a.peso_kg+' kg':'  (sem peso)')+(IDX.porBrinco.get(soloDigitos(a.ide))?'  ← '+etiqAnimal(IDX.porBrinco.get(soloDigitos(a.ide))):'')).join('\n')+(balanza.animales.length>300?'\n…':'')); kv.appendChild(el('dt',null,'Lista')); kv.appendChild(dd);
  p.classList.remove('hidden');
}
/* Vários arquivos de balança consolidam-se por brinco (o último peso carregado manda se repete); vários de bastão, por brinco. */
const EXTRA_KEYS=['raza','sexo','categoria','proveedor','nacimiento'];
const conExtras=(o,a)=>{ EXTRA_KEYS.forEach(k=>{ if(a&&a[k]) o[k]=a[k]; }); return o; };
function consolidarLista(lista, conPeso){
  if(!lista.length) return null; const map=new Map(); let repesados=0, duplicadosEntre=0;
  lista.forEach(b=>b.animales.forEach(a=>{ const prev=map.get(a.ide); if(prev){ duplicadosEntre++; if(conPeso && a.peso_kg!==null && prev.peso_kg!==null && a.peso_kg!==prev.peso_kg) repesados++; if(conPeso && a.peso_kg!==null) prev.peso_kg=a.peso_kg; EXTRA_KEYS.forEach(k=>{ if(a[k]&&!prev[k]) prev[k]=a[k]; }); } else { const o={ide:a.ide, peso_kg:conPeso?a.peso_kg:null}; EXTRA_KEYS.forEach(k=>{ if(a[k]) o[k]=a[k]; }); map.set(a.ide,o); } }));
  const animales=[...map.values()]; const pesos=animales.map(a=>a.peso_kg).filter(p=>p!==null&&p!==undefined);
  const uni=k=>{ const v=new Set(lista.map(b=>b[k]).filter(Boolean)); return v.size===1?[...v][0]:null; };
  const sinPeso=animales.filter(a=>a.peso_kg===null).map(a=>a.ide);
  const avisos=[]; if(conPeso){ if(lista.every(b=>!b.columna_peso)) avisos.push('Os arquivos não têm coluna de peso: carregam-se só as identificações.'); else if(sinPeso.length) avisos.push(sinPeso.length+(sinPeso.length===1?' animal sem peso':' animais sem peso')+' nos arquivos: '+sinPeso.slice(0,8).join(', ')+(sinPeso.length>8?' …':'')); }
  const inv=lista.reduce((a,b)=>a+b.invalidos.length,0), dup=lista.reduce((a,b)=>a+b.duplicados.length,0)+duplicadosEntre;
  if(inv) avisos.push(inv+(inv===1?' linha sem identificação válida':' linhas sem identificação válida')+' (ignoradas).'); if(dup) avisos.push(dup+(dup===1?' identificação repetida':' identificações repetidas')+' (contam uma vez'+(repesados?'; '+repesados+' com peso diferente entre arquivos: vale o último carregado':'')+').');
  return { nombre:lista.map(b=>b.nombre).join(' + '), archivos:lista.map(b=>({nombre:b.nombre, animales:b.animales.length})), columna_ide:lista[0].columna_ide, columna_peso:conPeso?(lista.find(b=>b.columna_peso)||{}).columna_peso||null:null, filas:lista.reduce((a,b)=>a+b.filas,0), animales, invalidos:[], duplicados:[], ids_sin_peso:sinPeso, avisos,
    cota_archivo:uni('cota_archivo'), guia_archivo:uni('guia_archivo'), fecha_pesaje:uni('fecha_pesaje'), peso_total_kg:pesos.length?+pesos.reduce((a,b)=>a+b,0).toFixed(1):null, peso_promedio_kg:pesos.length?+(pesos.reduce((a,b)=>a+b,0)/pesos.length).toFixed(1):null, sin_peso:sinPeso.length };
}
function consolidar(){ balanza=consolidarLista(balanzas,true); baston=consolidarLista(bastones,false); }
function unionAnimales(){ // lista final de animais
  if(!balanza && !baston) return [];
  if(esMovimiento() && baston){ // em entradas/saídas valem SÓ os animais do bastão; a balança dá o peso (left join por brinco)
    const pesos=new Map(); if(balanza) balanza.animales.forEach(a=>{ pesos.set(a.ide,a); });
    return baston.animales.map(a=>{ const q=pesos.get(a.ide); const p=(q&&q.peso_kg!==null&&q.peso_kg!==undefined)?q.peso_kg:null; return conExtras({ide:a.ide, peso_kg:p, fuente:p!==null?'ambos':'baston'}, q||a); });
  }
  if(balanza) return balanza.animales.map(a=>conExtras({ide:a.ide, peso_kg:a.peso_kg, fuente:'bascula'},a));
  return baston.animales.map(a=>({ide:a.ide, peso_kg:null, fuente:'baston'}));
}
function conciliacion(){ if(!esMovimiento()||!balanza||!baston) return null; const lista=unionAnimales(); const conPeso=lista.filter(a=>a.peso_kg!==null).length; const sinPeso=lista.filter(a=>a.peso_kg===null).map(a=>a.ide); const sb=new Set(baston.animales.map(a=>a.ide)); const descartados=balanza.animales.filter(a=>!sb.has(a.ide)).length; const n=lista.length; return { baston:n, bascula:balanza.animales.length, con_peso:conPeso, sin_peso:sinPeso, descartados_bascula:descartados, porcentaje:n?Math.round(conPeso/n*1000)/10:0 }; }
function renderArchivos(cont, lista, quitar){ cont.innerHTML=''; lista.forEach((b,i)=>{ const ch=document.createElement('div'); ch.className='chip'; ch.innerHTML='<span></span><b></b><button type="button" title="Tirar">✕</button>'; ch.querySelector('span').textContent=b.nombre; ch.querySelector('b').textContent=b.animales.length+(b.animales.length===1?' animal':' animais'); ch.querySelector('button').addEventListener('click',()=>quitar(i)); cont.appendChild(ch); }); cont.classList.toggle('hidden',!lista.length); }
function renderBaston(){
  renderArchivos($('baston-files'), bastones, i=>{ bastones.splice(i,1); consolidar(); dirty=true; renderBaston(); refreshIds(); });
  renderArchivos($('csv-files'), balanzas, i=>{ balanzas.splice(i,1); consolidar(); dirty=true; renderCsv(); renderBaston(); refreshIds(); checkCotas(); });
  const p=$('baston-panel'), kv=$('baston-kv'); $('btn-quitar-baston').classList.toggle('hidden',bastones.length<2); $('btn-quitar-ids').classList.toggle('hidden',balanzas.length<2);
  if(!baston){ p.classList.add('hidden'); } else {
    const rows=[['Arquivo'+(bastones.length>1?'s':''),bastones.length>1?bastones.length+' arquivos consolidados por brinco':baston.nombre],['Coluna usada','ID: '+baston.columna_ide],['Animais lidos',String(baston.animales.length)]]; if(baston.fecha_pesaje) rows.push(['Data no arquivo',baston.fecha_pesaje]); (baston.avisos||[]).forEach(a=>rows.push(['Aviso',a]));
    kv.innerHTML=''; rows.forEach(([k,v])=>{ kv.appendChild(el('dt',null,k)); kv.appendChild(el('dd',null,v)); });
    kv.appendChild(el('dt',null,'Lista')); kv.appendChild(el('dd','mono', baston.animales.slice(0,300).map(a=>a.ide).join('\n')+(baston.animales.length>300?'\n…':''))); p.classList.remove('hidden'); }
  const c=conciliacion(); const cp=$('conc-panel'); if(!c){ cp.classList.add('hidden'); return; }
  const mx=Math.max(c.baston,1); $('bar-baston').style.width='100%'; $('bar-bascula').style.width=(c.con_peso/mx*100)+'%'; $('bar-ambos').style.width=(c.sin_peso.length/mx*100)+'%';
  $('n-baston').textContent=c.baston; $('n-bascula').textContent=c.con_peso; $('n-ambos').textContent=c.sin_peso.length;
  const pct=$('conc-pct'); pct.className='badge '+(c.porcentaje>=99.9?'ok':c.porcentaje>=90?'warn':'bad'); pct.textContent=c.porcentaje+'% dos animais do bastão têm peso'+(c.porcentaje>=99.9?' · todos pesados':'');
  const det=$('conc-detalle'); if(c.sin_peso.length){ det.textContent='⚠ Sem peso na balança ('+c.sin_peso.length+'): '+c.sin_peso.slice(0,12).join(', ')+(c.sin_peso.length>12?' …':''); det.classList.remove('hidden'); } else det.classList.add('hidden');
  cp.classList.remove('hidden');
}
function refreshIds(){
  const lista=unionAnimales(); const n=lista.length, q=parseInt($('f-cantidad').value,10);
  $('ids-count').textContent = n ? n+(n===1?' animal':' animais')+(esMovimiento()&&baston?' no bastão'+(balanza?' (pesos da balança)':''):balanza?' na balança':' no bastão') : 'Sem arquivo';
  const chk=$('ids-check'); chk.className='badge';
  if(!n){ chk.textContent=''; chk.className=''; return; }
  if(!isNaN(q)){ if(q===n){ chk.classList.add('ok'); chk.textContent='Bate com a quantidade contada'; } else { chk.classList.add('bad'); chk.textContent='Não bate: '+q+' contados, '+n+' no arquivo'; } }
  else { chk.textContent=''; chk.className=''; }
}
function cotaNro(s){ const p=window.CotaParser.parseCota(s); return p.nro_cota||null; }
function cotaLimpia(x){ return String(x||'').replace(/^0+/,''); }
const estNombre = c => { const k=String(c||'').trim(); return k||'—'; };
/* ----- caminhões (placa + fotos do lacre) e COTAs: listas dinâmicas ----- */
function renderCamiones(){
  const list=$('camiones-list'); list.innerHTML=''; const ext=esExterno(); $('wrap-proveniencia').style.display=esEntradaCamion()?'':'none';
  camiones.forEach((c,i)=>{ const b=document.createElement('div'); b.className='bloque'; const fts=fotosCamion(c);
    b.innerHTML='<div class="head"><span></span>'+(camiones.length>1?'<button class="btn small danger" type="button" data-del>✕ Tirar</button>':'')+'</div>'
      +'<label class="f"><span class="req">Placa do caminhão</span><input type="text" class="upper" data-chapa placeholder="ABC 123" autocomplete="off" autocapitalize="characters"></label>'
      +'<div class="photo"><span style="font-weight:600;font-size:15px;color:var(--ink-2)"'+(ext?'':' class="req"')+'>'+(ext?'Foto do caminhão (opcional) · até ':'Fotos do lacre · até ')+MAX_PRECINTO+'</span><div class="thumbs" data-thumbs></div><div class="row" data-btns><button class="btn" type="button" data-cam>📷 Câmera</button><button class="btn" type="button" data-gal>🖼 Galeria</button></div><span class="hint" data-hint>Que se leia bem o número do lacre. Se o caminhão traz mais de um lacre, tire uma foto de cada um.</span></div>';
    b.querySelector('.head span').textContent = camiones.length>1 ? 'Caminhão '+(i+1) : 'Caminhão';
    const inp=b.querySelector('[data-chapa]'); inp.value=c.chapa||''; inp.addEventListener('input',e=>{ const p=e.target.selectionStart; e.target.value=e.target.value.toUpperCase(); try{e.target.setSelectionRange(p,p);}catch(x){} camiones[i].chapa=e.target.value; dirty=true; });
    const tw=b.querySelector('[data-thumbs]'); fts.forEach((du,k)=>{ const th=document.createElement('div'); th.className='th'; th.innerHTML='<img alt="Lacre '+(k+1)+'"><button type="button" title="Tirar">✕</button>'; th.querySelector('img').src=du; th.querySelector('button').addEventListener('click',()=>{ const arr=fotosCamion(camiones[i]); arr.splice(k,1); camiones[i].fotos=arr; delete camiones[i].foto; dirty=true; renderCamiones(); }); tw.appendChild(th); });
    if(ext) b.querySelector('[data-hint]').textContent='Fornecedor externo: não se pede o lacre. Se puder, tire uma foto do caminhão com a placa à vista.';
    if(fts.length>=MAX_PRECINTO){ b.querySelector('[data-btns]').style.display='none'; b.querySelector('[data-hint]').textContent=MAX_PRECINTO+' fotos carregadas (máximo).'; }
    b.querySelector('[data-cam]').addEventListener('click',()=>{ precintoIdx=i; $('file-precinto').setAttribute('capture','environment'); $('file-precinto').removeAttribute('multiple'); $('file-precinto').click(); });
    b.querySelector('[data-gal]').addEventListener('click',()=>{ precintoIdx=i; $('file-precinto').removeAttribute('capture'); $('file-precinto').setAttribute('multiple',''); $('file-precinto').click(); });
    const del=b.querySelector('[data-del]'); if(del) del.addEventListener('click',()=>{ camiones.splice(i,1); dirty=true; renderCamiones(); });
    list.appendChild(b); });
}
function renderCotas(){
  autoProveniencia(); const list=$('cotas-list'); list.innerHTML='';
  cotas.forEach((c,i)=>{ const b=document.createElement('div'); b.className='bloque';
    b.innerHTML='<div class="head"><span></span>'+(cotas.length>1?'<button class="btn small danger" type="button" data-del>✕ Tirar</button>':'')+'</div>'
      +'<div class="row"><button class="btn" type="button" data-scan>▣ Escanear QR</button><button class="btn" type="button" data-foto>📷 Foto do QR</button><button class="btn" type="button" data-subir>📁 Subir imagem</button></div>'
      +'<div class="msg ok hidden" data-ok></div>'
      +'<input type="text" data-texto placeholder="Conteúdo do QR (leia com a câmera)" autocomplete="off" class="hidden">'
      +'<div class="msg bad hidden" data-fallo></div>'
      +'<div class="stack hidden" data-datos style="gap:8px"><span class="hint" data-datos-hint></span><div class="stack" style="gap:8px"><label class="f"><span class="req">Nº da guia</span><input type="text" data-mguia inputmode="numeric" placeholder="Ex.: 91125268" autocomplete="off"></label><label class="f"><span class="req">Nº da COTA</span><input type="text" data-mcota inputmode="numeric" placeholder="Ex.: 00101267000857" autocomplete="off"></label><label class="f"><span class="req">Animais na guia (quantidade declarada)</span><input type="number" data-mcant inputmode="numeric" min="1" step="1" placeholder="Ex.: 54" autocomplete="off"></label></div><button class="btn small hidden" type="button" data-reintentar>↻ Tentar ler o QR de novo</button></div>'
      +'<div class="photo"><span style="font-weight:600;font-size:15px;color:var(--ink-2)" class="req">Foto da primeira página da guia</span><img class="thumb" alt="Foto da guia"><div class="row"><button class="btn" type="button" data-gcam>📷 Câmera</button><button class="btn" type="button" data-ggal>🖼 Galeria</button></div></div>';
    b.querySelector('.head span').textContent = cotas.length>1 ? 'COTA '+(i+1) : 'COTA';
    const inp=b.querySelector('[data-texto]'); inp.value=c.texto||''; inp.addEventListener('input',e=>{ cotas[i].texto=e.target.value; dirty=true; renderCotaPanel(i); checkCotas(); });
    b.querySelector('[data-scan]').addEventListener('click',()=>openScanner(v=>{ setCota(i,v); toast('COTA lida'); }, ()=>falloQr(i,'A câmera não conseguiu ler o QR em 30 segundos.')));
    b.querySelector('[data-foto]').addEventListener('click',()=>{ cotaIdx=i; $('file-cota').setAttribute('capture','environment'); $('file-cota').click(); });
    b.querySelector('[data-subir]').addEventListener('click',()=>{ cotaIdx=i; $('file-cota').removeAttribute('capture'); $('file-cota').click(); });
    const man=c.manual||{}; const mg=b.querySelector('[data-mguia]'), mc=b.querySelector('[data-mcota]'), mq=b.querySelector('[data-mcant]'); mg.value=man.guia||''; mc.value=man.cota||''; mq.value=man.cantidad||'';
    const setMan=(k,v)=>{ if(mg.readOnly){ renderCotaPanel(i); return; } cotas[i].manual=Object.assign({},cotas[i].manual||{},{[k]:v}); dirty=true; renderCotaPanel(i); checkCotas(); refreshIds(); };
    mg.addEventListener('input',e=>setMan('guia',e.target.value.replace(/\D/g,''))); mc.addEventListener('input',e=>setMan('cota',e.target.value.replace(/\D/g,''))); mq.addEventListener('input',e=>setMan('cantidad',e.target.value.replace(/\D/g,'')));
    b.querySelector('[data-reintentar]').addEventListener('click',()=>{ cotas[i].fallo=false; cotas[i].manual=null; dirty=true; renderCotas(); checkCotas(); });
    const th=b.querySelector('.thumb'); if(c.foto){ th.src=c.foto; th.classList.add('has'); }
    b.querySelector('[data-gcam]').addEventListener('click',()=>{ guiaIdx=i; $('file-guia').setAttribute('capture','environment'); $('file-guia').click(); });
    b.querySelector('[data-ggal]').addEventListener('click',()=>{ guiaIdx=i; $('file-guia').removeAttribute('capture'); $('file-guia').click(); });
    const del=b.querySelector('[data-del]'); if(del) del.addEventListener('click',()=>{ cotas.splice(i,1); dirty=true; renderCotas(); checkCotas(); });
    list.appendChild(b); renderCotaPanel(i); });
}
let precintoIdx=0, cotaIdx=0, guiaIdx=0;
function cotaParsed(c){ const v=(c.texto||'').trim(); return v?window.CotaParser.parseCota(v):null; }
function renderCotaPanel(i){
  const b=$('cotas-list').children[i]; if(!b) return; const ok=b.querySelector('[data-ok]'); const ct=cotas[i]; const c=cotaParsed(ct);
  const fallo=b.querySelector('[data-fallo]'), datos=b.querySelector('[data-datos]'); const leido=!!(c&&c.parse_ok);
  fallo.classList.toggle('hidden', !(ct.fallo && !leido)); if(ct.fallo && !leido) fallo.textContent='⚠ '+(ct.fallo_msg||'Não foi possível ler o QR.')+' Pode tentar de novo (mais perto, sem reflexos, com o QR bem plano) ou digitar o nº da guia, o nº da COTA e a quantidade de animais da guia.';
  b.querySelector('[data-texto]').classList.toggle('hidden', !leido);
  { const mg=b.querySelector('[data-mguia]'), mc=b.querySelector('[data-mcota]'), mq=b.querySelector('[data-mcant]'); const lock=v=>[mg,mc,mq].forEach(x=>{ x.readOnly=v; x.classList.toggle('locked',v); x.tabIndex=v?-1:0; });
    if(leido){ datos.classList.remove('hidden'); lock(true); mg.value=c.nro_guia||''; mc.value=c.nro_cota||''; mq.value=c.total_declarado!=null?String(c.total_declarado):''; b.querySelector('[data-datos-hint]').textContent='🔒 Dados tomados do QR da COTA: não se editam.'; b.querySelector('[data-reintentar]').classList.add('hidden'); }
    else if(ct.fallo){ datos.classList.remove('hidden'); lock(false); const man=ct.manual||{}; if(mg.value!==(man.guia||'')) mg.value=man.guia||''; if(mc.value!==(man.cota||'')) mc.value=man.cota||''; if(mq.value!==(man.cantidad||'')) mq.value=man.cantidad||''; b.querySelector('[data-datos-hint]').textContent='Como o QR não pôde ser lido, digite os três dados (obrigatórios). A quantidade serve para comparar com a leitura do bastão.'; b.querySelector('[data-reintentar]').classList.remove('hidden'); }
    else { datos.classList.add('hidden'); lock(false); } }
  if(!c){ if(ct.manual && ct.manual.guia && ct.manual.cota && ct.manual.cantidad){ ok.className='msg warn'; ok.textContent='Digitado à mão (QR não lido): guia '+ct.manual.guia+' · COTA '+ct.manual.cota+' · '+ct.manual.cantidad+' animais.'; ok.classList.remove('hidden'); } else ok.classList.add('hidden'); return; }
  if(!c.parse_ok){ ok.className='msg warn'; ok.textContent= c.nro_cota ? 'COTA nº '+c.nro_cota+' (texto sem os demais dados do QR).' : 'Não reconheço o formato do QR: '+(cotas[i].texto||'').slice(0,60); ok.classList.remove('hidden'); return; }
  const rows=[['COTA nº',c.nro_cota],['Guia',c.nro_guia||'—'],['Emitida',c.fecha_emision?fmtDate(c.fecha_emision):'—'],['Origem',estNombre(c.establecimiento_origen)+(c.propietario_origen?' · prop. '+c.propietario_origen:'')],['Destino',estNombre(c.establecimiento_destino)+(c.propietario_destino?' · prop. '+c.propietario_destino:'')],['Finalidade',c.finalidad||'—'],['Declarados',c.animales_declarados.length?c.animales_declarados.map(x=>x.categoria+' '+x.cantidad).join(', ')+' = '+c.total_declarado:'—']];
  ok.className='msg ok'; ok.innerHTML='<b>QR da COTA lido</b><dl class="kv" style="margin-top:6px;font-size:14px">'+rows.map(()=>'<dt></dt><dd></dd>').join('')+'</dl>';
  ok.querySelectorAll('dt').forEach((dt,j)=>dt.textContent=rows[j][0]); ok.querySelectorAll('dd').forEach((dd,j)=>dd.textContent=rows[j][1]); ok.classList.remove('hidden');
}
function falloQr(i,msg){ if(!cotas[i]) return; cotas[i].fallo=true; cotas[i].fallo_msg=msg; dirty=true; renderCotaPanel(i); toast('Não foi possível ler o QR. Tente de novo ou digite guia e COTA.'); }
function setCota(i,v){ if(!cotas[i]) return; const nro=cotaNro(v); const rep=cotas.findIndex((c,j)=>j!==i && nro && cotaNro(c.texto)===nro); if(rep>=0){ toast('Essa COTA já está carregada (COTA '+(rep+1)+').'); return; } cotas[i].texto=v; cotas[i].fallo=false; cotas[i].manual=null; const b=$('cotas-list').children[i]; if(b) b.querySelector('[data-texto]').value=v; renderCotaPanel(i); checkCotas(); refreshIds(); dirty=true; }
function resumenCotas(){ // agregados de todas as COTAs carregadas
  const parsed=cotas.map(cotaParsed).filter(c=>c&&c.parse_ok).concat(cotas.map(cotaParsed).filter(c=>c&&!c.parse_ok)); const manuales=cotas.filter(c=>!cotaParsed(c) && c.manual && c.manual.guia && c.manual.cota); const nros=parsed.map(c=>c.nro_cota).filter(Boolean).concat(manuales.map(c=>c.manual.cota)); const guias=parsed.map(c=>c.nro_guia).filter(Boolean).concat(manuales.map(c=>c.manual.guia));
  const tot=parsed.filter(c=>c.total_declarado!==null&&c.total_declarado!==undefined).map(c=>c.total_declarado).concat(manuales.map(c=>parseInt(c.manual.cantidad,10)).filter(n=>!isNaN(n)&&n>0)); const total=tot.length?tot.reduce((a,b)=>a+b,0):null;
  return {parsed, nros, guias, total, completas:tot.length, cantidad:parsed.length+manuales.length};
}
function checkCotas(){ autoProveniencia(); const hint=$('cota-hint'); hint.style.color=''; hint.className='hint';
  const rc=resumenCotas(); if(!rc.parsed.length && !rc.nros.length){ hint.textContent='Aponte a câmera ao QR da COTA e espere o aviso. Com pouca luz, use “Foto do QR”. Se a carga tem várias guias, acrescente uma COTA por guia.'; return; }
  const msgs=[]; const q=parseInt($('f-cantidad').value,10); let bad=false, warn=false;
  if(balanza&&balanza.cota_archivo&&rc.nros.length){ const same=rc.nros.some(n=>cotaLimpia(n)===cotaLimpia(balanza.cota_archivo)); msgs.push(same?'A COTA do arquivo da balança ('+balanza.cota_archivo+') está entre as carregadas.':'ATENÇÃO: a COTA do arquivo da balança ('+balanza.cota_archivo+') não bate com nenhuma carregada ('+rc.nros.join(', ')+').'); if(!same) bad=true; }
  if(balanza&&balanza.guia_archivo&&rc.guias.length){ const same=rc.guias.some(g=>cotaLimpia(g)===cotaLimpia(balanza.guia_archivo)); if(!same){ msgs.push('ATENÇÃO: a guia do arquivo ('+balanza.guia_archivo+') não bate com nenhuma do QR ('+rc.guias.join(', ')+').'); bad=true; } }
  if(rc.total!==null&&!isNaN(q)){ const lbl=rc.cantidad>1?'as '+rc.cantidad+' COTAs declaram no total ':'a COTA declara '; if(rc.total===q) msgs.push('Os '+q+' contados batem com os declarados'+(rc.cantidad>1?' entre as '+rc.cantidad+' COTAs.':' na COTA.')); else { msgs.push('ATENÇÃO: '+lbl+rc.total+' animais e contaram-se '+q+'.'); warn=true; } }
  if(rc.total!==null&&esMovimiento()&&baston){ const nb=baston.animales.length; if(rc.total===nb) msgs.push('As '+nb+' identificações do bastão batem com os '+rc.total+' animais '+(rc.cantidad>1?'das guias.':'da guia.')); else { msgs.push('ATENÇÃO: '+(rc.cantidad>1?'as guias declaram ':'a guia declara ')+rc.total+' animais e o bastão leu '+nb+' (vai pedir justificativa).'); warn=true; } }
  hint.style.color = bad?'var(--bad)':warn?'var(--warn)':'var(--ok)'; hint.textContent = msgs.length?msgs.join(' '):(rc.nros.length>1?rc.nros.length+' COTAs carregadas.':'COTA carregada.')+(rc.parsed.length<rc.nros.length?' ('+(rc.nros.length-rc.parsed.length)+' à mão, sem dados do QR)':''); }
