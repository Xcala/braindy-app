# Piloto de producción por pedido

Este cambio solo afecta al trabajador local cuando BRAINDY_RELAY_TARGET coincide exactamente con marca/pedido. No cambia la reunión inicial, el servidor de ChatGPT, las asignaciones ni las credenciales. Sin esa variable se conserva el flujo anterior, sin reintentar con Opus.

## Antes de activarlo

1. Desde server ejecutar `npx tsx --test scripts/relay.test.ts` y `npm run typecheck`. Las pruebas inyectan un proveedor simulado y no envían datos.
2. Usar un entorno aislado con una marca de prueba, sin publicación ni notificaciones a clientes. El trabajador normal sigue procesando otros pedidos si se usa sobre una cola compartida. No arrancar un segundo trabajador sobre la cola real.
3. Verificar que el binario nativo claude esté en PATH y admita los argumentos de pilot.ts. Usar la sesión existente y comprobar la facturación y los límites del proveedor antes de gastar. No habilitar recargas. Builder requiere permisos previos sobre la carpeta y el conector. Si faltan, revisar el bloqueo sin ampliar permisos automáticamente.
4. Solo en ese proceso definir BRAINDY_RELAY_TARGET con el identificador exacto, por ejemplo demo/pedido-interno-01. Eliminar la variable y reiniciar el proceso entre trabajos para volver al flujo habitual.

## Responsabilidades

Researcher contrasta los datos disponibles, Marketer revisa hechos y prepara el mensaje, Creator revisa el mensaje y concreta la dirección visual. Cada uno corre en un proceso distinto de Sonnet con una única respuesta sin herramientas. No inspeccionan archivos ni investigan en internet. Builder recibe los tres criterios y trabaja con los originales. Conserva la revisión visual y los controles de entrega existentes. La instrucción de no publicar no sustituye permisos de prueba. Una objeción detiene el proceso para revisión humana. No hay debate ilimitado ni un quinto agente.

## Límites y auditoría

- Contexto de marca de hasta 2400 caracteres con prioridad a identidad. Si el material compartido supera 9500 caracteres o el encargo final supera 24000, se detiene antes de enviar ese bloque.
- En las tres primeras etapas se comprueba el consumo declarado tras cada respuesta. Si el acumulado supera 24000 tokens incluyendo caché, o falta la medición de entrada o salida, se detiene. Es un freno posterior. Builder tiene hasta 24 turnos y 45 minutos. No existe un límite monetario garantizado.
- Una reserva local por revisión evita repeticiones. Ante error comprobar versiones, archivos y registros antes de decidir una recuperación manual. No retirar reservas durante trabajos activos.
- El directorio pilot dentro de BRAINDY_WORKER_DIR (por defecto ~/braindy-worker) contiene usage.jsonl con fecha UTC, marca, pedido, rol, modelo, tokens y equivalente API cuando está disponible. No sumar el equivalente a los pagos ni duplicarlo con el importador. Los registros son locales y no cambian el panel.
- Cada subdirectorio privado contiene decisiones y objeciones de la marca y pedido. No subirlos a Git. Las decisiones se reutilizan durante 24 horas. Los archivos permanecen hasta su eliminación local. Un cambio exclusivo de tamaño del logo del 1 al 29 por ciento puede conservar investigación y estrategia si sigue coincidiendo el contexto. Cualquier instrucción adicional exige rehacer el análisis.

## Evaluación sin entregas reales

Comparar en pruebas diez encargos emparejados de distintas especialidades. Revisar identidad, precisión, composición, cumplimiento del encargo y exportación a ciegas. Registrar aprobaciones a la primera, correcciones, llamadas, tokens de entrada y salida, caché por separado y duración. Comparar con el flujo de una sesión usando el mismo modelo y recursos. Rechazar la ampliación si empeora la calidad o el consumo por pieza aprobada. Cuatro sesiones pueden consumir más que una.

## ChatGPT en sesión supervisada

Desde server, `npx tsx scripts/chatgpt-draft.ts marca/pedido` conecta el coordinador a un anfitrión ChatGPT por JSONL. La primera línea contiene job (tipo Job con publish false) y context (texto de marca). Por cada turn el anfitrión encarga system e input a una sesión independiente del rol indicado y responde con id, text y, si existen, tokens con input y output. Los asesores responden con Advice en JSON dentro de text. Builder crea archivos en un directorio de prueba, devuelve un resumen y no recibe funciones de entrega. El anfitrión controla acceso a archivos, red y facturación. Usar una copia local de los originales y un contexto mínimo. No reenviar datos privados en la respuesta.

La salida contiene registros usage y el draft con longitud del prompt anterior. Los tokens ausentes permanecen desconocidos. El umbral acumulado solo opera con mediciones aportadas. No hay conexión a API, cola, credenciales ni proveedor alterno. Este modo requiere orquestación desde ChatGPT y no lanza trabajos autónomos. La ejecución de una sesión usa cuota del plan. Usar pruebas offline si la cuenta tiene cobros adicionales habilitados.

## Contexto y medición local para ChatGPT

Definir BRAINDY_O200K con la ruta local a o200k_base.tiktoken, publicado en https://openaipublic.blob.core.windows.net/encodings/o200k_base.tiktoken. El lector valida el SHA-256 publicado en https://github.com/openai/tiktoken/blob/main/tiktoken_ext/openai_public.py antes de contactar al anfitrión. No descarga nada ni envía texto a un servicio de conteo. Sin el archivo se conserva la medición opcional del anfitrión y local es null.

Agrupar usage por runId. local.input suma los campos system e input por separado. local.output mide el texto devuelto. local.before representa la entrada anterior reconstruida con las mismas respuestas. Es una comparación de contexto, sin una segunda inferencia. No incluye herramientas, razonamiento, imágenes, historial de sesión ni sobrecarga del modelo. tokens solo contiene telemetría del proveedor si se recibe. No sumar ambos contadores. El freno presupuestario prefiere la telemetría del anfitrión y usa el conteo de texto cuando falta. No limita cobros.

El paquete conserva las instrucciones del cliente, comentarios y restricciones para todos. Filtra líneas etiquetadas según disciplina, elimina reglas idénticas y envía a Creator el control factual de Researcher junto con el mensaje de Marketer. Builder recibe las revisiones completas. Las reglas obligatorias deben ir en el brief o en Avoid, nunca solo en una etiqueta opcional.

## Operación y actualización

La recarga automática se controla en la cuenta personal de Claude. Este código no modifica ajustes de pago. En el trabajador normal, un límite deja el pedido en espera y conserva la pausa de 30 minutos, sin escalar a Opus. La ruta corta exige cuatro etapas previas completadas, una única corrección visual reconocida y ningún adjunto. El piloto de cuatro procesos continúa limitado al identificador configurado.

El trabajador y el importador corren en el PC. Una vez integrada la rama, esperar a que terminen las sesiones en curso, actualizar la copia de main sin sobrescribir modificaciones locales y reiniciar el trabajador existente una vez. No lanzar dos instancias. Ejecutar primero desde server `npx tsx scripts/usage/import-sessions.ts --dry-run`. El importador convencional ahora consulta orders.jsonl y pilot/usage.jsonl en BRAINDY_WORKER_DIR para asociar sesiones a pedidos al importar. No infiere identificadores históricos. La web no instala el trabajador.

Desde server ejecutar `npx tsx --test scripts/relay.test.ts scripts/operations.test.ts`. En ChatGPT, el anfitrión local usa una caché por contexto, marca y pedido en ~/braindy-worker/chatgpt-memory. BRAINDY_MEMORY_DIR vacío la desactiva. No se reutilizan entradas con archivos ni objeciones. Se dejan de leer tras 24 horas. Conservar el directorio privado.

Costos de IA permite abrir un registro ChatGPT local sin enviarlo a la nube. Los totales de la suscripción no se modifican. Las plantillas tipográficas conservan colores, formato, fuente y textos en JSON. El SVG requiere la fuente instalada. La comprobación de márgenes, contraste y contenido no sustituye la revisión de marca.
