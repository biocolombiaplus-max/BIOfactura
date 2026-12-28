# Camino a la facturación electrónica

## Listo
- Datos del emisor y del cliente con los códigos de la DIAN y del DANE.
- Resolución, rango, vigencia y consecutivo controlados.
- CUFE y CUDE. La prueba automática reproduce el ejemplo del Anexo Técnico.
- XML UBL 2.1 de factura, nota crédito y nota débito, **sin firmar y sin validar contra la DIAN**. Puede requerir ajustes en el set de pruebas (por ejemplo, códigos de unidad: hoy todos usan `94`).

## Fase 1. Servidor (requisito para lo demás)
- Listo: cuentas de usuario, base de datos privada por cuenta y numeración en el servidor.
- Falta: varios usuarios por empresa, respaldos automáticos y guardado cifrado de certificados. El certificado y el PIN no pueden vivir en el navegador: exigen funciones de servidor.

## Fase 2. Facturador con software propio
1. Certificado digital de una entidad acreditada por el ONAC.
2. Registrar el software en el portal de habilitación de la DIAN y obtener identificador, PIN y TestSetId.
3. Firma XAdES-EPES del XML y envío SOAP con WS-Security (`SendTestSetAsync`, `SendBillSync`, `GetStatus`).
4. Aprobar el set de pruebas, pedir la numeración y pasar a producción.
5. Entregar al cliente el contenedor electrónico (AttachedDocument) y el PDF.
6. Plan de contingencia y eventos RADIAN para ventas a crédito.

## Fase 3. Vender la app
- **Vía rápida:** integrar la API de un proveedor tecnológico ya autorizado.
- **Vía propia:** habilitarse como proveedor tecnológico. Exige, entre otros, ser facturador electrónico, certificación ISO 27001 (o compromiso de obtenerla en el plazo de la norma), patrimonio mínimo y personal profesional. Confirmar los requisitos vigentes con la DIAN.
- Otros documentos: documento soporte, nómina electrónica, POS electrónico y, para prestadores de salud, los campos del sector salud y RIPS.

## Normas de referencia
Artículos 616-1 y 617 del Estatuto Tributario, Resolución DIAN 000165 de 2023 y sus modificaciones, Anexo Técnico 1.9.
