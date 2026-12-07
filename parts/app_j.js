/* =====================================================================================
   MEDICAMENTOS POR ENFERMIDADE
   Primeiro a enfermidade, depois o peso estimado: o app sugere os produtos e calcula a dose pelo peso
   (dose variável = ml por kg × peso; dose fixa = como está no protocolo). Fontes:
   - "Protocolo recria" de 15/05/26 (PROTOCOLO.RECRIA.15maio26.pdf)
   - "Orientações técnicas para tratamento das principais enfermidades dos bovinos" (folhas fotografadas)
   Itens marcados "opcional" vêm desmarcados (alternativas ou condicionais: "OU", "se…", "após 24 h").
   ===================================================================================== */
const IM='Intramuscular', SC='Subcutâneo', VO='Oral', DU='Dose única';
const PROTOCOLOS = [
  { grupo:'Recria · protocolo 15/05/26', itens:[
    { id:'neumonia', nome:'Pneumonia', meds:[ {p:'Roflin', ml:2, kg:15, via:SC, dias:DU}, {p:'Flumax', ml:2, kg:45, via:IM, dias:DU} ] },
    { id:'casco_ligeira', nome:'Casco ligeira', nota:'Com lesão: fazer limpeza.', meds:[ {p:'Macrosyn', ml:1, kg:40, via:IM, dias:DU}, {p:'Azium ou Cortvet', fixo:10, un:'ml', via:IM, dias:DU} ] },
    { id:'casco_severa', nome:'Casco severa', nota:'Fazer casqueamento.', meds:[ {p:'Macrosyn', ml:1, kg:40, via:SC, dias:DU}, {p:'Azium ou Cortvet', fixo:20, un:'ml', via:IM, dias:DU} ] },
    { id:'diarreia_recria', nome:'Diarreia (recria)', meds:[ {p:'Bio-Bac', fixo:1, un:'un.', unTxt:'bisnaga', via:VO, dias:'2 doses, 48 h de intervalo'}, {p:'Clamoxyl LA', ml:1, kg:10, via:IM, dias:'2 doses, 48 h de intervalo'} ] },
    { id:'timpanismo', nome:'Timpanismo', meds:[ {p:'Blo-Trol', fixo:75, un:'ml', via:VO, dias:DU} ] },
    { id:'tristeza_recria', nome:'Tristeza parasitária (recria)', meds:[ {p:'Terramicina', ml:1, kg:10, via:IM, dias:DU}, {p:'Ganaseg', ml:1, kg:20, via:IM, dias:DU}, {p:'Catosal B12', fixo:25, un:'ml', via:'Endovenosa / intramuscular', dias:DU}, {p:'Mercepton ou Hepatoxan', fixo:40, un:'ml', via:IM, dias:DU} ] },
    { id:'lesao', nome:'Lesão', meds:[ {p:'Agrovet Plus', ml:1, kg:20, via:IM, dias:'2 doses, 48 h de intervalo'}, {p:'Flumax', ml:2, kg:45, via:IM, dias:DU} ] },
    { id:'polioencefalo', nome:'Polioencefalomalácia', meds:[ {p:'Azium ou Cortvet', fixo:30, un:'ml', via:IM, dias:DU}, {p:'Monovin B1', fixo:60, un:'ml', via:IM, dias:DU} ] },
    { id:'intoxicacao', nome:'Intoxicação', meds:[ {p:'Mercepton ou Hepatoxan', fixo:100, un:'ml', via:IM, dias:DU}, {p:'Azium ou Cortvet', fixo:20, un:'ml', via:IM, dias:DU} ] },
    { id:'requeima', nome:'Requeima', meds:[ {p:'Mercepton ou Hepatoxan', fixo:100, un:'ml', via:IM, dias:DU}, {p:'Azium ou Cortvet', fixo:20, un:'ml', via:IM, dias:DU}, {p:'Agrovet Plus', ml:1, kg:20, via:IM, dias:'2 doses, 48 h de intervalo', cond:'Se houver descamação da pele', opcional:true} ] },
    { id:'cerato_ligeira', nome:'Ceratoconjuntivite (ligeira)', meds:[ {p:'Terracotril', fixo:1, un:'un.', unTxt:'aplicação', via:'Spray'} ] },
    { id:'cerato_severa', nome:'Ceratoconjuntivite (severa)', meds:[ {p:'Terracotril', fixo:1, un:'un.', unTxt:'aplicação', via:'Spray'}, {p:'Terramicina', ml:1, kg:10, via:IM, dias:DU} ] },
  ]},
  { grupo:'Bezerros e vacas · orientações técnicas', itens:[
    { id:'nascimento', nome:'Nascimento (preventivo do bezerro)', nota:'Cura do umbigo: cortar com tesoura.', meds:[ {p:'Dectomax (doramectina)', fixo:1, un:'ml', via:IM}, {p:'Terramicina', fixo:3.5, un:'ml', via:IM}, {p:'Kinetomax (enrofloxacina)', ml:3, kg:40, via:'Todas as vias', dias:DU, cond:'Só se o umbigo estiver inchado — nesse caso NÃO aplicar Terramicina', opcional:true}, {p:'Umbicura (dentro e fora) e Lepicid (fora)', fixo:1, un:'un.', unTxt:'cura do umbigo', via:'Tópico'}, {p:'Baycox', fixo:10, un:'ml', via:VO, dias:'Preventivo no nascimento'} ] },
    { id:'colibacilose', nome:'Colibacilose ("curso branco")', meds:[ {p:'Flumax (flunixin meglumine)', ml:2, kg:45, via:IM, dias:'Anti-inflamatório (1 ml/45 kg por 3 dias)'}, {p:'Kinetomax (enrofloxacina)', ml:3, kg:40, via:'Todas as vias', dias:DU}, {p:'Soro fisiológico', fixo:1, un:'L', via:'Na veia', cond:'Dependendo da gravidade', opcional:true}, {p:'Glutellac', fixo:50, un:'ml', unTxt:'1 frasco em 2 L de água', via:VO, cond:'Ou, em vez do soro na veia', opcional:true}, {p:'Soro caseiro', via:VO, cond:'Ou soro caseiro via oral', opcional:true, semDose:true} ] },
    { id:'salmonelose', nome:'Salmonelose ("curso preto ou cinza")', meds:[ {p:'Flumax (flunixin meglumine)', ml:2, kg:45, via:IM}, {p:'Borgal', ml:1, kg:17, via:IM, dias:'Dose única (3 ml para 50 kg)'}, {p:'Glutellac', fixo:50, un:'ml', unTxt:'1 frasco em 2 L de água', via:VO}, {p:'Baycox', ml:1, kg:10, via:VO} ] },
    { id:'babesiose', nome:'Babesiose ("tristeza parasitária")', meds:[ {p:'Kinetomax (enrofloxacina)', ml:3, kg:40, via:'Todas as vias', dias:DU}, {p:'Ganaseg', ml:1, kg:20, via:IM, dias:'1 dose; repetir após 2 ou 3 dias se não melhorar'}, {p:'Catosal B12', fixo:10, un:'ml', via:'IM, subcutâneo ou veia'}, {p:'Glutellac', fixo:50, un:'ml', unTxt:'1 frasco em 2 L de água', via:VO} ] },
    { id:'onfaloflebite', nome:'Onfaloflebite (umbigo inchado) e caruara', meds:[ {p:'Kinetomax (enrofloxacina)', ml:3, kg:40, via:'Todas as vias', dias:DU}, {p:'Banamine', ml:2, kg:45, via:IM, dias:DU} ] },
    { id:'dermatofilose', nome:'Dermatofilose (mela ou chorona)', meds:[ {p:'Estreptomicina', ml:2, kg:25, via:IM, cond:'Primeira eleição'}, {p:'Agrovet Plus', ml:1, kg:10, via:IM, dias:'3 a 5 dias', cond:'Segunda opção (no lugar da estreptomicina)', opcional:true}, {p:'Banho com sulfato de cobre 3% ou calda com iodo', fixo:1, un:'un.', unTxt:'banho', via:'Tópico'} ] },
    { id:'placenta', nome:'Retenção de placenta', meds:[ {p:'Placentina', fixo:5, un:'ml', via:SC, cond:'Primeiras 24 horas'}, {p:'ECP', fixo:5, un:'ml', via:IM, cond:'Depois de 24 horas (no lugar da Placentina)', opcional:true}, {p:'Tylan 200 (tilosina)', ml:1, kg:20, via:IM, dias:'Até 5 dias seguidos', cond:'Nos dois casos'} ] },
    { id:'esconde_leite', nome:'Vaca esconde leite', meds:[ {p:'Placentina', fixo:5, un:'ml', via:SC, cond:'Primeiras 24 horas'} ] },
  ]},
];
const PROTO_POR_ID = {}; PROTOCOLOS.forEach(g=>g.itens.forEach(it=>{ PROTO_POR_ID[it.id]=Object.assign({grupo:g.grupo}, it); }));
let medEnf='', medEnfOutra='', medPeso='', medProto=null, medMotivo='', medComMed='', medRotina='';   // motivo: enfermidade | rotina · comMed: sim | nao // medProto: índices marcados (null = os padrões)
function medDose(m, peso){ if(m.semDose) return {dosis:'', unidad:'', txt:'dose a critério'};
  if(m.fixo!=null) return {dosis:m.fixo, unidad:m.un||'ml', txt:String(m.fixo).replace('.',',')+' '+(m.unTxt||m.un||'ml')+(m.unTxt&&m.un!=='un.'?'':'')};
  const regra=m.ml+' ml/'+m.kg+' kg'; const p=Number(String(peso||'').replace(',','.'));
  if(!p || p<=0) return {dosis:'', unidad:'ml', txt:regra+' — informe o peso'};
  const d=Math.max(0.5, Math.round(m.ml*p/m.kg*2)/2); return {dosis:d, unidad:'ml', txt:String(d).replace('.',',')+' ml ('+regra+')'}; }
function medProtoAtual(){ return PROTO_POR_ID[medEnf]||null; }
function medProtoMarcados(){ const pr=medProtoAtual(); if(!pr) return []; return medProto ? medProto.slice() : pr.meds.map((m,i)=>m.opcional?null:i).filter(i=>i!==null); }
function medSincronizarItens(){ const pr=medProtoAtual(); const manuais=medItems.filter(x=>!x.proto && (String(x.nombre||'').trim()||String(x.dosis||'').trim()));
  const doProto = pr ? medProtoMarcados().map(i=>{ const m=pr.meds[i]; const d=medDose(m, medPeso); return {nombre:m.p, dosis:d.dosis===''?'':String(d.dosis), unidad:d.unidad, proto:true, via:m.via||'', dias:m.dias||''}; }) : [];
  medItems = doProto.concat(manuais); if(!medItems.length) medItems=[{nombre:'',dosis:'',unidad:''}]; }
function renderMedProto(){ const box=$('med-proto'); const pr=medProtoAtual(); $('med-enf-outra').classList.toggle('hidden', medEnf!=='outra');
  if(!pr){ box.innerHTML = medEnf==='outra' ? '<span class="hint">Enfermidade fora da lista: escreva abaixo os medicamentos e as doses.</span>' : ''; box.classList.toggle('hidden', medEnf!=='outra'); return; }
  const marc=new Set(medProtoMarcados()); box.classList.remove('hidden'); box.innerHTML='';
  const cab=el('div','proto-cab'); cab.innerHTML='<b></b><small></small>'; cab.querySelector('b').textContent='Protocolo sugerido · '+pr.nome; cab.querySelector('small').textContent=pr.grupo+(medPeso?' · peso estimado '+medPeso+' kg':' · informe o peso para calcular as doses'); box.appendChild(cab);
  if(pr.nota) box.appendChild(el('div','hint',pr.nota));
  pr.meds.forEach((m,i)=>{ const d=medDose(m, medPeso); const row=document.createElement('label'); row.className='proto-item'+(m.opcional?' opc':''); row.innerHTML='<input type="checkbox"><div><b></b><span class="dose"></span><small></small></div>';
    const cb=row.querySelector('input'); cb.checked=marc.has(i); row.querySelector('b').textContent=m.p; row.querySelector('.dose').textContent=d.txt; row.querySelector('small').textContent=[m.via, m.dias, m.cond?(m.opcional?'opcional — ':'')+m.cond:''].filter(Boolean).join(' · ');
    cb.addEventListener('change',()=>{ const s=new Set(medProtoMarcados()); if(cb.checked) s.add(i); else s.delete(i); medProto=[...s].sort((a,b)=>a-b); dirty=true; medSincronizarItens(); renderMedSimple(); });
    box.appendChild(row); });
  box.appendChild(el('div','hint','Os marcados entram na lista de medicamentos abaixo: confira e ajuste a dose se precisar.')); }
(function(){ const sel=$('med-enf'); sel.innerHTML='<option value="">— Escolha a enfermidade —</option>'+PROTOCOLOS.map(g=>'<optgroup label="'+esc(g.grupo)+'">'+g.itens.map(it=>'<option value="'+it.id+'">'+esc(it.nome)+'</option>').join('')+'</optgroup>').join('')+'<option value="outra">Outra enfermidade…</option>';
  sel.addEventListener('change',()=>{ medEnf=sel.value; medProto=null; dirty=true; medSincronizarItens(); renderMedProto(); renderMedSimple(); if(medEnf==='outra') $('med-enf-outra').focus(); else if(medEnf) $('med-peso').focus(); });
  $('med-enf-outra').addEventListener('input',()=>{ medEnfOutra=$('med-enf-outra').value; dirty=true; });
  $('med-peso').addEventListener('input',()=>{ medPeso=$('med-peso').value; dirty=true; medSincronizarItens(); renderMedProto(); renderMedSimple(); });
})();
function medEnfTxt(){ return medEnf==='outra' ? (medEnfOutra.trim()||'Outra') : (PROTO_POR_ID[medEnf]||{}).nome||''; }
function medSemMed(){ return medMotivo==='enfermidade' && medComMed==='nao'; }
function medVisibilidade(){ const sh=(id,v)=>{ const e=$(id); if(e) e.style.display=v?'':'none'; }; const enf=medMotivo==='enfermidade', rot=medMotivo==='rotina', sem=medSemMed();
  sh('wrap-med-enf', enf); sh('wrap-med-commed', enf); sh('wrap-med-rotina', rot); sh('wrap-med-peso', (enf&&!sem)||rot); sh('wrap-medic-modo', !!medMotivo && !sem); sh('med-meds-wrap', !sem);
  $('med-proto').style.display=(enf&&!sem)?'':'none';
  if(sem && segVal('seg-medic-modo')!=='simple') setSeg($('seg-medic-modo'),'simple');
  const mm=segVal('seg-medic-modo'); const st=(id,v)=>{ $(id).style.display=v?'flex':'none'; }; if(typeof tipo!=='undefined' && tipo==='medicamento'){ st('medic-simple', !!medMotivo && mm==='simple'); st('medic-masiva', !!medMotivo && !sem && mm==='masiva'); }
  $('med-tit-animais').textContent = sem ? 'Animais doentes (nº de anca ou brinco)' : rot ? 'Animais medicados (nº de anca ou brinco)' : 'Animais (nº de anca ou brinco)'; }
function medPintarCampos(){ $('med-enf').value=medEnf||''; $('med-enf-outra').value=medEnfOutra||''; $('med-peso').value=medPeso||''; $('med-rotina').value=medRotina||''; setSeg($('seg-med-motivo'),medMotivo||''); setSeg($('seg-med-commed'),medComMed||''); renderMedProto(); medVisibilidade(); }
$('seg-med-motivo').querySelectorAll('button').forEach(b=>b.addEventListener('click',()=>{ medMotivo=b.dataset.v; setSeg($('seg-med-motivo'),medMotivo); dirty=true; if(medMotivo==='rotina'){ medEnf=''; medEnfOutra=''; medProto=null; medComMed='sim'; medSincronizarItens(); $('med-enf').value=''; renderMedProto(); renderMedSimple(); } medVisibilidade(); }));
$('seg-med-commed').querySelectorAll('button').forEach(b=>b.addEventListener('click',()=>{ medComMed=b.dataset.v; setSeg($('seg-med-commed'),medComMed); dirty=true; medVisibilidade(); }));
$('med-rotina').addEventListener('input',()=>{ medRotina=$('med-rotina').value; dirty=true; });
