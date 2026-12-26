/* ---------- PDF ---------- */
const ANSI_MAP={'…':'...','–':'-','—':'-','‘':"'",'’':"'",'“':'"','”':'"','•':'-','✓':'OK','✔':'OK','✕':'x','✝':'+','→':'->','←':'<-','⚠':'!','›':'>','‹':'<','≠':'<>','≈':'~','×':'x'};
function ansi(s){ return String(s==null?'':s).replace(/[…–—‘’“”•✓✔✕✝→←⚠›‹≠≈]/g,c=>ANSI_MAP[c]||'').replace(/[^\x20-\x7E\xA0-\xFF€]/g,'?'); }
const PDF_COLORS=()=>{ const {rgb}=window.PDFLib; return {entrada:rgb(.016,.32,.17),salida:rgb(.12,.35,.48),mortalidad:rgb(.44,.12,.05),nacimiento:rgb(.6,.42,.11),pesaje_simple:rgb(.24,.54,.38),medicamento:rgb(.55,.18,.31),perdida_boton:rgb(.42,.29,.55),enfermidade:rgb(.7,.34,.12),transf_pasto:rgb(.18,.49,.31),transf_lote:rgb(.23,.43,.65),reprodutivo:rgb(.48,.24,.62),auditoria:rgb(.55,.35,0),desmama:rgb(.12,.42,.4),descarte:rgb(.36,.36,.18),brincagem:rgb(.42,.29,.55)}; };
async function pdfBase(titulo, sub){ // documento, fontes e helpers comuns (registros e relatórios)
  const {PDFDocument, StandardFonts, rgb} = window.PDFLib;
  const pdf=await PDFDocument.create(); pdf.setTitle(titulo); pdf.setAuthor('App Manejo e rastreabilidade · Fazenda Itaverá');
  const font=await pdf.embedFont(StandardFonts.Helvetica), bold=await pdf.embedFont(StandardFonts.HelveticaBold);
  const W=595.28,H=841.89,M=48; const ink=rgb(.09,.13,.1), grey=rgb(.45,.5,.44), line=rgb(.78,.82,.76);
  const ctx={pdf,font,bold,W,H,M,ink,grey,line,rgb,page:null,y:0,pageNo:0,pages:[],kvRight:0,RIGHT_W:165,color:rgb(.016,.32,.17),banner:titulo,sub:sub||('Fazenda Itaverá')};
  ctx.header=()=>{ ctx.page=pdf.addPage([W,H]); ctx.pages.push(ctx.page); ctx.pageNo++; ctx.y=H-M; ctx.page.drawRectangle({x:0,y:H-30,width:W,height:30,color:ctx.color}); ctx.page.drawText(ansi(ctx.banner.toUpperCase()),{x:M,y:H-20,size:11,font:bold,color:rgb(1,1,1)}); const t=ansi(ctx.sub); ctx.page.drawText(t,{x:W-M-font.widthOfTextAtSize(t,9),y:H-20,size:9,font,color:rgb(1,1,1)}); ctx.y=H-58; };
  ctx.footer=(pie)=>{ ctx.pages.forEach((p,i)=>{ p.drawLine({start:{x:M,y:M-14},end:{x:W-M,y:M-14},thickness:.5,color:line}); p.drawText(ansi(pie),{x:M,y:M-26,size:7.5,font,color:grey}); const t='Página '+(i+1)+' de '+ctx.pages.length; p.drawText(ansi(t),{x:W-M-font.widthOfTextAtSize(t,7.5),y:M-26,size:7.5,font,color:grey}); }); };
  ctx.need=h=>{ if(ctx.y-h<M+10) ctx.header(); };
  ctx.title=(t)=>{ ctx.need(30); ctx.page.drawText(ansi(t.toUpperCase()),{x:M,y:ctx.y,size:9,font:bold,color:grey}); ctx.y-=6; ctx.page.drawLine({start:{x:M,y:ctx.y},end:{x:W-M,y:ctx.y},thickness:.6,color:line}); ctx.y-=16; };
  ctx.wrap=(t,size,f,maxW)=>{ const words=ansi(t).split(/\s+/); const lines=[]; let cur=''; words.forEach(w=>{ const test=cur?cur+' '+w:w; if(f.widthOfTextAtSize(test,size)>maxW && cur){ lines.push(cur); cur=w; } else cur=test; }); if(cur) lines.push(cur); return lines; };
  ctx.kv=(k,v)=>{ const lines=ctx.wrap(v||'—',10.5,bold,W-M*2-150-ctx.kvRight); ctx.need(lines.length*14+6); ctx.page.drawText(ansi(k),{x:M,y:ctx.y,size:9,font,color:grey}); lines.forEach((l,i)=>ctx.page.drawText(l,{x:M+150,y:ctx.y-i*14,size:10.5,font:bold,color:ink})); ctx.y-=lines.length*14+6; };
  ctx.parr=(t,size)=>{ const lines=ctx.wrap(t,size||10,font,W-M*2); ctx.need(lines.length*13+6); lines.forEach(l=>{ ctx.page.drawText(l,{x:M,y:ctx.y,size:size||10,font,color:ink}); ctx.y-=13; }); ctx.y-=6; };
  ctx.embedDataUrl=async(du)=>{ const bytes=Uint8Array.from(atob(du.split(',')[1]),ch=>ch.charCodeAt(0)); return /^data:image\/png/.test(du)?await pdf.embedPng(bytes):await pdf.embedJpg(bytes); };
  ctx.fotoDerecha=async(du,label)=>{ try{ const img=await ctx.embedDataUrl(du); const pw=ctx.RIGHT_W-15, ph=Math.min(pw*img.height/img.width, 110); const iw=img.width*(ph/img.height)>pw? pw : img.width*(ph/img.height), ih=iw*img.height/img.width; ctx.need(ih+22); const px=W-M-iw, py=ctx.y-ih+4; ctx.page.drawImage(img,{x:px,y:py,width:iw,height:ih}); ctx.page.drawRectangle({x:px,y:py,width:iw,height:ih,borderColor:line,borderWidth:.5}); ctx.page.drawText(ansi(label),{x:px,y:py-10,size:7,font:bold,color:grey}); ctx.kvRight=ctx.RIGHT_W; return py-16; }catch(e){ return ctx.y; } };
  ctx.fotoAncha=async(du,label,maxH)=>{ try{ const img=await ctx.embedDataUrl(du); const maxW=W-M*2; const s=Math.min(maxW/img.width, (maxH||280)/img.height); const iw=img.width*s, ih=img.height*s; ctx.need(ih+34); ctx.page.drawText(ansi(label.toUpperCase()),{x:M,y:ctx.y,size:9,font:bold,color:grey}); ctx.y-=ih+8; ctx.page.drawImage(img,{x:M,y:ctx.y,width:iw,height:ih}); ctx.page.drawRectangle({x:M,y:ctx.y,width:iw,height:ih,borderColor:line,borderWidth:.5}); ctx.y-=18; }catch(e){} };
  /* tabela genérica: cols=[{t:'Título', w:largura, r:true(alinha à direita), b:true(negrito)}], filas=[[...]] */
  ctx.tabla=(cols, filas, opc)=>{ opc=opc||{}; const size=opc.size||8.5, rowH=opc.rowH||12; const tot=cols.reduce((a,c)=>a+c.w,0); const sc=(W-M*2)/tot; const xs=[]; let x=M; cols.forEach(c=>{ xs.push(x); x+=c.w*sc; });
    const head=()=>{ ctx.need(rowH+4); cols.forEach((c,i)=>{ const t=ansi(c.t); ctx.page.drawText(t,{x:c.r?xs[i]+c.w*sc-4-bold.widthOfTextAtSize(t,size):xs[i],y:ctx.y,size,font:bold,color:grey}); }); ctx.y-=4; ctx.page.drawLine({start:{x:M,y:ctx.y},end:{x:W-M,y:ctx.y},thickness:.5,color:line}); ctx.y-=rowH; };
    head(); filas.forEach((f,k)=>{ if(ctx.y-rowH<M+10){ ctx.header(); head(); } if(opc.zebra && k%2) ctx.page.drawRectangle({x:M,y:ctx.y-3,width:W-M*2,height:rowH,color:rgb(.96,.96,.94)}); cols.forEach((c,i)=>{ let t=ansi(f[i]==null?'':String(f[i])); const maxW=c.w*sc-6; const fnt=c.b?bold:font; while(t.length>2 && fnt.widthOfTextAtSize(t,size)>maxW) t=t.slice(0,-2)+'…'; ctx.page.drawText(t,{x:c.r?xs[i]+c.w*sc-4-fnt.widthOfTextAtSize(t,size):xs[i],y:ctx.y,size,font:fnt,color:ink}); }); ctx.y-=rowH; }); ctx.y-=6; };
  ctx.header();
  return ctx;
}
async function makePdf(r){
  const C=await pdfBase('Registro de manejo  ·  '+(TIPO_LABEL[r.tipo_evento]||r.tipo_evento), 'Fazenda Itaverá'); C.color=PDF_COLORS()[r.tipo_evento]||C.color;
  // repinta a faixa da 1ª página com a cor do tipo
  C.page.drawRectangle({x:0,y:C.H-30,width:C.W,height:30,color:C.color}); C.page.drawText(ansi(C.banner.toUpperCase()),{x:C.M,y:C.H-20,size:11,font:C.bold,color:C.rgb(1,1,1)}); { const t=ansi(C.sub); C.page.drawText(t,{x:C.W-C.M-C.font.widthOfTextAtSize(t,9),y:C.H-20,size:9,font:C.font,color:C.rgb(1,1,1)}); }
  const {page,font,bold,W,M,ink,grey,line,rgb}=C; const kv=C.kv, title=C.title, need=C.need;
  const tablaIds=(ids,t)=>{ if(!ids||!ids.length) return; C.y-=6; title(t+' ('+ids.length+')'); const cols=3, cw=(W-M*2)/cols, rowH=12.5; for(let i=0;i<ids.length;i+=cols){ need(rowH); for(let c=0;c<cols&&i+c<ids.length;c++){ const x0=M+c*cw; C.page.drawText(ansi(String(i+c+1).padStart(3,' ')),{x:x0,y:C.y,size:8.5,font,color:grey}); C.page.drawText(ansi(ids[i+c]),{x:x0+18,y:C.y,size:9,font,color:ink}); } C.y-=rowH; } };
  const tablaAnimales=(an,t)=>{ if(!an||!an.length) return; C.y-=6; title((t||'Identificações e pesos')+' ('+an.length+')'); const cols=3, cw=(W-M*2)/cols, rowH=12.5;
    for(let i=0;i<an.length;i+=cols){ need(rowH); for(let c=0;c<cols&&i+c<an.length;c++){ const a=an[i+c]; const x0=M+c*cw; C.page.drawText(ansi(String(i+c+1).padStart(3,' ')),{x:x0,y:C.y,size:8.5,font,color:grey}); C.page.drawText(ansi(a.ide+(a.anca?' ('+a.anca+')':'')),{x:x0+18,y:C.y,size:8.5,font,color:ink}); if(a.peso_kg!==null&&a.peso_kg!==undefined){ const t=a.peso_kg+' kg'+(a.peso_fuente==='historico'?' (h)':a.peso_fuente==='manual'?' (m)':a.peso_fuente==='promedio'?' (p)':''); C.page.drawText(ansi(t),{x:x0+cw-14-font.widthOfTextAtSize(t,9),y:C.y,size:9,font:bold,color:ink}); } else { const t='sem peso'; C.page.drawText(ansi(t),{x:x0+cw-14-font.widthOfTextAtSize(t,8),y:C.y,size:8,font,color:rgb(.75,.15,.1)}); } } C.y-=rowH; } };
  C.page.drawText(ansi(ESTANCIA),{x:M,y:C.y,size:26,font:bold,color:ink});
  C.page.drawText(ansi(fmtDate(r.fecha_evento)),{x:W-M-bold.widthOfTextAtSize(fmtDate(r.fecha_evento),18),y:C.y+3,size:18,font:bold,color:ink}); C.y-=18;
  C.page.drawText(ansi('Registrado por '+r.respondente+(r.lote_controlpasto?'  ·  Lote '+r.lote_controlpasto:'')+(r.piquete?'  ·  Pasto '+r.piquete:'')),{x:M,y:C.y,size:10.5,font,color:grey}); C.y-=28;
  const d=r.datos||{};
  if((r.lote_controlpasto||r.piquete) && !['transf_pasto','transf_lote'].includes(r.tipo_evento)){ title('Lote e pasto'); if(r.lote_controlpasto) kv('Lote',r.lote_controlpasto); if(r.piquete) kv('Pasto',r.piquete); C.y-=8; }
  if(recCamion(r)){
    const fpRaw=(d.proveniencia==='externo'&&r.adjuntos&&r.adjuntos.fotos_camion)?r.adjuntos.fotos_camion:((r.adjuntos&&r.adjuntos.fotos_precinto)||[]); const fp=fpRaw.map(x=>Array.isArray(x)?x.filter(Boolean):(x?[x]:[]));
    const cams=(d.camiones&&d.camiones.length)?d.camiones:[];
    const salio=r.tipo_evento==='salida'; title(cams.length>1 ? (salio?'Caminhões que saíram ('+cams.length+')':'Caminhões que chegaram ('+cams.length+')') : (salio?'Caminhão que saiu':'Caminhão que chegou'));
    let rightBottom=C.y, rightPage=C.pageNo; C.kvRight=0;
    for(let i=0;i<cams.length;i++){ const lbl=cams.length>1?'Caminhão '+(i+1):'Caminhão'; need(60); rightBottom=C.y; rightPage=C.pageNo; C.kvRight=0;
      const fts=fp[i]||[]; const yTop=C.y, pTop=C.pageNo; C.kvRight=fts.length?C.RIGHT_W:0; kv(lbl+' · placa',cams[i].chapa); kv('Lacre',fts.length?(fts.length===1?'foto à direita':fts.length+' fotos à direita'):'sem foto'); const yTxt=C.y;
      if(fts.length && C.pageNo===pTop){ C.y=yTop; for(let k=0;k<fts.length;k++){ const rb=await C.fotoDerecha(fts[k],'LACRE'+(fts.length>1?' '+(k+1):'')+' · '+lbl.toUpperCase()); rightBottom=rb; rightPage=C.pageNo; C.y=rb-4; } if(C.pageNo===pTop && yTxt<C.y) C.y=yTxt; }
      if(C.pageNo===rightPage && C.y>rightBottom) C.y=rightBottom; C.kvRight=0; if(cams.length>1) C.y-=4; }
    if(d.proveniencia) kv('Vêm de',d.proveniencia==='externo'?'fornecedor externo':'fazenda do grupo'); if(d.raza) kv('Raça',d.raza);
    const cts=(d.cotas&&d.cotas.length)?d.cotas:[];
    for(let i=0;i<cts.length;i++){ const ct=cts[i]; const c=ct.cota;
    C.y-=8; need(140); title(cts.length>1?'COTA '+(i+1)+' de '+cts.length+' (SENACSA)':'COTA (SENACSA)');
    rightBottom=C.y; rightPage=C.pageNo; C.kvRight=0;
    if(c&&(c.coord_origen||c.coord_destino)&&window.MapaPY){ const mw=C.RIGHT_W-15, mh=mw*((-19.15+27.75)/((62.8-54.15)*Math.cos(23.5*Math.PI/180))); need(mh+60); const mx=W-M-mw, my=C.y-mh+4;
      window.MapaPY.drawMap(C.page,{x:mx,y:my,width:mw,origen:c.coord_origen,destino:c.coord_destino,rgb,font,bold});
      let ly=my-12; const lx=mx;
      if(c.coord_origen){ C.page.drawCircle({x:lx+3,y:ly+2.5,size:3,color:rgb(.80,.12,.10)}); C.page.drawText(ansi('Origem '+(c.establecimiento_origen||'')),{x:lx+10,y:ly,size:7.5,font:bold,color:ink}); ly-=10; C.page.drawText(ansi(c.coord_origen.lat+', '+c.coord_origen.lon),{x:lx+10,y:ly,size:7,font,color:grey}); ly-=13; }
      if(c.coord_destino){ C.page.drawCircle({x:lx+3,y:ly+2.5,size:3,color:rgb(.05,.05,.05)}); C.page.drawText(ansi('Destino '+(c.establecimiento_destino||'')),{x:lx+10,y:ly,size:7.5,font:bold,color:ink}); ly-=10; C.page.drawText(ansi(c.coord_destino.lat+', '+c.coord_destino.lon),{x:lx+10,y:ly,size:7,font,color:grey}); ly-=13; }
      rightBottom=ly-4; rightPage=C.pageNo; C.kvRight=C.RIGHT_W; }
    kv('COTA nº',(ct.cota_nro||'não lida')+(ct.modo==='manual'?'  (digitada à mão: o QR não pôde ser lido)':'')); if(ct.modo==='manual') kv('Guia nº',ct.nro_guia||'—'); if(c&&c.parse_ok){ kv('Guia nº',c.nro_guia||'—'); kv('Data de emissão',c.fecha_emision?fmtDate(c.fecha_emision):'—'); kv('Proprietário origem',c.propietario_origen||'—'); kv('Estabelecimento origem',estNombre(c.establecimiento_origen)); if(c.coord_origen) kv('Coordenadas origem',c.coord_origen.lat+', '+c.coord_origen.lon); kv('Proprietário destino',c.propietario_destino||'—'); kv('Estabelecimento destino',estNombre(c.establecimiento_destino)); if(c.coord_destino) kv('Coordenadas destino',c.coord_destino.lat+', '+c.coord_destino.lon); kv('Finalidade',c.finalidad||'—'); kv('Animais declarados',c.total_declarado!==null?c.animales_declarados.map(x=>x.categoria+' '+x.cantidad).join(', ')+'  (total '+c.total_declarado+')':'—'); }
    else if(ct.cota_qr && ct.cota_qr!==ct.cota_nro) kv('Conteúdo do QR',ct.cota_qr);
    if(C.pageNo===rightPage && C.y>rightBottom) C.y=rightBottom; C.kvRight=0;
    const fg=(r.adjuntos&&r.adjuntos.fotos_guia)||[]; if(fg[i]) await C.fotoAncha(fg[i],'Foto da guia'+(cts.length>1?' '+(i+1):''),300); }
    if(cts.length>1 && d.total_declarado_cotas!=null) kv('Declarados no total',d.total_declarado_cotas+' animais em '+cts.length+' COTAs');
    if(d.cota_archivo) kv('COTA no arquivo da balança',d.cota_archivo+(r.control&&r.control.cota_coincide===false?'  (NÃO BATE com as carregadas)':'  (bate)')); if(d.guia_archivo) kv('Guia no arquivo da balança',d.guia_archivo+(r.control&&r.control.guia_coincide===false?'  (NÃO BATE)':''));
  }
  if(usaBalanza(r.tipo_evento)){
    C.y-=8; title(r.tipo_evento==='pesaje_simple'?'Pesagem':'Animais');
    kv('Quantidade contada',d.cantidad_animales!=null?String(d.cantidad_animales)+' animais':'—'); kv('Animais no arquivo',String((d.ids_individuales||[]).length)+(r.archivo_balanza?'  ('+r.archivo_balanza.nombre+')':'')+(d.en_base!=null?'  ·  '+d.en_base+' reconhecidos na base':''));
    if(d.peso_promedio_kg!=null){ kv('Peso médio',d.peso_promedio_kg+' kg'); kv('Peso total',d.peso_total_kg+' kg'); } if(d.fecha_pesaje) kv('Data da pesagem',d.fecha_pesaje);
    if(d.baston) kv('Leitura do bastão',d.baston.cantidad+' identificações ('+d.baston.nombre+')');
    if(d.pesos_completados&&(d.pesos_completados.historico||d.pesos_completados.manual||d.pesos_completados.promedio||d.pesos_completados.sin_peso)){ const p=d.pesos_completados; kv('Pesos completados',[p.bascula+' de balança',p.historico?p.historico+' com o último peso da base (h)':'',p.manual?p.manual+' escritos à mão (m)':'',p.promedio?p.promedio+' com a média dos pesados (p)':'',p.sin_peso?p.sin_peso+' sem peso':''].filter(Boolean).join(' · ')); }
    if(d.inconformidades&&d.inconformidades.length){ C.y-=4; title('Inconformidades ('+d.inconformidades.length+')'); d.inconformidades.forEach((x,i)=>{ kv((i+1)+'. '+(x.tipo==='sin_peso'?'Sem peso':x.tipo==='guia_vs_lista'?'Guia vs. lista':'Contados vs. lista'), x.titulo+(x.detalle?' · '+x.detalle:'')+(x.justificacion?'  Justificativa: '+x.justificacion:x.resolucion?'  '+x.resolucion:'')); }); } if(d.conciliacion){ const c=d.conciliacion; const sp=c.sin_peso||c.solo_baston||[]; kv('Pesos da balança',(c.con_peso!=null?c.con_peso:c.en_ambos)+' de '+c.baston+' animais do bastão com peso ('+c.porcentaje+'%)'+(sp.length?'; '+sp.length+' sem peso':'')); }
    const avisos=[]; if(r.control){ if(r.control.coincide===false) avisos.push('a quantidade contada não bate com o arquivo da balança'); if(r.control.sin_peso) avisos.push(r.control.sin_peso+(r.control.sin_peso===1?' animal do arquivo não tem peso':' animais do arquivo não têm peso')); if(r.control.declarado_coincide===false) avisos.push('a quantidade contada não bate com os animais declarados na(s) COTA(s)'); if(r.control.cota_coincide===false) avisos.push('a COTA do arquivo da balança não bate com nenhuma COTA carregada'); if(r.control.guia_coincide===false) avisos.push('a guia do QR não bate com a do arquivo'); }
    for(const av of avisos){ need(24); C.page.drawRectangle({x:M,y:C.y-6,width:W-M*2,height:22,color:rgb(.98,.92,.84)}); C.page.drawText(ansi('ATENÇÃO: '+av+'. Revisar.'),{x:M+8,y:C.y+1,size:9.5,font:bold,color:rgb(.6,.4,0)}); C.y-=30; }
    tablaAnimales(d.animales, d.baston?(d.cantidad_bascula?'Identificações do bastão e pesos da balança':'Identificações lidas com o bastão (sem pesos)'):null);
  }
  if(r.tipo_evento==='mortalidad'){ const nat=d.tipo_morte==='natimorto'; const ref=nat?d.madre:(d.animal||{nro:d.nro_boton});
    title(nat?'Natimorto / aborto':'Animal morto'); kv(nat?'Mãe':'Animal',refTxt(ref)); if(ref&&ref.anca&&ref.brinco){ kv('Anca',ref.anca); kv('Brinco',ref.brinco); } if(ref&&ref.cat) kv('Categoria',ref.cat); if(ref&&ref.lote) kv('Lote (na base)',ref.lote); kv('Causa',d.causa_probable||'não indicada'); if(d.pasto_gps) kv('Pasto (pela localização)',d.pasto_gps); kv('Local',ubicTxt(d.ubicacion)); if(d.ubicacion) kv('Ver no mapa','https://maps.google.com/?q='+d.ubicacion.lat+','+d.ubicacion.lon); if(r.observaciones) kv('Observações',r.observaciones);
    if(d.ubicacion&&r.adjuntos&&r.adjuntos.imagen_satelite){ C.y-=4; C.page.drawText(ansi('IMAGEM DE SATÉLITE · RAIO 20 KM'),{x:M,y:C.y,size:8,font:bold,color:grey}); C.y-=10; const sw=170; need(sw+10); try{ const img=await C.embedDataUrl(r.adjuntos.imagen_satelite); C.page.drawImage(img,{x:M,y:C.y-sw,width:sw,height:sw}); C.page.drawRectangle({x:M,y:C.y-sw,width:sw,height:sw,borderColor:line,borderWidth:.5}); }catch(e){} C.y-=sw+14; }
    const fotosM=[['foto_animal',nat?'FOTO DO NATIMORTO':'FOTO DO ANIMAL'],['foto_boton',nat?'FOTO DO BRINCO DA MÃE':'FOTO DO BRINCO']].filter(([k])=>r.adjuntos&&r.adjuntos[k]);
    if(fotosM.length){ const disponible=C.y-(M+16); const colW=(W-M*2-12)/2; const maxH=Math.max(90, Math.min(disponible-14, 300)); let maxUsed=0; need(120); C.y-=2;
      for(let k=0;k<fotosM.length;k++){ const [key,label]=fotosM[k]; try{ const img=await C.embedDataUrl(r.adjuntos[key]); const sc=Math.min(colW/img.width, maxH/img.height); const iw=img.width*sc, ih=img.height*sc; const px=M+k*(colW+12); C.page.drawText(ansi(label),{x:px,y:C.y,size:8,font:bold,color:grey}); C.page.drawImage(img,{x:px,y:C.y-10-ih,width:iw,height:ih}); C.page.drawRectangle({x:px,y:C.y-10-ih,width:iw,height:ih,borderColor:line,borderWidth:.5}); maxUsed=Math.max(maxUsed,ih+10); }catch(e){} }
      C.y-=maxUsed+8; }
  }
  if(r.tipo_evento==='nacimiento'){ title('Nascimento'); { const mm=String(r.fecha_evento||'').slice(5,7); const rc={'Simental PO':'PO','Simental':'S','Nelore':'N'}[d.raca_cria]||(d.raca_cria||''); C.tabla([{t:'NÚMERO',w:20,b:true},{t:'MÊS',w:12},{t:'SEXO',w:12},{t:'VACA',w:20,b:true},{t:'RAÇA',w:12}], [[d.nro_cria||'—', mm?String(+mm):'', d.sexo_cria||'', (d.madre&&d.madre.nro)||d.nro_madre||'', rc]]); C.y-=4; } kv('Mãe',refTxt(d.madre||{nro:d.nro_madre})); if(d.madre&&d.madre.brinco) kv('Brinco da mãe',d.madre.brinco); kv('Filho','nº '+(d.nro_cria||'—')+(d.cria_id?'  ('+d.cria_id+')':'')); kv('Sexo',d.sexo_cria==='M'?'macho':d.sexo_cria==='F'?'fêmea':'—'); kv('Raça',d.raca_cria||'—'); kv('Brinco do bezerro',d.nro_boton_cria||'ainda sem brinco'); if(d.repetido) kv('Atenção',d.repetido); }
  if(r.tipo_evento==='enfermidade'){ title('Enfermidade'); kv('Tipo',d.tipo_enfermidade||'—'); kv('Animais',String((d.animales||[]).length)); C.tabla([{t:'#',w:5},{t:'Nº',w:14},{t:'Anca',w:12},{t:'Brinco',w:24},{t:'Categoria',w:18},{t:'Lote',w:27}], (d.animales||[]).map((a,i)=>[i+1,a.nro,a.anca||'',a.brinco||'',a.cat||(a.en_base?'':'não estava na base'),a.lote||''])); }
  if(r.tipo_evento==='transf_pasto'){ title('Transferência de pasto'); kv('Lote',d.lote||'—'); kv('Pasto de origem',d.pasto_origen||'—'); kv('Pasto de destino',d.pasto_destino||'—'); kv('Cabeças',(d.cabecas!=null?String(d.cabecas):'—')+(r.control&&r.control.en_base!=null?'  ('+r.control.en_base+' na base)':'')); kv('Peso estimado',(d.peso_estimado_kg!=null?d.peso_estimado_kg+' kg/animal':'—')+(d.ua!=null?'  ·  '+d.ua+' UA':'')); if(d.animales&&d.animales.length) tablaIds(d.animales.map(a=>a.nro+(a.brinco?' · '+a.brinco:'')),'Animais do lote na base'); }
  if(r.tipo_evento==='transf_lote'){ title('Transferência entre lotes'); kv('Lote de origem',d.lote_origen||'—'); kv('Lote de destino',d.lote_destino||'—'); kv('Peso estimado',d.peso_estimado_kg!=null?d.peso_estimado_kg+' kg/animal':'—'); C.tabla([{t:'#',w:5},{t:'Nº',w:14},{t:'Anca',w:12},{t:'Brinco',w:24},{t:'Categoria',w:18},{t:'Lote anterior (base)',w:27}], (d.animales||[]).map((a,i)=>[i+1,a.nro,a.anca||'',a.brinco||'',a.cat||'',a.lote_anterior||''])); }
  if(r.tipo_evento==='reprodutivo'){ title(d.protocolo==='iatf'?'IATF':'Diagnóstico de gestação'); if(d.protocolo==='iatf'){ kv('Touros',(d.touros||[]).join(', ')||'—'); kv('Vacas',String((d.filas||[]).length)); C.tabla([{t:'#',w:5},{t:'Vaca',w:14},{t:'Anca',w:12},{t:'Brinco',w:24},{t:'Touro',w:45}], (d.filas||[]).map((f,i)=>[i+1,f.nro,f.anca||'',f.brinco||'',f.touro||''])); } else { kv('Resultado',(d.prenhes||0)+' prenhe(s) · '+(d.vazias||0)+' vazia(s)'); C.tabla([{t:'#',w:5},{t:'Vaca',w:14},{t:'Anca',w:12},{t:'Brinco',w:24},{t:'Resultado',w:45,b:true}], (d.filas||[]).map((f,i)=>[i+1,f.nro,f.anca||'',f.brinco||'',f.resultado==='prenhe'?'PRENHE':f.resultado==='vazia'?'vazia':'—'])); } }
  if(r.tipo_evento==='medicamento' && d.com_medicacao===false){ const an=d.animales||[]; title('Enfermidade (sem medicação)'); kv('Enfermidade',d.enfermidade||'—'); kv('Medicação','não foi medicado');
    const fm=r.adjuntos&&r.adjuntos.foto_medicamento; let yF=null; if(fm){ C.kvRight=C.RIGHT_W; const yTop=C.y; yF=await C.fotoDerecha(fm,'FOTO'); C.y=yTop; C.kvRight=C.RIGHT_W; } kv('Animais',String(an.length)); if(fm){ if(C.y>yF) C.y=yF; C.kvRight=0; }
    C.tabla([{t:'#',w:5},{t:'Nº',w:14},{t:'Anca',w:12},{t:'Brinco',w:24},{t:'Categoria',w:18},{t:'Lote',w:27}], an.map((a,i)=>[i+1,a.nro,a.anca||'',a.brinco||'',a.cat||(a.en_base?'':'não estava na base'),a.lote||''])); }
  else if(r.tipo_evento==='medicamento'){ const apl=d.aplicaciones||[]; title(d.motivo==='rotina'?'Medicação de rotina':d.enfermidade?'Enfermidade e medicação':'Aplicação de medicamento'); if(d.enfermidade) kv('Enfermidade',d.enfermidade); if(d.motivo==='rotina') kv('Motivo','rotina'+(d.rotina?' · '+d.rotina:' (sem enfermidade)')); if(d.peso_estimado_kg) kv('Peso estimado',d.peso_estimado_kg+' kg'); if(d.protocolo) kv('Protocolo',d.protocolo); kv('Carga',d.modo==='masiva'?'em massa (planilha'+(d.archivo?' '+d.archivo.nombre:'')+')':'simples');
    const fm=d.modo==='simple'&&r.adjuntos&&r.adjuntos.foto_medicamento; let yF=null; if(fm){ C.kvRight=C.RIGHT_W; const yTop=C.y; yF=await C.fotoDerecha(fm,'FOTO'); C.y=yTop; C.kvRight=C.RIGHT_W; }
    if(d.modo==='simple'){ const br=[...new Set(apl.map(p=>p.brinco))], its=medItemsDe(apl); kv(br.length===1?'Animal':'Animais ('+br.length+')',br.join(', ')); kv('Medicamentos ('+its.length+')',its.map(x=>x.medicamento+' '+x.dosis+' '+x.unidad).join('; ')); kv('Aplicações',apl.length+(br.length>1||its.length>1?' ('+br.length+' x '+its.length+', cada animal recebe todos)':'')); } else { kv('Aplicações',apl.length+' em '+(d.cantidad_animales||0)+' animais'); kv('Medicamentos',(d.medicamentos||[]).join(', ')); }
    if(fm){ if(C.y>yF) C.y=yF; C.kvRight=0; } if(d.fuera_de_lista) kv('Fora da lista',d.fuera_de_lista+' com medicamento escrito à mão');
    C.y-=6; title('Detalhe ('+apl.length+')'); C.tabla([{t:'#',w:5},{t:'Animal',w:14},{t:'Anca',w:10},{t:'Brinco',w:22},{t:'Medicamento',w:36},{t:'Dose',w:13,r:true,b:true}], apl.map((p,i)=>[i+1,p.brinco,p.anca||'',p.brinco_rfid||'',(p.medicamento||'')+(p.en_lista?'':' *'),p.dosis+' '+p.unidad]));
    if(d.fuera_de_lista){ C.page.drawText(ansi('* medicamento escrito à mão (não consta na lista do depósito)'),{x:M,y:C.y,size:7.5,font,color:grey}); C.y-=12; } }
  if(r.tipo_evento==='perdida_boton'){ title('Brinco perdido'); kv('Animal',refTxt(d.animal||{nro:d.nro_boton})); kv('Brinco perdido',d.brinco_perdido||'—'); kv('Brinco novo',d.brinco_novo||'ainda não colocado'); }
  if(r.tipo_evento==='auditoria'){ title('Vacinação e auditoria'); kv('Período',fmtDT(d.inicio)+' → '+fmtDT(d.fim)); if(d.vacina) kv('Vacina / produto',d.vacina+(d.vacina_alvo?' ('+d.vacina_alvo+')':'')); if(d.total_vacinados!=null) kv('Animais vacinados',String(d.total_vacinados)); kv('Lotes conferidos',String((d.lotes||[]).length)); kv('Animais lidos',String(d.total_lidos||0)); kv('Faltaram',String(d.total_faltantes||0)); kv('Lidos em outro lote',String(d.total_extras||0)); kv('Novos (não estavam na base)',String(d.total_novos||0)); if(d.total_anotados) kv('Nº anotados sem identificar',String(d.total_anotados)); kv('Movidos no purgatório',String((d.movimentos||[]).length)); kv('Não encontrados',String((d.nao_encontrados||[]).length));
    C.y-=4; title('Por lote'); C.tabla([{t:'Lote',w:30},{t:'Pasto',w:20},{t:'Esperados',w:12,r:true},{t:'Lidos',w:10,r:true},{t:'Faltaram',w:12,r:true},{t:'De outro lote',w:14,r:true},{t:'Novos',w:10,r:true},{t:'Anotados',w:12,r:true}], (d.lotes||[]).map(l=>[l.lote,l.pasto||'',l.esperados,l.lidos.length,l.faltantes.length,l.extras.length,l.novos.length,(l.anotados||[]).length]));
    (d.lotes||[]).forEach(l=>{ if(l.faltantes.length) tablaIds(l.faltantes.map(x=>x.nro+(x.brinco?' · '+brincoCurto(x.brinco):'')),'Faltaram em '+l.lote); if(l.extras.length) tablaIds(l.extras.map(x=>x.nro+(x.nro_lido&&x.nro_lido!==x.nro?' (lido '+x.nro_lido+')':'')+(x.lote_base?' (base: '+x.lote_base+')':'')),'Lidos em '+l.lote+' mas de outro lote'); if(l.novos.length) tablaIds(l.novos.map(x=>x.nro),'Novos em '+l.lote); if((l.anotados||[]).length) tablaIds(l.anotados.map(x=>x.nro_lido+(x.candidatos&&x.candidatos.length?' (pode ser '+x.candidatos.map(c=>c.nro+(c.lote?' · '+c.lote:'')).join(' / ')+')':' (não consta na base)')),'Anotados em '+l.lote+' sem identificar (nº como foi lido)'); if((l.leituras_descartadas||[]).length) tablaIds(l.leituras_descartadas,'Leituras descartadas em '+l.lote); });
    if((d.movimentos||[]).length){ C.y-=4; title('Purgatório: movimentos ('+d.movimentos.length+')'); C.tabla([{t:'Nº',w:14},{t:'Brinco',w:24},{t:'Motivo',w:22},{t:'De (base)',w:20},{t:'Para',w:20,b:true}], d.movimentos.map(m=>[m.nro,m.brinco||'',m.motivo||'',m.de||'',m.para])); }
    if((d.nao_encontrados||[]).length) tablaIds(d.nao_encontrados.map(x=>x.nro+(x.de?' (de '+x.de+')':'')),'Não encontrados');
  }
  if(r.tipo_evento==='desmama'){ title('Desmama'); kv('Pares vaca-bezerro',String((d.pares||[]).length)); if(d.archivo) kv('Arquivo da balança',d.archivo); C.tabla([{t:'#',w:5},{t:'Vaca',w:12},{t:'Brinco vaca',w:22},{t:'Score',w:9,r:true},{t:'Bezerro',w:14},{t:'Brinco bezerro',w:22},{t:'Sexo',w:7},{t:'Peso kg',w:11,r:true,b:true}], (d.pares||[]).map((p,i)=>[i+1,p.vaca?p.vaca.nro:'',p.vaca?(p.vaca.brinco||''):'',p.score!=null?p.score:'',p.bezerro?p.bezerro.nro:'',p.bezerro?(p.bezerro.brinco||''):'',p.bezerro?(p.bezerro.sexo||''):'',p.peso_kg!=null?p.peso_kg:''])); }
  if(r.tipo_evento==='brincagem'){ title('Brincagem SIAP'); kv('Animais brincados',String((d.itens||[]).length)); if(d.parte_fixa) kv('Parte fixa',d.parte_fixa); if(d.arquivo) kv('Arquivo Tru-Test',d.arquivo); C.tabla([{t:'#',w:5},{t:'Animal',w:14},{t:'Categoria',w:14},{t:'Lote',w:20},{t:'Brinco anterior',w:22},{t:'Brinco novo',w:25,b:true}], (d.itens||[]).map((it,i)=>[i+1,it.nro,it.cat||'',it.lote||'',it.brinco_anterior||'—',it.brinco_novo])); }
  if(r.tipo_evento==='descarte'){ const its=descItens(d); const nd=its.filter(x=>x.decisao==='descartar').length; title(its.length===1?'Decisão de descarte':'Decisões de descarte ('+its.length+')');
    if(its.length===1){ const it=its[0]; kv('Vaca',refTxt(it.animal)); kv('Decisão',it.decisao==='descartar'?'DESCARTAR':'MANTER'); if(it.motivo) kv('Motivo',it.motivo); if(it.obs) kv('Observação',it.obs); if(d.lote_destino) kv('Lote de destino',d.lote_destino); if(it.resumo){ Object.keys(it.resumo).forEach(k=>kv(k,String(it.resumo[k]))); } }
    else { kv('Descartar',String(nd)); kv('Manter',String(its.length-nd)); kv('Lote de destino',d.lote_destino?d.lote_destino+' (as marcadas para descartar)':'não mudaram de lote');
      C.tabla([{t:'#',w:4},{t:'Vaca',w:10},{t:'Brinco',w:12},{t:'Lote',w:13},{t:'Decisão',w:12,b:true},{t:'Motivo',w:13},{t:'Partos',w:7,r:true},{t:'Último parto',w:11},{t:'Gestação',w:18}], its.map((it,i)=>{ const R=it.resumo||{}; return [i+1,it.animal.nro,brincoCurto(it.animal.brinco||''),it.animal.lote||'',it.decisao==='descartar'?'DESCARTAR':'manter',it.motivo||'',R['Partos 2025-26']!=null?String(R['Partos 2025-26']):'',R['Último parto']||'',R['Gestação']||'']; }));
      const obs=its.filter(x=>x.obs); if(obs.length){ C.y-=4; obs.forEach(it=>kv('Obs. vaca '+it.animal.nro,it.obs)); } } }
  if(r.faltantes&&r.faltantes.length){ C.y-=6; title(r.borrador?'Rascunho: dados que faltam ('+r.faltantes.length+')':'Dados obrigatórios sem completar ('+r.faltantes.length+')'); r.faltantes.forEach((x,i)=>kv((i+1)+'.', x.item+(x.justificacion?'  ·  Motivo: '+x.justificacion:''))); }
  if(r.observaciones && r.tipo_evento!=='mortalidad'){ C.y-=8; title('Observações'); C.wrap(r.observaciones,10.5,font,W-M*2).forEach(l=>{ need(14); C.page.drawText(l,{x:M,y:C.y,size:10.5,font,color:ink}); C.y-=14; }); }
  if(r.adjuntos){ for(const [key,label] of [['foto_nacimiento','Foto do nascimento'],['foto_ocurrido','Foto do animal'],['foto_enfermidade','Foto']]){ const du=r.adjuntos[key]; if(!du) continue; await C.fotoAncha(du,label,280); } }
  C.footer('ID '+r.id+'  ·  versão '+(r.version||1)+'  ·  gerado '+new Date().toLocaleString('pt-BR')+'  ·  app '+r.app_version);
  return await C.pdf.save();
}

/* ---------- arquivos ---------- */
function fileNames(r){ const base='itavera_'+r.fecha_evento+'_'+r.tipo_evento+'_'+r.id.slice(0,8)+(r.version&&r.version>1?'_v'+r.version:''); return {json:base+'.json', pdf:base+'.pdf'}; }
function exportRecord(w){ return Object.assign({}, w.registro, {historial:w.historial||[], estado_local:w.estado}); }
const satIntentado=new Set();
async function asegurarSatelite(w){ const r=w.registro; if(!r || r.tipo_evento!=='mortalidad' || !r.datos || !r.datos.ubicacion) return; if(r.adjuntos && r.adjuntos.imagen_satelite) return; if(!navigator.onLine || satIntentado.has(w.id)) return; satIntentado.add(w.id);
  try{ const du=await imagenSatelite(r.datos.ubicacion.lat, r.datos.ubicacion.lon, 20); if(du){ r.adjuntos=r.adjuntos||{}; r.adjuntos.imagen_satelite=du; const w2=await dbGet(w.id); if(w2&&w2.registro){ w2.registro.adjuntos=w2.registro.adjuntos||{}; w2.registro.adjuntos.imagen_satelite=du; await dbPut(w2); } } }catch(e){ console.warn('satelite',e); } }
/* Mosaico de satélite (Esri World Imagery) centrado no ponto, com o círculo do raio dado em km; devolve data URL JPEG ou null sem conexão/CORS. */
async function imagenSatelite(lat, lon, radioKm){
  const z=11, px=640; const mpp=156543.03392*Math.cos(lat*Math.PI/180)/Math.pow(2,z);
  const cxT=lon2x(lon,z), cyT=lat2y(lat,z); const x0=Math.floor(cxT-px/2/256), x1=Math.floor(cxT+px/2/256), y0=Math.floor(cyT-px/2/256), y1=Math.floor(cyT+px/2/256);
  const cv=document.createElement('canvas'); cv.width=px; cv.height=px; const g=cv.getContext('2d'); g.fillStyle='#223'; g.fillRect(0,0,px,px);
  const trabajos=[]; for(let tx=x0;tx<=x1;tx++) for(let ty=y0;ty<=y1;ty++){ const ox=px/2+(tx-cxT)*256, oy=px/2+(ty-cyT)*256; trabajos.push((async()=>{ const ctrl=new AbortController(); const to=setTimeout(()=>ctrl.abort(),12000); try{ const res=await fetch(TILE_URL.sat(z,tx,ty),{mode:'cors', signal:ctrl.signal}); if(!res.ok) throw new Error('HTTP '+res.status); const bm=await createImageBitmap(await res.blob()); g.drawImage(bm,ox,oy,256,256); return true; }catch(e){ return false; } finally{ clearTimeout(to); } })()); }
  const ok=await Promise.all(trabajos); if(!ok.some(Boolean)) return null;
  const rPx=radioKm*1000/mpp; g.lineWidth=2.5; g.strokeStyle='rgba(255,60,40,.95)'; g.beginPath(); g.arc(px/2,px/2,rPx,0,Math.PI*2); g.stroke(); g.fillStyle='rgba(255,60,40,.08)'; g.fill();
  g.beginPath(); g.arc(px/2,px/2,7,0,Math.PI*2); g.fillStyle='#fff'; g.fill(); g.beginPath(); g.arc(px/2,px/2,5,0,Math.PI*2); g.fillStyle='#E03A2A'; g.fill();
  const barKm=5, barPx=barKm*1000/mpp; g.fillStyle='rgba(0,0,0,.55)'; g.fillRect(10,px-34,barPx+16,24); g.fillStyle='#fff'; g.fillRect(18,px-18,barPx,3); g.font='bold 11px sans-serif'; g.fillText(barKm+' km',18,px-22);
  g.fillStyle='rgba(0,0,0,.55)'; g.fillRect(px-250,px-20,250,20); g.fillStyle='#fff'; g.font='10px sans-serif'; g.fillText('Esri World Imagery · raio '+radioKm+' km',px-244,px-6);
  try{ return cv.toDataURL('image/jpeg',0.8); }catch(e){ return null; }
}
async function buildFiles(w){ await asegurarSatelite(w); const r=w.registro; const n=fileNames(r); const pdfBytes=await makePdf(r); return { jsonFile:new File([new Blob([JSON.stringify(exportRecord(w),null,2)],{type:'application/json'})],n.json,{type:'application/json'}), pdfFile:new File([pdfBytes],n.pdf,{type:'application/pdf'}), pdfBytes }; }
function b64(bytes){ let s=''; const chunk=0x8000; for(let i=0;i<bytes.length;i+=chunk) s+=String.fromCharCode.apply(null,bytes.subarray(i,i+chunk)); return btoa(s); }
function download(file){ const a=document.createElement('a'); a.href=URL.createObjectURL(file); a.download=file.name; document.body.appendChild(a); a.click(); setTimeout(()=>{URL.revokeObjectURL(a.href); a.remove();},4000); }
let dlCap; async function getDownloads(){ if(dlCap!==undefined) return dlCap; try{ dlCap=(window.claude&&typeof window.claude.use==='function') ? await window.claude.use('downloads') : null; }catch(e){ dlCap=null; } return dlCap; }
async function saveFile(file){ const d=await getDownloads(); if(d){ try{ await d.save({filename:file.name, data:file}); return 'saved'; }catch(e){ const code=e&&e.code; if(code==='declined') return 'declined'; if(code==='rate_limited'){ toast('Espere um momento e tente de novo.'); return 'retry'; } toast('Não foi possível salvar o arquivo ('+(code||'erro')+').'); return 'error'; } } download(file); return 'saved'; }
async function openPdf(file){ const d=await getDownloads(); if(d) return saveFile(file); const u=URL.createObjectURL(file); const w=window.open(u,'_blank'); if(!w) return saveFile(file); return 'opened'; }
function resumen(r){ const d=r.datos||{}; let s='*'+(TIPO_LABEL[r.tipo_evento]||r.tipo_evento)+'* · '+ESTANCIA+' · '+fmtDate(r.fecha_evento)+'\nRegistra: '+r.respondente+(r.lote_controlpasto?' · Lote '+r.lote_controlpasto:'')+'\n';
  if(r.piquete) s+='Pasto: '+r.piquete+'\n';
  if(recCamion(r)){ s+=((d.cantidad_camiones||1)>1?'Placas ':'Placa ')+d.chapa_camion+' · '+((d.cantidad_cotas||1)>1?'COTAs ':'COTA ')+(d.cota_nro||d.cota_qr||'—')+(d.raza?' · Raça: '+d.raza:'')+'\n'; }
  if(usaBalanza(r.tipo_evento)) s+=(d.cantidad_animales!=null?d.cantidad_animales+' animais contados · ':'')+(d.ids_individuales||[]).length+' no arquivo da balança'+(d.peso_promedio_kg!=null?' · '+d.peso_promedio_kg+' kg méd.':'')+(d.conciliacion?' · bastão/balança '+d.conciliacion.porcentaje+'%':'')+'\n';
  if(r.tipo_evento==='mortalidad') s+=(d.tipo_morte==='natimorto'?'Natimorto · mãe ':'Animal ')+d.nro_boton+(d.causa_probable?' · '+d.causa_probable:'')+'\n';
  if(r.tipo_evento==='nacimiento') s+='Mãe '+(d.nro_madre||'')+' · filho '+(d.nro_cria||'')+(d.sexo_cria?' '+d.sexo_cria:'')+(d.raca_cria?' · '+d.raca_cria:'')+'\n';
  if(r.tipo_evento==='enfermidade') s+=(d.tipo_enfermidade||'')+' · '+(d.animales||[]).map(a=>a.nro).join(', ')+'\n';
  if(r.tipo_evento==='transf_pasto') s+='Lote '+d.lote+': '+d.pasto_origen+' → '+d.pasto_destino+' · '+(d.cabecas||'')+' cab. · '+(d.peso_estimado_kg||'')+' kg\n';
  if(r.tipo_evento==='transf_lote') s+=(d.animales||[]).map(a=>a.nro).join(', ')+': '+d.lote_origen+' → '+d.lote_destino+'\n';
  if(r.tipo_evento==='reprodutivo') s+=(d.protocolo==='iatf'?'IATF · touro '+(d.touros||[]).join(', ')+' · ':'Diagnóstico · '+(d.prenhes||0)+' prenhes / '+(d.vazias||0)+' vazias · ')+(d.filas||[]).length+' vacas\n';
  if(r.tipo_evento==='perdida_boton') s+='Brinco perdido: '+d.nro_boton+'\n';
  if(r.tipo_evento==='medicamento' && d.com_medicacao===false) s+='Enfermidade: '+(d.enfermidade||'')+' · sem medicação · animais '+(d.animales||[]).map(x=>x.nro).join(', ')+'\n';
  else if(r.tipo_evento==='medicamento') s+=(d.enfermidade?d.enfermidade+' · ':d.motivo==='rotina'?'Rotina'+(d.rotina?' ('+d.rotina+')':'')+' · ':'')+(d.modo==='simple'&&d.aplicaciones&&d.aplicaciones.length===1?'Animal '+d.aplicaciones[0].brinco+' · '+d.aplicaciones[0].medicamento+' · '+d.aplicaciones[0].dosis+' '+d.aplicaciones[0].unidad:d.modo==='simple'&&d.aplicaciones&&d.aplicaciones.length?'Animais '+[...new Set(d.aplicaciones.map(p=>p.brinco))].join(', ')+' · '+medItemsDe(d.aplicaciones).map(x=>x.medicamento+' '+x.dosis+' '+x.unidad).join(' + '):(d.cantidad_aplicaciones||0)+' aplicações em '+(d.cantidad_animales||0)+' animais · '+(d.medicamentos||[]).join(', '))+'\n';
  if(r.tipo_evento==='auditoria') s+=(d.lotes||[]).length+' lotes · '+(d.total_lidos||0)+' lidos · '+(d.total_faltantes||0)+' faltaram · '+(d.total_extras||0)+' de outro lote'+(d.total_anotados?' · '+d.total_anotados+' anotados sem identificar':'')+'\n';
  if(r.tipo_evento==='desmama') s+=(d.pares||[]).length+' pares vaca-bezerro\n';
  if(r.tipo_evento==='brincagem') s+=(d.itens||[]).length+' animais brincados (SIAP)\n';
  if(r.tipo_evento==='descarte'){ descItens(d).forEach(it=>{ s+='Vaca '+it.animal.nro+': '+(it.decisao==='descartar'?'DESCARTAR'+(it.motivo?' ('+it.motivo+')':''):'manter')+'\n'; }); if(d.lote_destino) s+='Descartadas passam para o lote '+d.lote_destino+'\n'; }
  if(r.observaciones) s+='Obs.: '+r.observaciones+'\n';
  return s+'ID '+r.id.slice(0,8)+(r.version&&r.version>1?' v'+r.version:''); }

/* ---------- publicação no banco de dados ---------- */
async function markEnvio(id, canal, detalle){ const w=await dbGet(id); if(!w) return; w.envios=w.envios||[]; w.envios.push({canal, fecha:new Date().toISOString(), detalle:detalle||null, version:w.version||1}); if(canal==='servidor'){ w.estado='enviado'; logEntry(w,'publicado no banco de dados'); if(!w.edicion) w.nube={pendiente:false, publicado_en:new Date().toISOString()}; } else if(w.estado!=='enviado'){ w.estado='compartido'; logEntry(w,'compartilhado ('+canal+')'); } await dbPut(w); return w; }
async function postToEndpoint(w, files){
  if(!cfg.endpoint) return {ok:false, skipped:true};
  const payload={ tipo:'registro', clave:w.clave||null, registro:exportRecord(w), destinatario:cfg.mail, nombre_pdf:files.pdfFile.name, nombre_json:files.jsonFile.name, pdf_base64:b64(files.pdfBytes) };
  const res=await fetch(cfg.endpoint,{method:'POST', body:api(payload), redirect:'follow'});
  const txt=await res.text(); let j={}; try{ j=JSON.parse(txt); }catch(e){}
  if(!res.ok || j.ok===false) throw new Error(j.error||('HTTP '+res.status));
  return {ok:true, resp:j};
}
let syncing=false;
async function syncPendientes(){ if(!SESSAO) return;
  if(syncing || !cfg.endpoint || !navigator.onLine) return; syncing=true;
  try{ await procesarBorradosNube(); await subirRespaldos();
    const todos=await dbAll(); const all=todos.filter(w=>w.publicar && w.estado!=='enviado' && w.estado!=='borrador').sort((x,y)=>String(x.creado_en||'').localeCompare(String(y.creado_en||''))); envioFila={total:all.length, feitos:0}; if(all.length) await segurarTela(true); for(const w of all){ pintarEnvioFila(); try{ const files=await buildFiles(w); await postToEndpoint(w,files); await markEnvio(w.id,'servidor'); envioFila.feitos++; }catch(e){ console.warn('sync',w.id,e); if(/clave|contrase|senha/i.test(String(e.message||e))){ await enCola(async()=>{ const w2=await dbGet(w.id); if(w2){ w2.publicar=false; w2.clave=null; logEntry(w2,'senha recusada pelo servidor', String(e.message||e)); await dbPut(w2); } }); } } }
    for(const w of todos.filter(w=>w.estado==='borrador' && w.borrador_db && w.borrador_db.pendiente)){ await enviarBorradorBD(w.id); } }
  finally{ syncing=false; envioFila=null; segurarTela(false); pintarEnvioFila(); renderHome(); }
}
/* v1.8: enquanto há registros indo ao banco, a tela fica acesa (o Android não põe o app em segundo plano) e o início mostra quantos faltam */
let envioFila=null, telaLock=null;
async function segurarTela(on){ try{ if(on){ if(!telaLock && navigator.wakeLock && document.visibilityState==='visible'){ telaLock=await navigator.wakeLock.request('screen'); telaLock.addEventListener('release',()=>{ telaLock=null; }); } } else if(telaLock){ const l=telaLock; telaLock=null; await l.release(); } }catch(e){ telaLock=null; } }
document.addEventListener('visibilitychange',()=>{ if(document.visibilityState==='visible' && envioFila) segurarTela(true); });
function pintarEnvioFila(){ const el=$('sync-estado'); if(!el) return; if(!envioFila || !envioFila.total){ if(typeof pintarSync==='function') pintarSync(); return; }
  const falta=envioFila.total-envioFila.feitos; el.textContent='⟳ Enviando ao banco: '+(falta===1?'falta 1 registro':'faltam '+falta+' registros')+' · deixe o app aberto'; el.className='sync-estado'; }
/* teclado numérico: 4 números, envia-se sozinho ao completar; com sinal, o servidor verifica antes de fechar */
const PIN_LARGO=4;
function pedirPin(opc){ return new Promise(res=>{ const m=$('pwd-modal'), err=$('pwd-err'), pad=$('pin-pad'), dots=$('pin-dots').children; let v='', ocupado=false;
  $('pwd-titulo').textContent=opc.titulo||'Senha'; $('pwd-texto').innerHTML=''; $('pwd-texto').appendChild(document.createTextNode((opc.texto||'Senha da fazenda')+' ')); const b=document.createElement('b'); b.id='pwd-est'; b.textContent=opc.nombre||''; $('pwd-texto').appendChild(b);
  const pintar=()=>{ for(let i=0;i<dots.length;i++) dots[i].className=i<v.length?'on':''; pad.querySelector('[data-k=ok]').disabled = v.length!==PIN_LARGO || ocupado; };
  const aviso=(t,cls)=>{ err.className='pin-estado'+(cls?' '+cls:''); err.textContent=t||''; };
  const sacudir=()=>{ pad.classList.remove('sacude'); void pad.offsetWidth; pad.classList.add('sacude'); if(navigator.vibrate) try{ navigator.vibrate(120); }catch(e){} };
  const cerrar=r=>{ m.classList.add('hidden'); pad.onclick=null; $('pwd-cancel').onclick=null; document.removeEventListener('keydown',teclado,true); res(r); };
  const enviar=async()=>{ if(v.length!==PIN_LARGO||ocupado) return; if(!opc.validar) return cerrar(v); ocupado=true; pintar(); aviso('Verificando…','info'); let r=true; try{ r=await opc.validar(v); }catch(e){ r=true; } ocupado=false;
    if(r===true) return cerrar(v); aviso(typeof r==='string'?r:'Senha incorreta.'); v=''; pintar(); sacudir(); };
  const tecla=k=>{ if(ocupado) return; if(k==='del'){ v=v.slice(0,-1); aviso(''); } else if(k==='ok'){ enviar(); return; } else if(/^\d$/.test(k) && v.length<PIN_LARGO){ v+=k; if(v.length===1) aviso(''); } pintar(); if(v.length===PIN_LARGO) setTimeout(enviar,120); };
  function teclado(e){ if(m.classList.contains('hidden')) return; if(/^\d$/.test(e.key)){ tecla(e.key); e.preventDefault(); } else if(e.key==='Backspace'){ tecla('del'); e.preventDefault(); } else if(e.key==='Enter'){ tecla('ok'); e.preventDefault(); } else if(e.key==='Escape'){ cerrar(null); } }
  pad.onclick=e=>{ const bt=e.target.closest('button'); if(bt) tecla(bt.dataset.k); }; $('pwd-cancel').onclick=()=>cerrar(null); document.addEventListener('keydown',teclado,true);
  aviso(opc.ayuda||'','info'); pintar(); m.classList.remove('hidden'); }); }
async function verificarClave(estancia, clave){ if(!navigator.onLine||!cfg.endpoint) return true; // sem sinal aceita-se e o servidor verifica ao publicar
  try{ const res=await fetch(cfg.endpoint,{method:'POST', body:api({tipo:'verificar_clave', estancia, clave}), redirect:'follow'}); const txt=await res.text(); let j={}; try{ j=JSON.parse(txt); }catch(e){ return true; } if(j.ok) return true; return /demasiad|muitas/i.test(j.error||'') ? 'Muitas tentativas: espere 15 minutos.' : 'Senha incorreta'+(estancia==='*'?' (precisa da senha mestra).':'.'); }catch(e){ return true; } }
// v1.5: não há mais senha da fazenda; vale a sessão do usuário (código pessoal). Sem sessão, abre a tela de entrada.
async function pedirClave(estancia, opc){ opc=opc||{}; if(SESSAO) return SESSAO.token; const ok=await exigirLogin((opc.titulo?opc.titulo+': ':'')+'entre com o seu código pessoal.'); return ok&&SESSAO?SESSAO.token:null; }
async function publicarBD(w, files){
  const msg=$('done-msg'); msg.className='msg'; msg.classList.remove('hidden');
  if(w.estado==='enviado'){ msg.className='msg ok'; msg.textContent='Este registro já está publicado no banco de dados (versão '+(w.version||1)+').'; return; }
  if(!cfg.endpoint){ msg.className='msg warn'; msg.textContent='O servidor ainda não está configurado neste app (Configuração › Servidor). Enquanto isso, compartilhe os arquivos.'; return; }
  const clave=await pedirClave(ESTANCIA, {titulo:'Salvar no banco de dados'}); if(clave===null){ msg.classList.add('hidden'); return; }
  const w2=await dbGet(w.id); if(!w2.publicar){ w2.publicar=true; w2.autorizado_en=new Date().toISOString(); delete w2.repetido; logEntry(w2,'autorizado para publicar'); } w2.clave=clave; await dbPut(w2); if(doneW&&doneW.id===w.id) doneW=w2;
  if(!navigator.onLine){ msg.className='msg warn'; msg.textContent='Sem sinal agora: o registro está salvo no telefone e vai sozinho ao banco de dados quando houver sinal. Não precisa fazer de novo.'; renderDoneStatus(w2); renderHome(); return; }
  try{ msg.textContent='Enviando ao banco de dados…'; renderDoneStatus(w2, true); if(!files) files=await buildFiles(w2); await postToEndpoint(w2,files); await markEnvio(w.id,'servidor'); msg.className='msg ok'; msg.textContent='✓ Salvo no banco de dados. Pronto, não precisa fazer mais nada.'; }
  catch(e){ const txt=String(e.message||e); if(/clave|contrase|senha|sess[aã]o|c[oó]digo|acesso|inativo/i.test(txt)){ w2.publicar=false; w2.clave=null; logEntry(w2,'recusado pelo servidor: '+txt); await dbPut(w2); msg.className='msg bad'; msg.textContent='O servidor recusou: '+txt+'. Não foi publicado.'; } else { msg.className='msg warn'; msg.textContent='O sinal não deu agora ('+txt+'). O registro está salvo no telefone e será reenviado sozinho. Não precisa fazer de novo.'; } }
  const wf=await dbGet(w.id); renderDoneStatus(wf); if(doneW&&doneW.id===w.id) doneW=wf; renderHome();
}
async function compartir(w, files){
  const msg=$('done-msg'); msg.className='msg'; msg.classList.remove('hidden'); const r=w.registro;
  const data={files:[files.pdfFile, files.jsonFile], title:(TIPO_LABEL[r.tipo_evento]||r.tipo_evento)+' '+ESTANCIA, text:resumen(r)};
  try{ if(navigator.share && navigator.canShare && navigator.canShare(data)){ await navigator.share(data); await markEnvio(w.id,'compartido'); msg.className='msg ok'; msg.textContent='Abriu-se o menu de compartilhar: escolha WhatsApp, e-mail ou outro app.'; renderDoneStatus(await dbGet(w.id)); return; } }
  catch(e){ if(e.name==='AbortError'){ msg.classList.add('hidden'); return; } }
  msg.textContent='Este navegador não abre o menu de compartilhar: os dois arquivos são salvos para você anexar onde quiser.';
  const r1=await saveFile(files.pdfFile); if(r1==='declined'){ msg.classList.add('hidden'); return; } await saveFile(files.jsonFile); await markEnvio(w.id,'arquivos salvos'); renderDoneStatus(await dbGet(w.id));
}

/* ---------- tela do registro salvo ---------- */
let doneFiles=null, doneW=null;
function estadoLabel(w){ if(w.estado==='borrador') return ['draft','Rascunho']; if(w.estado==='enviado') return ['ok','Salvo no banco de dados']; if(w.publicar) return ['warn','Na fila: vai sozinho ao banco de dados']; if(w.repetido) return ['bad','Provável repetido · não foi ao banco']; if(w.estado==='compartido') return ['warn','Compartilhado, sem salvar no banco']; return ['bad','Só no telefone · falta salvar no banco']; }
function renderDoneStatus(w, enviando){ const st=$('done-status');
  { const t=$('done-title'); if(t) t.textContent = w.estado==='enviado' ? '✓ Salvo no banco de dados' : enviando ? 'Enviando ao banco de dados…' : w.publicar ? 'Salvo no telefone · vai ao banco sozinho' : 'Salvo só no telefone'; }
  { const bt=$('btn-publish-db'); if(bt){ bt.style.display = w.estado==='enviado' ? 'none' : ''; bt.firstChild.textContent = w.publicar ? 'Tentar enviar agora' : w.repetido ? 'Salvar no banco mesmo assim' : 'Salvar no banco de dados'; } } st.innerHTML=''; const b=document.createElement('span'); const [cls,txt]=estadoLabel(w); b.className='badge '+cls; b.textContent=txt; st.appendChild(b);
  const lg=$('done-log'); const h=w.historial||[]; if(h.length){ lg.classList.remove('hidden'); lg.innerHTML=''; h.slice(-8).forEach(e=>lg.appendChild(el('div',null,fmtDT(e.fecha)+' · v'+(e.version||1)+' · '+e.accion+(e.detalle?' — '+e.detalle:'')))); } else lg.classList.add('hidden'); }
async function openDone(w){
  doneW=w; doneFiles=null; const r=w.registro; show('scr-done'); $('btn-edit-rec').textContent = w.edicion ? '✎ Continuar a edição não terminada' : '✎ Editar registro'; $('btn-edit-rec').style.display = TIPOS_FORM.includes(r.tipo_evento) ? '' : 'none';
  $('done-tipo').className='badge tipo-'+r.tipo_evento; $('done-tipo').textContent=TIPO_LABEL[r.tipo_evento]||r.tipo_evento;
  renderKv($('done-kv'), r, false); renderDoneStatus(w); $('done-msg').classList.add('hidden');
  { const sub = w.estado==='enviado' ? 'Já está salvo (versão '+(w.version||1)+')' : !cfg.endpoint ? 'Servidor ainda não configurado' : w.repetido ? 'Parece repetir outro registro: confira antes' : SESSAO ? 'Vai em nome de '+SESSAO.nome : 'Pede o seu código pessoal'; $('btn-publish-db').innerHTML='Salvar no banco de dados<span class="sub" id="db-sub"></span>'; $('db-sub').textContent=sub; }
  renderDoneStatus(w);
  const fl=$('done-files'); fl.innerHTML='<div class="msg">Gerando PDF…</div>';
  ['btn-share-both','btn-publish-db'].forEach(id=>$(id).disabled=true);
  try{ doneFiles=await buildFiles(w); }catch(e){ fl.innerHTML='<div class="msg bad">Não foi possível gerar o PDF: '+esc(e.message)+'</div>'; console.error(e); return; }
  fl.innerHTML='';
  [['PDF',doneFiles.pdfFile],['JSON',doneFiles.jsonFile]].forEach(([k,f])=>{ const d=document.createElement('div'); d.className='file'; d.innerHTML='<span class="ico">'+k+'</span><span class="name"></span><span class="size">'+fmtBytes(f.size)+'</span>'; d.querySelector('.name').textContent=f.name; const a=document.createElement('a'); a.href='#'; a.textContent= k==='PDF'?'Ver':'Salvar'; a.addEventListener('click',ev=>{ ev.preventDefault(); if(k==='PDF') openPdf(f); else saveFile(f); }); d.appendChild(a); fl.appendChild(d); });
  ['btn-share-both','btn-publish-db'].forEach(id=>$(id).disabled=false);
}
$('btn-publish-db').addEventListener('click',()=>publicarBD(doneW,doneFiles));
$('btn-share-both').addEventListener('click',()=>compartir(doneW,doneFiles));
$('btn-edit-rec').addEventListener('click',()=>openEdit(doneW));
$('btn-delete-rec').addEventListener('click',async()=>{ if(doneW.estado!=='enviado' && !$('btn-delete-rec').classList.contains('danger')){ toast('Este registro ainda não foi salvo no banco de dados. Toque de novo para apagar mesmo assim.'); $('btn-delete-rec').textContent='Apagar mesmo assim'; $('btn-delete-rec').classList.add('danger'); return; } await dbDel(doneW.id); borrarNube(doneW.id); if(typeof marcarNoBajar==='function') marcarNoBajar(doneW.id); $('btn-delete-rec').textContent='Apagar'; $('btn-delete-rec').classList.remove('danger'); toast('Registro apagado'); await recomputarEstado(); renderHome(); show('scr-home'); });

/* ---------- início ---------- */
function detalleCorto(r){ const d=r.datos||{};
  return esCamion(r.tipo_evento) ? (d.cantidad_animales||0)+' animais · placa '+(d.chapa_camion||'—') : r.tipo_evento==='mortalidad' ? (d.tipo_morte==='natimorto'?'natimorto · mãe ':'animal ')+(d.nro_boton||'') : r.tipo_evento==='nacimiento' ? 'mãe '+(d.nro_madre||'')+' · filho '+(d.nro_cria||'')+(d.sexo_cria?' '+d.sexo_cria:'') : esPesaje(r.tipo_evento) ? (d.ids_individuales||[]).length+' animais pesados' : r.tipo_evento==='medicamento' ? (d.com_medicacao===false ? (d.enfermidade||'enfermidade')+' · sem medicação · '+((d.animales||[]).length===1?'animal '+d.animales[0].nro:(d.animales||[]).length+' animais') : d.modo==='simple'&&d.aplicaciones&&d.aplicaciones.length ? (d.enfermidade?d.enfermidade+' · ':d.motivo==='rotina'?'rotina · ':'')+medDetCorto(d.aplicaciones) : (d.cantidad_aplicaciones||0)+' aplicações · '+(d.medicamentos||[]).slice(0,2).join(', ')) : r.tipo_evento==='enfermidade' ? (d.tipo_enfermidade||'')+' · '+(d.animales||[]).length+(d.animales&&d.animales.length===1?' animal':' animais') : r.tipo_evento==='transf_pasto' ? 'lote '+(d.lote||'')+': '+(d.pasto_origen||'')+' → '+(d.pasto_destino||'') : r.tipo_evento==='transf_lote' ? (d.animales||[]).length+(d.animales&&d.animales.length===1?' animal':' animais')+': '+(d.lote_origen||'')+' → '+(d.lote_destino||'') : r.tipo_evento==='reprodutivo' ? (d.protocolo==='iatf'?'IATF · ':'DG · ')+(d.filas||[]).length+' vacas'+(d.protocolo==='iatf'?' · '+(d.touros||[]).join(', '):' · '+(d.prenhes||0)+' prenhes') : r.tipo_evento==='auditoria' ? (d.lotes||[]).length+' lotes · '+(d.total_lidos||0)+' lidos · '+(d.total_faltantes||0)+' faltaram' : r.tipo_evento==='desmama' ? (d.pares||[]).length+' pares vaca-bezerro' : r.tipo_evento==='brincagem' ? (d.itens||[]).length+' animais brincados' : r.tipo_evento==='descarte' ? (()=>{ const its=descItens(d); const nd=its.filter(x=>x.decisao==='descartar').length; return its.length===1?'vaca '+its[0].animal.nro+' · '+(nd?'DESCARTAR':'manter'):its.length+' vacas · '+nd+' descartar'+(d.lote_destino?' → '+d.lote_destino:''); })() : 'animal '+(d.nro_boton||''); }
async function renderHome(){
  let all=[]; try{ all=await dbAll(); }catch(e){}
  all.sort((a,b)=>(b.actualizado_en||b.creado_en).localeCompare(a.actualizado_en||a.creado_en));
  const list=$('home-list'); list.innerHTML='';
  const localIds=new Set(all.map(w=>w.id)); const naNuvem=(typeof nubeSolo!=='undefined'&&SESSAO)?nubeSolo.filter(x=>!localIds.has(x.id)).length:0;
  $('home-empty').style.display = (all.length||naNuvem)?'none':'block'; $('home-tools').style.display = 'flex'; $('home-hint').style.display = all.length?'':'none';
  const regs=all; const cola=regs.filter(w=>w.publicar && w.estado!=='enviado' && w.estado!=='borrador').length, sin=regs.filter(w=>!w.publicar && !w.repetido && w.estado!=='enviado' && w.estado!=='borrador').length, rep=regs.filter(w=>!w.publicar && w.repetido && w.estado!=='enviado' && w.estado!=='borrador').length, bor=regs.filter(w=>w.estado==='borrador').length; const pm=$('pend-msg'); const partes=[];
  if(bor) partes.push(bor+(bor===1?' rascunho':' rascunhos'));
  if(cola) partes.push(cola+(cola===1?' registro na fila':' registros na fila')+' (vai sozinho ao banco com sinal e o app aberto)');
  if(sin) partes.push(sin+(sin===1?' registro só neste telefone (abra e toque «Salvar no banco de dados»)':' registros só neste telefone (abra cada um e toque «Salvar no banco de dados»)'));
  if(rep) partes.push(rep+(rep===1?' provável repetido (não vai ao banco; abra só se foi outra aplicação)':' prováveis repetidos (não vão ao banco; abra só se foi outra aplicação)'));
  if(partes.length){ pm.classList.remove('hidden'); pm.textContent=partes.join(' · ')+'.'; } else pm.classList.add('hidden');
  all.forEach(w=>{ const b=document.createElement('button');
    if(w.estado==='borrador'){ const s=w.borrador||{}; b.className='item'+(s.tipo?' tipo-'+s.tipo:''); const bdb=w.borrador_db||null; b.innerHTML='<div class="main"><b></b><span></span></div><span class="badge draft">'+(bdb&&bdb.enviado_en?'Rascunho · no banco':bdb&&bdb.pendiente?'Rascunho · por enviar':'Rascunho')+'</span>'; b.querySelector('b').textContent=(s.tipo?TIPO_LABEL[s.tipo]:'Sem tipo'); b.querySelector('span').textContent='salvo '+fmtDT(w.actualizado_en||w.creado_en)+(s.fecha?' · evento '+fmtDate(s.fecha):'')+(s.respondente&&SESSAO&&s.respondente!==SESSAO.nome?' · de '+s.respondente:''); b.addEventListener('click',()=>openDraft(w)); list.appendChild(envolverSwipe(b, w)); return; }
    const r=w.registro; if(!r) return; b.className='item tipo-'+r.tipo_evento;
    b.innerHTML='<div class="main"><b></b><span></span></div><span class="badge"></span>'; b.querySelector('b').textContent=(TIPO_LABEL[r.tipo_evento]||r.tipo_evento)+(r.version>1?' · v'+r.version:''); b.querySelector('span').textContent=fmtDate(r.fecha_evento)+' · '+detalleCorto(r)+(r.lote_controlpasto&&!['transf_pasto','transf_lote'].includes(r.tipo_evento)?' · lote '+r.lote_controlpasto:'')+(r.piquete&&!['transf_pasto','transf_lote'].includes(r.tipo_evento)?' · '+r.piquete:'')+' · '+r.respondente;
    const bd=b.querySelector('.badge'); bd.textContent = w.estado==='enviado'?'No banco':w.publicar?'Na fila':w.repetido?'Repetido?':w.estado==='compartido'?'Compartilhado':'Só no telefone'; bd.classList.add(w.estado==='enviado'?'ok':(w.publicar||w.estado==='compartido')?'warn':'bad');
    b.addEventListener('click',()=>openDone(w)); list.appendChild(envolverSwipe(b, w)); });
  if(SESSAO && typeof pintarNubeEquipe==='function') pintarNubeEquipe(list, localIds);   // v1.6: o que a equipe tem na nuvem
  if(typeof pintarSync==='function') pintarSync();
}
let swipeAbierto=null;
function envolverSwipe(item, w){
  const wrap=document.createElement('div'); wrap.className='swipe'; const acts=document.createElement('div'); acts.className='acts';
  const mk=(cls,ico,txt,fn)=>{ const bt=document.createElement('button'); bt.type='button'; bt.className=cls; bt.innerHTML='<i></i><span></span>'; bt.querySelector('i').textContent=ico; bt.querySelector('span').textContent=txt; bt.addEventListener('click',ev=>{ ev.stopPropagation(); cerrarSwipe(); fn(); }); acts.appendChild(bt); };
  if(w.estado==='borrador'){ mk('a-edit','✎','Editar',()=>openDraft(w)); mk('a-del','🗑','Apagar',()=>borrarItem(w)); }
  else { mk('a-json','{ }','JSON',async()=>{ try{ const f=await buildFiles(w); await saveFile(f.jsonFile); }catch(e){ toast('Não foi possível gerar o JSON: '+e.message); } }); mk('a-pdf','📄','PDF',async()=>{ toast('Gerando PDF…'); try{ const f=await buildFiles(w); await openPdf(f.pdfFile); }catch(e){ toast('Não foi possível gerar o PDF: '+e.message); } }); if(w.registro&&TIPOS_FORM.includes(w.registro.tipo_evento)) mk('a-edit','✎','Editar',()=>openEdit(w)); mk('a-del','🗑','Apagar',()=>borrarItem(w)); }
  wrap.appendChild(acts); wrap.appendChild(item);
  const ancho=()=>acts.children.length*66; let sx=0, sy=0, dx=0, moviendo=false, horizontal=null, abiertoAlEmpezar=false;
  const setX=x=>{ item.style.transform='translateX('+x+'px)'; };
  item.addEventListener('pointerdown',e=>{ sx=e.clientX; sy=e.clientY; dx=0; moviendo=true; horizontal=null; abiertoAlEmpezar=(swipeAbierto===wrap); wrap.classList.add('dragging'); });
  item.addEventListener('pointermove',e=>{ if(!moviendo) return; const mx=e.clientX-sx, my=e.clientY-sy; if(horizontal===null){ if(Math.abs(mx)<6 && Math.abs(my)<6) return; horizontal=Math.abs(mx)>Math.abs(my); if(!horizontal){ moviendo=false; wrap.classList.remove('dragging'); return; } try{ item.setPointerCapture(e.pointerId); }catch(x){} } dx=mx; const base=abiertoAlEmpezar?-ancho():0; const x=Math.max(-ancho()-20, Math.min(0, base+dx)); setX(x); });
  const fin=e=>{ if(!moviendo) return; moviendo=false; wrap.classList.remove('dragging'); if(horizontal){ const base=abiertoAlEmpezar?-ancho():0; const x=base+dx; if(x<-ancho()/2){ if(swipeAbierto && swipeAbierto!==wrap) cerrarSwipe(); setX(-ancho()); swipeAbierto=wrap; } else { setX(0); if(swipeAbierto===wrap) swipeAbierto=null; } item.dataset.swiped=Math.abs(dx)>6?'1':''; setTimeout(()=>{ item.dataset.swiped=''; },50); } };
  item.addEventListener('pointerup',fin); item.addEventListener('pointercancel',fin);
  item.addEventListener('click',e=>{ if(item.dataset.swiped==='1'){ e.stopImmediatePropagation(); e.preventDefault(); return; } if(swipeAbierto===wrap){ e.stopImmediatePropagation(); e.preventDefault(); cerrarSwipe(); } else if(swipeAbierto){ cerrarSwipe(); } },true);
  wrap.cerrar=()=>{ setX(0); };
  return wrap;
}
function cerrarSwipe(){ if(swipeAbierto){ swipeAbierto.cerrar(); swipeAbierto=null; } }
async function borrarItem(w){
  const etiqueta=(w.estado==='borrador'?'este rascunho':'este registro');
  const aviso=(w.estado!=='borrador' && w.estado!=='enviado') ? ' Ainda NÃO está salvo no banco de dados.' : '';
  if(!confirm('Apagar '+etiqueta+' deste telefone?'+aviso)) return;
  await dbDel(w.id); borrarNube(w.id); if(typeof marcarNoBajar==='function') marcarNoBajar(w.id); toast('Apagado'); await recomputarEstado(); renderHome();
}
$('btn-export-all').addEventListener('click',async()=>{ const all=(await dbAll()).filter(w=>w.estado!=='borrador'); const out={formato:'manejo-itavera/export-1', exportado_en:new Date().toISOString(), app_version:APP_VERSION, registros:all.map(w=>({id:w.id, estado:w.estado, publicar:!!w.publicar, envios:w.envios||[], historial:w.historial||[], version:w.version||1, registro:w.registro}))}; const f=new File([JSON.stringify(out,null,2)],'itavera_export_'+todayISO()+'.json',{type:'application/json'}); if(!(navigator.share && navigator.canShare && navigator.canShare({files:[f]}) && await navigator.share({files:[f],title:'Exportação de registros'}).then(()=>true).catch(()=>false))) await saveFile(f); });
let importBatch=null;
function normalizeImport(obj){
  let items=[]; if(obj && Array.isArray(obj.registros)) items=obj.registros; else if(Array.isArray(obj)) items=obj; else if(obj && obj.id) items=[obj];
  return items.map(it=>{ if(it.registro && it.registro.id) return {id:it.registro.id, estado:it.estado||'pendiente', publicar:false, envios:it.envios||[], historial:it.historial||[], version:it.version||it.registro.version||1, registro:it.registro, creado_en:it.registro.creado_en};
    if(it.tipo_evento && it.id){ const r=Object.assign({},it); const estado=r.estado_local||r.estado||'pendiente'; delete r.estado_local; delete r.estado; const hist=r.historial||[]; delete r.historial; delete r.envios; return {id:r.id, estado:estado==='enviado'?'enviado':'pendiente', publicar:false, envios:it.envios||[], historial:hist, version:r.version||1, registro:r, creado_en:r.creado_en}; }
    return null; }).filter(Boolean).filter(w=>w.registro && w.registro.tipo_evento);
}
$('btn-import-all').addEventListener('click',()=>$('file-import').click());
$('file-import').addEventListener('change',async e=>{ const f=e.target.files[0]; e.target.value=''; if(!f) return; try{ const txt=await f.text(); const items=normalizeImport(JSON.parse(txt)); if(!items.length){ toast('O arquivo não tem registros reconhecíveis.'); return; } const all=await dbAll(); const ids=new Set(all.map(w=>w.id)); const dup=items.filter(w=>ids.has(w.id)).length; importBatch=items; $('imp-info').textContent='O arquivo traz '+items.length+' registro(s); '+dup+' já existe(m) neste telefone e '+(items.length-dup)+' são novos. Como quer importá-los?'; $('imp-modal').classList.remove('hidden'); }catch(ex){ toast('Não foi possível ler o arquivo: '+ex.message); } });
async function doImport(modo){ const items=importBatch||[]; $('imp-modal').classList.add('hidden'); if(!items.length) return; let n=0, s=0;
  if(modo==='replace'){ await dbClear(); }
  const existentes=new Set((await dbAll()).map(w=>w.id));
  for(const w of items){ const existe=existentes.has(w.id); if(modo==='new' && existe){ s++; continue; } logEntry(w, existe?'substituído por importação':'importado', 'arquivo: '+(modo==='replace'?'substituição total':modo)); w.actualizado_en=new Date().toISOString(); await dbPut(w); n++; }
  importBatch=null; toast(n+' importado(s)'+(s?', '+s+' omitido(s)':'')); await recomputarEstado(); renderHome(); }
$('imp-merge').addEventListener('click',()=>doImport('merge')); $('imp-new').addEventListener('click',()=>doImport('new')); $('imp-replace').addEventListener('click',()=>doImport('replace')); $('imp-cancel').addEventListener('click',()=>{ importBatch=null; $('imp-modal').classList.add('hidden'); });

/* ---------- cópia de segurança na nuvem (rascunhos, registros não publicados e edições em curso) ---------- */
function dispositivoId(){ try{ let d=localStorage.getItem('itavera.dispositivo'); if(!d){ d=uuid(); localStorage.setItem('itavera.dispositivo',d); } return d; }catch(e){ return 'sem-id'; } }
let subidaT=null, subiendo=false;
let subidaQuando=0; function programarSubida(ms){ ms=ms==null?10000:ms; const q=Date.now()+ms; if(subidaT && subidaQuando<=q) return; clearTimeout(subidaT); subidaQuando=q; subidaT=setTimeout(()=>{ subidaT=null; subirRespaldos(); }, ms); } // não se reinicia a cada letra: sobe no máximo 10 s depois da primeira mudança
function necesitaRespaldo(w){ return !!(w && w.nube && w.nube.pendiente && (w.estado!=='enviado' || w.edicion)); }
function paraNube(w){ const o=Object.assign({}, w); delete o.clave; if(o.borrador_db){ o.borrador_db=Object.assign({}, o.borrador_db); delete o.borrador_db.clave; delete o.borrador_db.registro; } return JSON.parse(JSON.stringify(o)); }
async function subirRespaldos(){ if(!SESSAO) return;   // v1.5: sem login não sobe nada
  if(subiendo || !cfg.endpoint || !navigator.onLine) return; subiendo=true;
  try{ const lista=(await dbAll()).filter(necesitaRespaldo);
    for(const w of lista){ const marca=w.guardado_en||w.actualizado_en||''; const b=w.borrador||{}; const r=w.registro||{};
      const body={tipo:'respaldo', id:w.id, estancia:ESTANCIA, tipo_evento:r.tipo_evento||b.tipo||'', estado_local:w.estado, edicion:!!w.edicion, version:w.version||0, respondente:r.respondente||b.respondente||'', actualizado_en:marca, dispositivo:dispositivoId(), app_version:APP_VERSION, publicar:!!w.publicar, repetido:w.repetido?'1':'', wrapper:paraNube(w)};
      try{ const res=await fetch(cfg.endpoint,{method:'POST', body:api(body), redirect:'follow'}); const txt=await res.text(); let j={}; try{ j=JSON.parse(txt); }catch(e){} if(!res.ok||j.ok===false) throw new Error(j.error||('HTTP '+res.status));
        await enCola(async()=>{ const w2=await dbGet(w.id); if(!w2) return; const igual=(w2.guardado_en||w2.actualizado_en||'')===marca; w2.nube=Object.assign({}, w2.nube||{}, {pendiente:!igual, subido_en:new Date().toISOString(), error:null}); await dbPut(w2); });
      }catch(e){ console.warn('cópia na nuvem', w.id, e); try{ await enCola(async()=>{ const w2=await dbGet(w.id); if(w2&&w2.nube){ w2.nube.error=new Date().toISOString(); await dbPut(w2); } }); }catch(x){} } }
  } finally{ subiendo=false; if(formActivo()) pintarAutosave(); }
}
function listaBorrar(){ try{ return JSON.parse(localStorage.getItem('itavera.borrar_nube')||'[]'); }catch(e){ return []; } }
function guardarListaBorrar(l){ try{ localStorage.setItem('itavera.borrar_nube', JSON.stringify(l)); }catch(e){} }
function borrarNube(id){ const l=listaBorrar(); if(!l.includes(id)){ l.push(id); guardarListaBorrar(l); } procesarBorradosNube(); }
async function procesarBorradosNube(){ if(!SESSAO || !navigator.onLine || !cfg.endpoint) return; for(const id of listaBorrar()){ try{ const res=await fetch(cfg.endpoint,{method:'POST', body:api({tipo:'borrar_respaldo', id}), redirect:'follow'}); const txt=await res.text(); let j={}; try{ j=JSON.parse(txt); }catch(e){} if(res.ok && j.ok!==false) guardarListaBorrar(listaBorrar().filter(x=>x!==id)); }catch(e){} } }
setInterval(autoGuardar, 2000);
document.addEventListener('visibilitychange',()=>{ if(document.visibilityState==='hidden'){ autoGuardar(); programarSubida(1500); } });
window.addEventListener('pagehide',()=>{ autoGuardar(); });
['input','change','click'].forEach(ev=>document.addEventListener(ev,e=>{ const t=e.target; if(formActivo() && t && t.closest && (t.closest('#scr-form')||t.closest('#mapa-modal'))) dirty=true; }, true));
window.addEventListener('online',()=>{ if(formActivo()) pintarAutosave(); }); window.addEventListener('offline',()=>{ if(formActivo()) pintarAutosave(); });

/* ---------- recuperar registros da nuvem (depois de reinstalar o app ou em outro telefone) ---------- */
let nubePlan=null, nubeCtx=null;
function nubeMsg(txt, cls){ const m=$('nube-msg'); m.className='msg'+(cls?' '+cls:''); m.textContent=txt; m.classList.remove('hidden'); }
function abrirNube(){ $('nube-msg').classList.add('hidden'); $('nube-prog').classList.add('hidden'); nubePlan=null; nubeCtx=null; $('nube-ok').textContent='Buscar'; $('nube-ok').disabled=false; $('nube-cancel').disabled=false; $('nube-modal').classList.remove('hidden'); }
$('nube-periodo').addEventListener('input',()=>{ if(nubePlan){ nubePlan=null; $('nube-ok').textContent='Buscar'; } });
$('nube-cancel').addEventListener('click',()=>{ $('nube-modal').classList.add('hidden'); renderHome(); });
$('btn-nube').addEventListener('click',abrirNube); $('btn-nube-cfg').addEventListener('click',abrirNube);
function wrapperDesdeNube(it, sinLog){ const ahora=new Date().toISOString(); const c=it.contenido||{};
  if(it.fuente==='respaldo' && c.sessao){ return {sessao:true, restaurada:restaurarSessao(c)}; }
  if(it.fuente==='respaldo'){ const w=c; w.historial=w.historial||[]; w.nube={pendiente:false, subido_en:it.actualizado_en||ahora}; if(!sinLog) logEntry(w,'recuperado da nuvem','cópia de segurança'); return w; }
  const r=Object.assign({}, c); const hist=r.historial||[]; delete r.historial; delete r.estado_local;
  const w={id:r.id, creado_en:r.creado_en, actualizado_en:ahora, estado:'enviado', publicar:true, envios:[{canal:'servidor', fecha:it.recibido_en||ahora, detalle:'recuperado', version:r.version||1}], historial:hist, version:r.version||1, registro:r, nube:{pendiente:false}};
  if(!sinLog) logEntry(w,'recuperado da nuvem','registro publicado no banco de dados'); return w; }
$('nube-ok').addEventListener('click',async()=>{
  if(nubePlan){ return ejecutarRecuperacion(); }
  const est=ESTANCIA;
  if(!navigator.onLine || !cfg.endpoint){ nubeMsg('Sem conexão (ou sem servidor configurado): para trazer os registros da nuvem é preciso sinal.','warn'); return; }
  $('nube-modal').classList.add('hidden'); const clave=await pedirClave(est, {titulo:'Recuperar da nuvem'}); $('nube-modal').classList.remove('hidden'); if(clave===null) return;
  const dias=parseInt($('nube-periodo').value,10); let desde=''; if(dias>0){ const d=new Date(Date.now()-dias*86400000); desde=d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate()); }
  $('nube-ok').disabled=true; nubeMsg('Buscando na nuvem…');
  try{ const res=await fetch(cfg.endpoint,{method:'POST', body:api({tipo:'recuperar', clave, estancia:est, desde}), redirect:'follow'}); const txt=await res.text(); let j={}; try{ j=JSON.parse(txt); }catch(e){} if(!res.ok||j.ok===false) throw new Error(j.error||('HTTP '+res.status));
    const locales=new Map((await dbAll()).map(w=>[w.id,w])); const porId=new Map();
    (j.registros||[]).forEach(x=>porId.set(x.id,{id:x.id, fuente:'registro', version:Number(x.version)||1, item:x}));
    const sess=(j.respaldos||[]).filter(x=>/^sessao_/.test(x.tipo_evento||'')).sort((a,b)=>String(b.actualizado_en||'').localeCompare(String(a.actualizado_en||''))); const sessPlan=[]; sess.forEach(x=>{ const mod=String(x.tipo_evento).slice(7); if(SESSOES[mod] && !SESSOES[mod].ler() && !sessPlan.some(c=>c.mod===mod)) sessPlan.push({id:x.id, fuente:'respaldo', version:0, item:x, mod}); }); j.respaldos=(j.respaldos||[]).filter(x=>!/^sessao_/.test(x.tipo_evento||''));
    (j.respaldos||[]).forEach(x=>{ const p=porId.get(x.id); if(!p || (Number(x.version)||0)>=p.version) porId.set(x.id,{id:x.id, fuente:'respaldo', version:Number(x.version)||0, item:x}); });
    const plan=[]; let ya=0;
    porId.forEach(c=>{ const l=locales.get(c.id); if(l){ const lv=Number(l.version)||0; const masNuevo = c.version>lv || (c.version===lv && c.fuente==='respaldo' && String(c.item.actualizado_en||'')>String(l.guardado_en||l.actualizado_en||'')); if(!masNuevo){ ya++; return; } } plan.push(c); });
    sessPlan.forEach(c=>plan.push(c)); const nr=(j.registros||[]).length, nb=(j.respaldos||[]).length+sessPlan.length;
    nubeCtx={clave, estancia:est};
    if(!nr && !nb){ nubeMsg('Não há nada na nuvem nesse período.','warn'); $('nube-ok').disabled=false; return; }
    const det='Na nuvem há '+nr+(nr===1?' registro publicado':' registros publicados')+' e '+nb+(nb===1?' cópia de rascunho ou registro não publicado':' cópias de rascunhos ou registros não publicados')+'. '+(ya?ya+(ya===1?' já está':' já estão')+' neste telefone. ':'');
    if(!plan.length){ nubeMsg(det+'Não falta nada: tudo está neste telefone.','ok'); $('nube-ok').disabled=false; return; }
    nubePlan=plan; nubeMsg(det+'Vão ser trazidos '+plan.length+'.','ok'); $('nube-ok').textContent='☁ Recuperar '+plan.length; $('nube-ok').disabled=false;
  }catch(e){ nubeMsg('Não foi possível consultar a nuvem: '+(e.message||e),'bad'); $('nube-ok').disabled=false; }
});
async function ejecutarRecuperacion(){ const plan=nubePlan||[]; if(!plan.length||!nubeCtx) return; $('nube-ok').disabled=true; $('nube-cancel').disabled=true; const prog=$('nube-prog'); prog.classList.remove('hidden'); const bar=prog.querySelector('i'); let hechos=0, fallas=0;
  for(let i=0;i<plan.length;i+=3){ const lote=plan.slice(i,i+3); nubeMsg('Trazendo '+Math.min(i+lote.length,plan.length)+' de '+plan.length+'… (com fotos pode demorar)');
    try{ const res=await fetch(cfg.endpoint,{method:'POST', body:api({tipo:'recuperar_items', clave:nubeCtx.clave, estancia:nubeCtx.estancia, items:lote.map(c=>({id:c.id, fuente:c.fuente}))}), redirect:'follow'}); const txt=await res.text(); let j={}; try{ j=JSON.parse(txt); }catch(e){} if(!res.ok||j.ok===false) throw new Error(j.error||('HTTP '+res.status));
      for(const it of (j.items||[])){ try{ if(!it.contenido){ fallas++; continue; } const w=wrapperDesdeNube(it); if(w.sessao){ if(w.restaurada) hechos++; continue; } if(!w.id){ fallas++; continue; } await enCola(()=>dbPut(w)); hechos++; }catch(e){ fallas++; } }
      fallas += lote.length - (j.items||[]).length;
    }catch(e){ fallas+=lote.length; console.warn('recuperar',e); }
    bar.style.width=Math.round(Math.min(i+lote.length,plan.length)/plan.length*100)+'%'; }
  nubePlan=null; $('nube-cancel').disabled=false; $('nube-ok').disabled=false; $('nube-ok').textContent='Buscar';
  nubeMsg('Pronto: '+hechos+(hechos===1?' registro recuperado':' registros recuperados')+(fallas?' · '+fallas+' não puderam ser trazidos (tente de novo com melhor sinal)':'')+'.', fallas?'warn':'ok');
  await recomputarEstado(); renderHome(); syncPendientes(); }

/* ---------- ajudas longas dobradas: a tela fica mais limpa e a explicação está a um toque ---------- */
(function plegarAyudas(){ document.querySelectorAll('#scr-form .hint, #scr-form .msg').forEach(e=>{ if(e.id || e.closest('details') || e.closest('#camiones-list,#cotas-list,#inc-list') || e.classList.contains('warn') || e.classList.contains('bad') || e.classList.contains('hidden')) return; if(e.textContent.trim().length<90) return;
  const d=document.createElement('details'); d.className='ayuda'; const s=document.createElement('summary'); s.textContent='ⓘ Ajuda'; e.parentNode.insertBefore(d, e); d.appendChild(s); d.appendChild(e); }); })();

/* ---------- navegação do formulário ---------- */
$('btn-new').addEventListener('click',()=>{ resetForm(); show('scr-form'); });
$('btn-config').addEventListener('click',async()=>{ if($('scr-home').classList.contains('active')) { openConfig(); return; } if(formActivo() && dirty && !autoOff){ await enCola(()=>saveDraft(true)).catch(()=>{}); } renderHome(); show('scr-home'); });
/* "Sair": salva no telefone e, com a senha, também vai ao banco marcado como RASCUNHO com a lista do que falta */
const claveBorr={};
function registroBorrador(){ const r=buildRecord(); r.borrador=true; r.estado_registro='borrador';
  const falt=[]; try{ validate1().forEach(x=>falt.push(x)); }catch(e){} try{ validate2().forEach(x=>falt.push(x)); }catch(e){} try{ if(usaBalanza(tipo)) validate3().forEach(x=>{ if(!/^Explique por que não foi completado/.test(x)) falt.push(x); }); }catch(e){}
  r.faltantes=[...new Set(falt)].map(x=>({ item:x.replace(/\.$/,''), justificacion:null })); r.version=0; return r; }
async function enviarBorradorBD(id){ const w=await dbGet(id); if(!w || !w.borrador_db || !w.borrador_db.pendiente || !w.borrador_db.registro) return false; if(!navigator.onLine || !cfg.endpoint) return false;
  const r=w.borrador_db.registro; r.historial=w.historial||[];
  try{ const res=await fetch(cfg.endpoint,{method:'POST', body:api({ tipo:'registro', borrador:true, clave:w.borrador_db.clave, registro:r, destinatario:cfg.mail, nombre_json:'rascunho_'+r.fecha_evento+'_'+r.tipo_evento+'_'+r.id.slice(0,8)+'.json' }), redirect:'follow'}); const txt=await res.text(); let j={}; try{ j=JSON.parse(txt); }catch(e){} if(!res.ok || j.ok===false) throw Object.assign(new Error(j.error||('HTTP '+res.status)),{servidor:!!j.error});
    await enCola(async()=>{ const w2=await dbGet(id); if(!w2) return; w2.borrador_db={ pendiente:false, enviado_en:new Date().toISOString(), faltan:(r.faltantes||[]).length, mensaje:j.mensaje||'' }; logEntry(w2,'rascunho enviado ao banco de dados', (r.faltantes||[]).length+' dados por completar'); await dbPut(w2); }); return true; }
  catch(e){ if(e.servidor){ await enCola(async()=>{ const w2=await dbGet(id); if(!w2||!w2.borrador_db) return; w2.borrador_db.pendiente=false; w2.borrador_db.error=String(e.message||e); delete w2.borrador_db.registro; delete w2.borrador_db.clave; logEntry(w2,'rascunho recusado pelo servidor', String(e.message||e)); await dbPut(w2); }); delete claveBorr[id]; toast('O banco de dados recusou o rascunho: '+(e.message||e)); } return false; } }
$('ab-draft').addEventListener('click',async()=>{ let ok=false; try{ ok=await enCola(()=>saveDraft(true)); }catch(e){ toast('Não foi possível salvar: '+e.message); return; }
  const prev=await dbGet(formId).catch(()=>null);
  if(ok && prev && prev.estado==='borrador' && tipo && cfg.endpoint){
    let clave=claveBorr[formId]; if(!clave){ clave=await pedirClave(ESTANCIA, {titulo:'Rascunho ao banco de dados'}); }
    if(clave){ claveBorr[formId]=clave; let r=null; try{ r=registroBorrador(); }catch(e){ console.warn('rascunho',e); }
      if(r){ await enCola(async()=>{ const w=await dbGet(formId); if(!w) return; w.borrador_db={ pendiente:true, clave, registro:r, pedido_en:new Date().toISOString() }; logEntry(w,'rascunho autorizado para o banco de dados'); await dbPut(w); });
        renderHome(); show('scr-home');
        if(navigator.onLine){ toast('Enviando o rascunho ao banco de dados…'); const env=await enviarBorradorBD(formId); toast(env?'Rascunho no banco de dados ('+r.faltantes.length+(r.faltantes.length===1?' dado por completar).':' dados por completar).'):'Salvo no telefone: o rascunho vai ao banco quando houver sinal.'); }
        else toast('Sem sinal: salvo no telefone; o rascunho vai ao banco quando houver sinal.');
        renderHome(); return; } }
    else { renderHome(); show('scr-home'); toast('Salvo só no telefone (sem senha não vai ao banco).'); return; } }
  renderHome(); show('scr-home'); if(ok) toast('Salvo. Continue depois tocando nele na lista.'); });
$('ab-back').addEventListener('click',async()=>{ if(step===1){ if(dirty){ const ok=await enCola(()=>saveDraft(true)).catch(()=>false); if(ok) toast('Salvo. Continue depois tocando nele na lista.'); } renderHome(); show('scr-home'); return; } if(step===4) step = calcInconformidades().length ? 3 : 2; else step--; renderStep(); });
$('ab-next').addEventListener('click',async()=>{
  if(step===1){ const e=validate1(); showErr('err1',e); if(e.length) return; step=2; renderStep(); enCola(()=>saveDraft(true)); return; }
  if(step===2){ const e=validate2(); const sp=separarErrores(e);
    if(sp.bloq.length){ showErr('err2',e); return; }
    if(sp.falt.length){ const firma=sp.falt.join('|'); if(avisoFaltas!==firma){ avisoFaltas=firma; showErr('err2', sp.falt.concat(['<b>Se não puder completar agora, toque “Continuar” de novo e explique cada um na página seguinte (inconformidades).</b>'])); return; } }
    $('err2').classList.add('hidden'); step = calcInconformidades().length ? 3 : 4; renderStep(); enCola(()=>saveDraft(true)); return; }
  if(step===3){ const e=validate3(); showErr('err3',e); if(e.length) return; step=4; renderStep(); enCola(()=>saveDraft(true)); return; }
  if(!SESSAO){ const ok=await exigirLogin('Para salvar o registro, entre com o seu código pessoal. Até lá ele fica como rascunho neste telefone.'); if(!ok){ toast('Ficou como rascunho neste telefone.'); return; } }
  if(!pode(tipo)){ toast(SESSAO.nome+' não tem acesso a '+(TIPO_LABEL[tipo]||tipo)+'. Fale com o Lucas.'); return; }
  pintarRespondentes();
  autoOff=true; await colaGuardado;
  const r=buildRecord(); r.respondente=SESSAO.nome; r.usuario=SESSAO.usuario; const prev=await dbGet(r.id);
  let w;
  if(editing){ w=Object.assign({}, prev||editing); delete w.edicion; const cambios=diffRecords(editing.registro, r); w.registro=r; w.version=r.version; w.estado='pendiente'; w.publicar=false; w.clave=null; w.actualizado_en=new Date().toISOString(); logEntry(w,'editado', cambios.length?('mudou: '+cambios.join(', ')):'sem mudanças de conteúdo'); }
  else { w={id:r.id, creado_en:r.creado_en, actualizado_en:new Date().toISOString(), estado:'pendiente', publicar:false, envios:[], historial:(prev&&prev.historial)||[], version:1, registro:r}; delete w.borrador; logEntry(w,'criado'); }
  w.guardado_en=new Date().toISOString(); w.nube={pendiente:true};
  // v1.7: salvar já manda ao banco de dados (antes era preciso tocar «Salvar no banco de dados» na tela seguinte, e muitos registros ficavam só no telefone)
  w.publicar=true; w.clave=SESSAO.token; w.autorizado_en=w.guardado_en; logEntry(w,'autorizado para publicar','ao salvar');
  $('ab-next').disabled=true;
  try{ await enCola(()=>dbPut(w)); }catch(e){ toast('Não foi possível salvar: '+e.message); $('ab-next').disabled=false; autoOff=false; return; }
  programarSubida(3000);
  $('ab-next').disabled=false; dirty=false;
  cfg.respondente=respondenteValue(); saveCfg();
  if(r.tipo_evento==='reprodutivo' && r.datos.touros) recordarTouros(r.datos.touros);
  if(r.tipo_evento==='transf_pasto'){ asegurarLote(r.datos.lote, r.datos.pasto_destino); asegurarPasto(r.datos.pasto_origen); asegurarPasto(r.datos.pasto_destino); }
  if(r.tipo_evento==='transf_lote'){ asegurarLote(r.datos.lote_destino); asegurarLote(r.datos.lote_origen); }
  if(r.lote_controlpasto && !['transf_pasto','transf_lote'].includes(r.tipo_evento)) asegurarLote(r.lote_controlpasto, r.piquete||''); if(r.piquete) asegurarPasto(r.piquete);
  if(!editing && navigator.geolocation){ navigator.geolocation.getCurrentPosition(async p=>{ try{ const w2=await dbGet(r.id); if(w2&&w2.registro){ w2.registro.geo={lat:+p.coords.latitude.toFixed(6), lon:+p.coords.longitude.toFixed(6), precision_m:Math.round(p.coords.accuracy)}; await dbPut(w2); if(doneW && doneW.id===r.id) doneW=w2; } }catch(e){} }, ()=>{}, {timeout:8000, maximumAge:60000}); }
  editing=null; await recomputarEstado(); await openDone(w); renderHome();
  publicarBD(w, doneFiles);   // envia agora; sem sinal fica na fila e vai sozinho quando voltar a conexão
});
document.querySelectorAll('#tiles .tile').forEach(t=>t.addEventListener('click',()=>setTipo(t.dataset.tipo)));
['seg-proveniencia','seg-medic-modo','seg-raza','seg-sexo'].forEach(id=>$(id).querySelectorAll('button').forEach(b=>b.addEventListener('click',()=>{ const seg=$(id); setSeg(seg,b.dataset.v); dirty=true; if(id==='seg-proveniencia'){ provManual=true; renderCamiones(); } if(id==='seg-medic-modo' && step===2) renderGroups(); })));

/* ---------- configuração ---------- */
function openConfig(){ fillSelect($('c-respondente'), RESPONDENTES, '— Sem registrador habitual —'); $('c-respondente').value=cfg.respondente||''; $('c-tema').value=cfg.tema||'escuro'; $('c-mail').value=cfg.mail||DEFAULT_MAIL; $('c-endpoint').value=cfg.endpoint||DEFAULT_ENDPOINT; $('c-msg').classList.add('hidden'); $('c-version').textContent=APP_VERSION; renderBaseInfo(); renderCadastros(); show('scr-config'); }
function saveConfigFromForm(){ const rAnt=cfg.respondente; cfg.respondente=$('c-respondente').value; cfg.tema=$('c-tema').value||'escuro'; aplicarTema(); if(rAnt!==cfg.respondente) SEGS_RESP.forEach(id=>{ const sg=$(id); if(sg) setSeg(sg, RESPONDENTES.includes(cfg.respondente)?cfg.respondente:''); });
  const m=$('c-mail').value.trim(), ep=$('c-endpoint').value.trim(); cfg.mail=m||DEFAULT_MAIL; cfg.mail_custom = cfg.mail!==DEFAULT_MAIL; cfg.endpoint=ep||DEFAULT_ENDPOINT; cfg.endpoint_custom = cfg.endpoint!==DEFAULT_ENDPOINT; saveCfg(); }
['c-respondente','c-tema','c-mail','c-endpoint'].forEach(id=>$(id).addEventListener('change',()=>{ saveConfigFromForm(); toast('Configuração salva'); }));
$('btn-reset-server').addEventListener('click',()=>{ $('c-mail').value=DEFAULT_MAIL; $('c-endpoint').value=DEFAULT_ENDPOINT; saveConfigFromForm(); toast('Servidor e e-mail restabelecidos'); });
$('btn-test-endpoint').addEventListener('click',async()=>{ saveConfigFromForm(); const m=$('c-msg'); m.classList.remove('hidden'); m.className='msg'; m.textContent='Testando…'; if(!cfg.endpoint){ m.className='msg bad'; m.textContent='Cole a URL do servidor (Apps Script publicado) antes de testar.'; return; } try{ const res=await fetch(cfg.endpoint,{method:'POST', body:api({tipo:'ping'}),redirect:'follow'}); const t=await res.text(); let j={}; try{j=JSON.parse(t);}catch(e){} if(res.ok && j.ok){ m.className='msg ok'; m.textContent='Conexão correta'+(j.mensaje?': '+j.mensaje:'.'); syncPendientes(); } else throw new Error(j.error||('HTTP '+res.status)); }catch(e){ m.className='msg bad'; m.textContent='Não responde: '+e.message; } });
function renderBaseInfo(){ const n=BASE.animais.length, nv=BASE.animais.filter(esVaca).length, nb=BASE.animais.filter(esBezerro).length; const novos=Object.values(BASE_LOCAL.animais||{}).filter(x=>x.novo).length; $('c-base-info').textContent='Base '+(BASE.servidor?'do servidor':'embutida no app')+' · '+(BASE.gerado_em||'')+' · '+n+' animais ('+nv+' vacas/novilhas, '+nb+' bezerros ao pé, '+(n-nv-nb)+' recria/touros) · '+lotesTodos().length+' lotes · '+pastosTodos().length+' pastos'+(novos?' · '+novos+' animais novos criados neste telefone':''); }
$('btn-base-atualizar').addEventListener('click',async()=>{ if(!navigator.onLine||!cfg.endpoint){ toast('Sem sinal ou sem servidor configurado.'); return; } toast('Baixando a base do servidor…'); try{ await baixarBaseServidor(false); renderBaseInfo(); renderCadastros(); }catch(e){ toast('Não foi possível baixar a base: '+(e.message||e)); } });
$('btn-base-semente').addEventListener('click',async()=>{ if(!confirm('Voltar à base embutida no app? As correções de lotes/pastos feitas neste telefone se mantêm.')) return; await basePut('base', null); await cargarBase(); await recomputarEstado(); renderBaseInfo(); renderCadastros(); toast('Base embutida restaurada.'); });
function renderCadastros(){
  const cl=$('c-lotes'); cl.innerHTML=''; cl.appendChild(el('div','tiles-title','Lotes'));
  lotesTodos().sort((a,b)=>a.nome.localeCompare(b.nome)).forEach(l=>{ const row=document.createElement('div'); row.className='lote-row'; row.innerHTML='<input type="text" data-nome readonly><input type="text" data-pasto placeholder="pasto"><span class="hint" style="white-space:nowrap"></span><button class="btn small danger" type="button" title="Apagar lote">✕</button>';
    row.querySelector('[data-nome]').value=l.nome; const ip=row.querySelector('[data-pasto]'); ip.value=l.pasto||''; row.querySelector('.hint').textContent=contagemLote(l)?cabContagem(l)+' cab. (contagem) · '+cabecasLote(l.nome)+' ident.':cabecasLote(l.nome)+' cab.'; ip.addEventListener('change',()=>{ setLotePasto(l.nome, ip.value.trim()); if(ip.value.trim()) asegurarPasto(ip.value.trim()); toast('Lote '+l.nome+' → pasto '+(ip.value.trim()||'—')); renderCadastros(); });
    row.querySelector('button').addEventListener('click',()=>{ if(cabecasLote(l.nome)){ toast('O lote tem animais: mova-os antes (auditoria ou transferência).'); return; } if(!confirm('Apagar o lote '+l.nome+'?')) return; const i=BASE_LOCAL.lotes.findIndex(x=>x.nome===l.nome); if(i>=0) BASE_LOCAL.lotes.splice(i,1); BASE_LOCAL.lotes.push({nome:l.nome, apagado:true}); guardarBaseLocal(); renderCadastros(); });
    cl.appendChild(row); });
  const cp=$('c-pastos'); cp.innerHTML=''; cp.appendChild(el('div','tiles-title','Pastos (hectares para a lotação)'));
  pastosTodos().sort((a,b)=>a.nome.localeCompare(b.nome)).forEach(p=>{ const row=document.createElement('div'); row.className='lote-row'; row.innerHTML='<input type="text" data-nome readonly><input type="number" class="n" data-ha inputmode="decimal" step="0.1" min="0" placeholder="ha"><span class="hint" style="white-space:nowrap"></span>';
    row.querySelector('[data-nome]').value=p.nome; const ih=row.querySelector('[data-ha]'); ih.value=p.ha||''; row.querySelector('.hint').textContent=(p.cat?p.cat+' · ':'')+(lotesTodos().filter(l=>l.pasto===p.nome).map(l=>l.nome).join(', ')||'sem lotes'); ih.addEventListener('change',()=>{ asegurarPasto(p.nome, Number(ih.value)||null); toast('Pasto '+p.nome+': '+(ih.value||'—')+' ha'); });
    cp.appendChild(row); });
}
$('btn-c-add-lote').addEventListener('click',()=>abrirLoteModal(null, (nome,pasto)=>{ asegurarLote(nome,pasto); if(pasto) asegurarPasto(pasto); renderCadastros(); toast('Lote '+nome+' criado'); }));
$('btn-c-add-pasto').addEventListener('click',()=>{ const n=prompt('Nome do pasto:'); if(!n||!n.trim()) return; const ha=prompt('Hectares (opcional):'); asegurarPasto(n.trim(), Number(ha)||null); renderCadastros(); toast('Pasto '+n.trim()+' criado'); });
let lmCb=null;
function abrirLoteModal(titulo, cb){ lmCb=cb; $('lote-modal-titulo').textContent=titulo||'Novo lote'; $('lm-nome').value=''; $('lm-pasto').value=''; $('lote-modal').classList.remove('hidden'); setTimeout(()=>$('lm-nome').focus(),50); }
pastoAyuda($('lm-pasto'), $('lm-pasto-sugs'));
$('lm-cancel').addEventListener('click',()=>{ $('lote-modal').classList.add('hidden'); lmCb=null; });
$('lm-ok').addEventListener('click',()=>{ const n=$('lm-nome').value.trim(); if(!n){ toast('Escreva o nome do lote.'); return; } const p=$('lm-pasto').value.trim(); $('lote-modal').classList.add('hidden'); const cb=lmCb; lmCb=null; if(cb) cb(n,p); });
