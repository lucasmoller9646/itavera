/* =====================================================================================
   GUIA DA FAZENDA · mapa de lotação
   Mapa dos 34 pastos (polígonos do GeoPDF) pintado pela lotação: hoje (estática) e média dos últimos 12 meses.
   Faixas: azul = sem animais (descansando) · vermelho < 0,7 UA/ha · amarelo 0,7 a 1,0 · verde 1,0 a 1,4 · verde escuro ≥ 1,4.
   UA = peso estimado ÷ 450 kg. Onde está cada lote vem das transferências de pasto (ou de Configuração › Lotes e pastos).
   Histórico: lotação no dia 1º de cada mês, reconstruída pelas transferências registradas; com menos de 12 meses de
   dados, a "média 12 meses" é a média dos meses disponíveis (anualizada) e o app diz quantos meses entraram.
   ===================================================================================== */
const FAIXAS_UA=[
  {nome:'Sem animais (descansando)', cor:'#4F86E8'},
  {nome:'Menos de 0,7 UA/ha', cor:'#D93A2B'},
  {nome:'0,7 a 1,0 UA/ha', cor:'#F2C230'},
  {nome:'1,0 a 1,4 UA/ha', cor:'#62B85C'},
  {nome:'1,4 UA/ha ou mais', cor:'#1E6B34'},
];
const SEM_DADO_COR='#9AA39A';
const COR_ARRENDADO='#B08D57';   // pastos arrendados para lavoura: no mapa, fora da lotação
function faixaUA(v){ if(v==null||isNaN(v)) return -1; if(v<=0) return 0; if(v<0.7) return 1; if(v<1.0) return 2; if(v<1.4) return 3; return 4; }
function corUA(v){ const f=faixaUA(v); return f<0?SEM_DADO_COR:FAIXAS_UA[f].cor; }
const fmtUA = v => v==null||isNaN(v) ? '—' : v.toFixed(2).replace('.',',');
const fmtNum = v => Math.round(v).toLocaleString('pt-BR');
const pkey = n => String(n||'').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/^\s*(pasto|potrero|piquete)\s*/,'').replace(/^p(?=\d)/,'').replace(/[\s._-]+/g,'');
const pastoArrendado = p => !!(p && p.arrendado);
function poligonoDoPasto(nome){ if(!nome) return null; const k=pkey(nome); const ach=kk=>(BASE.pastos||[]).find(p=>p.pol && pkey(p.nome)===kk)||null;
  const p=ach(k); if(p) return p; const al=(BASE.pastos_alias||{})[k]; return al?ach(pkey(al)):null; }   // apelidos do campo: 18A/18B/18C → 18, 27 reserva → 27, "2" → 2A…
const areaPastosHa = () => (BASE.pastos||[]).filter(p=>p.pol && !pastoArrendado(p)).reduce((s,p)=>s+(+p.ha||0),0);   // arrendados (lavoura) não entram na lotação

/* ---------- motor de lotação ----------
   Hoje: lotes com contagem (estoque do capataz) pela contagem por categoria; os demais pelos animais identificados.
   Passado: até a data de corte da base (BASE.hist_lotacao.corte), média de cada mês reconstruída do WhatsApp
   (tools/aplicar_estoque.py); depois do corte, pelas transferências de pasto registradas no app. */
function lotacaoCalc(){
  const hoje=todayISO(); const V=vivos(); const HL=BASE.hist_lotacao||null; const corte=HL?HL.corte:'';
  const uaLote={}, cabLote={}; const LT=lotesTodos(); const contados=new Set(LT.filter(l=>contagemLote(l)).map(l=>l.nome));
  LT.forEach(l=>{ const u=uaContagem(l,hoje); if(u){ uaLote[l.nome]=u.ua; cabLote[l.nome]=u.cab; } });
  let semLoteBase=0;
  V.forEach(a=>{ const l=loteNome(a)||'(sem lote)'; if(contados.has(l)) return; if(l==='(sem lote)' && contados.size){ semLoteBase++; return; }
    uaLote[l]=(uaLote[l]||0)+(pesoLoteEst(l)||pesoEstimado(a))/UA_KG; cabLote[l]=(cabLote[l]||0)+1; });
  const histLote={}; BASE_LOCAL.pasto_hist.slice().sort((a,b)=>String(a.fecha).localeCompare(String(b.fecha))).forEach(h=>{ (histLote[h.lote]=histLote[h.lote]||[]).push(h); });
  // onde estava o lote numa data e com quantas UA
  const pastoEm=(lote,data)=>{ const hs=histLote[lote]||[]; const ate=hs.filter(h=>h.fecha<=data); if(ate.length) return ate[ate.length-1].para||''; if(hs.length) return hs[0].de||''; return pastoDoLote(lote)||''; };
  const uaEm=(lote,data)=>{ const hs=(histLote[lote]||[]).filter(h=>h.fecha<=data && h.cabecas && h.peso); if(data>=hoje || !hs.length) return {ua:uaLote[lote]||0, cab:cabLote[lote]||0}; const h=hs[hs.length-1]; return {ua:h.cabecas*h.peso/UA_KG, cab:h.cabecas}; };
  const lotes=[...new Set(Object.keys(uaLote).concat(Object.keys(histLote)))];
  const pastos=(BASE.pastos||[]).filter(p=>p.pol && !pastoArrendado(p));
  const estadoVivo=data=>{ const out={}; pastos.forEach(p=>out[p.nome]={ua:0, cab:0, lotes:[]}); const semMapa={}, semPasto=[];
    lotes.forEach(l=>{ const {ua,cab}=uaEm(l,data); if(!cab && !ua) return; const pn=pastoEm(l,data); const pol=poligonoDoPasto(pn);
      if(pol && !out[pol.nome]){ (semMapa[pol.nome+' (arrendado)']=semMapa[pol.nome+' (arrendado)']||[]).push({nome:l, ua, cab}); } else if(pol){ const o=out[pol.nome]; o.ua+=ua; o.cab+=cab; o.lotes.push({nome:l, ua, cab}); } else if(pn){ (semMapa[pn]=semMapa[pn]||[]).push({nome:l, ua, cab}); } else if(l!=='(sem lote)'||cab) semPasto.push({nome:l, ua, cab}); });
    return {porPasto:out, semMapa, semPasto}; };
  const estadoHist=data=>{ const mm=HL.meses[data.slice(0,7)]||{}; const out={}; pastos.forEach(p=>out[p.nome]={ua:0, cab:0, lotes:[]}); const semMapa={};
    Object.keys(mm).forEach(k=>{ const v=mm[k]; const x={nome:v[2]||'lote', ua:+v[0]||0, cab:+v[1]||0, conf:v[3]||''};
      if(k[0]==='~'){ (semMapa[k.slice(1)]=semMapa[k.slice(1)]||[]).push(x); return; }
      const pol=poligonoDoPasto(k); if(pol && !out[pol.nome]){ (semMapa[pol.nome+' (arrendado)']=semMapa[pol.nome+' (arrendado)']||[]).push(x); return; } if(pol&&out[pol.nome]){ const o=out[pol.nome]; o.ua+=x.ua; o.cab+=x.cab; o.lotes.push(x); } });
    return {porPasto:out, semMapa, semPasto:[], hist:true}; };
  const estado=data=>(HL && data<corte && HL.meses && HL.meses[data.slice(0,7)]) ? estadoHist(data) : estadoVivo(data);
  // início dos dados: histórico da base, primeira transferência de pasto ou primeiro registro
  const datas=BASE_LOCAL.pasto_hist.map(h=>h.fecha).concat((typeof REGS!=='undefined'?REGS:[]).map(r=>r.fecha_evento)).concat(HL&&HL.meses?Object.keys(HL.meses).map(m=>m+'-01'):[]).filter(Boolean).sort();
  const inicio=datas.length?datas[0]:hoje;
  const ini12=mesMenos(hoje.slice(0,7),11)+'-01';
  const meses=mesesEntre((inicio<ini12?ini12:inicio).slice(0,7)+'-01', hoje).map(m=>m+'-01').filter(d=>d>=inicio.slice(0,7)+'-01' && d<=hoje);
  const pontos12=meses.map(d=>({data:d, est:estado(d)})); const atual=estado(hoje); pontos12.push({data:hoje, est:atual, hoje:true});
  // série longa para o gráfico (até 36 meses)
  const iniLonga=mesMenos(hoje.slice(0,7),35)+'-01'; const mesesLongos=mesesEntre((inicio<iniLonga?iniLonga:inicio).slice(0,7)+'-01', hoje).map(m=>m+'-01').filter(d=>d<=hoje);
  const serie=mesesLongos.map(d=>({data:d, hist:!!(HL&&d<corte), est:meses.includes(d)?pontos12.find(p=>p.data===d).est:estado(d)})); serie.push({data:hoje, est:atual, hoje:true});
  const res={}; pastos.forEach(p=>{ const ha=+p.ha||0; const h=atual.porPasto[p.nome]; const vals=pontos12.map(pt=>ha?pt.est.porPasto[p.nome].ua/ha:0);
    res[p.nome]={pasto:p, ha, cab:h.cab, ua:h.ua, uaha:ha?h.ua/ha:null, lotes:h.lotes, media:vals.length?vals.reduce((a,b)=>a+b,0)/vals.length:null, serie:serie.map(pt=>({data:pt.data, hoje:!!pt.hoje, hist:!!pt.hist, uaha:ha?pt.est.porPasto[p.nome].ua/ha:0, cab:pt.est.porPasto[p.nome].cab, lotes:pt.est.porPasto[p.nome].lotes.map(x=>x.nome)}))}; });
  const area=areaPastosHa(); const uaMap=Object.values(res).reduce((s,x)=>s+x.ua,0);
  const fazendaSerie=serie.map(pt=>({data:pt.data, hoje:!!pt.hoje, hist:!!pt.hist, uaha:area?Object.values(pt.est.porPasto).reduce((s,x)=>s+x.ua,0)/area:0}));
  const media12=area?pontos12.reduce((s,pt)=>s+Object.values(pt.est.porPasto).reduce((a,x)=>a+x.ua,0)/area,0)/pontos12.length:null;
  const uaTotal=Object.values(uaLote).reduce((a,b)=>a+b,0), cabTotal=Object.values(cabLote).reduce((a,b)=>a+b,0);
  return { hoje, res, arrendados:(BASE.pastos||[]).filter(p=>p.pol && pastoArrendado(p)), semMapa:atual.semMapa, semPasto:atual.semPasto, area, uaMap, uaTotal, cabTotal, cabMap:Object.values(res).reduce((s,x)=>s+x.cab,0),
    lotacaoHoje:area?uaMap/area:null, media12, nMeses:datas.length?meses.length:0, inicio, fazendaSerie, pesoMedio:cabTotal?uaTotal*UA_KG/cabTotal:0,
    contagem:contados.size?{lotes:contados.size, data:(LT.find(l=>contagemLote(l))||{}).data_contagem||''}:null, semLoteBase, hist:HL?{corte, fonte:HL.fonte||'', nota:HL.nota||''}:null }; }
/* transferências que tocam um pasto do mapa: histórico da base (WhatsApp) + registradas no app */
function movimentosDoPasto(pol){ const out=[]; const HL=BASE.hist_lotacao;
  ((HL&&HL.transf)||[]).forEach(t=>{ const e=poligonoDoPasto(t[3])===pol, s=poligonoDoPasto(t[2])===pol; if(e||s) out.push({fecha:t[0], lote:t[1], de:t[2], para:t[3], origem:{W:'WhatsApp',I:'inferida',S:'saiu sem aviso'}[t[4]]||'', entrou:e, interno:e&&s}); });
  BASE_LOCAL.pasto_hist.forEach(h=>{ const e=poligonoDoPasto(h.para)===pol, s=poligonoDoPasto(h.de)===pol; if(e||s) out.push({fecha:h.fecha, lote:h.lote, de:h.de, para:h.para, cabecas:h.cabecas, peso:h.peso, origem:'app', entrou:e, interno:e&&s}); });
  return out.sort((a,b)=>String(a.fecha).localeCompare(String(b.fecha))); }
function todasTransferencias(){ const HL=BASE.hist_lotacao; const out=((HL&&HL.transf)||[]).map(t=>({fecha:t[0], lote:t[1], de:t[2], para:t[3], origem:{W:'WhatsApp',I:'inferida',S:'saiu sem aviso'}[t[4]]||''}));
  BASE_LOCAL.pasto_hist.forEach(h=>out.push({fecha:h.fecha, lote:h.lote, de:h.de, para:h.para, cabecas:h.cabecas, peso:h.peso, origem:'app'}));
  return out.sort((a,b)=>String(a.fecha).localeCompare(String(b.fecha))); }

/* ---------- mapa SVG ---------- */
function projecaoMapa(larg){ const per=(BASE.perimetro&&BASE.perimetro.pol)||[].concat(...(BASE.pastos||[]).filter(p=>p.pol).map(p=>p.pol[0]));
  let x0=Infinity,x1=-Infinity,y0=Infinity,y1=-Infinity; per.forEach(([lon,lat])=>{ x0=Math.min(x0,lon); x1=Math.max(x1,lon); y0=Math.min(y0,lat); y1=Math.max(y1,lat); });
  const k=Math.cos((y0+y1)/2*Math.PI/180); const pad_=larg*0.02; const esc=(larg-2*pad_)/((x1-x0)*k); const alt=(y1-y0)*esc+2*pad_;
  return { W:larg, H:alt, xy:(lon,lat)=>[pad_+(lon-x0)*k*esc, pad_+(y1-lat)*esc] }; }
function caminhoSvg(aneis, pr){ return aneis.map(a=>a.map(([lon,lat],i)=>{ const [x,y]=pr.xy(lon,lat); return (i?'L':'M')+x.toFixed(1)+' '+y.toFixed(1); }).join('')+'Z').join(''); }
function centroideTela(p, pr){ return pr.xy(p.lon, p.lat); }
let GUIA={modo:'hoje', calc:null, sel:null};
function guiaValor(x){ return GUIA.modo==='hoje' ? (x.cab?x.uaha:0) : x.media; }
function guiaPintarMapa(){ const c=GUIA.calc; const pr=projecaoMapa(1000); const wrap=$('guia-svg-wrap');
  let s='<svg viewBox="0 0 1000 '+pr.H.toFixed(0)+'" role="img" aria-label="Mapa de lotação dos pastos">';
  if(BASE.perimetro&&BASE.perimetro.pol) s+='<path d="'+caminhoSvg([BASE.perimetro.pol],pr)+'" fill="#6E746C" fill-opacity=".35" stroke="#6E746C" stroke-width="1.5"/>';
  Object.values(c.res).forEach(x=>{ const p=x.pasto; s+='<path class="pasto'+(GUIA.sel===p.nome?' sel':'')+'" data-nome="'+esc(p.nome)+'" fill-rule="evenodd" fill="'+corUA(guiaValor(x))+'" d="'+caminhoSvg(p.pol.concat(p.furos||[]),pr)+'"/>'; });
  (c.arrendados||[]).forEach(p=>{ s+='<path fill-rule="evenodd" fill="'+COR_ARRENDADO+'" fill-opacity=".55" stroke="#fff" stroke-width="1" d="'+caminhoSvg(p.pol.concat(p.furos||[]),pr)+'"><title>'+esc(p.nome)+' · arrendado (lavoura)</title></path>'; const [cx,cy]=centroideTela(p,pr); s+='<text x="'+cx.toFixed(1)+'" y="'+(cy+5).toFixed(1)+'" font-size="15" text-anchor="middle" fill-opacity=".8">'+esc(p.nome.replace(/^Pasto\s*/,''))+' · lavoura</text>'; });
  Object.values(c.res).forEach(x=>{ const p=x.pasto; const [cx,cy]=centroideTela(p,pr); const fs=x.ha>100?22:x.ha>40?18:14; s+='<text x="'+cx.toFixed(1)+'" y="'+(cy+fs/3).toFixed(1)+'" font-size="'+fs+'" text-anchor="middle">'+esc(p.nome.replace(/^Pasto\s*/,''))+'</text>'; });
  s+='</svg>'; wrap.innerHTML=s;
  $('guia-legenda').innerHTML=FAIXAS_UA.map(f=>'<span><i style="background:'+f.cor+'"></i>'+esc(f.nome)+'</span>').join('')+((c.arrendados||[]).length?'<span><i style="background:'+COR_ARRENDADO+'"></i>Arrendado (lavoura) · fora da lotação</span>':'')+(GUIA.modo==='media'&&c.nMeses<12?'<span class="hint">média de '+(c.nMeses||0)+' '+(c.nMeses===1?'mês':'meses')+' com dados (anualizada)</span>':''); }
function guiaKpis(){ const c=GUIA.calc; const k=$('guia-kpis'); const ocup=Object.values(c.res).filter(x=>x.cab).length;
  const box=(t,v,sub,dest)=>'<div'+(dest?' class="dest"':'')+'><span>'+esc(t)+'</span><b>'+v+'</b><small>'+esc(sub||'')+'</small></div>';
  k.innerHTML=box('Cabeças hoje', fmtNum(c.cabTotal), (c.contagem?'contagem '+fmtDate(c.contagem.data)+' · ':'')+fmtNum(c.cabMap)+' em pastos do mapa')+box('UA hoje', fmtNum(c.uaTotal), 'PV médio '+fmtNum(c.pesoMedio)+' kg · UA = PV ÷ 450')+box('Área de pastos', fmtNum(c.area)+' ha', ocup+' de '+Object.keys(c.res).length+' pastos ocupados')+box('Lotação hoje', fmtUA(c.lotacaoHoje)+' UA/ha', 'média 12 m '+fmtUA(c.media12)+(c.nMeses<12?' ('+(c.nMeses||0)+' meses)':''), true); }
function guiaAvisos(){ const c=GUIA.calc; const av=$('guia-aviso'); const fo=$('guia-fonte'); const ft=[];
  if(c.contagem) ft.push('Hoje: contagem do capataz de '+fmtDate(c.contagem.data)+' ('+c.contagem.lotes+' lotes'+(c.semLoteBase?'; '+fmtNum(c.semLoteBase)+' animais da base ainda sem lote não entram — aguardam auditoria':'')+').');
  if(c.hist) ft.push('Até '+fmtDate(c.hist.corte)+': média de cada mês reconstruída do WhatsApp (trocas escritas + inferidas; lote sem composição conhecida = lote médio do rebanho).');
  fo.textContent=ft.join(' '); fo.classList.toggle('hidden',!ft.length); const sp=c.semPasto.filter(x=>x.cab); const nMapa=c.cabMap;
  if(!nMapa){ av.innerHTML='<b>Nenhum lote está ligado a um pasto do mapa ainda.</b> Informe o pasto de cada lote numa <i>Transferência de pasto</i> (Novo registro) ou em ⚙ Configuração › Lotes e pastos, escrevendo o nome como no mapa (ex.: "Pasto 14" ou "14"). Até lá, todos os pastos aparecem como descansando.'; av.classList.remove('hidden'); }
  else av.classList.add('hidden');
  const sm=$('guia-semmapa'); const nomesSM=Object.keys(c.semMapa); if(!sp.length && !nomesSM.length){ sm.classList.add('hidden'); return; }
  let h='<div class="med-tit">Animais fora do mapa</div><table class="guia-tab">'; nomesSM.forEach(pn=>c.semMapa[pn].forEach(l=>{ h+='<tr><td>'+esc(l.nome)+'</td><td>pasto "'+esc(pn)+'" (não está no mapa)</td><td>'+l.cab+' cab.</td></tr>'; }));
  sp.forEach(l=>{ h+='<tr><td>'+esc(l.nome)+'</td><td>sem pasto informado</td><td>'+l.cab+' cab.</td></tr>'; }); sm.innerHTML=h+'</table>'; sm.classList.remove('hidden'); }
function guiaInfo(nome){ const x=GUIA.calc.res[nome]; const box=$('guia-info'); if(!x){ box.classList.add('hidden'); return; } GUIA.sel=nome; guiaPintarMapa();
  const chip=v=>'<span class="ua-chip" style="background:'+corUA(v)+';color:'+(faixaUA(v)===2?'#1b1b1b':'#fff')+'">'+fmtUA(v)+'</span>';
  let h='<div class="row" style="justify-content:space-between;align-items:center"><b style="font-family:var(--font-display);font-size:20px">'+esc(x.pasto.nome)+'</b><span class="badge">'+String(x.ha).replace('.',',')+' ha</span></div>';
  h+='<span class="hint">'+esc(x.pasto.cat||'')+'</span><table class="guia-tab"><tr><td>Lotação hoje</td><td>'+(x.cab?chip(x.uaha):chip(0)+' descansando')+'</td></tr><tr><td>Média '+(GUIA.calc.nMeses>=12?'12 meses':(GUIA.calc.nMeses||0)+' meses')+'</td><td>'+chip(x.media)+'</td></tr><tr><td>Cabeças</td><td>'+x.cab+'</td></tr><tr><td>UA</td><td>'+x.ua.toFixed(1).replace('.',',')+'</td></tr></table>';
  if(x.lotes.length){ h+='<div class="med-tit">Lotes hoje</div><table class="guia-tab">'+x.lotes.map(l=>{ const lt=loteDe(l.nome); const ct=contagemTxt(lt); return '<tr><td>'+esc(l.nome)+(ct?'<br><small class="hint">'+esc(ct)+'</small>':'')+'</td><td>'+fmtNum(l.cab)+' cab. · '+l.ua.toFixed(1).replace('.',',')+' UA</td></tr>'; }).join('')+'</table>'; }
  const ult=movimentosDoPasto(x.pasto).slice(-1)[0]; if(ult) h+='<span class="hint">Última mudança: '+fmtDate(ult.fecha)+' · '+esc(ult.lote)+' '+(ult.interno?'mudou de divisão':ult.entrou?'entrou':'saiu')+(ult.origem&&ult.origem!=='app'?' ('+esc(ult.origem)+')':'')+'</span>';
  h+='<button class="btn" type="button" id="guia-ver-hist">📈 Ver histórico de lotação</button>';
  box.innerHTML=h; box.classList.remove('hidden'); $('guia-ver-hist').addEventListener('click',()=>guiaHistorico(nome)); }
function graficoLotacaoSvg(serie, opc){ opc=opc||{}; const W=640, H=opc.H||260, L=44, R=14, T=14, B=34; const n=serie.length; const vmax=Math.max(2, ...serie.map(p=>p.uaha||0))*1.1;
  const X=i=>L+(n<=1?(W-L-R)/2:i*(W-L-R)/(n-1)), Y=v=>T+(H-T-B)*(1-v/vmax);
  let s='<svg viewBox="0 0 '+W+' '+H+'" role="img" aria-label="Lotação ao longo do tempo">';
  const faixas=[[0,0.7,1],[0.7,1.0,2],[1.0,1.4,3],[1.4,vmax,4]]; faixas.forEach(([a,b,f])=>{ if(a>=vmax) return; s+='<rect x="'+L+'" y="'+Y(Math.min(b,vmax)).toFixed(1)+'" width="'+(W-L-R)+'" height="'+(Y(a)-Y(Math.min(b,vmax))).toFixed(1)+'" fill="'+FAIXAS_UA[f].cor+'" fill-opacity=".12"/>'; });
  for(let v=0; v<=vmax; v+=0.5){ s+='<line x1="'+L+'" x2="'+(W-R)+'" y1="'+Y(v).toFixed(1)+'" y2="'+Y(v).toFixed(1)+'" stroke="currentColor" stroke-opacity=".15"/><text x="'+(L-6)+'" y="'+(Y(v)+4).toFixed(1)+'" font-size="11" text-anchor="end" fill="currentColor" fill-opacity=".7">'+v.toFixed(1).replace('.',',')+'</text>'; }
  const passo=Math.max(1,Math.ceil(n/8)); serie.forEach((p,i)=>{ if(i%passo && i!==n-1) return; s+='<text x="'+X(i).toFixed(1)+'" y="'+(H-12)+'" font-size="11" text-anchor="middle" fill="currentColor" fill-opacity=".7">'+(p.hoje?'hoje':anomesTxt(p.data.slice(0,7)))+'</text>'; });
  s+='<text x="10" y="'+(T+4)+'" font-size="11" fill="currentColor" fill-opacity=".7">UA/ha</text>';
  if(n>1) s+='<polyline fill="none" stroke="currentColor" stroke-width="2.2" points="'+serie.map((p,i)=>X(i).toFixed(1)+','+Y(p.uaha||0).toFixed(1)).join(' ')+'"/>';
  serie.forEach((p,i)=>{ s+='<circle cx="'+X(i).toFixed(1)+'" cy="'+Y(p.uaha||0).toFixed(1)+'" r="4.5" fill="'+corUA(p.uaha||0)+'" stroke="currentColor" stroke-width="1"><title>'+(p.hoje?'hoje':anomesTxt(p.data.slice(0,7)))+': '+fmtUA(p.uaha||0)+' UA/ha</title></circle>'; });
  return s+'</svg>'; }
function guiaHistorico(nome){ const x=GUIA.calc.res[nome]; if(!x) return; $('guia-hist-titulo').textContent=x.pasto.nome+' · lotação mês a mês';
  $('guia-hist-graf').innerHTML=graficoLotacaoSvg(x.serie)+'<span class="hint">'+(GUIA.calc.nMeses?'Dados desde '+fmtDate(GUIA.calc.inicio)+'. ':'Ainda não há histórico registrado: só o ponto de hoje. ')+(GUIA.calc.hist?'Até '+fmtDate(GUIA.calc.hist.corte)+': média do mês reconstruída do WhatsApp; depois, dia 1º de cada mês. ':'')+'Cores de fundo = faixas de lotação.</span>';
  const mv=movimentosDoPasto(x.pasto).reverse(); const l=$('guia-hist-mov'); l.innerHTML='';
  if(!mv.length) l.appendChild(el('span','hint','Nenhuma transferência de pasto registrada para este pasto.'));
  mv.forEach(h=>{ const d=el('div','item'); d.innerHTML='<div class="main"><b></b><span></span></div>'; const entrou=h.entrou; d.querySelector('b').textContent=fmtDate(h.fecha)+' · '+h.lote+(h.interno?' mudou de divisão':entrou?' entrou':' saiu'); d.querySelector('span').textContent=(h.interno?h.de+' → '+h.para:entrou?'de '+(h.de||'lugar incerto'):'para '+(h.para||'lugar incerto'))+(h.cabecas?' · '+h.cabecas+' cab.':'')+(h.peso?' · '+h.peso+' kg':'')+(h.origem&&h.origem!=='app'?' · '+h.origem:''); l.appendChild(d); });
  $('guia-hist').classList.remove('hidden'); }
$('guia-hist-fechar').addEventListener('click',()=>$('guia-hist').classList.add('hidden'));
$('guia-hist').addEventListener('click',e=>{ if(e.target===$('guia-hist')) $('guia-hist').classList.add('hidden'); });
/* toque simples = informação; toque duplo = histórico */
(function(){ const wrap=$('guia-svg-wrap'); let ult={t:0,nome:null}, timer=null;
  wrap.addEventListener('click',e=>{ const p=e.target.closest&&e.target.closest('path.pasto'); if(!p) return; const nome=p.dataset.nome; const agora=Date.now();
    if(ult.nome===nome && agora-ult.t<350){ clearTimeout(timer); ult={t:0,nome:null}; guiaInfo(nome); guiaHistorico(nome); return; }
    ult={t:agora,nome}; clearTimeout(timer); timer=setTimeout(()=>{ guiaInfo(nome); $('guia-info').scrollIntoView({behavior:'smooth',block:'nearest'}); },260); }); })();
$('seg-guia-modo').querySelectorAll('button').forEach(b=>b.addEventListener('click',()=>{ setSeg($('seg-guia-modo'),b.dataset.v); GUIA.modo=b.dataset.v; guiaPintarMapa(); }));
function guiaRender(){ GUIA.calc=lotacaoCalc(); if(!segVal('seg-guia-modo')) setSeg($('seg-guia-modo'),'hoje'); GUIA.modo=segVal('seg-guia-modo')||'hoje'; guiaKpis(); guiaAvisos(); guiaPintarMapa(); if(GUIA.sel) guiaInfo(GUIA.sel); else $('guia-info').classList.add('hidden'); }

/* ---------- relatório de lotação (PDF no formato do gerencial + Excel) ---------- */
const hexRgb=(rgb,h)=>{ const n=parseInt(h.slice(1),16); return rgb(((n>>16)&255)/255,((n>>8)&255)/255,(n&255)/255); };
function mesAtualResumo(){ const hoje=todayISO(), ini=hoje.slice(0,8)+'01', ini12=mesMenos(hoje.slice(0,7),11)+'-01'; const rs=REGS.filter(r=>r.fecha_evento>=ini); const r12=REGS.filter(r=>r.fecha_evento>=ini12);
  const cabDe=r=>{ const d=r.datos||{}; return d.cantidad_animales!=null?+d.cantidad_animales:(d.animales||d.ids_individuales||[]).length; };
  const mortes=rr=>rr.filter(r=>r.tipo_evento==='mortalidad' && (r.datos||{}).tipo_morte!=='natimorto').length;
  return { entradas:rs.filter(r=>r.tipo_evento==='entrada').reduce((s,r)=>s+cabDe(r),0), saidas:rs.filter(r=>r.tipo_evento==='salida').reduce((s,r)=>s+cabDe(r),0), mortes:mortes(rs), nasc:rs.filter(r=>r.tipo_evento==='nacimiento').length, mortes12:mortes(r12) }; }
function mensalMovimentos(n){ const hoje=todayISO(); const ms=mesesEntre(mesMenos(hoje.slice(0,7),n-1)+'-01', hoje); const cabDe=r=>{ const d=r.datos||{}; return d.cantidad_animales!=null?+d.cantidad_animales:(d.animales||d.ids_individuales||[]).length; };
  return ms.map(m=>{ const rs=REGS.filter(r=>(r.fecha_evento||'').slice(0,7)===m); return {mes:m, entradas:rs.filter(r=>r.tipo_evento==='entrada').reduce((s,r)=>s+cabDe(r),0), saidas:rs.filter(r=>r.tipo_evento==='salida').reduce((s,r)=>s+cabDe(r),0), mortes:rs.filter(r=>r.tipo_evento==='mortalidad'&&(r.datos||{}).tipo_morte!=='natimorto').length, nasc:rs.filter(r=>r.tipo_evento==='nacimiento').length, transf:rs.filter(r=>r.tipo_evento==='transf_pasto').length}; }); }
function pdfMapa(C, x, yTop, w, valor, titulo){ const {page,rgb,bold,font}=C; const pr=projecaoMapa(w); const s=w/1000; void s;
  page.drawText(ansi(titulo),{x,y:yTop+6,size:10,font:bold,color:C.ink});
  if(BASE.perimetro&&BASE.perimetro.pol) page.drawSvgPath(caminhoSvg([BASE.perimetro.pol],pr),{x,y:yTop-4,color:rgb(.72,.74,.71),borderColor:rgb(.55,.58,.54),borderWidth:.6});
  (GUIA.calc.arrendados||[]).forEach(p=>{ page.drawSvgPath(caminhoSvg(p.pol.concat(p.furos||[]),pr),{x,y:yTop-4,color:hexRgb(rgb,COR_ARRENDADO),opacity:.6,borderColor:rgb(1,1,1),borderWidth:.7}); const [cx,cy]=pr.xy(p.lon,p.lat); const t=ansi(p.nome.replace(/^Pasto\s*/,'')+' lavoura'); C.page.drawText(t,{x:x+cx-bold.widthOfTextAtSize(t,6)/2,y:yTop-4-cy-2,size:6,font:bold,color:rgb(1,1,1)}); });
  Object.values(GUIA.calc.res).forEach(r=>{ const p=r.pasto; page.drawSvgPath(caminhoSvg(p.pol.concat(p.furos||[]),pr),{x,y:yTop-4,color:hexRgb(rgb,corUA(valor(r))),borderColor:rgb(1,1,1),borderWidth:.7}); });
  Object.values(GUIA.calc.res).forEach(r=>{ const p=r.pasto; const [cx,cy]=pr.xy(p.lon,p.lat); const t=ansi(p.nome.replace(/^Pasto\s*/,'')); const sz=r.ha>100?7.5:6.5; const tw=bold.widthOfTextAtSize(t,sz); const f=faixaUA(valor(r)); page.drawText(t,{x:x+cx-tw/2,y:yTop-4-cy-sz/3,size:sz,font:bold,color:f===2?rgb(.1,.1,.1):rgb(1,1,1)}); });
  return pr.H; }
async function gerarRelatorioLotacao(){ const m=$('guia-rel-msg'); m.className='msg'; m.textContent='Gerando o relatório de lotação…'; m.classList.remove('hidden');
  try{ GUIA.calc=lotacaoCalc(); const c=GUIA.calc; const mr=mesAtualResumo(); const hoje=todayISO(); const mesTx=anomesTxt(hoje.slice(0,7)); const rows=Object.values(c.res).sort((a,b)=>{ const ka=pkey(a.pasto.nome), kb=pkey(b.pasto.nome); return (parseInt(ka)||0)-(parseInt(kb)||0) || ka.localeCompare(kb); });
    const arquivos=[]; const base='itavera_lotacao_'+hoje;
    // ---------- Excel ----------
    const fP=[['Pasto','Categoria (mapa)','Área (ha)','Cabeças hoje','UA hoje','UA/ha hoje','Faixa hoje','UA/ha média '+(c.nMeses>=12?'12 m':c.nMeses+' m'),'Faixa média','Lotes hoje']].concat(rows.map(r=>[r.pasto.nome, r.pasto.cat||'', r.ha, r.cab, +r.ua.toFixed(1), r.cab?+r.uaha.toFixed(2):0, FAIXAS_UA[faixaUA(r.cab?r.uaha:0)].nome, r.media!=null?+r.media.toFixed(2):'', r.media!=null?FAIXAS_UA[faixaUA(r.media)].nome:'', r.lotes.map(l=>l.nome+' ('+l.cab+' cab)').join(', ')||'descansando']));
    fP.push(['Total', '', +c.area.toFixed(2), c.cabMap, +c.uaMap.toFixed(1), c.lotacaoHoje!=null?+c.lotacaoHoje.toFixed(2):'', '', c.media12!=null?+c.media12.toFixed(2):'', '', '']);
    const datasSerie=c.fazendaSerie.map(p=>p.hoje?'hoje ('+fmtDate(hoje)+')':anomesTxt(p.data.slice(0,7)));
    const fM=[['Pasto'].concat(datasSerie)].concat(rows.map(r=>[r.pasto.nome].concat(r.serie.map(p=>+(p.uaha||0).toFixed(2))))); fM.push(['Fazenda (UA ÷ área total)'].concat(c.fazendaSerie.map(p=>+(p.uaha||0).toFixed(2))));
    const mov=mensalMovimentos(6); const fMov=[['Mês','Entradas','Saídas','Mortes','Nascimentos','Transferências de pasto']].concat(mov.map(x=>[anomesTxt(x.mes),x.entradas,x.saidas,x.mortes,x.nasc,x.transf]));
    const fFora=[['Lote','Situação','Cabeças','UA']]; Object.keys(c.semMapa).forEach(pn=>c.semMapa[pn].forEach(l=>fFora.push([l.nome,'pasto "'+pn+'" fora do mapa',l.cab,+l.ua.toFixed(1)]))); c.semPasto.forEach(l=>fFora.push([l.nome,'sem pasto informado',l.cab,+l.ua.toFixed(1)]));
    const fTr=[['Data','Lote','De','Para','Cabeças','Peso est. (kg)','Origem']].concat(todasTransferencias().reverse().map(h=>[fmtDate(h.fecha),h.lote,h.de||'(lugar incerto)',h.para||'(lugar incerto)',h.cabecas||'',h.peso||'',h.origem||'']));
    arquivos.push(new File([window.XlsxLite.escribirXlsx([{nombre:'Pastos', filas:fP, anchos:[12,36,10,12,10,11,26,14,26,50]},{nombre:'Lotação mês a mês', filas:fM, anchos:[24].concat(datasSerie.map(()=>11))},{nombre:'Movimentos por mês', filas:fMov, anchos:[12,10,10,10,12,22]},{nombre:'Fora do mapa', filas:fFora, anchos:[30,34,10,10]},{nombre:'Transferências', filas:fTr, anchos:[11,26,18,18,10,12,14]}])],base+'.xlsx',{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}));
    // ---------- PDF ----------
    const C=await pdfBase('Lotação a pasto  ·  Estancia Itavera', 'posição em '+fmtDate(hoje)); const {rgb,bold,font,W,M,ink,grey,line}=C; const verde=rgb(.016,.32,.17);
    C.page.drawText(ansi('Lotação a pasto — Estancia Itavera'),{x:M,y:C.y,size:20,font:bold,color:verde}); C.y-=16;
    C.page.drawText(ansi('posição em '+fmtDate(hoje)+' · '+REGS.length+' registros no app · '+(c.nMeses?'histórico desde '+fmtDate(c.inicio)+(c.hist?' (WhatsApp até '+fmtDate(c.hist.corte)+')':''):'sem histórico de transferências ainda')+' · '+Object.keys(c.res).length+' pastos mapeados ('+fmtNum(c.area)+' ha)'),{x:M,y:C.y,size:8.5,font,color:grey}); C.y-=8; C.page.drawLine({start:{x:M,y:C.y},end:{x:W-M,y:C.y},thickness:1.2,color:verde}); C.y-=10;
    const kp=[['Cabeças hoje',fmtNum(c.cabTotal),fmtNum(c.cabMap)+' em pastos do mapa'],['UA hoje',fmtNum(c.uaTotal),'PV médio '+fmtNum(c.pesoMedio)+' kg · UA = PV ÷ 450'],['Área de pasto',fmtNum(c.area)+' ha',Object.values(c.res).filter(x=>x.cab).length+' pastos ocupados'],['Lotação hoje',fmtUA(c.lotacaoHoje)+' UA/ha','média '+(c.nMeses>=12?'12 meses':(c.nMeses||0)+' meses')+' '+fmtUA(c.media12)+' UA/ha'],
      ['Entradas em '+mesTx,fmtNum(mr.entradas),'cabeças (registros de entrada)'],['Saídas em '+mesTx,fmtNum(mr.saidas),'cabeças (registros de saída)'],['Mortes em '+mesTx,fmtNum(mr.mortes),'nascimentos no mês: '+mr.nasc],['Mortalidade 12 meses',(c.cabTotal?(mr.mortes12/c.cabTotal*100).toFixed(2).replace('.',','):'0')+' %','mortes 12 m ÷ cabeças hoje ('+mr.mortes12+' mortes)']];
    const bw=(W-2*M-3*6)/4, bh=44; kp.forEach((k,i)=>{ const col=i%4, row=Math.floor(i/4); const x=M+col*(bw+6), y=C.y-row*(bh+6)-bh; C.page.drawRectangle({x,y,width:bw,height:bh,borderColor:line,borderWidth:.7,color:i===3?rgb(.93,.96,.93):undefined}); C.page.drawText(ansi(k[0]),{x:x+6,y:y+bh-11,size:7,font,color:grey}); C.page.drawText(ansi(k[1]),{x:x+6,y:y+bh-27,size:14,font:bold,color:ink}); let t=ansi(k[2]); while(t.length>3 && font.widthOfTextAtSize(t,6.3)>bw-10) t=t.slice(0,-2)+'…'; C.page.drawText(t,{x:x+6,y:y+5,size:6.3,font,color:grey}); });
    C.y-=2*(bh+6)+22;
    const mw=(W-2*M-20)/2; const hMapa=projecaoMapa(mw).H; const yMap=C.y; pdfMapa(C, M, yMap, mw, r=>r.cab?r.uaha:0, 'Instantânea (hoje)'); pdfMapa(C, M+mw+20, yMap, mw, r=>r.media, 'Média '+(c.nMeses>=12?'dos últimos 12 meses':'de '+(c.nMeses||0)+' meses (anualizada)'));
    C.y=yMap-hMapa-14; const lw=(W-2*M)/FAIXAS_UA.length; FAIXAS_UA.forEach((f,i)=>{ const x=M+i*lw; C.page.drawRectangle({x,y:C.y-12,width:lw,height:14,color:hexRgb(rgb,f.cor)}); const t=ansi(f.nome.replace(' (descansando)','')); const tw=bold.widthOfTextAtSize(t,6.8); C.page.drawText(t,{x:x+(lw-tw)/2,y:C.y-8,size:6.8,font:bold,color:i===2?rgb(.1,.1,.1):rgb(1,1,1)}); }); C.y-=30;
    // página 2: tabela de pastos com as células coloridas
    C.header(); C.page.drawText(ansi('Pastos (célula colorida pela faixa de lotação)'),{x:M,y:C.y,size:12,font:bold,color:verde}); C.y-=14;
    const cols=[{t:'Pasto',w:44},{t:'Categoria',w:92},{t:'Área (ha)',w:44,r:1},{t:'Cab.',w:34,r:1},{t:'UA',w:36,r:1},{t:'UA/ha hoje',w:50,r:1,cor:'h'},{t:'UA/ha média',w:52,r:1,cor:'m'},{t:'Lotes hoje',w:147}]; const rh=14;
    const cab_=()=>{ let x=M; C.page.drawRectangle({x:M,y:C.y-4,width:W-2*M,height:rh+2,color:verde}); cols.forEach(cc=>{ const t=ansi(cc.t); C.page.drawText(t,{x:cc.r?x+cc.w-3-bold.widthOfTextAtSize(t,7.5):x+3,y:C.y,size:7.5,font:bold,color:rgb(1,1,1)}); x+=cc.w; }); C.y-=rh+2; };
    cab_(); rows.concat([{total:true}]).forEach((r,i)=>{ if(C.y<M+30){ C.header(); cab_(); } let x=M; const vals=r.total?['Total','',c.area.toFixed(1).replace('.',','),fmtNum(c.cabMap),c.uaMap.toFixed(0),fmtUA(c.lotacaoHoje),fmtUA(c.media12),'']:[r.pasto.nome.replace(/^Pasto\s*/,''), r.pasto.cat||'', String(r.ha).replace('.',','), r.cab?String(r.cab):'—', r.cab?r.ua.toFixed(0):'—', fmtUA(r.cab?r.uaha:0), fmtUA(r.media), r.lotes.map(l=>l.nome+' ('+l.cab+')').join(', ')||'descansando'];
      if(i%2 && !r.total) C.page.drawRectangle({x:M,y:C.y-4,width:W-2*M,height:rh,color:rgb(.965,.97,.96)});
      cols.forEach((cc,j)=>{ let t=ansi(vals[j]); const f=r.total?bold:(cc.cor?bold:font); if(cc.cor && !r.total){ const v=cc.cor==='h'?(r.cab?r.uaha:0):r.media; C.page.drawRectangle({x:x+1,y:C.y-4,width:cc.w-2,height:rh-1,color:hexRgb(rgb,corUA(v))}); } while(t.length>3 && f.widthOfTextAtSize(t,7.5)>cc.w-6) t=t.slice(0,-2)+'…'; const fv=cc.cor&&!r.total?faixaUA(cc.cor==='h'?(r.cab?r.uaha:0):r.media):-9; C.page.drawText(t,{x:cc.r?x+cc.w-4-f.widthOfTextAtSize(t,7.5):x+3,y:C.y,size:7.5,font:f,color:(fv>=0&&fv!==2)?rgb(1,1,1):ink}); x+=cc.w; });
      C.y-=rh; }); C.y-=4;
    const nota='Pastos arrendados para lavoura ('+(c.arrendados||[]).map(p=>p.nome.replace(/^Pasto\s*/,'')).join(', ')+') ficam fora da área e da lotação. Pesos sem pesagem: vaca 410 kg, macho desmamado 315 kg; recria pesada: GMD 700 g/d no verão e 100 g/d no inverno. UA = peso vivo estimado ÷ 450 kg ('+(c.contagem?'hoje: contagem do capataz de '+fmtDate(c.contagem.data)+' por categoria, bezerros pela idade; ':'')+'sem contagem: último peso informado na transferência de pasto, o último peso do animal ou o típico da categoria). Média = lotação '+(c.nMeses<12?'dos '+(c.nMeses||0)+' meses com dados (anualizada)':'dos últimos 12 meses')+(c.hist?'; até '+fmtDate(c.hist.corte)+', média de cada mês reconstruída do WhatsApp (trocas escritas + inferidas)':'')+'; depois, lotação no dia 1º de cada mês pelas transferências registradas no app.';
    C.wrap(nota,7,font,W-2*M).forEach(l=>{ C.page.drawText(l,{x:M,y:C.y,size:7,font,color:grey}); C.y-=9; }); C.y-=8;
    // gráfico da fazenda mês a mês
    const serie=c.fazendaSerie; C.need(190); C.page.drawText(ansi('Lotação da fazenda mês a mês'+(c.hist?' (até '+fmtDate(c.hist.corte)+': média do mês reconstruída do WhatsApp)':' (dia 1º de cada mês)')+' · último ponto = hoje'),{x:M,y:C.y,size:10,font:bold,color:verde}); C.y-=10;
    { const gx=M+28, gw=W-2*M-36, gh=140, gy=C.y-gh; const vmax=Math.max(2,...serie.map(p=>p.uaha||0))*1.1; const Y=v=>gy+gh*v/vmax; const n=serie.length; const X=i=>gx+(n<=1?gw/2:i*gw/(n-1));
      [[0,0.7,1],[0.7,1.0,2],[1.0,1.4,3],[1.4,vmax,4]].forEach(([a,b,f])=>{ if(a>=vmax) return; C.page.drawRectangle({x:gx,y:Y(a),width:gw,height:Y(Math.min(b,vmax))-Y(a),color:hexRgb(rgb,FAIXAS_UA[f].cor),opacity:.12}); });
      for(let v=0; v<=vmax; v+=0.5){ C.page.drawLine({start:{x:gx,y:Y(v)},end:{x:gx+gw,y:Y(v)},thickness:.3,color:line}); const t=v.toFixed(1).replace('.',','); C.page.drawText(t,{x:gx-4-font.widthOfTextAtSize(t,7),y:Y(v)-2.5,size:7,font,color:grey}); }
      for(let i=1;i<n;i++) C.page.drawLine({start:{x:X(i-1),y:Y(serie[i-1].uaha||0)},end:{x:X(i),y:Y(serie[i].uaha||0)},thickness:1.6,color:verde});
      const passo=Math.max(1,Math.ceil(n/12)); serie.forEach((p,i)=>{ C.page.drawCircle({x:X(i),y:Y(p.uaha||0),size:2.6,color:hexRgb(rgb,corUA(p.uaha||0)),borderColor:verde,borderWidth:.6}); if(i%passo===0||i===n-1){ const t=ansi(p.hoje?'hoje':anomesTxt(p.data.slice(0,7))); C.page.drawText(t,{x:X(i)-font.widthOfTextAtSize(t,6.8)/2,y:gy-10,size:6.8,font,color:grey}); } });
      C.y=gy-34; }
    // área por faixa (hoje e média)
    C.need(80); C.page.drawText(ansi('Área dos pastos por faixa de lotação'),{x:M,y:C.y,size:10,font:bold,color:verde}); C.y-=14;
    [['Hoje',r=>r.cab?r.uaha:0],['Média',r=>r.media]].forEach(([rot,fv])=>{ const ar=[0,0,0,0,0]; rows.forEach(r=>{ const f=faixaUA(fv(r)); if(f>=0) ar[f]+=r.ha; }); const tot=ar.reduce((a,b)=>a+b,0)||1; const bx=M+40, bwid=W-2*M-40; let x=bx; C.page.drawText(ansi(rot),{x:M,y:C.y-9,size:8,font:bold,color:ink});
      ar.forEach((a,i)=>{ if(!a) return; const w_=bwid*a/tot; C.page.drawRectangle({x,y:C.y-13,width:w_,height:16,color:hexRgb(rgb,FAIXAS_UA[i].cor)}); const t=Math.round(a/tot*100)+'%'; if(w_>22) C.page.drawText(t,{x:x+w_/2-font.widthOfTextAtSize(t,7)/2,y:C.y-8,size:7,font:bold,color:i===2?ink:rgb(1,1,1)}); x+=w_; }); C.y-=24; });
    C.y-=6; C.need(110); C.page.drawText(ansi('Entradas, saídas e mortalidade por mês (registros do app)'),{x:M,y:C.y,size:10,font:bold,color:verde}); C.y-=14;
    C.tabla([{t:'Mês',w:14},{t:'Entradas',w:12,r:true},{t:'Saídas',w:12,r:true},{t:'Mortes',w:12,r:true},{t:'Nascimentos',w:14,r:true},{t:'Transf. de pasto',w:16,r:true}], mov.map(x=>[anomesTxt(x.mes)+(x.mes===hoje.slice(0,7)?' (parcial)':''),x.entradas,x.saidas,x.mortes,x.nasc,x.transf]), {zebra:true});
    if(fFora.length>1){ C.title('Animais fora do mapa ('+(fFora.length-1)+' lotes)'); C.tabla([{t:'Lote',w:30},{t:'Situação',w:34},{t:'Cabeças',w:10,r:true},{t:'UA',w:10,r:true}], fFora.slice(1).map(f=>[f[0],f[1],fmtNum(f[2]),String(f[3]).replace('.',',')]), {zebra:true}); }
    if(fTr.length>1){ C.title('Últimas transferências de pasto'); C.tabla([{t:'Data',w:11},{t:'Lote',w:24},{t:'De',w:15},{t:'Para',w:15},{t:'Cab.',w:7,r:true},{t:'Peso',w:8,r:true},{t:'Origem',w:13}], fTr.slice(1,21), {zebra:true}); }
    C.footer('Estancia Itavera · Lotação a pasto · '+fmtDate(hoje)+' · app '+APP_VERSION);
    arquivos.unshift(new File([await C.pdf.save()],base+'.pdf',{type:'application/pdf'}));
    m.className='msg ok'; m.textContent='Relatório gerado: '+arquivos.map(f=>f.name).join(', ');
    if(navigator.share && navigator.canShare && navigator.canShare({files:arquivos})){ try{ await navigator.share({files:arquivos, title:'Lotação a pasto · Itavera'}); return; }catch(e){ if(e.name==='AbortError') return; } }
    for(const f of arquivos){ if(/\.pdf$/.test(f.name)) await openPdf(f); else await saveFile(f); }
  }catch(e){ console.error(e); m.className='msg bad'; m.textContent='Não foi possível gerar: '+(e.message||e); } }
$('btn-guia-rel').addEventListener('click', gerarRelatorioLotacao);
window.__itaveraDiag={ calc:()=>GUIA.calc, lotes:()=>lotesTodos().map(l=>l.nome+' | '+loteSub(l)), lote:n=>{ const r=animalPorNumero(String(n), esVaca); return r&&r.a?loteNome(r.a):null; } };   // só leitura: diagnóstico/testes
