/* =====================================================================================
   BRINCAGEM SIAP
   O brinco novo = parte fixa (escrita uma vez, igual para todos) + parte variável (escrita animal por animal).
   O app só confere se o número final é coerente: 15 dígitos (ISO 11784), código inicial 600 (Paraguai) ou 9xx
   (fabricante), e que não esteja em outro animal da base nem repetido na sessão. Também aceita o CSV da Tru-Test.
   ===================================================================================== */
let BRC={itens:[], arquivo:null}; // sessão em andamento (salva no telefone e na nuvem)
function brcGuardar(){ try{ if(!BRC.itens.length){ localStorage.removeItem('itavera.brincagem'); return; } localStorage.setItem('itavera.brincagem', JSON.stringify(BRC)); }catch(e){} }
function brcCarregar(){ try{ const o=JSON.parse(localStorage.getItem('itavera.brincagem')||'null'); if(o&&Array.isArray(o.itens)) BRC=o; }catch(e){} }
function brcFormatar(d){ d=soloDigitos(d); return d.length===15 ? d.slice(0,3)+' '+d.slice(3) : d; }
function brcPrefixoComum(){ const c=new Map(); BASE.animais.forEach(a=>{ const d=soloDigitos(brincoDe(a)); if(d.length===15){ const k=d.slice(0,9); c.set(k,(c.get(k)||0)+1); } }); let best='', n=0; c.forEach((v,k)=>{ if(v>n){ n=v; best=k; } }); return best ? {pref:best.slice(0,3)+' '+best.slice(3), n} : null; }
/* confere o número final: devolve {ok, nivel:'ok'|'warn'|'bad', msgs[], digitos, formatado} */
function brcValidar(final, animal, ignorarIdx){ const d=soloDigitos(final); const msgs=[]; let nivel='ok';
  const bad=m=>{ msgs.push(m); nivel='bad'; }, warn=m=>{ msgs.push(m); if(nivel!=='bad') nivel='warn'; };
  if(/[^\d\s.-]/.test(String(final))) bad('Tem letras ou símbolos: o brinco só leva números.');
  if(!d) bad('Sem número.');
  else if(d.length!==15) bad('Tem '+d.length+' dígitos; o brinco SIAP/RFID tem 15.');
  if(d.length>=3){ const c=+d.slice(0,3); if(!(c===600 || (c>=900 && c<=998))) warn('Começa com '+d.slice(0,3)+': o esperado é 600 (Paraguai) ou o código do fabricante (9xx, p.ex. 982).'); }
  const dono=d ? IDX.porBrinco.get(d) : null; if(dono && (!animal || animalId(dono)!==animalId(animal))) bad('Este brinco já está na base em '+etiqAnimal(dono)+(loteNome(dono)?' ('+loteNome(dono)+')':'')+'.');
  if(animal && soloDigitos(brincoDe(animal))===d && d) warn('O animal já tem exatamente este brinco.');
  const rep=BRC.itens.findIndex((it,i)=>i!==ignorarIdx && soloDigitos(it.brinco_novo)===d); if(d && rep>=0) bad('Já usado nesta sessão no animal '+BRC.itens[rep].nro+'.');
  if(animal){ const ja=BRC.itens.findIndex((it,i)=>i!==ignorarIdx && it.animal_id===animalId(animal)); if(ja>=0) warn('Este animal já foi brincado nesta sessão (vai ficar o último).'); if(animalFora(animal)) warn('O animal consta como "'+estadoAnimal(animal)+'".'); }
  return {ok:nivel!=='bad', nivel, msgs, digitos:d, formatado:brcFormatar(d)}; }
function brcFixa(){ return $('brc-fixa').value; }
function brcPintarFinal(){ const box=$('brc-final'); const fx=soloDigitos(brcFixa()), vr=soloDigitos($('brc-var').value); const a=IDX.porId.get($('brc-animal').dataset.id||'')||null;
  if(!fx && !vr){ box.className='brc-final'; box.innerHTML='<small>O brinco final aparece aqui: parte fixa + parte variável.</small>'; return null; }
  const v=brcValidar(fx+vr, a); box.className='brc-final '+(vr?v.nivel:''); box.innerHTML='<div><span class="fixa"></span><span class="var"></span></div><small></small>'; const f=brcFormatar(fx+vr);
  box.querySelector('.fixa').textContent=f.slice(0, f.length-vr.length); box.querySelector('.var').textContent=vr; box.querySelector('small').textContent = !vr ? 'Falta a parte variável.' : v.msgs.length ? v.msgs.join(' ') : '✓ Brinco coerente ('+v.digitos.length+' dígitos).';
  return v; }
const brcAyuda = animalAyuda($('brc-animal'), $('brc-animal-sugs'), { ficha:$('brc-ficha'), estado:$('brc-animal-estado'), permitirNovo:false, alElegir:a=>{ brcPintarFinal(); if(a) setTimeout(()=>$('brc-var').focus(),60); } });
$('brc-fixa').addEventListener('input',()=>{ try{ localStorage.setItem('itavera.brc_fixa', $('brc-fixa').value); }catch(e){} brcPintarFinal(); });
$('brc-var').addEventListener('input', brcPintarFinal);
$('brc-var').addEventListener('keydown', e=>{ if(e.key==='Enter'){ e.preventDefault(); brcAdicionar(); } });
$('brc-ok').addEventListener('mousedown', e=>e.preventDefault());
$('brc-ok').addEventListener('click', brcAdicionar);
function brcRef(a){ return {nro:numPrincipal(a), animal_id:animalId(a), anca:a.anca||null, ano:a.ano||null, brinco_anterior:brincoDe(a)||null, cat:a.cat||null, lote:loteNome(a)||null}; }
function brcAdicionar(){ const a=IDX.porId.get($('brc-animal').dataset.id||'')||null; if(!a){ toast('Escolha o animal na lista.'); $('brc-animal').focus(); return; }
  if(!soloDigitos(brcFixa())){ toast('Escreva a parte fixa do brinco.'); $('brc-fixa').focus(); return; }
  if(!soloDigitos($('brc-var').value)){ toast('Escreva a parte variável.'); $('brc-var').focus(); return; }
  const v=brcPintarFinal(); if(!v || !v.ok){ toast('Brinco não aceito: '+(v?v.msgs[0]:'')); if(navigator.vibrate) try{ navigator.vibrate([80,40,80]); }catch(e){} return; }
  const i=BRC.itens.findIndex(it=>it.animal_id===animalId(a)); const item=Object.assign(brcRef(a), {brinco_novo:v.formatado, fonte:'manual', t:new Date().toISOString(), avisos:v.msgs.length?v.msgs:undefined});
  if(i>=0) BRC.itens.splice(i,1); BRC.itens.push(item); brcGuardar(); brcPintarLista();
  toast('🏷 '+etiqAnimal(a)+' → '+v.formatado); if(navigator.vibrate) try{ navigator.vibrate(30); }catch(e){}
  $('brc-animal').value=''; $('brc-animal').dataset.id=''; $('brc-ficha').classList.add('hidden'); $('brc-animal-estado').textContent=''; $('brc-var').value=''; brcPintarFinal(); setTimeout(()=>$('brc-animal').focus(),60); }
function brcPintarLista(){ const c=$('brc-lista'); c.innerHTML=''; $('brc-n').textContent=BRC.itens.length; $('brc-rodape').classList.toggle('hidden',!BRC.itens.length);
  BRC.itens.slice().reverse().forEach(it=>{ const d=el('div','item'); d.innerHTML='<div class="main"><b></b><span></span></div><button class="btn small danger" type="button" title="Tirar">✕</button>'; d.querySelector('b').textContent=it.nro+' → '+it.brinco_novo; d.querySelector('span').textContent=(it.cat||'')+(it.lote?' · '+it.lote:'')+(it.brinco_anterior?' · antes '+brincoCurto(it.brinco_anterior):' · sem brinco antes')+(it.fonte==='tru-test'?' · Tru-Test':'')+(it.avisos?' · ⚠ '+it.avisos.join(' '):'');
    d.querySelector('button').addEventListener('click',()=>{ const i=BRC.itens.indexOf(it); if(i>=0) BRC.itens.splice(i,1); brcGuardar(); brcPintarLista(); }); c.appendChild(d); });
  if(!BRC.itens.length) c.appendChild(el('span','hint','Nenhum animal brincado ainda.'));
  $('brc-salvar-sub').textContent=BRC.itens.length+' animal(is)'+(BRC.arquivo?' · '+BRC.arquivo:''); }
function brcRender(){ const fx=localStorage.getItem('itavera.brc_fixa'); if(fx!==null && !$('brc-fixa').value) $('brc-fixa').value=fx; const pc=brcPrefixoComum(); $('brc-fixa-hint').textContent = pc ? 'Na base, o começo mais comum é '+pc.pref+' ('+pc.n+' brincos). Escreva aqui o que vem impresso igual em todos os brincos novos.' : 'Escreva o que vem impresso igual em todos os brincos novos.'; brcPintarFinal(); brcPintarLista(); setTimeout(()=>$((soloDigitos(brcFixa())?'brc-animal':'brc-fixa')).focus(),80); }

/* ---------- CSV da Tru-Test: VID (nº visual) + EID (brinco eletrônico) ---------- */
function brcLinhas(t){ if(Array.isArray(t)) return t.map(r=>r.map(c=>c==null?'':String(c))); const txt=String(t).replace(/^﻿/,''); const ls=txt.split(/\r?\n/).filter(l=>l.trim()); if(!ls.length) return [];
  const sep=[';','\t',','].map(c=>[c,(ls[0].match(new RegExp(c==='\t'?'\t':'\\'+c,'g'))||[]).length]).sort((a,b)=>b[1]-a[1])[0][0];
  return ls.map(l=>{ const out=[]; let cur='', q=false; for(let i=0;i<l.length;i++){ const ch=l[i]; if(ch==='"'){ if(q && l[i+1]==='"'){ cur+='"'; i++; } else q=!q; } else if(ch===sep && !q){ out.push(cur); cur=''; } else cur+=ch; } out.push(cur); return out.map(x=>x.trim()); }); }
function brcParseTruTest(t){ const rows=brcLinhas(t); if(!rows.length) throw new Error('Arquivo vazio.');
  let h=-1, cE=-1, cV=-1;
  for(let i=0;i<Math.min(rows.length,10) && h<0;i++){ const r=rows[i].map(x=>x.toLowerCase()); const e=r.findIndex(x=>/^eid$|electr|rfid|^tag$|chip|e\.?i\.?d/.test(x)); const v=r.findIndex(x=>/^vid$|visual|^animal|^lid$|life|caravana|^n[ºo°]?$|anca|^id$/.test(x)); if(e>=0 || v>=0){ h=i; cE=e; cV=v; } }
  const dados=rows.slice(h+1);
  if(cE<0){ // sem cabeçalho EID: a coluna com números de 15 dígitos
    const n=Math.max(...dados.map(r=>r.length)); let best=-1, bn=0; for(let c=0;c<n;c++){ const k=dados.filter(r=>soloDigitos(r[c]||'').length===15).length; if(k>bn){ bn=k; best=c; } } cE=best; }
  if(cV<0){ const n=Math.max(...dados.map(r=>r.length)); for(let c=0;c<n;c++){ if(c===cE) continue; const k=dados.filter(r=>{ const d=soloDigitos(r[c]||''); return d && d.length<=8; }).length; if(k>dados.length*0.5){ cV=c; break; } } }
  if(cE<0) throw new Error('Não encontrei a coluna do brinco eletrônico (EID).'); if(cV<0) throw new Error('Não encontrei a coluna do nº do animal (VID).');
  return dados.map((r,i)=>({linha:h+2+i, vid:(r[cV]||'').trim(), eid:(r[cE]||'').trim()})).filter(x=>x.vid||x.eid); }
let brcPrev=null;
$('btn-brc-csv').addEventListener('click',()=>$('file-brc-csv').click());
$('file-brc-csv').addEventListener('change', async e=>{ const f=e.target.files[0]; e.target.value=''; if(!f) return; const box=$('brc-csv-prev');
  try{ const linhas=brcParseTruTest(await leerTabla(f)); const usados=new Set();
    brcPrev={arquivo:f.name, linhas:linhas.map(l=>{ const r=l.vid?animalPorNumero(l.vid):null; let a=null, st='ok', msg=''; if(!l.vid){ st='bad'; msg='sem VID'; } else if(!r){ const pb=IDX.porBrinco.get(soloDigitos(l.vid)); if(pb) a=pb; else { st='bad'; msg='nº não está na base'; } } else if(r.varios){ st='bad'; msg=r.varios.length+' animais com esse nº — brinque à mão'; } else a=r.a;
      let v=null; if(a){ v=brcValidar(l.eid, a); if(usados.has(v.digitos)){ v.ok=false; v.nivel='bad'; v.msgs.push('repetido no arquivo'); } usados.add(v.digitos); if(!v.ok){ st='bad'; msg=v.msgs.join(' '); } else if(v.nivel==='warn'){ st='warn'; msg=v.msgs.join(' '); } }
      return Object.assign(l,{a, st, msg, v}); })};
    const ok=brcPrev.linhas.filter(x=>x.st!=='bad');
    box.innerHTML='<div class="msg '+(ok.length?'ok':'warn')+'"></div><div style="max-height:260px;overflow:auto"><table class="prev-tab"><thead><tr><th>Linha</th><th>VID</th><th>Animal</th><th>EID</th><th></th></tr></thead><tbody></tbody></table></div><div class="row"><button class="btn primary" type="button" id="brc-csv-add"></button><button class="btn ghost" type="button" id="brc-csv-cancel">Cancelar</button></div>';
    box.querySelector('.msg').textContent=f.name+': '+brcPrev.linhas.length+' linhas · '+ok.length+' válidas · '+(brcPrev.linhas.length-ok.length)+' com problema (ficam de fora).';
    const tb=box.querySelector('tbody'); brcPrev.linhas.forEach(x=>{ const tr=document.createElement('tr'); tr.className=x.st==='ok'?'':x.st; ['linha','vid','','eid',''].forEach((k,i)=>{ const td=document.createElement('td'); if(i===2) td.textContent=x.a?etiqAnimal(x.a):'—'; else if(i===4) td.textContent=x.st==='ok'?'✓':x.msg; else td.textContent=x[k]; if(i===3) td.className='mono'; tr.appendChild(td); }); tb.appendChild(tr); });
    const add=box.querySelector('#brc-csv-add'); add.textContent='＋ Acrescentar '+ok.length+' à sessão'; add.disabled=!ok.length;
    add.addEventListener('click',()=>{ ok.forEach(x=>{ const i=BRC.itens.findIndex(it=>it.animal_id===animalId(x.a)); if(i>=0) BRC.itens.splice(i,1); BRC.itens.push(Object.assign(brcRef(x.a),{brinco_novo:x.v.formatado, fonte:'tru-test', linha:x.linha, t:new Date().toISOString(), avisos:x.st==='warn'?[x.msg]:undefined})); }); BRC.arquivo=brcPrev.arquivo; brcGuardar(); brcPintarLista(); box.classList.add('hidden'); toast(ok.length+' brincos acrescentados do arquivo.'); brcPrev=null; });
    box.querySelector('#brc-csv-cancel').addEventListener('click',()=>{ box.classList.add('hidden'); brcPrev=null; });
    box.classList.remove('hidden');
  }catch(ex){ box.innerHTML='<div class="msg bad"></div>'; box.querySelector('.msg').textContent=f.name+': '+(ex.message||ex); box.classList.remove('hidden'); } });
$('seg-b-resp').querySelectorAll('button').forEach(b=>b.addEventListener('click',()=>setSeg($('seg-b-resp'),b.dataset.v)));
$('btn-brc-salvar').addEventListener('click', async()=>{ if(!BRC.itens.length){ toast('Nenhum animal brincado.'); return; } const resp=segVal('seg-b-resp'); if(!resp){ toast('Indique quem registra.'); return; }
  const itens=BRC.itens.map(it=>({nro:it.nro, animal_id:it.animal_id, anca:it.anca, ano:it.ano, cat:it.cat, lote:it.lote, brinco_anterior:it.brinco_anterior, brinco_novo:it.brinco_novo, fonte:it.fonte, avisos:it.avisos||null}));
  const r={ esquema:ESQUEMA, id:uuid(), tipo_evento:'brincagem', grupo:'pasto', respondente:resp, estancia:ESTANCIA, fecha_evento:todayISO(), lote_controlpasto:null, piquete:null, creado_en:new Date().toISOString(), modificado_en:null, version:1, app_version:APP_VERSION, dispositivo:{plataforma:navigator.platform||'', agente:navigator.userAgent}, geo:null,
    datos:{ itens, cantidad:itens.length, parte_fixa:brcFixa()||null, arquivo:BRC.arquivo||null, brincos:itens.map(i=>i.brinco_novo) },
    control:{ cantidad:itens.length, com_brinco_anterior:itens.filter(i=>i.brinco_anterior).length }, observaciones:'', adjuntos:{}, faltantes:[], estado_registro:'completo' };
  const w={id:r.id, creado_en:r.creado_en, actualizado_en:r.creado_en, guardado_en:r.creado_en, estado:'pendiente', publicar:false, envios:[], historial:[], version:1, registro:r, nube:{pendiente:true}}; logEntry(w,'criado','brincagem de '+itens.length+' animais');
  await enCola(()=>dbPut(w)); programarSubida(3000); BRC={itens:[], arquivo:null}; brcGuardar(); await recomputarEstado(); toast('Brincagem salva: '+itens.length+' animais.'); await openDone(w); renderHome(); });
