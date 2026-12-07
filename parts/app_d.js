/* ---------- fotos (câmera ou galeria) ---------- */
function compressImage(file, maxSide, quality){
  return new Promise((res,rej)=>{
    const url=URL.createObjectURL(file); const img=new Image();
    img.onload=()=>{ let w=img.naturalWidth,h=img.naturalHeight; const s=Math.min(1,maxSide/Math.max(w,h)); w=Math.round(w*s); h=Math.round(h*s);
      const c=document.createElement('canvas'); const ctx=c.getContext('2d');
      if(w>h){ c.width=h; c.height=w; ctx.translate(0,w); ctx.rotate(-Math.PI/2); } else { c.width=w; c.height=h; } // paisagem -> retrato, girando no sentido anti-horário
      ctx.drawImage(img,0,0,w,h); URL.revokeObjectURL(url); res(c.toDataURL('image/jpeg',quality)); };
    img.onerror=()=>{ URL.revokeObjectURL(url); rej(new Error('Não foi possível ler a foto')); };
    img.src=url;
  });
}
document.querySelectorAll('[data-cam],[data-gal]').forEach(btn=>{ btn.addEventListener('click',()=>{ const key=btn.dataset.cam||btn.dataset.gal; const inp=$('file-'+key); if(!inp) return; if(btn.dataset.cam!==undefined) inp.setAttribute('capture','environment'); else inp.removeAttribute('capture'); inp.click(); }); });
FOTO_KEYS.forEach(key=>{ const f=$('file-'+key); if(!f) return; f.addEventListener('change', async e=>{ const fl=e.target.files[0]; if(!fl) return; try{ setFoto(key, await compressImage(fl,1280,0.72)); dirty=true; toast('Foto carregada'); }catch(err){ toast(err.message); } e.target.value=''; }); });

/* ---------- leitor de QR (próprio + BarcodeDetector se existir) ---------- */
let scanStream=null, scanTimer=null, scanBusy=false;
const scanCanvas=document.createElement('canvas');
function decodeCanvas(src, sw, sh, maxSide){
  const sc=Math.min(1, maxSide/Math.max(sw,sh)); const w=Math.max(1,Math.round(sw*sc)), h=Math.max(1,Math.round(sh*sc));
  scanCanvas.width=w; scanCanvas.height=h; const ctx=scanCanvas.getContext('2d',{willReadFrequently:true}); ctx.drawImage(src,0,0,w,h);
  const r=window.QRDecoder.decodeImageData(ctx.getImageData(0,0,w,h)); if(r) return r.text;
  if(sc<1){ const cw=Math.round(sw*0.6), ch=Math.round(sh*0.6), cx=Math.round(sw*0.2), cy=Math.round(sh*0.2); const sc2=Math.min(1, maxSide/Math.max(cw,ch)); const w2=Math.round(cw*sc2), h2=Math.round(ch*sc2); scanCanvas.width=w2; scanCanvas.height=h2; ctx.drawImage(src,cx,cy,cw,ch,0,0,w2,h2); const r2=window.QRDecoder.decodeImageData(ctx.getImageData(0,0,w2,h2)); if(r2) return r2.text; }
  return null;
}
let detector=null; try{ if('BarcodeDetector' in window) detector=new BarcodeDetector({formats:['qr_code']}); }catch(e){ detector=null; }
async function openScanner(onResult, onFail){
  const sc=$('scanner'); sc.classList.add('on'); $('scan-msg').textContent='Aponte ao código e mantenha-o dentro do quadro…';
  if(!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia){ closeScanner(); toast('Este navegador não permite usar a câmera aqui. Use “Foto do QR”.'); return; }
  try{
    scanStream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'},width:{ideal:1280},height:{ideal:720}},audio:false});
    const v=$('scan-video'); v.srcObject=scanStream; await v.play();
    try{ const track=scanStream.getVideoTracks()[0]; const caps=track.getCapabilities?track.getCapabilities():{}; if(caps.focusMode && caps.focusMode.includes('continuous')) track.applyConstraints({advanced:[{focusMode:'continuous'}]}).catch(()=>{}); }catch(e){}
    let frames=0; const scanInicio=Date.now();
    const tick=async()=>{ if(!scanStream) return; if(!scanBusy && v.readyState>=2 && v.videoWidth){ scanBusy=true; frames++; let val=null;
        try{ if(detector){ const codes=await detector.detect(v); if(codes && codes.length && codes[0].rawValue) val=codes[0].rawValue; } }catch(e){}
        if(!val){ try{ val=decodeCanvas(v, v.videoWidth, v.videoHeight, 800); }catch(e){} }
        scanBusy=false;
        if(val){ closeScanner(); if(navigator.vibrate) navigator.vibrate(80); onResult(val); return; }
        if(frames===40) $('scan-msg').textContent='Ainda não leio o código: chegue um pouco mais perto, evite reflexos e segure o telefone parado.';
        if(Date.now()-scanInicio>30000){ closeScanner(); if(onFail) onFail(); return; } }
      scanTimer=setTimeout(tick, 120); };
    scanTimer=setTimeout(tick, 200);
  }catch(e){ closeScanner(); toast('Não foi possível abrir a câmera ('+(e.name||e.message||e)+'). Use “Foto do QR”.'); }
}
function closeScanner(){ if(scanTimer) clearTimeout(scanTimer); scanTimer=null; scanBusy=false; if(scanStream){ scanStream.getTracks().forEach(t=>t.stop()); scanStream=null; } const v=$('scan-video'); v.pause(); v.srcObject=null; $('scanner').classList.remove('on'); }
function decodeFromFile(file){
  return new Promise((res,rej)=>{ const url=URL.createObjectURL(file); const img=new Image(); img.onload=async()=>{ let val=null;
      try{ if(detector){ const codes=await detector.detect(img); if(codes&&codes.length&&codes[0].rawValue) val=codes[0].rawValue; } }catch(e){}
      if(!val){ for(const side of [1000,1600,2400]){ try{ val=decodeCanvas(img, img.naturalWidth, img.naturalHeight, side); }catch(e){} if(val) break; } }
      URL.revokeObjectURL(url); res(val); };
    img.onerror=()=>{ URL.revokeObjectURL(url); rej(new Error('Não foi possível ler a foto')); }; img.src=url; });
}
$('scan-cancel').addEventListener('click',closeScanner);
$('file-precinto').addEventListener('change', async e=>{ const files=Array.from(e.target.files||[]); e.target.value=''; if(!files.length||!camiones[precintoIdx]) return; const arr=fotosCamion(camiones[precintoIdx]); let n=0; for(const f of files){ if(arr.length>=MAX_PRECINTO){ toast('Máximo '+MAX_PRECINTO+' fotos de lacre por caminhão.'); break; } try{ arr.push(await compressImage(f,1280,0.72)); n++; }catch(err){ toast(err.message); } } camiones[precintoIdx].fotos=arr; delete camiones[precintoIdx].foto; dirty=true; renderCamiones(); if(n) toast(n===1?'Foto carregada':n+' fotos carregadas'); });
$('btn-add-camion').addEventListener('click',()=>{ camiones.push({chapa:'',fotos:[]}); dirty=true; renderCamiones(); const last=$('camiones-list').lastElementChild; if(last){ last.scrollIntoView({block:'center'}); last.querySelector('[data-chapa]').focus(); } });
$('file-guia').addEventListener('change', async e=>{ const f=e.target.files[0]; if(!f) return; try{ const du=await compressImage(f,1400,0.75); if(cotas[guiaIdx]){ cotas[guiaIdx].foto=du; renderCotas(); } dirty=true; toast('Foto da guia carregada'); }catch(err){ toast(err.message); } e.target.value=''; });
$('btn-add-cota').addEventListener('click',()=>{ cotas.push({texto:'',foto:null}); dirty=true; renderCotas(); const last=$('cotas-list').lastElementChild; if(last) last.scrollIntoView({block:'center'}); });
$('btn-import-ids').addEventListener('click',()=>$('file-ids').click());
$('btn-quitar-ids').addEventListener('click',()=>{ balanzas=[]; consolidar(); dirty=true; renderCsv(); renderBaston(); refreshIds(); checkCotas(); });
$('btn-import-baston').addEventListener('click',()=>$('file-baston').click());
$('btn-quitar-baston').addEventListener('click',()=>{ bastones=[]; consolidar(); dirty=true; renderBaston(); refreshIds(); });
/* CSV/TXT de qualquer balança ou planilha Excel (.xlsx, primeira aba): converte-se a texto e lê-se igual */
async function leerTabla(f){ const buf=await f.arrayBuffer(); if(/\.xlsx$/i.test(f.name)||/spreadsheetml/.test(f.type||'')) return await window.XlsxLite.leerXlsx(buf); if(/\.xls$/i.test(f.name)) throw new Error('Formato .xls (Excel antigo) não suportado: salve a planilha como .xlsx ou CSV.'); return decodeText(buf); }
async function cargarArchivos(files, esBaston){ const err=$(esBaston?'baston-err':'csv-err'); const lista=esBaston?bastones:balanzas;
  for(const f of files){ try{ const b=parseBalanza(await leerTabla(f), f.name); const j=lista.findIndex(x=>x.nombre===b.nombre); if(j>=0){ toast('O arquivo '+f.name+' já estava carregado; foi substituído.'); lista.splice(j,1); } lista.push(b); err.classList.add('hidden'); dirty=true; toast(esBaston ? b.animales.length+' identificações do bastão carregadas ('+f.name+')' : b.animales.length+' animais carregados ('+f.name+')'+(b.sin_peso?' · '+b.sin_peso+' sem peso':'')); }catch(ex){ err.textContent=f.name+': '+ex.message; err.classList.remove('hidden'); } }
  consolidar(); renderCsv(); renderBaston(); refreshIds(); checkCotas(); }
$('file-baston').addEventListener('change',e=>{ const files=Array.from(e.target.files||[]); e.target.value=''; if(files.length) cargarArchivos(files,true); });
$('file-ids').addEventListener('change',e=>{ const files=Array.from(e.target.files||[]); e.target.value=''; if(files.length) cargarArchivos(files,false); });
$('f-cantidad').addEventListener('input',()=>{ refreshIds(); checkCotas(); dirty=true; });
$('file-cota').addEventListener('change',async e=>{ const f=e.target.files[0]; if(!f) return; e.target.value=''; toast('Lendo o QR da foto…'); try{ const v=await decodeFromFile(f); if(v) setCota(cotaIdx,v); else falloQr(cotaIdx,'Não foi possível ler o QR na imagem (pouca nitidez, reflexos ou QR muito pequeno).'); }catch(ex){ falloQr(cotaIdx,'Não foi possível abrir a imagem.'); } });
document.querySelectorAll('#scr-form input, #scr-form select, #scr-form textarea').forEach(e=>e.addEventListener('input',()=>{ dirty=true; }));

/* ---------- campos fixos de animal: mortandade, nascimento, perda de brinco ---------- */
const ayudaBotonOpc={ estado:$('boton-estado'), ficha:$('ficha-boton'), filtro:null }; ayudaBoton=animalAyuda($('f-boton'), $('boton-sugs'), ayudaBotonOpc); ayudaBoton.opc=ayudaBotonOpc;
ayudaMadre=animalAyuda($('f-madre'), $('madre-sugs'), { estado:$('madre-estado'), ficha:$('ficha-madre'), filtro:esVaca });
ayudaPerdida=animalAyuda($('f-perdida-boton'), $('perdida-sugs'), { estado:$('perdida-estado'), ficha:$('ficha-perdida') });
$('seg-muerte-tipo').querySelectorAll('button').forEach(b=>b.addEventListener('click',()=>{ setSeg($('seg-muerte-tipo'),b.dataset.v); renderMuerteTipo(); dirty=true; }));
$('seg-raca-cria').querySelectorAll('button').forEach(b=>b.addEventListener('click',()=>{ setSeg($('seg-raca-cria'),b.dataset.v); dirty=true; }));
$('f-cria-num').addEventListener('input',checarCriaNum); $('f-fecha').addEventListener('change',()=>{ if(tipo==='nacimiento') checarCriaNum(); });
$('seg-enf-tipo').querySelectorAll('button').forEach(b=>b.addEventListener('click',()=>{ setSeg($('seg-enf-tipo'),b.dataset.v); $('wrap-enf-outra').style.display=b.dataset.v==='Outra'?'flex':'none'; dirty=true; }));
$('seg-rep-tipo').querySelectorAll('button').forEach(b=>b.addEventListener('click',()=>{ setSeg($('seg-rep-tipo'),b.dataset.v); renderGroups(); renderRep(); dirty=true; }));
$('seg-respondente').querySelectorAll('button').forEach(b=>b.addEventListener('click',()=>{ setSeg($('seg-respondente'),b.dataset.v); dirty=true; }));
/* lote e pasto (grupo opcional) e transferências */
loteAyuda($('f-lote'), $('lote-sugs'), { alElegir:x=>{ if(x.lote&&x.lote.pasto&&!$('f-piquete').value) $('f-piquete').value=x.lote.pasto; } }); pastoAyuda($('f-piquete'), $('piquete-sugs'));
loteAyuda($('f-tp-lote'), $('tp-lote-sugs'), { alElegir:x=>{ const l=x.lote||{}; if(l.pasto) $('f-tp-origem').value=l.pasto; const n=cabLoteTotal(x.nome); if(n) $('f-tp-cabecas').value=String(n); const uc=uaContagem(l); if(uc&&uc.cab&&!$('f-tp-peso').value) $('f-tp-peso').value=String(Math.round(uc.kg/uc.cab)); $('tp-lote-estado').textContent=n?'✓ Lote com '+n+(contagemLote(l)?' cabeças (contagem de '+fmtDate(l.data_contagem)+': '+contagemTxt(l)+')':' animais na base')+(l.pasto?' · hoje no pasto '+l.pasto:' · sem pasto registrado'):'Lote sem animais na base (a composição vem da auditoria).'; $('tp-lote-estado').style.color=n?'var(--ok)':'var(--warn)'; } });
$('f-tp-lote').addEventListener('input',()=>{ const l=loteDe($('f-tp-lote').value.trim()); $('tp-lote-estado').textContent = l ? '' : ($('f-tp-lote').value.trim()?'Lote novo: será criado ao salvar.':''); $('tp-lote-estado').style.color='var(--warn)'; });
pastoAyuda($('f-tp-origem'), $('tp-origem-sugs')); pastoAyuda($('f-tp-destino'), $('tp-destino-sugs'));
loteAyuda($('f-tl-origem'), $('tl-origem-sugs')); loteAyuda($('f-tl-destino'), $('tl-destino-sugs'), { alElegir:x=>{ $('tl-destino-estado').textContent='✓ '+cabecasLote(x.nome)+' animais hoje nesse lote'+(x.lote&&x.lote.pasto?' · pasto '+x.lote.pasto:''); $('tl-destino-estado').style.color='var(--ok)'; } });
$('f-tl-destino').addEventListener('input',()=>{ const v=$('f-tl-destino').value.trim(); if(!loteDe(v)){ $('tl-destino-estado').textContent=v?'Lote novo: será criado ao salvar.':''; $('tl-destino-estado').style.color='var(--warn)'; } });

/* ---------- linhas de animal (enfermidade, transferência entre lotes, IATF, diagnóstico, medicamento) ---------- */
/* Cada linha: campo de nº com autocompletar + mini ficha. arr é a lista do estado; get/set leem e escrevem o nº; ids é o mapa nº -> id escolhido. */
function filaAnimal(cont, arr, i, opc){
  const f=document.createElement('div'); f.className='an-fila';
  f.innerHTML='<label class="f"><input type="text" data-nro inputmode="numeric" autocomplete="off"><div class="sugs hidden" data-sugs></div><div class="mini" data-mini></div></label>'+(opc.extra?'<div class="f" style="flex:1" data-extra></div>':'')+(arr.length>1?'<button class="btn small danger" type="button" data-del title="Tirar">✕</button>':'');
  const inp=f.querySelector('[data-nro]'); const get=()=>opc.get(arr[i]); inp.value=get()||''; inp.placeholder=arr.length>1?(opc.placeholder||'Nº')+' '+(i+1):(opc.placeholder||'Nº de anca ou brinco'); inp.setAttribute('aria-label',(opc.placeholder||'Animal')+' '+(i+1));
  const mini=f.querySelector('[data-mini]');
  const pintar=a=>{ if(!a){ const v=inp.value.trim(); if(!v){ mini.textContent=''; mini.className='mini'; return; } const r=animalPorNumero(v, opc.filtro); if(r&&r.varios){ mini.textContent='⚠ '+r.varios.length+' animais com esse nº: escolha na lista.'; mini.className='mini bad'; } else { mini.textContent='Não consta na base: entra como animal novo.'; mini.className='mini bad'; } if(opc.alCambiar) opc.alCambiar(null,i); return; }
    const lote=loteNome(a); mini.textContent='✓ '+etiqAnimal(a)+(a.brinco?' · brinco '+brincoCurto(a.brinco):'')+(a.raca?' · '+racaTxt(a.raca):'')+(lote?' · lote '+lote:'')+(animalFora(a)?' · ✝ '+estadoAnimal(a):''); mini.className='mini'+(animalFora(a)?' bad':' ok'); if(opc.alCambiar) opc.alCambiar(a,i); };
  const ay=animalAyuda(inp, f.querySelector('[data-sugs]'), { filtro:opc.filtro, semAuto:false, alElegir:a=>{ opc.set(arr,i,inp.value); if(a){ opc.ids[inp.value.trim()]=animalId(a); } else { delete opc.ids[inp.value.trim()]; } pintar(a); if(opc.resumen) opc.resumen(); } });
  inp.addEventListener('input',()=>{ opc.set(arr,i,inp.value); dirty=true; if(opc.resumen) opc.resumen(); });
  inp.addEventListener('keydown',e=>{ if(e.key==='Enter' && !f.querySelector('[data-sugs] button')){ e.preventDefault(); const sig=cont.querySelectorAll('[data-nro]')[i+1]; if(sig) sig.focus(); else if(opc.alEnter) opc.alEnter(i); } });
  // estado inicial (rascunho reaberto): resolve o nº como está
  { const v=inp.value.trim(); if(v){ const idSel=opc.ids[v]; const a=idSel?IDX.porId.get(idSel):null; if(a){ inp.dataset.id=animalId(a); pintar(a); } else { const r=animalPorNumero(v, opc.filtro); if(r&&r.a){ inp.dataset.id=animalId(r.a); pintar(r.a); } else pintar(null); } } }
  if(opc.extra) opc.extra(f.querySelector('[data-extra]'), i);
  const del=f.querySelector('[data-del]'); if(del) del.addEventListener('click',()=>{ arr.splice(i,1); dirty=true; opc.rerender(); });
  cont.appendChild(f); return f;
}
function renderEnf(){ const c=$('enf-animais-list'); c.innerHTML=''; enfAnimais.forEach((v,i)=>filaAnimal(c, enfAnimais, i, { get:x=>x, set:(a,i,v)=>{ a[i]=v; }, ids:enfIds, placeholder:'Animal', rerender:renderEnf, alEnter:()=>$('btn-add-enf').click() })); }
$('btn-add-enf').addEventListener('click',()=>{ enfAnimais.push(''); dirty=true; renderEnf(); const l=$('enf-animais-list').querySelectorAll('[data-nro]'); const last=l[l.length-1]; if(last){ last.scrollIntoView({block:'center'}); last.focus(); } });
function renderTl(){ const c=$('tl-animais-list'); c.innerHTML=''; tlAnimais.forEach((v,i)=>filaAnimal(c, tlAnimais, i, { get:x=>x, set:(a,i,v)=>{ a[i]=v; }, ids:tlIds, placeholder:'Animal', rerender:renderTl, alEnter:()=>$('btn-add-tl').click(), alCambiar:(a)=>{ if(a && !$('f-tl-origem').value.trim()){ const l=loteNome(a); if(l) $('f-tl-origem').value=l; } } })); }
$('btn-add-tl').addEventListener('click',()=>{ tlAnimais.push(''); dirty=true; renderTl(); const l=$('tl-animais-list').querySelectorAll('[data-nro]'); const last=l[l.length-1]; if(last){ last.scrollIntoView({block:'center'}); last.focus(); } });
function renderRepResumen(){ const e=$('rep-resumen'); const rt=segVal('seg-rep-tipo'); if(rt==='iatf'){ const n=repIatf.filter(x=>(x.animal||'').trim()).length; const t=[...new Set(repIatf.map(x=>(x.touro||'').trim()).filter(Boolean))]; if(n){ e.textContent=n+(n===1?' vaca':' vacas')+' · touro'+(t.length>1?'s':'')+': '+(t.join(', ')||'—'); e.classList.remove('hidden'); } else e.classList.add('hidden'); } else if(rt==='diagnostico'){ const f=repDg.filter(x=>(x.animal||'').trim()); const p=f.filter(x=>x.resultado==='prenhe').length, v=f.filter(x=>x.resultado==='vazia').length; if(f.length){ e.textContent=f.length+(f.length===1?' vaca':' vacas')+' · '+p+' prenhe(s) · '+v+' vazia(s)'+(f.length-p-v?' · '+(f.length-p-v)+' sem resultado':''); e.classList.remove('hidden'); } else e.classList.add('hidden'); } else e.classList.add('hidden'); }
function renderRep(){
  const ci=$('rep-iatf-list'); ci.innerHTML='';
  repIatf.forEach((x,i)=>filaAnimal(ci, repIatf, i, { get:x=>x.animal, set:(a,i,v)=>{ a[i].animal=v; }, ids:repIds, filtro:esVaca, placeholder:'Vaca', rerender:renderRep, resumen:renderRepResumen, alEnter:()=>{ const t=ci.querySelectorAll('[data-touro]')[i]; if(t) t.focus(); },
    extra:(cont,i)=>{ cont.innerHTML='<input type="text" data-touro placeholder="Nome do touro" autocomplete="off" list="touros-dl"><div class="row" style="margin-top:4px"><button class="btn small" type="button" data-rep title="Abre a próxima linha com o mesmo touro">⧉ Replicar</button></div>'; const t=cont.querySelector('[data-touro]'); t.value=repIatf[i].touro||''; t.addEventListener('input',()=>{ repIatf[i].touro=t.value; dirty=true; renderRepResumen(); }); t.addEventListener('keydown',e=>{ if(e.key==='Enter'){ e.preventDefault(); cont.querySelector('[data-rep]').click(); } });
      cont.querySelector('[data-rep]').addEventListener('click',()=>{ repIatf.splice(i+1,0,{animal:'',touro:repIatf[i].touro||''}); dirty=true; renderRep(); const l=ci.querySelectorAll('[data-nro]'); const nx=l[i+1]; if(nx){ nx.scrollIntoView({block:'center'}); nx.focus(); } }); } }));
  const cd=$('rep-dg-list'); cd.innerHTML='';
  repDg.forEach((x,i)=>filaAnimal(cd, repDg, i, { get:x=>x.animal, set:(a,i,v)=>{ a[i].animal=v; }, ids:repIds, filtro:esVaca, placeholder:'Vaca', rerender:renderRep, resumen:renderRepResumen, alEnter:()=>$('btn-add-dg').click(),
    extra:(cont,i)=>{ cont.innerHTML='<div class="seg" data-seg><button type="button" data-v="prenhe">Prenhe</button><button type="button" data-v="vazia">Vazia</button></div>'; const seg=cont.querySelector('[data-seg]'); setSeg(seg, repDg[i].resultado||''); seg.querySelectorAll('button').forEach(b=>b.addEventListener('click',()=>{ repDg[i].resultado=b.dataset.v; setSeg(seg,b.dataset.v); dirty=true; renderRepResumen(); if(i===repDg.length-1 && (repDg[i].animal||'').trim()){ $('btn-add-dg').click(); } })); } }));
  // lista de touros já usados (sugestão no campo)
  let dl=$('touros-dl'); if(!dl){ dl=document.createElement('datalist'); dl.id='touros-dl'; document.body.appendChild(dl); } dl.innerHTML=''; (tourosConhecidos()).forEach(t=>{ const o=document.createElement('option'); o.value=t; dl.appendChild(o); });
  renderRepResumen();
}
function tourosConhecidos(){ const s=new Set(); try{ (JSON.parse(localStorage.getItem('itavera.touros')||'[]')).forEach(t=>s.add(t)); }catch(e){} repIatf.forEach(x=>{ if((x.touro||'').trim()) s.add(x.touro.trim()); }); return [...s].sort(); }
function recordarTouros(lista){ try{ const s=new Set(JSON.parse(localStorage.getItem('itavera.touros')||'[]')); lista.forEach(t=>{ if(t) s.add(t); }); localStorage.setItem('itavera.touros', JSON.stringify([...s].slice(-60))); }catch(e){} }
$('btn-add-iatf').addEventListener('click',()=>{ const ult=repIatf[repIatf.length-1]; repIatf.push({animal:'',touro:(ult&&ult.touro)||''}); dirty=true; renderRep(); const l=$('rep-iatf-list').querySelectorAll('[data-nro]'); const last=l[l.length-1]; if(last){ last.scrollIntoView({block:'center'}); last.focus(); } });
$('btn-add-dg').addEventListener('click',()=>{ repDg.push({animal:'',resultado:''}); dirty=true; renderRep(); const l=$('rep-dg-list').querySelectorAll('[data-nro]'); const last=l[l.length-1]; if(last){ last.scrollIntoView({block:'center'}); last.focus(); } });

/* ---------- aplicação de medicamento: lista do depósito, carga simples e em massa ---------- */
const medNorm=s=>norm(s).replace(/[^A-Z0-9 ]+/g,' ').replace(/\s+/g,' ').trim();
function medBuscar(q){ const toks=medNorm(q).split(' ').filter(Boolean); if(!toks.length) return []; return (window.MEDICAMENTOS||[]).filter(it=>{ const n=medNorm(it.n); return toks.every(t=>n.includes(t)); }).slice(0,12); }
function medEnLista(nombre){ const n=medNorm(nombre); if(!n) return null; return (window.MEDICAMENTOS||[]).find(it=>medNorm(it.n)===n)||null; }
const MED_HINT='Comece a escrever: filtra-se a lista do depósito. Se não está na lista, escreva o nome completo.';
function medEstadoEl(inp, est){ const v=inp.value.trim(); if(!v){ est.textContent=MED_HINT; est.style.color=''; return; } const it=medEnLista(v); if(it){ est.textContent='✓ Na lista do depósito ('+it.c+').'; est.style.color='var(--ok)'; } else { const n=medBuscar(v).length; est.textContent= n ? n+(n===1?' coincidência na lista: toque para escolher, ou siga escrevendo se é outro produto.':' coincidências na lista: toque numa para escolher, ou siga escrevendo se é outro produto.') : 'Não está na lista do depósito: fica como você escreveu.'; est.style.color= n ? '' : 'var(--warn)'; } }
function medAyudaEl(inp, box, est, alCambiar, alElegir){
  const sugs=()=>{ const v=inp.value; const res=medEnLista(v)?[]:medBuscar(v); box.innerHTML=''; if(!res.length){ box.classList.add('hidden'); return; } res.forEach(it=>{ const b=document.createElement('button'); b.type='button'; b.innerHTML='<span></span><small></small>'; b.querySelector('span').textContent=it.n; b.querySelector('small').textContent=it.c; b.addEventListener('mousedown',e=>e.preventDefault()); b.addEventListener('click',()=>{ inp.value=it.n; dirty=true; box.classList.add('hidden'); medEstadoEl(inp,est); alCambiar(); if(alElegir) alElegir(); }); box.appendChild(b); }); box.classList.remove('hidden'); };
  inp.addEventListener('input',()=>{ dirty=true; alCambiar(); sugs(); medEstadoEl(inp,est); }); inp.addEventListener('focus',sugs); inp.addEventListener('blur',()=>setTimeout(()=>box.classList.add('hidden'),150));
  medEstadoEl(inp,est);
}
const medBrincoNorm=s=>String(s||'').trim().toUpperCase().replace(/\s+/g,'');
function medBrincosValidos(){ const vis=new Set(), out=[]; medBrincos.forEach(b=>{ const k=medBrincoNorm(b); if(!k||vis.has(k)) return; vis.add(k); out.push(String(b).trim()); }); return out; }
function medItemsValidos(){ return medItems.filter(x=>String(x.nombre||'').trim()||String(x.dosis||'').trim()||x.unidad); }
function medItemsDe(apl){ const vis=new Set(), out=[]; (apl||[]).forEach(p=>{ const k=p.medicamento+'|'+p.dosis+'|'+p.unidad; if(vis.has(k)) return; vis.add(k); out.push({medicamento:p.medicamento, codigo_articulo:p.codigo_articulo, en_lista:p.en_lista, dosis:p.dosis, unidad:p.unidad}); }); return out; }
function medDetCorto(apl){ const br=[...new Set(apl.map(p=>p.brinco))], ms=[...new Set(apl.map(p=>p.medicamento))]; return (br.length===1?'animal '+br[0]:br.length+' animais ('+br.slice(0,3).join(', ')+(br.length>3?'…':'')+')')+' · '+ms.join(' + '); }
function medValidarSimple(semMed){ const e=[]; const brs=medBrincos.map(medBrincoNorm).filter(Boolean);
  if(!brs.length) e.push(medBrincos.length>1?'Escreva pelo menos um nº de animal.':'Escreva o nº do animal.');
  const rep=[...new Set(brs.filter((b,i)=>brs.indexOf(b)!==i))]; rep.forEach(b=>e.push('O nº '+b+' está repetido: cada animal vai uma só vez.'));
  validarListaAnimais(medBrincos,'animal',[]).forEach(v=>{ const r=animalPorNumero(v); if(r&&r.varios&&!medIds[v]) e.push('Há mais de um animal com o nº '+v+': escolha na lista qual é.'); });
  if(semMed) return e;
  let its=medItemsValidos(); const varios=medItems.length>1; if(!its.length) its=[medItems[0]||{nombre:'',dosis:'',unidad:''}];
  its.forEach(x=>{ const k=medItems.indexOf(x), pre=varios&&k>=0?'Medicamento '+(k+1)+': ':''; if(!String(x.nombre||'').trim()) e.push(pre+(pre?'indique o nome.':'Indique o medicamento usado.')); const ds=Number(String(x.dosis||'').replace(',','.')); if(String(x.dosis||'')==='' || isNaN(ds) || ds<=0) e.push(pre+(pre?'indique a dose (número maior que zero).':'Indique a dose aplicada (número maior que zero).')); if(!x.unidad) e.push(pre+(pre?'escolha a unidade.':'Escolha a unidade da dose (un., L, ml, g, mg, µg).')); });
  const noms=its.map(x=>{ const it=medEnLista(x.nombre); return medNorm(it?it.n:x.nombre); }).filter(Boolean); [...new Set(noms.filter((n,i)=>noms.indexOf(n)!==i))].forEach(n=>{ const x=its.find(y=>{ const it=medEnLista(y.nombre); return medNorm(it?it.n:y.nombre)===n; }); e.push('O medicamento '+x.nombre.trim()+' está repetido: anote uma só vez com a dose total.'); });
  return e; }
function renderMedResumen(){ const e=$('med-resumen'); const nb=medBrincosValidos().length, nm=medItemsValidos().filter(x=>String(x.nombre||'').trim()).length;
  if(nb<1||nm<1||(nb===1&&nm===1)){ e.classList.add('hidden'); return; }
  e.textContent='Vão ser registradas '+(nb*nm)+' aplicações: '+nb+(nb===1?' animal':' animais')+' × '+nm+(nm===1?' medicamento':' medicamentos')+'. '+(nb>1&&nm>1?'Cada animal recebe todos os medicamentos da lista.':nb>1?'Todos os animais recebem o mesmo medicamento e dose.':'O animal recebe todos os medicamentos da lista.'); e.classList.remove('hidden'); }
function renderMedSimple(){
  const lb=$('med-brincos-list'); lb.innerHTML=''; medBrincoAyudas=[];
  medBrincos.forEach((v,i)=>filaAnimal(lb, medBrincos, i, { get:x=>x, set:(a,i,v)=>{ a[i]=v; }, ids:medIds, placeholder:'Animal', rerender:renderMedSimple, resumen:renderMedResumen, alEnter:()=>{ const n=$('med-items-list').querySelector('[data-nombre]'); if(n&&!n.value) n.focus(); else $('btn-add-brinco').click(); } }));
  const li=$('med-items-list'); li.innerHTML='';
  medItems.forEach((x,i)=>{ const b=document.createElement('div'); b.className='bloque';
    b.innerHTML='<div class="head"><span></span>'+(medItems.length>1?'<button class="btn small danger" type="button" data-del>✕ Tirar</button>':'')+'</div>'
      +'<label class="f" style="position:relative"><span class="req">Medicamento</span><input type="text" data-nombre placeholder="Escreva para buscar na lista…" autocomplete="off"><div class="sugs hidden" data-sugs></div><span class="hint" data-estado></span></label>'
      +'<div class="row"><label class="f" style="flex:2 1 160px"><span class="req">Dose aplicada</span><input type="number" data-dosis inputmode="decimal" step="any" min="0" placeholder="Ex.: 5"></label><label class="f" style="flex:1 1 110px"><span class="req">Unidade</span><select data-unidad><option value="">—</option>'+UNIDADES_MED.map(u=>'<option value="'+u+'">'+u+'</option>').join('')+'</select></label></div>';
    b.querySelector('.head span').textContent = medItems.length>1 ? 'Medicamento '+(i+1) : 'Medicamento';
    if(medItems.length===1) b.querySelector('.head').style.display='none';
    const nom=b.querySelector('[data-nombre]'), dos=b.querySelector('[data-dosis]'), uni=b.querySelector('[data-unidad]');
    nom.value=x.nombre||''; dos.value=x.dosis||''; uni.value=x.unidad||'';
    medAyudaEl(nom,b.querySelector('[data-sugs]'),b.querySelector('[data-estado]'),()=>{ medItems[i].nombre=nom.value; renderMedResumen(); },()=>dos.focus());
    dos.addEventListener('input',()=>{ medItems[i].dosis=dos.value; dirty=true; });
    uni.addEventListener('change',()=>{ medItems[i].unidad=uni.value; dirty=true; renderMedResumen(); });
    const del=b.querySelector('[data-del]'); if(del) del.addEventListener('click',()=>{ medItems.splice(i,1); dirty=true; renderMedSimple(); });
    li.appendChild(b); });
  renderMedResumen();
}
$('btn-add-brinco').addEventListener('click',()=>{ medBrincos.push(''); dirty=true; renderMedSimple(); const l=$('med-brincos-list').querySelectorAll('[data-nro]'); const last=l[l.length-1]; if(last){ last.scrollIntoView({block:'center'}); last.focus(); } });
$('btn-add-med').addEventListener('click',()=>{ medItems.push({nombre:'',dosis:'',unidad:''}); dirty=true; renderMedSimple(); const last=$('med-items-list').lastElementChild; if(last){ last.scrollIntoView({block:'center'}); last.querySelector('[data-nombre]').focus(); } });
function unidadMed(v){ const u=String(v||'').trim().toLowerCase().replace(/\.$/,''); const map={'un':'un.','und':'un.','unid':'un.','unidad':'un.','unidade':'un.','unidades':'un.','u':'un.','dosis':'un.','dose':'un.','ds':'un.','l':'L','lt':'L','lts':'L','litro':'L','litros':'L','ml':'ml','cc':'ml','mililitro':'ml','mililitros':'ml','g':'g','gr':'g','grama':'g','gramo':'g','gramas':'g','gramos':'g','mg':'mg','miligrama':'mg','miligramo':'mg','µg':'µg','ug':'µg','mcg':'µg','micrograma':'µg','microgramo':'µg'}; return map[u]||null; }
function parseMedTabla(text, nombre){
  text=text.replace(/^﻿/,''); const lines=text.split(/\r\n|\n|\r/).filter(l=>l.trim().length && !/^;*$/.test(l.trim())); if(!lines.length) throw new Error('A planilha está vazia.');
  const head=lines[0]; const delim=[';',',','\t','|'].map(d=>({d,n:(head.match(new RegExp(d==='|'?'\\|':d,'g'))||[]).length})).sort((a,b)=>b.n-a.n)[0].d;
  const cols=splitLine(head,delim).map(s=>norm(s)); const fi=re=>cols.findIndex(c=>re.test(c));
  let iB=fi(/BRINCO|CARAVANA|IDE|ANIMAL|BOTON|ANCA|ID$/), iM=fi(/MEDICAMENTO|PRODUTO|PRODUCTO|ARTICULO|ARTIGO|REMEDIO/), iD=fi(/DOSE|DOSIS|QUANTIDADE|CANTIDAD/), iU=fi(/UNIDAD/);
  const hasHeader = iB>=0 || iM>=0 || iD>=0 || iU>=0; if(!hasHeader){ iB=0; iM=1; iD=2; iU=3; } else { if(iB<0) iB=0; if(iM<0) iM=1; if(iD<0) iD=2; if(iU<0) iU=3; }
  const filas=[], errores=[];
  for(let r=hasHeader?1:0;r<lines.length;r++){ const f=splitLine(lines[r],delim).map(s=>s.trim()); if(f.every(x=>!x)) continue; const nro=r+1; const probs=[];
    const brinco=(f[iB]||'').toUpperCase().replace(/\s+/g,''); if(!brinco) probs.push('sem nº do animal');
    const med=(f[iM]||'').replace(/\s+/g,' ').trim(); if(!med) probs.push('sem medicamento');
    const dosis=Number(String(f[iD]||'').replace(',','.')); if(f[iD]===undefined||f[iD]===''||isNaN(dosis)||dosis<=0) probs.push('dose inválida ("'+(f[iD]||'')+'")');
    const unidad=unidadMed(f[iU]); if(!unidad) probs.push('unidade inválida ("'+(f[iU]||'')+'"; use un., L, ml, g, mg ou µg)');
    if(probs.length){ errores.push('Linha '+nro+': '+probs.join(', ')+'.'); continue; }
    const it=medEnLista(med); filas.push({ fila:nro, brinco, medicamento:it?it.n:med, codigo_articulo:it?it.c:null, en_lista:!!it, dosis, unidad }); }
  if(!filas.length && !errores.length) throw new Error('A planilha não tem linhas com dados.');
  return { nombre, filas, errores };
}
function renderMedPanel(){ const p=$('med-panel'), err=$('med-err'); if(!medArchivo){ p.classList.add('hidden'); err.classList.add('hidden'); return; }
  const f=medArchivo.filas; const animales=new Set(f.map(x=>x.brinco)).size; const meds=[...new Set(f.map(x=>x.medicamento))]; const fuera=f.filter(x=>!x.en_lista).length; const naBase=f.filter(x=>refDesdeTexto(x.brinco).en_base).length;
  const rows=[['Planilha',medArchivo.nombre],['Aplicações',f.length+' em '+animales+(animales===1?' animal':' animais')+' · '+naBase+' reconhecidos na base'],['Medicamentos',meds.slice(0,6).join(', ')+(meds.length>6?' …':'')]]; if(fuera) rows.push(['Fora da lista',fuera+(fuera===1?' aplicação com um medicamento que não está na lista do depósito (fica como escrito)':' aplicações com medicamentos que não estão na lista do depósito (ficam como escritos)')]);
  const kv=$('med-kv'); kv.innerHTML=''; rows.forEach(([k,v])=>{ kv.appendChild(el('dt',null,k)); kv.appendChild(el('dd',null,v)); });
  const t=$('med-tabla'); t.innerHTML='<tr><th>Animal</th><th>Medicamento</th><th style="text-align:right">Dose</th></tr>'; f.slice(0,200).forEach(x=>{ const tr=document.createElement('tr'); tr.innerHTML='<td></td><td></td><td class="num"></td>'; tr.children[0].textContent=x.brinco; tr.children[1].textContent=x.medicamento+(x.en_lista?'':' ⚠'); tr.children[2].textContent=x.dosis+' '+x.unidad; t.appendChild(tr); }); if(f.length>200){ const tr=document.createElement('tr'); tr.innerHTML='<td colspan="3">… e mais '+(f.length-200)+'</td>'; t.appendChild(tr); }
  if(medArchivo.errores.length){ err.innerHTML=''; err.appendChild(el('b',null,'Linhas com erro ('+medArchivo.errores.length+'): corrija no Excel e carregue a planilha de novo.')); medArchivo.errores.slice(0,20).forEach(x=>err.appendChild(el('div',null,'• '+x))); if(medArchivo.errores.length>20) err.appendChild(el('div',null,'… e mais '+(medArchivo.errores.length-20))); err.classList.remove('hidden'); } else err.classList.add('hidden');
  p.classList.remove('hidden'); }
async function descargarModeloMed(){ try{ const lista=(window.MEDICAMENTOS||[]).map(it=>[it.c,it.n]); const bytes=window.XlsxLite.escribirXlsx([ {nombre:'Aplicacoes', filas:[['Animal','Medicamento','Dose','Unidade']], anchos:[24,46,10,10]}, {nombre:'Medicamentos', filas:[['Código','Medicamento']].concat(lista), anchos:[14,52]}, {nombre:'Unidades', filas:[['Unidade','Significado'],['un.','unidades (doses)'],['L','litros'],['ml','mililitros'],['g','gramas'],['mg','miligramas'],['µg','microgramas']], anchos:[10,26]} ]);
    const file=new File([bytes],'modelo_aplicacao_medicamento.xlsx',{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}); const r=await saveFile(file); if(r==='saved') toast('Planilha modelo baixada: preencha no Excel e carregue aqui.'); }catch(e){ toast('Não foi possível gerar a planilha: '+(e.message||e)); } }
$('btn-med-modelo').addEventListener('click',descargarModeloMed);
$('btn-med-cargar').addEventListener('click',()=>$('file-med').click());
$('file-med').addEventListener('change',async e=>{ const f=e.target.files[0]; e.target.value=''; if(!f) return; try{ medArchivo=parseMedTabla(await leerTabla(f), f.name); dirty=true; toast(medArchivo.filas.length+' aplicações lidas'+(medArchivo.errores.length?' · '+medArchivo.errores.length+' linhas com erro':'')); }catch(ex){ medArchivo=null; $('med-err').textContent=f.name+': '+ex.message; $('med-err').classList.remove('hidden'); $('med-panel').classList.add('hidden'); return; } renderMedPanel(); });

/* ---------- local do ocorrido (mortandade): GPS do telefone ou ponto no mapa ---------- */
function renderUbic(){ const b=$('ubic-badge'); b.className='badge'; if(!ubicacion){ b.textContent='Sem localização'; return; } b.classList.add('ok'); b.textContent=ubicTxt(ubicacion); }
function setUbic(u){ ubicacion=u; renderUbic(); dirty=true; try{ localStorage.setItem('itavera.ultima_gps', JSON.stringify({lat:u.lat,lon:u.lon})); }catch(e){} if(PY_POL.length && !dentroAnel(u.lat,u.lon,PY_POL)) toast('Atenção: esse ponto fica fora do Paraguai. Confira a localização.'); else if(dentroDaFazenda(u.lat,u.lon)===false) toast('Atenção: o ponto fica fora do perímetro da Itaverá.'); }
function gpsActual(){ return new Promise((res,rej)=>{ if(!navigator.geolocation) return rej(new Error('Este telefone não permite usar a localização aqui.')); navigator.geolocation.getCurrentPosition(p=>res({lat:+p.coords.latitude.toFixed(6), lon:+p.coords.longitude.toFixed(6), precision_m:Math.round(p.coords.accuracy)}), e=>rej(new Error(e.code===1?'Permissão de localização negada.':e.code===2?'Sem sinal de GPS.':'A localização demorou demais.')), {enableHighAccuracy:true, timeout:15000, maximumAge:0}); }); }
$('btn-ubic-gps').addEventListener('click',async()=>{ const b=$('ubic-badge'); b.textContent='Buscando a localização…'; try{ const u=await gpsActual(); setUbic(Object.assign(u,{fuente:'gps', tomada_en:new Date().toISOString()})); toast('Localização tomada'); }catch(e){ renderUbic(); toast(e.message+' Pode escolher o ponto no mapa.'); } });
$('btn-ubic-mapa').addEventListener('click',()=>openMapa(ubicacion, u=>setUbic(u)));
/* mapa da mortandade: o PINO FICA FIXO no centro da tela e quem se move é o mapa (arrastar com um dedo, pinça com dois dedos,
   botões + e −; tocar num ponto leva aquele ponto para debaixo do pino). O ponto escolhido é sempre o centro do mapa. */
const ULT_GPS=(()=>{ try{ return JSON.parse(localStorage.getItem('itavera.ultima_gps')||'null'); }catch(e){ return null; } })();
const SEDE={lat:-23.335, lon:-56.655}; // centro da fazenda (perímetro do GeoPDF)
const MAPA={ z:ULT_GPS?15:13, lat:ULT_GPS?ULT_GPS.lat:SEDE.lat, lon:ULT_GPS?ULT_GPS.lon:SEDE.lon, tiles:{}, cb:null, capa:'sat', ptr:new Map(), pinch:null, movido:false };
Object.defineProperty(MAPA,'plat',{get(){ return MAPA.lat; }}); Object.defineProperty(MAPA,'plon',{get(){ return MAPA.lon; }});
const PY_POL=(window.MapaPY&&window.MapaPY.PY_OUTLINE)||[]; // contorno do Paraguai (a Itaverá fica em Arroyito, Concepción, PY): referência e aviso brando; o ponto não é restringido
function ponerPin(lat,lon){ MAPA.lat=lat; MAPA.lon=lon; return true; }
const TILE_URL={ mapa:(z,x,y)=>'https://tile.openstreetmap.org/'+z+'/'+x+'/'+y+'.png', sat:(z,x,y)=>'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/'+z+'/'+y+'/'+x };
const TILE_ATTR={ mapa:'© OpenStreetMap', sat:'Imagem: Esri World Imagery (Maxar, Earthstar Geographics)' };
const lon2x=(lon,z)=>(lon+180)/360*Math.pow(2,z), lat2y=(lat,z)=>(1-Math.log(Math.tan(lat*Math.PI/180)+1/Math.cos(lat*Math.PI/180))/Math.PI)/2*Math.pow(2,z);
const x2lon=(x,z)=>x/Math.pow(2,z)*360-180, y2lat=(y,z)=>{ const n=Math.PI-2*Math.PI*y/Math.pow(2,z); return 180/Math.PI*Math.atan(0.5*(Math.exp(n)-Math.exp(-n))); };
function mapaTile(z,x,y){ const n=Math.pow(2,z); x=((x%n)+n)%n; if(y<0||y>=n) return null; const k=MAPA.capa+'/'+z+'/'+x+'/'+y; let t=MAPA.tiles[k]; if(!t){ t={img:new Image(), ok:false, err:false}; MAPA.tiles[k]=t; t.img.onload=()=>{ t.ok=true; mapaDraw(); }; t.img.onerror=()=>{ t.err=true; mapaDraw(); }; t.img.src=TILE_URL[MAPA.capa](z,x,y); } return t; }
function mapaTam(){ const cv=$('mapa-canvas'); return {W:cv.clientWidth, H:cv.clientHeight}; }
function mapaXY(lat,lon){ const {W,H}=mapaTam(); const z=MAPA.z; return { x:W/2+(lon2x(lon,z)-lon2x(MAPA.lon,z))*256, y:H/2+(lat2y(lat,z)-lat2y(MAPA.lat,z))*256 }; }
function mapaLL(px,py){ const {W,H}=mapaTam(); const z=MAPA.z; const x=lon2x(MAPA.lon,z)+(px-W/2)/256, y=lat2y(MAPA.lat,z)+(py-H/2)/256; return { lat:Math.max(-85,Math.min(85,y2lat(y,z))), lon:x2lon(x,z) }; }
function mapaDraw(){ const cv=$('mapa-canvas'); const W=cv.clientWidth, H=cv.clientHeight; if(!W||!H) return; const dpr=window.devicePixelRatio||1; if(cv.width!==Math.round(W*dpr)||cv.height!==Math.round(H*dpr)){ cv.width=Math.round(W*dpr); cv.height=Math.round(H*dpr); } const g=cv.getContext('2d'); g.setTransform(dpr,0,0,dpr,0,0); g.fillStyle='#1d2520'; g.fillRect(0,0,W,H);
  const z=MAPA.z, cx=lon2x(MAPA.lon,z), cy=lat2y(MAPA.lat,z), esc=MAPA.pinch?MAPA.pinch.esc:1;
  g.save(); if(esc!==1){ g.translate(W/2,H/2); g.scale(esc,esc); g.translate(-W/2,-H/2); }
  const x0=Math.floor(cx-W/2/256/esc)-1, x1=Math.floor(cx+W/2/256/esc)+1, y0=Math.floor(cy-H/2/256/esc)-1, y1=Math.floor(cy+H/2/256/esc)+1;
  let faltan=0; for(let tx=x0;tx<=x1;tx++) for(let ty=y0;ty<=y1;ty++){ const px=W/2+(tx-cx)*256, py=H/2+(ty-cy)*256; const t=mapaTile(z,tx,ty); if(t&&t.ok) g.drawImage(t.img,px,py,256,256); else { g.strokeStyle='#33403a'; g.strokeRect(px,py,256,256); if(t&&t.err) faltan++; } }
  if(z>=11){ const tr=anel=>{ anel.forEach((c,i)=>{ const q=mapaXY(c[1],c[0]); if(i) g.lineTo(q.x,q.y); else g.moveTo(q.x,q.y); }); g.closePath(); };
    if(BASE.perimetro&&BASE.perimetro.pol){ g.beginPath(); tr(BASE.perimetro.pol); g.lineWidth=2.5; g.strokeStyle='rgba(242,211,58,.95)'; g.stroke(); }
    (BASE.pastos||[]).forEach(p=>{ if(!p.pol) return; g.beginPath(); p.pol.forEach(tr); (p.furos||[]).forEach(tr); g.lineWidth=1.5; g.strokeStyle='rgba(255,255,255,.9)'; g.stroke(); if(MAPA.capa==='sat'){ g.fillStyle='rgba(120,220,120,.12)'; g.fill('evenodd'); }
      if(z>=13 && p.lat!=null){ const q=mapaXY(p.lat,p.lon); const t=p.nome.replace('Pasto ','')+(z>=15?' · '+p.ha+' ha':''); g.font=(z>=15?'bold 13px':'bold 11px')+' IBM Plex Sans, Arial, sans-serif'; g.textAlign='center'; g.textBaseline='middle'; g.lineWidth=3; g.strokeStyle='rgba(0,0,0,.6)'; g.strokeText(t,q.x,q.y); g.fillStyle='#fff'; g.fillText(t,q.x,q.y); } }); }
  if(PY_POL.length && z<=9){ g.beginPath(); PY_POL.forEach((c,i)=>{ const q=mapaXY(c[1],c[0]); if(i) g.lineTo(q.x,q.y); else g.moveTo(q.x,q.y); }); g.closePath(); g.lineWidth=2; g.strokeStyle='rgba(242,211,58,.8)'; g.setLineDash([8,5]); g.stroke(); g.setLineDash([]); }
  g.restore();
  // pino fixo no centro: a ponta marca o lugar
  const p={x:W/2,y:H/2}; const R=14, cyP=p.y-R-12;
  g.save(); g.fillStyle='rgba(0,0,0,.35)'; g.beginPath(); g.ellipse(p.x,p.y,8,3,0,0,Math.PI*2); g.fill();
  g.beginPath(); g.moveTo(p.x,p.y); g.lineTo(p.x-R*0.62,cyP+R*0.75); g.arc(p.x,cyP,R,Math.PI*0.78,Math.PI*0.22); g.closePath(); g.fillStyle='#E03A2A'; g.fill(); g.lineWidth=3; g.strokeStyle='#fff'; g.stroke();
  g.beginPath(); g.arc(p.x,cyP,R*0.38,0,Math.PI*2); g.fillStyle='#fff'; g.fill(); g.restore();
  const pp=pastoDoPonto(MAPA.lat,MAPA.lon); $('mapa-msg').textContent = (faltan ? 'Sem sinal: só os contornos dos pastos aparecem. ' : 'Mova o mapa até o pino ficar no lugar e aperte OK. ')+(pp?pp.nome+' · ':'')+MAPA.lat.toFixed(5)+', '+MAPA.lon.toFixed(5);
  $('mapa-attr').textContent=TILE_ATTR[MAPA.capa];
}
function mapaPan(dx,dy){ const z=MAPA.z; const x=lon2x(MAPA.lon,z)-dx/256, y=lat2y(MAPA.lat,z)-dy/256; MAPA.lon=x2lon(x,z); MAPA.lat=Math.max(-85,Math.min(85,y2lat(y,z))); MAPA.movido=true; mapaDraw(); }
function mapaZoom(dz){ MAPA.z=Math.max(4,Math.min(19,MAPA.z+dz)); mapaDraw(); }
function openMapa(inicial, cb){ MAPA.cb=cb; const m=$('mapa-modal'); m.classList.add('on'); document.body.classList.add('mapa-on');
  const go=(lat,lon)=>{ MAPA.lat=lat; MAPA.lon=lon; mapaDraw(); };
  MAPA.movido=false;
  if(inicial){ go(inicial.lat,inicial.lon); } else { go(MAPA.lat,MAPA.lon); gpsActual().then(u=>{ if(!MAPA.movido){ MAPA.z=Math.max(MAPA.z,16); go(u.lat,u.lon); } }).catch(()=>{}); }
  setTimeout(mapaDraw,50); }
function closeMapa(){ $('mapa-modal').classList.remove('on'); document.body.classList.remove('mapa-on'); MAPA.cb=null; MAPA.ptr.clear(); MAPA.pinch=null; }
(function(){ const cv=$('mapa-canvas'); const rel=e=>{ const r=cv.getBoundingClientRect(); return {x:e.clientX-r.left, y:e.clientY-r.top}; };
  const dist=()=>{ const v=[...MAPA.ptr.values()]; return Math.hypot(v[0].x-v[1].x, v[0].y-v[1].y); };
  cv.addEventListener('pointerdown',e=>{ try{ cv.setPointerCapture(e.pointerId); }catch(x){} MAPA.ptr.set(e.pointerId,{x:e.clientX,y:e.clientY,x0:e.clientX,y0:e.clientY,movio:false});
    if(MAPA.ptr.size===2){ MAPA.pinch={d0:dist(), esc:1}; } });
  cv.addEventListener('pointermove',e=>{ const p=MAPA.ptr.get(e.pointerId); if(!p) return; const dx=e.clientX-p.x, dy=e.clientY-p.y; p.x=e.clientX; p.y=e.clientY; if(Math.hypot(e.clientX-p.x0,e.clientY-p.y0)>6) p.movio=true;
    if(MAPA.ptr.size>=2 && MAPA.pinch){ MAPA.pinch.esc=Math.max(0.3,Math.min(4,dist()/MAPA.pinch.d0)); mapaDraw(); }
    else if(MAPA.ptr.size===1) mapaPan(dx,dy); e.preventDefault(); });
  const up=e=>{ const p=MAPA.ptr.get(e.pointerId); MAPA.ptr.delete(e.pointerId);
    if(MAPA.pinch && MAPA.ptr.size<2){ const dz=Math.round(Math.log2(MAPA.pinch.esc)); MAPA.pinch=null; if(dz) mapaZoom(dz); else mapaDraw(); MAPA.ptr.forEach(q=>{ q.x0=q.x; q.y0=q.y; q.movio=true; }); return; }
    if(p && !p.movio && e.type==='pointerup' && MAPA.ptr.size===0){ const q=rel(e); const ll=mapaLL(q.x,q.y); MAPA.lat=ll.lat; MAPA.lon=ll.lon; MAPA.movido=true; mapaDraw(); } };
  cv.addEventListener('pointerup',up); cv.addEventListener('pointercancel',up);
  cv.addEventListener('wheel',e=>{ e.preventDefault(); mapaZoom(e.deltaY<0?1:-1); },{passive:false});
  $('mapa-zin').addEventListener('click',()=>mapaZoom(1)); $('mapa-zout').addEventListener('click',()=>mapaZoom(-1));
  $('mapa-loc').addEventListener('click',async()=>{ try{ const u=await gpsActual(); MAPA.lat=u.lat; MAPA.lon=u.lon; MAPA.movido=true; MAPA.z=Math.max(MAPA.z,16); mapaDraw(); }catch(e){ toast(e.message); } });
  $('mapa-cancel').addEventListener('click',closeMapa);
  $('mapa-capa').addEventListener('click',()=>{ MAPA.capa = MAPA.capa==='sat'?'mapa':'sat'; $('mapa-capa').textContent = MAPA.capa==='sat'?'🗺 Mapa':'🛰 Satélite'; mapaDraw(); });
  $('mapa-capa').textContent = MAPA.capa==='sat'?'🗺 Mapa':'🛰 Satélite';
  $('mapa-ok').addEventListener('click',()=>{ const u={lat:+MAPA.lat.toFixed(6), lon:+MAPA.lon.toFixed(6), precision_m:null, fuente:'mapa', tomada_en:new Date().toISOString()}; const cb=MAPA.cb; closeMapa(); if(cb) cb(u); toast('Localização escolhida'); });
  window.addEventListener('resize',()=>{ if($('mapa-modal').classList.contains('on')) mapaDraw(); });
})();
