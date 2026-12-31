# Recepcionista IA (servicio de Braindy)

Un agente de voz de ElevenLabs por marca. Contesta el teléfono (y luego WhatsApp y SMS), toma reservas, cambios, cancelaciones, avisos y pedidos de eventos, y responde preguntas con lo que dice el sitio. Piloto: Puerta del Sol (20 nov 2026), que reemplaza a Dapta (US$99/mes).

## Cómo funciona
```
Llamada → ElevenLabs (agente de la marca)
  ├─ herramientas (reservar, cambiar, cancelar, avisar, evento)
  │    → braindy-api POST /webhooks/voice/tool/:action   (cabecera x-voice-key)
  │        ├─ guarda la acción en brands/{brandId}/calls/{conversationId}
  │        └─ reenvía firmada al formulario del sitio del cliente (voiceAgents/{agentId}.forwardUrl)
  │             Puerta del Sol: /api/form → Firestore `envios` + los mismos correos de Resend
  └─ al colgar: webhook post-call → braindy-api POST /webhooks/voice/post-call (firma ElevenLabs-Signature)
       → resumen, duración, número, transcripción y datos en brands/{brandId}/calls/{conversationId}
App: /v1/brands/:brandId/voice (ajustes, número y minutos) y /calls, /calls/:callId, /calls/:callId/audio (miembros con la sección Apps)
```

- **Código:** `server/src/voice/` (`config.ts`, `tools.ts`, `history.ts`, `settings.ts`, `prompt.ts`, `elevenlabs.ts`, `usage.ts`). Pantalla: `web/src/voice/` dentro de Mi marca › Agentes. Prueba completa: `npm run test:voice`.
- **Scripts:** `voice-agent-register.ts` registra un agente, `voice-site-key.ts` saca la clave de un sitio y `voice-import-dapta.ts` importa el historial de Dapta.
- **Firestore (braindy-app):**
  - `voiceAgents/{agentId}` = `{brandId, forwardUrl, active, settings, phone, includedMin}`.
  - `brands/{brandId}.voiceAgent` = `{agentId, active, channels}`.
  - `brands/{brandId}/calls/*`: llamadas, con `source` igual a `elevenlabs` o `dapta`.

## Secretos (Secret Manager de braindy-brand-guideline; nunca en código, chat ni logs)
| Variable en Cloud Run | Secreto | Qué es |
|---|---|---|
| `VOICE_TOOL_KEY` | `voice-tool-key` | Lo mandan las herramientas de ElevenLabs. El mismo valor vive en el secreto de ElevenLabs `braindy-voice-tool-key`. |
| `ELEVENLABS_WEBHOOK_SECRET` | `elevenlabs-webhook-secret` | Firma del webhook post-call. ElevenLabs lo muestra una vez al crear el webhook. |
| `VOICE_FORWARD_SECRET` | `voice-forward-secret` | Clave maestra. Cada sitio recibe solo su clave derivada, HMAC(maestra, `site:<brandId>`), y por eso la clave de un sitio no sirve para otro. |
| `ELEVENLABS_API_KEY` | `elevenlabs-api-key` | Con ella Braindy crea y cambia agentes, asigna números y trae grabaciones. Sin ella, Agentes muestra llamadas y minutos, pero no deja guardar. |

Cada sitio verifica la cabecera `x-braindy-signature: t=<unix>,v1=<HMAC(clave del sitio, "t.cuerpo")>`, que vale 5 minutos. Puerta del Sol guarda su clave como `BRAINDY_VOZ_KEY` en el Secret Manager de `puertadelsol-web`.

## Activar un cliente nuevo
1. **Agente:** en Braindy, elegir la marca › Mi marca › Agentes › Crear agente. Copia voz y herramientas del agente de Puerta del Sol, con las palabras de la marca nueva y sin su base de conocimiento.
2. **Reglas fijas:** cómo toma reservas y qué hace si algo falla vive en `server/src/voice/prompt.ts`, igual para todas las marcas. Guardar desde Braindy reescribe las instrucciones completas: no editar el texto directamente en ElevenLabs.
3. **Sitio:**
   - Su función de formulario acepta la firma de Braindy. Copiar `firmaBraindy` y `TIPOS_TELEFONO` de `puertadelsol-web/functions/index.js`.
   - Cargar su clave con `voice-site-key.ts` y `--data-file`. Borrar el archivo después.
4. **Número:** comprar en Twilio, en la subcuenta del cliente, e importarlo en ElevenLabs. Luego se elige en Agentes › Ajustes › Número que contesta. El cliente desvía su teléfono a ese número.
5. **WhatsApp y SMS:** cuenta de WhatsApp Business del cliente y registro A2P 10DLC para SMS. Ver los costos en el triage.

## Costos de referencia (nov 2026)
- ElevenLabs: US$0,08/min más el LLM (centavos). Plan Starter US$6/mes; Creator US$22/mes si hay varios clientes.
- Twilio: número US$1,15/mes más US$0,0085/min.
- Medido el 31 dic 2026: una llamada de 164 s gastó 2.553 créditos, unos 934 por minuto. Las simulaciones también gastan (460–1.070 cada una).
- Puerta del Sol: unas 14 llamadas y 26–30 min al mes.
- Precio al cliente: US$35/mes por marca (Nicolas, 31 dic 2026), con 40 minutos compartidos entre sus agentes y US$0,50 por minuto extra. Está en `server/src/voice/plan.ts` y en `AgentPricing` de la web.
- Varios agentes por marca: cada uno tiene su tarjeta en Agentes y su página (`/agents/<id>`). Tipo `reservas` (teléfono, con herramientas) o `general` (onboarding, soporte: solo conversa).
- Cobro: la marca activa el plan en Agentes con su tarjeta (Stripe). Al cerrar el mes, el cron diario cobra los minutos extra a esa tarjeta, una sola vez (`brands/<id>/voiceCharges/<mes>`). Una marca que no ha activado el plan no se cobra ni se suspende.
- Si un cobro falla: aviso ese día, otro el día 7 y suspensión el día 15 (el número deja de contestar, el enlace se cierra y su gente no ve las llamadas). Al pagar todo vuelve solo. NicoMarca también puede suspender y reactivar a mano.

## Pendiente
- Probar en el número real que ElevenLabs lo suelta al suspender y lo recupera al reactivar.
