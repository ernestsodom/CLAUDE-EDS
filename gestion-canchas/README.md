# Gestión de canchas — Atila Argentina / Padel Europa

Plataforma para controlar dos negocios con perfiles separados. Esta carpeta contiene,
por ahora, **solo la maqueta navegable** (`maqueta/index.html`, un único archivo HTML
sin dependencias de compilación). Los datos de proyectos vienen de la hoja CRONOGRAMA de
`ATILA_Padel_Planificacion_2026.xlsx` (9 proyectos, 29 canchas); los cambios se guardan en el
`localStorage` del navegador. El cronograma indica solo meses, así que los días de cada etapa
son estimados (producción = mes completo; salida 1–5, entrega 6, instalación 7–20 y habilitación 21
del mes de logística + instalación).

## Qué cubre la maqueta

| Módulo | Qué muestra |
| --- | --- |
| Ingreso | Equipo interno con usuario y contraseña; clientes con correo y clave. Cada usuario interno ve solo los negocios asignados (Atila Argentina, Padel Europa o ambos). Todos pueden cambiar su propia contraseña. |
| Usuarios y permisos | Solo super administrador: usuarios internos, negocios, rol, permisos **«Eliminar proyectos»** y **«Editar canchas»**, **módulos visibles** (perfiles Gerencia, Comercial, Operaciones, Solo seguimiento o selección uno a uno), activar/desactivar, nueva contraseña y eliminar. Cada usuario ve en el menú solo sus módulos. Siempre queda al menos un super administrador activo. |
| Registro de sesiones | Solo super administrador: cuándo ingresa y sale cada usuario (equipo y clientes), cuántas veces ingresa, tiempo conectado, quién está conectado ahora, equipo y navegador. Filtros por usuario y período. |
| Clientes | Mantenedor de clientes del portal (nombre, club/empresa, correo, teléfono, ciudad, negocio). Al crear el acceso el sistema propone una clave simple (por ejemplo `Volea-4821`) que se puede cambiar; luego se comparte por WhatsApp, correo o copiando el mensaje. Nueva clave, activar/desactivar y eliminar. |
| Portal de clientes | El cliente diseña su cancha en el visor 3D (tipo, césped, postes de luz, amortiguadores, logo y mapa), envía la solicitud, sigue su estado en «Mis solicitudes» y ve y acepta sus cotizaciones en «Mis cotizaciones». Solo ve lo suyo. |
| Bandeja de negocios | Al cargar un negocio se elige la provincia (las 23 provincias, CABA y Uruguay) y la ciudad se escribe libremente; si es una ciudad conocida se ubica en el mapa con sus coordenadas, si no, en la capital de la provincia. Etapas: nuevo contacto → propuesta enviada → negociación → venta cerrada / perdida. Las solicitudes del portal llegan marcadas como nuevas: se aceptan o modifican y se ubican en una etapa. También se cargan negocios a mano con todos los datos del cliente y el diseño de su cancha. Cotizaciones con número, ítems, moneda y validez; se envían por WhatsApp, correo o se publican en el portal del cliente. |
| Proyectos y entregas | Al cerrar la venta se indica la entrega en obra deseada y se crea el proyecto con el diseño del negocio. Contadores (pendientes de entrega con su total de canchas, por etapa, con atraso y cerrados), cronograma consolidado de los proyectos abiertos agrupado por mes de entrega (rango Mes / Trimestre / Semestre / Todo, barras finas por etapa, rombo = entrega en obra, ✓ = habilitada, triángulo = instalación comprometida al cierre) y un carril de instalaciones en paralelo por semana (3 o más en rojo), tarjetas por estado y sección aparte de proyectos cerrados (cancha habilitada). El menú muestra el total de proyectos. Eliminar un proyecto (super administrador o usuarios con el permiso) pide doble validación: el botón «Eliminar proyecto» y escribir su nombre; si venía de un negocio, el negocio vuelve a negociación con una nota en su historial. El servidor rechaza la eliminación a quien no tiene el permiso. Con el permiso «Editar canchas» (o siendo super administrador) se editan los datos del proyecto (nombre, ubicación, cliente, cantidad de canchas, provincia, ciudad y comuna) y la cancha en cualquier momento con el configurador completo (modelo, instalación, colores, logos, entorno y espuma) y los cambios quedan en la trazabilidad; el servidor ignora cambios de cancha de quien no tiene el permiso. |
| Calendario y mapa | Mapa de Argentina por provincias (límites del IGN, cada provincia con su color; las que tienen proyectos más marcadas). Al hacer clic en una provincia, o en su botón bajo el mapa, se acerca y se listan sus proyectos. Zoom y etiquetas por proyecto (canchas, modelo, etapa) y calendario anual: cada proyecto aparece una sola vez, en su fecha de entrega en obra, con el total de canchas por mes. |
| Tipos de cancha | Tres tipos: Atila Competition PRO (panorámica, full personalizada: césped, postes de luz completos, rejas, perfiles traseros superiores y amortiguadores), Atila Semi Panoramic y **Atila Club** (económica, sin personalización: estructura negra y césped azul; se puede agregar amortiguadores y cambiar el color del césped). Logos: el logo ATILA y su isotipo vienen cargados; se elige el logo por ubicación (amortiguadores y puerta de cada lateral, focos de luz) y en los amortiguadores va calado (logo en los costados y círculos arriba). Antes: dos tipos, Atila Competition PRO (panorámica) y Atila Semi Panoramic, con nombre y descripción editables y su vista 3D. Lo que estaba como «Atila Estándar» pasa a Competition PRO. |

## Visor 3D

**Fábrica.** Reemplaza al antiguo perfil «Padel Europa». Tiene su propio rol, «Super administrador de Fábrica»: lo crea
el super administrador general y, a su vez, cada super administrador de Fábrica puede crear otros (y nada más). Ven solo
el panel de control de Fábrica: nunca reciben los datos completos de Atila ni pueden escribirlos (`api/state.js` los
rechaza). El panel muestra los compromisos de entrega con tres fechas (inicio de construcción, partida de las canchas y
entrega en el lugar), por cliente, por país o todos juntos diferenciados por color de cliente; los clientes y países se
agregan o quitan con un clic. Lo de Atila llega solo desde sus proyectos (`fabricaData` en `api/_lib.js`, de solo
lectura, con candado 🔒); los demás clientes los carga la Fábrica (`api/fabrica.js`, entidad `compromiso`). Cada
compromiso indica si las canchas van con cristales y arena, solo cristales, solo arena o sin ninguno; en Atila se fija
en «Editar proyecto y cancha». En la base se ampliaron los valores permitidos de `usuarios.rol` (agrega `fabrica`) y de
`entidades.tipo` (agrega `compromiso`).

**Atraso.** Un proyecto se marca con atraso solo cuando, en el tiempo real, no está en la etapa que le corresponde:
una etapa ya debió terminar según sus fechas y no está confirmada como real. Que una etapa parta unos días después de
lo comprometido al cierre no es atraso si hoy el proyecto está en esa etapa. Los días se cuentan desde el fin previsto
de la etapa vencida; se corrige marcándola como real o ajustando sus fechas. La instalación comprometida al cierre se
sigue mostrando como referencia en el Gantt.

**Contadores con listado.** En «Proyectos y entregas», cada contador (próximo retiro, pendientes de entrega, diseño,
producción, tránsito, instalación, con atraso, cerrados) se puede tocar: debajo se despliega, en la misma pantalla,
el listado de proyectos que forman ese número con sus canchas, fecha de entrega en obra, retiro de carga y estado,
más el total de canchas. Clic en una fila abre el proyecto; tocar de nuevo el contador o «Cerrar» lo pliega.

**Navegación del visor.** No hay un punto fijo: la rueda (o el pellizco) acerca hacia lo que está bajo el cursor,
el clic derecho, Mayús + arrastre o dos dedos desplazan la vista, y el doble clic sobre una pieza vuela hasta ella
(doble clic en el cielo vuelve a la vista inicial). El visor grande tiene accesos rápidos: Vista general,
Amortiguador, Poste de red, Foco, Logo del foco y Puerta. Las líneas de juego se dibujan en blanco sobre el césped y
los vidrios no llevan las aristas diagonales de la malla original.

**Modelo «Pista 2027».** El visor usa la malla CAD de la cancha «Pista 2027» (`maqueta/pista2027.dat`, unos 685 mil
triángulos comprimidos con gzip, 2,7 MB). La malla se separó en piezas que toman los colores de cada proyecto:
césped, postes de luz (completos, con su pilar de transición), rejas y estructura, perfiles traseros superiores,
amortiguadores (por lateral), además de líneas, vidrios, red, herrajes y cabezales de luz. Se carga una sola vez y la
comparten todos los visores de la página. Los logos (puertas, focos y amortiguadores calados), la espuma de las puertas,
el entorno y la iluminación se suman sobre el modelo. Si no se puede cargar (por ejemplo, al abrir `maqueta/index.html`
sin servidor), se usa el modelo dibujado por código que se describe a continuación. `build.js` copia el archivo a
`public/`.


La cancha se dibuja con Three.js (r128, desde cdnjs) con las medidas del modelo de referencia
(padelcourtsmaster.com/elite-padel-court): 10 × 20 m; 18 vidrios templados de 2 × 3 m sin marco con pinzas
(5 por fondo y 2 en cada extremo lateral); anillo principal blanco a 3 m; laterales de malla electrosoldada de
3 m en módulos de 2 m con pilares de fierro y pletinas a 1 y 2 m; una puerta de acceso grande (≈1,9 × 2,2 m) con marco blanco en el centro de cada
lateral, frente a la red; 4 amortiguadores por lado montados en los pilares de fierro; reja superior de 1 m (marcos de 2 × 1 m) solo sobre los fondos y el vértice (2 m de cada lateral);
amortiguadores montados en cada pilar lateral; cuatro postes de luz que continúan los pilares de transición con
tubo curvo y cabezal LED de 3 focos; tubo estructural inferior 80 × 40. La **Semi Panoramic** suma pilares
de transición blancos y tubo circular de 2,5" en las cuatro esquinas. Se rota arrastrando, se acerca con la
rueda o pellizcando y doble clic vuelve a la vista inicial (de frente al lateral, con la cancha completa). Colores editables: césped, postes de
luz y amortiguadores. El logo del cliente se dibuja en ambas caras de cada puerta y en las caras de los amortiguadores, siempre al derecho y sin espejarse, desde cualquier ángulo de giro. Entorno configurable por cancha: administración (contenedor oficina), terraza, graderías, bancos de jugadores, sillas en los fondos y plantas; espuma protectora en el contorno de las puertas, con color a elección. Escenario según la instalación: **Outdoor** con cielo y sol (sombras suaves), contenedor de administración tipo oficina, terraza con mesas y sombrillas, bancos junto a las puertas y sillas en los fondos; e **Indoor** bien iluminado con luz cenital y
oscuro con la luz de los cuatro focos LED y sombras leves.

## Packing list y orden de trabajo

En cada proyecto, «Generar packing list» calcula todas las piezas a despachar desde el diseño de la cancha y la cantidad
de canchas: estructura (pilares, columnas, perfiles), cerramientos (vidrios 2×3, pinzas, rejas 3×2, 3×1 y 2×1, puertas,
espuma), césped con su color, arena, red, iluminación (postes, luminarias, focos), resortes y cubre resortes con su RAL,
logos (sí/no, dónde y cuántas piezas), acrílicos, insumos (tornillería, tornillos, silicona, burletes, pintura) y el entorno
elegido. Todo es editable: cantidades, detalles, ítems nuevos, notas y la marca de «cargado». «Recalcular desde el diseño»
rehace los ítems calculados y conserva los agregados a mano. «Descargar PDF» genera la orden de trabajo (número OT con
revisión, datos del proyecto, fechas de retiro y entrega, resumen del diseño, tabla por secciones con casilla OK, notas y
firmas de preparó, controló, despachó y recibió). Las cantidades por cancha son estimaciones de referencia para revisar.

## Cronograma de cada proyecto

Etapas: venta cerrada, definición de diseño definitivo, producción, salida y transporte, entrega en obra, instalación
y cancha habilitada. Cada etapa tiene **una fecha y una duración** (por defecto: diseño 7 días, producción 20, transporte 5,
instalación 14). La **fecha de retiro de carga** (salida y transporte) es el **hito clave**, el que define el cumplimiento: en el cronograma consolidado, en el de cada proyecto, en las tarjetas y en los contadores (próximo retiro) se marca más grande y en violeta, y el consolidado se agrupa y ordena por mes de retiro. Es el ancla: la define el equipo según el plazo de
entrega y desde ahí se calculan hacia atrás el arranque de producción y la fecha límite del diseño definitivo, y hacia
adelante la entrega en obra, la instalación y la habilitación. Cambiar la entrega en obra mueve el retiro de carga.

Cada fecha es **estimada** o **real**: «Confirmar real» la fija (no se recalcula) y queda registrado en la trazabilidad;
en las líneas de tiempo las fechas estimadas se ven en color apagado y las reales en color pleno. La venta importada del Excel sin fecha queda como estimada.

El estado del proyecto (status, tarjetas, contadores, Gantt y calendario) sale **solo de las fechas**; ya no hay botones
«Iniciar» / «Completar». La fecha de instalación que resulta al cerrar la venta queda como **comprometida**: si la
instalación se corre después de esa fecha, el proyecto figura con atraso.

Al cargar los datos, la página corrige textos guardados con la codificación equivocada (por ejemplo «ChascomÃºs») y pasa
los proyectos del formato anterior a este cronograma; si quien ingresa es del equipo de Atila, la corrección se guarda.

## Sesiones e inactividad

Cada ingreso abre una sesión (tabla `sesiones` en Neon: inicio, última actividad, salida, motivo, IP y navegador).
La sesión se cierra con el botón **Salir** o, si no hay clics ni teclas durante **1 hora**, se cierra sola: la página
cierra la sesión y vuelve al ingreso, y el servidor también la da por cerrada (a la hora de la última actividad) aunque
el navegador se haya cerrado. El siguiente ingreso cuenta como uno nuevo. Mientras el usuario trabaja, la página avisa
actividad al servidor cada 5 minutos como máximo (`api/actividad`).

## Compartir y proteger cotizaciones

Al enviar una cotización el equipo puede:

- **Compartirla** con otros clientes del portal (casillas en la cotización). Ellos la ven en «Mis cotizaciones», pero solo el cliente dueño del negocio puede aceptarla.
- **Protegerla con clave**: el sistema genera una clave (se muestra una sola vez para copiarla o enviarla) y guarda solo su hash SHA-256 con sal. La cotización llega al portal sin precios ni ítems hasta que se ingresa la clave, y también se puede abrir con el enlace `/?cot=<id>` + clave. Se puede generar una nueva clave o quitar la protección. El equipo interno la ve siempre.

La validación de la clave se hace en el servidor (`api/cotizacion`), con espera ante claves incorrectas.

## Línea gráfica ATILA

El perfil Atila Argentina sigue la línea de atilapadel.com: fondo #0d0d0d, texto #f2f2f2, acento menta
#41d7a7, títulos livianos en mayúsculas, bordes finos y esquinas rectas. La web usa Praktika (tipografía
comercial); la maqueta usa Saira de Google Fonts como alternativa libre. Logos en `maqueta/marca/`
(versión blanca para fondo negro y versión oscura para fondo blanco).

## Imágenes de referencia

La maqueta ya no usa las renders 2D; quedan como referencia. `maqueta/canchas/` contiene las renders (tomadas de padelcourtsmaster-frontend.vercel.app/es-cl/pistas/)
y una máscara por imagen (canal R = pasto, G = amortiguadores / perfiles, B = poste de luz), generadas con
`generar_mascaras.py`. La maqueta las lleva incrustadas en `index.html` y recolorea en el navegador
conservando la luminancia original (luces y sombras).

## Foto del amortiguador

`maqueta/amortiguador/` contiene la foto original, el recorte cuadrado usado (solo el amortiguador
principal) y la máscara de sus piezas amarillas (generada con `generar_mascara.py`). Igual que las canchas,
se recolorea en el navegador conservando la luminancia; la tuerca dorada del resorte queda fuera de la máscara.

## Usuarios iniciales de la maqueta (solo en modo local)

| Usuario | Contraseña | Rol | Negocios |
| --- | --- | --- | --- |
| admin | Admin2026! | Super administrador | Todos |
| atila | Atila2026! | Usuario | Atila Argentina |
| europa | Europa2026! | Usuario | Padel Europa |

En la maqueta los usuarios y la sesión se guardan en el navegador (contraseñas con hash SHA-256), así que
**no es seguridad real**: sirve para validar el flujo. En la versión real la autenticación va en el backend
.NET (ASP.NET Core Identity o equivalente, contraseñas con hash en Neon, sesión emitida por el servidor y
permisos validados en cada llamada a la API).

## Publicación (Vercel + Neon)

- **Sitio:** https://atila-gestion-canchas.vercel.app (proyecto Vercel `atila-gestion-canchas`, equipo EDS's projects).
- **Base de datos:** Neon, proyecto `atila-gestion-canchas` (región São Paulo). Tablas: `usuarios`
  (contraseñas con scrypt), `sesiones` (ingresos y salidas), `entidades` (modelos, negocios y proyectos como JSON) y `meta` (numeración de cotizaciones).
- **API** (`api/`, funciones Node en Vercel): `ping`, `login`, `bootstrap` (carga inicial según el rol),
  `state` (guardado por cambios), `cotizacion` (abre una cotización protegida con su clave), `logout`, `actividad`, `sesiones` (registro, solo super administrador) y `users` (administración de usuarios y cambio de contraseña). La sesión es un
  token firmado de 12 horas. Los permisos se validan en el servidor: los clientes solo ven y modifican sus propias
  solicitudes (en las suyas solo pueden aceptar cotizaciones) y las cotizaciones compartidas con ellos; solo el super administrador administra usuarios internos; el equipo administra clientes.
- **Variables de entorno en Vercel:** `DATABASE_URL` (Neon) y `SESSION_SECRET`. No están en el repositorio.
- **Despliegue:** `build.js` envuelve `maqueta/index.html` en `public/index.html`. La misma página detecta si corre en
  Vercel (responde `/api/ping`) y usa la base de datos; fuera de Vercel funciona con datos locales del navegador.
- **Pendiente:** los permisos por módulo se aplican en la interfaz, todavía no en la API; los archivos (logo, mapa)
  se guardan dentro de la base de datos (máx. 2 MB c/u) y conviene moverlos a un almacenamiento de archivos.

## Arquitectura

Se publicó con funciones Node.js en Vercel en lugar de .NET, porque Vercel no ejecuta .NET de forma nativa.
Si se requiere .NET 10, la API puede reescribirse en ASP.NET Core sobre las mismas tablas de Neon y alojarse en un
servicio de contenedores, manteniendo el frontend en Vercel.

## Ver la maqueta

Abrir `maqueta/index.html` en el navegador.

## Cierre del proyecto con éxito

- El estado se calcula con las fechas del cronograma **y** las etapas confirmadas como reales: si una etapa posterior está confirmada, las anteriores se dan por hechas.
- En la ficha del proyecto, «✓ Cerrar proyecto con éxito» (doble confirmación: fecha de habilitación + casilla) marca las etapas pendientes como realizadas, deja la habilitación en esa fecha y el proyecto pasa a «Proyectos cerrados», fuera del cronograma consolidado. «Reabrir proyecto» lo revierte.

## Fábrica: vista compacta

- «Todos juntos (cronológico)» mezcla los compromisos de todos los clientes, coloreados por cliente; «Separado por cliente» y «Por país» los agrupan.
- «Compacta» (por defecto): una fila fina por proyecto (solo los compromisos de un mismo proyecto comparten fila); cada barra muestra la cantidad de canchas y la fecha de entrega, y el encabezado suma las canchas a entregar por mes. «Detallada» mantiene una fila por compromiso con las tres fechas.
