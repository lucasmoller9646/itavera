/* ---------- formulário: reset, estado, rascunhos ---------- */
function setTipo(t){ tipo=t; document.querySelectorAll('#tiles .tile').forEach(x=>x.classList.toggle('selected',x.dataset.tipo===t)); document.body.className=(t?'tipo-'+t:''); dirty=true; }
function setFoto(key, dataUrl){ fotos[key]=dataUrl||null; const th=$('thumb-'+key); if(!th) return; if(dataUrl){ th.src=dataUrl; th.classList.add('has'); } else { th.classList.remove('has'); th.removeAttribute('src'); } }
const FOTO_KEYS=['animal','boton','perdida','nacimiento','medic','enfermidade'];
let ayudaBoton=null, ayudaMadre=null, ayudaPerdida=null; // autocompletar dos campos fixos de animal
function resetForm(){
  step=1; tipo=null; fotos={animal:null,boton:null,perdida:null,nacimiento:null,medic:null,enfermidade:null}; medArchivo=null; medBrincos=['']; medItems=[{nombre:'',dosis:'',unidad:''}]; enfAnimais=['']; tlAnimais=['']; repIatf=[{animal:'',touro:''}]; repDg=[{animal:'',resultado:''}]; enfIds={}; tlIds={}; repIds={}; medIds={}; provManual=false; avisoFaltas=''; balanza=null; baston=null; balanzas=[]; bastones=[]; camiones=[{chapa:'',fotos:[]}]; cotas=[{texto:'',foto:null}]; ubicacion=null; inc=incVacio(); formId=uuid(); editing=null; dirty=false;
  setSeg($('seg-respondente'), RESPONDENTES.includes(cfg.respondente)?cfg.respondente:'');
  $('f-fecha').value=todayISO(); $('f-fecha').max=todayISO();
  document.querySelectorAll('.tile').forEach(t=>t.classList.remove('selected')); document.body.className='';
  ['f-lote','f-piquete','f-cantidad','f-boton','f-madre','f-cria-num','f-cria-boton','f-obs','f-perdida-boton','f-perdida-novo','f-enf-outra','f-tp-lote','f-tp-origem','f-tp-destino','f-tp-cabecas','f-tp-peso','f-tl-origem','f-tl-destino','f-tl-peso'].forEach(id=>{ $(id).value=''; delete $(id).dataset.id; });
  ['ficha-boton','ficha-madre','ficha-perdida'].forEach(id=>{ $(id).classList.add('hidden'); $(id).innerHTML=''; }); ['boton-estado','madre-estado','perdida-estado','tp-lote-estado','tl-destino-estado'].forEach(id=>{ $(id).textContent=''; $(id).style.color=''; });
  setSeg($('seg-proveniencia'),''); setSeg($('seg-muerte-tipo'),''); setSeg($('seg-enf-tipo'),''); setSeg($('seg-rep-tipo'),''); setSeg($('seg-raca-cria'),''); $('wrap-enf-outra').style.display='none'; renderUbic(); renderMuerteTipo();
  $('csv-err').classList.add('hidden'); $('baston-err').classList.add('hidden'); renderCsv(); renderBaston(); renderCamiones(); renderCotas(); checkCotas();
  fillSelect($('f-causa'), CAUSAS_MUERTE, '— Escolher causa —');
  setSeg($('seg-raza'),''); setSeg($('seg-sexo'),''); setSeg($('seg-medic-modo'),''); medEnf=''; medEnfOutra=''; medPeso=''; medProto=null; medMotivo=''; medComMed=''; medRotina=''; medPintarCampos(); renderMedSimple(); renderMedPanel(); renderEnf(); renderTl(); renderRep();
  FOTO_KEYS.forEach(k=>setFoto(k,null));
  $('err1').classList.add('hidden'); $('err2').classList.add('hidden'); $('edit-banner').classList.add('hidden'); $('cria-num-hint').style.color='';
  $('det-lote').open=false; refreshIds(); renderStep(); dirty=false; autoOff=false; pintarAutosave();
}
function respondenteValue(){ return segVal('seg-respondente'); }
function estanciaValue(){ return ESTANCIA; }
function renderMuerteTipo(){ const nat=segVal('seg-muerte-tipo')==='natimorto'; if(ayudaBoton&&ayudaBoton.opc) ayudaBoton.opc.filtro = nat ? esVaca : null; $('lbl-boton').textContent = nat ? 'Nº da mãe (vaca que abortou / pariu morto)' : 'Nº do animal (anca ou brinco)'; $('f-boton').placeholder = nat ? 'Digite o nº da vaca' : 'Digite o nº da anca ou do brinco'; $('lbl-foto-animal').textContent = nat ? 'Foto do natimorto / aborto' : 'Foto do animal morto'; $('lbl-foto-boton').textContent = nat ? 'Foto do brinco da mãe' : 'Foto do brinco'; fillSelect($('f-causa'), nat?CAUSAS_NATIMORTO:CAUSAS_MUERTE, '— Escolher causa —'); }
function animalRef(inp){ // o que se guarda de um animal digitado: nº escrito + o que a base sabe
  const a=IDX.porId.get(inp.dataset.id||'')||null; const txt=(inp.value||'').trim();
  return { nro:txt, animal_id:a?animalId(a):null, anca:a?(a.anca||null):null, ano:a?(a.ano||null):null, brinco:a?(a.brinco||null):null, cat:a?(a.cat||null):null, lote:a?(loteNome(a)||null):null, en_base:!!a };
}
function refDesdeTexto(txt){ const r=animalPorNumero(txt); const a=r&&r.a?r.a:null; return { nro:(txt||'').trim(), animal_id:a?animalId(a):null, anca:a?(a.anca||null):null, ano:a?(a.ano||null):null, brinco:a?(a.brinco||null):null, cat:a?(a.cat||null):null, lote:a?(loteNome(a)||null):null, en_base:!!a, ambiguo:!!(r&&r.varios) }; }
function collectForm(){ // DOM -> estado serializável (rascunho)
  return { step, tipo, respondente:respondenteValue(), estancia:ESTANCIA, fecha:$('f-fecha').value, lote:$('f-lote').value.trim(), piquete:$('f-piquete').value.trim(), ubicacion,
    camiones:camiones.map(c=>({chapa:c.chapa||'',fotos:fotosCamion(c)})), cotas:cotas.map(c=>({texto:c.texto||'',foto:c.foto||null,fallo:!!c.fallo,fallo_msg:c.fallo_msg||null,manual:c.manual||null})), bastones:bastones.slice(), balanzas:balanzas.slice(), raza:$('seg-raza').dataset.value||'', cantidad:$('f-cantidad').value,
    muerte_tipo:segVal('seg-muerte-tipo'), boton:$('f-boton').value, boton_id:$('f-boton').dataset.id||'', causa:$('f-causa').value,
    madre:$('f-madre').value, madre_id:$('f-madre').dataset.id||'', cria_num:$('f-cria-num').value, sexo:$('seg-sexo').dataset.value||'', raca_cria:segVal('seg-raca-cria'), cria_boton:$('f-cria-boton').value,
    perdida_boton:$('f-perdida-boton').value, perdida_id:$('f-perdida-boton').dataset.id||'', perdida_novo:$('f-perdida-novo').value, obs:$('f-obs').value,
    enf_animais:enfAnimais.slice(), enf_tipo:segVal('seg-enf-tipo'), enf_outra:$('f-enf-outra').value,
    tp:{ lote:$('f-tp-lote').value.trim(), origem:$('f-tp-origem').value.trim(), destino:$('f-tp-destino').value.trim(), cabecas:$('f-tp-cabecas').value, peso:$('f-tp-peso').value },
    tl_animais:tlAnimais.slice(), tl:{ origem:$('f-tl-origem').value.trim(), destino:$('f-tl-destino').value.trim(), peso:$('f-tl-peso').value },
    rep_tipo:segVal('seg-rep-tipo'), rep_iatf:repIatf.map(x=>Object.assign({},x)), rep_dg:repDg.map(x=>Object.assign({},x)),
    proveniencia:segVal('seg-proveniencia'), prov_manual:provManual, med_modo:segVal('seg-medic-modo'), med_motivo:medMotivo, med_commed:medComMed, med_rotina:medRotina, med_enf:medEnf, med_enf_outra:medEnfOutra, med_peso:medPeso, med_proto:medProto, med_brincos:medBrincos.slice(), med_items:medItems.map(x=>Object.assign({},x)), med_archivo:medArchivo,
    ids:{enf:Object.assign({},enfIds), tl:Object.assign({},tlIds), rep:Object.assign({},repIds), med:Object.assign({},medIds)},
    inc:JSON.parse(JSON.stringify(inc)), fotos:Object.assign({},fotos) }; }
function applyForm(s){ // estado -> DOM
  if(s.tipo) setTipo(s.tipo); inc=Object.assign(incVacio(), s.inc||{}); const ids=s.ids||{}; enfIds=Object.assign({},ids.enf||{}); tlIds=Object.assign({},ids.tl||{}); repIds=Object.assign({},ids.rep||{}); medIds=Object.assign({},ids.med||{});
  if(s.respondente && RESPONDENTES.includes(s.respondente)) setSeg($('seg-respondente'), s.respondente);
  if(s.fecha) $('f-fecha').value=s.fecha; $('f-lote').value=s.lote||''; $('f-piquete').value=s.piquete||''; $('det-lote').open=!!(s.lote||s.piquete);
  ubicacion=s.ubicacion||null; renderUbic();
  camiones=(s.camiones&&s.camiones.length)?s.camiones.map(c=>({chapa:c.chapa||'',fotos:fotosCamion(c)})):[{chapa:'',fotos:[]}];
  bastones=(s.bastones||[]).slice(); balanzas=(s.balanzas||[]).slice(); consolidar(); renderBaston(); cotas=(s.cotas&&s.cotas.length)?s.cotas.map(c=>({texto:c.texto||'',foto:c.foto||null,fallo:!!c.fallo,fallo_msg:c.fallo_msg||null,manual:c.manual||null})):[{texto:'',foto:null}]; renderCamiones(); renderCotas(); setSeg($('seg-raza'),s.raza||''); $('f-cantidad').value=s.cantidad||'';
  setSeg($('seg-muerte-tipo'), s.muerte_tipo||''); renderMuerteTipo(); $('f-boton').value=s.boton||''; if(s.boton_id) ayudaBoton.set(s.boton_id); else if(s.boton) ayudaBoton.render(); $('f-causa').value=s.causa||'';
  $('f-madre').value=s.madre||''; if(s.madre_id) ayudaMadre.set(s.madre_id); else if(s.madre) ayudaMadre.render(); $('f-cria-num').value=s.cria_num||''; setSeg($('seg-sexo'),s.sexo||''); setSeg($('seg-raca-cria'),s.raca_cria||''); $('f-cria-boton').value=s.cria_boton||''; checarCriaNum();
  $('f-perdida-boton').value=s.perdida_boton||''; if(s.perdida_id) ayudaPerdida.set(s.perdida_id); else if(s.perdida_boton) ayudaPerdida.render(); $('f-perdida-novo').value=s.perdida_novo||''; $('f-obs').value=s.obs||'';
  enfAnimais=(s.enf_animais&&s.enf_animais.length)?s.enf_animais.slice():['']; setSeg($('seg-enf-tipo'), s.enf_tipo||''); $('f-enf-outra').value=s.enf_outra||''; $('wrap-enf-outra').style.display = s.enf_tipo==='Outra'?'flex':'none';
  const tp=s.tp||{}; $('f-tp-lote').value=tp.lote||''; $('f-tp-origem').value=tp.origem||''; $('f-tp-destino').value=tp.destino||''; $('f-tp-cabecas').value=tp.cabecas||''; $('f-tp-peso').value=tp.peso||'';
  tlAnimais=(s.tl_animais&&s.tl_animais.length)?s.tl_animais.slice():['']; const tl=s.tl||{}; $('f-tl-origem').value=tl.origem||''; $('f-tl-destino').value=tl.destino||''; $('f-tl-peso').value=tl.peso||'';
  setSeg($('seg-rep-tipo'), s.rep_tipo||''); repIatf=(s.rep_iatf&&s.rep_iatf.length)?s.rep_iatf.map(x=>Object.assign({animal:'',touro:''},x)):[{animal:'',touro:''}]; repDg=(s.rep_dg&&s.rep_dg.length)?s.rep_dg.map(x=>Object.assign({animal:'',resultado:''},x)):[{animal:'',resultado:''}];
  setSeg($('seg-proveniencia'),s.proveniencia||''); provManual=!!s.prov_manual; setSeg($('seg-medic-modo'),s.med_modo||''); medBrincos=(s.med_brincos&&s.med_brincos.length)?s.med_brincos.slice():['']; medItems=(s.med_items&&s.med_items.length)?s.med_items.map(x=>({nombre:x.nombre||'',dosis:x.dosis!=null?String(x.dosis):'',unidad:x.unidad||'',proto:!!x.proto,via:x.via||'',dias:x.dias||''})):[{nombre:'',dosis:'',unidad:''}]; medEnf=s.med_enf||''; medEnfOutra=s.med_enf_outra||''; medPeso=s.med_peso||''; medProto=s.med_proto||null; medMotivo=s.med_motivo||(s.med_enf?'enfermidade':''); medComMed=s.med_commed||(s.med_enf?'sim':''); medRotina=s.med_rotina||''; medPintarCampos(); medArchivo=s.med_archivo||null; renderMedSimple(); renderMedPanel(); renderEnf(); renderTl(); renderRep();
  fotos={animal:null,boton:null,perdida:null,nacimiento:null,medic:null,enfermidade:null}; Object.keys(s.fotos||{}).forEach(k=>{ if(k in fotos) setFoto(k,s.fotos[k]); });
  renderCsv(); renderBaston(); refreshIds(); checkCotas();
  step=Math.min(Math.max(s.step||1,1),2); renderStep(); dirty=false;
}
function recordToForm(r){ // registro salvo -> estado do formulário (para editar)
  const d=r.datos||{}; let b=null;
  const animBascula=(d.animales||[]).filter(a=>!a.fuente||a.fuente!=='baston').map(a=>(a.peso_fuente&&a.peso_fuente!=='bascula')?Object.assign({},a,{peso_kg:null}):a);
  const incPrev=incVacio(); (d.animales||[]).forEach(a=>{ if(a.peso_fuente==='historico'&&a.peso_kg!=null) incPrev.hist[a.ide]={peso_kg:a.peso_kg, fecha:a.peso_fecha||null, registro_id:a.peso_registro_id||null}; if(a.peso_fuente==='manual'&&a.peso_kg!=null) incPrev.manual[a.ide]=String(a.peso_kg); }); if(d.pesos_completados){ incPrev.modo=d.pesos_completados.modo||''; incPrev.hist_buscado=!!d.pesos_completados.buscado_en_base; incPrev.hist_msg=d.pesos_completados.nota_base||''; } (d.inconformidades||[]).forEach(x=>{ if(x.justificacion) incPrev.just[x.tipo]=x.justificacion; });
  if(animBascula.length){ const pesos=animBascula.map(a=>a.peso_kg).filter(p=>p!==null&&p!==undefined); b={ nombre:(r.archivo_balanza&&r.archivo_balanza.nombre)||'arquivo anterior', columna_ide:'IDE', columna_peso:'Peso', filas:animBascula.length, animales:animBascula.map(a=>({ide:a.ide,peso_kg:a.peso_kg===undefined?null:a.peso_kg})), invalidos:[], duplicados:[], ids_sin_peso:animBascula.filter(a=>a.peso_kg==null).map(a=>a.ide), avisos:[], cota_archivo:d.cota_archivo||null, guia_archivo:d.guia_archivo||null, fecha_pesaje:d.fecha_pesaje||null, peso_total_kg:pesos.length?+pesos.reduce((x,y)=>x+y,0).toFixed(1):null, peso_promedio_kg:pesos.length?+(pesos.reduce((x,y)=>x+y,0)/pesos.length).toFixed(1):null, sin_peso:animBascula.length-pesos.length }; }
  const a=r.adjuntos||{};
  const fp=(d.proveniencia==='externo'&&a.fotos_camion)?a.fotos_camion:(a.fotos_precinto||[]); const fpArr=x=>Array.isArray(x)?x.filter(Boolean):(x?[x]:[]); const cam=(d.camiones&&d.camiones.length)?d.camiones.map((c,i)=>({chapa:c.chapa||'',fotos:fpArr(fp[i])})):[];
  const bast=(d.baston&&d.baston.ids&&d.baston.ids.length)?{ nombre:d.baston.nombre||'bastão anterior', columna_ide:'IDE', columna_peso:null, filas:d.baston.ids.length, animales:d.baston.ids.map(ide=>({ide,peso_kg:null})), invalidos:[], duplicados:[], ids_sin_peso:[], avisos:[], cota_archivo:null, guia_archivo:null, fecha_pesaje:d.baston.fecha||null, peso_total_kg:null, peso_promedio_kg:null, sin_peso:d.baston.ids.length }:null;
  const fg=a.fotos_guia||[]; const cts=(d.cotas&&d.cotas.length)?d.cotas.map((c,i)=>(c.modo==='manual'||!c.cota_qr)?{texto:'',foto:fg[i]||null,fallo:true,fallo_msg:c.motivo_manual||'QR não lido',manual:{guia:c.nro_guia||'',cota:c.cota_nro||'',cantidad:c.total_declarado!=null?String(c.total_declarado):''}}:{texto:c.cota_qr,foto:fg[i]||null}):[];
  const m=d.madre||{}; const an=d.animal||{};
  const mapaIds=(lista,k1,k2)=>{ const o={}; (lista||[]).forEach(x=>{ if(x&&x[k2]&&x[k1]) o[String(x[k1])]=x[k2]; }); return o; };
  const ids={ enf:r.tipo_evento==='enfermidade'?mapaIds(d.animales,'nro','animal_id'):{}, tl:r.tipo_evento==='transf_lote'?mapaIds(d.animales,'nro','animal_id'):{}, rep:r.tipo_evento==='reprodutivo'?mapaIds(d.filas,'nro','animal_id'):{}, med:r.tipo_evento==='medicamento'?Object.assign(mapaIds(d.aplicaciones,'brinco','animal_id'),mapaIds(d.animales,'nro','animal_id')):{} };
  return { step:1, inc:incPrev, ids, tipo:r.tipo_evento, respondente:r.respondente, fecha:r.fecha_evento, lote:r.lote_controlpasto||'', piquete:r.piquete||'', camiones:cam, cotas:cts, raza:d.raza||'', cantidad:d.cantidad_animales!=null?String(d.cantidad_animales):'',
    bastones:bast?[bast]:[], balanzas:b?[b]:[], ubicacion:d.ubicacion||null,
    muerte_tipo:d.tipo_morte||(r.tipo_evento==='mortalidad'?'vivo':''), boton:r.tipo_evento==='mortalidad'?(an.nro||d.nro_boton||''):'', boton_id:r.tipo_evento==='mortalidad'?(an.animal_id||''):'', causa:d.causa_probable||'',
    madre:r.tipo_evento==='nacimiento'?(m.nro||d.madre||''):'', madre_id:r.tipo_evento==='nacimiento'?(m.animal_id||''):'', cria_num:d.nro_cria||'', sexo:d.sexo_cria||'', raca_cria:d.raca_cria||'', cria_boton:d.nro_boton_cria||'',
    perdida_boton:r.tipo_evento==='perdida_boton'?(an.nro||d.nro_boton||''):'', perdida_id:r.tipo_evento==='perdida_boton'?(an.animal_id||''):'', perdida_novo:d.brinco_novo||'', obs:r.observaciones||'',
    enf_animais:r.tipo_evento==='enfermidade'?(d.animales||[]).map(x=>x.nro):[''], enf_tipo:r.tipo_evento==='enfermidade'?(ENF_TIPOS.includes(d.tipo_enfermidade)?d.tipo_enfermidade:(d.tipo_enfermidade?'Outra':'')):'', enf_outra:(r.tipo_evento==='enfermidade'&&!ENF_TIPOS.includes(d.tipo_enfermidade))?(d.tipo_enfermidade||''):'',
    tp:r.tipo_evento==='transf_pasto'?{ lote:d.lote||'', origem:d.pasto_origen||'', destino:d.pasto_destino||'', cabecas:d.cabecas!=null?String(d.cabecas):'', peso:d.peso_estimado_kg!=null?String(d.peso_estimado_kg):'' }:{},
    tl_animais:r.tipo_evento==='transf_lote'?(d.animales||[]).map(x=>x.nro):[''], tl:r.tipo_evento==='transf_lote'?{ origem:d.lote_origen||'', destino:d.lote_destino||'', peso:d.peso_estimado_kg!=null?String(d.peso_estimado_kg):'' }:{},
    rep_tipo:r.tipo_evento==='reprodutivo'?(d.protocolo||''):'', rep_iatf:(r.tipo_evento==='reprodutivo'&&d.protocolo==='iatf')?(d.filas||[]).map(x=>({animal:x.nro,touro:x.touro||''})):[{animal:'',touro:''}], rep_dg:(r.tipo_evento==='reprodutivo'&&d.protocolo==='diagnostico')?(d.filas||[]).map(x=>({animal:x.nro,resultado:x.resultado||''})):[{animal:'',resultado:''}],
    proveniencia:d.proveniencia||'', prov_manual:!!d.proveniencia, med_modo:d.modo||'', med_motivo:r.tipo_evento==='medicamento'?(d.motivo||(d.enfermidade?'enfermidade':'rotina')):'', med_commed:r.tipo_evento==='medicamento'?(d.com_medicacao===false?'nao':'sim'):'', med_rotina:r.tipo_evento==='medicamento'?(d.rotina||''):'', med_enf:r.tipo_evento==='medicamento'?(d.enfermidade_id||(d.enfermidade?'outra':'')):'', med_enf_outra:(r.tipo_evento==='medicamento'&&(d.enfermidade_id==='outra'||(!d.enfermidade_id&&d.enfermidade)))?(d.enfermidade||''):'', med_peso:(r.tipo_evento==='medicamento'&&d.peso_estimado_kg!=null)?String(d.peso_estimado_kg):'', med_proto:r.tipo_evento==='medicamento'?(d.protocolo_marcados||null):null, med_brincos:(d.modo==='simple'&&d.animales&&d.animales.length)?d.animales.map(x=>x.nro):(d.modo==='simple'&&d.aplicaciones&&d.aplicaciones.length)?[...new Set(d.aplicaciones.map(p=>p.brinco))]:[''], med_items:(d.modo==='simple'&&d.aplicaciones&&d.aplicaciones.length)?medItemsDe(d.aplicaciones).map(x=>({nombre:x.medicamento||'',dosis:x.dosis!=null?String(x.dosis):'',unidad:x.unidad||''})):[{nombre:'',dosis:'',unidad:''}], med_archivo:(d.modo==='masiva'&&d.aplicaciones)?{ nombre:(d.archivo&&d.archivo.nombre)||'planilha anterior', filas:d.aplicaciones.map(p=>({brinco:p.brinco,medicamento:p.medicamento,codigo_articulo:p.codigo_articulo||null,en_lista:!!p.en_lista,dosis:p.dosis,unidad:p.unidad})), errores:[] }:null,
    fotos:{ animal:a.foto_animal||null, boton:a.foto_boton||null, perdida:a.foto_ocurrido||null, nacimiento:a.foto_nacimiento||null, medic:a.foto_medicamento||null, enfermidade:a.foto_enfermidade||null } };
}
function hayAlgo(s){ const hayCamion=s.camiones.some(c=>c.chapa||(c.fotos&&c.fotos.length)), hayCota=s.cotas.some(c=>c.texto||c.foto||(c.manual&&(c.manual.guia||c.manual.cota)));
  return !!(s.tipo || hayCamion || hayCota || s.bastones.length || s.balanzas.length || s.piquete || s.boton || s.madre || s.perdida_boton || Object.values(s.fotos).some(Boolean) || s.lote || s.obs); }
async function saveDraft(silent){
  const dirtyAntes=dirty; dirty=false;
  const s=collectForm(); if(!hayAlgo(s)){ if(!silent) toast('Ainda não há nada para salvar.'); return false; }
  try{
    const prev=await dbGet(formId); const ahora=new Date().toISOString();
    if(prev && prev.estado!=='borrador'){ // edição de um registro já salvo: as mudanças ficam à parte, sem tocar o registro
      if(!editing || editing.id!==formId) return false;
      prev.edicion={estado:s, fecha:ahora}; prev.guardado_en=ahora; prev.nube=Object.assign({},prev.nube||{},{pendiente:true}); await dbPut(prev);
      programarSubida(); pintarAutosave(); if(!silent) toast('Mudanças salvas'); return true; }
    const w=prev||{id:formId, creado_en:ahora, estado:'borrador', envios:[], historial:[], version:0};
    w.estado='borrador'; w.borrador=s; w.actualizado_en=ahora; w.guardado_en=ahora; w.resumen={tipo:s.tipo, estancia:ESTANCIA, fecha:s.fecha, respondente:s.respondente}; w.nube=Object.assign({},w.nube||{},{pendiente:true});
    if(!w.historial.length) logEntry(w,'rascunho criado');
    await dbPut(w); programarSubida(); pintarAutosave(); if(!silent) toast('Salvo'); return true;
  }catch(e){ dirty=dirty||dirtyAntes; throw e; }
}
function hhmm(iso){ try{ const d=new Date(iso); return isNaN(d)?'':pad(d.getHours())+':'+pad(d.getMinutes()); }catch(e){ return ''; } }
async function pintarAutosave(){ const e=$('autosave'); if(!e) return; let w=null; try{ w=formId?await dbGet(formId):null; }catch(x){}
  if(!w || (w.estado!=='borrador' && !w.edicion)){ e.className='autosave off'; e.textContent='💾 O que você escreve é salvo sozinho, mesmo fechando o app.'; return; }
  const n=w.nube||{}; e.className='autosave'; e.textContent='✓ Salvo no telefone '+hhmm(w.guardado_en||w.actualizado_en)+' · '+(n.subido_en&&!n.pendiente?'☁ cópia na nuvem '+hhmm(n.subido_en):(!navigator.onLine||n.error||!cfg.endpoint)?'☁ a cópia sobe sozinha quando houver sinal':'☁ subindo cópia…'); }
async function openDraft(w){ resetForm(); formId=w.id; applyForm(w.borrador||{}); show('scr-form'); pintarAutosave(); }
async function openEdit(w){ resetForm(); formId=w.id; editing=w; const ed=w.edicion; applyForm(ed?ed.estado:recordToForm(w.registro)); const bn=$('edit-banner'); bn.className='msg warn'; bn.textContent='Editando o registro '+w.id.slice(0,8)+' (versão '+(w.version||1)+'). Ao salvar, será preciso publicá-lo de novo no banco de dados.'+(ed?' Continua a edição não terminada de '+fmtDT(ed.fecha)+'.':'');
  if(ed){ const b=document.createElement('button'); b.type='button'; b.className='btn small'; b.style.marginTop='8px'; b.textContent='↺ Descartar essas mudanças e começar de novo'; b.addEventListener('click',async()=>{ if(!confirm('Descartar as mudanças não terminadas e voltar ao que estava salvo?')) return; autoOff=true; await enCola(async()=>{ const w2=await dbGet(w.id); if(w2){ delete w2.edicion; w2.nube=Object.assign({},w2.nube||{},{pendiente:w2.estado!=='enviado'}); await dbPut(w2); } }); if(w.estado==='enviado') borrarNube(w.id); openEdit(await dbGet(w.id)); }); bn.appendChild(document.createElement('br')); bn.appendChild(b); }
  bn.classList.remove('hidden'); show('scr-form'); pintarAutosave(); }
function renderGroups(){ // quais blocos do passo 2 aparecem, segundo o tipo
  const sh=(id,v)=>{ $(id).style.display=v?'flex':'none'; };
  sh('grp-lote', ['entrada','salida','pesaje_simple','medicamento','enfermidade'].includes(tipo));
  const cam=esCamion(tipo); sh('grp-camion', cam);
  $('grp-camion-title').textContent = tipo==='salida' ? 'Caminhão que saiu' : 'Caminhão que chegou'; sh('wrap-raza', tipo==='entrada');
  sh('grp-animales', usaBalanza(tipo)); sh('wrap-cantidad', usaBalanza(tipo) && tipo!=='pesaje_simple'); $('grp-animales-title').textContent = tipo==='pesaje_simple' ? 'Pesagem' : 'Animais'; sh('wrap-baston', usaBalanza(tipo) && !esPesaje(tipo)); $('lbl-bascula').textContent = tipo==='pesaje_simple' ? 'Arquivos da balança (brinco e peso)' : 'Arquivo da balança (brinco e peso) · obrigatório para fechar o registro'; $('hint-pesaje-simple').classList.toggle('hidden', tipo!=='pesaje_simple');
  sh('grp-muerte', tipo==='mortalidad'); sh('grp-nac', tipo==='nacimiento'); sh('grp-perdida', tipo==='perdida_boton'); sh('grp-enf', tipo==='enfermidade'); sh('grp-tpasto', tipo==='transf_pasto'); sh('grp-tlote', tipo==='transf_lote'); sh('grp-rep', tipo==='reprodutivo');
  sh('grp-medic', tipo==='medicamento'); const mm=segVal('seg-medic-modo'); sh('medic-simple', tipo==='medicamento' && mm==='simple'); sh('medic-masiva', tipo==='medicamento' && mm==='masiva'); if(tipo==='medicamento') medVisibilidade();
  const rt=segVal('seg-rep-tipo'); sh('rep-iatf', tipo==='reprodutivo' && rt==='iatf'); sh('rep-dg', tipo==='reprodutivo' && rt==='diagnostico');
  if(cam){ autoProveniencia(); renderCamiones(); }
  refreshIds();
}
function renderStep(){
  ['step1','step2','step-inc','step3'].forEach((id,i)=>$(id).style.display = (i+1===step)?'flex':'none');
  const hayInc = step>=2 && calcInconformidades().length>0; const total = hayInc?4:3; const mostrado = (step===4 && !hayInc) ? 3 : step;
  const spans=$('steps').querySelectorAll('span'); spans.forEach((s,i)=>{ s.style.display = i<total ? '' : 'none'; s.classList.toggle('done', i<mostrado); });
  $('step-label').textContent='Passo '+mostrado+' de '+total;
  $('ab-back').textContent = step===1 ? '✕ Sair' : '‹ Voltar';
  $('ab-next').textContent = step===4 ? '✓ Salvar' : 'Continuar ›';
  $('ab-draft').style.display = step>1 ? '' : 'none';
  document.body.className = tipo ? 'tipo-'+tipo : '';
  if(step===2) renderGroups();
  if(step===3) renderInconformidades();
  if(step===4) renderReview();
  window.scrollTo(0,0);
}
/* ---------- inconformidades: diferenças guia/bastão/contados e animais sem peso ---------- */
function promedioBascula(){ const p=unionAnimales().map(a=>a.peso_kg).filter(x=>x!==null&&x!==undefined); return p.length?+(p.reduce((a,b)=>a+b,0)/p.length).toFixed(1):null; }
/* dados obrigatórios: o que falta pode ser justificado (página de inconformidades); o que está mal escrito ou define o formulário, não */
const BLOQUEA=/deve ser numérico|não é coerente|mesma placa|mesmo número|repetid|não pode ser|não é válido|também consta|linhas? com erro|nenhuma linha válida|carga simples ou|animal vivo ou natimorto|IATF ou diagnóstico|já foi usado|mais de um animal|não consta na base|escolha na lista|igual ao de origem|igual ao de destino/i;
function separarErrores(e){ return {bloq:e.filter(x=>BLOQUEA.test(x)), falt:e.filter(x=>!BLOQUEA.test(x))}; }
function faltantesForm(){ if(!tipo) return []; try{ return separarErrores(validate2()).falt; }catch(e){ return []; } }
function calcInconformidades(){
  const out=[]; faltantesForm().forEach(msg=>out.push({ id:'falta:'+msg, tipo:'faltante', titulo:msg.replace(/\.$/,''), detalle:'Dado obrigatório sem preencher. Volte e complete, ou explique aqui por que não deu.' }));
  if(!usaBalanza(tipo) || tipo==='pesaje_simple') return out;
  const lista=unionAnimales(); const n=lista.length; const q=parseInt($('f-cantidad').value,10); const ref=(esMovimiento()&&baston)?'o bastão':'o arquivo'; const refN=(esMovimiento()&&baston)?'identificações lidas com o bastão':'animais no arquivo da balança';
  if(esCamion(tipo)){ const rc=resumenCotas(); if(rc.total!==null && n>0 && rc.total!==n) out.push({ id:'guia_vs_lista', titulo:(rc.cantidad>1?'As guias declaram ':'A guia declara ')+rc.total+' animais e '+ref+' tem '+n, detalle:(rc.cantidad>1?'Soma das '+rc.cantidad+' guias (COTAs): ':'Guia (COTA): ')+rc.total+' animais · '+refN+': '+n+' · diferença: '+(n-rc.total>0?'+':'')+(n-rc.total)+'.' }); }
  if(!isNaN(q) && n>0 && q!==n) out.push({ id:'contados_vs_lista', titulo:'Contaram-se '+q+' animais e '+ref+' tem '+n, detalle:'Quantidade contada à mão: '+q+' · '+refN+': '+n+' · diferença: '+(n-q>0?'+':'')+(n-q)+'.' });
  const sp=lista.filter(a=>a.peso_kg===null).map(a=>a.ide); if(sp.length) out.push({ id:'sin_peso', titulo:sp.length+(sp.length===1?' animal sem peso':' animais sem peso')+' de balança'+(n?' (de '+n+')':''), detalle:'', ides:sp });
  return out;
}
function renderInconformidades(){
  const list=$('inc-list'); list.innerHTML=''; const incs=calcInconformidades(); $('err3').classList.add('hidden');
  if(!incs.length){ list.appendChild(el('div','msg ok','Não há inconformidades: pode continuar.')); return; }
  const volver=()=>{ step=2; renderStep(); setTimeout(()=>{ const g=$('grp-animales'); if(g) g.scrollIntoView({block:'start'}); },60); };
  incs.forEach(x=>{ const card=document.createElement('div'); card.className='card stack'; card.dataset.inc=x.id;
    if(x.tipo==='faltante'){
      card.classList.add('inc-falta'); card.innerHTML='<div class="inc-title"></div><div class="hint"></div><div class="row"><button class="btn" type="button" data-volver>‹ Voltar e completar</button></div><label class="f"><span class="req">Por que não deu para completar?</span><textarea data-just style="min-height:64px;font-family:var(--font-body);font-size:16px" placeholder="Ex.: o arquivo da balança é carregado amanhã"></textarea></label>';
      card.querySelector('.inc-title').textContent='✎ '+x.titulo; card.querySelector('.hint').textContent=x.detalle; card.querySelector('[data-volver]').addEventListener('click',volver);
      const ta=card.querySelector('[data-just]'); ta.value=inc.just[x.id]||''; ta.addEventListener('input',e=>{ inc.just[x.id]=e.target.value; dirty=true; });
    } else if(x.id!=='sin_peso'){
      card.innerHTML='<div class="inc-title"></div><div class="hint"></div><div class="row"><button class="btn" type="button" data-volver>‹ Voltar e corrigir</button></div><label class="f"><span class="req">Justificativa (se os dados estão certos assim)</span><textarea data-just style="min-height:70px;font-family:var(--font-body);font-size:16px" placeholder="Explique por que não batem"></textarea></label>';
      card.querySelector('.inc-title').textContent='⚠ '+x.titulo; card.querySelector('.hint').textContent=x.detalle; card.querySelector('[data-volver]').addEventListener('click',volver);
      const ta=card.querySelector('[data-just]'); ta.value=inc.just[x.id]||''; ta.addEventListener('input',e=>{ inc.just[x.id]=e.target.value; dirty=true; });
    } else {
      const rest=x.ides.filter(i=>!(inc.hist[i]&&inc.hist[i].peso_kg!=null)); const prom=promedioBascula(); const nPes=unionAnimales().filter(a=>a.peso_kg!==null).length;
      card.innerHTML='<div class="inc-title"></div><div class="hint">O peso de cada animal sai sempre da balança; se não há, do último peso no banco de dados (até 60 dias antes, o mais recente); e se também não há, do que você escolher aqui.</div><div class="mono" style="font-size:13px;white-space:pre-wrap" data-ides></div>'
        +'<div class="row"><button class="btn" type="button" data-buscar>🔎 Buscar último peso no banco de dados</button><button class="btn" type="button" data-volver>‹ Voltar e corrigir</button></div><div class="msg hidden" data-hist></div>'
        +'<div class="stack" data-resto><span style="font-weight:600;color:var(--ink-2)" data-resto-title></span><div class="seg" data-modo><button type="button" data-v="manual">Escrever o peso</button><button type="button" data-v="promedio">Média dos pesados</button><button type="button" data-v="sin">Deixar sem peso</button></div>'
        +'<div class="pesos-list hidden" data-manual-list></div><div class="msg hidden" data-prom></div><label class="f hidden" data-sin-wrap><span class="req">Justificativa</span><textarea data-just style="min-height:60px;font-family:var(--font-body);font-size:16px" placeholder="Por que ficam sem peso"></textarea></label></div>';
      card.querySelector('.inc-title').textContent='⚠ '+x.titulo;
      card.querySelector('[data-ides]').textContent=x.ides.slice(0,40).map(i=>i+(inc.hist[i]&&inc.hist[i].peso_kg!=null?'  → '+inc.hist[i].peso_kg+' kg (base, '+fmtDate(inc.hist[i].fecha||'')+')':'')).join('\n')+(x.ides.length>40?'\n… e mais '+(x.ides.length-40):'');
      card.querySelector('[data-volver]').addEventListener('click',volver);
      const hb=card.querySelector('[data-buscar]'); hb.textContent=(inc.hist_buscado?'↻ Buscar de novo':'🔎 Buscar último peso')+' no banco de dados'; hb.addEventListener('click',()=>buscarPesosHist(x.ides));
      const hm=card.querySelector('[data-hist]'); if(inc.hist_msg){ hm.textContent=inc.hist_msg; hm.className='msg '+(Object.keys(inc.hist).length?'ok':'warn'); } else hm.classList.add('hidden');
      const resto=card.querySelector('[data-resto]'); if(!rest.length){ resto.innerHTML='<div class="msg ok">Todos os pesos foram completados com o banco de dados.</div>'; list.appendChild(card); return; }
      card.querySelector('[data-resto-title]').textContent= rest.length===1 ? 'Para o animal que segue sem peso:' : 'Para '+(rest.length===x.ides.length?'estes '+rest.length+' animais':'os '+rest.length+' que seguem sem peso')+':';
      const seg=card.querySelector('[data-modo]'); setSeg(seg, inc.modo||''); seg.querySelectorAll('button').forEach(b=>b.addEventListener('click',()=>{ inc.modo=b.dataset.v; dirty=true; renderInconformidades(); }));
      const ml=card.querySelector('[data-manual-list]'); if(inc.modo==='manual'){ ml.classList.remove('hidden'); rest.forEach(ide=>{ const s=document.createElement('span'); s.textContent=ide; const inp=document.createElement('input'); inp.type='number'; inp.inputMode='decimal'; inp.step='0.1'; inp.min='1'; inp.placeholder='kg'; inp.value=inc.manual[ide]||''; inp.addEventListener('input',e=>{ inc.manual[ide]=e.target.value; dirty=true; }); ml.appendChild(s); ml.appendChild(inp); }); }
      const pm=card.querySelector('[data-prom]'); if(inc.modo==='promedio'){ pm.classList.remove('hidden'); pm.className='msg '+(prom!==null?'ok':'bad'); pm.textContent= prom!==null ? 'Vai usar '+prom+' kg: média dos '+nPes+' animais com peso de balança neste registro.' : 'Não há animais com peso de balança neste registro: não dá para usar a média. Escreva os pesos ou deixe sem peso.'; }
      const sw=card.querySelector('[data-sin-wrap]'); if(inc.modo==='sin'){ sw.classList.remove('hidden'); const ta=sw.querySelector('textarea'); ta.value=inc.just.sin_peso||''; ta.addEventListener('input',e=>{ inc.just.sin_peso=e.target.value; dirty=true; }); }
    }
    list.appendChild(card); });
}
async function buscarPesosHist(ides){
  if(!navigator.onLine||!cfg.endpoint){ toast('Sem sinal (ou sem servidor configurado): para buscar no banco de dados é preciso conexão.'); return; }
  const btn=document.querySelector('#inc-list [data-buscar]'); if(btn){ btn.disabled=true; btn.textContent='Buscando…'; }
  try{ const res=await fetch(cfg.endpoint,{method:'POST', body:api({tipo:'pesos', ides, fecha:$('f-fecha').value||todayISO(), dias:60, estancia:ESTANCIA, excluir:formId}), redirect:'follow'}); const txt=await res.text(); let j={}; try{ j=JSON.parse(txt); }catch(e){} if(!res.ok||j.ok===false) throw new Error(j.error||('HTTP '+res.status));
    inc.hist={}; Object.keys(j.pesos||{}).forEach(ide=>{ const p=j.pesos[ide]; if(p&&p.peso_kg!=null&&!isNaN(Number(p.peso_kg))) inc.hist[ide]={peso_kg:Number(p.peso_kg), fecha:p.fecha||null, registro_id:p.registro_id||null, tipo:p.tipo_evento||null}; });
    const n=Object.keys(inc.hist).length; inc.hist_buscado=true; inc.hist_msg=(n ? 'O banco de dados tem o último peso (até 60 dias antes) de '+n+' de '+ides.length+(ides.length===1?' animal':' animais')+'.' : 'Nenhum animal tem peso no banco de dados nos 60 dias anteriores à data do registro.')+' Consultado em '+fmtDT(new Date().toISOString()); dirty=true; }
  catch(e){ inc.hist_msg='Não foi possível consultar o banco de dados ('+(e.message||e)+'). Pode tentar de novo ou completar os pesos aqui.'; inc.hist={}; }
  renderInconformidades();
}
function validate3(){
  const e=[]; calcInconformidades().forEach(x=>{
    if(x.tipo==='faltante'){ if(!(inc.just[x.id]||'').trim()) e.push('Explique por que não foi completado: '+x.titulo.charAt(0).toLowerCase()+x.titulo.slice(1)+' (ou volte e complete).'); return; }
    if(x.id!=='sin_peso'){ if(!(inc.just[x.id]||'').trim()) e.push('Justifique por que '+x.titulo.charAt(0).toLowerCase()+x.titulo.slice(1)+' (ou volte e corrija os dados).'); return; }
    const rest=x.ides.filter(i=>!(inc.hist[i]&&inc.hist[i].peso_kg!=null)); if(!rest.length) return;
    if(!inc.modo) e.push('Escolha o que fazer com os '+rest.length+' animais que seguem sem peso: escrever o peso, usar a média ou deixar sem peso.');
    else if(inc.modo==='manual'){ const faltan=rest.filter(i=>!esPeso(inc.manual[i])); if(faltan.length) e.push('Falta escrever um peso válido (1 a 3000 kg) para '+faltan.length+(faltan.length===1?' animal':' animais')+': '+faltan.slice(0,5).join(', ')+(faltan.length>5?' …':'')+'.'); }
    else if(inc.modo==='promedio'){ if(promedioBascula()===null) e.push('Não há animais com peso de balança neste registro: não dá para usar a média.'); }
    else if(inc.modo==='sin'){ if(!(inc.just.sin_peso||'').trim()) e.push('Justifique por que os animais ficam sem peso.'); } });
  return e;
}
function validate1(){
  const e=[];
  if(!respondenteValue()) e.push('Indique quem registra.');
  if(!$('f-fecha').value) e.push('Indique a data.'); else if($('f-fecha').value>todayISO()) e.push('A data não pode ser futura.');
  if(!tipo) e.push('Escolha o que passou.');
  return e;
}
function validarListaAnimais(arr, nomeSing, e, opc){ // nºs digitados: pelo menos um, sem repetidos, cada um resolvido ou aceito como novo
  opc=opc||{}; const vals=arr.map(x=>(typeof x==='string'?x:x.animal)||'').map(s=>s.trim()).filter(Boolean);
  if(!vals.length) e.push('Indique pelo menos um '+nomeSing+'.');
  const norms=vals.map(v=>soloDigitos(v)||v.toUpperCase()); if(new Set(norms).size!==norms.length) e.push('Há um nº de '+nomeSing+' repetido na lista.');
  vals.forEach(v=>{ const r=animalPorNumero(v); if(r&&r.varios){ const idEleg=opc.ids?opc.ids[v]:null; if(!idEleg || !IDX.porId.get(idEleg)) e.push('Há mais de um animal com o nº '+v+': escolha na lista qual é.'); } });
  return vals;
}
function validate2(){
  const e=[];
  if(esCamion(tipo)){
    if(esEntradaCamion() && !segVal('seg-proveniencia')) e.push('Indique de onde vêm os animais (fazenda do grupo ou fornecedor externo).');
    const ext=esExterno(); camiones.forEach((c,i)=>{ const n=camiones.length>1?' do caminhão '+(i+1):' do caminhão'; if(!(c.chapa||'').trim()) e.push('Falta a placa'+n+'.'); if(!ext && !fotosCamion(c).length) e.push('Falta a foto do lacre'+n+'.'); });
    const chapas=camiones.map(c=>(c.chapa||'').trim().toUpperCase().replace(/\s+/g,' ')).filter(Boolean); if(new Set(chapas).size!==chapas.length) e.push('Há dois caminhões com a mesma placa.');
    cotas.forEach((c,i)=>{ const n=cotas.length>1?' da COTA '+(i+1):' da COTA'; const t=(c.texto||'').trim(); const cp=t?window.CotaParser.parseCota(t):null; const leido=!!(cp&&cp.parse_ok); const man=c.manual||{}; const manualOk=!!(man.guia&&man.cota);
      if(!leido){ if(!c.fallo) e.push('Falta ler o QR'+n+' (escaneie, tire foto ou suba uma imagem do QR).'); else if(!manualOk || !man.cantidad) e.push('O QR'+n+' não pôde ser lido: tente de novo ou digite o nº da guia, o nº da COTA e a quantidade de animais da guia (os três).'); else { if(!/^\d{5,20}$/.test(man.guia)) e.push('O nº da guia'+n+' deve ser numérico.'); if(!/^\d{8,20}$/.test(man.cota)) e.push('O nº da COTA'+n+' deve ser numérico (8 a 20 dígitos).'); const qm=parseInt(man.cantidad,10); if(isNaN(qm)||qm<1) e.push('A quantidade de animais da guia'+n+' deve ser um número maior que zero.'); } }
      if(!c.foto) e.push('Falta a foto da primeira página da guia'+n+'.'); });
    const nros=cotas.map(c=>cotaNro(c.texto)||(c.manual&&c.manual.cota)||null).filter(Boolean); if(new Set(nros).size!==nros.length) e.push('Há duas COTAs com o mesmo número.');
    if(tipo==='entrada' && !$('seg-raza').dataset.value) e.push('Escolha a raça.');
  }
  if(usaBalanza(tipo)){
    const q=parseInt($('f-cantidad').value,10); if(tipo!=='pesaje_simple' && (isNaN(q)||q<1)) e.push('Indique a quantidade de animais contados.');
    if(esPesaje(tipo)){ if(!balanza) e.push('Falta carregar o arquivo da balança.'); } else if(!balanza && !baston) e.push('Falta carregar o arquivo da balança (ou, provisoriamente, o do bastão).');
  }
  if(tipo==='mortalidad'){
    const nat=segVal('seg-muerte-tipo'); if(!nat) e.push('Indique se morreu um animal vivo ou natimorto.');
    if(!$('f-boton').value.trim()) e.push(nat==='natimorto'?'Falta o nº da mãe.':'Falta o nº do animal.'); else { const r=animalPorNumero($('f-boton').value); if(r&&r.varios&&!$('f-boton').dataset.id) e.push('Há mais de um animal com o nº '+$('f-boton').value.trim()+': escolha na lista qual é.'); }
    if(!$('f-causa').value) e.push('Escolha a causa.');
    if(!fotos.animal) e.push(nat==='natimorto'?'Falta a foto do natimorto.':'Falta a foto do animal.');
    if(!fotos.boton) e.push(nat==='natimorto'?'Falta a foto do brinco da mãe.':'Falta a foto do brinco.');
    if(!ubicacion) e.push('Falta o local do ocorrido (localização do telefone ou ponto no mapa).');
  }
  if(tipo==='nacimiento'){
    if(!$('f-madre').value.trim()) e.push('Indique o nº da mãe.'); else { const r=animalPorNumero($('f-madre').value, esVaca); if(r&&r.varios&&!$('f-madre').dataset.id) e.push('Há mais de uma vaca com o nº '+$('f-madre').value.trim()+': escolha na lista qual é.'); }
    const nc=$('f-cria-num').value.trim(); if(!nc) e.push('Indique o nº do filho.'); else if(!/^\d{1,5}$/.test(nc)) e.push('O nº do filho deve ser numérico.');
    if(!$('seg-sexo').dataset.value) e.push('Indique o sexo do bezerro.'); if(!segVal('seg-raca-cria')) e.push('Indique a raça do bezerro.');
  }
  if(tipo==='enfermidade'){ validarListaAnimais(enfAnimais,'animal doente',e,{ids:enfIds}); if(!segVal('seg-enf-tipo')) e.push('Indique o tipo de enfermidade.'); if(segVal('seg-enf-tipo')==='Outra' && !$('f-enf-outra').value.trim()) e.push('Descreva a enfermidade.'); }
  if(tipo==='transf_pasto'){ const t=collectForm().tp; if(!t.lote) e.push('Indique o nome do lote.'); if(!t.destino) e.push('Indique o pasto de destino.'); else if(t.origem && norm(t.origem)===norm(t.destino)) e.push('O pasto de destino não pode ser igual ao de origem.'); const c=parseInt(t.cabecas,10); if(isNaN(c)||c<1) e.push('Indique as cabeças do lote.'); if(t.peso!=='' && !esPeso(t.peso)) e.push('O peso estimado não é válido (1 a 3000 kg).'); if(t.peso==='') e.push('Indique o peso estimado médio dos animais.'); }
  if(tipo==='transf_lote'){ validarListaAnimais(tlAnimais,'animal',e,{ids:tlIds}); const t=collectForm().tl; if(!t.destino) e.push('Indique o lote de destino.'); else if(t.origem && norm(t.origem)===norm(t.destino)) e.push('O lote de destino não pode ser igual ao de origem.'); if(t.peso==='') e.push('Indique o peso estimado dos animais.'); else if(!esPeso(t.peso)) e.push('O peso estimado não é válido (1 a 3000 kg).'); }
  if(tipo==='reprodutivo'){ const rt=segVal('seg-rep-tipo'); if(!rt) e.push('Indique se é IATF ou diagnóstico de gestação.');
    else if(rt==='iatf'){ const vals=validarListaAnimais(repIatf,'vaca',e,{ids:repIds}); repIatf.forEach((x,i)=>{ if((x.animal||'').trim() && !(x.touro||'').trim()) e.push('Falta o nome do touro na linha '+(i+1)+' (vaca '+x.animal.trim()+').'); }); }
    else { validarListaAnimais(repDg,'vaca',e,{ids:repIds}); repDg.forEach((x,i)=>{ if((x.animal||'').trim() && !x.resultado) e.push('Falta o resultado (prenhe ou vazia) na linha '+(i+1)+' (vaca '+x.animal.trim()+').'); }); } }
  if(tipo==='perdida_boton'){ if(!$('f-perdida-boton').value.trim()) e.push('Indique o animal que perdeu o brinco.'); if(!fotos.perdida) e.push('Falta a foto do animal.'); }
  if(tipo==='medicamento'){ const sem=medSemMed(); if(!medMotivo) e.push('Indique se é enfermidade ou medicação de rotina.');
    if(medMotivo==='enfermidade'){ if(!medEnf) e.push('Escolha a enfermidade.'); else if(medEnf==='outra' && !medEnfOutra.trim()) e.push('Escreva qual é a enfermidade.'); if(!medComMed) e.push('Indique se o animal foi medicado.'); }
    const prv=medProtoAtual(); if(!sem && prv && !Number(medPeso) && medProtoMarcados().some(i=>prv.meds[i].ml)) e.push('Informe o peso estimado: há doses que dependem do peso.');
    const mm=sem?'simple':segVal('seg-medic-modo'); if(!medMotivo){} else if(!mm) e.push('Indique se é carga simples ou carga em massa.');
    else if(mm==='simple'){ medValidarSimple(sem).forEach(x=>e.push(x)); }
    else { if(!medArchivo) e.push('Falta carregar a planilha com as aplicações.'); else { if(medArchivo.errores.length) e.push('A planilha tem '+medArchivo.errores.length+(medArchivo.errores.length===1?' linha com erro':' linhas com erro')+': corrija no Excel e carregue de novo.'); if(!medArchivo.filas.length) e.push('A planilha não tem nenhuma linha válida.'); } } }
  return e;
}
function showErr(id, list){ const e=$(id); if(!list.length){ e.classList.add('hidden'); return; } e.innerHTML=list.map(x=>/^<b>/.test(x)?x:'• '+esc(x)).join('<br>'); e.classList.remove('hidden'); e.scrollIntoView({block:'center'}); }
function refsLista(arr, ids){ return arr.map(x=>typeof x==='string'?x:x.animal).map(s=>(s||'').trim()).filter(Boolean).map(v=>{ const r=refDesdeTexto(v); const idSel=ids&&ids[v]; if(idSel && IDX.porId.get(idSel)){ const a=IDX.porId.get(idSel); Object.assign(r,{animal_id:animalId(a), anca:a.anca||null, ano:a.ano||null, brinco:a.brinco||null, cat:a.cat||null, lote:loteNome(a)||null, en_base:true, ambiguo:false}); } return r; }); }
function buildRecord(){
  const base=editing?editing.registro:null;
  const lote=$('f-lote').value.trim(), piq=$('f-piquete').value.trim();
  const r={ esquema:ESQUEMA, id:formId, tipo_evento:tipo, grupo:'pasto', respondente:respondenteValue(), estancia:ESTANCIA, fecha_evento:$('f-fecha').value, lote_controlpasto:lote||null, piquete:piq||null,
    creado_en:base?base.creado_en:new Date().toISOString(), modificado_en:base?new Date().toISOString():null, version:base?(base.version||1)+1:1, app_version:APP_VERSION, dispositivo:{plataforma:navigator.platform||'', agente:navigator.userAgent}, geo:base?base.geo:null, datos:{}, control:null, observaciones:$('f-obs').value.trim(), adjuntos:{} };
  const b=balanza; const animales=unionAnimales().map(a=>conExtras({ide:a.ide, peso_kg:a.peso_kg, fuente:a.fuente},a)); const ids=animales.map(a=>a.ide); const conc=conciliacion();
  if(usaBalanza(tipo)){
    const q=tipo==='pesaje_simple'?NaN:parseInt($('f-cantidad').value,10);
    const incs=calcInconformidades(); const spInc=incs.find(x=>x.id==='sin_peso'); const prom=promedioBascula(); const comp={bascula:0,historico:0,manual:0,promedio:0,sin_peso:0}; const sinPesoBascula=animales.filter(a=>a.peso_kg===null).length;
    animales.forEach(a=>{ const an=IDX.porBrinco.get(soloDigitos(a.ide)); if(an){ a.animal_id=animalId(an); a.anca=an.anca||null; a.categoria=a.categoria||an.cat||null; } if(a.peso_kg!==null&&a.peso_kg!==undefined){ a.peso_fuente='bascula'; comp.bascula++; return; } const h=inc.hist[a.ide]; if(spInc && h && h.peso_kg!=null){ a.peso_kg=h.peso_kg; a.peso_fuente='historico'; a.peso_fecha=h.fecha||null; a.peso_registro_id=h.registro_id||null; comp.historico++; return; } if(spInc && inc.modo==='manual' && esPeso(inc.manual[a.ide])){ a.peso_kg=Number(String(inc.manual[a.ide]).replace(',','.')); a.peso_fuente='manual'; comp.manual++; return; } if(spInc && inc.modo==='promedio' && prom!==null){ a.peso_kg=prom; a.peso_fuente='promedio'; comp.promedio++; return; } a.peso_fuente=null; comp.sin_peso++; });
    const sinPeso=animales.filter(a=>a.peso_kg===null).length; const pesosU=animales.map(a=>a.peso_kg).filter(p=>p!==null&&p!==undefined);
    const listaInc=incs.filter(x=>x.tipo!=='faltante').map(x=>({ tipo:x.id, titulo:x.titulo, detalle:x.detalle||null, cantidad:x.ides?x.ides.length:null, ides:x.ides||null, justificacion:(inc.just[x.id]||'').trim()||null, resolucion: x.id==='sin_peso' ? (comp.sin_peso?'ficam '+comp.sin_peso+' sem peso ('+(inc.modo==='sin'?'justificado':'sem resolver')+')':'pesos completados') : 'justificado' }));
    Object.assign(r.datos,{ cantidad_animales:isNaN(q)?null:q, cantidad_archivo:ids.length, cantidad_sin_peso:sinPeso, cantidad_sin_peso_bascula:sinPesoBascula, pesos_completados:Object.assign({modo:spInc?(inc.modo||null):null, buscado_en_base:!!(spInc&&inc.hist_buscado), nota_base:spInc?(inc.hist_msg||null):null}, comp), inconformidades:listaInc, cantidad_bascula:b?b.animales.length:0, cantidad_baston:baston?baston.animales.length:0, bascula_archivos:b?b.archivos:[],
      baston:baston?{ nombre:baston.nombre, archivos:baston.archivos, cantidad:baston.animales.length, ids:baston.animales.map(a=>a.ide), fecha:baston.fecha_pesaje||null }:null,
      conciliacion:conc?{ baston:conc.baston, bascula:conc.bascula, con_peso:conc.con_peso, sin_peso:conc.sin_peso, descartados_bascula:conc.descartados_bascula, porcentaje:conc.porcentaje, en_ambos:conc.con_peso, solo_baston:conc.sin_peso, solo_bascula:[] }:null, peso_total_kg:pesosU.length?+pesosU.reduce((x,y)=>x+y,0).toFixed(1):null, peso_promedio_kg:pesosU.length?+(pesosU.reduce((x,y)=>x+y,0)/pesosU.length).toFixed(1):null, fecha_pesaje:b?b.fecha_pesaje:null, cota_archivo:b?b.cota_archivo:null, guia_archivo:b?b.guia_archivo:null, ids_individuales:ids, animales, en_base:animales.filter(a=>a.animal_id).length });
    r.control={ cantidad_declarada:isNaN(q)?null:q, cantidad_ids:ids.length, coincide: (ids.length===0||isNaN(q)) ? null : ids.length===q, ide_invalidas:b?b.invalidos.length:0, ide_repetidas:b?b.duplicados.length:0, sin_peso:sinPeso, sin_peso_bascula:sinPesoBascula, inconformidades:listaInc.length, justificadas:listaInc.filter(x=>x.justificacion).length, conciliacion_pct:conc?conc.porcentaje:null, solo_baston:conc?conc.sin_peso.length:null, solo_bascula:conc?conc.descartados_bascula:null, cota_coincide:null, guia_coincide:null, declarado_coincide:null };
    r.archivo_balanza = b ? { nombre:b.nombre, archivos:b.archivos, columna_ide:b.columna_ide, columna_peso:b.columna_peso, filas:b.filas } : null;
  }
  if(esCamion(tipo)){
    const q=parseInt($('f-cantidad').value,10);
    const ext=esExterno(); const cams=camiones.map((c,i)=>(ext?{ nro:i+1, chapa:(c.chapa||'').trim().toUpperCase().replace(/\s+/g,' '), foto_precinto:false, fotos_precinto:0, foto_camion:fotosCamion(c).length>0, fotos_camion:fotosCamion(c).length }:{ nro:i+1, chapa:(c.chapa||'').trim().toUpperCase().replace(/\s+/g,' '), foto_precinto:fotosCamion(c).length>0, fotos_precinto:fotosCamion(c).length }));
    const ctsSrc=cotas.filter(c=>{ const cp=cotaParsed(c); return (cp&&cp.parse_ok) || (c.manual&&c.manual.guia&&c.manual.cota); });
    const cts=ctsSrc.map((c,i)=>{ const cp=cotaParsed(c); if(cp&&cp.parse_ok) return { nro:i+1, modo:'qr', cota_qr:c.texto.trim(), cota_nro:cp.nro_cota||null, nro_guia:cp.nro_guia||null, total_declarado:cp.total_declarado, foto_guia:!!c.foto, cota:cp }; const qm=parseInt(c.manual.cantidad,10); return { nro:i+1, modo:'manual', cota_qr:null, cota_nro:c.manual.cota, nro_guia:c.manual.guia, total_declarado:isNaN(qm)?null:qm, foto_guia:!!c.foto, cota:null, motivo_manual:c.fallo_msg||'QR não lido' }; });
    const nros=cts.map(c=>c.cota_nro).filter(Boolean), guias=cts.map(c=>c.nro_guia).filter(Boolean); const conTotal=cts.filter(c=>c.total_declarado!==null&&c.total_declarado!==undefined); const totalDecl=conTotal.length?conTotal.reduce((a,c)=>a+c.total_declarado,0):null;
    Object.assign(r.datos,{ chapa_camion:cams.map(c=>c.chapa).join(' / '), cantidad_camiones:cams.length, camiones:cams,
      cota_qr:cts.length?cts[0].cota_qr:null, cota_nro:nros.length?nros.join(' / '):(b?b.cota_archivo:null), cota:cts.length?cts[0].cota:null, cantidad_cotas:cts.length, cotas:cts, total_declarado_cotas:totalDecl });
    if(tipo==='entrada') r.datos.raza=$('seg-raza').dataset.value;
    Object.assign(r.control,{ cota_coincide:(nros.length&&b&&b.cota_archivo)?nros.some(n=>cotaLimpia(n)===cotaLimpia(b.cota_archivo)):null, guia_coincide:(guias.length&&b&&b.guia_archivo)?guias.some(g=>cotaLimpia(g)===cotaLimpia(b.guia_archivo)):null, declarado_coincide:(totalDecl!==null&&!isNaN(q))?(totalDecl===q):null, declarado_vs_baston:(totalDecl!==null&&baston&&esMovimiento())?(totalDecl===baston.animales.length):null });
    if(esEntradaCamion()) r.datos.proveniencia=segVal('seg-proveniencia')||null;
    r.adjuntos= ext ? { fotos_precinto:[], fotos_camion:camiones.map(c=>fotosCamion(c)), fotos_guia:ctsSrc.map(c=>c.foto||null) } : { fotos_precinto:camiones.map(c=>fotosCamion(c)), fotos_guia:ctsSrc.map(c=>c.foto||null) };
  }
  if(tipo==='mortalidad'){ const ref=animalRef($('f-boton')); const nat=segVal('seg-muerte-tipo')==='natimorto';
    r.datos={ tipo_morte:nat?'natimorto':'vivo', animal:nat?null:ref, madre:nat?ref:null, nro_boton:ref.nro, boton_en_base:ref.en_base, causa_probable:$('f-causa').value||null, ubicacion:ubicacion?Object.assign({},ubicacion):null, pasto_gps:(ubicacion&&pastoDoPonto(ubicacion.lat,ubicacion.lon)||{}).nome||null, categoria:ref.cat||null, lote:ref.lote||null };
    r.adjuntos={ foto_animal:fotos.animal, foto_boton:fotos.boton }; const prevU=base&&base.datos&&base.datos.ubicacion, prevS=base&&base.adjuntos&&base.adjuntos.imagen_satelite; if(prevS && prevU && ubicacion && prevU.lat===ubicacion.lat && prevU.lon===ubicacion.lon) r.adjuntos.imagen_satelite=prevS; }
  if(tipo==='nacimiento'){ const m=animalRef($('f-madre')); const nc=$('f-cria-num').value.trim(); const ano=+(($('f-fecha').value||todayISO()).slice(0,4)); const criaId=base&&base.datos&&base.datos.cria_id?base.datos.cria_id:(ano+'-'+String(parseInt(nc,10)||0).padStart(4,'0'));
    r.datos={ madre:m, nro_madre:m.nro, nro_cria:nc, ano_cria:ano, cria_id:criaId, sexo_cria:$('seg-sexo').dataset.value||null, raca_cria:segVal('seg-raca-cria')||null, nro_boton_cria:$('f-cria-boton').value.trim()||null, repetido:(checarCriaNum()||null) }; r.adjuntos={ foto_nacimiento:fotos.nacimiento }; }
  if(tipo==='enfermidade'){ const refs=refsLista(enfAnimais, enfIds); const t=segVal('seg-enf-tipo'); r.datos={ tipo_enfermidade:t==='Outra'?$('f-enf-outra').value.trim():t, animales:refs, cantidad_animales:refs.length, brincos:refs.map(x=>x.nro) }; r.control={cantidad_animales:refs.length, en_base:refs.filter(x=>x.en_base).length}; r.adjuntos={ foto_enfermidade:fotos.enfermidade||null }; }
  if(tipo==='transf_pasto'){ const t=collectForm().tp; const c=parseInt(t.cabecas,10), p=Number(String(t.peso).replace(',','.')); r.datos={ lote:t.lote, pasto_origen:t.origem||(lotesTodos().find(l=>l.nome===t.lote)||{}).pasto||null, pasto_destino:t.destino, cabecas:isNaN(c)?null:c, peso_estimado_kg:isNaN(p)?null:p, ua:(!isNaN(c)&&!isNaN(p))?+(c*p/UA_KG).toFixed(1):null, animales:BASE.animais.filter(a=>loteNome(a)===t.lote&&!animalFora(a)).map(a=>({animal_id:animalId(a), nro:numPrincipal(a), brinco:a.brinco||null})) }; r.lote_controlpasto=t.lote; r.piquete=t.destino; r.control={cabecas:isNaN(c)?null:c, en_base:r.datos.animales.length, coincide:isNaN(c)?null:(c===r.datos.animales.length)}; }
  if(tipo==='transf_lote'){ const refs=refsLista(tlAnimais, tlIds); const t=collectForm().tl; const p=Number(String(t.peso).replace(',','.')); r.datos={ animales:refs.map(x=>Object.assign({lote_anterior:x.lote},x)), cantidad_animales:refs.length, lote_origen:t.origem, lote_destino:t.destino, peso_estimado_kg:isNaN(p)?null:p, brincos:refs.map(x=>x.nro) }; r.lote_controlpasto=t.destino; r.control={cantidad_animales:refs.length, en_base:refs.filter(x=>x.en_base).length, lote_distinto:t.origem?refs.filter(x=>x.lote && norm(x.lote)!==norm(t.origem)).length:0}; }
  if(tipo==='reprodutivo'){ const rt=segVal('seg-rep-tipo'); let filas=[];
    if(rt==='iatf') filas=repIatf.filter(x=>(x.animal||'').trim()).map(x=>Object.assign(refsLista([x.animal], repIds)[0], {touro:(x.touro||'').trim()}));
    else filas=repDg.filter(x=>(x.animal||'').trim()).map(x=>Object.assign(refsLista([x.animal], repIds)[0], {resultado:x.resultado||null}));
    r.datos={ protocolo:rt, filas, cantidad_animales:filas.length, touros:rt==='iatf'?[...new Set(filas.map(f=>f.touro).filter(Boolean))]:[], prenhes:rt==='diagnostico'?filas.filter(f=>f.resultado==='prenhe').length:null, vazias:rt==='diagnostico'?filas.filter(f=>f.resultado==='vazia').length:null, brincos:filas.map(f=>f.nro) }; r.control={cantidad_animales:filas.length, en_base:filas.filter(x=>x.en_base).length}; }
  if(tipo==='perdida_boton'){ const ref=animalRef($('f-perdida-boton')); r.datos={ animal:ref, nro_boton:ref.nro, brinco_perdido:ref.brinco||null, brinco_novo:$('f-perdida-novo').value.trim()||null }; r.adjuntos={ foto_ocurrido:fotos.perdida }; }
  { const fl=calcInconformidades().filter(x=>x.tipo==='faltante'); r.faltantes=fl.map(x=>({ item:x.titulo, justificacion:(inc.just[x.id]||'').trim()||null })); r.estado_registro=fl.length?'completo_con_faltantes':'completo'; }
  if(tipo==='medicamento'){ const sem=medSemMed(); const mm=sem?'simple':segVal('seg-medic-modo'); let apl=[];
    if(mm==='simple' && !sem){ const its=medItemsValidos().map(x=>{ const nom=x.nombre.trim(); const it=medEnLista(nom); return { medicamento:it?it.n:nom, codigo_articulo:it?it.c:null, en_lista:!!it, dosis:Number(String(x.dosis).replace(',','.')), unidad:x.unidad, via:x.via||null, posologia:x.dias||null, do_protocolo:!!x.proto }; }); refsLista(medBrincosValidos(), medIds).forEach(ref=>its.forEach(x=>apl.push(Object.assign({brinco:ref.nro, animal_id:ref.animal_id, anca:ref.anca, brinco_rfid:ref.brinco},x)))); }
    else if(medArchivo) apl=medArchivo.filas.map(f=>{ const ref=refDesdeTexto(f.brinco); return { brinco:f.brinco, animal_id:ref.animal_id, anca:ref.anca, brinco_rfid:ref.brinco, medicamento:f.medicamento, codigo_articulo:f.codigo_articulo||null, en_lista:!!f.en_lista, dosis:f.dosis, unidad:f.unidad }; });
    const brincos=[...new Set(apl.map(p=>p.brinco))]; const meds=[...new Set(apl.map(p=>p.medicamento))];
    const anim=mm==='simple'?refsLista(medBrincosValidos(), medIds):[...new Map(apl.map(p=>[p.brinco,{nro:p.brinco, animal_id:p.animal_id||null, anca:p.anca||null, brinco:p.brinco_rfid||null}])).values()];
    if(sem) brincos.splice(0, brincos.length, ...anim.map(a=>a.nro));
    const prA=sem?null:medProtoAtual(); r.datos={ motivo:medMotivo||'enfermidade', com_medicacao:!sem, rotina:medMotivo==='rotina'?(medRotina.trim()||null):null, animales:anim, enfermidade:medMotivo==='rotina'?null:(medEnfTxt()||null), enfermidade_id:medMotivo==='rotina'?null:(medEnf||null), peso_estimado_kg:sem?null:(Number(String(medPeso).replace(',','.'))||null), protocolo:prA?prA.grupo+' · '+prA.nome:null, protocolo_marcados:prA?medProtoMarcados():null, modo:mm, aplicaciones:apl, cantidad_aplicaciones:apl.length, cantidad_animales:brincos.length, brincos, medicamentos:meds, fuera_de_lista:apl.filter(p=>!p.en_lista).length, archivo:(mm==='masiva'&&medArchivo)?{nombre:medArchivo.nombre, filas:medArchivo.filas.length}:null };
    r.control={ cantidad_aplicaciones:apl.length, cantidad_animales:brincos.length, fuera_de_lista:r.datos.fuera_de_lista, en_base:[...new Set(apl.filter(p=>p.animal_id).map(p=>p.brinco))].length };
    r.adjuntos={ foto_medicamento:mm==='simple'?(fotos.medic||null):null }; }
  return r;
}
function diffRecords(a,b){ // campos que mudaram entre dois registros (para o log)
  const out=[]; const top=['respondente','fecha_evento','lote_controlpasto','piquete','observaciones','tipo_evento'];
  top.forEach(k=>{ if(JSON.stringify(a[k]||null)!==JSON.stringify(b[k]||null)) out.push(k); });
  const da=a.datos||{}, dbb=b.datos||{}; new Set([...Object.keys(da),...Object.keys(dbb)]).forEach(k=>{ if(k==='cota') return; if(JSON.stringify(da[k]===undefined?null:da[k])!==JSON.stringify(dbb[k]===undefined?null:dbb[k])) out.push('datos.'+k); });
  const aa=a.adjuntos||{}, ab=b.adjuntos||{}; new Set([...Object.keys(aa),...Object.keys(ab)]).forEach(k=>{ if(JSON.stringify(aa[k]||null)!==JSON.stringify(ab[k]||null)) out.push('foto '+k.replace(/fotos?_/,'')); });
  return out;
}
function ubicTxt(u){ if(!u) return '—'; const pp=pastoDoPonto(u.lat,u.lon); const fz=dentroDaFazenda(u.lat,u.lon); return (pp?pp.nome+' · ':(fz===false?'fora do perímetro da fazenda · ':''))+u.lat.toFixed(5)+', '+u.lon.toFixed(5)+(u.precision_m?' (±'+u.precision_m+' m)':'')+(u.fuente==='mapa'?' · escolhido no mapa':u.fuente==='manual'?' · escrito à mão':' · GPS do telefone'); }
const refTxt = x => x ? ((x.nro||'—')+(x.anca&&x.anca!==x.nro?' · anca '+x.anca:'')+(x.brinco&&soloDigitos(x.brinco)!==soloDigitos(x.nro)?' · brinco '+x.brinco:'')+(x.cat?' · '+x.cat:'')+(x.en_base?'':' · ⚠ não estava na base')) : '—';
function kvRows(r){
  const rows=[['Tipo',TIPO_LABEL[r.tipo_evento]||r.tipo_evento],['Data',fmtDate(r.fecha_evento)],['Registra',r.respondente]];
  const d=r.datos||{};
  if(r.lote_controlpasto && !['transf_pasto','transf_lote'].includes(r.tipo_evento)) rows.push(['Lote',r.lote_controlpasto]); if(r.piquete && !['transf_pasto','transf_lote'].includes(r.tipo_evento)) rows.push(['Pasto',r.piquete]);
  if(recCamion(r)){
    const fp=(r.adjuntos&&r.adjuntos.fotos_precinto)||[]; const cams=(d.camiones&&d.camiones.length)?d.camiones:[];
    if(d.proveniencia) rows.push(['Vêm de',d.proveniencia==='externo'?'fornecedor externo':'fazenda do grupo']);
    const fcm=(r.adjuntos&&r.adjuntos.fotos_camion)||[];
    cams.forEach((c,i)=>{ if(d.proveniencia==='externo'){ const nc=Array.isArray(fcm[i])?fcm[i].filter(Boolean).length:(c.fotos_camion||0); rows.push([cams.length>1?'Caminhão '+(i+1):'Caminhão',(c.chapa||'—')+(nc?' · foto do caminhão: '+nc+(nc===1?' foto':' fotos'):' · sem foto do caminhão (opcional)')]); return; }
      const nf=Array.isArray(fp[i])?fp[i].filter(Boolean).length:(fp[i]?1:(c.fotos_precinto||(c.foto_precinto?1:0))); rows.push([cams.length>1?'Caminhão '+(i+1):'Caminhão',(c.chapa||'—')+(nf?' · lacre: '+nf+(nf===1?' foto':' fotos'):' · sem foto do lacre')]); });
    const cts=(d.cotas&&d.cotas.length)?d.cotas:[];
    cts.forEach((ct,i)=>{ const c=ct.cota; const lbl=cts.length>1?'COTA '+(i+1):'COTA'; rows.push([lbl,(ct.cota_nro||ct.cota_qr||'—')+(ct.modo==='manual'?' · guia '+(ct.nro_guia||'—')+' · ⚠ digitada à mão (QR não lido)':'')+(ct.foto_guia?' · guia: foto anexa':'')]); if(c&&c.parse_ok) rows.push([lbl+' · guia',c.nro_guia||'—'],[lbl+' · emitida',c.fecha_emision?fmtDate(c.fecha_emision):'—'],[lbl+' · origem',estNombre(c.establecimiento_origen)],[lbl+' · destino',estNombre(c.establecimiento_destino)],[lbl+' · finalidade',c.finalidad||'—'],[lbl+' · declarados',c.total_declarado!==null?c.animales_declarados.map(x=>x.categoria+' '+x.cantidad).join(', ')+' = '+c.total_declarado:'—']); });
    if(cts.length>1 && d.total_declarado_cotas!=null) rows.push(['Declarados no total',d.total_declarado_cotas+(r.control&&r.control.declarado_coincide===false?' (≠ contados)':'')]);
    if(d.cota_archivo) rows.push(['COTA no arquivo',d.cota_archivo+(r.control&&r.control.cota_coincide===false?' (≠ COTAs carregadas)':'')]); if(d.guia_archivo&&r.control&&r.control.guia_coincide===false) rows.push(['Guia no arquivo',d.guia_archivo+' (≠ QR)']);
    if(d.raza) rows.push(['Raça',d.raza]);
  }
  if(usaBalanza(r.tipo_evento)){ if(d.cantidad_animales!=null) rows.push(['Contados',String(d.cantidad_animales)+' animais'+(r.control&&r.control.coincide===false?' (≠ arquivo)':'')]); if(d.baston) rows.push(['Bastão',d.baston.cantidad+' identificações ('+d.baston.nombre+')']); if(d.conciliacion){ const c=d.conciliacion; rows.push(['Pesos (balança)',(c.con_peso!=null?c.con_peso:c.en_ambos)+' de '+c.baston+' com peso ('+c.porcentaje+'%)'+((c.sin_peso||c.solo_baston||[]).length?' · ⚠ '+(c.sin_peso||c.solo_baston).length+' sem peso':'')]); } rows.push(['Arquivo', (d.ids_individuales||[]).length ? d.ids_individuales.length+' animais · '+(d.peso_promedio_kg!=null?d.peso_promedio_kg+' kg méd. · '+d.peso_total_kg+' kg total':'sem pesos')+(d.cantidad_sin_peso?' · ⚠ '+d.cantidad_sin_peso+' sem peso':'')+(d.en_base!=null?' · '+d.en_base+' reconhecidos na base':'') : 'Sem arquivo']); }
  if(d.pesos_completados&&(d.pesos_completados.historico||d.pesos_completados.manual||d.pesos_completados.promedio)){ const p=d.pesos_completados; rows.push(['Pesos completados',[p.historico?p.historico+' com o último peso do banco de dados':'',p.manual?p.manual+' escritos à mão':'',p.promedio?p.promedio+' com a média dos pesados':''].filter(Boolean).join(' · ')+(p.sin_peso?' · '+p.sin_peso+' seguem sem peso':'')]); }
  (d.inconformidades||[]).forEach(x=>rows.push(['Inconformidade',x.titulo+(x.justificacion?' — Justificativa: '+x.justificacion:x.tipo==='sin_peso'?' — '+(x.resolucion||''):'')]));
  (r.faltantes||[]).forEach(x=>rows.push([r.borrador?'Falta':'Sem completar',x.item+(x.justificacion?' — Motivo: '+x.justificacion:'')]));
  if(r.tipo_evento==='mortalidad'){ const nat=d.tipo_morte==='natimorto'; rows.push(['Morte',nat?'natimorto / aborto':'animal vivo'],[nat?'Mãe':'Animal',refTxt(nat?d.madre:(d.animal||{nro:d.nro_boton,en_base:d.boton_en_base}))],['Causa',d.causa_probable||'—'],['Local',ubicTxt(d.ubicacion)],['Fotos', ((r.adjuntos||{}).foto_animal?'animal ':'')+((r.adjuntos||{}).foto_boton?'brinco':'')]); }
  if(r.tipo_evento==='nacimiento'){ rows.push(['Mãe',refTxt(d.madre||{nro:d.nro_madre})],['Filho','nº '+(d.nro_cria||'—')+(d.cria_id?' ('+d.cria_id+')':'')],['Sexo',d.sexo_cria==='M'?'macho':d.sexo_cria==='F'?'fêmea':'—'],['Raça',d.raca_cria||'—'],['Brinco do bezerro',d.nro_boton_cria||'—'],['Foto',(r.adjuntos||{}).foto_nacimiento?'anexa':'sem foto']); if(d.repetido) rows.push(['⚠ Atenção',d.repetido]); }
  if(r.tipo_evento==='enfermidade'){ rows.push(['Enfermidade',d.tipo_enfermidade||'—'],['Animais ('+(d.animales||[]).length+')',(d.animales||[]).map(refTxt).join('; ')],['Foto',(r.adjuntos||{}).foto_enfermidade?'anexa':'sem foto']); }
  if(r.tipo_evento==='transf_pasto'){ rows.push(['Lote',d.lote||'—'],['De',d.pasto_origen||'—'],['Para',d.pasto_destino||'—'],['Cabeças',(d.cabecas!=null?d.cabecas:'—')+(r.control&&r.control.coincide===false?' (a base tem '+r.control.en_base+' animais nesse lote)':'')],['Peso estimado',(d.peso_estimado_kg!=null?d.peso_estimado_kg+' kg/animal':'—')+(d.ua!=null?' · '+d.ua+' UA':'')]); }
  if(r.tipo_evento==='transf_lote'){ rows.push(['De',d.lote_origen||'—'],['Para',d.lote_destino||'—'],['Animais ('+(d.animales||[]).length+')',(d.animales||[]).map(x=>refTxt(x)+(x.lote_anterior&&norm(x.lote_anterior)!==norm(d.lote_origen||'')?' (na base estava em '+x.lote_anterior+')':'')).join('; ')],['Peso estimado',d.peso_estimado_kg!=null?d.peso_estimado_kg+' kg/animal':'—']); }
  if(r.tipo_evento==='reprodutivo'){ rows.push(['Protocolo',d.protocolo==='iatf'?'IATF':'Diagnóstico de gestação']); if(d.protocolo==='iatf') rows.push(['Touros',(d.touros||[]).join(', ')||'—'],['Vacas ('+(d.filas||[]).length+')',(d.filas||[]).map(f=>f.nro+' → '+(f.touro||'—')).join('; ')]); else rows.push(['Resultado',(d.prenhes||0)+' prenhe(s) · '+(d.vazias||0)+' vazia(s)'],['Vacas ('+(d.filas||[]).length+')',(d.filas||[]).map(f=>f.nro+': '+(f.resultado==='prenhe'?'PRENHE':f.resultado==='vazia'?'vazia':'—')).join('; ')]); }
  if(r.tipo_evento==='perdida_boton'){ rows.push(['Animal',refTxt(d.animal||{nro:d.nro_boton})],['Brinco perdido',d.brinco_perdido||'—'],['Brinco novo',d.brinco_novo||'—'],['Foto',(r.adjuntos||{}).foto_ocurrido?'anexa':'sem foto']); }
  if(r.tipo_evento==='medicamento' && d.com_medicacao===false){ rows.push(['Enfermidade',d.enfermidade||'—'],['Medicação','não foi medicado'],['Animais',(d.animales||[]).map(x=>x.nro).join(', ')||'—']); }
  else if(r.tipo_evento==='medicamento'){ const apl=d.aplicaciones||[]; if(d.enfermidade) rows.push(['Enfermidade',d.enfermidade]); if(d.motivo==='rotina') rows.push(['Motivo','rotina'+(d.rotina?' · '+d.rotina:' (sem enfermidade)')]); if(d.peso_estimado_kg) rows.push(['Peso estimado',d.peso_estimado_kg+' kg']); if(d.protocolo) rows.push(['Protocolo',d.protocolo]); rows.push(['Carga',d.modo==='masiva'?'em massa (planilha'+(d.archivo?' '+d.archivo.nombre:'')+')':'simples']); if(d.modo==='simple'&&apl.length===1){ rows.push(['Animal',apl[0].brinco+(apl[0].anca&&apl[0].anca!==apl[0].brinco?' · anca '+apl[0].anca:'')],['Medicamento',apl[0].medicamento+(apl[0].en_lista?' ('+apl[0].codigo_articulo+')':' · escrito à mão, fora da lista')],['Dose',apl[0].dosis+' '+apl[0].unidad],['Foto',(r.adjuntos||{}).foto_medicamento?'anexa':'sem foto']); } else if(d.modo==='simple'&&apl.length){ const br=[...new Set(apl.map(p=>p.brinco))], its=medItemsDe(apl); rows.push([br.length===1?'Animal':'Animais ('+br.length+')',br.join(', ')],['Medicamentos ('+its.length+')',its.map(x=>x.medicamento+' · '+x.dosis+' '+x.unidad+(x.en_lista?'':' (fora da lista)')).join('; ')],['Aplicações',apl.length+' ('+br.length+(br.length===1?' animal':' animais')+' × '+its.length+(its.length===1?' medicamento':' medicamentos')+')'],['Foto',(r.adjuntos||{}).foto_medicamento?'anexa':'sem foto']); } else { rows.push(['Aplicações',apl.length+' em '+(d.cantidad_animales||0)+(d.cantidad_animales===1?' animal':' animais')],['Medicamentos',(d.medicamentos||[]).join(', ')]); if(d.fuera_de_lista) rows.push(['Fora da lista',d.fuera_de_lista+(d.fuera_de_lista===1?' aplicação com medicamento escrito à mão':' aplicações com medicamento escrito à mão')]); } }
  if(r.tipo_evento==='auditoria'){ rows.push(['Lotes conferidos',(d.lotes||[]).length+' · '+(d.total_lidos||0)+' animais lidos'],['Faltaram',String(d.total_faltantes||0)],['De outro lote',String(d.total_extras||0)],['Novos (fora da base)',String(d.total_novos||0)],['Nº anotados sem identificar',String(d.total_anotados||0)],['Movidos no purgatório',String((d.movimentos||[]).length)],['Não encontrados',String((d.nao_encontrados||[]).length)]); if(d.vacina) rows.push(['Vacina / produto',d.vacina]); }
  if(r.tipo_evento==='desmama'){ rows.push(['Pares vaca-bezerro',String((d.pares||[]).length)],['Bezerros pesados',String((d.pares||[]).filter(p=>p.peso_kg!=null).length)],['Vacas com score',String((d.pares||[]).filter(p=>p.score!=null).length)]); if(d.archivo) rows.push(['Arquivo da balança',d.archivo]); }
  if(r.tipo_evento==='brincagem'){ rows.push(['Animais brincados',String((d.itens||[]).length)],['Brincos',(d.itens||[]).slice(0,30).map(it=>it.nro+' → '+it.brinco_novo).join(' · ')+((d.itens||[]).length>30?' …':'')]); if(d.arquivo) rows.push(['Arquivo',d.arquivo]); }
  if(r.tipo_evento==='descarte'){ const its=descItens(d); if(its.length===1) rows.push(['Vaca',refTxt(its[0].animal)],['Decisão',its[0].decisao==='descartar'?'DESCARTAR'+(its[0].motivo?' · '+its[0].motivo:''):'manter']); else its.forEach(it=>rows.push(['Vaca '+it.animal.nro,(it.decisao==='descartar'?'DESCARTAR'+(it.motivo?' · '+it.motivo:''):'manter')+(it.obs?' · '+it.obs:'')])); if(d.lote_destino) rows.push(['Lote de destino',d.lote_destino+' (as marcadas para descartar)']); }
  if(r.observaciones) rows.push(['Obs.',r.observaciones]);
  if(r.version&&r.version>1) rows.push(['Versão',String(r.version)+' (editado '+fmtDT(r.modificado_en)+')']);
  return rows;
}
function renderKv(e, r, withIds){
  e.innerHTML=''; kvRows(r).forEach(([k,v])=>{ e.appendChild(el('dt',null,k)); e.appendChild(el('dd',null,v)); });
  if(withIds && r.datos.animales && r.datos.animales.length && usaBalanza(r.tipo_evento)){ e.appendChild(el('dt',null,'Lista')); e.appendChild(el('dd','mono', r.datos.animales.map(a=>a.ide+(a.anca?' ('+a.anca+')':'')+(a.peso_kg!==null&&a.peso_kg!==undefined?'  '+a.peso_kg+' kg':'  (sem peso)')+(a.peso_fuente&&a.peso_fuente!=='bascula'?'  · '+PESO_FUENTE_LABEL[a.peso_fuente]+(a.peso_fecha?' ('+fmtDate(a.peso_fecha)+')':''):a.fuente==='baston'&&r.datos.conciliacion&&a.peso_kg==null?'  · só bastão':'')).join('\n'))); }
  if(withIds && r.tipo_evento==='medicamento' && (r.datos.modo==='masiva'||(r.datos.aplicaciones&&r.datos.aplicaciones.length>1)) && r.datos.aplicaciones && r.datos.aplicaciones.length){ e.appendChild(el('dt',null,'Lista')); e.appendChild(el('dd','mono', r.datos.aplicaciones.slice(0,300).map(p=>p.brinco+'  '+p.medicamento+'  '+p.dosis+' '+p.unidad).join('\n')+(r.datos.aplicaciones.length>300?'\n…':''))); }
  if(withIds && r.tipo_evento==='auditoria' && r.datos.lotes){ e.appendChild(el('dt',null,'Por lote')); e.appendChild(el('dd','mono', r.datos.lotes.map(l=>l.lote+': '+l.lidos.length+' lidos · '+l.faltantes.length+' faltaram · '+l.extras.length+' de outro lote'+(l.novos.length?' · '+l.novos.length+' novos':'')).join('\n'))); }
  if(withIds && r.tipo_evento==='desmama' && r.datos.pares){ e.appendChild(el('dt',null,'Pares')); e.appendChild(el('dd','mono', r.datos.pares.map(p=>(p.vaca?p.vaca.nro:'—')+(p.score!=null?' (score '+p.score+')':'')+'  →  '+(p.bezerro?p.bezerro.nro:'—')+(p.peso_kg!=null?'  '+p.peso_kg+' kg':'')).join('\n'))); }
}
function renderReview(){ const r=buildRecord(); renderKv($('review'), r, true);
  const note=$('review-note'); note.className='msg';
  const nf=(r.faltantes||[]).length; const ni=(r.datos.inconformidades||[]).length+nf; if(nf && !(r.datos.inconformidades||[]).length){ note.className='msg warn'; note.textContent=(nf===1?'Fica 1 dado obrigatório sem completar, com a explicação':'Ficam '+nf+' dados obrigatórios sem completar, com a explicação')+' (fica anotado no registro e no banco de dados).'; } else if(ni){ note.className='msg warn'; note.textContent=(ni===1?'Há 1 inconformidade justificada':'Há '+ni+' inconformidades justificadas')+' (ficam anotadas no registro e no banco de dados).'+(editing?' '+(diffRecords(editing.registro,r).length?'Mudanças: '+diffRecords(editing.registro,r).join(', ')+'.':''):''); }
  else if(editing){ const ch=diffRecords(editing.registro,r); note.textContent= ch.length ? 'Mudanças em relação à versão anterior: '+ch.join(', ')+'. Ficam anotadas no histórico.' : 'Não há mudanças em relação à versão anterior.'; }
  else note.textContent='Ao salvar, o registro fica neste telefone. Depois você pode salvá-lo no banco de dados ou compartilhar os arquivos.';
}
/* ---------- nº do filho: avisa se já foi usado este ano ---------- */
function checarCriaNum(){ const nc=$('f-cria-num').value.trim(); const h=$('cria-num-hint'); h.style.color=''; if(!nc){ h.textContent='A numeração dos bezerros reinicia a cada ano. O app avisa se esse nº já foi usado este ano.'; return ''; }
  const ano=+(($('f-fecha').value||todayISO()).slice(0,4)); const id=ano+'-'+String(parseInt(nc,10)||0).padStart(4,'0'); const ex=IDX.porId.get(id); if(ex && !(editing&&editing.registro&&editing.registro.datos&&editing.registro.datos.cria_id===id)){ const m=maeDe(ex); const txt='⚠ O nº '+nc+' já foi usado em '+ano+': '+etiqAnimal(ex)+(m?' da vaca '+m.anca:ex.mae?' da vaca '+ex.mae:'')+(ex.nasc?' ('+anomesTxt(ex.nasc)+')':'')+'. Confira o nº.'; h.textContent=txt; h.style.color='var(--warn)'; return txt; }
  h.textContent='✓ Nº livre em '+ano+' (fica como '+id+').'; h.style.color='var(--ok)'; return ''; }
