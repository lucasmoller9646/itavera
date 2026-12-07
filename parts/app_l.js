/* =====================================================================================
   v1.5 · entrada por usuário (código pessoal), permissões por módulo, seletor de pasto no mapa,
   número sugerido do bezerro
   ===================================================================================== */
/* ---------- sessão ---------- */
function gravarSessao(s){ SESSAO=s; try{ if(s) localStorage.setItem(SESSAO_KEY, JSON.stringify(s)); else localStorage.removeItem(SESSAO_KEY); }catch(e){} }
let loginResolver=null;
function mostrarLogin(motivo, podeAdiar){ const ov=$('login-ov'); if(!$('login-logo').innerHTML){ const lg=[...document.querySelectorAll('header .brand svg')].find(x=>getComputedStyle(x).display!=='none'); if(lg) $('login-logo').innerHTML=lg.outerHTML; } $('login-motivo').textContent=motivo||'Digite o seu código pessoal de 6 números. Só é pedido uma vez neste telefone.';
  $('login-msg').classList.add('hidden'); $('login-cod').value=''; $('btn-login-depois').textContent=podeAdiar==='voltar'?'Agora não · voltar':'Entrar depois · só rascunhos'; ov.classList.remove('hidden'); document.body.classList.add('login-on'); setTimeout(()=>$('login-cod').focus(),120); }
function esconderLogin(){ $('login-ov').classList.add('hidden'); document.body.classList.remove('login-on'); }
// pede o código quando é preciso (salvar, publicar, relatório): devolve true se entrou
function exigirLogin(motivo){ if(SESSAO) return Promise.resolve(true); return new Promise(res=>{ loginResolver=res; mostrarLogin(motivo, 'voltar'); }); }
async function fazerLogin(){ const cod=$('login-cod').value.replace(/\D/g,''); const m=$('login-msg'); m.classList.remove('hidden');
  if(cod.length<4){ m.className='msg bad'; m.textContent='Digite o código completo.'; return; }
  if(!navigator.onLine||!cfg.endpoint){ m.className='msg warn'; m.textContent='Sem sinal: para entrar pela primeira vez o telefone precisa de internet. Enquanto isso, preencha os registros como rascunho; eles ficam guardados.'; return; }
  m.className='msg'; m.textContent='Conferindo…'; $('btn-login').disabled=true;
  try{ const res=await fetch(cfg.endpoint,{method:'POST', body:JSON.stringify({tipo:'login', codigo:cod, dispositivo:dispositivoId(), app_version:APP_VERSION}), redirect:'follow'}); const t=await res.text(); let j={}; try{ j=JSON.parse(t); }catch(e){ throw new Error('o servidor não respondeu direito'); }
    if(!j.ok){ m.className='msg bad'; m.textContent=j.error||'Código não aceito.'; return; }
    gravarSessao({ token:j.token, usuario:j.usuario.usuario, nome:j.usuario.nome, modulos:j.usuario.modulos||[], admin:!!j.usuario.admin, desde:new Date().toISOString(), verificado:new Date().toISOString() });
    esconderLogin(); aplicarSessao(); toast('Bem-vindo, '+SESSAO.nome+'!'); const r=loginResolver; loginResolver=null; if(r) r(true);
    try{ sessionStorage.removeItem('itavera.depois'); }catch(e){}
    if(typeof syncPendientes==='function') syncPendientes();
  }catch(e){ m.className='msg bad'; m.textContent='Não deu para falar com o servidor ('+(e.message||e)+'). Tente de novo.'; }
  finally{ $('btn-login').disabled=false; } }
$('btn-login').addEventListener('click', fazerLogin);
$('login-cod').addEventListener('keydown', e=>{ if(e.key==='Enter') fazerLogin(); });
$('btn-login-depois').addEventListener('click',()=>{ esconderLogin(); try{ sessionStorage.setItem('itavera.depois','1'); }catch(e){} const r=loginResolver; loginResolver=null; if(r) r(false); aplicarSessao(); });
$('btn-sem-login-entrar').addEventListener('click',()=>mostrarLogin(null,'voltar'));
$('btn-sair').addEventListener('click',()=>{ if(!SESSAO) { mostrarLogin(null,'voltar'); return; } if(!confirm('Sair deste telefone? Os rascunhos ficam guardados; para salvar de novo será preciso o código.')) return; gravarSessao(null); aplicarSessao(); show('scr-home'); renderHome(); mostrarLogin(); });
// o servidor avisou que a sessão não vale mais (código trocado, usuário inativo): volta a pedir o código
function sessaoInvalida(txt){ if(!SESSAO) return; let e=''; try{ e=JSON.parse(txt).error||''; }catch(x){} gravarSessao(null); aplicarSessao(); mostrarLogin((e||'A sessão não vale mais')+'. Digite o seu código de novo.'); }
{ const _f=window.fetch.bind(window); window.fetch=async(u,o)=>{ const r=await _f(u,o); try{ if(cfg && cfg.endpoint && u===cfg.endpoint) r.clone().text().then(t=>{ if(/"sessao_invalida":true/.test(t)) sessaoInvalida(t); }).catch(()=>{}); }catch(e){} return r; }; }
// confere a sessão e os módulos com o servidor quando há sinal (o Lucas pode mudar os módulos na planilha)
async function checarSessao(){ if(!SESSAO||!navigator.onLine||!cfg.endpoint) return; try{ const res=await fetch(cfg.endpoint,{method:'POST', body:api({tipo:'sessao'}), redirect:'follow'}); const j=JSON.parse(await res.text()); if(j.ok&&j.usuario&&SESSAO){ const ant=JSON.stringify(SESSAO.modulos); gravarSessao(Object.assign({}, SESSAO, {nome:j.usuario.nome, modulos:j.usuario.modulos||[], admin:!!j.usuario.admin, verificado:new Date().toISOString()})); if(ant!==JSON.stringify(SESSAO.modulos)){ aplicarSessao(); toast('Seus módulos foram atualizados.'); } } }catch(e){} }

/* ---------- permissões na tela ---------- */
function pintarRespondentes(){ RESPONDENTES = SESSAO?[SESSAO.nome]:['Sem login']; const nome=RESPONDENTES[0];
  SEGS_RESP.forEach(id=>{ const seg=$(id); if(!seg) return; seg.innerHTML=''; const b=document.createElement('button'); b.type='button'; b.dataset.v=nome; b.textContent=nome; seg.appendChild(b); setSeg(seg, nome); });
  cfg.respondente=nome; saveCfg(); }
function aplicarSessao(){ pintarRespondentes(); const logado=!!SESSAO;
  $('sem-login').classList.toggle('hidden', logado);
  document.querySelectorAll('[data-tipo]').forEach(b=>{ if(b.closest('#scr-form')) b.classList.toggle('hidden', logado && !pode(b.dataset.tipo)); });
  let nMod=0; document.querySelectorAll('#modulos [data-mod]').forEach(b=>{ const ok=pode(b.dataset.mod); b.classList.toggle('hidden', !ok); if(ok) nMod++; });
  $('modulos-tit').classList.toggle('hidden', !nMod); $('modulos').classList.toggle('hidden', !nMod);
  document.querySelectorAll('[data-perm]').forEach(e=>e.classList.toggle('hidden', !pode(e.dataset.perm)));
  const cu=$('c-usuario'); if(cu){ cu.className='msg '+(logado?'ok':'warn'); cu.innerHTML=logado?'Usuário: <b></b><br><small></small>':'Ninguém entrou neste telefone: só rascunhos.'; if(logado){ cu.querySelector('b').textContent=SESSAO.nome; const m=SESSAO.modulos||[]; cu.querySelector('small').textContent=m.includes('todos')?'Acesso completo':'Acesso: '+m.map(x=>TIPO_LABEL[x]||({auditoria:'Vacinação e auditoria',descarte:'Descarte',desmama:'Desmama',brincagem:'Brincagem',guia:'Guia da Fazenda',animal:'Consultar animal',relatorios:'Relatórios',config:'Configuração'}[x])||x).join(' · '); } }
  $('btn-sair').textContent=logado?'Sair deste telefone (entrar com outro código)':'Entrar com o código'; }
// ao abrir: primeira coisa é o código (a não ser que a pessoa tenha escolhido "entrar depois" nesta abertura)
function iniciarSessao(){ aplicarSessao(); let depois=false; try{ depois=sessionStorage.getItem('itavera.depois')==='1'; }catch(e){} if(!SESSAO && !depois) mostrarLogin(); else checarSessao(); }
window.addEventListener('online', checarSessao);

/* ---------- seletor de pasto: escrever (sugestões) ou tocar no mapa ---------- */
const PM={inp:null, sel:null, vb:null, full:null, pr:null, ptr:new Map(), pinch:null, arr:null, moveu:false};
function pmVB(){ return PM.vb.map(v=>v.toFixed(1)).join(' '); }
function pmPintar(){ const pr=projecaoMapa(1000); PM.pr=pr; PM.full=[0,0,1000,pr.H]; PM.vb=PM.full.slice();
  let s='<svg id="pm-map" viewBox="'+pmVB()+'" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Mapa dos pastos">';
  if(BASE.perimetro&&BASE.perimetro.pol) s+='<path d="'+caminhoSvg([BASE.perimetro.pol],pr)+'" fill="#6E746C" fill-opacity=".25" stroke="#6E746C" stroke-width="1.5"/>';
  const ps=(BASE.pastos||[]).filter(p=>p.pol);
  ps.forEach(p=>{ const arr=typeof pastoArrendado==='function'&&pastoArrendado(p); s+='<path class="pm-p'+(arr?' arr':'')+'" data-nome="'+esc(p.nome)+'" fill-rule="evenodd" d="'+caminhoSvg(p.pol.concat(p.furos||[]),pr)+'"/>'; });
  ps.forEach(p=>{ const [cx,cy]=centroideTela(p,pr); const fs=p.ha>100?24:p.ha>40?20:15; s+='<text x="'+cx.toFixed(1)+'" y="'+(cy+fs/3).toFixed(1)+'" font-size="'+fs+'" text-anchor="middle" pointer-events="none">'+esc(p.nome.replace(/^Pasto\s*/,''))+'</text>'; });
  s+='</svg>'; $('pm-svg').innerHTML=s; pmMarcar(); }
function pmMarcar(){ document.querySelectorAll('#pm-map .pm-p').forEach(e=>e.classList.toggle('sel', e.dataset.nome===PM.sel)); const p=PM.sel&&(BASE.pastos||[]).find(x=>x.nome===PM.sel);
  const lotes=PM.sel?lotesTodos().filter(l=>pkey(l.pasto||'')===pkey(PM.sel)).map(l=>l.nome):[];
  $('pm-sel').innerHTML=PM.sel?'<b></b><br><small></small>':'Nenhum pasto escolhido.'; if(PM.sel){ $('pm-sel').querySelector('b').textContent=PM.sel+(p&&p.ha?' · '+String(p.ha).replace('.',',')+' ha':''); $('pm-sel').querySelector('small').textContent=(p&&pastoArrendado(p)?'Arrendado para lavoura · ':'')+(lotes.length?'Hoje: '+lotes.join(', '):'Sem lote registrado hoje'); }
  $('pm-ok').disabled=!PM.sel; }
function pmZoom(f, cx, cy){ const [x,y,w,h]=PM.vb; const nw=Math.min(PM.full[2], Math.max(PM.full[2]/12, w*f)), nh=nw*h/w; cx=cx==null?x+w/2:cx; cy=cy==null?y+h/2:cy;
  PM.vb=[cx-(cx-x)*nw/w, cy-(cy-y)*nh/h, nw, nh]; pmLimitar(); $('pm-map').setAttribute('viewBox', pmVB()); }
function pmLimitar(){ const [x,y,w,h]=PM.vb; const F=PM.full; PM.vb=[Math.min(Math.max(x, F[0]-w*.25), F[2]-w*.75), Math.min(Math.max(y, F[1]-h*.25), F[3]-h*.75), w, h]; }
function pmPonto(ev){ const svg=$('pm-map'); const r=svg.getBoundingClientRect(); const [x,y,w,h]=PM.vb; const sc=Math.min(r.width/w, r.height/h); const ox=(r.width-w*sc)/2, oy=(r.height-h*sc)/2; return [x+(ev.clientX-r.left-ox)/sc, y+(ev.clientY-r.top-oy)/sc, sc]; }
function abrirMapaPasto(inp){ if(!(BASE.pastos||[]).some(p=>p.pol)){ toast('A base não tem o mapa dos pastos.'); return; } PM.inp=inp; const v=inp.value.trim(); const p=v&&poligonoDoPasto(v); PM.sel=p?p.nome:null;
  const lab=inp.closest('label'); $('pm-titulo').textContent='Escolher no mapa'+(lab&&lab.querySelector('span')?' · '+lab.querySelector('span').textContent.replace(/\s*\(.*\)$/,''):''); $('pm-modal').classList.remove('hidden'); pmPintar(); }
$('pm-fechar').addEventListener('click',()=>$('pm-modal').classList.add('hidden'));
$('pm-ok').addEventListener('click',()=>{ if(!PM.sel||!PM.inp) return; PM.inp.value=PM.sel; PM.inp.dispatchEvent(new Event('input',{bubbles:true})); PM.inp.dispatchEvent(new Event('change',{bubbles:true})); const lab=PM.inp.closest('label'); const box=lab&&lab.querySelector('.sugs'); if(box) setTimeout(()=>box.classList.add('hidden'),30); PM.inp.blur(); dirty=true; $('pm-modal').classList.add('hidden'); toast('Pasto: '+PM.sel); });
$('pm-mais').addEventListener('click',()=>pmZoom(0.6)); $('pm-menos').addEventListener('click',()=>pmZoom(1/0.6)); $('pm-todo').addEventListener('click',()=>{ PM.vb=PM.full.slice(); $('pm-map').setAttribute('viewBox', pmVB()); });
{ const W=$('pm-svg');
  W.addEventListener('pointerdown',e=>{ W.setPointerCapture&&W.setPointerCapture(e.pointerId); PM.ptr.set(e.pointerId,{x:e.clientX,y:e.clientY}); PM.moveu=false; if(PM.ptr.size===2){ const [a,b]=[...PM.ptr.values()]; PM.pinch={d:Math.hypot(a.x-b.x,a.y-b.y), vb:PM.vb.slice()}; } else PM.arr={x:e.clientX,y:e.clientY,vb:PM.vb.slice()}; });
  W.addEventListener('pointermove',e=>{ if(!PM.ptr.has(e.pointerId)) return; PM.ptr.set(e.pointerId,{x:e.clientX,y:e.clientY}); const svg=$('pm-map'); if(!svg) return; const r=svg.getBoundingClientRect();
    if(PM.ptr.size===2 && PM.pinch){ const [a,b]=[...PM.ptr.values()]; const d=Math.hypot(a.x-b.x,a.y-b.y); if(d>10){ const f=PM.pinch.d/d; const [x,y,w,h]=PM.pinch.vb; const mid=pmPonto({clientX:(a.x+b.x)/2, clientY:(a.y+b.y)/2}); PM.vb=PM.pinch.vb.slice(); pmZoom(f, mid[0], mid[1]); PM.moveu=true; } return; }
    if(PM.arr){ const dx=e.clientX-PM.arr.x, dy=e.clientY-PM.arr.y; if(Math.abs(dx)+Math.abs(dy)>6) PM.moveu=true; if(!PM.moveu) return; const [x,y,w,h]=PM.arr.vb; const sc=Math.min(r.width/w, r.height/h); PM.vb=[x-dx/sc, y-dy/sc, w, h]; pmLimitar(); svg.setAttribute('viewBox', pmVB()); } });
  const fim=e=>{ const era=PM.ptr.size; PM.ptr.delete(e.pointerId); if(PM.ptr.size<2) PM.pinch=null; if(!PM.ptr.size){ if(!PM.moveu && era===1 && e.type==='pointerup'){ const el=document.elementFromPoint(e.clientX,e.clientY); const p=el&&el.closest&&el.closest('.pm-p'); if(p){ PM.sel=p.dataset.nome; pmMarcar(); } } PM.arr=null; } };
  W.addEventListener('pointerup',fim); W.addEventListener('pointercancel',fim);
  W.addEventListener('wheel',e=>{ e.preventDefault(); const p=pmPonto(e); pmZoom(e.deltaY>0?1.15:1/1.15, p[0], p[1]); },{passive:false}); }
// põe o botão 🗺 ao lado de todo campo de pasto
function botaoMapaPasto(inp){ if(!inp||inp.dataset.mapa) return; inp.dataset.mapa='1'; const w=document.createElement('div'); w.className='pasto-linha'; inp.parentNode.insertBefore(w, inp); w.appendChild(inp);
  const b=document.createElement('button'); b.type='button'; b.className='btn pasto-mapa-btn'; b.innerHTML='🗺<small>Mapa</small>'; b.title='Escolher no mapa'; b.addEventListener('click',()=>abrirMapaPasto(inp)); w.appendChild(b); }
['f-piquete','f-tp-origem','f-tp-destino','lm-pasto'].forEach(id=>botaoMapaPasto($(id)));

/* ---------- nascimento: próximo nº da sequência do ano ---------- */
let proxCriaServidor={};
function ultimoNumCria(ano){ let mx=0; BASE.animais.forEach(a=>{ const m=/^(\d{4})-(\d{1,5})$/.exec(String(a.id||'')); if(m && +m[1]===ano) mx=Math.max(mx, +m[2]); });
  (typeof REGS!=='undefined'?REGS:[]).forEach(r=>{ if(r.tipo_evento==='nacimiento' && String(r.fecha_evento||'').slice(0,4)===String(ano)){ const n=parseInt((r.datos||{}).nro_cria,10); if(n) mx=Math.max(mx,n); } });
  if(proxCriaServidor[ano]) mx=Math.max(mx, proxCriaServidor[ano]); return mx; }
function sugerirNumCria(forcar){ if(typeof tipo==='undefined'||tipo!=='nacimiento') return; const inp=$('f-cria-num'); const ano=+(($('f-fecha').value||todayISO()).slice(0,4)); const ult=ultimoNumCria(ano); const prox=ult+1;
  if(editing && editing.registro && editing.registro.tipo_evento==='nacimiento' && !forcar) return;
  if(!inp.value.trim() || inp.dataset.sugerido===inp.value.trim()){ inp.value=String(prox); inp.dataset.sugerido=String(prox); dirty=true; checarCriaNum(); const h=$('cria-num-hint'); h.textContent='Sugerido: '+prox+' (o último de '+ano+' foi '+(ult||'—')+'). Confira com o nº anotado no bezerro.'; h.style.color='var(--ok)'; } }
async function buscarProxCriaServidor(ano){ if(!SESSAO||!navigator.onLine||!cfg.endpoint) return; try{ const res=await fetch(cfg.endpoint,{method:'POST', body:api({tipo:'proximo_cria', ano}), redirect:'follow'}); const j=JSON.parse(await res.text()); if(j.ok){ proxCriaServidor[ano]=j.ultimo||0; sugerirNumCria(); } }catch(e){} }
$('f-cria-num').addEventListener('input',()=>{ if($('f-cria-num').value.trim()!==$('f-cria-num').dataset.sugerido) delete $('f-cria-num').dataset.sugerido; });
$('f-fecha').addEventListener('change',()=>{ if(typeof tipo!=='undefined'&&tipo==='nacimiento'){ sugerirNumCria(); buscarProxCriaServidor(+($('f-fecha').value||todayISO()).slice(0,4)); } });
document.querySelectorAll('#scr-form [data-tipo="nacimiento"]').forEach(b=>b.addEventListener('click',()=>setTimeout(()=>{ sugerirNumCria(); buscarProxCriaServidor(+($('f-fecha').value||todayISO()).slice(0,4)); },60)));

iniciarSessao();
