/**
 * Servidor do app "Manejo e rastreabilidade · Fazenda Itaverá" (Google Apps Script) — versão 1.0
 * Duplicata adaptada do servidor do "Registro de manejo" (Rural Bioenergía v3.11), para um grupo econômico diferente:
 * carpeta de Drive, planilha, senhas e e-mail próprios. NÃO compartilha nada com o servidor da Ypoti.
 *
 * O que faz com cada registro que chega do telefone:
 *   1. Verifica a senha da fazenda (ou a mestra).
 *   2. Guarda o JSON e o PDF numa pasta do Google Drive.
 *   3. Acrescenta (ou atualiza, se é uma versão editada do mesmo registro) uma linha na aba "registros",
 *      uma linha por animal em "eventos_animal" (nascimentos, mortes, enfermidades, medicamentos, transferências,
 *      IATF/diagnóstico, pesagens, auditorias, desmamas, descartes), uma por caminhão em "caminhoes", uma por COTA em "cotas",
 *      e o histórico de mudanças em "log". Depois reconstrói a aba "animais" (estado atual de cada animal: lote, status, último peso…).
 *   4. Envia um e-mail (MAIL_DEFAULT) com o PDF e o JSON anexos.
 *   5. Responde consultas do app: 'pesos' (último peso de balança de cada brinco), 'base' (base de animais/lotes/pastos para o app),
 *      'verificar_clave', 'ping'.
 *   6. Guarda cópias de segurança dos telefones ('respaldo': rascunhos, registros não publicados e edições em curso) e as devolve
 *      com a senha ('recuperar' e 'recuperar_items') junto com os registros já publicados, para reinstalar o app ou trocar de telefone.
 *
 * Registros editados: o app manda o mesmo id com version 2, 3, … O servidor substitui a linha, substitui os animais, guarda os
 * arquivos novos com sufixo _vN e anota em "log" o que mudou. Se chega de novo a mesma versão (reenvio sem sinal), não duplica.
 *
 * AVISO (v1.8): instalarAvisoPendentes cria o gatilho de hora em hora de vigiarPendentes, que manda e-mail quando um registro
 *   completo fica mais de 6 h sem chegar ao banco (Propriedade ALERTA_EMAIL para escolher o destino).
 * SINCRONIZAÇÃO (v1.6): 'sync_lista' devolve a lista (sem conteúdo) dos registros e das cópias de rascunhos de toda a equipe; o app baixa
 *   sozinho o que é da pessoa e mostra o resto em «Na nuvem · da equipe»; 'recuperar_items' traz o conteúdo (qualquer pessoa com sessão).
 * USUÁRIOS (v1.5): cada pessoa tem um código pessoal de 6 números, na aba "usuarios" da planilha (o back-office do Lucas):
 *   usuario | nome | codigo | modulos | rol | estado | criado_em | ultimo_acesso | obs
 *   - modulos: "todos" ou a lista separada por vírgula (veja a aba "modulos" com os códigos e o que cada um libera);
 *   - rol: "admin" (apaga cópias de outros, recupera de todos) ou vazio; estado: "ativo" ou "inativo" (corta o acesso na hora);
 *   - trocar o código de alguém desconecta todos os telefones dessa pessoa.
 * A aba é criada sozinha (com Lucas, Yasmin e Alejandro e códigos aleatórios) na primeira vez que o servidor roda.
 * O app pede o código uma vez; depois guarda uma sessão assinada (FIRMA_SECRETO, Propriedade criada sozinha) e funciona sem sinal.
 * Nenhuma rota que lê ou grava dados funciona sem sessão válida (só 'ping', 'base_info' e 'login').
 * Propriedades do script: MAIL_DEFAULT (e-mail que recebe os registros). CLAVE_ITAVERA/CLAVE_MAESTRA não são mais usadas.
 *
 * BASE DE ANIMAIS: suba o arquivo base_itavera.json (gerado pelo tools/gen_base.py) na pasta do Drive. O app baixa com {tipo:'base'}.
 *
 * Instalação / atualização:
 *   a) script.google.com › Novo projeto › cole este arquivo › salve (Ctrl+S). Em CONFIG.FOLDER_ID ponha o id da pasta do Drive da Itaverá.
 *   b) Primeira vez: escolha a função "probarConfiguracion", Executar, aceite as permissões (Drive, Sheets, Gmail).
 *   c) Primeira vez: Implantar › Nova implantação › "App da Web" (Executar como: Eu · Acesso: Qualquer pessoa). Copie a URL /exec
 *      e cole no app (Configuração › Servidor › URL) ou em DEFAULT_ENDPOINT do index.html.
 *      Atualização: Implantar › Gerenciar implantações › lápis › Versão: "Nova versão" › Implantar (a URL não muda).
 */
const CONFIG = {
  FOLDER_ID: '15RXuV2L6YFfN01rDFs8Ecr6fEWKYtoKH', // pasta do Drive da Itaverá onde fica tudo (PDF, JSON, planilha, base_itavera.json)
  SHEET_ID: '',            // vazio = a planilha é criada sozinha dentro da pasta na primeira vez (nome abaixo)
  SHEET_NAME: 'Itaverá · Registros de manejo (banco de dados)',
  MAIL_DEFAULT: '',        // e-mail que recebe cada registro (ou Propriedade do script MAIL_DEFAULT)
  ESTANCIA: 'Itaverá',
  TZ: 'America/Asuncion',  // fuso horário das datas na planilha
  MAX_FALLOS: 8,           // tentativas com senha errada antes de bloquear 15 minutos
  SESSAO_DIAS: 3650       // a sessão do telefone não vence sozinha; corta-se trocando o código ou pondo o usuário como inativo
};
function prop_(k) { try { return PropertiesService.getScriptProperties().getProperty(k) || ''; } catch (e) { return ''; } }
function mailDefault_() { return prop_('MAIL_DEFAULT') || CONFIG.MAIL_DEFAULT || ''; }

// Colunas da aba "registros". Se a planilha já existe com menos colunas, as novas são acrescentadas no final automaticamente.
const CABECERA_REGISTROS = ['id', 'recibido_en', 'creado_en', 'tipo_evento', 'estancia', 'fecha_evento', 'respondente', 'lote', 'pasto', 'version', 'modificado_en', 'actualizado_en_servidor', 'estado_registro', 'hora_registro', 'app_version',
  'nro_animal', 'anca', 'brinco', 'categoria', 'tipo_morte', 'causa_probable', 'ubic_lat', 'ubic_lon', 'ubic_precision_m', 'ubic_fuente',
  'nro_madre', 'nro_cria', 'cria_id', 'sexo_cria', 'raca_cria', 'brinco_cria',
  'tipo_enfermidade', 'cantidad_animales', 'brincos', 'en_base',
  'pasto_origen', 'pasto_destino', 'lote_origen', 'lote_destino', 'cabecas', 'peso_estimado_kg', 'ua',
  'protocolo', 'touros', 'prenhes', 'vazias',
  'chapa_camion', 'cota_nro', 'cota_qr', 'cota_archivo', 'guia_archivo', 'raza', 'proveniencia', 'cantidad_camiones', 'cantidad_cotas', 'total_declarado_cotas', 'ids_coinciden', 'cota_coincide', 'guia_coincide', 'declarado_coincide', 'declarado_vs_baston',
  'cantidad_ids', 'peso_promedio_kg', 'peso_total_kg', 'fecha_pesaje', 'cantidad_sin_peso', 'cantidad_bascula', 'cantidad_baston', 'conciliacion_pct', 'nombre_archivo_balanza', 'pesos_historico', 'pesos_manual', 'pesos_promedio', 'inconformidades', 'justificaciones',
  'medic_modo', 'medic_aplicaciones', 'medicamentos', 'medic_fuera_de_lista',
  'aud_lotes', 'aud_lidos', 'aud_faltantes', 'aud_extras', 'aud_novos', 'aud_movimentos', 'aud_nao_encontrados', 'vacina',
  'desm_pares', 'desm_com_peso', 'desm_peso_medio', 'decisao', 'motivo',
  'brinco_perdido', 'brinco_novo', 'observaciones', 'lat', 'lon', 'url_pdf', 'url_json', 'id_json', 'url_fotos', 'cantidad_fotos', 'cantidad_items_faltantes', 'items_faltantes', 'justificacion_faltantes', 'usuario'];
// estado_registro: RASCUNHO (o capataz mandou sem terminar: items_faltantes diz o que falta) · COMPLETO · COMPLETO COM FALTANTES JUSTIFICADOS
// Aba 'eventos_animal': uma linha por animal e por registro — é o livro de eventos de onde se reconstrói 'animais'
const CABECERA_EVENTOS = ['registro_id', 'tipo_evento', 'fecha_evento', 'hora', 'nro', 'animal_id', 'anca', 'brinco', 'categoria', 'lote', 'lote_destino', 'pasto', 'pasto_destino', 'evento', 'detalle', 'peso_kg', 'peso_fuente', 'score', 'resultado', 'touro', 'medicamento', 'enfermidade', 'causa', 'cria_id', 'madre', 'sexo', 'raca', 'en_base', 'respondente', 'version', 'borrador', 'recibido_en'];
// Aba 'animais': uma linha por animal (id do app = brinco ou id de nascimento), reconstruída a partir de 'eventos_animal'
const CABECERA_ANIMAIS = ['animal_id', 'nro', 'anca', 'brinco', 'categoria', 'estado', 'lote_atual', 'pasto_atual', 'primeiro_evento', 'primeiro_tipo', 'ultimo_evento', 'ultimo_tipo', 'eventos', 'ultimo_peso_kg', 'fecha_ultimo_peso', 'score', 'fecha_score', 'diagnostico', 'fecha_diagnostico', 'iatf_touro', 'fecha_iatf', 'enfermidades', 'medicamentos', 'partos_app', 'morte', 'causa_morte', 'decisao', 'motivo_decisao', 'registros', 'atualizado_en'];
const CABECERA_LOTES = ['lote', 'pasto', 'cabecas', 'ultima_mudanca_pasto', 'ultima_auditoria', 'peso_estimado_kg', 'ua', 'atualizado_en'];
const CABECERA_CAMIONES = ['registro_id', 'tipo_evento', 'fecha_evento', 'nro', 'chapa', 'foto_precinto', 'version', 'proveniencia', 'foto_camion'];
const CABECERA_COTAS = ['registro_id', 'tipo_evento', 'fecha_evento', 'nro', 'cota_nro', 'nro_guia', 'fecha_emision', 'propietario_origen', 'establecimiento_origen', 'lat_origen', 'lon_origen', 'propietario_destino', 'establecimiento_destino', 'lat_destino', 'lon_destino', 'finalidad', 'animales_declarados', 'total_declarado', 'cota_qr', 'version', 'foto_guia', 'modo', 'cantidad_animales', 'peso_promedio_kg', 'respondente'];
const CABECERA_FOTOS = ['registro_id', 'tipo_evento', 'fecha_evento', 'tipo_foto', 'nro', 'url', 'version'];
const CABECERA_RESPALDOS = ['id', 'estancia', 'tipo_evento', 'estado_local', 'edicion', 'respondente', 'version', 'actualizado_en', 'recibido_en', 'id_archivo', 'url', 'tamano_kb', 'dispositivo', 'app_version', 'usuario', 'publicar', 'repetido'];
const CABECERA_LOG = ['registro_id', 'version', 'fecha', 'accion', 'detalle', 'app_version', 'recibido_en', 'tipo_evento'];

function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    const body = JSON.parse(e.postData.contents || '{}');
    if (body.tipo === 'ping') return json_({ ok: true, mensaje: 'servidor Itaverá pronto (v1.8)' });
    if (body.tipo === 'base_info') return baseInfo_();
    if (body.tipo === 'login') return login_(body);
    // daqui em diante tudo exige sessão (código pessoal); o módulo é conferido rota a rota
    const U = sessao_(body); if (!U.ok) return json_({ ok: false, error: U.error, sessao_invalida: true });
    if (body.tipo === 'sessao' || body.tipo === 'verificar_clave') return json_({ ok: true, usuario: perfilPublico_(U.u) });
    if (body.tipo === 'pesos') return pesos_(body);
    if (body.tipo === 'proximo_cria') return proximoCria_(body);
    if (body.tipo === 'base') return base_(body);
    if (body.tipo === 'respaldo') return respaldo_(body, lock, U.u);
    if (body.tipo === 'borrar_respaldo') { lock.waitLock(90000); const ss0 = planilla_(); const q0 = filaPor_(ss0.getSheetByName('respaldos'), 'id', String(body.id || '')); if (q0 && !U.u.admin && String(q0.fila.usuario || '') !== U.u.usuario && String(q0.fila.respondente || '') !== U.u.nome) return json_({ ok: false, error: 'só quem fez a cópia (ou um administrador) pode apagá-la' }); borrarRespaldo_(ss0, String(body.id || '')); return json_({ ok: true, mensaje: 'cópia apagada' }); }
    if (body.tipo === 'sync_lista') return syncLista_(U.u);
    if (body.tipo === 'recuperar_items') return recuperarItems_(body, U.u);   // v1.6: todos veem os registros e rascunhos de todos
    if (body.tipo === 'recuperar' || body.tipo === 'consulta') { if (!pode_(U.u, 'relatorios') && !pode_(U.u, 'recuperar')) return json_({ ok: false, error: U.u.nome + ' não tem acesso a relatórios nem à recuperação de registros' }); return body.tipo === 'recuperar' ? recuperar_(body, U.u) : body.tipo === 'recuperar_items' ? recuperarItems_(body, U.u) : consulta_(body); }
    if (body.tipo !== 'registro' || !body.registro) return json_({ ok: false, error: 'payload inválido' });
    const modReg = body.registro.tipo_evento === 'enfermidade' ? 'medicamento' : String(body.registro.tipo_evento || '');
    if (!pode_(U.u, modReg)) return json_({ ok: false, error: U.u.nome + ' não tem acesso ao módulo ' + etiqueta_(body.registro.tipo_evento) });
    body.registro.respondente = U.u.nome; body.registro.usuario = U.u.usuario;   // quem registra vem da sessão, não do telefone

    const r = body.registro;
    const esBorrador = !!(body.borrador || r.borrador);
    const version = esBorrador ? 0 : (Number(r.version) || 1);
    const to = body.destinatario || mailDefault_();
    const nombrePdf = body.nombre_pdf || ('itavera_' + r.id + (version > 1 ? '_v' + version : '') + '.pdf');
    const nombreJson = body.nombre_json || ('itavera_' + r.id + (version > 1 ? '_v' + version : '') + '.json');

    lock.waitLock(90000);
    const ss = planilla_();
    const hoja = hoja_(ss, 'registros', CABECERA_REGISTROS);
    const cab = cabecera_(hoja, CABECERA_REGISTROS);
    const colId = cab.indexOf('id') + 1, colVer = cab.indexOf('version') + 1, colEst = cab.indexOf('estado_registro') + 1;
    const n = hoja.getLastRow() - 1;
    let filaExistente = 0, versionExistente = 0, eraBorrador = false;
    if (n > 0) {
      const ids = hoja.getRange(2, colId, n, 1).getValues(); const vers = hoja.getRange(2, colVer, n, 1).getValues(); const ests = hoja.getRange(2, colEst, n, 1).getValues();
      for (let i = 0; i < n; i++) if (ids[i][0] === r.id) { filaExistente = i + 2; versionExistente = Number(vers[i][0]) || (/^RASCUNHO/.test(String(ests[i][0])) ? 0 : 1); eraBorrador = /^RASCUNHO/.test(String(ests[i][0])); }
    }
    if (filaExistente && esBorrador && !eraBorrador) return json_({ ok: true, mensaje: 'o registro já está publicado: o rascunho não o substitui', duplicado: true });
    if (filaExistente && !esBorrador && !eraBorrador && version <= versionExistente) return json_({ ok: true, mensaje: 'já recebido (versão ' + versionExistente + ')', duplicado: true });
    let filaAnterior = null; if (filaExistente) { const fa = hoja.getRange(filaExistente, 1, 1, cab.length).getValues()[0]; filaAnterior = {}; cab.forEach((k, i) => { filaAnterior[k] = fa[i]; }); }

    // Arquivos no Drive (uma subpasta por ano-mês)
    const root = DriveApp.getFolderById(CONFIG.FOLDER_ID);
    const sub = subcarpeta_(root, String(r.fecha_evento || '').slice(0, 7) || 'sem_data');
    const pdfBlob = body.pdf_base64 ? Utilities.newBlob(Utilities.base64Decode(body.pdf_base64), 'application/pdf', nombrePdf) : null;
    const jsonBlob = Utilities.newBlob(JSON.stringify(r, null, 2), 'application/json', nombreJson);
    const fPdf = pdfBlob ? sub.createFile(pdfBlob) : null;
    const fJson = sub.createFile(jsonBlob);
    if (eraBorrador && filaAnterior) ['url_pdf', 'url_json', 'url_fotos'].forEach(k => papelera_(filaAnterior[k]));
    const d = r.datos || {}; const a0 = r.adjuntos || {};
    const baseNombre = nombrePdf.replace(/\.pdf$/i, '');
    const fotosLista = [];
    const addFoto = (tipo, du, nro) => { if (!du || typeof du !== 'string' || du.indexOf('base64,') < 0) return; try { const mime = (du.match(/^data:([^;]+);/) || [])[1] || 'image/jpeg'; const ext = mime.indexOf('png') >= 0 ? 'png' : 'jpg'; fotosLista.push({ tipo: tipo, nro: nro, blob: Utilities.newBlob(Utilities.base64Decode(du.split('base64,')[1]), mime, baseNombre + '_' + tipo + (nro ? '_' + nro : '') + '.' + ext) }); } catch (e) {} };
    (a0.fotos_precinto || []).forEach((x, i) => { (Array.isArray(x) ? x : [x]).forEach((du, k) => addFoto('lacre_caminhao' + (i + 1), du, k + 1)); });
    (a0.fotos_camion || []).forEach((x, i) => { (Array.isArray(x) ? x : [x]).forEach((du, k) => addFoto('caminhao' + (i + 1), du, k + 1)); });
    (a0.fotos_guia || []).forEach((du, i) => addFoto('guia', du, i + 1));
    addFoto('animal', a0.foto_animal, 0); addFoto('brinco', a0.foto_boton, 0); addFoto('nascimento', a0.foto_nacimiento, 0); addFoto('ocorrido', a0.foto_ocurrido, 0); addFoto('medicamento', a0.foto_medicamento, 0); addFoto('enfermidade', a0.foto_enfermidade, 0); addFoto('satelite', a0.imagen_satelite, 0);
    let urlFotos = ''; const fotosUrls = [];
    if (fotosLista.length) { const fFotos = sub.createFolder('fotos_' + baseNombre); urlFotos = fFotos.getUrl(); fotosLista.forEach(f => { const file = fFotos.createFile(f.blob); fotosUrls.push({ tipo: f.tipo, nro: f.nro, url: file.getUrl() }); }); }

    // Linha em "registros" (nova ou substituição)
    const ahora = new Date(); const an = d.animal || {}; const ma = d.madre || {};
    const refs = (d.animales || d.filas || []);
    const valores = {
      id: r.id, recibido_en: ahora, creado_en: r.creado_en, tipo_evento: r.tipo_evento, estancia: CONFIG.ESTANCIA, fecha_evento: r.fecha_evento, respondente: r.respondente, usuario: r.usuario || '', lote: r.lote_controlpasto || d.lote || '', pasto: r.piquete || '', version: version, modificado_en: r.modificado_en || '', actualizado_en_servidor: filaExistente ? ahora : '',
      estado_registro: esBorrador ? 'RASCUNHO' : ((r.faltantes || []).length ? 'COMPLETO COM FALTANTES JUSTIFICADOS' : 'COMPLETO'), hora_registro: r.creado_en ? hora_(r.creado_en) : '', app_version: r.app_version || '',
      nro_animal: an.nro || (r.tipo_evento === 'mortalidad' && d.tipo_morte === 'natimorto' ? '' : d.nro_boton) || '', anca: an.anca || '', brinco: an.brinco || '', categoria: an.cat || d.categoria || '', tipo_morte: d.tipo_morte || '', causa_probable: d.causa_probable || '',
      ubic_lat: d.ubicacion ? d.ubicacion.lat : '', ubic_lon: d.ubicacion ? d.ubicacion.lon : '', ubic_precision_m: d.ubicacion && d.ubicacion.precision_m != null ? d.ubicacion.precision_m : '', ubic_fuente: d.ubicacion ? (d.ubicacion.fuente || '') : '',
      nro_madre: ma.nro || d.nro_madre || '', nro_cria: d.nro_cria || '', cria_id: d.cria_id || '', sexo_cria: d.sexo_cria || '', raca_cria: d.raca_cria || '', brinco_cria: d.nro_boton_cria || '',
      tipo_enfermidade: d.tipo_enfermidade || '', cantidad_animales: d.cantidad_animales != null ? d.cantidad_animales : (refs.length || ''), brincos: (d.brincos || []).join(' '), en_base: r.control && r.control.en_base != null ? r.control.en_base : '',
      pasto_origen: d.pasto_origen || '', pasto_destino: d.pasto_destino || '', lote_origen: d.lote_origen || '', lote_destino: d.lote_destino || '', cabecas: d.cabecas != null ? d.cabecas : '', peso_estimado_kg: d.peso_estimado_kg != null ? d.peso_estimado_kg : '', ua: d.ua != null ? d.ua : '',
      protocolo: d.protocolo || '', touros: (d.touros || []).join(', '), prenhes: d.prenhes != null ? d.prenhes : '', vazias: d.vazias != null ? d.vazias : '',
      chapa_camion: d.chapa_camion || '', cota_nro: d.cota_nro || '', cota_qr: d.cota_qr || '', cota_archivo: d.cota_archivo || '', guia_archivo: d.guia_archivo || '', raza: d.raza || '', proveniencia: d.proveniencia || '', cantidad_camiones: d.camiones ? d.camiones.length : '', cantidad_cotas: d.cotas ? d.cotas.length : '', total_declarado_cotas: d.total_declarado_cotas != null ? d.total_declarado_cotas : '',
      ids_coinciden: r.control && r.control.coincide != null ? String(r.control.coincide) : '', cota_coincide: r.control && r.control.cota_coincide != null ? String(r.control.cota_coincide) : '', guia_coincide: r.control && r.control.guia_coincide != null ? String(r.control.guia_coincide) : '', declarado_coincide: r.control && r.control.declarado_coincide != null ? String(r.control.declarado_coincide) : '', declarado_vs_baston: r.control && r.control.declarado_vs_baston != null ? String(r.control.declarado_vs_baston) : '',
      cantidad_ids: (d.ids_individuales || []).length || '', peso_promedio_kg: d.peso_promedio_kg != null ? d.peso_promedio_kg : (d.peso_medio != null ? d.peso_medio : ''), peso_total_kg: d.peso_total_kg != null ? d.peso_total_kg : '', fecha_pesaje: d.fecha_pesaje || '', cantidad_sin_peso: d.cantidad_sin_peso != null ? d.cantidad_sin_peso : '', cantidad_bascula: d.cantidad_bascula != null ? d.cantidad_bascula : '', cantidad_baston: d.cantidad_baston != null ? d.cantidad_baston : '', conciliacion_pct: d.conciliacion ? d.conciliacion.porcentaje : '', nombre_archivo_balanza: r.archivo_balanza ? (r.archivo_balanza.nombre || '') : (d.archivo && typeof d.archivo === 'string' ? d.archivo : ''),
      pesos_historico: d.pesos_completados ? (d.pesos_completados.historico || 0) : '', pesos_manual: d.pesos_completados ? (d.pesos_completados.manual || 0) : '', pesos_promedio: d.pesos_completados ? (d.pesos_completados.promedio || 0) : '', inconformidades: (d.inconformidades || []).map(x => x.titulo).join(' | '), justificaciones: (d.inconformidades || []).map(x => (x.tipo || '') + ': ' + (x.justificacion || x.resolucion || '')).join(' | '),
      medic_modo: d.modo || '', medic_aplicaciones: d.aplicaciones ? d.aplicaciones.length : '', medicamentos: (d.medicamentos || []).join(' | '), medic_fuera_de_lista: d.fuera_de_lista != null ? d.fuera_de_lista : '',
      aud_lotes: d.lotes ? d.lotes.length : '', aud_lidos: d.total_lidos != null ? d.total_lidos : '', aud_faltantes: d.total_faltantes != null ? d.total_faltantes : '', aud_extras: d.total_extras != null ? d.total_extras : '', aud_novos: d.total_novos != null ? d.total_novos : '', aud_movimentos: d.movimentos ? d.movimentos.length : '', aud_nao_encontrados: d.nao_encontrados ? d.nao_encontrados.length : '', vacina: d.vacina || '',
      desm_pares: d.pares ? d.pares.length : '', desm_com_peso: d.com_peso != null ? d.com_peso : '', desm_peso_medio: d.peso_medio != null ? d.peso_medio : '', decisao: d.decisao || '', motivo: d.motivo || '',
      brinco_perdido: d.brinco_perdido || '', brinco_novo: d.brinco_novo || '', observaciones: r.observaciones || '', lat: r.geo ? r.geo.lat : '', lon: r.geo ? r.geo.lon : '', url_pdf: fPdf ? fPdf.getUrl() : '', url_json: fJson.getUrl(), id_json: fJson.getId(), url_fotos: urlFotos, cantidad_fotos: fotosLista.length,
      cantidad_items_faltantes: (r.faltantes || []).length, items_faltantes: (r.faltantes || []).map(x => '• ' + x.item).join('\n'), justificacion_faltantes: esBorrador ? '' : (r.faltantes || []).map(x => x.item + ': ' + (x.justificacion || '')).join('\n')
    };
    const fila = cab.map(k => (k in valores) ? valores[k] : '');
    if (filaExistente) { const rec = hoja.getRange(filaExistente, 1, 1, cab.length).getValues()[0]; const iRec = cab.indexOf('recibido_en'); if (iRec >= 0 && rec[iRec]) fila[iRec] = rec[iRec]; hoja.getRange(filaExistente, 1, 1, cab.length).setValues([fila]); }
    else hoja.appendRow(fila);

    // Livro de eventos por animal
    const hEv = hoja_(ss, 'eventos_animal', CABECERA_EVENTOS); const cabEv = cabecera_(hEv, CABECERA_EVENTOS);
    if (filaExistente) borrarFilasPorId_(hEv, r.id);
    const filasEv = eventosDe_(r, version, esBorrador, ahora).map(v => cabEv.map(k => (k in v) ? v[k] : ''));
    if (filasEv.length) hEv.getRange(hEv.getLastRow() + 1, 1, filasEv.length, filasEv[0].length).setValues(filasEv);

    // Caminhões e COTAs (entrada / saída)
    if (r.tipo_evento === 'entrada' || r.tipo_evento === 'salida') {
      const hCam = hoja_(ss, 'caminhoes', CABECERA_CAMIONES); if (filaExistente) borrarFilasPorId_(hCam, r.id);
      const cams = d.camiones || []; if (cams.length) { const filas = cams.map((c, i) => [r.id, r.tipo_evento, r.fecha_evento, c.nro || (i + 1), c.chapa || '', c.foto_precinto ? 'sim' : 'não', version, d.proveniencia || '', d.proveniencia === 'externo' ? (c.foto_camion ? 'sim' : 'não') : '']); hCam.getRange(hCam.getLastRow() + 1, 1, filas.length, filas[0].length).setValues(filas); }
      const hCot = hoja_(ss, 'cotas', CABECERA_COTAS); if (filaExistente) borrarFilasPorId_(hCot, r.id);
      const cts = d.cotas || []; if (cts.length) { const filas = cts.map((ct, i) => { const c = ct.cota || {}; return [r.id, r.tipo_evento, r.fecha_evento, ct.nro || (i + 1), ct.cota_nro || '', c.nro_guia || ct.nro_guia || '', c.fecha_emision || '', c.propietario_origen || '', c.establecimiento_origen || '', c.coord_origen ? c.coord_origen.lat : '', c.coord_origen ? c.coord_origen.lon : '', c.propietario_destino || '', c.establecimiento_destino || '', c.coord_destino ? c.coord_destino.lat : '', c.coord_destino ? c.coord_destino.lon : '', c.finalidad || '', (c.animales_declarados || []).map(x => x.categoria + ' ' + x.cantidad).join(', '), c.total_declarado != null ? c.total_declarado : '', ct.cota_qr || '', version, ct.foto_guia ? 'sim' : '', ct.modo || (ct.cota_qr ? 'qr' : 'manual'), d.cantidad_animales != null ? d.cantidad_animales : '', d.peso_promedio_kg != null ? d.peso_promedio_kg : '', r.respondente || '']; }); hCot.getRange(hCot.getLastRow() + 1, 1, filas.length, filas[0].length).setValues(filas); }
    }
    // Fotos
    if (fotosUrls.length) { const hFo = hoja_(ss, 'fotos', CABECERA_FOTOS); if (filaExistente) borrarFilasPorId_(hFo, r.id); const filas = fotosUrls.map(f => [r.id, r.tipo_evento, r.fecha_evento, f.tipo, f.nro, f.url, version]); hFo.getRange(hFo.getLastRow() + 1, 1, filas.length, filas[0].length).setValues(filas); }
    // Log
    const hLog = hoja_(ss, 'log', CABECERA_LOG);
    const hist = (r.historial || []).filter(h => { const hv = Number(h.version) || 1; return filaExistente ? hv >= version : hv <= version; });
    const filasLog = hist.map(h => [r.id, h.version || 1, h.fecha || '', h.accion || '', h.detalle || '', h.app_version || '', ahora, r.tipo_evento]);
    filasLog.push([r.id, version, ahora.toISOString(), esBorrador ? ('rascunho recebido (' + (r.faltantes || []).length + ' dados por completar)') : eraBorrador ? 'registro completo: substitui o rascunho' : filaExistente ? 'atualizado no servidor (substitui versão ' + versionExistente + ')' : 'recebido no servidor', esBorrador ? nombreJson : nombrePdf, r.app_version || '', ahora, r.tipo_evento]);
    hLog.getRange(hLog.getLastRow() + 1, 1, filasLog.length, filasLog[0].length).setValues(filasLog);

    // Estado atual de cada animal e dos lotes
    try { reconstruirAnimais_(ss); } catch (errAn) { Logger.log('Não foi possível reconstruir animais: ' + errAn); }

    const asunto = '[' + etiqueta_(r.tipo_evento) + '] Itaverá ' + fecha_(r.fecha_evento) + ' · ' + r.respondente + (version > 1 ? ' · versão ' + version + ' (editado)' : '');
    if (esBorrador) return json_({ ok: true, mensaje: 'rascunho no banco de dados (' + (r.faltantes || []).length + ' dados por completar)', id: r.id, borrador: true });
    if (to) { try { MailApp.sendEmail({ to: to, subject: asunto, body: resumen_(r) + ((r.faltantes || []).length ? '\n\nDados obrigatórios sem completar (justificados):\n' + r.faltantes.map(x => '• ' + x.item + ': ' + (x.justificacion || '')).join('\n') : '') + '\n\nArquivos no Drive:\n' + (fPdf ? fPdf.getUrl() + '\n' : '') + fJson.getUrl(), attachments: pdfBlob ? [pdfBlob, jsonBlob] : [jsonBlob], name: 'Manejo Itaverá' }); } catch (em) { Logger.log('correo: ' + em); } }
    try { borrarRespaldo_(ss, r.id); } catch (errR) {}
    return json_({ ok: true, mensaje: filaExistente ? 'atualizado (versão ' + version + ')' : 'recebido', id: r.id, version: version });
  } catch (err) {
    return json_({ ok: false, error: String(err) });
  } finally {
    try { lock.releaseLock(); } catch (x) {}
  }
}
function doGet(e) { const ss = planilla_(); return json_({ ok: true, mensaje: 'servidor Itaverá v1.8 (use POST)', planilla: ss.getUrl(), carpeta: DriveApp.getFolderById(CONFIG.FOLDER_ID).getUrl() }); }

/* ===================== eventos por animal (uma linha por animal e por registro) ===================== */
function eventosDe_(r, version, esBorrador, ahora) {
  const d = r.datos || {}; const out = [];
  const base = { registro_id: r.id, tipo_evento: r.tipo_evento, fecha_evento: r.fecha_evento, hora: r.creado_en ? hora_(r.creado_en) : '', lote: r.lote_controlpasto || '', pasto: r.piquete || '', respondente: r.respondente || '', version: version, borrador: esBorrador ? 'sim' : '', recibido_en: ahora };
  const ref = (x, extra) => Object.assign({}, base, { nro: x.nro || x.ide || '', animal_id: x.animal_id || '', anca: x.anca || '', brinco: x.brinco || x.brinco_rfid || x.ide || '', categoria: x.cat || x.categoria || '', en_base: x.en_base != null ? String(!!x.en_base) : (x.animal_id ? 'true' : '') }, extra || {});
  switch (r.tipo_evento) {
    case 'nacimiento': { const m = d.madre || { nro: d.nro_madre }; out.push(ref(m, { evento: 'pariu', detalle: 'filho nº ' + (d.nro_cria || '') + ' ' + (d.sexo_cria || '') + ' ' + (d.raca_cria || ''), cria_id: d.cria_id || '', sexo: d.sexo_cria || '', raca: d.raca_cria || '' }));
      out.push(Object.assign({}, base, { nro: d.nro_cria || '', animal_id: d.cria_id || '', anca: d.nro_cria || '', brinco: d.nro_boton_cria || '', categoria: d.sexo_cria === 'F' ? 'Bezerra' : 'Bezerro', evento: 'nasceu', detalle: 'mãe ' + (m.nro || ''), cria_id: d.cria_id || '', madre: m.nro || '', sexo: d.sexo_cria || '', raca: d.raca_cria || '', en_base: 'novo' })); break; }
    case 'mortalidad': { if (d.tipo_morte === 'natimorto') out.push(ref(d.madre || { nro: d.nro_boton }, { evento: 'natimorto', detalle: d.causa_probable || '', causa: d.causa_probable || '' })); else out.push(ref(d.animal || { nro: d.nro_boton }, { evento: 'morreu', detalle: d.causa_probable || '', causa: d.causa_probable || '' })); break; }
    case 'enfermidade': (d.animales || []).forEach(x => out.push(ref(x, { evento: 'enfermidade', enfermidade: d.tipo_enfermidade || '', detalle: d.tipo_enfermidade || '' }))); break;
    case 'medicamento': // v1.4: enfermidade sem remédio (aplicaciones vazias), enfermidade + remédio, ou remédio de rotina
      if (!(d.aplicaciones || []).length) (d.animales || []).forEach(x => out.push(ref(x, { evento: 'enfermidade', enfermidade: d.enfermidade || '', detalle: (d.enfermidade || '') + ' (sem medicação)' })));
      (d.aplicaciones || []).forEach(p => out.push(ref({ nro: p.brinco, animal_id: p.animal_id, anca: p.anca, brinco: p.brinco_rfid }, { evento: 'medicamento', medicamento: p.medicamento || '', enfermidade: d.enfermidade || '', detalle: (d.enfermidade ? d.enfermidade + ': ' : d.motivo === 'rotina' ? 'rotina' + (d.rotina ? ' (' + d.rotina + ')' : '') + ': ' : '') + (p.medicamento || '') + ' ' + p.dosis + ' ' + (p.unidad || '') }))); break;
    case 'transf_pasto': (d.animales || []).forEach(x => out.push(ref(x, { evento: 'mudou de pasto', lote: d.lote || '', pasto: d.pasto_origen || '', pasto_destino: d.pasto_destino || '', detalle: d.pasto_origen + ' → ' + d.pasto_destino, peso_kg: d.peso_estimado_kg != null ? d.peso_estimado_kg : '', peso_fuente: d.peso_estimado_kg != null ? 'estimado' : '' }))); if (!(d.animales || []).length) out.push(Object.assign({}, base, { nro: '(lote ' + (d.lote || '') + ')', evento: 'mudou de pasto', lote: d.lote || '', pasto: d.pasto_origen || '', pasto_destino: d.pasto_destino || '', detalle: (d.cabecas || '') + ' cab.' })); break;
    case 'transf_lote': (d.animales || []).forEach(x => out.push(ref(x, { evento: 'mudou de lote', lote: x.lote_anterior || d.lote_origen || '', lote_destino: d.lote_destino || '', detalle: (x.lote_anterior || d.lote_origen || '') + ' → ' + (d.lote_destino || ''), peso_kg: d.peso_estimado_kg != null ? d.peso_estimado_kg : '', peso_fuente: 'estimado' }))); break;
    case 'reprodutivo': (d.filas || []).forEach(f => out.push(ref(f, d.protocolo === 'iatf' ? { evento: 'IATF', touro: f.touro || '', detalle: 'touro ' + (f.touro || '') } : { evento: 'diagnóstico', resultado: f.resultado || '', detalle: f.resultado === 'prenhe' ? 'PRENHE' : 'vazia' }))); break;
    case 'pesaje_simple': case 'entrada': case 'salida': (d.animales || []).forEach(a => out.push(ref({ nro: a.ide, animal_id: a.animal_id, anca: a.anca, brinco: a.ide, categoria: a.categoria }, { evento: r.tipo_evento === 'entrada' ? 'entrou' : r.tipo_evento === 'salida' ? 'saiu' : 'pesado', peso_kg: a.peso_kg != null ? a.peso_kg : '', peso_fuente: a.peso_fuente || (a.peso_kg != null ? 'bascula' : ''), detalle: a.fuente || '' }))); break;
    case 'perdida_boton': out.push(ref(d.animal || { nro: d.nro_boton }, { evento: 'perdeu brinco', detalle: (d.brinco_perdido || '') + (d.brinco_novo ? ' → ' + d.brinco_novo : '') })); break;
    case 'auditoria': { (d.lotes || []).forEach(L => { L.lidos.forEach(x => out.push(ref(x, { evento: 'conferido', lote: L.lote, pasto: L.pasto || '', detalle: d.vacina ? 'vacina ' + d.vacina : '' }))); L.faltantes.forEach(x => out.push(ref(x, { evento: 'faltou', lote: L.lote, detalle: 'não lido em ' + L.lote }))); L.extras.forEach(x => out.push(ref(x, { evento: 'lido em outro lote', lote: x.lote_base || '', lote_destino: L.lote, detalle: 'base: ' + (x.lote_base || 'sem lote') + ' · lido em ' + L.lote }))); L.novos.forEach(x => out.push(ref(x, { evento: 'novo (auditoria)', lote_destino: L.lote, en_base: 'novo' }))); });
      (d.movimentos || []).forEach(m => out.push(ref(m, { evento: 'purgatório → lote', lote: m.de || '', lote_destino: m.para || '', detalle: m.motivo || '' }))); (d.nao_encontrados || []).forEach(m => out.push(ref(m, { evento: 'não encontrado', lote: m.de || '' }))); break; }
    case 'desmama': (d.pares || []).forEach(p => { if (p.bezerro) out.push(ref(p.bezerro, { evento: 'desmamado', peso_kg: p.peso_kg != null ? p.peso_kg : '', peso_fuente: p.peso_kg != null ? 'bascula' : '', madre: p.vaca ? p.vaca.nro : '' })); if (p.vaca) out.push(ref(p.vaca, { evento: 'desmama (vaca)', score: p.score != null ? p.score : '', detalle: 'bezerro ' + (p.bezerro ? p.bezerro.nro : '') })); }); break;
    case 'brincagem': (d.itens || []).forEach(it => out.push(ref({ nro: it.nro, animal_id: it.animal_id, anca: it.anca, brinco: it.brinco_novo, cat: it.cat }, { evento: 'brincagem SIAP', lote: it.lote || '', detalle: (it.brinco_anterior ? it.brinco_anterior + ' → ' : 'novo: ') + it.brinco_novo }))); break;
    case 'descarte': { const its = (d.itens && d.itens.length) ? d.itens : (d.animal ? [{ animal: d.animal, decisao: d.decisao, motivo: d.motivo }] : []); // v1.4: várias vacas
      its.forEach(it => { out.push(ref(it.animal || {}, { evento: 'decisão', resultado: it.decisao || '', detalle: (it.decisao === 'descartar' ? 'DESCARTAR' : 'manter') + (it.motivo ? ' · ' + it.motivo : '') + (it.obs ? ' · ' + it.obs : '') }));
        if (d.lote_destino && it.decisao === 'descartar') out.push(ref(it.animal || {}, { evento: 'mudou de lote', lote: (it.animal || {}).lote || '', lote_destino: d.lote_destino, detalle: 'descarte → lote ' + d.lote_destino })); }); break; }
  }
  return out;
}
// Reconstrói 'animais' (uma linha por animal) e 'lotes' a partir de 'eventos_animal'. Pode-se executar à mão: reconstruirAnimais.
function reconstruirAnimais() { reconstruirAnimais_(planilla_()); }
function reconstruirAnimais_(ss) {
  const h = ss.getSheetByName('eventos_animal'); const hA = hoja_(ss, 'animais', CABECERA_ANIMAIS); const hL = hoja_(ss, 'lotes', CABECERA_LOTES);
  if (!h || h.getLastRow() < 2) return;
  const v = h.getRange(1, 1, h.getLastRow(), h.getLastColumn()).getValues(); const cab = v[0].map(String); const ix = {}; cab.forEach((k, i) => ix[k] = i);
  const g = (row, k) => { const i = ix[k]; return i === undefined ? '' : row[i]; };
  const ft = x => (x instanceof Date) ? Utilities.formatDate(x, CONFIG.TZ, 'yyyy-MM-dd') : String(x || '').slice(0, 10);
  const por = {};
  for (let i = 1; i < v.length; i++) { const row = v[i]; if (String(g(row, 'borrador')) === 'sim') continue; const key = String(g(row, 'animal_id') || '') || ('nro:' + String(g(row, 'nro') || '')); if (!key || key === 'nro:') continue; (por[key] = por[key] || []).push(row); }
  const filas = []; const lotes = {};
  Object.keys(por).sort().forEach(key => {
    const evs = por[key].slice().sort((a, b) => (ft(g(a, 'fecha_evento')) + String(g(a, 'hora') || '')).localeCompare(ft(g(b, 'fecha_evento')) + String(g(b, 'hora') || '')));
    const first = evs[0], last = evs[evs.length - 1]; const pick = k => { for (let i = evs.length - 1; i >= 0; i--) { const x = g(evs[i], k); if (x !== '' && x != null) return x; } return ''; };
    let lote = '', estado = 'ativo', morte = '', causa = '', decisao = '', motivo = '', dg = '', fdg = '', touro = '', fiatf = '', score = '', fscore = '', peso = '', fpeso = ''; const enf = [], med = [], partos = []; const regs = new Set();
    evs.forEach(e => { const ev = String(g(e, 'evento')); regs.add(String(g(e, 'registro_id'))); const f = ft(g(e, 'fecha_evento'));
      if (ev === 'nasceu' || ev === 'entrou' || ev === 'conferido') { if (g(e, 'lote')) lote = String(g(e, 'lote')); }
      if (ev === 'mudou de lote' || ev === 'purgatório → lote' || ev === 'novo (auditoria)') { if (g(e, 'lote_destino')) lote = String(g(e, 'lote_destino')); }
      if (ev === 'morreu') { estado = 'morto'; morte = f; causa = String(g(e, 'causa') || ''); }
      if (ev === 'saiu') { estado = 'saiu'; }
      if (ev === 'não encontrado') { estado = 'não encontrado'; }
      if (ev === 'pariu') partos.push(f.slice(0, 7) + ' ' + String(g(e, 'cria_id') || ''));
      if (ev === 'enfermidade') enf.push(f + ' ' + String(g(e, 'enfermidade') || '')); if (ev === 'medicamento') med.push(f + ' ' + String(g(e, 'medicamento') || ''));
      if (ev === 'diagnóstico') { dg = String(g(e, 'resultado') || ''); fdg = f; } if (ev === 'IATF') { touro = String(g(e, 'touro') || ''); fiatf = f; }
      if (ev === 'desmama (vaca)' && g(e, 'score') !== '') { score = g(e, 'score'); fscore = f; }
      if (g(e, 'peso_kg') !== '' && g(e, 'peso_kg') != null && String(g(e, 'peso_fuente') || 'bascula') === 'bascula') { peso = g(e, 'peso_kg'); fpeso = f; }
      if (ev === 'decisão') { decisao = String(g(e, 'resultado') || ''); motivo = String(g(e, 'detalle') || ''); } });
    if (lote && estado === 'ativo') lotes[lote] = (lotes[lote] || 0) + 1;
    filas.push([key, pick('nro'), pick('anca'), pick('brinco'), pick('categoria'), estado, estado === 'ativo' ? lote : '', '', ft(g(first, 'fecha_evento')), g(first, 'tipo_evento'), ft(g(last, 'fecha_evento')), g(last, 'tipo_evento'), evs.length, peso, fpeso, score, fscore, dg, fdg, touro, fiatf, enf.join(' | '), med.join(' | '), partos.join(' | '), morte, causa, decisao, motivo, [...regs].join(' '), new Date()]);
  });
  const cabA = cabecera_(hA, CABECERA_ANIMAIS); if (hA.getLastRow() > 1) hA.getRange(2, 1, hA.getLastRow() - 1, Math.max(hA.getLastColumn(), cabA.length)).clearContent();
  if (filas.length) hA.getRange(2, 1, filas.length, filas[0].length).setValues(filas);
  // lotes: pasto = última transferência de pasto registrada
  const pastoDe = {}; const ultP = {}; const ultA = {}; const pesoL = {};
  for (let i = 1; i < v.length; i++) { const row = v[i]; const ev = String(g(row, 'evento')); const f = ft(g(row, 'fecha_evento')); if (ev === 'mudou de pasto') { const l = String(g(row, 'lote') || ''); if (!ultP[l] || f >= ultP[l]) { ultP[l] = f; pastoDe[l] = String(g(row, 'pasto_destino') || ''); if (g(row, 'peso_kg') !== '') pesoL[l] = g(row, 'peso_kg'); } } if (ev === 'conferido') { const l = String(g(row, 'lote') || ''); if (!ultA[l] || f > ultA[l]) ultA[l] = f; if (g(row, 'pasto') && !pastoDe[l]) pastoDe[l] = String(g(row, 'pasto')); } }
  const nomes = [...new Set(Object.keys(lotes).concat(Object.keys(pastoDe)))].sort(); const filasL = nomes.map(l => [l, pastoDe[l] || '', lotes[l] || 0, ultP[l] || '', ultA[l] || '', pesoL[l] || '', pesoL[l] && lotes[l] ? +(lotes[l] * pesoL[l] / 450).toFixed(1) : '', new Date()]);
  cabecera_(hL, CABECERA_LOTES); if (hL.getLastRow() > 1) hL.getRange(2, 1, hL.getLastRow() - 1, CABECERA_LOTES.length).clearContent(); if (filasL.length) hL.getRange(2, 1, filasL.length, filasL[0].length).setValues(filasL);
}

/* ===================== senhas ===================== */
/* ===================== usuários e sessões (v1.5) ===================== */
const CABECERA_USUARIOS = ['usuario', 'nome', 'codigo', 'modulos', 'rol', 'estado', 'criado_em', 'ultimo_acesso', 'obs'];
// código → o que libera no app. Os registros usam o próprio tipo; "todos" libera tudo.
const MODULOS = [
  ['entrada', 'Novo registro › Entrada pasto'], ['salida', 'Novo registro › Saída de animais'], ['mortalidad', 'Novo registro › Mortandade'],
  ['nacimiento', 'Novo registro › Nascimento'], ['medicamento', 'Novo registro › Enfermidade e medicação'], ['transf_pasto', 'Novo registro › Transferência de pasto'],
  ['transf_lote', 'Novo registro › Transferência entre lotes'], ['reprodutivo', 'Novo registro › Protocolo reprodutivo'], ['pesaje_simple', 'Novo registro › Pesagem'],
  ['perdida_boton', 'Novo registro › Perda de brinco'], ['auditoria', 'Módulo Vacinação e auditoria'], ['descarte', 'Módulo Decisão de descarte'], ['desmama', 'Módulo Desmama'],
  ['brincagem', 'Módulo Brincagem SIAP'], ['guia', 'Módulo Guia da Fazenda'], ['animal', 'Módulo Consultar animal'], ['relatorios', 'Relatórios do gerente + recuperar registros de todos'],
  ['config', 'Configuração completa (servidor, base, lotes e pastos)']];
const ALIAS_MODULO = { mortandade: 'mortalidad', mortalidade: 'mortalidad', nascimento: 'nacimiento', enfermidade: 'medicamento', medicacao: 'medicamento', 'enfermidade e medicacao': 'medicamento',
  'troca de pasto': 'transf_pasto', 'transferencia de pasto': 'transf_pasto', 'troca de lote': 'transf_lote', 'transferencia entre lotes': 'transf_lote', saida: 'salida',
  pesagem: 'pesaje_simple', 'perda de brinco': 'perdida_boton', vacinacao: 'auditoria', relatorio: 'relatorios', consulta: 'animal', configuracao: 'config' };
function semAcento_(t) { return String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim(); }
function modulosDe_(txt) { const t = semAcento_(txt); if (!t) return []; if (t === 'todos' || t === 'tudo') return ['todos']; return t.split(/[,;\n]+/).map(x => x.trim()).filter(Boolean).map(x => ALIAS_MODULO[x] || x); }
function usuariosHoja_(ss) {
  let h = ss.getSheetByName('usuarios'); if (h) return h;
  h = ss.insertSheet('usuarios'); h.appendRow(CABECERA_USUARIOS); h.setFrozenRows(1);
  const usados = {}; const cod = () => { let c; do { c = String(100000 + Math.floor(Math.random() * 900000)); } while (usados[c]); usados[c] = 1; return c; };
  const agora = Utilities.formatDate(new Date(), CONFIG.TZ, 'yyyy-MM-dd HH:mm');
  [['lucas', 'Lucas', cod(), 'todos', 'admin'], ['yasmin', 'Yasmin', cod(), 'todos', ''], ['alejandro', 'Alejandro', cod(), 'mortalidad, medicamento, transf_pasto, transf_lote', '']]
    .forEach(r => h.appendRow([r[0], r[1], "'" + r[2], r[3], r[4], 'ativo', agora, '', '']));
  h.getRange(2, 3, 3, 1).setNumberFormat('@'); h.autoResizeColumns(1, CABECERA_USUARIOS.length);
  let m = ss.getSheetByName('modulos'); if (!m) { m = ss.insertSheet('modulos'); m.appendRow(['codigo', 'o que libera']); MODULOS.forEach(x => m.appendRow(x)); m.appendRow(['todos', 'Tudo']); m.setFrozenRows(1); m.autoResizeColumns(1, 2); }
  return h;
}
function usuarios_(ss) { const h = usuariosHoja_(ss); if (h.getLastRow() < 2) return []; const v = h.getRange(1, 1, h.getLastRow(), h.getLastColumn()).getDisplayValues(); const cab = v[0].map(c => semAcento_(c));
  const ix = k => cab.indexOf(k); return v.slice(1).map((r, i) => { const g = k => ix(k) >= 0 ? String(r[ix(k)] || '').trim() : ''; const usuario = semAcento_(g('usuario') || g('nome')).replace(/\s+/g, '.');
    const est = semAcento_(g('estado')); return { fila: i + 2, usuario: usuario, nome: g('nome') || g('usuario'), codigo: g('codigo').replace(/\D/g, ''), modulos: modulosDe_(g('modulos')), admin: semAcento_(g('rol')) === 'admin', ativo: !est || est === 'ativo' || est === 'sim' }; }).filter(x => x.usuario); }
function pode_(u, mod) { return !!u && (u.modulos.indexOf('todos') >= 0 || u.modulos.indexOf(mod) >= 0); }
function perfilPublico_(u) { return { usuario: u.usuario, nome: u.nome, modulos: u.modulos, admin: !!u.admin }; }
function firmaSecreto_() { const p = PropertiesService.getScriptProperties(); let s = p.getProperty('FIRMA_SECRETO'); if (!s) { s = Utilities.getUuid() + Utilities.getUuid(); p.setProperty('FIRMA_SECRETO', s); } return s; }
function firma_(txt) { return Utilities.base64EncodeWebSafe(Utilities.computeHmacSha256Signature(txt, firmaSecreto_())).replace(/=+$/, ''); }
function login_(body) {
  const disp = String(body.dispositivo || 'x').slice(0, 64).replace(/[^\w-]/g, ''); const kD = 'login_' + disp, kG = 'login_global';
  if (bloqueado_(kD) || Number((cache_() && cache_().get('fallos_' + kG)) || 0) >= 40) return json_({ ok: false, error: 'muitas tentativas com código errado: espere 15 minutos' });
  const c = String(body.codigo || '').replace(/\D/g, ''); const ss = planilla_();
  const u = c.length >= 4 ? usuarios_(ss).find(x => x.codigo && x.codigo === c) : null;
  if (!u) { registrarFallo_(kD); registrarFallo_(kG); return json_({ ok: false, error: 'código não encontrado' }); }
  if (!u.ativo) return json_({ ok: false, error: 'usuário inativo: fale com o Lucas' });
  const emitido = String(Date.now()); const token = [u.usuario, emitido, firma_(u.usuario + '|' + emitido + '|' + u.codigo)].join('.');
  try { usuariosHoja_(ss).getRange(u.fila, CABECERA_USUARIOS.indexOf('ultimo_acesso') + 1).setValue(Utilities.formatDate(new Date(), CONFIG.TZ, 'yyyy-MM-dd HH:mm')); } catch (e) {}
  return json_({ ok: true, token: token, usuario: perfilPublico_(u) });
}
// sessão = "usuario.emitido.firma"; vale enquanto o usuário estiver ativo e com o mesmo código
function sessao_(body) {
  const t = String(body.token || body.clave || ''); const p = t.split('.'); if (p.length !== 3) return { ok: false, error: 'entre com o seu código pessoal' };
  const u = usuarios_(planilla_()).find(x => x.usuario === p[0]); if (!u || !u.codigo) return { ok: false, error: 'usuário não existe mais: entre de novo' };
  if (firma_(u.usuario + '|' + p[1] + '|' + u.codigo) !== p[2]) return { ok: false, error: 'sessão vencida (o código mudou): entre de novo' };
  if (!u.ativo) return { ok: false, error: 'usuário inativo: fale com o Lucas' };
  if (Date.now() - Number(p[1]) > CONFIG.SESSAO_DIAS * 864e5) return { ok: false, error: 'sessão vencida: entre de novo' };
  return { ok: true, u: u };
}
// maior nº de bezerro do ano (eventos 'nasceu' publicados) → o app sugere o seguinte
function proximoCria_(body) { const ano = String(Number(body.ano) || new Date().getFullYear()); let mx = 0;
  filasDe_(planilla_(), 'eventos_animal').forEach(o => { if (String(o.evento) === 'nasceu' && String(o.borrador) !== 'true' && (o.fecha_evento instanceof Date ? Utilities.formatDate(o.fecha_evento, CONFIG.TZ, 'yyyy') : String(o.fecha_evento).slice(0, 4)) === ano) { const n = parseInt(String(o.nro).replace(/\D.*$/, ''), 10); if (n > mx) mx = n; } });
  return json_({ ok: true, ano: Number(ano), ultimo: mx, proximo: mx + 1 }); }
function cache_() { try { return CacheService.getScriptCache(); } catch (e) { return null; } }
function bloqueado_(k) { const c = cache_(); return !!c && Number(c.get('fallos_' + k) || 0) >= (CONFIG.MAX_FALLOS || 8); }
function registrarFallo_(k) { const c = cache_(); if (!c) return; const n = Number(c.get('fallos_' + k) || 0) + 1; c.put('fallos_' + k, String(n), 900); }

/* ===================== base de animais para o app ===================== */
// Lê base_itavera.json da pasta do Drive (o arquivo mais novo com esse nome) e devolve ao app. Sem senha: só lê.
// data do base_itavera.json no Drive: o app compara com a sua e baixa a base nova sozinho
function baseInfo_() { try { const f = archivo_(DriveApp.getFolderById(CONFIG.FOLDER_ID), 'base_itavera.json'); if (!f) return json_({ ok: false, error: 'sem base no Drive' }); return json_({ ok: true, atualizado: f.getLastUpdated().toISOString(), tamanho_kb: Math.round(f.getSize() / 1024) }); } catch (e) { return json_({ ok: false, error: String(e) }); } }
function base_(body) { try { const f = archivo_(DriveApp.getFolderById(CONFIG.FOLDER_ID), 'base_itavera.json'); if (!f) return json_({ ok: false, error: 'não há base_itavera.json na pasta do Drive' }); const b = JSON.parse(f.getBlob().getDataAsString('UTF-8')); b.gerado_em = b.gerado_em || Utilities.formatDate(f.getLastUpdated(), CONFIG.TZ, 'yyyy-MM-dd HH:mm'); return json_({ ok: true, base: b, atualizado: f.getLastUpdated().toISOString() }); } catch (e) { return json_({ ok: false, error: String(e) }); } }
function archivo_(carpeta, nombre) { const it = carpeta.getFilesByName(nombre); let best = null; while (it.hasNext()) { const f = it.next(); if (!best || f.getLastUpdated() > best.getLastUpdated()) best = f; } return best; }

/* ===================== cópias de segurança dos telefones e recuperação ===================== */
function filaPor_(h, col, valor) { if (!h || h.getLastRow() < 2) return null; const v = h.getRange(1, 1, h.getLastRow(), h.getLastColumn()).getValues(); const cab = v[0].map(String); const i = cab.indexOf(col); if (i < 0) return null;
  for (let r = 1; r < v.length; r++) { if (String(v[r][i]) === String(valor)) { const o = {}; cab.forEach((c, j) => { let x = v[r][j]; if (x instanceof Date) x = Utilities.formatDate(x, CONFIG.TZ, "yyyy-MM-dd'T'HH:mm:ss"); o[c] = x; }); return { nro: r + 1, fila: o }; } } return null; }
function filasDe_(ss, nombre) { const h = ss.getSheetByName(nombre); if (!h || h.getLastRow() < 2) return []; const v = h.getRange(1, 1, h.getLastRow(), h.getLastColumn()).getValues(); const cab = v[0].map(String); return v.slice(1).map(row => { const o = {}; cab.forEach((k, i) => { let x = row[i]; if (x instanceof Date) x = Utilities.formatDate(x, CONFIG.TZ, "yyyy-MM-dd'T'HH:mm:ss"); o[k] = x; }); return o; }); }
function versionPublicada_(ss, id) { const q = filaPor_(ss.getSheetByName('registros'), 'id', id); return q ? (Number(q.fila.version) || 1) : 0; }
function respaldo_(body, lock, u) {
  const id = String(body.id || ''); if (!/^[A-Za-z0-9-]{8,64}$/.test(id) || !body.wrapper) return json_({ ok: false, error: 'cópia inválida' });
  const contenido = JSON.stringify(body.wrapper); if (contenido.length > 45 * 1024 * 1024) return json_({ ok: false, error: 'cópia grande demais' });
  lock.waitLock(90000); const ss = planilla_(); const version = Number(body.version) || 0;
  if (!body.edicion) { const pv = versionPublicada_(ss, id); if (pv && pv >= version) { borrarRespaldo_(ss, id); return json_({ ok: true, mensaje: 'já está publicado no banco', ignorado: true }); } }
  const hR = hoja_(ss, 'respaldos', CABECERA_RESPALDOS); const cab = cabecera_(hR, CABECERA_RESPALDOS); const q = filaPor_(hR, 'id', id);
  let file = null; if (q && q.fila.id_archivo) { try { file = DriveApp.getFileById(String(q.fila.id_archivo)); file.setContent(contenido); } catch (e) { file = null; } }
  if (!file) file = subcarpeta_(DriveApp.getFolderById(CONFIG.FOLDER_ID), 'respaldos_telefones').createFile(Utilities.newBlob(contenido, 'application/json', 'respaldo_' + id + '.json'));
  const v = { id: id, estancia: CONFIG.ESTANCIA, tipo_evento: body.tipo_evento || '', estado_local: body.estado_local || '', edicion: String(!!body.edicion), respondente: (u && u.nome) || body.respondente || '', version: version, actualizado_en: body.actualizado_en || '', recibido_en: new Date(), id_archivo: file.getId(), url: file.getUrl(), tamano_kb: Math.round(contenido.length / 1024), dispositivo: body.dispositivo || '', app_version: body.app_version || '', usuario: (u && u.usuario) || '', publicar: body.publicar == null ? '' : String(!!body.publicar), repetido: body.repetido ? 'sim' : '' };
  const fila = cab.map(k => (k in v) ? v[k] : ''); if (q) hR.getRange(q.nro, 1, 1, fila.length).setValues([fila]); else hR.appendRow(fila);
  return json_({ ok: true, mensaje: 'cópia guardada', id_archivo: file.getId() });
}
function borrarRespaldo_(ss, id) { const hR = ss.getSheetByName('respaldos'); const q = filaPor_(hR, 'id', id); if (!q) return false; if (q.fila.id_archivo) { try { DriveApp.getFileById(String(q.fila.id_archivo)).setTrashed(true); } catch (e) {} } hR.deleteRow(q.nro); return true; }
function recuperar_(body, u) {
  const ss = planilla_(); const desde = String(body.desde || '');
  const registros = filasDe_(ss, 'registros').filter(o => o.id && !/^RASCUNHO/.test(String(o.estado_registro || '')) && (!desde || String(o.fecha_evento).slice(0, 10) >= desde)).map(o => ({ id: o.id, version: Number(o.version) || 1, tipo_evento: o.tipo_evento, fecha_evento: String(o.fecha_evento).slice(0, 10), estancia: CONFIG.ESTANCIA, respondente: o.respondente, recibido_en: o.actualizado_en_servidor || o.recibido_en }));
  const respaldos = filasDe_(ss, 'respaldos').filter(o => o.id).map(o => ({ id: o.id, version: Number(o.version) || 0, tipo_evento: o.tipo_evento, estado_local: o.estado_local, edicion: String(o.edicion) === 'true', estancia: CONFIG.ESTANCIA, respondente: o.respondente, actualizado_en: o.actualizado_en, tamano_kb: o.tamano_kb }));
  return json_({ ok: true, estancia: CONFIG.ESTANCIA, registros: registros, respaldos: respaldos });
}
// v1.6 · sincronização entre telefones (a cada minuto com o app aberto): só a lista (sem conteúdo) dos registros publicados
// e das cópias de rascunhos/registros sem publicar de TODA a equipe. O telefone baixa sozinho o que é da própria pessoa e mostra
// o resto em «Na nuvem · da equipe» (toque para trazer, com recuperar_items). As sessões de módulo (auditoria, desmama…) ficam fora.
function syncLista_(u) {
  const ss = planilla_(); const lim = new Date(Date.now() - 120 * 86400000); const limTxt = Utilities.formatDate(lim, CONFIG.TZ, 'yyyy-MM-dd');
  const registros = filasDe_(ss, 'registros').filter(o => o.id && (String(o.fecha_evento).slice(0, 10) >= limTxt || String(o.actualizado_en_servidor || o.recibido_en || '').slice(0, 10) >= limTxt))
    .map(o => ({ id: o.id, version: Number(o.version) || 1, estado_registro: o.estado_registro || '', tipo_evento: o.tipo_evento, fecha_evento: String(o.fecha_evento).slice(0, 10), respondente: o.respondente || '', usuario: o.usuario || '', actualizado: String(o.actualizado_en_servidor || o.recibido_en || '') }));
  const respaldos = filasDe_(ss, 'respaldos').filter(o => o.id && !/^sessao_/.test(String(o.tipo_evento || '')))
    .map(o => ({ id: o.id, version: Number(o.version) || 0, tipo_evento: o.tipo_evento, estado_local: o.estado_local, edicion: String(o.edicion) === 'true', respondente: o.respondente || '', usuario: o.usuario || '', actualizado_en: String(o.actualizado_en || '') }));
  return json_({ ok: true, usuario: perfilPublico_(u), registros: registros, respaldos: respaldos, agora: new Date().toISOString() });
}
// ===== v1.8 · aviso de registros parados =====
// Roda a cada hora (instale uma vez com instalarAvisoPendentes). Olha a aba «respaldos»: registro completo (estado «pendiente»)
// salvo no telefone há mais de HORAS_PARADO horas e que não chegou ao banco = algo travou (sem sinal por muito tempo, erro ao
// enviar, app antigo que esperava o segundo toque). Manda um e-mail quando aparece um parado novo e, se ainda houver parados,
// um resumo por dia às 7 h. Destino: Propriedade do script ALERTA_EMAIL, senão MAIL_DEFAULT, senão o dono do script.
const HORAS_PARADO = 6;
function vigiarPendentes() {
  const ss = planilla_(); const agora = new Date(); const props = PropertiesService.getScriptProperties();
  const noBanco = {}; filasDe_(ss, 'registros').forEach(r => { if (r.id) noBanco[r.id] = 1; });
  const parados = filasDe_(ss, 'respaldos').filter(o => o.id && !noBanco[o.id] && String(o.estado_local) === 'pendiente' && String(o.edicion) !== 'true' && !o.repetido)
    .map(o => ({ o: o, quando: new Date(String(o.actualizado_en || o.recibido_en)) }))
    .filter(x => !isNaN(x.quando) && (agora - x.quando) > HORAS_PARADO * 3600000)
    .sort((a, b) => a.quando - b.quando);
  let vistos = {}; try { vistos = JSON.parse(props.getProperty('AVISO_PARADOS') || '{}'); } catch (e) {}
  const atuais = {}; parados.forEach(x => { atuais[x.o.id] = vistos[x.o.id] || agora.toISOString(); });
  props.setProperty('AVISO_PARADOS', JSON.stringify(atuais));
  const novos = parados.filter(x => !vistos[x.o.id]);
  const hoje = Utilities.formatDate(agora, CONFIG.TZ, 'yyyy-MM-dd'); const hora = Number(Utilities.formatDate(agora, CONFIG.TZ, 'H'));
  const resumoDia = parados.length && hora >= 7 && props.getProperty('AVISO_PARADOS_DIA') !== hoje;
  if (!novos.length && !resumoDia) return { parados: parados.length, enviado: false };
  const to = prop_('ALERTA_EMAIL') || mailDefault_() || Session.getEffectiveUser().getEmail(); if (!to) return { parados: parados.length, enviado: false, erro: 'sem e-mail' };
  const porPessoa = {}; parados.forEach(x => { const k = x.o.respondente || x.o.usuario || '(sem nome)'; (porPessoa[k] = porPessoa[k] || []).push(x); });
  const linhas = []; Object.keys(porPessoa).forEach(p => { linhas.push('', p + ' — ' + porPessoa[p].length + (porPessoa[p].length === 1 ? ' registro' : ' registros') + ':');
    porPessoa[p].forEach(x => { const h = Math.round((agora - x.quando) / 3600000); const ja = String(x.o.publicar) === 'true' ? 'já tentou enviar' : String(x.o.publicar) === 'false' ? 'ainda não mandou ao banco (app antigo)' : '';
      linhas.push('  • ' + etiqueta_(x.o.tipo_evento) + ' · salvo em ' + Utilities.formatDate(x.quando, CONFIG.TZ, 'dd/MM HH:mm') + ' (há ' + (h < 48 ? h + ' h' : Math.round(h / 24) + ' dias') + ')' + (ja ? ' · ' + ja : '') + (novos.some(n => n.o.id === x.o.id) ? ' · NOVO' : '')); }); });
  const asunto = 'Itaverá: ' + parados.length + (parados.length === 1 ? ' registro parado' : ' registros parados') + ' sem chegar ao banco de dados';
  const corpo = 'Estes registros estão completos e salvos no telefone (com cópia na nuvem), mas há mais de ' + HORAS_PARADO + ' h não chegam ao banco de dados.\n' + linhas.join('\n') +
    '\n\nO que fazer: pedir à pessoa que abra o app com sinal e deixe aberto alguns minutos (o app manda sozinho). Se continuar, ver a aba «log» ou chamar o suporte.\n\nAviso automático do servidor Itaverá (função vigiarPendentes, a cada hora).';
  MailApp.sendEmail({ to: to, subject: asunto, body: corpo });
  if (resumoDia) props.setProperty('AVISO_PARADOS_DIA', hoje);
  return { parados: parados.length, novos: novos.length, enviado: true, para: to };
}
// Rodar UMA vez no editor (Executar › instalarAvisoPendentes): cria o gatilho de hora em hora e já faz a primeira conferência.
function instalarAvisoPendentes() {
  ScriptApp.getProjectTriggers().filter(t => t.getHandlerFunction() === 'vigiarPendentes').forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('vigiarPendentes').timeBased().everyHours(1).create();
  const r = vigiarPendentes(); Logger.log('Aviso instalado (a cada hora). Agora: ' + JSON.stringify(r)); return r;
}
function idArchivo_(o) { if (o.id_json) return String(o.id_json); const m = /\/d\/([A-Za-z0-9_-]+)/.exec(String(o.url_json || '')) || /[?&]id=([A-Za-z0-9_-]+)/.exec(String(o.url_json || '')); return m ? m[1] : ''; }
function recuperarItems_(body, u) {
  const ss = planilla_(); const items = (body.items || []).slice(0, 10); const out = [];
  items.forEach(it => { try { const fuente = it.fuente === 'respaldo' ? 'respaldo' : 'registro'; const q = filaPor_(ss.getSheetByName(fuente === 'respaldo' ? 'respaldos' : 'registros'), 'id', it.id); if (!q) return; const o = q.fila; const fid = fuente === 'respaldo' ? String(o.id_archivo || '') : idArchivo_(o); if (!fid) return; const contenido = JSON.parse(DriveApp.getFileById(fid).getBlob().getDataAsString('UTF-8')); out.push({ id: it.id, fuente: fuente, contenido: contenido, recibido_en: o.actualizado_en_servidor || o.recibido_en || '', actualizado_en: o.actualizado_en || '' }); } catch (e) { Logger.log('recuperar ' + it.id + ': ' + e); } });
  return json_({ ok: true, items: out });
}
// Consulta simples (com senha): registros publicados num período, sem fotos
function consulta_(body) { const desde = String(body.desde || '0000-00-00'), hasta = String(body.hasta || '9999-99-99'); const ss = planilla_(); const regs = filasDe_(ss, 'registros').filter(o => !/^RASCUNHO/.test(String(o.estado_registro || '')) && String(o.fecha_evento) >= desde && String(o.fecha_evento) <= hasta); return json_({ ok: true, desde: desde, hasta: hasta, cantidad: regs.length, registros: regs, planilla: ss.getUrl() }); }
// Último peso de balança de cada brinco (eventos_animal) nos 'dias' anteriores a 'fecha' (padrão 60)
function pesos_(body) {
  const ides = (body.ides || []).map(x => String(x).replace(/\s+/g, '')).filter(Boolean).slice(0, 5000); if (!ides.length) return json_({ ok: false, error: 'sem identificações' });
  const hasta = String(body.fecha || '').slice(0, 10) || Utilities.formatDate(new Date(), CONFIG.TZ, 'yyyy-MM-dd'); const dias = Math.min(Math.max(Number(body.dias) || 60, 1), 365);
  const d1 = new Date(hasta + 'T12:00:00'); const desde = Utilities.formatDate(new Date(d1.getTime() - dias * 86400000), CONFIG.TZ, 'yyyy-MM-dd'); const excluir = String(body.excluir || '');
  const out = {}; const ss = planilla_(); const h = ss.getSheetByName('eventos_animal'); if (!h || h.getLastRow() < 2) return json_({ ok: true, pesos: out, desde: desde, hasta: hasta, encontrados: 0, buscados: ides.length });
  const v = h.getRange(1, 1, h.getLastRow(), h.getLastColumn()).getValues(); const cab = v[0].map(String); const ix = {}; cab.forEach((k, i) => ix[k] = i); const g = (row, k) => { const i = ix[k]; return i === undefined ? '' : row[i]; };
  const ft = x => (x instanceof Date) ? Utilities.formatDate(x, CONFIG.TZ, 'yyyy-MM-dd') : String(x || '').slice(0, 10); const set = {}; ides.forEach(i => set[i] = true);
  for (let i = 1; i < v.length; i++) { const row = v[i]; const ide = String(g(row, 'brinco') || '').replace(/\s+/g, ''); if (!set[ide]) continue; const p = g(row, 'peso_kg'); if (p === '' || p == null || isNaN(Number(p)) || Number(p) <= 0) continue; if (String(g(row, 'peso_fuente') || 'bascula') !== 'bascula') continue; if (excluir && String(g(row, 'registro_id')) === excluir) continue; const f = ft(g(row, 'fecha_evento')); if (f < desde || f > hasta) continue; const clave = f + ' ' + String(g(row, 'hora') || ''); const prev = out[ide]; if (!prev || clave > prev._k) out[ide] = { peso_kg: Number(p), fecha: f, tipo_evento: String(g(row, 'tipo_evento') || ''), registro_id: String(g(row, 'registro_id') || ''), _k: clave }; }
  Object.keys(out).forEach(k => delete out[k]._k); return json_({ ok: true, pesos: out, desde: desde, hasta: hasta, dias: dias, encontrados: Object.keys(out).length, buscados: ides.length });
}

/* ===================== planilha e utilidades ===================== */
function planilla_() {
  if (CONFIG.SHEET_ID) return SpreadsheetApp.openById(CONFIG.SHEET_ID);
  const props = PropertiesService.getScriptProperties(); let id = props.getProperty('SHEET_ID'); if (id) { try { return SpreadsheetApp.openById(id); } catch (e) { id = null; } }
  const folder = DriveApp.getFolderById(CONFIG.FOLDER_ID); const it = folder.getFilesByType(MimeType.GOOGLE_SHEETS);
  while (it.hasNext()) { const f = it.next(); if (f.getName() === CONFIG.SHEET_NAME) { props.setProperty('SHEET_ID', f.getId()); return SpreadsheetApp.openById(f.getId()); } }
  const ss = SpreadsheetApp.create(CONFIG.SHEET_NAME); try { DriveApp.getFileById(ss.getId()).moveTo(folder); } catch (e) { Logger.log('AVISO: não foi possível mover a planilha para a pasta (' + e + ').'); }
  hoja_(ss, 'registros', CABECERA_REGISTROS); const def = ss.getSheetByName('Hoja 1') || ss.getSheetByName('Sheet1') || ss.getSheetByName('Página1'); if (def && ss.getSheets().length > 1) ss.deleteSheet(def);
  props.setProperty('SHEET_ID', ss.getId()); return ss;
}
// Executar uma vez à mão (Executar › probarConfiguracion) para autorizar permissões e verificar pasta + planilha.
// Para ver/criar a aba de usuários sem esperar o primeiro login: Executar › criarUsuarios
function criarUsuarios() { const ss = planilla_(); usuarios_(ss).forEach(u => Logger.log(u.nome + ' · código ' + u.codigo + ' · ' + (u.ativo ? 'ativo' : 'inativo') + ' · ' + u.modulos.join(', '))); return ss.getUrl(); }
function probarConfiguracion() {
  const cuenta = Session.getEffectiveUser().getEmail(); Logger.log('Conta que executa o script: ' + cuenta);
  const folder = DriveApp.getFolderById(CONFIG.FOLDER_ID); Logger.log('Pasta: ' + folder.getName() + ' -> ' + folder.getUrl());
  try { const t = folder.createFile('teste_permissoes.txt', 'ok'); t.setTrashed(true); Logger.log('Permissão de escrita na pasta: OK'); } catch (e) { Logger.log('ERRO: a conta ' + cuenta + ' NÃO pode escrever na pasta (' + e + ').'); throw e; }
  const ss = planilla_(); ['registros', 'eventos_animal', 'animais', 'lotes', 'caminhoes', 'cotas', 'fotos', 'respaldos', 'log'].forEach(n => hoja_(ss, n, { registros: CABECERA_REGISTROS, eventos_animal: CABECERA_EVENTOS, animais: CABECERA_ANIMAIS, lotes: CABECERA_LOTES, caminhoes: CABECERA_CAMIONES, cotas: CABECERA_COTAS, fotos: CABECERA_FOTOS, respaldos: CABECERA_RESPALDOS, log: CABECERA_LOG }[n]));
  Logger.log('Planilha: ' + ss.getName() + ' -> ' + ss.getUrl()); const us = usuarios_(ss); Logger.log('Usuários: ' + us.map(x => x.nome + ' (' + (x.ativo ? x.modulos.join(',') || 'nenhum módulo' : 'inativo') + ')').join(' · ') + ' — códigos na aba "usuarios"'); if (!archivo_(folder, 'base_itavera.json')) Logger.log('AVISO: ainda não há base_itavera.json na pasta (o app usa a base embutida).');
  return ss.getUrl();
}
function hora_(iso) { try { return Utilities.formatDate(new Date(iso), CONFIG.TZ, 'HH:mm'); } catch (e) { return ''; } }
function hoja_(ss, nombre, cabecera) { let h = ss.getSheetByName(nombre); if (!h) { h = ss.insertSheet(nombre); h.appendRow(cabecera); h.setFrozenRows(1); } return h; }
function cabecera_(h, esperada) { let cab = h.getLastColumn() > 0 ? h.getRange(1, 1, 1, h.getLastColumn()).getValues()[0].map(String) : []; const faltan = esperada.filter(k => cab.indexOf(k) < 0); if (faltan.length) { h.getRange(1, cab.length + 1, 1, faltan.length).setValues([faltan]); cab = cab.concat(faltan); } return cab; }
function borrarFilasPorId_(h, id) { const n = h.getLastRow() - 1; if (n < 1) return; const ids = h.getRange(2, 1, n, 1).getValues(); for (let i = n - 1; i >= 0; i--) if (ids[i][0] === id) h.deleteRow(i + 2); }
function subcarpeta_(root, nombre) { const it = root.getFoldersByName(nombre); return it.hasNext() ? it.next() : root.createFolder(nombre); }
function papelera_(url) { const s = String(url || ''); const m = /\/d\/([A-Za-z0-9_-]+)/.exec(s) || /\/folders\/([A-Za-z0-9_-]+)/.exec(s) || /[?&]id=([A-Za-z0-9_-]+)/.exec(s); if (!m) return; try { DriveApp.getFileById(m[1]).setTrashed(true); } catch (e) { try { DriveApp.getFolderById(m[1]).setTrashed(true); } catch (x) {} } }
function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function etiqueta_(t) { return { entrada: 'Entrada pasto', salida: 'Saída de animais', mortalidad: 'Mortandade', nacimiento: 'Nascimento', enfermidade: 'Enfermidade', medicamento: 'Enfermidade e medicação', transf_pasto: 'Transferência de pasto', transf_lote: 'Transferência entre lotes', reprodutivo: 'Protocolo reprodutivo', pesaje_simple: 'Pesagem', perdida_boton: 'Perda de brinco', auditoria: 'Vacinação e auditoria', desmama: 'Desmama', descarte: 'Decisão de descarte' }[t] || t; }
function fecha_(iso) { return iso ? String(iso).slice(0, 10).split('-').reverse().join('/') : ''; }
function resumen_(r) {
  const d = r.datos || {}; let s = etiqueta_(r.tipo_evento) + ' · Itaverá · ' + fecha_(r.fecha_evento) + '\nRegistra: ' + r.respondente + (r.lote_controlpasto ? ' · Lote ' + r.lote_controlpasto : '') + (r.piquete ? ' · Pasto ' + r.piquete : '') + '\n';
  if (d.chapa_camion) s += 'Placa(s) ' + d.chapa_camion + ' · COTA(s) ' + (d.cota_nro || d.cota_qr || '—') + (d.raza ? ' · Raça: ' + d.raza : '') + '\n';
  if (d.ids_individuales) s += (d.cantidad_animales != null ? d.cantidad_animales + ' animais contados · ' : '') + d.ids_individuales.length + ' no arquivo da balança' + (d.peso_promedio_kg != null ? ' · ' + d.peso_promedio_kg + ' kg méd.' : '') + '\n';
  if (r.tipo_evento === 'mortalidad') s += (d.tipo_morte === 'natimorto' ? 'Natimorto · mãe ' : 'Animal ') + (d.nro_boton || '') + (d.causa_probable ? ' · ' + d.causa_probable : '') + (d.ubicacion ? '\nLocal: https://maps.google.com/?q=' + d.ubicacion.lat + ',' + d.ubicacion.lon : '') + '\n';
  if (r.tipo_evento === 'nacimiento') s += 'Mãe ' + (d.nro_madre || '') + ' · filho ' + (d.nro_cria || '') + ' ' + (d.sexo_cria || '') + ' ' + (d.raca_cria || '') + '\n';
  if (r.tipo_evento === 'enfermidade') s += (d.tipo_enfermidade || '') + ': ' + (d.brincos || []).join(', ') + '\n';
  if (r.tipo_evento === 'medicamento') s += (d.enfermidade ? 'Enfermidade: ' + d.enfermidade + ' · ' : d.motivo === 'rotina' ? 'Rotina' + (d.rotina ? ' (' + d.rotina + ')' : '') + ' · ' : '') + (d.com_medicacao === false ? 'sem medicação · ' + (d.animales || []).length + ' animais' : (d.aplicaciones || []).length + ' aplicações · ' + (d.medicamentos || []).join(', ')) + '\n';
  if (r.tipo_evento === 'transf_pasto') s += 'Lote ' + d.lote + ': ' + d.pasto_origen + ' → ' + d.pasto_destino + ' · ' + (d.cabecas || '') + ' cab. · ' + (d.peso_estimado_kg || '') + ' kg\n';
  if (r.tipo_evento === 'transf_lote') s += (d.brincos || []).join(', ') + ': ' + d.lote_origen + ' → ' + d.lote_destino + '\n';
  if (r.tipo_evento === 'reprodutivo') s += (d.protocolo === 'iatf' ? 'IATF · touro ' + (d.touros || []).join(', ') : 'Diagnóstico · ' + (d.prenhes || 0) + ' prenhes / ' + (d.vazias || 0) + ' vazias') + ' · ' + (d.filas || []).length + ' vacas\n';
  if (r.tipo_evento === 'auditoria') s += (d.lotes || []).length + ' lotes · ' + (d.total_lidos || 0) + ' lidos · ' + (d.total_faltantes || 0) + ' faltaram · ' + (d.total_extras || 0) + ' de outro lote' + (d.vacina ? ' · ' + d.vacina : '') + '\n';
  if (r.tipo_evento === 'desmama') s += (d.pares || []).length + ' pares vaca-bezerro' + (d.peso_medio != null ? ' · ' + d.peso_medio + ' kg méd.' : '') + '\n';
  if (r.tipo_evento === 'descarte') { ((d.itens && d.itens.length) ? d.itens : (d.animal ? [{ animal: d.animal, decisao: d.decisao, motivo: d.motivo }] : [])).forEach(it => { s += 'Vaca ' + ((it.animal || {}).nro || '') + ': ' + (it.decisao === 'descartar' ? 'DESCARTAR' + (it.motivo ? ' (' + it.motivo + ')' : '') : 'manter') + '\n'; }); if (d.lote_destino) s += 'Descartadas passam para o lote ' + d.lote_destino + '\n'; }
  if (r.tipo_evento === 'perdida_boton') s += 'Brinco perdido: ' + (d.nro_boton || '') + (d.brinco_novo ? ' → ' + d.brinco_novo : '') + '\n';
  if (r.observaciones) s += 'Obs.: ' + r.observaciones + '\n';
  return s + 'ID ' + r.id + (r.version > 1 ? ' · versão ' + r.version : '');
}
