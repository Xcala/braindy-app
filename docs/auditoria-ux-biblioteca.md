# Auditoría UX · Braindy App con la Biblioteca UX

**Fecha:** 24 nov 2026 · **Piloto:** primera vez que se aplican las 33 reglas de la Biblioteca UX (skill `design-audit`, `references/biblioteca-ux.md`) a un producto real.
**Tipo de sitio:** App, panel o CMS. Reglas aplicadas: NAV-2…5, JER-1, JER-3, COL-1, COL-4, FOR-1…4, MOD-1, EST-1…3, MOV-1…3, SIS-1…3. Agregadas por casos claros: JER-2 y COL-2.
**Pantallas:** login, Inicio de una marca, Mis apps, visor del sitio con Ajustes del sitio, admin Hoy, admin Marcas, barra lateral, barra inferior y menú de cuenta.
**Cómo:** búsquedas de código sobre `web/src/` y luego la vista en el servidor local (sesión de Nicolas), a **375 px** y **1440 px**. Marcas usadas en la vista: AR Figures y Grupo Alternativas.
**Columna «Visto»:** ✓ = confirmado en la vista; «código» = solo en el código (no se reprodujo en la vista).
**Nada se editó.** Es un diagnóstico y una ruta.

---

## Lo que ya cumple

- **NAV-2 / NAV-3:** en celular, barra inferior con 4 o 5 secciones diarias, todas con etiqueta. «Pedir» ya no es una burbuja (`.bnav .fab{top:0}`).
- **NAV-4 (cliente):** la navegación va arriba y el perfil está en el encabezado. Hay hover y estado activo. El contador de Pedidos va en amarillo con texto oscuro, con buen contraste.
- **NAV-1:** en celular, el menú de cuenta es una columna con grupos con etiqueta, y la ✕ aparece en el mismo lugar que la foto.
- **JER-1 en el login:** un solo primario («Enviarme un enlace»). Google va como secundario.
- **MOD-1, el componente:** `ConfirmDialog` ya está bien hecho: Cancelar primero, la acción en rojo, el foco atrapado y Escape. Archivar una marca usa Deshacer en lugar de pedir confirmación.
- **EST-2:** se usan skeletons; no hay spinners de pantalla completa.
- **MOV-3:** casi todo respeta «reducir movimiento».
- **NAV-5:** el detalle de un pedido tiene migas de pan.

---

## Hallazgos

| # | Regla (lección) | Página / componente | Qué se ve | Gravedad | Esfuerzo | Visto |
|---|---|---|---|---|---|---|
| 1 | NAV-5 (L15) | Visor del sitio (Mis apps › Abrir) · `links/LinkViewer.tsx:50-60`, `links/viewer.css:7` | A 375 px la barra mide 648 px: la **✕ de cerrar** queda en x = 607 y «Abrir en pestaña nueva» también, fuera de la pantalla. El título mide 0 px. El selector Computador/Tableta/Celular se ve aunque el CSS lo oculta en celular, porque `.seg{display:inline-flex}` en `bd-app.css` pisa `.lview-sizes{display:none}`. En el celular no hay Escape: el cliente queda sin salida visible. | Alta | S | ✓ |
| 2 | JER-3 (L12) | Admin › Hoy · `pages/admin/Today.tsx:41-45` | A 375 px **el título del pedido y la marca miden 0 px**: cada fila muestra solo el ícono y «Atrasada · era para sáb, 7 de nov» en rojo. La nota con `whitespace-nowrap` se come la fila. No se sabe qué pedido está atrasado. | Alta | S | ✓ |
| 3 | MOD-1 (L13) | Tarjeta de Mis apps (admin) · `links/LinkGrid.tsx:63-66`, `links/useBrandLinks.ts:47` | «Eliminar» borra la tarjeta al instante (`deleteDoc`), sin confirmar y sin Deshacer. Además pesa igual que «Editar» (los dos en azul ghost) y está junto a él. | Alta | S | ✓ |
| 4 | COL-4 (L05) | Ajustes del sitio · `styles/bd-app.css:658`, `links/viewer.css:30` | El estado «Pendiente de decisión» va en morado #8B5CF6 a 11 px sobre el mismo morado al 13 %: **≈ 3.6:1** (calculado), por debajo de 4.5:1. | Alta | S | ✓ |
| 5 | EST-1 (L23) | Inicio · `home/HomeMeetingsRow.tsx:56`, `home/HomeProduction.tsx` | «Siguiente reunión: Todavía no hay reunión agendada» no tiene botón para agendar, aunque `BookMeeting` existe. «Nada en producción ahora. Pide algo…» no tiene el botón Pedir. | Media | S | ✓ |
| 6 | EST-1 (L23) | Mis apps vacía · `pages/MyApps.tsx:19` | Solo dice «Cuando publiquemos tu sitio web o una app, aparece aquí». El cliente no tiene ninguna acción (por ejemplo, «Pedir un sitio»). | Media | S | ✓ |
| 7 | MOD-1 (L13) | `brands/identity/BrandFiles.tsx:36` (quitar archivo fijado) y `plan/AdminPlan.tsx:36` (quitar del plan) | Usan `window.confirm` nativo en lugar de `ConfirmDialog`. | Media | S | código |
| 8 | COL-4 (L05) · SIS-1 | Menú de cuenta · `styles/bd-app.css:530-539` | Se usa `var(--mute)` sin definirlo. Los chevrons caen a #9ca3af, ≈ 2.5:1 sobre blanco, por debajo del 3:1 que piden los íconos. | Media | S | código |
| 9 | NAV-4 (L06) · NAV-2 | Barra admin · `app/AppShell.tsx:18-29, 84-88` | En escritorio, 10 ítems planos sin grupos ni contadores (Hoy no muestra cuántos atrasados hay). En celular, 10 pestañas con scroll horizontal: solo se ven Hoy, Estudio, Marcas y parte de Propuestas. | Media | M | ✓ |
| 10 | JER-3 (L12) | Admin › Marcas · `pages/admin/Brands.tsx:91-92` | A 375 px la tabla tiene un mínimo de 920 px: hay que deslizarla de lado y los nombres se cortan («Banco Fa…», «Blacky…»). La salud y el interruptor quedan fuera de la vista. | Media | M | ✓ |
| 11 | COL-1 (L05) · COL-2 (L04) | Admin › Hoy · `Today.tsx:54-55`; Ajustes del sitio · `bd-app.css:624` | Hoy pinta las tarjetas como bloques de color (rosado y crema). El panel de ajustes reutiliza los **colores de los Brains como estados** (morado Marketer = «decisión», azul Builder = «en curso») y suma verde y amarillo: 5 colores no neutros en una columna de 300 px, y el morado ya no significa «Marketer». | Media | M | ✓ |
| 12 | JER-3 (L12) | Tarjeta de Mis apps · `links/LinkGrid.tsx:11-17, 44-50` | Sin captura, la portada es un degradado genérico que ocupa ~40 % de la tarjeta y no dice nada. Abrir, ↗, Editar y Eliminar son 4 enlaces de texto con el mismo peso. | Media | M | ✓ |
| 13 | EST-3 (L23) | Buscador Ctrl K · `components/CommandK.tsx:118` | Sin resultados, solo dice «Sin resultados»: no sugiere otro término ni da una salida (pedir, ver archivos). | Media | M | código |
| 14 | SIS-1 (L03, L08) | Toda la app | 314 hex sueltos en 57 archivos `.tsx`. El rojo de error existe en dos versiones: `#C0362C` (6 usos) y `--danger #C0262D`. | Media | M | código |
| 15 | FOR-1 (L10) | Formulario de tarjeta · `links/LinkGrid.tsx:95-97`; Avisos de WhatsApp · `settings/NoticesCard.tsx:111` | Hay desplegables con 2 o 3 opciones: Estado (En vivo / En construcción), Tipo (Sitio / App / Panel) e Idioma (ES / EN). | Baja | S | código |
| 16 | FOR-3 (L10) | Login · `pages/Login.tsx:79` | El placeholder sale en inglés, «you@yourcompany.com», también en la versión ES. | Baja | S | ✓ |
| 17 | JER-2 (L17) | Login · `Login.tsx:99, 107`; vacíos de Inicio | Textos de apoyo de 2 líneas centrados: cada línea arranca en un punto distinto. | Baja | S | ✓ |
| 18 | MOV-3 (L15) | `index.css:63-64` | `.typed-caret` parpadea sin `prefers-reduced-motion`. Parece no usarse en ningún `.tsx`: se puede borrar. | Baja | S | código |
| 19 | MOV-2 (L11) | `ConfirmDialog`, `.scrim`, `.modal` | Los modales aparecen de golpe, sin fundido ni escala (el menú de cuenta sí anima). | Baja | M | código |
| 20 | SIS-2 (L03, L08) | `styles/bd-app.css:4-9, 624` | Los tokens tienen nombre de color (`--azul`, `--niebla`, `--hielo`, `--graphite`) y los estados apuntan a colores de Brain (`--sx-decision: var(--marketer)`). Además, `bd-app.css` tiene 735 líneas. | Baja | L | código |
| 21 | SIS-3 (L14) | Botones | No hay un componente `Button`. Hay 10 clases `.btn-*` hermanas (`btn-wa`, `btn-white`, `btn-outline-light`…), 11 botones de texto con estilos en línea en 8 archivos y una clase aparte, `.spanel-textbtn`. | Baja | L | código |

Las cifras de las lecciones L18, L20, L21 y L22 no están verificadas y no se usan aquí.

---

## La ruta

Cada paso se puede verificar solo, a 375 px y a 1440 px.

**Paso 1 · Alta, esfuerzo S (una tarde)**
1. **Visor en celular (#1):** en la barra quedan solo el título, «Ajustes» y la ✕. «Abrir en pestaña nueva» pasa a ícono. El selector de tamaño se oculta de verdad, con más especificidad que `.seg`.
2. **Hoy en celular (#2):** la nota de fecha baja debajo del título (dos líneas), o se acorta a «Atrasada 7 nov».
3. **Eliminar tarjeta (#3):** borrar y ofrecer Deshacer, el mismo patrón que Archivar marca. El botón va en rojo y separado de Editar.
4. **Contraste del estado «decisión» (#4):** oscurecer el texto (un morado ~#6D3FD9) o subirlo a 12 px y negrita, hasta pasar 4.5:1.

**Paso 2 · Media, esfuerzo S**
5. **Vacíos con acción (#5, #6):** «Agendar reunión» (BookMeeting), «Pedir algo» (Pedir) y, en Mis apps, «Pedir un sitio».
6. **Confirmaciones (#7):** cambiar los dos `window.confirm` por `ConfirmDialog`, con título de verbo + objeto.
7. **Gris de íconos (#8):** definir `--mute` con ≥ 3:1.
8. **Desplegables cortos (#15):** pasar a botones segmentados (`.seg`, que ya existe). **Placeholder (#16)** traducido. **Textos (#17)** a la izquierda. **Animación sin uso (#18)** borrada.

**Paso 3 · Media, esfuerzo M**
9. **Barra admin (#9):** grupos con etiqueta y contador de atrasados en Hoy. En celular, según la decisión 1.
10. **Marcas en celular (#10):** por debajo de 768 px, una lista de tarjetas (nombre, salud, interruptor) en lugar de la tabla.
11. **Tarjeta de Mis apps (#12):** usar una captura real del sitio como portada (o una portada baja si no hay). Abrir como único enlace fuerte y Editar/Eliminar en un menú ⋯.
12. **Buscador (#13):** sin resultados, sugerir el término parecido y dar accesos a Pedir y Archivos.
13. **Hoy (#11):** tarjetas en superficie clara; el color solo en el número y la etiqueta de «Atrasado».

**Paso 4 · Esfuerzo L (sistema de diseño)**
14. **Tokens semánticos (#14, #20):** primitivos (`grey-100…900`, `blue-500`) y semánticos (`text-secondary`, `bg-surface`, `status-decision`…). Un solo rojo de error. Partir `bd-app.css` por área.
15. **Componente `Button` (#21):** `variant` (primary, secondary, tertiary), `tone` (neutral, critical) y `size` (sm, md, lg). Reemplazar los botones de texto con estilos en línea.
16. **Movimiento en modales (#19):** fundido del fondo y escala del modal, con «reducir movimiento».

---

## Decisiones de producto (para Nicolas)

1. **Admin en el celular:** ¿necesitas las 10 secciones o te bastan Hoy, Marcas y WhatsApp abajo, con el resto en el menú?
2. **Colores de los Brains:** ¿quedan solo para los Brains (firma y avatar), y los estados usan su propia paleta (verde, ámbar, gris)? Hoy el morado significa a la vez Marketer y «Pendiente de decisión».
3. **Inicio a 1440 px:** el estudio ocupa todo el primer pantallazo y «En producción» queda debajo. ¿Sube lo que necesita al cliente (entregas por aprobar, producción) por encima del estudio, o el estudio se queda como portada?
4. **Mis apps vacía para el cliente:** ¿le ofrecemos «Pedir un sitio o una app» o lo dejamos solo informativo?

---

## Sobre el piloto

- Las reglas sirvieron: de 21 hallazgos, 13 se confirmaron en la vista y 4 son de gravedad Alta y esfuerzo S.
- Lo más valioso vino de mirar a 375 px (#1, #2, #10). Ahí fallan las reglas de jerarquía y de camino de vuelta, más que en el código.
- Huecos de la biblioteca para apps: falta una regla de **«tablas y filas en celular»** (#2, #10) y una de **«borrar sin red»**: MOD-1 cubre el texto del modal, pero no la falta de confirmación ni de Deshacer (#3).
