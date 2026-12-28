# BIOfactura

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

- Los datos se guardan en el navegador (IndexedDB). El respaldo se descarga desde **Mi empresa**.
- `src/data/empresa.local.json` precarga una empresa y está ignorado por git. Al compilar, **sus datos quedan dentro del resultado**: no publiques en internet una compilación hecha con ese archivo.
- Nunca subas al repositorio certificados, PIN, RUT ni datos de clientes.

## Reglas que el código garantiza

- Una factura o nota emitida no se edita ni se borra: se corrige con una nota crédito o débito.
- Al emitir se guarda una copia de los datos del emisor y del cliente.
- Una empresa no responsable de IVA no puede facturar con IVA.
- Con resolución registrada, la factura respeta su prefijo, rango y vigencia.

## Publicar en Vercel

Importa el repositorio en Vercel y pulsa Deploy: detecta Vite solo y no necesita variables. El sitio sale sin datos de ninguna empresa; se cargan con **Restaurar respaldo** en la pantalla de bienvenida. Los datos quedan en cada navegador, no en el servidor.
