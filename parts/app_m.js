/* =====================================================================================
   SINCRONIZAÇÃO COM A NUVEM ENTRE TELEFONES (v1.6 · igual ao Registro de manejo 4.16)
   - A cada minuto com o app aberto, ao voltar ao app, ao recuperar o sinal, ao tocar ⟳ Atualizar e depois de salvar:
     1) sobe o que está pendente (registros na fila, cópias dos rascunhos, sessões dos módulos);
     2) pede ao servidor a LISTA (sem conteúdo) de tudo o que está na nuvem — registros publicados e rascunhos de toda a equipe;
     3) baixa sozinho o que é da própria pessoa e ainda não está neste telefone (ex.: começou no telefone velho) e as versões
        mais novas dos registros que já estão aqui (ex.: alguém editou);
     4) o que é de outras pessoas aparece em «Na nuvem · da equipe» (toque para trazer e abrir).
   - Nada que está sendo escrito neste telefone é pisado: o formulário aberto e o que ainda não subiu ficam como estão.
   ===================================================================================== */
const NUBE_LISTA_KEY='itavera.nube_lista', NO_BAJAR_KEY='itavera.no_baixar';
let nubeSolo=[]; try{ nubeSolo=JSON.parse(localStorage.getItem(NUBE_LISTA_KEY)||'[]')||[]; }catch(e){ nubeSolo=[]; }
let sincronizando=null, ultimaSync=null, syncError=null;
function noBajar(){ try{ return JSON.parse(localStorage.getItem(NO_BAJAR_KEY)||'[]'); }catch(e){ return []; } }
function marcarNoBajar(id){ const l=noBajar(); if(!l.includes(id)){ l.push(id); try{ localStorage.setItem(NO_BAJAR_KEY, JSON.stringify(l.slice(-500))); }catch(e){} } }
function desmarcarNoBajar(id){ try{ localStorage.setItem(NO_BAJAR_KEY, JSON.stringify(noBajar().filter(x=>x!==id))); }catch(e){} }
function souEu(c){ if(!SESSAO) return false; if(c.usuario) return c.usuario===SESSAO.usuario; return !!c.respondente && c.respondente===SESSAO.nome; }
function pintarSync(){ const el=$('sync-estado'); if(!el) return; if(typeof envioFila!=='undefined' && envioFila && envioFila.total){ pintarEnvioFila(); return; }
  el.textContent = !SESSAO ? '☁ Entre com o seu código para sincronizar' : sincronizando ? '⟳ Sincronizando…' : !navigator.onLine ? '☁ Sem sinal: sincroniza quando a conexão voltar' : syncError ? '⚠ Não foi possível sincronizar ('+syncError+')' : ultimaSync ? '✓ Sincronizado com a nuvem às '+hhmm(ultimaSync) : '☁ Sincroniza a cada minuto';
  el.className='sync-estado'+(syncError?' bad':ultimaSync&&!sincronizando?' ok':''); }
function sincronizar(){ if(!SESSAO || !navigator.onLine || !cfg.endpoint){ pintarSync(); return Promise.resolve(false); } if(sincronizando) return sincronizando;
  sincronizando=(async()=>{ pintarSync(); try{ try{ if(formActivo() && dirty) await autoGuardar(); }catch(e){} await syncPendientes(); try{ await subirSessoes(); }catch(e){} await bajarNube(); ultimaSync=new Date().toISOString(); syncError=null; return true; }
    catch(e){ syncError=String(e.message||e).slice(0,90); console.warn('sincronizar',e); return false; }
    finally{ sincronizando=null; pintarSync(); pintarNubeHome(); if($('scr-home').classList.contains('active')) renderHome(); } })();
  return sincronizando; }
async function traerItems(lista){ const res=await fetch(cfg.endpoint,{method:'POST', body:api({tipo:'recuperar_items', items:lista.map(c=>({id:c.id, fuente:c.fuente}))}), redirect:'follow'}); const txt=await res.text(); let j={}; try{ j=JSON.parse(txt); }catch(e){} if(!res.ok || j.ok===false) throw new Error(j.error||('HTTP '+res.status)); return j.items||[]; }
async function guardarDeNube(it){ if(!it || !it.contenido) return null; const w=wrapperDesdeNube(it, true); if(!w || w.sessao || !w.id) return null; let ok=false;
  await enCola(async()=>{ const l=await dbGet(w.id); if(l && l.nube && l.nube.pendiente) return; if(formActivo() && formId===w.id) return; if(l && (Number(l.version)||0)>(Number(w.version)||0)) return; await dbPut(w); ok=true; });
  return ok ? w : null; }
async function bajarNube(){ if(!SESSAO) return;
  const res=await fetch(cfg.endpoint,{method:'POST', body:api({tipo:'sync_lista'}), redirect:'follow'}); const txt=await res.text(); let j={}; try{ j=JSON.parse(txt); }catch(e){ throw new Error('resposta inválida do servidor'); }
  if(!res.ok || !j.ok){ const er=String(j.error||('HTTP '+res.status)); if(/payload inválido/i.test(er)) throw new Error('o servidor ainda é a versão anterior'); throw new Error(er); }
  if(j.usuario && SESSAO && JSON.stringify(j.usuario.modulos||[])!==JSON.stringify(SESSAO.modulos||[])){ gravarSessao(Object.assign({}, SESSAO, {nome:j.usuario.nome, modulos:j.usuario.modulos||[], admin:!!j.usuario.admin})); aplicarSessao(); toast('Seus módulos foram atualizados.'); }
  const locales=new Map((await dbAll()).map(w=>[w.id,w])); const nb=new Set(noBajar()); const porId=new Map();
  // registros deste telefone que ficaram «na fila» mas o banco já tem: marca como salvos
  for(const x of (j.registros||[])){ if(/^RASCUNHO/i.test(String(x.estado_registro||''))) continue; const l=locales.get(x.id); if(!l || l.estado==='enviado' || l.estado==='borrador' || l.edicion || !l.registro) continue;
    if((Number(x.version)||1) >= (Number(l.version)||1)){ try{ const w2=await markEnvio(l.id,'servidor','confirmado ao sincronizar: o banco já tinha a versão '+(Number(x.version)||1)); if(w2) locales.set(l.id,w2); }catch(e){ console.warn('confirmar',l.id,e); } } }
  (j.registros||[]).forEach(x=>{ if(/^RASCUNHO/i.test(String(x.estado_registro||''))) return; porId.set(x.id,{id:x.id, fuente:'registro', version:Number(x.version)||1, usuario:x.usuario||'', respondente:x.respondente||'', tipo_evento:x.tipo_evento, fecha:x.fecha_evento||'', marca:String(x.actualizado||'')}); });
  (j.respaldos||[]).forEach(x=>{ const v=Number(x.version)||0; const p=porId.get(x.id); if(p && (p.version>v || (p.version===v && !x.edicion))) return; porId.set(x.id,{id:x.id, fuente:'respaldo', version:v, usuario:x.usuario||(p&&p.usuario)||'', respondente:x.respondente||(p&&p.respondente)||'', tipo_evento:x.tipo_evento, fecha:(p&&p.fecha)||'', marca:String(x.actualizado_en||''), estado_local:x.estado_local, edicion:!!x.edicion}); });
  const bajar=[], solo=[]; const limite=new Date(Date.now()-90*86400000).toISOString().slice(0,10), limEquipe=new Date(Date.now()-60*86400000).toISOString().slice(0,10);
  porId.forEach(c=>{ const l=locales.get(c.id);
    if(l){ if((l.nube&&l.nube.pendiente) || (formActivo()&&formId===c.id)) return; const lv=Number(l.version)||0;
      if(c.version>lv || (c.fuente==='respaldo' && c.version===lv && c.marca && c.marca>String(l.guardado_en||l.actualizado_en||''))) bajar.push(c); return; }
    // v1.8: além do que é da própria pessoa, traz sozinho os registros da equipe que já estão no banco (últimos 60 dias),
    // para aparecerem na lista junto com os seus, na ordem das datas. Rascunhos dos outros continuam em «Na nuvem · da equipe».
    if(!nb.has(c.id) && (souEu(c) || (c.fuente==='registro' && String(c.fecha||c.marca||'').slice(0,10)>=limEquipe))) bajar.push(c); else if(String(c.fecha||c.marca||'').slice(0,10)>=limite || !(c.fecha||c.marca)) solo.push(c); });
  nubeSolo=solo.map(c=>({id:c.id, fuente:c.fuente, version:c.version, tipo_evento:c.tipo_evento, fecha:c.fecha, respondente:c.respondente, usuario:c.usuario, estado_local:c.estado_local||null, edicion:!!c.edicion, marca:c.marca})).sort((x,y)=>String(y.fecha||y.marca).localeCompare(String(x.fecha||x.marca)));
  try{ localStorage.setItem(NUBE_LISTA_KEY, JSON.stringify(nubeSolo.slice(0,300))); }catch(e){}
  bajar.sort((x,y)=>(souEu(y)-souEu(x)) || String(y.fecha||y.marca).localeCompare(String(x.fecha||x.marca))); const lote=bajar.slice(0,18); let n=0; for(let i=0;i<lote.length;i+=3){ const items=await traerItems(lote.slice(i,i+3)); for(const it of items){ try{ if(await guardarDeNube(it)) n++; }catch(e){ console.warn('baixar',it&&it.id,e); } } }
  if(n){ try{ await recomputarEstado(); }catch(e){} }
  return n; }
async function bajarYAbrir(x){ if(!navigator.onLine){ toast('Sem sinal: para trazer da nuvem é preciso conexão.'); return; } if(!SESSAO){ exigirLogin('Para ver os registros da equipe, entre com o seu código.'); return; } toast('Trazendo da nuvem…');
  try{ const items=await traerItems([x]); const w=items.length ? await guardarDeNube(items[0]) : null; if(!w){ toast('Não foi possível trazer (tente de novo).'); return; }
    nubeSolo=nubeSolo.filter(y=>y.id!==x.id); try{ localStorage.setItem(NUBE_LISTA_KEY, JSON.stringify(nubeSolo.slice(0,300))); }catch(e){} desmarcarNoBajar(x.id); try{ await recomputarEstado(); }catch(e){}
    renderHome(); if(w.estado==='borrador') openDraft(w); else openDone(w); }
  catch(e){ toast('Não foi possível trazer: '+(e.message||e)); } }
function rotuloNube(x){ return x.fuente==='registro' ? 'No banco' : x.estado_local==='borrador' ? 'Rascunho' : x.edicion ? 'Edição em curso' : 'Sem salvar no banco'; }
function pintarNubeEquipe(list, localIds){ const soloNube=nubeSolo.filter(x=>!localIds.has(x.id)); if(!soloNube.length) return 0;
  const t=document.createElement('div'); t.className='section-title'; t.innerHTML='<span class="dot"></span><h3></h3>'; t.querySelector('h3').textContent='Na nuvem · da equipe (toque para trazer)'; list.appendChild(t);
  soloNube.slice(0,150).forEach(x=>{ const b=document.createElement('button'); b.type='button'; b.className='item nube-solo'+(x.tipo_evento?' tipo-'+x.tipo_evento:''); b.innerHTML='<div class="main"><b></b><span></span></div><span class="badge nube">☁ Trazer</span>';
    b.querySelector('b').textContent=(TIPO_LABEL[x.tipo_evento]||x.tipo_evento||'Registro')+(x.version>1?' · v'+x.version:'');
    b.querySelector('span').textContent=[rotuloNube(x), x.respondente||'', x.fecha?fmtDate(x.fecha):(x.marca?fmtDT(x.marca):'')].filter(Boolean).join(' · ');
    b.addEventListener('click',()=>bajarYAbrir(x)); list.appendChild(b); });
  return soloNube.length; }
/* gatilhos */
$('btn-sync').addEventListener('click',async()=>{ if(!SESSAO){ exigirLogin('Para sincronizar com a nuvem, entre com o seu código.'); return; } if(!navigator.onLine){ toast('Sem sinal: sincroniza quando a conexão voltar.'); return; } $('btn-sync').disabled=true; const ok=await sincronizar(); $('btn-sync').disabled=false; toast(ok?'Sincronizado com a nuvem':'Não foi possível sincronizar'+(syncError?': '+syncError:'')); });
setInterval(()=>{ if(document.visibilityState==='visible') sincronizar(); }, 60*1000);
document.addEventListener('visibilitychange',()=>{ if(document.visibilityState==='visible') setTimeout(sincronizar, 1500); });
window.addEventListener('online',()=>{ pintarSync(); setTimeout(sincronizar, 1500); }); window.addEventListener('offline',pintarSync);
setTimeout(()=>{ pintarSync(); sincronizar(); }, 2500);
