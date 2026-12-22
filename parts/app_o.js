/* =====================================================================================
   v1.8 · câmera dentro do app
   O botão «📷 Câmera» das fotos (animal morto, brinco, enfermidade…) abre a câmera DENTRO do app, sem sair para o app de
   câmera do telefone. Assim o Android não fecha o app no meio do registro (era o que fazia perder a foto e o lugar).
   Se o navegador não deixar usar a câmera, volta ao jeito antigo (câmera do telefone). «🖼 Galeria» continua igual.
   ===================================================================================== */
let camStream=null, camAlvo=null;
function camFechar(){ try{ if(camStream) camStream.getTracks().forEach(t=>t.stop()); }catch(e){} camStream=null; const ov=$('cam-ov'); ov.classList.add('hidden'); $('cam-video').srcObject=null; document.body.classList.remove('cam-on'); }
function camAntigo(key){ const inp=$('file-'+key); if(!inp) return; inp.setAttribute('capture','environment'); inp.click(); }
async function camAbrir(key){ camAlvo=key;
  if(!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia){ camAntigo(key); return; }
  try{ if(formActivo() && typeof autoGuardar==='function'){ dirty=true; autoGuardar(); } }catch(e){}
  const ov=$('cam-ov'); ov.classList.remove('hidden'); document.body.classList.add('cam-on'); $('cam-msg').textContent='Abrindo a câmera…'; $('cam-tirar').disabled=true;
  try{ camStream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'}, width:{ideal:1920}, height:{ideal:1080}}, audio:false});
    const v=$('cam-video'); v.srcObject=camStream; await v.play().catch(()=>{}); $('cam-msg').textContent='Enquadre e toque no botão redondo.'; $('cam-tirar').disabled=false; }
  catch(e){ camFechar(); toast('Não foi possível abrir a câmera aqui ('+(e.name||e.message||e)+'). Abrindo a câmera do telefone.'); camAntigo(key); } }
async function camTirar(){ const v=$('cam-video'); if(!v.videoWidth){ toast('A câmera ainda está abrindo.'); return; }
  // reduz já aqui (o app guarda a foto com 1280 px): menos memória e mais rápido em telefone fraco
  const k=Math.min(1, 1600/Math.max(v.videoWidth, v.videoHeight)); const c=document.createElement('canvas'); c.width=Math.round(v.videoWidth*k); c.height=Math.round(v.videoHeight*k);
  c.getContext('2d').drawImage(v,0,0,c.width,c.height); const key=camAlvo; camFechar(); toast('Processando a foto…');
  const blob=await new Promise(res=>c.toBlob(res,'image/jpeg',0.9)); if(!blob){ toast('Não foi possível tirar a foto.'); return; }
  const inp=$('file-'+key); const file=new File([blob], 'foto_'+key+'_'+Date.now()+'.jpg', {type:'image/jpeg'});
  try{ const dt=new DataTransfer(); dt.items.add(file); inp.files=dt.files; inp.dispatchEvent(new Event('change',{bubbles:true})); }
  catch(e){ toast('Não deu para usar a foto aqui; abra pela câmera do telefone.'); camAntigo(key); } }
$('cam-tirar').addEventListener('click', camTirar);
$('cam-fechar').addEventListener('click', camFechar);
$('cam-galeria').addEventListener('click', ()=>{ const key=camAlvo; camFechar(); const inp=$('file-'+key); if(inp){ inp.removeAttribute('capture'); inp.click(); } });
document.querySelectorAll('[data-cam]').forEach(btn=>{ const key=btn.dataset.cam; if(!key || !$('file-'+key)) return;
  btn.addEventListener('click', ev=>{ ev.stopImmediatePropagation(); ev.preventDefault(); camAbrir(key); }, true); });
document.addEventListener('visibilitychange', ()=>{ if(document.visibilityState==='hidden' && camStream) camFechar(); });
