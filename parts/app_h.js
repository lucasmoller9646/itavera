/* =====================================================================================
   ATUALIZAÇÃO AUTOMÁTICA E CÓPIA CONTÍNUA NA NUVEM
   - App: a cada abertura (e a cada 15 min) o telefone pergunta ao GitHub Pages pelo version.json; se o build mudou,
     a nova versão entra sozinha (na tela inicial, sem perder nada: rascunhos e sessões já estão salvos).
   - Servidor: o config.json do GitHub pode trocar a URL do servidor sem reinstalar; a base de animais nova que se sobe
     no Drive é baixada sozinha (o servidor informa a data do base_itavera.json).
   - Cópia na nuvem: rascunhos e registros não publicados sobem a cada 20 s enquanto se trabalha; as sessões dos módulos
     (auditoria, desmama, brincagem) também, para não perder nada se o telefone quebrar ou o app for apagado.
   ===================================================================================== */
const BUILD_ID = window.ITAVERA_BUILD || '';
let atualizacao = null;
function avisoAtualizacao(){ let b=$('upd-bar'); if(!b){ b=document.createElement('div'); b.id='upd-bar'; b.innerHTML='<span>Nova versão do app disponível. Entra ao voltar à tela inicial.</span><button type="button">Atualizar agora</button>'; b.querySelector('button').addEventListener('click',()=>aplicarAtualizacao(true)); document.body.appendChild(b); } b.classList.remove('hidden'); }
async function aplicarAtualizacao(forcar){ if(!atualizacao) return; const home=$('scr-home').classList.contains('active') && !$('mapa-modal').classList.contains('on');
  if(!home && !forcar){ avisoAtualizacao(); return; }
  try{ if(formActivo()) await saveDraft('auto'); }catch(e){} try{ audGuardar(); }catch(e){} try{ sessoesGuardar(); }catch(e){}
  try{ localStorage.setItem('itavera.reload', JSON.stringify({build:atualizacao.build, t:Date.now()})); }catch(e){}
  try{ const reg=navigator.serviceWorker && await navigator.serviceWorker.getRegistration(); if(reg) await reg.update(); }catch(e){}
  location.reload(); }
async function checarVersao(){ if(!navigator.onLine || !location.protocol.startsWith('http')) return;
  try{ const r=await fetch('version.json?t='+Date.now(),{cache:'no-store'}); if(!r.ok) return; const j=await r.json();
    if(!j.build || !BUILD_ID || j.build===BUILD_ID) return;
    let ult={}; try{ ult=JSON.parse(localStorage.getItem('itavera.reload')||'{}'); }catch(e){}
    if(ult.build===j.build && Date.now()-(ult.t||0) < 5*60*1000) return; // o GitHub ainda serve a versão anterior: tenta de novo mais tarde
    atualizacao=j; aplicarAtualizacao(false);
  }catch(e){} }
async function checarConfigRemota(){ if(!navigator.onLine || !location.protocol.startsWith('http')) return;
  try{ const r=await fetch('config.json?t='+Date.now(),{cache:'no-store'}); if(!r.ok) return; const j=await r.json(); let mudou=false;
    if(j.endpoint && j.endpoint!==cfg.endpoint_remoto){ cfg.endpoint_remoto=j.endpoint; mudou=true; if(!cfg.endpoint_custom) cfg.endpoint=j.endpoint; }
    if(j.mail && j.mail!==cfg.mail_remoto){ cfg.mail_remoto=j.mail; mudou=true; if(!cfg.mail_custom) cfg.mail=j.mail; }
    if(mudou){ saveCfg(); console.log('config remota aplicada'); }
  }catch(e){} }
async function baixarBaseServidor(silencioso){ const res=await fetch(cfg.endpoint,{method:'POST', body:api({tipo:'base'}),redirect:'follow'}); const t=await res.text(); let j={}; try{j=JSON.parse(t);}catch(e){} if(!res.ok||j.ok===false||!j.base) throw new Error(j.error||('HTTP '+res.status));
  const b=j.base; b.servidor=true; b.servidor_atualizado=j.atualizado||''; await basePut('base', b); try{ localStorage.setItem('itavera.base_srv_t', j.atualizado||''); }catch(e){} await cargarBase(); await recomputarEstado(); if(!silencioso) toast('Base atualizada: '+BASE.animais.length+' animais.'); return b; }
async function checarBaseServidor(){ if(!SESSAO || !navigator.onLine || !cfg.endpoint) return;
  try{ const res=await fetch(cfg.endpoint,{method:'POST', body:api({tipo:'base_info'}),redirect:'follow'}); const j=JSON.parse(await res.text()); if(!j.ok || !j.atualizado) return;
    const atual=localStorage.getItem('itavera.base_srv_t')||''; if(j.atualizado<=atual) return;
    if(!atual && String(j.atualizado).slice(0,16) <= String((window.BASE_ITAVERA||{}).gerado_em||'').replace(' ','T')){ localStorage.setItem('itavera.base_srv_t', j.atualizado); return; } // a do Drive é a mesma embutida no app
    await baixarBaseServidor(true); toast('Base de animais atualizada do servidor.'); if($('scr-home').classList.contains('active')) renderHome();
  }catch(e){} }

/* ---------- cópia contínua: rascunhos (a cada 20 s) e sessões dos módulos ---------- */
const SESSOES = { // módulo → como ler e restaurar a sessão em andamento
  auditoria:{ ler:()=>localStorage.getItem('itavera.auditoria'), restaurar:v=>{ if(localStorage.getItem('itavera.auditoria')) return false; localStorage.setItem('itavera.auditoria', v); audCargar(); return true; } },
  desmama:{ ler:()=>localStorage.getItem('itavera.desmama'), restaurar:v=>{ if(localStorage.getItem('itavera.desmama')) return false; localStorage.setItem('itavera.desmama', v); wCarregar(); return true; } },
  descarte:{ ler:()=>localStorage.getItem('itavera.descarte'), restaurar:v=>{ if(localStorage.getItem('itavera.descarte')) return false; localStorage.setItem('itavera.descarte', v); dsCarregar(); return true; } },
  brincagem:{ ler:()=>localStorage.getItem('itavera.brincagem'), restaurar:v=>{ if(localStorage.getItem('itavera.brincagem')) return false; localStorage.setItem('itavera.brincagem', v); brcCarregar(); return true; } },
};
function sessoesGuardar(){ try{ if(typeof wGuardar==='function') wGuardar(); }catch(e){} try{ if(typeof brcGuardar==='function') brcGuardar(); }catch(e){} }
const sessaoSubida = {}; // último conteúdo enviado por módulo
let subindoSessoes=false;
async function subirSessoes(){ if(!SESSAO || subindoSessoes || !cfg.endpoint || !navigator.onLine) return; subindoSessoes=true;
  try{ sessoesGuardar(); let ultimas={}; try{ ultimas=JSON.parse(localStorage.getItem('itavera.sessoes_nube')||'{}'); }catch(e){}
    for(const mod of Object.keys(SESSOES)){ const v=SESSOES[mod].ler(); const id='sessao-'+mod+'-'+dispositivoId().slice(0,36);
      if(!v){ if(ultimas[mod]){ borrarNube(id); delete ultimas[mod]; } continue; }
      if(ultimas[mod]===v.length+':'+hashTxt(v)) continue;
      const body={tipo:'respaldo', id, estancia:ESTANCIA, tipo_evento:'sessao_'+mod, estado_local:'sessao', edicion:true, version:0, respondente:cfg.respondente||'', actualizado_en:new Date().toISOString(), dispositivo:dispositivoId(), app_version:APP_VERSION, wrapper:{sessao:mod, conteudo:v, salvo_em:new Date().toISOString(), dispositivo:dispositivoId()}};
      try{ const res=await fetch(cfg.endpoint,{method:'POST', body:api(body), redirect:'follow'}); const j=JSON.parse(await res.text()); if(j.ok!==false){ ultimas[mod]=v.length+':'+hashTxt(v); } }catch(e){ console.warn('sessão na nuvem', mod, e); } }
    localStorage.setItem('itavera.sessoes_nube', JSON.stringify(ultimas));
  }catch(e){} finally{ subindoSessoes=false; } }
function hashTxt(s){ let h=2166136261; for(let i=0;i<s.length;i++){ h^=s.charCodeAt(i); h=Math.imul(h,16777619); } return (h>>>0).toString(36); }
function restaurarSessao(w){ const S=SESSOES[w.sessao]; if(!S || !w.conteudo) return false; try{ return S.restaurar(w.conteudo); }catch(e){ console.warn('restaurar sessão', e); return false; } }
async function cicloNube(){ try{ if(formActivo() && dirty) await autoGuardar(); }catch(e){} try{ await subirRespaldos(); }catch(e){} try{ await subirSessoes(); }catch(e){} pintarNubeHome(); }
function pintarNubeHome(){ const b=$('nube-pill'); if(!b) return; dbAll().then(ws=>{ const pend=ws.filter(necesitaRespaldo).length; b.textContent = !navigator.onLine ? 'Sem sinal: '+(pend?pend+' cópia(s) esperando':'tudo salvo no telefone') : pend ? 'Enviando cópia de '+pend+'…' : '☁ Tudo copiado na nuvem'; b.className='nube-pill '+(pend?'warn':'ok'); }).catch(()=>{}); }

/* ---------- arranque destes serviços ---------- */
setInterval(cicloNube, 20000);
setTimeout(()=>{ checarConfigRemota(); checarVersao(); checarBaseServidor(); }, 4000);
setInterval(()=>{ if(document.visibilityState==='visible') checarVersao(); }, 2*60*1000);   // v1.6: versão nova chega em até 2 min com o app aberto setInterval(checarBaseServidor, 60*60*1000);
document.addEventListener('visibilitychange',()=>{ if(document.visibilityState==='visible'){ checarVersao(); } else { sessoesGuardar(); cicloNube(); } });
window.addEventListener('online',()=>{ cicloNube(); checarVersao(); });
