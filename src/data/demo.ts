/** Empresa de demostración, totalmente ficticia. Sirve para probar la app o mostrarla a un cliente. */
import type { Documento, Empresa, Producto, Tercero } from '../domain/types'
import { hoy, sumarDias } from '../domain/formato'
import { nuevoDocumento, siguienteNumero } from '../domain/documentos'
import { empresaVacia } from './empresa'

const ts = () => new Date().toISOString()
export const empresaDemo = (): Empresa => ({ ...empresaVacia(), id: 'demo', demo: true, nombre: 'Salud Andina Demo S.A.S.', nombreComercial: 'Salud Andina', tipoPersona: 'juridica', tipoId: '31', numeroId: '900123456', municipio: '54001', direccion: 'Calle 10 # 5-20, oficina 301', correo: 'ventas@saludandina.example', telefono: '300 000 0000', whatsapp: '3000000000', representante: 'Laura Ejemplo Pérez', cedulaRepresentante: '1000000000', responsableIva: 'si', cuentas: [{ id: 'd1', banco: 'Banco de Ejemplo', tipo: 'Ahorros', numero: '000 000000 00', titular: 'Salud Andina Demo S.A.S.', llave: '@EJEMPLO01', color: '#1F5F8B' }], notaPago: 'Con la llave Bre-B puede transferir desde cualquier banco.' })

export const tercerosDemo = (empresaId: string): Tercero[] => ([
  ['Clínica Los Nogales S.A.S.', '900765432', 'cliente', '68001', 'Carrera 27 # 48-15', 'compras@losnogales.example', 'juridica', '31'],
  ['Laboratorio Clínico Vital Ltda.', '830456789', 'cliente', '54001', 'Avenida 1 # 14-60', 'gerencia@labvital.example', 'juridica', '31'],
  ['Andrés Ejemplo Rojas', '1090000000', 'cliente', '54001', 'Calle 5 # 2-33', 'andres@correo.example', 'natural', '13'],
  ['Importadora MedEquip S.A.S.', '901234567', 'proveedor', '11001', 'Calle 80 # 20-10', 'pedidos@medequip.example', 'juridica', '31'],
] as const).map(([nombre, numeroId, rol, municipio, direccion, correo, tipoPersona, tipoId], i) => ({ id: 'demo-t' + i, empresaId, creado: ts(), actualizado: ts(), nombre, numeroId, rol, municipio, direccion, correo, tipoPersona, tipoId, telefono: '301 000 000' + i, responsableIva: tipoPersona === 'juridica' ? 'si' : 'no', responsabilidades: ['R-99-PN'] }))

export const productosDemo = (empresaId: string): Producto[] => ([
  ['EQ-001', 'Monitor de signos vitales de 12 pulgadas', 'Equipos médicos', 'producto', 6800000, 19, 'Unidad', 'Parámetros: ECG, SpO₂, presión no invasiva, temperatura y respiración. Incluye accesorios para adulto.', 'Marca Demo', 'MSV-12'],
  ['LB-001', 'Centrífuga de mesa para 12 tubos', 'Laboratorio', 'producto', 3450000, 19, 'Unidad', 'Velocidad de hasta 4.000 rpm, temporizador digital y tapa con bloqueo de seguridad.', 'Marca Demo', 'CT-12'],
  ['OD-001', 'Unidad odontológica eléctrica', 'Odontología', 'producto', 14900000, 19, 'Unidad', 'Sillón eléctrico, lámpara LED, escupidera y bandeja con tres salidas.', 'Marca Demo', 'UO-200'],
  ['SW-001', 'Desarrollo de software de citas médicas', 'Software', 'servicio', 9500000, 19, 'Proyecto', 'Agenda web, recordatorios por WhatsApp y panel administrativo.', '', ''],
  ['MK-001', 'Plan de marketing digital mensual', 'Marketing digital', 'servicio', 1200000, 19, 'Mes', '12 publicaciones, gestión de comunidad, pauta e informe mensual.', '', ''],
] as const).map(([codigo, nombre, categoria, tipo, precio, iva, unidad, descripcion, marca, modelo], i) => ({ id: 'demo-p' + i, empresaId, creado: ts(), actualizado: ts(), codigo, nombre, categoria, tipo, precio, iva, unidad, descripcion, marca, modelo, garantia: tipo === 'producto' ? '12 meses' : '' }))

export function crearDemo(): { empresa: Empresa; terceros: Tercero[]; productos: Producto[]; documentos: Documento[] } {
  let empresa = empresaDemo()
  const terceros = tercerosDemo(empresa.id), productos = productosDemo(empresa.id), documentos: Documento[] = []
  const lin = (i: number, cantidad: number, descuento = 0) => { const p = productos[i]; return { id: crypto.randomUUID(), productoId: p.id, codigo: p.codigo, nombre: p.nombre, detalle: p.descripcion, unidad: p.unidad, cantidad, precio: p.precio, descuento, iva: p.iva } }
  const crear = (tipo: Documento['tipo'], extra: Partial<Documento>) => {
    const n = siguienteNumero(empresa, tipo); empresa = n.empresa
    const d: Documento = { ...nuevoDocumento(empresa, tipo), numero: n.numero, consecutivo: n.consecutivo, estado: 'emitido', hora: '10:00:00', ...extra }
    d.terceroSnap = terceros.find((t) => t.id === d.terceroId); documentos.push(d); return d
  }
  const h = hoy()
  crear('cotizacion', { terceroId: 'demo-t0', asunto: 'Dotación de equipos para el área de urgencias', lineas: [lin(0, 4, 5), lin(1, 1), lin(3, 1)], portada: true })
  crear('cotizacion', { terceroId: 'demo-t2', asunto: 'Dotación de consultorio odontológico', estado: 'aceptado', lineas: [lin(2, 1)], fecha: sumarDias(h, -9), vence: sumarDias(h, 6) })
  const f1 = crear('factura', { terceroId: 'demo-t0', lineas: [lin(0, 2), lin(4, 1)], fecha: sumarDias(h, -40), vence: sumarDias(h, -10), formaPago: 'credito', retenciones: [{ tipo: 'fuente', tarifa: 2.5 }] })
  crear('factura', { terceroId: 'demo-t1', lineas: [lin(1, 2)], fecha: h, vence: sumarDias(h, 30), formaPago: 'credito' })
  crear('recibo', { terceroId: 'demo-t0', origenId: f1.id, valor: 6000000, asunto: `Abono a factura ${f1.numero}`, fecha: sumarDias(h, -5) })
  crear('orden_compra', { terceroId: 'demo-t3', lineas: [{ ...lin(0, 4), precio: 4900000 }], fecha: h })
  return { empresa, terceros, productos, documentos }
}
