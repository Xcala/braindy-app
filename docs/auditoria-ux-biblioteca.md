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

---

# Parte 2 · Análisis lección por lección (L01–L24)

Pedido de Nicolas: revisar la app contra **cada una** de las 24 lecciones, para que no se escape nada. Esta parte se suma a los hallazgos #1–#21. Los nuevos siguen la numeración desde #22.

Criterio de cada lección: la lista «Revisa…» de su ficha en la Biblioteca UX. Pantallas nuevas revisadas: Pedidos (tablero, a 1440 y 375 px), detalle de un pedido (375 px), formulario Pedir, Calendario, Accesos, Agendar reunión y la propuesta pública.

**Estados:** ✅ cumple · 🟡 cumple en parte · ❌ no cumple · — no aplica.

## Resumen

| Lección | Tema | Estado | Hallazgos |
|---|---|---|---|
| L01 | Menú móvil en una columna | 🟡 | #35, #38 |
| L02 | Íconos al tamaño del interlineado | 🟡 | #22 |
| L03 | Tokens con nombre de función | ❌ | #20 |
| L04 | Formularios: color solo donde se decide | 🟡 | #23 |
| L05 | Menos colores | 🟡 | #11, #24 |
| L06 | Barra lateral: navegación primero | 🟡 | #9 |
| L07 | Un solo botón primario | 🟡 | #23 |
| L08 | Tokens en capas | ❌ | #14 |
| L09 | La barra de pestañas solo navega | ✅ | — |
| L10 | Sin exceso de desplegables | 🟡 | #15 |
| L11 | Jerarquía de movimiento | 🟡 | #19 |
| L12 | Jerarquía en tarjetas | 🟡 | #2, #10, #12 |
| L13 | Modales sin «¿Estás seguro?» | 🟡 | #3, #7, #25, #26 |
| L14 | Componentes como código | ❌ | #21 |
| L15 | Tres transiciones | 🟡 | #1, #18, #27, #28 |
| L16 | Degradados limpios | 🟡 | #29 |
| L17 | Deja de centrar el texto | ✅ casi | #17 |
| L18 | Pestañas a la vista | 🟡 | #9, #31 |
| L19 | Carrito que se desliza | — | — |
| L20 | Tallas en botones | — | — |
| L21 | Logos de confianza en gris | — | #32 (oportunidad) |
| L22 | Tres planes y un señuelo | 🟡 | #33 |
| L23 | La pantalla vacía es la primera impresión | 🟡 | #5, #6, #13, #30 |
| L24 | Skeleton, spinner, barra o nada | 🟡 | #28, #34 |

**Balance:** 3 lecciones se cumplen, 15 se cumplen en parte, 3 no se cumplen y 3 no aplican. Las tres que no se cumplen (L03, L08, L14) son del sistema de diseño: es el fondo que hace que los demás arreglos no se repitan.

## Detalle por lección

### L01 · Menú móvil en una columna ✅
- **Ya está:** el menú de cuenta en el celular es una sola columna, con grupos con etiqueta («Grupo Alternativas», «Más de tu marca», «Cuenta»). La foto se vuelve ✕ en el mismo lugar y las filas miden más de 44 px.
- **Por mejorar:** nada.

### L02 · Íconos al tamaño del interlineado 🟡
- **Ya está:** en la barra lateral, los íconos van en una caja fija de 20 × 20 alineada a una línea guía.
- **#22 (nuevo):**
  - La barra lateral usa texto de 14 px con interlineado 1 (14 px) junto a íconos de 20 px, y 12 px de separación (la lección pide 20 px de interlineado y 8 px).
  - La barra inferior pone íconos de 22 px junto a texto de 11/14.
  - En el código conviven íconos de 14 y 16 px en listas parecidas (26 y 27 usos).
  - Archivos: `app/sidebar.css:17-23`, `styles/bd-app.css:71-73`.
  - **Baja · S.**

### L03 · Tokens con nombre de función ❌
- **Ya está:** hay variables en `:root`.
- **Por mejorar:**
  - Los nombres son de color: `--azul`, `--rosa`, `--niebla`, `--hielo`, `--graphite`.
  - No hay capas `bg`, `bg-surface` y `bg-fill`, ni tokens propios para texto, ícono y borde.
  - El modo oscuro tiene que pisar cada componente a mano: `bd-app.css:582` es una lista de ~40 selectores con `!important`. Es justo el síntoma que la lección predice.
  - Ver #20.

### L04 · Formularios: color solo donde se decide 🟡
- **Ya está:**
  - En Pedir, la decisión clave va primero: se elige el tipo de pedido y eso arma las preguntas.
  - Las preguntas son chips y la fecha se elige con chips («cuando puedan», «elegir fecha»).
- **#23 (nuevo):**
  - Las opciones elegidas se pintan como **botón primario azul relleno**.
  - Pasa en la categoría del formulario Pedir (`requests/ask/AskCompose.tsx:145`), junto al botón Enviar, también primario.
  - También en la hora elegida al agendar (`home/BookMeeting.tsx:73`), junto a «Agendar», primario (`:77`).
  - Y en los filtros de red del Calendario (`pages/Calendar.tsx:60-61`) y las columnas de Accesos (`pages/Accesses.tsx:59`).
  - El color de marca compite con la acción real.
  - Arreglo: estado elegido con fondo suave y borde (como `.seg .is-on`) y el azul relleno solo en el botón de enviar.
  - **Media · S.**

### L05 · Menos colores 🟡
- **Ya está:** la navegación es neutra, sin botón de color en la barra inferior, y la paleta base es azul + neutros.
- **Por mejorar:**
  - #11: bloques de color en Hoy, y colores de los Brains usados como estados.
  - **#24 (nuevo):**
    - El tablero de Pedidos junta seis señales de color en una vista: encabezados de columna en azul, amarillo, verde y negro; la columna «Por aprobar» en crema con borde amarillo; etiquetas `#tag` en azul; el chip «faltan datos» en naranja (`#FFF4E5`/`#8A4B00`); y las fechas atrasadas en rojo.
    - Archivo: `requests/RequestsBoard.tsx:11-27, 63, 77`.
    - Arreglo: columnas neutras con un punto de color chico y un solo acento: «Por aprobar», que es lo que necesita al cliente.
    - **Media · M.** Visto a 1440 px.

### L06 · Barra lateral: navegación primero 🟡
- **Ya está (cliente):** la navegación va arriba, Aprende, Apps de terceros, Mi plan y Ajustes van juntos abajo, todo está alineado a la izquierda, con hover y estado activo, y el contador está en la fila de su ítem, a la derecha, con buen contraste.
- **Por mejorar:**
  - #9: el admin tiene 10 ítems planos.
  - La lección pide el buscador a todo el ancho de la barra; aquí vive en el encabezado con Ctrl K. Está bien así y no hace falta cambiarlo.

### L07 · Un solo botón primario 🟡
- **Ya está:**
  - En el login, Google va como secundario y hay un solo primario.
  - En la revisión de una versión, «Aprobar» es primario y «Pedir cambios» es secundario.
  - En la propuesta pública, solo el plan recomendado lleva primario.
- **Por mejorar:**
  - #23: chips elegidos en primario junto al primario real.
  - La parte de «Registrarse como primario» no aplica, porque las cuentas se crean por invitación.

### L08 · Tokens en capas ❌
- **Ya está:** hay una paleta corta de primitivos.
- **Por mejorar:**
  - #14: 314 hex sueltos y dos rojos de error.
  - No existe la capa semántica: los componentes usan primitivos o hex directo.

### L09 · La barra de pestañas solo navega ✅
- **Ya está:** «Pedir» tiene el mismo estilo que las demás pestañas (`.bnav .fab{top:0}`). Todas tienen ícono y etiqueta, el estado activo se nota y lleva la sección correcta (en el detalle de un pedido, «Pedir» queda activo).
- **Por mejorar:** nada.

### L10 · Sin exceso de desplegables 🟡
- **Ya está:** el formulario Pedir usa chips y deja claro si se elige una o varias («· varias»).
- **Por mejorar:** #15 (desplegables de 2 y 3 opciones).
- El estado de cada ajuste del sitio (5 opciones, en la fila) puede seguir como desplegable: es una edición rápida dentro de una lista.

### L11 · Jerarquía de movimiento 🟡
- **Ya está:** el menú de cuenta entra con desplazamiento y respeta «reducir movimiento».
- **Por mejorar:**
  - #19: los modales, el visor del sitio y el buscador Ctrl K aparecen de golpe.
  - La lección pide fondo oscurecido y desenfocado, el protagonista con escala, los controles con fundido simple y esconder la barra inferior mientras está abierto.
  - El visor del sitio ya tapa la barra inferior, eso cumple.

### L12 · Jerarquía en tarjetas 🟡
- **Ya está:** las tarjetas de Pedidos tienen el título con peso, los datos secundarios en gris y un solo botón primario («Revisar»).
- **Por mejorar:**
  - #2 (filas de Hoy sin título en celular).
  - #10 (tabla de Marcas en celular).
  - #12 (portada de Mis apps sin información y 4 enlaces del mismo peso).

### L13 · Modales sin «¿Estás seguro?» 🟡
- **Ya está:** los textos son muy buenos. Todos los títulos llevan verbo y objeto («¿Mover "X" a la papelera?», «¿Archivar X?») y dicen si se puede deshacer («Puedes recuperarlos durante 30 días», «No se puede deshacer»). Ninguno dice «¿Estás seguro?».
- **Por mejorar:**
  - #3 y #7, ya listados.
  - **#25 (nuevo):** `ConfirmDialog` no tiene **✕ para cerrar** arriba a la derecha. Solo se sale con Cancelar, Escape o tocando fuera. Archivo: `components/ConfirmDialog.tsx:31-37`. **Baja · S.**
  - **#26 (nuevo):** «Eliminar» una reunión del cliente (admin, Inicio) la borra al instante, sin confirmar ni deshacer: es el mismo caso que #3. Archivo: `home/HomeMeetings.tsx:64`. **Media · S.**

### L14 · Componentes como código ❌
- **Por mejorar:** #21 (no hay componente `Button`: 10 clases hermanas y 11 botones de texto con estilos en línea). Los chips elegidos que se pintan como botón primario (#23) son un síntoma de lo mismo.

### L15 · Tres transiciones 🟡
- **Ya está:**
  - Hay camino de vuelta con migas de pan en el detalle de un pedido.
  - Casi todo respeta «reducir movimiento».
- **Por mejorar:**
  - #1: el visor del sitio no tiene una salida visible en el celular.
  - #18: la animación del cursor sin «reducir movimiento».
  - **#27 (nuevo):**
    - Ninguna transición tiene motivo, porque no hay ninguna.
    - Pasar de la lista al detalle (drill) es un corte seco.
    - Abrir una tarjeta de Mis apps no hace crecer la tarjeta hasta el visor (continuidad).
    - Las pestañas del panel de ajustes cambian sin animar el contenido (contexto).
    - No se usa View Transitions.
    - **Baja · M.**
  - **#28 (nuevo):** el brillo de los skeletons (`.skel`, `bd-app.css:231`) no se apaga con «reducir movimiento». **Baja · S.**

### L16 · Degradados limpios 🟡
- **#29 (nuevo):**
  - Hay 53 degradados y ninguno está escrito en `hsl()`.
  - Los de las portadas de Mis apps mezclan tonos distintos (azul con cian, azul con morado) en dos paradas (`links/LinkGrid.tsx:11-17`).
  - En la vista se ven limpios porque son radiales sobre un fondo oscuro, pero no salen de una variable que dé variantes.
  - Prioridad baja: aplica solo a portadas y escenarios.
  - **Baja · M.**

### L17 · Deja de centrar el texto ✅ casi
- **Ya está:** solo hay 8 usos de texto centrado, casi todos en elementos cortos (idioma, visor de imágenes, diagrama de Gantt).
- **Por mejorar:** #17 (dos textos de apoyo del login y los vacíos de Inicio).

### L18 · Pestañas a la vista 🟡
- **Ya está:** en el celular del cliente, lo diario va en la barra fija de abajo y lo demás en el menú de cuenta.
- **Por mejorar:**
  - #9: el admin en el celular usa 10 pestañas con desplazamiento lateral.
  - **#31 (nuevo):**
    - **No hay medición de uso**: no hay analítica de producto en la app.
    - La lección pide números de antes y después.
    - Sin ellos no se sabe qué pestañas se usan a diario (por ejemplo, si «Resultados» merece pestaña).
    - Es una decisión de producto: analítica de uso propia, sin cookies de terceros.

### L19 · Carrito que se desliza — no aplica
- Braindy no tiene carrito. La idea de fondo («no sacar a la persona de lo que está haciendo») ya se cumple: Pedir se abre encima (`?new=1`) y el visor del sitio se abre sobre Mis apps.

### L20 · Tallas en botones — no aplica
- No hay variantes de producto. La idea equivalente (opciones a la vista) ya se cumple en Pedir con chips, y en Agendar con horas en botones.

### L21 · Logos de confianza en gris — no aplica hoy (oportunidad)
- **#32 (oportunidad):**
  - La propuesta pública (`/p/:token`) muestra resultados en números y el caso iPark, pero **no muestra logos de clientes** cerca de «Aceptar».
  - Si se agregan, que vayan en gris, sin enlaces y debajo del botón.
  - Es una decisión de producto o ventas.

### L22 · Tres planes y un señuelo 🟡
- **Ya está:** la propuesta pública tiene 3 opciones (Lanzamiento, Transformación, Continuidad). La recomendada lleva etiqueta, borde azul y el único botón primario.
- **#33 (nuevo):**
  - Lo que trae cada opción va como chips agrupados, no como una lista alineada con ✓ y ✗ en el mismo orden: comparar cuesta.
  - Tampoco está pensado el rol de cada plan: ¿hay uno de comparación?
  - Es una decisión de negocio.
  - Archivo: `proposals/public/Sections.tsx:139-165`.
  - **Media · M.**

### L23 · La pantalla vacía es la primera impresión 🟡
- **Ya está:**
  - Hay recorridos guiados (Inicio, Pedir, Cuenta, detalle de pedido) y una incorporación en 3 pasos.
  - «Pedidos vacío» sí tiene botón.
  - Hoy en cero dice «Todo al día aquí».
- **Por mejorar:**
  - #5, #6 y #13, ya listados.
  - **#30 (nuevo):**
    - Pedidos en el celular abre en **Tablero**, y la primera columna que se ve es «En producción · 0», vacía.
    - Encima aparece «Arrastra una tarjeta a otra columna», una instrucción que no sirve con el dedo.
    - Arreglo: en el celular, abrir en Lista o empezar por la columna con contenido, y ocultar el consejo de arrastrar.
    - **Media · S.** Visto a 375 px.

### L24 · Skeleton, spinner, barra o nada 🟡
- **Ya está:**
  - Hay skeletons en páginas y bloques.
  - Las subidas de versiones, de archivos y de propuestas muestran barra de progreso.
  - Hay interfaz optimista en Lanzamientos.
  - No hay spinners de pantalla completa.
- **Por mejorar:**
  - #28: el brillo del skeleton no respeta «reducir movimiento».
  - **#34 (nuevo):**
    - Al enviar un pedido con adjuntos, el botón solo dice «Subiendo archivos…», sin porcentaje.
    - Se ve trabado en archivos grandes.
    - Archivo: `requests/ask/AskCompose.tsx:170`.
    - **Media · S.**

## Hallazgos nuevos (#22–#34)

| # | Regla (lección) | Página / componente | Qué se ve | Gravedad | Esfuerzo | Visto |
|---|---|---|---|---|---|---|
| 22 | JER-5 (L02) | Barra lateral y barra inferior · `app/sidebar.css:17-23`, `bd-app.css:71-73` | Interlineado 1 junto a íconos de 20 px, 12 px de separación; íconos de 14 y 16 px mezclados | Baja | S | ✓ |
| 23 | JER-1 / COL-2 (L04, L07) | Pedir, Agendar, Calendario, Accesos · `AskCompose.tsx:145`, `BookMeeting.tsx:73-77`, `Calendar.tsx:60-61`, `Accesses.tsx:59` | Chips y horas elegidas en azul primario junto al botón de enviar | Media | S | código |
| 24 | COL-1 (L05) | Pedidos, tablero · `RequestsBoard.tsx:11-27, 63, 77` | Seis señales de color en una vista | Media | M | ✓ |
| 25 | MOD-1 (L13) | `ConfirmDialog.tsx:31-37` | Sin ✕ para cerrar | Baja | S | código |
| 26 | MOD-1 (L13) | Reuniones del cliente (admin) · `HomeMeetings.tsx:64` | «Eliminar» borra al instante | Media | S | código |
| 27 | MOV-1 (L15) | Toda la app | Sin transiciones de contexto, drill ni continuidad | Baja | M | ✓ |
| 28 | MOV-3 (L15, L24) | `.skel` · `bd-app.css:231` | El brillo del skeleton no respeta «reducir movimiento» | Baja | S | código |
| 29 | COL-5 (L16) | Portadas de Mis apps · `LinkGrid.tsx:11-17` | Degradados de dos tonos, ninguno en HSL | Baja | M | código |
| 30 | EST-1 (L23) | Pedidos en el celular | Abre en un tablero con la columna vacía primero y el consejo de arrastrar | Media | S | ✓ |
| 31 | NAV-2 (L18) | Toda la app | No hay medición de uso | Decisión | M | código |
| 32 | COL-3 (L21) | Propuesta pública | Sin logos de clientes cerca de «Aceptar» (oportunidad) | Decisión | S | código |
| 33 | ECO-4 (L22) | Propuesta pública · `Sections.tsx:139-165` | Opciones difíciles de comparar; rol de cada plan sin definir | Media | M | código |
| 34 | EST-2 (L24) | Pedir con adjuntos · `AskCompose.tsx:170` | «Subiendo archivos…» sin porcentaje | Media | S | código |

## Cómo cambia la ruta

- **Paso 1 (Alta S):** sin cambios. Lo de la parte 2 no tiene nada de gravedad Alta.
- **Paso 2 (Media S), se agregan:**
  - Chips elegidos en estilo suave, no primario (#23).
  - Deshacer al borrar una reunión (#26).
  - Pedidos en el celular abre en Lista y sin el consejo de arrastrar (#30).
  - Porcentaje al subir adjuntos (#34).
  - ✕ en `ConfirmDialog` (#25).
  - Skeleton con «reducir movimiento» (#28).
  - Interlineado de la barra lateral (#22).
- **Paso 3 (Media M), se agregan:**
  - Tablero de Pedidos con un solo acento de color (#24).
  - Comparación de opciones de la propuesta con ✓ y ✗ (#33).
- **Paso 4 (L), se agregan:**
  - Transiciones con motivo (#27).
  - Degradados en HSL (#29).
  - Los dos van junto a los tokens y el componente `Button`.

## Decisiones nuevas para Nicolas

5. **Medir el uso:** ¿agregamos analítica de producto propia (qué secciones se abren y cuánto), para decidir las pestañas con datos y no a ojo?
6. **Propuesta pública:** ¿mostramos logos de clientes (en gris) cerca de «Aceptar»? ¿Y repensamos las 3 opciones con un rol claro cada una (entrada, mejor oferta, comparación)?

---

## Parte 3 · Lecciones 01 y 02 en todos los menús (24 nov 2026)

Revisados a 1440 y 375 px: barra lateral (cliente y admin), pestañas del admin en el celular, barra inferior, selector de marca, menú de cuenta, sub-pestañas de sección, menús ⋯ y avisos.

| Menú | Dónde | L01 | L02 | Hallazgo |
|---|---|---|---|---|
| Barra lateral del cliente | Computador | ✅ 5 ítems | ❌ texto 14/14, ícono 20, 12 px; subpáginas 13/13 | #22, #36 |
| Barra lateral del admin | Computador | ❌ 10 ítems sin grupos | ❌ | #9, #22 |
| Pestañas del admin | Celular | ❌ 10 pestañas con scroll lateral | — | #9, decisión 1 |
| Barra inferior | Celular | ✅ | ✅ ícono 22 sobre 11/14 | — |
| Selector de marca | Los dos | ❌ grupos a 2 px (igual que dentro); grupo con fila de marca; falta «Todas» | ❌ logos 19–28 px con 14/18 y 12 px; círculos vacíos | #35 |
| Menú de cuenta | Los dos | ✅ | ~ ícono 24 con 17/25,5 y 16 px | #37 |
| Sub-pestañas (Marca, Entregas, anclas) | Celular | ❌ «Investigación» y «Tipografía» cortadas en el borde | — | #38 |
| Menús ⋯ (Archivos, pedidos) | Los dos | ✅ | ❌ ícono 16 con 14/18 y 12 px | #39 |
| Avisos | Los dos | ✅ | ~ «Ver todas» ícono 14 con 13/18 | #39 |

| # | Regla | Dónde | Qué se ve | Gravedad | Esfuerzo |
|---|---|---|---|---|---|
| 35 | NAV-1, JER-4, JER-5 (L01, L02) | Selector de marca · `brands/BrandMenu.tsx`, `.menu-item` en `bd-app.css:147-149` | Grupos sin aire entre ellos; el grupo es una fila más; logos desparejos y círculos vacíos | Media | S |
| 36 | JER-4, JER-5 (L01, L02) | Barra lateral · `app/sidebar.css:17-30` | Amplía #22: subpáginas 13/13 con sangría propia; 4 px entre secciones y 2 px entre subpáginas | Baja | S |
| 37 | JER-5 (L02) | Menú de cuenta · `bd-app.css:532-537` | Ícono 24 con 17/25,5 y 16 px | Baja | S |
| 38 | NAV-1 (L01) | Sub-pestañas en el celular · `.seg-scroll`, `.anchors` | Última pestaña cortada sin señal de que hay más | Media | S |
| 39 | JER-5 (L02) | Menús ⋯ y avisos · `assets/FileMenu.tsx:58`, `components/Notifications.tsx` | Cinco reglas de ícono distintas; propuesta: una clase `.menu-row` con 20/20/8, 24/24/12 y 16/16/6 | Baja | S |

Ruta: #35–#39 entran al paso 2 (esfuerzo S). L01 pasa de ✅ a 🟡 (#35, #38).

### #40 · Una sola navegación en el celular (NAV-1, NAV-2 · L01, L18) · Media · M
- **Hoy (main, publicado):** en el celular hay cuatro menús que se pisan.
  - ☰ menú lateral (`PushDrawer.tsx`): empuja la app y repite las 4 secciones.
  - Barra inferior (`BottomNav.tsx`): Inicio, Marca, Pedir, Resultados y Más.
  - Hoja «Más» (`MoreSheet.tsx`): todas las páginas otra vez.
  - Menú de la cuenta (`AccountSheet.tsx`): Plan, Facturación, Equipo.
- **Arreglo:**
  - La barra inferior es el único menú.
  - Se quita ☰ en el celular; en el computador la barra lateral sigue igual.
  - Las páginas de cada sección van como pestañas arriba.
  - «Más» junta solo lo que no es diario (Aprende, Wishlist, Plan, Equipo, idioma, salir) y es la misma hoja que abre la foto de la cuenta: una columna con grupos.
- **Verificado en app.braindy.co a 375 px (24 nov):** ☰ 7 ítems, barra 4 (Inicio, Marca, Pedir, Más), «Más» 18 (repite Inicio y Pedidos), foto 13 («Volver a admin» dos veces). Aprende en 3 menús, Mi plan en 2. Además un botón flotante «Acciones rápidas»: se queda solo si son atajos de acción y no repite «Pedir».

## Decisiones de Nicolas (24 nov 2026)
1. Admin en el celular: **sí**, Hoy, Marcas y WhatsApp abajo; el resto en Más. Hecho en `claude/ux-paso1`.
2. Colores de los Brains solo para los Brains: **sí**. Los estados de Ajustes del sitio ya usan paleta propia (`claude/ux-paso1`).
3. Subir lo que espera al cliente por encima del estudio: **no**. El estudio se queda arriba.
4. Mis apps vacía: **sí**, botón «Pedir un sitio o una app».
5. Analítica propia de uso: **sí** (pendiente).
6. Propuesta: **sí**, logos de clientes en gris cerca de «Aceptar» y un papel claro por opción.

Paso 1 + #40 implementados en la rama `claude/ux-paso1` (e2bc087), sin desplegar. #2 ya estaba resuelto en main.

## Estado al 24 nov 2026 · todo el plan en staging

Rama `claude/ux-paso1` (commit final tras b263174 / 96f2bbe), publicada en **braindy-app-staging.web.app**. Producción, reglas de Firestore y la API siguen sin tocar.

- **Paso 1 + #40:** visor en una fila, Eliminar con Deshacer, estados con paleta propia, una sola navegación en el celular.
- **Paso 2:** confirmaciones propias con ✕ (#7, #25); modales con movimiento y skeleton quieto con «reducir movimiento» (#19, #28); `--mute` (#8); cursor sin uso fuera (#18); vacíos con acción en Inicio y Mis apps (#5, #6, decisión 4); login en ES y a la izquierda (#16, #17); controles segmentados (#15); opción elegida con fondo suave y ✓ (#23); Pedidos en Lista en el celular (#30); % de subida (#34).
- **Menús (#9, #22, #35–#39):** barra del admin en Trabajo / Ventas / Equipo con atrasados en Hoy; selector de marca por grupos; regla única de íconos `.menu-row`; pestañas con desvanecido y «Estudio» corto.
- **Paso 3 (#10–#13, #24, #33, decisión 6):** Marcas en tarjetas en el celular; Hoy neutro; tarjeta de Mis apps con un solo botón (también cierra #29: sin degradados); Ctrl K con «¿Quisiste decir…?»; tablero neutro; opciones de la propuesta comparables; fila de logos grises lista pero oculta (faltan los logos).
- **Paso 4:** tokens por rol (`styles/semantic.css`, #20), `Button` y `.btn-text` (#21), transición entre páginas (#27), un solo rojo (#14).
- **Decisión 5 · Uso propio:** página Admin › Uso + `POST /v1/usage` + reglas `pageViews`. Solo cuenta cuando se suban reglas y API.

Pendiente: subir reglas + API + web a producción con el «sube» de Nicolas; logos de clientes para la propuesta; migrar los demás botones de texto en línea a `.btn-text`.
