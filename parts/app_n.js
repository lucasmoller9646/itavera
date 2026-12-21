/* =====================================================================================
   v1.7 · registros que não se perdem
   1) Registros que ficaram «só no telefone» (salvos antes da v1.7 sem tocar «Salvar no banco de dados») vão sozinhos ao banco,
      uma única vez por telefone, menos os que parecem repetir outro (ficam marcados para conferir).
   2) Se o telefone fechar o app no meio de um registro (troca de app, câmera, falta de memória), ao abrir de novo ele volta
      ao mesmo registro e ao mesmo passo.
   3) Antes de abrir a câmera ou a galeria, o que já foi preenchido é salvo na hora.
   ===================================================================================== */
const MIGR17_KEY='itavera.migr17', ABERTO_KEY='itavera.form_aberto';
// conferidos no banco em 21/12/2026: repetem outro registro do mesmo animal no mesmo dia (o outro vai ao banco)
const PROVAVEIS_REPETIDOS={
  '4c486ba5-74f1-4fa1-b9ad-a4da288679f3':'repete a medicação do 6825 de 10/12 (registro 8e38f5eb)',
  '4072388f-b649-4583-9bdc-0073dc51caba':'repete a medicação do 872 de 11/12 (registro 95aeac2a)',
  'ee793e31-02bc-423d-ae3e-87d6c961fba5':'repete a medicação do 866 de 11/12 (registro 403fc7a2)',
  '134a1930-1a65-406e-a19e-a85b7d9d162d':'repete a medicação do 866 de 18/12 (registro 71b53272)'
};
async function migrarSoNoTelefone(){ if(!SESSAO) return; let feito=null; try{ feito=localStorage.getItem(MIGR17_KEY); }catch(e){} if(feito) return;
  let n=0, rep=0;
  await enCola(async()=>{ const todos=await dbAll();
    for(const w of todos){ if(!w.registro || w.estado==='enviado' || w.estado==='borrador' || w.publicar || w.edicion) continue;
      const r=w.registro; if(!(r.usuario===SESSAO.usuario || (!r.usuario && r.respondente===SESSAO.nome))) continue;
      if(PROVAVEIS_REPETIDOS[w.id]){ w.repetido=PROVAVEIS_REPETIDOS[w.id]; logEntry(w,'não enviado ao banco: provável repetido', w.repetido); rep++; }
      else { w.publicar=true; w.clave=SESSAO.token; w.autorizado_en=new Date().toISOString(); logEntry(w,'autorizado para publicar','envio automático da v1.7 (estava salvo só no telefone)'); n++; }
      w.nube=Object.assign({}, w.nube||{}, {pendiente:true}); await dbPut(w); } });
  try{ localStorage.setItem(MIGR17_KEY, new Date().toISOString()); }catch(e){}
  if(n||rep){ await recomputarEstado().catch(()=>{}); renderHome(); toast(n?(n===1?'1 registro que estava só no telefone vai agora ao banco de dados.':n+' registros que estavam só no telefone vão agora ao banco de dados.'):'Há registros para conferir na lista.'); if(navigator.onLine) syncPendientes(); } }
/* ---- voltar ao registro aberto ---- */
function marcarAberto(){ try{ if(formActivo() && formId) localStorage.setItem(ABERTO_KEY, JSON.stringify({id:formId, step, editando:!!editing, t:Date.now()})); }catch(e){} }
function limparAberto(){ try{ localStorage.removeItem(ABERTO_KEY); }catch(e){} }
{ const _show=show; show=function(id){ _show(id); if(id==='scr-form') setTimeout(marcarAberto, 0); else limparAberto(); }; }
{ const _rs=renderStep; renderStep=function(){ const x=_rs.apply(this, arguments); marcarAberto(); return x; }; }
{ const _sd=saveDraft; saveDraft=async function(){ const x=await _sd.apply(this, arguments); marcarAberto(); return x; }; }
async function retomarAberto(){ let m=null; try{ m=JSON.parse(localStorage.getItem(ABERTO_KEY)||'null'); }catch(e){} if(!m || !m.id) return;
  if(Date.now()-(m.t||0) > 24*3600*1000){ limparAberto(); return; } if(formActivo()) return;
  const w=await dbGet(m.id).catch(()=>null); if(!w){ limparAberto(); return; }
  if(w.estado==='borrador'){ await openDraft(w); const p=Math.max(1, Math.min(4, Number(m.step)||1)); if(p>1){ step=p; renderStep(); } toast('O app tinha fechado: voltamos ao registro que estava aberto.'); }
  else if(w.edicion){ await openDone(w); toast('O app tinha fechado: toque «Continuar a edição» para seguir.'); }
  else limparAberto(); }
/* ---- câmera / galeria: salva antes ---- */
document.addEventListener('click', e=>{ const t=e.target; if(!formActivo() || !t || !t.matches || !t.matches('input[type=file]')) return; dirty=true; autoGuardar(); }, true);
/* ---- ao abrir ---- */
setTimeout(async()=>{ try{ await retomarAberto(); }catch(e){ console.warn('retomar', e); } try{ await migrarSoNoTelefone(); }catch(e){ console.warn('migr17', e); } }, 1200);
