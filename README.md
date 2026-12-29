# BIO Colombia Plus

Cotizaciones, facturas, órdenes de compra, contratos y actas en PDF, para empresas colombianas.
Multiempresa: cada una con su logo, colores, contactos, productos y numeración.

> La app **todavía no firma ni transmite a la DIAN**. Sus facturas son de control interno. Ver [docs/ROADMAP-DIAN.md](docs/ROADMAP-DIAN.md).

## Uso

```bash
npm install
npm run dev             # desarrollo
npm test                # pruebas del motor (cálculos, CUFE, plantillas)
npm run build           # sitio estático en dist/
npm run build:portable  # un solo archivo en dist-portable/index.html, abre con doble clic
npm run logo            # regenera los SVG del logo en public/marca/
```

## Estructura

| Carpeta | Contenido |
|---|---|
| `src/domain` | Reglas de negocio puras: cálculos, numeración, DIAN (CUFE, XML UBL 2.1), plantillas legales |
| `src/data` | Almacenamiento (`store.ts`), municipios DANE, empresa de ejemplo ficticia |
| `src/pdf` | Diseño de los PDF |
| `src/ui` | Pantallas |
| `public/marca` | Logo en SVG y PNG |

## Datos y privacidad

- Los datos se guardan en la nube (Firebase) o, sin configurarla, en el navegador (IndexedDB). El respaldo se descarga desde **Mi empresa**.
- `src/data/empresa.local.json` precarga una empresa y está ignorado por git. Al compilar, **sus datos quedan dentro del resultado**: no publiques en internet una compilación hecha con ese archivo.
- Nunca subas al repositorio certificados, PIN, RUT ni datos de clientes.

## Reglas que el código garantiza

- Una factura o nota emitida no se edita ni se borra: se corrige con una nota crédito o débito.
- Al emitir se guarda una copia de los datos del emisor y del cliente.
- Una empresa no responsable de IVA no puede facturar con IVA.
- Con resolución registrada, la factura respeta su prefijo, rango y vigencia.

## Publicar en Vercel

Importa el repositorio en Vercel y pulsa Deploy: detecta Vite solo. Sin Firebase configurado, los datos quedan en cada navegador.

## Cuentas y datos en la nube (Firebase)

1. Crea un proyecto en Firebase y registra una app web.
2. Authentication: activa **Correo electrónico/contraseña**.
3. Firestore: crea la base en modo producción y publica el contenido de `firestore.rules`.
4. Pega el bloque `firebaseConfig` en `src/data/nube.config.ts` o en la variable `VITE_FIREBASE_CONFIG`. No es un secreto.
5. Crea tu cuenta en la app. Para cerrar el registro, desactiva la creación de cuentas en Authentication, Configuración.

Cada cuenta tiene su espacio privado `/espacios/{uid}`. La numeración se asigna en el servidor con una transacción y requiere internet; el resto funciona sin conexión y se sincroniza después. La versión portable siempre es local.

Prueba de las reglas (necesita Java):

```bash
npx firebase-tools emulators:exec --project demo-bio "node scripts/probar-reglas.mjs"
```

## Equipo por prestación de servicios

- **Mi equipo**: datos y condiciones de cada persona, contrato OPS, usuario y clave, pagos por confirmar, contenido por aprobar, comisiones y cuentas de cobro.
- **Módulo de la persona**: su día, calendario de redes, guiones, reuniones, clientes de apps, documentos, comisiones y cuenta de cobro con informe automático.
- **Qué ve**: solo los registros con su `encargado`. La empresa y el catálogo le llegan por `/espacios/{uid}/vitrina`, sin costos, firma ni datos de la DIAN. Su acceso está en `/accesos/{uid}` y solo lo cambia el dueño.
- **Comisiones** (`src/domain/equipo.ts`): se calculan sobre pagos confirmados por el dueño.
- **Metas y bonos** (`src/domain/incentivos.ts`): metas sobre los primeros pagos confirmados de clientes nuevos, bono por cartera al día y bono por vender varias apps. El dueño los activa en la página de la persona. Cada cambio rige desde el periodo en curso; los terminados no cambian. Entran a la cuenta de cobro cuando el periodo termina. El básico se paga todos los meses; el primero no lleva comisiones ni bonos. Comisiones (`COMISION` en `src/domain/equipo.ts`): 10 % de clientes nuevos y 12 % sobre lo que pase de la meta alta; mensualidades al 1 % en su fecha, 0,5 % hasta 8 días después y nada desde el día 9. La pantalla (`src/ui/Ganancias.tsx`) y la cuenta de cobro usan la misma cuenta.
- **Apps** (`src/domain/catalogoApps.ts`): catálogo con logo, colores, planes y enlaces de cada app. Los logos están en `src/assets/apps`. La marca se copia en cada documento al crearlo.
- **Ventas y cobros** (`src/domain/ventas.ts`): pasos de la venta con fecha de próximo contacto, y cobros por urgencia, con el mensaje de WhatsApp escrito.
- Al cambiar `firestore.rules` hay que publicarlas en la consola de Firebase. Se prueban con `scripts/probar-reglas.mjs`.
