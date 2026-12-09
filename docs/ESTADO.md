# Estado del proyecto

Fase actual: **8 — Entrega**. Desplegado en Oracle Cloud Always Free (`VM.Standard.E2.1.Micro`) el 2026-11-17;
repositorio público en GitHub.

- [x] Fase 0 — Bootstrap: repo git local, Node 24, pnpm 9, Docker, FFmpeg disponibles.
- [x] Fase 1 — Entrevista: omitida por instrucción del proyecto (actuar sin preguntar); supuestos en DECISIONS.md.
- [x] Fase 2 — Documentos: REVERSE_ENGINEERING, DECISIONS, TECH_STACK, ROADMAP, CAD_PIPELINE, RENDER_PIPELINE.
- [x] Fase 3 — Monorepo: paquetes `domain` y `contracts` con tests.
- [x] Fase 5 — Showroom, admin, API, workers, assets.
- [x] Fase 6 — Seguridad: sin hallazgos críticos ni altos; medios corregidos ([SECURITY.md](SECURITY.md)).
- [x] Fase 7 — Tests E2E y rendimiento: 152 unit/integración y 40 E2E en verde (2026-11-17) ([TESTING.md](TESTING.md)).
- [x] Fase 8 — Entrega: VM gratuita con Docker Compose + Caddy en `https://showroom.134-65-28-81.sslip.io/`
  ([DEPLOYMENT.md](DEPLOYMENT.md)); código en `github.com/ilandaniele/synapse-real-estate`.

- [x] Roadmap Fase 2 — Modo kiosko para pantallas táctiles ([KIOSK.md](KIOSK.md)).
- [x] Roadmap Fase 2 — Storage S3/R2 con subida presignada ([STORAGE.md](STORAGE.md)).
- [x] Roadmap Fase 2 — Panoramas multirresolución en teselas cubemap (ADR-014).
- [x] Roadmap Fase 2 — Postgres, backups y métricas ([BACKUPS.md](BACKUPS.md), ADR-015).
- [x] Roadmap Fase 2 — Invitaciones y recuperación de contraseña por email ([EMAIL.md](EMAIL.md), ADR-016).
- [x] Roadmap Fase 2 — i18n es/en del showroom (ADR-017); el contenido del admin sigue en un idioma.
- [x] Roadmap Fase 3 — Diff de publicaciones y rollback desde el admin (ADR-018).
- [x] Roadmap Fase 3 — Importador IFC → GLB con `web-ifc` y revisión manual (ADR-019).
- [x] Roadmap Fase 4 — Webhooks de leads firmados para CRM ([WEBHOOKS.md](WEBHOOKS.md), ADR-020).
- [x] Roadmap Fase 4 — Analítica de recorridos por unidad y estancia, sin datos personales (ADR-021).
- [x] Roadmap Fase 4 — Reservas con señal y pago simulado; la unidad pasa a reservada al pagar (ADR-022).
- [x] Stripe Checkout con webhook firmado como proveedor real (ADR-023); cobrar exige cuenta propia.
- [x] Sin SMTP, enlaces de invitación y de restablecimiento copiables desde el admin (ADR-024).
- [x] Villas de Blender en el masterplan y modo «Caminar» en el tour 360 (ADR-027).
- [ ] Backlog del cliente ([BACKLOG_CLIENTE_EDIFICIOS.md](BACKLOG_CLIENTE_EDIFICIOS.md)): hechos tipo de propiedad,
  «Consultar precio», botón WhatsApp, «Cotizá tu propiedad», avance de obra (`/obra`), amenities (en «Áreas»), descripción de puntos de interés y estados Preventa/Próximamente/Bloqueada/No disponible, formas de pago (anticipo y cuotas en la ficha), edificios con disponibilidad por piso, logo de la organización en la portada, tarjetas de tipología y edición masiva de precios y estados en el admin hora del día (día/noche) en el masterplan y línea al punto de interés con «Cómo llegar» en Ubicación, y portada de organización con varios proyectos (`/proyectos`) y marca editable, y etiquetas flotantes de amenities en el masterplan (ubicables con un clic sobre el modelo 3D en el admin), y comparación de materiales por estancia en el tour (variantes de escena), y vista sin techo (dollhouse) de una villa con panel de superficies, y vista desde el balcón en 3D, y home dinámica (scroll-snap, plano de parcelas dibujado al hacer scroll, parallax), y vista 3D fotorrealista de Google opcional en Ubicación (se enciende con `NEXT_PUBLIC_GOOGLE_MAPS_KEY`, paga), y panorama 360 desde el balcón en los tours de Villas 6, 2 y 7 (Blender Cycles), filtro por tipo de propiedad y mensaje de WhatsApp con la unidad actual, y torre 3D (modelo de Blender, ADR-028) en el masterplan con pisos coloreados por disponibilidad que filtran la lista, y ruta de cámara dibujable sobre el plano en el admin para el video guía de Blender, y panoramas de balcón por piso en Torre Los Álamos y Residencias Los Tilos (flechas para subir y bajar de piso, Blender Cycles).

Detalle de avance, comandos y resultados de tests: [PROGRESS.md](PROGRESS.md).
