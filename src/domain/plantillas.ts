import type { Documento, Empresa, Tercero } from './types'
import { totales } from './calculo'
import { cedula, enLetras, fechaLarga, idTexto, municipio, nombreVisible, pesos } from './formato'

/**
 * Plantillas legales. Formato del cuerpo:
 *   "## Título" cláusula · "- texto" viñeta · {{variable}} dato · {{tabla}} productos elegidos.
 */
export interface Campo { k: string; label: string; def?: string; largo?: boolean; tipo?: 'texto' | 'fecha' | 'valor' | 'numero' }
export interface Plantilla { id: string; nombre: string; grupo: string; ayuda: string; firmas: 'ambas' | 'empresa' | 'tercero'; partes?: [string, string]; campos: Campo[]; cuerpo: string }

const f = (k: string, label: string, def = '', tipo: Campo['tipo'] = 'texto'): Campo => ({ k, label, def, tipo })
const L = (k: string, label: string, def = ''): Campo => ({ k, label, def, largo: true })

const comparecen = (a: string, b: string) => `Entre los suscritos, {{empresa_comparece}}, con domicilio en {{empresa_ciudad}}, quien en adelante se denominará **${a}**; y {{tercero_comparece}}, con domicilio en {{tercero_ciudad}}, quien en adelante se denominará **${b}**, se celebra el presente documento, que se rige por las siguientes cláusulas:`
const datos = `## Protección de datos personales
Las partes tratarán los datos personales a los que accedan conforme a la Ley 1581 de 2012 y el Decreto 1074 de 2015, solo para ejecutar este documento y con medidas de seguridad adecuadas. Los datos de salud son datos sensibles y exigen autorización expresa del titular o una causa legal que permita su tratamiento.`
const confid = `## Confidencialidad
Cada parte mantendrá en reserva la información técnica, comercial, financiera o de salud que conozca con ocasión de este documento, y la usará solo para cumplirlo. Esta obligación se mantiene durante {{confidencialidad}} después de la terminación y no cubre la información pública ni la que exija una autoridad competente.`
const cfConf = f('confidencialidad', 'Duración de la reserva', 'dos (2) años')
const cierre = `## Solución de controversias
Las diferencias se resolverán primero por arreglo directo, dentro de los quince (15) días hábiles siguientes al reclamo escrito. Si no hay acuerdo, las partes acudirán a conciliación ante un centro autorizado en {{ciudad}} y, agotada esta, a la justicia ordinaria.
## Notificaciones
Las comunicaciones se enviarán a: **{{empresa}}**, {{empresa_correo}}, {{empresa_telefono}}; y **{{tercero}}**, {{tercero_correo}}, {{tercero_telefono}}.
## Firma y perfeccionamiento
El documento se perfecciona con la firma de las partes. Podrá firmarse de forma manuscrita o electrónica, con los efectos previstos en la Ley 527 de 1999. Se firma en {{ciudad}}, el {{fecha}}.`
const independencia = `## Independencia
Este contrato es de naturaleza civil o comercial. No genera relación laboral entre las partes ni con el personal que cada una emplee, y cada una responde por los salarios, prestaciones y aportes a seguridad social que le correspondan.`
const terminacion = `## Terminación
El contrato termina por cumplimiento del objeto, por mutuo acuerdo escrito, por vencimiento del plazo, o por incumplimiento grave no corregido dentro de los diez (10) días hábiles siguientes al requerimiento escrito. En todo caso se pagará lo efectivamente ejecutado y recibido a satisfacción.`
const penal = `## Cláusula penal
El incumplimiento injustificado de las obligaciones principales dará lugar al pago del {{penal}} del valor del contrato, sin perjuicio de exigir el cumplimiento o la indemnización de perjuicios mayores que se demuestren.`
const cPenal = f('penal', 'Cláusula penal', 'diez por ciento (10%)')
const valor = `## Valor
El valor es de **{{valor}}** ({{valor_letras}}). Los impuestos se liquidarán según la ley y la calidad tributaria de cada parte.`
const cv = f('valor', 'Valor total', '', 'valor')
const firm = [f('firmante', 'Quién firma por la otra parte'), f('firmante_id', 'Documento de quien firma')]
const ciu = f('ciudad', 'Ciudad de firma')

export const PLANTILLAS: Plantilla[] = [
  { id: 'compraventa', nombre: 'Contrato de compraventa de equipos', grupo: 'Contratos', ayuda: 'Venta de equipos médicos, de laboratorio u odontológicos', firmas: 'ambas', partes: ['EL VENDEDOR', 'EL COMPRADOR'],
    campos: [...firm, L('objeto', 'Equipos objeto de la venta'), cv, L('pago', 'Forma de pago', '50% de anticipo a la firma y 50% contra entrega e instalación'), f('entrega', 'Plazo de entrega', 'treinta (30) días calendario'), f('lugar', 'Lugar de entrega'), f('garantia', 'Garantía', 'doce (12) meses'), cPenal, ciu],
    cuerpo: `${comparecen('EL VENDEDOR', 'EL COMPRADOR')}
## Objeto
EL VENDEDOR transfiere a EL COMPRADOR la propiedad de los siguientes bienes: {{objeto}}
{{tabla}}
${valor}
## Forma de pago
{{pago}}. El pago se hará a la cuenta que informe EL VENDEDOR por los canales de notificación de este contrato.
## Entrega e instalación
La entrega se hará dentro de {{entrega}}, contados desde el pago del anticipo o la firma, en {{lugar}}. Se dejará constancia en un acta con marca, modelo, serie, accesorios y pruebas de funcionamiento. El riesgo sobre los bienes pasa a EL COMPRADOR con la entrega.
## Obligaciones de EL VENDEDOR
- Entregar bienes nuevos, originales y conformes con la oferta, salvo que se pacte otra condición por escrito.
- Entregar, cuando el bien lo requiera, copia del registro sanitario o permiso de comercialización del INVIMA, según el Decreto 4725 de 2005.
- Entregar manuales en español, certificados disponibles y recomendaciones de mantenimiento.
- Capacitar al personal que designe EL COMPRADOR en el uso básico del equipo.
## Obligaciones de EL COMPRADOR
- Pagar el valor en la forma pactada.
- Disponer del espacio, la red eléctrica y las condiciones ambientales que indique el fabricante.
- Operar los equipos con personal idóneo y cumplir el plan de mantenimiento.
- Informar los eventos o incidentes asociados al dispositivo según su programa de tecnovigilancia.
## Garantía
Los equipos tienen garantía de {{garantia}} desde la entrega, por defectos de fabricación o funcionamiento. No cubre consumibles, desgaste normal, golpes, variaciones eléctricas, uso contrario al manual ni intervenciones de terceros no autorizados.
## Reserva de dominio
EL VENDEDOR conserva la propiedad de los bienes hasta recibir el pago total del precio.
${penal}
${terminacion}
${datos}
${cierre}` },

  { id: 'software', nombre: 'Contrato de desarrollo de software', grupo: 'Contratos', ayuda: 'Software a la medida, con entregas y propiedad intelectual', firmas: 'ambas', partes: ['EL DESARROLLADOR', 'EL CLIENTE'],
    campos: [...firm, L('objeto', 'Qué se va a desarrollar'), L('entregables', 'Entregables', 'aplicación funcional, manual de usuario, capacitación y acceso de administrador'), cv, L('pago', 'Forma de pago', '40% al inicio, 30% con la versión de prueba y 30% con la entrega final'), f('plazo', 'Plazo', 'noventa (90) días calendario'), f('soporte', 'Soporte incluido', 'tres (3) meses'), cfConf, cPenal, ciu],
    cuerpo: `${comparecen('EL DESARROLLADOR', 'EL CLIENTE')}
## Objeto
EL DESARROLLADOR se obliga a diseñar, desarrollar, probar y entregar a EL CLIENTE: {{objeto}}
{{tabla}}
## Entregables
Se entregará: {{entregables}}. El alcance es el descrito en la propuesta aceptada por EL CLIENTE, que hace parte de este contrato.
${valor}
## Forma de pago
{{pago}}.
## Plazo
El plazo de ejecución es de {{plazo}}, contado desde el pago inicial y la entrega de la información necesaria por parte de EL CLIENTE. Los retrasos de EL CLIENTE en entregar información o aprobaciones amplían el plazo en el mismo tiempo.
## Pruebas y aceptación
EL CLIENTE tendrá diez (10) días hábiles desde cada entrega para probarla y reportar por escrito los errores frente al alcance. Vencido ese término sin observaciones, la entrega se entiende aceptada.
## Cambios de alcance
Toda función no incluida en el alcance se cotizará por separado y se ejecutará solo con aprobación escrita de EL CLIENTE.
## Propiedad intelectual
Con el pago total, EL DESARROLLADOR transfiere a EL CLIENTE los derechos patrimoniales sobre el software desarrollado de forma específica para este contrato, para uso en cualquier territorio y por el término máximo de protección legal. Los derechos morales permanecen en sus autores. EL DESARROLLADOR conserva la titularidad de sus componentes, librerías y herramientas preexistentes, y otorga a EL CLIENTE una licencia de uso no exclusiva y sin límite de tiempo sobre ellos. El software de terceros o de código abierto se rige por sus propias licencias. Para que la transferencia tenga efectos ante terceros, las partes podrán registrar este contrato en la Dirección Nacional de Derecho de Autor.
## Garantía y soporte
EL DESARROLLADOR corregirá sin costo los errores del software durante {{soporte}} después de la entrega final. No incluye funciones nuevas, fallas de servicios de terceros ni cambios hechos por personas ajenas a EL DESARROLLADOR.
## Costos de terceros
El alojamiento, los dominios, las licencias, las pasarelas de pago y servicios similares son a cargo de EL CLIENTE, salvo que la propuesta indique lo contrario.
${confid}
${datos}
Cuando EL DESARROLLADOR trate datos personales por cuenta de EL CLIENTE actuará como encargado del tratamiento, siguiendo las instrucciones de EL CLIENTE como responsable.
${independencia}
${penal}
${terminacion}
${cierre}` },

  { id: 'marketing', nombre: 'Contrato de marketing digital', grupo: 'Contratos', ayuda: 'Redes, pauta, contenido y marketing médico', firmas: 'ambas', partes: ['LA AGENCIA', 'EL CLIENTE'],
    campos: [...firm, L('objeto', 'Servicios incluidos'), cv, f('periodo', 'Periodicidad del pago', 'mensual, dentro de los cinco (5) primeros días de cada mes'), f('plazo', 'Duración', 'seis (6) meses'), f('revisiones', 'Rondas de cambios por pieza', 'dos (2)'), f('preaviso', 'Preaviso para terminar', 'treinta (30) días calendario'), cfConf, ciu],
    cuerpo: `${comparecen('LA AGENCIA', 'EL CLIENTE')}
## Objeto
LA AGENCIA prestará a EL CLIENTE los siguientes servicios de marketing digital: {{objeto}}
{{tabla}}
${valor}
## Forma de pago
El pago será {{periodo}}. La mora mayor a diez (10) días permite a LA AGENCIA suspender el servicio hasta el pago.
## Inversión en pauta
El presupuesto de anuncios en Meta, Google u otras plataformas no está incluido en el valor, salvo pacto escrito. EL CLIENTE lo paga directamente a cada plataforma o lo entrega de forma anticipada.
## Duración
El contrato dura {{plazo}} desde su firma. Cualquiera de las partes puede terminarlo con aviso escrito de {{preaviso}}.
## Obligaciones de LA AGENCIA
- Presentar un plan de trabajo y ejecutar las actividades aprobadas.
- Entregar un informe periódico de resultados con las métricas acordadas.
- Usar las cuentas y accesos de EL CLIENTE solo para prestar el servicio.
## Obligaciones de EL CLIENTE
- Entregar a tiempo la información, las imágenes, los accesos y las aprobaciones.
- Garantizar que tiene los derechos y las autorizaciones sobre el material que entrega.
- Responder por la veracidad de la información de sus productos y servicios.
## Aprobaciones
Cada pieza incluye {{revisiones}} rondas de cambios. Los cambios adicionales se cotizan por separado.
## Publicidad de servicios de salud
Cuando la publicidad se refiera a servicios, profesionales, medicamentos o dispositivos de salud, el contenido será veraz y verificable, y respetará la normativa sanitaria y ética aplicable. No se prometerán resultados. EL CLIENTE entregará los permisos y registros que se necesiten. El uso de imágenes o testimonios de pacientes requiere su autorización previa, expresa y escrita.
## Resultados
LA AGENCIA asume obligaciones de medio y no de resultado. No garantiza un número determinado de ventas, seguidores o posiciones en buscadores, que dependen también de factores ajenos a su control.
## Propiedad de cuentas y contenidos
Las cuentas, los dominios y las bases de datos de EL CLIENTE son de su propiedad. Las piezas finales pasan a EL CLIENTE con el pago del periodo correspondiente. LA AGENCIA podrá mostrarlas en su portafolio, salvo oposición escrita.
${confid}
${datos}
${independencia}
${terminacion}
${cierre}` },

  { id: 'mantenimiento', nombre: 'Contrato de mantenimiento de equipos', grupo: 'Contratos', ayuda: 'Mantenimiento preventivo y correctivo', firmas: 'ambas', partes: ['EL CONTRATISTA', 'EL CONTRATANTE'],
    campos: [...firm, L('objeto', 'Equipos cubiertos'), cv, L('pago', 'Forma de pago', 'Pagos iguales después de cada visita, contra informe técnico'), f('frecuencia', 'Frecuencia de visitas', 'una (1) visita cada cuatro (4) meses'), f('respuesta', 'Tiempo de respuesta a fallas', 'cuarenta y ocho (48) horas hábiles'), f('plazo', 'Duración', 'un (1) año'), cPenal, ciu],
    cuerpo: `${comparecen('EL CONTRATISTA', 'EL CONTRATANTE')}
## Objeto
EL CONTRATISTA prestará el servicio de mantenimiento preventivo y correctivo de los siguientes equipos: {{objeto}}
{{tabla}}
## Alcance
- **Preventivo:** {{frecuencia}}, con limpieza técnica, verificación, ajuste y pruebas de funcionamiento.
- **Correctivo:** atención de fallas reportadas, con tiempo de respuesta de {{respuesta}}.
- **Informe:** reporte técnico de cada intervención, para la hoja de vida del equipo.
${valor}
## Forma de pago
{{pago}}.
## Repuestos
Los repuestos y consumibles no están incluidos. Se cotizan por separado y se instalan solo con aprobación escrita de EL CONTRATANTE.
## Duración
El contrato dura {{plazo}} desde su firma y puede prorrogarse por acuerdo escrito.
## Obligaciones de EL CONTRATISTA
- Asignar personal técnico con la formación y el registro que exija la norma para cada tipo de equipo.
- Usar instrumentos de medición con calibración vigente cuando la actividad lo requiera.
- Cumplir las normas de bioseguridad y de seguridad y salud en el trabajo.
## Obligaciones de EL CONTRATANTE
- Facilitar el acceso a los equipos limpios, desinfectados y fuera de servicio en la fecha acordada.
- Suspender el uso de un equipo cuando el informe técnico lo recomiende.
${independencia}
${penal}
${terminacion}
${datos}
${cierre}` },

  { id: 'comodato', nombre: 'Contrato de comodato de equipos', grupo: 'Contratos', ayuda: 'Préstamo de equipos, común en laboratorios', firmas: 'ambas', partes: ['EL COMODANTE', 'EL COMODATARIO'],
    campos: [...firm, L('objeto', 'Equipos entregados'), f('valor', 'Valor comercial de los equipos', '', 'valor'), f('lugar', 'Lugar de uso'), f('plazo', 'Duración', 'doce (12) meses'), L('compromiso', 'Compromiso asociado (si aplica)', 'No se pacta compra mínima de insumos'), ciu],
    cuerpo: `${comparecen('EL COMODANTE', 'EL COMODATARIO')}
## Objeto
EL COMODANTE entrega a EL COMODATARIO, a título de comodato o préstamo de uso gratuito, los siguientes equipos: {{objeto}}
{{tabla}}
## Propiedad
Los equipos son y seguirán siendo propiedad de EL COMODANTE. EL COMODATARIO no puede venderlos, arrendarlos, prestarlos ni darlos en garantía. Si una autoridad pretende embargarlos, informará de inmediato que son de un tercero y avisará a EL COMODANTE.
## Valor de los bienes
Para efectos de seguro y reposición, los equipos se estiman en **{{valor}}** ({{valor_letras}}).
## Lugar de uso
Los equipos se usarán en {{lugar}} y no podrán trasladarse sin autorización escrita de EL COMODANTE.
## Duración
El comodato dura {{plazo}} desde la entrega, que constará en acta. Al terminar, EL COMODATARIO devolverá los equipos dentro de los cinco (5) días hábiles siguientes, en el estado en que los recibió, salvo el deterioro por uso normal.
## Compromiso asociado
{{compromiso}}.
## Obligaciones de EL COMODATARIO
- Usar los equipos según el manual y con personal idóneo.
- Cuidarlos con la máxima diligencia y mantenerlos asegurados contra hurto, incendio y daño eléctrico.
- Avisar cualquier falla dentro de las veinticuatro (24) horas siguientes y permitir las visitas técnicas.
- Responder por pérdida o daño que no provenga del uso normal.
## Obligaciones de EL COMODANTE
- Entregar los equipos en funcionamiento, con sus manuales y documentos sanitarios.
- Prestar el mantenimiento preventivo, salvo daños causados por mal uso.
${terminacion}
${cierre}` },

  { id: 'servicios', nombre: 'Contrato de prestación de servicios', grupo: 'Contratos', ayuda: 'General: consultoría, auditoría médica, asesoría', firmas: 'ambas', partes: ['EL CONTRATISTA', 'EL CONTRATANTE'],
    campos: [...firm, L('objeto', 'Servicio'), L('actividades', 'Actividades principales'), cv, L('pago', 'Forma de pago', 'Pagos mensuales contra informe de actividades'), f('plazo', 'Plazo'), cfConf, cPenal, ciu],
    cuerpo: `${comparecen('EL CONTRATISTA', 'EL CONTRATANTE')}
## Objeto
EL CONTRATISTA se obliga a prestar, con autonomía técnica y administrativa, el siguiente servicio: {{objeto}}
{{tabla}}
## Actividades
{{actividades}}
${valor}
## Forma de pago
{{pago}}.
## Plazo
El plazo es de {{plazo}}, contado desde la firma.
## Obligaciones de EL CONTRATISTA
- Ejecutar el servicio con calidad y oportunidad.
- Entregar los informes y soportes pactados.
- Acreditar el pago de sus aportes a seguridad social cuando la ley lo exija.
## Obligaciones de EL CONTRATANTE
- Entregar la información necesaria para el servicio.
- Pagar en los plazos acordados.
${confid}
${datos}
${independencia}
${penal}
${terminacion}
${cierre}` },

  { id: 'ops', nombre: 'Contrato de prestación de servicios (OPS)', grupo: 'Contratos', ayuda: 'Para tu equipo, con comisiones y sin vínculo laboral', firmas: 'ambas', partes: ['EL CONTRATANTE', 'EL CONTRATISTA'],
    campos: [L('objeto', 'Servicio', 'la gestión comercial, la administración de clientes y el manejo de redes sociales de las aplicaciones y marcas de EL CONTRATANTE'), f('inicio', 'Fecha de inicio', '', 'fecha'), f('etapa', 'Etapa inicial', 'treinta (30) días calendario'), f('honorarios', 'Honorarios de cada mes', '', 'valor'), f('pct_nuevo', 'Comisión por cliente nuevo', 'diez por ciento (10%)'), L('pct_alto', 'Comisión en meses de más ventas', 'no se pacta un porcentaje mayor.'), f('pct_recaudo', 'Comisión por recaudo puntual', 'uno por ciento (1%)'), f('pct_tarde', 'Comisión por recaudo después del corte', 'cero coma cinco por ciento (0,5%)'), f('gracia', 'Días de gracia después del corte', 'ocho (8) días calendario'), L('incentivos', 'Bonos por cumplimiento', 'No se pactan bonos adicionales.'), f('plazo', 'Duración total', 'seis (6) meses'), f('preaviso', 'Preaviso para terminar', 'diez (10) días calendario'), f('pago', 'Plazo para pagar la cuenta de cobro', 'cinco (5) días hábiles'), cfConf,
      L('marcas', 'Marcas en las que puede salir su imagen', 'BioFutbol, BioSOS, BIOadjudica, Biosoft, BIOAuditoría, BioAgente, BioDentis, BIOfinanzas, BioRX, BiOptica, Bio Contador y BIOMarketing'),
      L('vigencia_imagen', 'Cuánto tiempo se puede usar su imagen', 'durante todo el tiempo en que EL CONTRATANTE conserve, use o promueva esas marcas, productos o servicios, sin límite de número de publicaciones y sin exceder el término máximo de protección legal de las piezas'),
      f('sancion', 'Cláusula penal por divulgar información', 'tres (3) veces los honorarios mensuales'), ciu],
    cuerpo: `${comparecen('EL CONTRATANTE', 'EL CONTRATISTA')}
## Objeto
EL CONTRATISTA prestará a EL CONTRATANTE, de forma independiente y con autonomía técnica y administrativa, los siguientes servicios: {{objeto}}.
## Actividades
- Atender interesados, presentar las aplicaciones y elaborar cotizaciones, contratos y convenios con los modelos aprobados.
- Hacer seguimiento a los clientes a su cargo, recordar sus fechas de pago y reportar los pagos recibidos.
- Proponer y ejecutar el calendario de contenidos de Facebook, Instagram y TikTok, con sus guiones y piezas.
- Crear, grabar y editar contenido para redes, con su imagen y su voz, en los términos de este contrato.
- Coordinar reuniones de presentación y capacitación con los clientes.
- Registrar los resultados en la plataforma de EL CONTRATANTE.
## Autonomía
EL CONTRATISTA define cómo, cuándo y dónde presta el servicio. No cumple horario, no está sujeto a subordinación y puede prestar servicios a otras personas, siempre que respete la confidencialidad y no use la información de EL CONTRATANTE para competir con sus aplicaciones. Las fechas de entrega acordadas y las reuniones con clientes son compromisos de resultado, no un horario de trabajo. Los guiones, prompts, calendarios y manuales de marca son insumos y criterios de calidad de las piezas; no fijan el horario, el lugar ni el modo de trabajo.
## Duración y etapa inicial
El contrato inicia el {{inicio}} y dura {{plazo}}. Los primeros {{etapa}} son una etapa inicial de evaluación comercial de los resultados. Durante esa etapa cualquiera de las partes puede terminar el contrato con aviso escrito, sin indemnización, y se pagará lo ejecutado. Esta etapa no es un periodo de prueba laboral.
## Honorarios mensuales
EL CONTRATANTE pagará **{{honorarios}}** ({{honorarios_letras}}) por cada periodo mensual, desde la etapa inicial y mientras dure el contrato. En la etapa inicial este es el único pago: no se causan comisiones ni bonos. Si el contrato termina antes de completar un periodo, se paga en proporción a los días ejecutados.
## Comisiones desde el segundo periodo
Terminada la etapa inicial, EL CONTRATISTA recibe estas comisiones, además de los honorarios mensuales:
- **Cliente nuevo:** {{pct_nuevo}} del primer pago que haga cada cliente conseguido por EL CONTRATISTA, incluida la implementación si se cobra.
- **Mes de más ventas:** {{pct_alto}}
- **Recaudo puntual:** {{pct_recaudo}} de cada pago posterior de los clientes a su cargo, cuando el cliente pague en su fecha de corte o antes.
- **Recaudo después del corte:** {{pct_tarde}} de ese pago, cuando el cliente pague dentro de los {{gracia}} siguientes a la fecha de corte. Después de ese plazo no se causa comisión.
- Las comisiones se calculan sobre el dinero efectivamente recibido por EL CONTRATANTE. Un mismo pago no genera las dos comisiones.
- Si un pago se devuelve al cliente, la comisión correspondiente se descuenta del siguiente cobro.
## Bonos por cumplimiento
{{incentivos}}
## Forma de pago
EL CONTRATISTA presentará una cuenta de cobro por cada periodo, con el informe de actividades que genera la plataforma y los soportes que exija la ley. EL CONTRATANTE la pagará dentro de {{pago}} después de aprobarla, previas las retenciones que correspondan.
## Naturaleza del contrato
Este contrato es civil. No existe relación laboral entre las partes, por lo que no se causan salarios, prestaciones sociales, vacaciones ni indemnizaciones laborales. EL CONTRATISTA asume los gastos y medios propios de su actividad. Las partes se obligan a ejecutar el contrato con la autonomía aquí pactada.
## Seguridad social y tributos
EL CONTRATISTA se afilia y paga su seguridad social como trabajador independiente, sobre la base que ordene la ley, y entrega el soporte cuando la norma lo exija. También responde por sus obligaciones tributarias.
## Accesos y seguridad
EL CONTRATANTE entregará usuarios personales. EL CONTRATISTA no compartirá sus claves, no descargará bases de datos sin autorización y avisará de inmediato cualquier incidente. Al terminar el contrato se retiran los accesos y EL CONTRATISTA devuelve la información, las cuentas y el material.
## Creación de contenido
EL CONTRATISTA creará piezas en formato de creador de contenido (UGC): videos, fotografías, locuciones, textos y transmisiones. Sobre cada pieza garantiza que:
- Es original, o usa música, imágenes y material de terceros con licencia para uso comercial.
- Toda otra persona identificable que aparezca firmó antes su autorización escrita.
- No muestra pacientes, historias clínicas, resultados, documentos, claves ni pantallas con datos reales de clientes.
- Si se apoya en inteligencia artificial, fue revisada y no presenta como real algo que no lo es.
## Autorización de uso de imagen y voz
EL CONTRATISTA declara ser mayor de edad y, de manera **previa, libre, expresa e informada**, autoriza a EL CONTRATANTE a grabar, fijar, editar, reproducir, publicar, distribuir y comunicar al público su nombre, imagen, voz e interpretación, contenidos en las fotografías, videos y audios hechos en desarrollo de este contrato, así:
- **Finalidad:** publicidad, promoción, venta, capacitación y comunicación institucional de {{empresa}} y de sus marcas {{marcas}}, y de las que las reemplacen o amplíen dentro de sus líneas de salud, deporte, software, gestión empresarial y mercadeo.
- **Medios:** Facebook, Instagram, TikTok, YouTube, WhatsApp, LinkedIn, X y las demás redes sociales; anuncios pagados; sitios web, aplicaciones y tiendas de aplicaciones; correo, presentaciones, material impreso, eventos, radio y televisión.
- **Territorio:** Colombia y los demás países, por el alcance mundial de internet.
- **Ediciones:** se pueden recortar, subtitular, traducir, musicalizar, combinar y adaptar las piezas, sin cambiar el sentido de lo dicho.
- **Límites:** no se autoriza el uso en contenido sexual, político, religioso, ilícito o que afecte su dignidad, ni la venta de su imagen para promover marcas de terceros. Crear una copia digital de su rostro o de su voz con inteligencia artificial exige otra autorización escrita.
## Duración de la autorización
La autorización rige desde la firma, durante el contrato y después de su terminación por cualquier causa, {{vigencia_imagen}}. La terminación del contrato no obliga a EL CONTRATANTE a retirar, borrar ni dejar de publicar las piezas ya hechas.
## Sin regalías ni pagos adicionales
Los honorarios, comisiones y bonos pactados remuneran de forma completa la creación de las piezas, la cesión de derechos y la autorización de imagen y voz. En consecuencia, no se causan regalías, licencias, renovaciones, participación por vistas, seguidores, ventas o monetización, ni pagos por repetir, pautar o seguir usando las piezas durante el contrato o después de él. Se exceptúan únicamente los derechos de remuneración que la ley declare irrenunciables.
## Derechos sobre la propia imagen
Esta autorización no es una renuncia al derecho fundamental a la propia imagen. Mientras el uso se mantenga dentro de lo autorizado, el cambio de opinión o el fin del contrato no obligan a retirar las piezas. EL CONTRATISTA podrá pedir por escrito el retiro de una pieza determinada si su uso excede lo autorizado o si demuestra una afectación real a su dignidad, honra, intimidad o seguridad. EL CONTRATANTE responderá dentro de los diez (10) días hábiles siguientes y, si procede, la retirará de sus canales dentro de los treinta (30) días calendario siguientes. El retiro rige hacia el futuro, no causa pagos ni devoluciones y no cubre lo que terceros hayan copiado o compartido.
## Propiedad intelectual
Conforme a los artículos 20 y 183 de la Ley 23 de 1982 y a la Decisión Andina 351 de 1993, EL CONTRATISTA **cede de forma total y exclusiva** a EL CONTRATANTE los derechos patrimoniales de autor y conexos sobre los guiones, textos, diseños, fotografías, audios, videos y demás piezas creadas en ejecución de este contrato, incluidos sus archivos editables.
- **Modalidades:** reproducción, comunicación pública, puesta a disposición en internet, distribución, transformación, traducción, sincronización y uso publicitario, en los medios señalados en la autorización de imagen.
- **Tiempo y territorio:** por el término máximo de protección legal y para todo el mundo.
- **Derechos morales:** los conserva EL CONTRATISTA, quien acepta que las piezas se publiquen sin mencionar su nombre, como es usual en publicidad.
Las cuentas de redes sociales, los seguidores, las bases de clientes, los prompts y los manuales de marca son de EL CONTRATANTE. EL CONTRATISTA entrega las cuentas y los archivos al terminar el contrato.
## Publicidad responsable
EL CONTRATISTA no hará afirmaciones engañosas ni que no se puedan comprobar, no inventará cifras o testimonios y no prometerá resultados de salud, conforme a la Ley 1480 de 2011. Si publica sobre las marcas en sus cuentas personales, indicará de forma visible que existe una relación comercial, por ejemplo con la etiqueta #publicidad.
## Confidencialidad
Es confidencial toda información comercial, técnica, financiera o personal de EL CONTRATANTE, de sus clientes y de los usuarios de sus aplicaciones, sin importar cómo se conozca. Incluye listas y datos de clientes, precios, costos, contratos, cartera, estrategias, campañas, guiones, prompts, claves, código y funciones no publicadas. EL CONTRATISTA se obliga a:
- Usarla solo para prestar el servicio.
- No divulgarla, venderla, copiarla, fotografiarla ni compartirla con terceros, por ningún medio y para ningún otro fin.
- No usarla en beneficio propio ni de otra persona o empresa.
- No ingresarla con datos personales en herramientas de inteligencia artificial o servicios no autorizados.
- Devolverla y borrarla de sus equipos dentro de los cinco (5) días hábiles siguientes a la terminación.
La reserva rige durante el contrato y {{confidencialidad}} más. Para los secretos empresariales se mantiene mientras conserven ese carácter, y para los datos personales, sin límite de tiempo. No cubre la información pública, ni impide responder a una autoridad, denunciar un delito o reclamar un derecho propio.
## Datos personales de clientes y usuarios
EL CONTRATISTA tratará esos datos por cuenta de EL CONTRATANTE, solo según sus instrucciones y conforme a la Ley 1581 de 2012 y al Decreto 1074 de 2015.
- Avisará cualquier pérdida, acceso indebido o filtración dentro de las veinticuatro (24) horas siguientes a conocerla.
- Los datos de salud son sensibles: no se consultan, comparten ni publican sin autorización expresa del titular.
- Los datos y las imágenes de niñas, niños y adolescentes solo se usan con autorización escrita de su representante legal, para la finalidad autorizada y respetando su interés superior.
## Datos personales de EL CONTRATISTA
EL CONTRATISTA autoriza a EL CONTRATANTE a tratar sus datos de identificación, contacto, pago, imagen, voz y firma para celebrar y ejecutar este contrato, pagar, cumplir obligaciones legales y realizar los usos de imagen autorizados. Se le informó que no está obligado a autorizar el tratamiento de datos sensibles. Puede conocer, actualizar, rectificar y pedir prueba de esta autorización, solicitar la supresión o revocarla cuando no exista un deber legal o contractual de conservar los datos, y acudir a la Superintendencia de Industria y Comercio. El canal de atención es {{empresa_correo}}.
## Incumplimiento de la confidencialidad y sanciones
Si hay indicios de divulgación o uso indebido de información, EL CONTRATANTE podrá suspender los accesos de inmediato y comunicará por escrito los hechos y las pruebas a EL CONTRATISTA, quien tendrá tres (3) días hábiles para responder. **Si el incumplimiento se comprueba:**
- El contrato termina de inmediato, con justa causa, sin preaviso ni indemnización a favor de EL CONTRATISTA.
- EL CONTRATISTA pagará, a título de cláusula penal, {{sancion}}, sin perjuicio del cumplimiento de sus obligaciones y de la indemnización de los perjuicios mayores que se demuestren.
- EL CONTRATANTE podrá iniciar las acciones civiles, administrativas y penales que correspondan, entre ellas las previstas en la Ley 1581 de 2012, la Ley 256 de 1996 sobre competencia desleal, la Decisión Andina 486 de 2000 sobre secretos empresariales y los artículos 269A, 269F y 308 del Código Penal, según los hechos.
Los honorarios y las comisiones ya causados se pagan en todo caso. La cláusula penal se cobra por separado.
## Terminación
El contrato termina por vencimiento del plazo, por mutuo acuerdo, por aviso escrito de cualquiera de las partes con {{preaviso}} de anticipación, o de inmediato por incumplimiento grave o uso indebido de datos o dineros. Se pagan los honorarios y las comisiones causados hasta esa fecha. Después de la terminación siguen vigentes la cesión de derechos, la autorización de imagen y voz, la confidencialidad, la protección de datos y sus sanciones.
## Solución de controversias
Las diferencias se resolverán primero por arreglo directo, dentro de los quince (15) días hábiles siguientes al reclamo escrito. Si no hay acuerdo, las partes acudirán a conciliación ante un centro autorizado en {{ciudad}} y, agotada esta, a la justicia colombiana.
## Notificaciones
Las comunicaciones se enviarán a: **{{empresa}}**, {{empresa_correo}}, {{empresa_telefono}}; y **{{tercero}}**, {{tercero_correo}}, {{tercero_telefono}}.
## Acuerdo completo
Este documento reúne todo lo acordado y reemplaza los acuerdos anteriores sobre el mismo objeto. Solo se modifica por escrito firmado por las dos partes. Si una cláusula resulta inválida, las demás conservan su efecto.
## Firma electrónica
Conforme al artículo 7 de la Ley 527 de 1999 y al Decreto 2364 de 2012, compilado en el Decreto 1074 de 2015, las partes acuerdan como mecanismo de firma el trazo hecho con el dedo sobre la pantalla en la plataforma de EL CONTRATANTE, y le reconocen el mismo efecto de la firma manuscrita. La plataforma registra quién firmó, la fecha, la hora y un código que cambia si se altera el texto. Cada parte recibe copia. El contrato también puede firmarse a mano.
EL CONTRATISTA declara que leyó el contrato completo, que pudo hacer preguntas y consultar a un abogado, y que firma de manera voluntaria. Se firma en {{ciudad}}, el {{fecha}}.` },

  { id: 'app', nombre: 'Contrato de uso de app por suscripción', grupo: 'Contratos', ayuda: 'Para clientes de BioFutbol y tus otras apps', firmas: 'ambas', partes: ['EL PROVEEDOR', 'EL CLIENTE'],
    campos: [f('app', 'App'), L('descripcion', 'Qué hace la app'), f('plan', 'Plan contratado'), f('valor', 'Implementación, pago único', '', 'valor'), f('mensual', 'Valor mensual', '', 'valor'), f('corte', 'Fecha de corte', 'el día cinco (5) de cada mes'), f('mora', 'Días de mora para suspender', 'cinco (5) días calendario'), f('plazo', 'Duración', 'un (1) año, prorrogable por periodos iguales'), f('soporte', 'Canal y horario de soporte', 'WhatsApp, de lunes a viernes en horario hábil'), f('preaviso', 'Preaviso para terminar', 'treinta (30) días calendario'), ...firm, ciu],
    cuerpo: `${comparecen('EL PROVEEDOR', 'EL CLIENTE')}
## Objeto
EL PROVEEDOR otorga a EL CLIENTE el derecho de uso de la aplicación **{{app}}** por suscripción, no exclusivo e intransferible, durante la vigencia de este contrato.
## Servicio incluido
{{descripcion}}
- Plan contratado: {{plan}}.
- Configuración inicial y capacitación del equipo de EL CLIENTE.
- Actualizaciones, copias de seguridad y soporte por {{soporte}}.
## Valor
{{precio_app}} Los impuestos se liquidarán según la ley.
## Forma de pago
La suscripción se paga {{corte}}. Con más de {{mora}} de mora, EL PROVEEDOR podrá suspender el acceso, previo aviso, hasta recibir el pago. La información de EL CLIENTE se conserva durante la suspensión.
## Duración y terminación
El contrato dura {{plazo}}. Cualquiera de las partes puede terminarlo con aviso escrito de {{preaviso}}, y EL CLIENTE pagará los periodos usados.
## Obligaciones de EL PROVEEDOR
- Mantener la aplicación en funcionamiento y corregir las fallas reportadas.
- Avisar con anticipación los mantenimientos programados.
- Proteger la información con medidas de seguridad adecuadas.
## Obligaciones de EL CLIENTE
- Usar la aplicación de forma lícita y cuidar sus usuarios y claves.
- Cargar información veraz y contar con las autorizaciones de sus titulares.
- Pagar en las fechas acordadas.
## Propiedad
La aplicación, su código y su marca son de EL PROVEEDOR. Los datos que carga EL CLIENTE son de EL CLIENTE, que podrá pedir una copia dentro de los treinta (30) días siguientes a la terminación.
## Disponibilidad y responsabilidad
EL PROVEEDOR pondrá los medios razonables para que el servicio esté disponible, sin garantizar que sea ininterrumpido, porque depende también de internet y de servicios de terceros. No responde por el mal uso de las claves ni por la información que cargue EL CLIENTE.
${datos}
EL CLIENTE es el responsable del tratamiento de los datos que carga y EL PROVEEDOR es el encargado. Cuando se registren datos o imágenes de niñas, niños o adolescentes, EL CLIENTE obtendrá antes la autorización escrita de su representante legal.
${cierre}` },

  { id: 'suministro', nombre: 'Contrato de suministro de insumos', grupo: 'Contratos', ayuda: 'Entregas periódicas de insumos o reactivos', firmas: 'ambas', partes: ['EL PROVEEDOR', 'EL CLIENTE'],
    campos: [...firm, L('objeto', 'Insumos a suministrar'), f('valor', 'Valor estimado', '', 'valor'), f('frecuencia', 'Pedidos y frecuencia', 'según orden de compra de EL CLIENTE'), f('entrega', 'Tiempo de entrega', 'cinco (5) días hábiles'), f('pago', 'Plazo de pago', 'treinta (30) días desde la radicación de la factura'), f('vidautil', 'Vida útil mínima al entregar', 'seis (6) meses'), f('plazo', 'Duración', 'un (1) año'), cPenal, ciu],
    cuerpo: `${comparecen('EL PROVEEDOR', 'EL CLIENTE')}
## Objeto
EL PROVEEDOR suministrará de forma periódica a EL CLIENTE: {{objeto}}
{{tabla}}
## Pedidos y entregas
Los pedidos se harán {{frecuencia}}. EL PROVEEDOR entregará dentro de {{entrega}} desde la recepción del pedido, con remisión que indique lote y fecha de vencimiento cuando aplique.
## Valor estimado
El valor estimado es de **{{valor}}** ({{valor_letras}}). El valor real será la suma de los pedidos entregados y recibidos.
## Pago
EL CLIENTE pagará a {{pago}}.
## Calidad y vencimientos
Los productos tendrán una vida útil mínima de {{vidautil}} al momento de la entrega, contarán con registro sanitario cuando la norma lo exija y se transportarán en las condiciones que indique el fabricante, incluida la cadena de frío.
## Devoluciones
EL CLIENTE informará faltantes o defectos visibles dentro de los tres (3) días hábiles siguientes a la entrega. EL PROVEEDOR repondrá o abonará el producto defectuoso.
## Duración
El contrato dura {{plazo}} desde su firma.
${penal}
${terminacion}
${datos}
${cierre}` },

  { id: 'convenio', nombre: 'Convenio interinstitucional', grupo: 'Convenios y acuerdos', ayuda: 'Cooperación con IPS, laboratorios, universidades', firmas: 'ambas', partes: ['LA EMPRESA', 'LA INSTITUCIÓN'],
    campos: [...firm, L('objeto', 'Objeto del convenio'), L('aportes_empresa', 'Compromisos de tu empresa'), L('aportes_tercero', 'Compromisos de la otra parte'), f('plazo', 'Duración', 'un (1) año, prorrogable por acuerdo escrito'), f('supervisor', 'Responsables del seguimiento'), cfConf, ciu],
    cuerpo: `${comparecen('LA EMPRESA', 'LA INSTITUCIÓN')}
## Objeto
Aunar esfuerzos para: {{objeto}}
{{tabla}}
## Compromisos de LA EMPRESA
{{aportes_empresa}}
## Compromisos de LA INSTITUCIÓN
{{aportes_tercero}}
## Compromisos comunes
- Intercambiar la información necesaria para las actividades.
- Definir por escrito un plan de trabajo con responsables y fechas.
- Reconocer la participación de la otra parte en las publicaciones y eventos conjuntos.
## Aspectos económicos
Este convenio no genera por sí mismo obligación de pago entre las partes. Las actividades que impliquen recursos se acordarán en documentos específicos.
## Duración
El convenio tiene una duración de {{plazo}}.
## Seguimiento
El seguimiento estará a cargo de {{supervisor}}.
## Uso de marcas
Ninguna parte usará el nombre, el logo o las marcas de la otra sin autorización previa y escrita.
## Autonomía
Las partes actúan con independencia. El convenio no crea sociedad, representación, solidaridad ni relación laboral entre ellas.
${confid}
${datos}
## Terminación
Cualquiera de las partes puede terminar el convenio con aviso escrito de treinta (30) días calendario, sin afectar las actividades en curso.
${cierre}` },

  { id: 'convenio_app', nombre: 'Convenio comercial de una app', grupo: 'Convenios y acuerdos', ayuda: 'Beneficio o alianza con un cliente de tus apps', firmas: 'ambas', partes: ['LA EMPRESA', 'EL ALIADO'],
    campos: [f('app', 'App'), L('descripcion', 'Qué hace la app'), L('beneficio', 'Beneficio para el aliado'), L('compromiso', 'Qué ofrece el aliado a cambio'), f('plazo', 'Duración', 'seis (6) meses, prorrogables por acuerdo escrito'), f('preaviso', 'Preaviso para terminar', 'quince (15) días calendario'), cfConf, ...firm, ciu],
    cuerpo: `${comparecen('LA EMPRESA', 'EL ALIADO')}
## Objeto
Establecer una alianza comercial para el uso y la promoción de la aplicación **{{app}}**, de propiedad de LA EMPRESA.
{{descripcion}}
## Compromisos de LA EMPRESA
- Entregar a EL ALIADO el siguiente beneficio: {{beneficio}}
- Capacitar al equipo de EL ALIADO y prestar soporte durante la vigencia.
## Compromisos de EL ALIADO
- {{compromiso}}
- Usar la aplicación de forma adecuada y entregar comentarios para mejorarla.
## Uso de marcas
Cada parte autoriza a la otra a usar su nombre y logo solo para divulgar este convenio, con aprobación previa de las piezas. El uso de imágenes de personas requiere su autorización escrita y, si son menores de edad, la de su representante legal.
## Duración
El convenio dura {{plazo}}. Cualquiera de las partes puede terminarlo con aviso escrito de {{preaviso}}. Al terminar, cesa el beneficio y EL ALIADO podrá continuar con un plan vigente.
## Independencia
Este convenio no crea sociedad, representación, exclusividad ni relación laboral entre las partes.
${confid}
${datos}
${cierre}` },

  { id: 'nda', nombre: 'Acuerdo de confidencialidad', grupo: 'Convenios y acuerdos', ayuda: 'Protege información antes de negociar', firmas: 'ambas', partes: ['LA PARTE A', 'LA PARTE B'],
    campos: [...firm, L('objeto', 'Para qué se comparte la información'), f('confidencialidad', 'Duración de la reserva', 'tres (3) años'), ciu],
    cuerpo: `${comparecen('LA PARTE A', 'LA PARTE B')}
## Objeto
Proteger la información confidencial que las partes intercambien con el fin de: {{objeto}}
## Información confidencial
Es confidencial toda información técnica, comercial, financiera, operativa o de salud que una parte entregue a la otra por cualquier medio, incluidos código fuente, bases de datos, precios, listas de clientes y estrategias.
## Obligaciones
- Usar la información solo para el fin indicado.
- No divulgarla ni permitir el acceso a personas que no la necesiten.
- Protegerla con el mismo cuidado que la información propia y, como mínimo, con diligencia razonable.
- Avisar de inmediato cualquier acceso no autorizado.
## Excepciones
No es confidencial la información que sea pública sin culpa del receptor, la que este conociera legítimamente antes, la que reciba de un tercero autorizado o la que deba entregar por orden de autoridad competente, caso en el cual avisará a la otra parte.
## Duración
La reserva se mantiene durante {{confidencialidad}} desde la última entrega de información. Los datos personales y los secretos empresariales se protegen mientras conserven esa calidad.
## Devolución
Cuando la otra parte lo pida, el receptor devolverá o destruirá la información dentro de los diez (10) días hábiles siguientes y lo confirmará por escrito.
## Propiedad
La entrega de información no transfiere derechos de propiedad intelectual ni otorga licencias.
## Incumplimiento
El incumplimiento da derecho a reclamar los perjuicios causados, sin perjuicio de las acciones por competencia desleal y violación de secretos.
${datos}
${cierre}` },

  { id: 'alianza', nombre: 'Acuerdo de alianza comercial', grupo: 'Convenios y acuerdos', ayuda: 'Referidos, comisiones y distribuidores', firmas: 'ambas', partes: ['LA EMPRESA', 'EL ALIADO'],
    campos: [...firm, L('objeto', 'Productos o servicios de la alianza'), f('comision', 'Comisión', '', 'texto'), f('pago', 'Cuándo se paga la comisión', 'dentro de los diez (10) días siguientes al recaudo de la venta'), f('zona', 'Zona', 'todo el territorio nacional, sin exclusividad'), f('plazo', 'Duración', 'un (1) año'), cfConf, ciu],
    cuerpo: `${comparecen('LA EMPRESA', 'EL ALIADO')}
## Objeto
EL ALIADO promoverá los siguientes productos o servicios de LA EMPRESA: {{objeto}}
{{tabla}}
## Zona
La alianza cubre {{zona}}.
## Comisión
LA EMPRESA reconocerá a EL ALIADO una comisión de {{comision}} sobre el valor antes de IVA de las ventas que provengan de su gestión. Se pagará {{pago}}, contra factura o documento equivalente.
## Registro de oportunidades
EL ALIADO informará por escrito cada cliente potencial. LA EMPRESA confirmará dentro de los tres (3) días hábiles si la oportunidad es nueva.
## Reglas de actuación
- EL ALIADO no puede fijar precios, firmar contratos ni recibir dinero a nombre de LA EMPRESA.
- Solo usará el material comercial aprobado y dará información veraz.
- Ninguna parte ofrecerá pagos o beneficios indebidos a funcionarios públicos ni a personal de salud.
## Duración
El acuerdo dura {{plazo}}. Cualquiera de las partes puede terminarlo con aviso de treinta (30) días calendario. Las comisiones ya causadas se pagarán.
${confid}
${datos}
${independencia}
${cierre}` },

  { id: 'acta_entrega', nombre: 'Acta de entrega e instalación', grupo: 'Actas', ayuda: 'Constancia de recibo de equipos o proyectos', firmas: 'ambas', partes: ['ENTREGA', 'RECIBE'],
    campos: [...firm, L('objeto', 'Qué se entrega'), L('seriales', 'Marca, modelo y números de serie'), f('lugar', 'Lugar de entrega'), L('pruebas', 'Pruebas realizadas', 'Encendido, verificación de accesorios y prueba de funcionamiento satisfactoria'), f('capacitados', 'Personas capacitadas'), L('observaciones', 'Observaciones', 'Ninguna'), ciu],
    cuerpo: `En {{ciudad}}, el {{fecha}}, **{{empresa}}**, con {{empresa_id}}, hace entrega a **{{tercero}}**, con {{tercero_id}}, de lo siguiente: {{objeto}}
{{tabla}}
## Identificación
{{seriales}}
## Lugar de entrega
{{lugar}}
## Verificación y pruebas
{{pruebas}}
## Documentos entregados
- Manual de usuario y recomendaciones de mantenimiento.
- Certificado de garantía.
- Documentos sanitarios del dispositivo, cuando aplican.
## Capacitación
Se capacitó en el uso básico a: {{capacitados}}.
## Observaciones
{{observaciones}}
Quien recibe declara que verificó lo entregado y que lo recibe a satisfacción, en los términos de esta acta.` },

  { id: 'acta_inicio', nombre: 'Acta de inicio', grupo: 'Actas', ayuda: 'Fecha oficial de arranque de un contrato', firmas: 'ambas', partes: ['CONTRATISTA', 'CONTRATANTE'],
    campos: [...firm, f('contrato', 'Contrato o cotización'), L('objeto', 'Objeto'), f('inicio', 'Fecha de inicio', '', 'fecha'), f('fin', 'Fecha de terminación', '', 'fecha'), cv, f('supervisor', 'Responsables'), ciu],
    cuerpo: `En {{ciudad}}, el {{fecha}}, **{{empresa}}**, con {{empresa_id}}, y **{{tercero}}**, con {{tercero_id}}, dejan constancia del inicio de la ejecución de {{contrato}}.
## Objeto
{{objeto}}
{{tabla}}
## Fechas
Fecha de inicio: **{{inicio}}**. Fecha de terminación prevista: **{{fin}}**.
## Valor
**{{valor}}** ({{valor_letras}}).
## Responsables
{{supervisor}}
## Constancia
Las partes declaran que se cumplen las condiciones para iniciar y que conocen el alcance, el plazo y las obligaciones.` },

  { id: 'liquidacion', nombre: 'Acta de liquidación y paz y salvo', grupo: 'Actas', ayuda: 'Cierre de un contrato', firmas: 'ambas', partes: ['CONTRATISTA', 'CONTRATANTE'],
    campos: [...firm, f('contrato', 'Contrato que se liquida'), L('objeto', 'Objeto ejecutado'), cv, f('pagado', 'Valor pagado', '', 'valor'), f('saldo', 'Saldo pendiente', '0', 'valor'), L('observaciones', 'Observaciones', 'Ninguna'), ciu],
    cuerpo: `En {{ciudad}}, el {{fecha}}, **{{empresa}}**, con {{empresa_id}}, y **{{tercero}}**, con {{tercero_id}}, liquidan de mutuo acuerdo {{contrato}}.
## Objeto ejecutado
{{objeto}}
{{tabla}}
## Balance
- Valor del contrato: **{{valor}}**
- Valor pagado: **{{pagado}}**
- Saldo pendiente: **{{saldo}}**
## Observaciones
{{observaciones}}
## Paz y salvo
Una vez pagado el saldo indicado, si lo hay, las partes se declaran a paz y salvo por todo concepto derivado de la ejecución. Se mantienen vigentes las garantías, la confidencialidad y las demás obligaciones que por su naturaleza continúan.` },

  { id: 'garantia', nombre: 'Certificado de garantía', grupo: 'Certificados y cartas', ayuda: 'Para entregar con cada equipo', firmas: 'empresa',
    campos: [L('objeto', 'Producto'), f('seriales', 'Marca, modelo y serie'), f('factura', 'Factura o remisión'), f('entrega', 'Fecha de entrega', '', 'fecha'), f('garantia', 'Duración de la garantía', 'doce (12) meses'), ciu],
    cuerpo: `**{{empresa}}**, con {{empresa_id}}, certifica que el siguiente producto, entregado a **{{tercero}}**, con {{tercero_id}}, cuenta con garantía:
## Producto
{{objeto}}
{{tabla}}
- Identificación: {{seriales}}
- Factura o remisión: {{factura}}
- Fecha de entrega: {{entrega}}
- Duración: **{{garantia}}** desde la entrega
## Qué cubre
Defectos de fabricación, materiales o funcionamiento en condiciones normales de uso, según la Ley 1480 de 2011. Incluye la reparación gratuita y, si la falla se repite, el cambio del producto o la devolución del dinero en los términos legales.
## Qué no cubre
- Consumibles, accesorios de desgaste y baterías con uso normal.
- Golpes, líquidos, variaciones de voltaje o uso contrario al manual.
- Intervenciones de personal no autorizado.
## Cómo usarla
Escribe a {{empresa_correo}} o llama al {{empresa_telefono}} e indica el número de factura, la serie y la falla. Conserva este certificado.
Expedido en {{ciudad}}, el {{fecha}}.` },

  { id: 'certificacion', nombre: 'Certificación comercial', grupo: 'Certificados y cartas', ayuda: 'Constancia de relación comercial', firmas: 'empresa',
    campos: [f('desde', 'Relación comercial desde', '', 'fecha'), L('objeto', 'Productos o servicios'), f('calificacion', 'Calificación', 'excelente cumplimiento de sus obligaciones'), ciu],
    cuerpo: `**{{empresa}}**, con {{empresa_id}},
## Certifica
Que **{{tercero}}**, con {{tercero_id}}, mantiene relación comercial con nuestra empresa desde el {{desde}}, por concepto de: {{objeto}}.
Durante este tiempo ha demostrado {{calificacion}}.
Esta certificación se expide a solicitud del interesado, en {{ciudad}}, el {{fecha}}.
Para verificarla, comunícate con {{empresa_correo}} o al {{empresa_telefono}}.` },

  { id: 'presentacion', nombre: 'Carta de presentación', grupo: 'Certificados y cartas', ayuda: 'Primer contacto con un cliente', firmas: 'empresa',
    campos: [f('atencion', 'Atención a', 'Gerencia'), L('servicios', 'Líneas de negocio (una por renglón)', '- Equipos médicos, de laboratorio y odontológicos.\n- Software a la medida para empresas.\n- Marketing digital y marketing médico.'), L('mensaje', 'Mensaje', 'Nos gustaría conocer sus necesidades y presentarles una propuesta sin compromiso'), ciu],
    cuerpo: `{{ciudad}}, {{fecha}}
Señores
**{{tercero}}**
Atención: {{atencion}}
Reciban un cordial saludo de **{{empresa}}**. Somos una empresa colombiana que acompaña a instituciones, profesionales y empresarios con soluciones en:
{{servicios}}
{{mensaje}}.
Quedamos atentos en {{empresa_correo}} y en el {{empresa_telefono}}.
Cordialmente,` },

  { id: 'datos', nombre: 'Autorización de tratamiento de datos', grupo: 'Certificados y cartas', ayuda: 'Ley 1581, para clientes y pacientes', firmas: 'tercero',
    campos: [...firm, L('finalidades', 'Para qué se usarán los datos', '- Elaborar cotizaciones, facturas y contratos.\n- Prestar los servicios contratados y dar soporte.\n- Enviar información comercial, si se autoriza.'), ciu],
    cuerpo: `Yo, **{{firmante}}**, con documento {{firmante_id}}, en nombre propio o en representación de **{{tercero}}**, autorizo de manera previa, expresa e informada a **{{empresa}}**, con {{empresa_id}}, para tratar mis datos personales.
## Finalidades
{{finalidades}}
## Datos sensibles
Entiendo que los datos de salud y biométricos son sensibles, y que no estoy obligado a autorizar su tratamiento ni a responder preguntas sobre ellos.
## Derechos del titular
- Conocer, actualizar y rectificar mis datos.
- Solicitar prueba de esta autorización.
- Ser informado sobre el uso de mis datos.
- Presentar quejas ante la Superintendencia de Industria y Comercio.
- Revocar la autorización o pedir la supresión de los datos, cuando no exista un deber legal o contractual de conservarlos.
- Acceder de forma gratuita a mis datos.
## Canal de atención
Podré ejercer estos derechos en {{empresa_correo}} o en el {{empresa_telefono}}. La empresa responderá en los plazos de la Ley 1581 de 2012.
Firmado en {{ciudad}}, el {{fecha}}.` },
]
/** El texto tiene lugar para la tabla de productos. */
export const conTabla = (d: Pick<Documento, 'cuerpo'>) => /^\s*\{\{tabla\}\}\s*$/m.test(d.cuerpo ?? '')
export const preciosOcultos = (d: Pick<Documento, 'plantilla' | 'ocultarPrecios'>) => d.ocultarPrecios ?? (!!d.plantilla?.startsWith('acta') || d.plantilla === 'garantia' || d.plantilla === 'comodato')
/** El valor del contrato es la suma de los productos (en el comodato es su valor comercial, aunque la tabla no lo muestre). */
export const valorSumaProductos = (d: Pick<Documento, 'plantilla' | 'ocultarPrecios'>) => !!plantilla(d.plantilla)?.campos.some((c) => c.k === 'valor') && (d.plantilla === 'comodato' || !preciosOcultos(d))
/** Al cambiar los productos, actualiza el valor del contrato salvo que el usuario haya escrito uno distinto. */
export function conLineas(d: Documento, x: Partial<Documento>): Partial<Documento> {
  if (!x.lineas || !valorSumaProductos(d)) return x
  const v = valorNumero(d.campos?.valor), antes = Math.round(totales(d.lineas).total)
  return v && v !== antes ? x : { ...x, campos: { ...d.campos, valor: String(Math.round(totales(x.lineas).total)) } }
}
export const plantilla = (id?: string) => PLANTILLAS.find((p) => p.id === id)

export const valorNumero = (s?: string) => { const n = Number(String(s ?? '').replace(/[^\d]/g, '')); return Number.isFinite(n) ? n : 0 }

const VACIO = '______________'
/** Marca un dato que se omite a propósito, sin dejar la línea para completar. */
const OMITIR = '\u0000'
/** Variables disponibles en el cuerpo. Las vacías se muestran como una línea para completar. */
export function variables(d: Documento, e: Empresa, t?: Tercero): Record<string, string> {
  const p = plantilla(d.plantilla)
  const v: Record<string, string> = {
    empresa: nombreVisible(e), empresa_id: idTexto(e), empresa_ciudad: municipio(e.municipio)?.nombre ?? '', empresa_correo: e.correo ?? '', empresa_telefono: e.whatsapp || e.telefono || '',
    representante: e.representante, representante_cc: cedula(e.cedulaRepresentante),
    tercero: t?.nombre ?? '', tercero_id: t ? idTexto(t) : '', tercero_ciudad: municipio(t?.municipio)?.nombre ?? '', tercero_correo: t?.correo ?? '', tercero_telefono: t?.telefono ?? '',
    fecha: fechaLarga(d.fecha),
  }
  for (const c of p?.campos ?? []) {
    const val = (d.campos?.[c.k] ?? '').trim()
    if (c.tipo === 'valor') { v[c.k] = val ? pesos(valorNumero(val)) : ''; v[c.k + '_letras'] = val ? enLetras(valorNumero(val)) : '' }
    else if (c.tipo === 'fecha') v[c.k] = fechaLarga(val)
    else v[c.k] = c.largo ? val : val.replace(/\.$/, '')
  }
  if (!v.ciudad) v.ciudad = v.empresa_ciudad
  // Un valor en cero no se escribe: hay apps sin implementación y otras de pago único.
  if (d.plantilla === 'app') {
    const cero = (k: string) => d.campos?.[k]?.trim() !== undefined && d.campos[k].trim() !== '' && valorNumero(d.campos[k]) === 0, en = (k: string) => `**${v[k] || VACIO}** (${v[k + '_letras'] || VACIO})`
    v.precio_app = cero('mensual') ? `El servicio tiene un valor único de ${en('valor')}.` : `${cero('valor') ? 'La implementación no tiene costo.' : `La implementación tiene un valor único de ${en('valor')}.`} La suscripción tiene un valor mensual de ${en('mensual')}. Si cambia el plan o la cantidad contratada, el valor mensual se ajusta.`
  }
  // Con productos elegidos, la tabla ya dice cuáles son los bienes. El convenio sí necesita su propósito escrito.
  if ('objeto' in v && !v.objeto && d.lineas.length && d.plantilla !== 'convenio' && conTabla(d)) v.objeto = OMITIR
  if (!v.firmante && t?.tipoPersona === 'natural') { v.firmante = t.nombre; v.firmante_id = v.firmante_id || idTexto(t) }
  v.empresa_comparece = e.tipoPersona === 'natural'
    ? `**${e.nombre}**, con ${v.empresa_id}, quien actúa en nombre propio${e.nombreComercial ? ` y como propietario del establecimiento de comercio **${e.nombreComercial}**` : ''}`
    : `**${e.nombre}**, con ${v.empresa_id}, representada legalmente por **${v.representante || VACIO}**, con cédula de ciudadanía ${v.representante_cc || VACIO}`
  v.tercero_comparece = !t?.nombre.trim() ? '' : t.tipoPersona === 'natural'
    ? `**${t.nombre}**, con ${v.tercero_id || VACIO}, quien actúa en nombre propio`
    : `**${t.nombre}**, con ${v.tercero_id || VACIO}, representada legalmente por **${v.firmante || VACIO}**, con documento ${v.firmante_id || VACIO}`
  return v
}

export interface Bloque { tipo: 'titulo' | 'parrafo' | 'vineta' | 'tabla'; texto: string }
export function componer(cuerpo: string, v: Record<string, string>): Bloque[] {
  const out: Bloque[] = []
  for (const cruda of cuerpo.split('\n')) {
    if (cruda.trim() === '{{tabla}}') { out.push({ tipo: 'tabla', texto: '' }); continue }
    const linea = cruda.replace(/\{\{(\w+)\}\}/g, (_, k) => (v[k] === OMITIR ? '' : v[k]?.trim() || VACIO)).replace(/\.\.(?=\s|$)/g, '.')
    for (const s of linea.split('\n')) {
      const l = s.trim(); if (!l) continue
      if (l.startsWith('## ')) out.push({ tipo: 'titulo', texto: l.slice(3) })
      else if (l.startsWith('- ')) out.push({ tipo: 'vineta', texto: l.slice(2) })
      else out.push({ tipo: 'parrafo', texto: l.length > 60 && /[\p{L}\d)]$/u.test(l) ? l + '.' : l })
    }
  }
  return out
}
export const pendientes = (cuerpo: string, v: Record<string, string>) => [...new Set([...cuerpo.matchAll(/\{\{(\w+)\}\}/g)].map((m) => m[1]).filter((k) => k !== 'tabla' && !v[k]?.trim()))]

const ORD = ['Primera', 'Segunda', 'Tercera', 'Cuarta', 'Quinta', 'Sexta', 'Séptima', 'Octava', 'Novena', 'Décima', 'Undécima', 'Duodécima', 'Decimotercera', 'Decimocuarta', 'Decimoquinta', 'Decimosexta', 'Decimoséptima', 'Decimoctava', 'Decimonovena', 'Vigésima', 'Vigesimoprimera', 'Vigesimosegunda', 'Vigesimotercera', 'Vigesimocuarta', 'Vigesimoquinta', 'Vigesimosexta', 'Vigesimoséptima', 'Vigesimoctava', 'Vigesimonovena', 'Trigésima', 'Trigésima primera', 'Trigésima segunda', 'Trigésima tercera', 'Trigésima cuarta', 'Trigésima quinta']
export const ordinal = (i: number) => ORD[i] ?? `Cláusula ${i + 1}`
export const esClausulado = (id?: string) => ['Contratos', 'Convenios y acuerdos'].includes(plantilla(id)?.grupo ?? '')

export function legalDesde(p: Plantilla, base: Documento, origen?: Documento, t?: Tercero): Documento {
  const campos = Object.fromEntries(p.campos.map((c) => [c.k, c.def ?? '']))
  if (origen) {
    campos.valor = String(Math.round(totales(origen.lineas).total))
    if ('objeto' in campos) campos.objeto = origen.asunto || ''
    if ('contrato' in campos) campos.contrato = origen.numero ?? ''
    if ('factura' in campos) campos.factura = origen.numero ?? ''
  }
  if ('lugar' in campos && t?.direccion) campos.lugar = [t.direccion, municipio(t.municipio)?.nombre].filter(Boolean).join(', ')
  const en = origen?.tipo === 'orden_compra' ? undefined : origen?.entrega
  if (en?.lugar && 'lugar' in campos) campos.lugar = en.lugar
  // El contrato ya dice desde cuándo se cuenta el plazo: solo se toma la duración.
  if (en?.plazo && p.campos.some((c) => c.k === 'entrega' && c.tipo !== 'fecha')) campos.entrega = en.plazo.split(/,?\s+(?:contad|desde|a partir|después)/i)[0]
  return { ...base, ...(en ? { entrega: en } : {}), mostrarImagenes: true, ...(!origen && ['mantenimiento', 'convenio', 'alianza'].includes(p.id) ? { ocultarPrecios: true } : {}), plantilla: p.id, titulo: p.nombre, campos, cuerpo: p.cuerpo, origenId: origen?.id, terceroId: t?.id, lineas: origen ? origen.lineas.map((l) => ({ ...l })) : [] }
}
