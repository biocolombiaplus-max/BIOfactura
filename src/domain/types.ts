/** Modelo de datos. Cada registro lleva `empresaId`: la app es multiempresa desde el primer día. */
export interface Base { id: string; empresaId: string; creado: string; actualizado: string }

export type TipoId = '13' | '22' | '31' | '41' | '42' | '11' | '12' | '47' | '48' | '50'
export type TipoPersona = 'juridica' | 'natural'

export interface Identidad {
  nombre: string
  nombreComercial?: string
  tipoPersona: TipoPersona
  tipoId: TipoId
  numeroId: string
  /** Código DANE del municipio (5 dígitos). */
  municipio?: string
  direccion?: string
  correo?: string
  telefono?: string
  responsableIva: 'si' | 'no' | 'sin_definir'
  /** Códigos DIAN: O-13, O-15, O-23, O-47, R-99-PN */
  responsabilidades: string[]
}

export type TipoComercial =
  | 'cotizacion' | 'factura' | 'remision' | 'orden_compra' | 'cuenta_cobro'
  | 'nota_credito' | 'nota_debito' | 'recibo' | 'egreso'
export type TipoDocumento = TipoComercial | 'legal'

export interface Resolucion { numero: string; fecha: string; prefijo: string; desde: number; hasta: number; vigenciaDesde: string; vigenciaHasta: string; claveTecnica: string }
export interface ConfigDian { ambiente: 'pruebas' | 'produccion'; softwareId: string; pin: string; resolucion?: Resolucion }
export interface Numeracion { prefijo: string; siguiente: number }

/** Cuenta para recibir pagos. `llave` es la llave Bre-B asociada. */
export interface Cuenta { id: string; banco: string; tipo: string; numero: string; titular: string; llave?: string; color: string }

/** Condiciones de entrega e instalación. */
export interface Entrega { lugar?: string; plazo?: string; transporte?: string; instalacion?: string; requisitos?: string; capacitacion?: string; recepcion?: string; otras?: string }

export interface Empresa extends Identidad {
  id: string; creado: string; actualizado: string
  representante: string
  cedulaRepresentante: string
  whatsapp?: string
  web?: string
  lema?: string
  logo?: string
  firma?: string | null
  colorPrimario: string
  colorAcento: string
  /** Texto libre de versiones anteriores; se usa solo si no hay cuentas. */
  banco?: string
  cuentas?: Cuenta[]
  notaPago?: string
  condicionesCotizacion: string
  notaFactura: string
  entregaBase?: { venta?: Entrega; compra?: Entrega }
  numeracion: Record<TipoDocumento, Numeracion>
  dian: ConfigDian
  demo?: boolean
}

export interface Tercero extends Base, Identidad { encargado?: string; rol: 'cliente' | 'proveedor' | 'ambos'; contacto?: string; notas?: string }

export type Condicion = '' | 'nuevo' | 'usado'
export type TarifaIva = 19 | 5 | 0 | 'EXC'

export interface Producto extends Base {
  codigo: string; nombre: string; descripcion?: string; categoria: string
  tipo: 'producto' | 'servicio'
  precio: number; costo?: number; iva: TarifaIva; unidad: string
  marca?: string; modelo?: string; invima?: string; garantia?: string; imagen?: string
  condicion?: Condicion; condicionNota?: string
}

export interface Linea {
  id: string; productoId?: string; codigo?: string; nombre: string; detalle?: string
  unidad: string; cantidad: number; precio: number; descuento: number; iva: TarifaIva
  /** Sin definir: usa la foto del catálogo. Vacía: el usuario la quitó de este documento. */
  imagen?: string
  condicion?: Condicion
  /** En un equipo usado: defecto o situación que el cliente debe conocer. Vacía: funciona perfectamente. */
  condicionNota?: string
  /** Renglón del documento donde nació: permite saber qué se ha entregado de una cotización. */
  origenLinea?: string
  /** Serie o lote que se entrega. */
  serie?: string
}

/** Lo elegido al imprimir los rótulos de las cajas. */
export interface Rotulo { cajas?: number; tamano?: 'media' | 'carta' | 'etiqueta'; marcas?: string[]; contenido?: boolean; peso?: string; direccion?: string; recibe?: string; telefono?: string }

export interface Retencion { tipo: 'fuente' | 'iva' | 'ica'; tarifa: number }

export type Estado = 'borrador' | 'emitido' | 'aceptado' | 'rechazado' | 'anulado'

export interface Documento extends Base {
  tipo: TipoDocumento
  estado: Estado
  /** Persona del equipo que lo creó; usa su propio consecutivo. Sin definir: es del dueño. */
  encargado?: string
  elaboradoPor?: string
  /** App a la que corresponde: el documento sale con su logo y sus colores. */
  marca?: { nombre: string; publico?: string; logo?: string; color: string; color2: string }
  /** Documento de una persona del equipo que el dueño ya firmó o pagó: ella no lo puede cambiar. */
  firmado?: boolean
  /** Firmas hechas con el dedo en el contrato de una persona del equipo. La de la empresa va al final y lo cierra. */
  firmas?: { colaborador?: FirmaTrazo; empresa?: FirmaTrazo }
  /** Cuenta de cobro que una persona del equipo le hace a la empresa, y el periodo que cobra (fecha de inicio). */
  emisor?: string
  periodo?: string
  /** Informe de actividades que acompaña la cuenta de cobro. */
  informe?: { titulo: string; items: string[] }[]
  numero?: string
  consecutivo?: number
  fecha: string
  hora?: string
  vence?: string
  terceroId?: string
  /** Copia del tercero y de la empresa al emitir: un documento emitido no cambia si luego se edita la ficha. */
  terceroSnap?: Tercero
  empresaSnap?: Empresa
  lineas: Linea[]
  retenciones: Retencion[]
  asunto?: string
  notas?: string
  condiciones?: string
  formaPago?: 'contado' | 'credito'
  medioPago?: string
  ordenCompra?: string
  /** Documento del que nace: cotización → factura, factura → nota o recibo. */
  origenId?: string
  concepto?: string
  rotulo?: Rotulo
  /** Remisión: quién recibe y cómo viaja la mercancía. */
  envio?: { destino?: 'cliente' | 'otra'; recibe?: string; telefono?: string; indicaciones?: string; transporta?: string; guia?: string; cajas?: string }
  valor?: number
  portada?: boolean
  mostrarImagenes?: boolean
  /** Orden de compra: el proveedor queda registrado, pero no sale en el PDF ni en el nombre del archivo. */
  ocultarTercero?: boolean
  /** Contratos y actas: si la tabla de productos va sin precios. Sin definir, depende de la plantilla. */
  ocultarPrecios?: boolean
  /** Agrega páginas con la foto grande y la descripción de cada producto. */
  fichas?: boolean
  ocultarPago?: boolean
  sinFirma?: boolean
  entrega?: Entrega
  plantilla?: string
  titulo?: string
  campos?: Record<string, string>
  cuerpo?: string
}

/** Persona del equipo por prestación de servicios. */
/** Trazo y su constancia. `huella` es el código del texto que se firmó: si el texto cambia, la firma deja de valer. */
export interface FirmaTrazo { nombre: string; documento: string; trazo: string; cuando: string; huella: string; medio: 'cuenta' | 'presencial'; cuenta?: string; acepta: string[] }

export interface Persona extends Base {
  nombre: string; numeroId: string; municipio?: string; direccion?: string; correo?: string; telefono?: string
  cargo: string
  /** Iniciales que distinguen sus consecutivos: COT-XX-0001. */
  serie: string
  inicio: string; fin?: string
  /** Básico de cada mes, y días de la etapa inicial, en la que no hay comisiones ni bonos. */
  basico: number; diasEtapa: number
  pctNuevo: number; pctRecaudo: number; gracia: number
  /** Comisión sobre la parte de las ventas nuevas del mes que pasa de `metaAlta`. Sin definir: condiciones anteriores. */
  pctAlto?: number; metaAlta?: number
  /** Comisión de una mensualidad pagada después del corte, hasta `gracia` días. En la fecha o antes rige `pctRecaudo`. Sin definir: condiciones anteriores. */
  pctTarde?: number
  banco?: { banco: string; tipo: string; numero: string; llave?: string }
  firma?: string | null
  terceroId?: string
  /** Cuenta con la que ingresa. */
  uid?: string; correoAcceso?: string; activo?: boolean
  /** Su cuenta en BioFutbol. */
  futbolUid?: string
  /** Entra a BioFutbol desde aquí, sin otra clave. */
  futbolPase?: boolean
  /** Periodos ya pagados (fecha de inicio). */
  pagados?: string[]
  /** Contrato que el dueño le envió a firmar y el código de su texto. Ella no puede cambiar este dato. */
  contrato?: { id: string; huella: string }
  /** Bonos por meta. Cada cambio agrega una versión desde un periodo; los periodos cerrados conservan la suya. */
  incentivos?: Incentivos[]
}
export interface Incentivos {
  desde: string; activo: boolean
  niveles: { nombre: string; ventas: number; bono: number }[]
  cartera: { pct: number; minimo: number; bono: number }
  apps: { cuantas: number; bono: number }
}
export interface PlanApp { id: string; nombre: string; implementacion: number; mensual: number; porUnidad?: string }
/** App propia que se vende por suscripción. */
export interface AppPropia extends Base {
  nombre: string; descripcion?: string; publico?: string; nota?: string; web?: string
  /** Marca del catálogo; el logo propio, si lo hay, la reemplaza. */
  marca?: string; logo?: string; color?: string; color2?: string
  enlaces: { t: string; url: string }[]; planes: PlanApp[]
  redes?: Marketing
}
/** Guía de redes de una app: cuándo publica, cómo habla y los prompts con los que trabaja el equipo. */
export interface Marketing {
  activa?: boolean; dias?: number[]; hora?: string; redes?: Red[]
  tono?: string; publico?: string; evitar?: string; cta?: string; hashtags?: string; temas?: string
  cuentas?: Partial<Record<Red, string>>; carpeta?: string
  prompts?: { guion?: string; imagen?: string; video?: string }
}
export type Etapa = 'nuevo' | 'contactado' | 'demo' | 'propuesta' | 'cierre'
export interface ClienteApp extends Base {
  encargado?: string; appId: string; nombre: string; contacto?: string; telefono?: string; correo?: string; numeroId?: string; municipio?: string
  planId?: string; unidades?: number; implementacion: number; mensual: number
  /** Próxima fecha de pago. */
  corte?: string
  estado: 'prospecto' | 'activo' | 'suspendido' | 'retirado' | 'perdido'
  /** Paso de la venta mientras es prospecto y próximo contacto. */
  etapa?: Etapa; seguimiento?: string; motivo?: string
  /** Contactos hechos: fecha y qué se hizo. */
  historial?: { f: string; t: string }[]
  /** Lo consiguió la persona encargada: su primer pago paga comisión de cliente nuevo. */
  captado?: boolean
  terceroId?: string; notas?: string
  /** Club de BioFutbol del que viene. Se maneja allá; aquí solo se consulta. */
  enlazado?: string
  /** Mensualidad en otra moneda; `mensual` guarda su equivalente en pesos. */
  original?: { valor: number; moneda: string }
}
export interface PagoApp extends Base { enlazado?: string; original?: { valor: number; moneda: string }; encargado?: string; clienteId: string; cliente: string; app: string; clase: 'nuevo' | 'mensualidad'; valor: number; fecha: string; corte: string; confirmado: boolean }
export type Red = 'facebook' | 'instagram' | 'tiktok'
export interface Escena { id: string; visual: string; voz: string; toma?: string; pantalla?: string; segundos?: number }
export interface Actividad extends Base {
  encargado?: string; clase: 'publicacion' | 'reunion' | 'guion'
  titulo: string; fecha: string; hora?: string; estado: string
  appId?: string; clienteId?: string; texto?: string; enlace?: string
  redes?: Red[]; formato?: string; hashtags?: string; imagen?: string; comentario?: string
  alcance?: number; interacciones?: number
  duracion?: number
  escenas?: Escena[]; guionId?: string
  /** Tema y estilo con los que se armó, para no repetirlos. */
  tema?: string; estilo?: string; orden?: number; ia?: boolean
  promptImagen?: string; promptVideo?: string
  /** Pasos marcados de la producción y enlace del video o diseño para revisarlo. */
  hechos?: string[]; material?: string
}
