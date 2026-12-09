# Backlog — pedidos del cliente y referencias de Instagram (2026-11)

Fuentes:

- **Pedido del cliente:** la lista pegada en el chat.
- **Videos de Instagram:** 7 videos.
  - winbuild.app
  - urbania3d
  - web.love.ed
  - morfeolabs
  - andre.soulodre
  - inzide.studio3d
  - lz_render
- **Planos PDF:**
  - Pigüé y Alejandro Aguado
  - H. Yrigoyen 270
  - 12 de Octubre 450

Cada fila dice qué existe hoy, qué falta y de dónde sale el pedido.

**Cómo leer la columna «Origen»:**

- **[C]** es un pedido del cliente.
- **[IG]** se observó en un video. Todo lo demás es hipótesis de implementación, no algo observado.

## 1. Datos y backoffice

| Ítem | Origen | Hoy | Falta |
|---|---|---|---|
| Jerarquía Edificio → Piso → Unidad | C, IG urbania3d/andre | **Hecho:** entidad `buildings` (código, nombre, pisos) y `Unit.buildingId`/`floorLevel` (0 = planta baja), validados en la API | Pisos con planos propios, si se piden. |
| Tipo de propiedad | C | **Hecho:** enum `propertyType` (BUILDING_UNIT, DUPLEX, SINGLE_HOUSE, COMMERCIAL) en unidad, admin, ficha y filtro | — |
| Ocultar/mostrar precios | C | **Hecho:** `priceVisible` por unidad; el manifiesto público no envía el precio y muestra «Consultar precio» | Flag a nivel desarrollo, si se pide. |
| Formas de pago | C | **Hecho:** `paymentPlans` por desarrollo (anticipo %, cuotas o saldo a la entrega); la ficha calcula los importes con el precio visible de la unidad | Planes por unidad o con interés, si se piden. |
| Más estados comerciales | IG urbania3d | **Hecho:** Preventa, Próximamente, Bloqueada y No disponible, con colores, transiciones validadas, filtro y leyenda del masterplan | «Consultar» ya lo cubre «Consultar precio» (`priceVisible`). |
| Avance de obra | C | **Hecho:** `construction_updates` (fecha, % entero, título, descripción, foto opcional, inglés) con CRUD en la pestaña «Avance de obra» del admin; página pública `/obra` con barra del último % y línea de tiempo | Galería de varias fotos por hito, si se pide. |
| Carga masiva de precios y vendidas | C | **Hecho:** «Edición masiva» en la pestaña Unidades: tabla con estado, precio, precio visible y piso (solo unidades en un edificio, validado contra sus pisos) por unidad; guarda todos los cambios en un pedido (`PATCH /admin/developments/:id/units`, todo o nada) | Importación desde planilla, si se pide. |
| Amenities | C, IG winbuild/andre | **Hecho:** tabla `amenities` (nombre, descripción, render opcional, orden, inglés) con CRUD en la pestaña «Amenities» del admin; se publican en «Áreas» | — |

## 2. Landing y contacto

| Ítem | Origen | Hoy | Falta |
|---|---|---|---|
| Logo de la inmobiliaria o desarrolladora a pantalla completa → listado de proyectos → unidades | C | **Hecho:** `/proyectos` lista los desarrollos publicados de la organización (nombre, lema, color de marca y logo subido como imagen, editables solo por el propietario en «Mi cuenta»; el logo se muestra grande en la portada y se puede quitar) con disponibilidad; abrir uno lo deja activo en todo el showroom. **Hecho:** subdominio por organización (`<slug>.<dominio base>` con `NEXT_PUBLIC_SHOWROOM_BASE_DOMAIN` y comodín en `CORS_ORIGINS`) | DNS comodín y certificado en el hosting; en el subdominio la portada de la organización está en `/proyectos` (la home sigue abriendo el proyecto de demo hasta elegir uno). |
| Botón WhatsApp | C | **Hecho:** `whatsappNumber` (E.164) por desarrollo, editable en el admin; botón flotante con mensaje prellenado que nombra la unidad que se está mirando (ficha, tour, reserva o selección en el masterplan) | — |
| «Cotizá tu propiedad» | C | **Hecho:** página `/cotizar`, lead `kind=VALUATION` con dirección, tipo, m² y dormitorios; filtro y detalle en el admin, columna en el CSV | — |
| UI más dinámica | C, IG web.love.ed | **Hecho** | Home con scroll-snap por sección, plano SVG de parcelas que se dibuja al hacer scroll (con estados), parallax suave del hero y textos que aparecen al entrar; CSS scroll-driven, desactivado con reduced-motion. |

## 3. Vistas 3D

| Ítem | Origen | Hoy | Falta |
|---|---|---|---|
| Vista de edificio con pisos y disponibilidad por piso | C, IG urbania3d/andre | **Hecho:** en `/unidades`, una pila por edificio con «Piso N · X de Y disponibles»; un clic filtra la grilla. La ficha muestra edificio y piso. **Hecho (3D):** con «Torre en el masterplan» (X/Y/Z) cargada en el admin, el masterplan dibuja la torre en volúmenes por piso coloreados por disponibilidad (verde con libres, rojo vendido, gris sin unidades) y una etiqueta con «Piso N · libres/total»; un clic en el piso o en la etiqueta filtra la lista y lo resalta **Hecho (modelo):** la torre es el edificio de Blender de Torre Los Álamos (`/models/torre.glb`: planta baja, un piso tipo por nivel y azotea, 17,7 × 9,7 m y 3,07 m por piso), con los colores de disponibilidad en una envolvente translúcida por piso | Un modelo propio por edificio, si se pide (hoy todos usan el mismo). |
| Día/noche con hora ajustable | C, IG winbuild/andre | **Hecho:** slider de hora (00–23) en el masterplan: mueve el sol, cambia cielo y luz ambiente, y de noche enciende ventanas y lámparas | Hora real según la ubicación, si se pide. |
| Entorno realista (Google) | C, IG urbania3d/inzide | MapLibre 2D | **Hecho (código):** botón «Mapa / 3D realista» en Ubicación con Google Photorealistic 3D (`gmp-map-3d`). Se activa solo con `NEXT_PUBLIC_GOOGLE_MAPS_KEY`; sin key no se muestra ni llama a Google. **La key es paga: la crea el cliente.** |
| Corte «dollhouse» de unidad | IG lz_render | **Hecho:** «Vista sin techo» en la tarjeta de una villa: un plano de corte a 2,4 m quita techo y planta alta, aparecen piso, tabiques y muebles de planta baja (parte `_Interior` del GLB) y la tarjeta lista superficies (interior, terraza, total construido, parcela). Se apaga al elegir otra unidad | Interiores reales por tipología (hoy volúmenes genéricos); unidades de edificio. |
| Etiquetas flotantes clicables en la torre | IG urbania3d/andre | **Hecho** para villas y amenities (`markerPosition` editable en X/Y/Z desde el admin, o con «Elegir en el modelo 3D»: clic sobre el GLB del desarrollo; tarjeta en el masterplan) | Hecho también para torres y pisos (ver «Vista de edificio»). |

## 4. Unidad

| Ítem | Origen | Hoy | Falta |
|---|---|---|---|
| Tour 360 | C | Hecho (Marzipano + render Blender) | Panoramas reales por unidad (ver §5). |
| Vista real desde el balcón | C, IG andre | **Hecho (3D):** «Vista desde el balcón» en la tarjeta de la villa lleva la cámara a la fachada que mira hacia afuera del complejo, a 4,6 m del suelo, y solo deja mirar alrededor (sin zoom ni desplazamiento); es excluyente con la vista sin techo. **Hecho (360, Villas 6, 2 y 7):** escena «Vista desde el balcón» del tour renderizada con Blender Cycles (6600 px, 256 muestras, estilos cálido/contemporáneo/mediterráneo; Villa 7 solo cálido, el único que tiene renderizado) a 4,6 m sobre la terraza sur, enlazada desde Terraza y Vista aérea; la villa es de una planta, así que es una vista elevada equivalente a un primer piso. **Hecho (3D, edificios):** en una unidad de edificio con torre en el masterplan, «Vista desde el balcón» pone la cámara a 1,6 m sobre su piso, del lado de la torre que mira hacia afuera del complejo | Panorama real por piso (foto de dron o render del entorno real). |
| Comparar materiales | C | **Hecho:** una escena puede ser variante de otra (`variantOf` + `variantLabel`, misma unidad, sin cadenas, validado en la API); el tour muestra «Comparar materiales» con «Original» y cada variante, conserva la vista al alternar y vuelve a «Original» al cambiar de estancia. Seed: «Porcelanato» en el living placeholder y estilos Contemporáneo/Mediterráneo en las villas 4D cuando están exportados. La etiqueta del material se traduce al inglés desde el admin (bloque «Inglés») | Hotspots propios por variante, si se piden. |
| Tarjetas de tipología | IG andre | **Hecho:** tarjetas en `/unidades` por tipología (rango de m² y dormitorios, disponibles, «Desde» precio) que filtran la grilla | Imagen o plano por tipología, si se pide. |
| Filtros | C | Hechos (masterplan/unidades); piso hecho en `/unidades`; tipo de propiedad en ambos, visible solo cuando el proyecto tiene más de un tipo | — |
| Renders | C | Galería | — |
| POI con descripción y distancias | C, IG winbuild | **Hecho:** campo `description` (con inglés) editable en el admin; se ve al elegir el punto en «Ubicación». Al elegirlo, el mapa dibuja una línea desde el desarrollo, muestra la distancia en línea recta y un enlace «Cómo llegar» (OpenStreetMap) | Ruta por calles (necesita un servicio de rutas), si se pide. |

## 5. Ingesta desde planos (pipeline)

| Ítem | Origen | Hoy | Falta |
|---|---|---|---|
| Subir plano PDF o SketchUp → modelo automático → ajustes | C | IFC → GLB y render 360 desde `PANO_*` | PDF vectorial → muros → GLB con `PANO_<ambiente>` (prototipo en `tools/plan-to-blender`). Requiere revisión manual. SketchUp: exportar a IFC/DAE desde SketchUp. |
| Recorrido por línea de cámara (morfeolabs) | IG morfeolabs | Prototipo: ruta que esquiva muros, a 1,5 m, con parada en cada ambiente; stills y video guía en Blender. **Hecho:** ruta dibujable con clics sobre el plano en el admin, guardada por plano y exportable a `build_model.py --route` | Varias paradas por ruta dibujada, si se pide. |
| Video IA (Seedance) | IG morfeolabs | — | Opcional, pago y con revisión humana. No reemplaza el tour interactivo. |

## Planos recibidos

| Plano | Contenido | Vector utilizable |
|---|---|---|
| 12 de Octubre 450 | PB + pisos 1–3 (+3,33 m c/u), 10,00 × 30,21 m. Unidades A–D, 25 locales. | Sí, capa `Muros`. |
| H. Yrigoyen 270 | PB + planta tipo 1–7 (4 locales por piso), sala de máquinas +26,10. | Sin capas: se modela por volumen. |
| Pigüé y A. Aguado | 4 dúplex de 66–68 m², PB +0,18 / PA +3,29, azotea +5,92. | Sin capas: se modela por volumen. |
