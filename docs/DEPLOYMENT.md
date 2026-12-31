# Despliegue

## Estado
El stack de producción para **una VM gratuita** (Oracle Cloud Always Free) está en el repo:
`Dockerfile`, `docker-compose.prod.yml`, `deploy/Caddyfile` y `.env.production.example`. Se probó en local
(x86_64, Docker Desktop) el 2026-11-15 y se desplegó el 2026-11-17 en una `VM.Standard.E2.1.Micro`; ver
«Desplegado así». No hubo capacidad ARM (A1) en `sa-vinhedo-1`, así que no se construyó en ARM.

## Local (sin Docker)
```bash
pnpm install
cp .env.example .env          # valores locales; SESSION_SECRET de desarrollo
pnpm assets:generate          # ~16 s, genera storage/demo
pnpm db:seed                  # PGlite en .data/pglite, publica la versión 1
pnpm --filter @synapse/api dev          # :4000
pnpm --filter @synapse/showroom dev     # :3000
pnpm --filter @synapse/admin dev        # :3001
```
`pnpm dev` arranca API + showroom + admin en paralelo. Con PGlite el worker de importación corre dentro
del API; el worker independiente (`@synapse/asset-worker`) solo funciona con Postgres real.

## Local con Postgres (docker-compose)
```bash
docker compose up -d postgres
# .env: DATABASE_URL=postgres://synapse:synapse@localhost:5432/synapse
pnpm db:seed && pnpm dev
```
Para la VM con Postgres, worker aparte y backups ver [BACKUPS.md](BACKUPS.md). El compose trae RustFS (servicio `s3`)
para probar el driver S3; por defecto el storage es disco local (`STORAGE_DIR`). Ver [STORAGE.md](STORAGE.md).

## VM única (Oracle Cloud Always Free)

### Arquitectura
Un solo `docker compose` con cuatro servicios:

| Servicio | Qué hace | Puerto |
|---|---|---|
| `caddy` | HTTPS automático (Let's Encrypt) y enrutado | 80, 443 públicos |
| `api` | Fastify + PGlite (volumen `data`) + archivos (volumen `storage`) + worker de importación embebido | 4000 interno |
| `showroom` | `next start` | 3000 interno |
| `admin` | `next start` | 3001 interno |

Caddy sirve cada host con su app y manda `/api/*` y `/media/*` al API **en el mismo origen**. Por eso:

- los frontends se construyen con `NEXT_PUBLIC_API_URL` vacío (llamadas relativas);
- el API corre con `PUBLIC_API_URL` vacío (URLs de media y de subida relativas);
- la cookie de sesión y la CSP quedan same-origin; no hace falta un dominio propio.

En el host del showroom, `/recorridos/*` sale de `~/synapse/recorridos` en la VM (montado solo lectura en Caddy, fuera de git): recorridos 3D de un solo HTML hechos desde planos de clientes, con `noindex` y una CSP que solo admite Three.js desde jsDelivr. Se copian con `scp`; no hace falta reiniciar nada.

Los hosts gratuitos salen de [sslip.io](https://sslip.io), que resuelve `showroom.203-0-113-10.sslip.io` a
`203.0.113.10`. DuckDNS es una alternativa si se prefiere un nombre fijo.

Desde el 2026-11-22 la VM también responde en `synapse-realty.duckdns.org` (showroom) y
`admin.synapse-realty.duckdns.org` (admin); el subdominio DuckDNS está en la cuenta del usuario y apunta a la IP de
la VM. `SHOWROOM_HOST` y `ADMIN_HOST` aceptan listas separadas por comas (Caddy emite un certificado por host), así
que los hosts sslip siguen activos. `CORS_ORIGINS` incluye los cuatro orígenes y `ADMIN_PUBLIC_URL` /
`SHOWROOM_PUBLIC_URL` apuntan a los nombres DuckDNS. Los cuatro orígenes están autorizados en el cliente OAuth de
Google.

El mismo día la pantalla de consentimiento de Google pasó a «In production» (cualquier cuenta de Google puede
ingresar). Google exige un enlace de privacidad para publicar: Branding apunta a `https://synapse-realty.duckdns.org`
y a `/privacidad` (commit `3a9c14a`, desplegado reiniciando solo `showroom`, backup previo `20261122T165144Z`). Con
scopes básicos, sin logo y con menos de 10 dominios no hace falta verificación; subir un logo la exigiría.

Para que la pantalla muestre el nombre de la app («Lomas del Faro», igual al título de la home) se pidió la
verificación de marca. La propiedad `https://synapse-realty.duckdns.org/` quedó verificada en Search Console con el
meta tag `google-site-verification` de `apps/showroom/src/app/layout.tsx` (backup previo `20261123T013204Z`). No hay
que quitar ese tag. El reenvío (Branding → View issues → «I have fixed the issues») se aprobó el 2026-11-23, unas 1,5 h
después de verificar la propiedad, y la marca se publicó con «Publish branding».

### Lo que hace el usuario (requiere su cuenta)
1. Crear la cuenta de Oracle Cloud (pide tarjeta para verificar identidad; Always Free no cobra mientras
   no se haga *upgrade* a Pay As You Go).
2. Crear una instancia `VM.Standard.A1.Flex` (Ampere ARM, hasta 4 OCPU y 24 GB en Always Free) con Ubuntu
   24.04 y su clave SSH pública.
3. En la *security list* de la VCN abrir TCP 80 y 443 (y UDP 443 para HTTP/3).
4. Pasar la IP pública y el acceso SSH.

### Crear la VM cuando no hay capacidad A1
Las regiones con un solo dominio de disponibilidad (por ejemplo `sa-vinhedo-1`) suelen responder
"Out of capacity for shape VM.Standard.A1.Flex". La región *home* no se puede cambiar, así que
`deploy/oracle/launch-a1.sh` reintenta el lanzamiento hasta que haya capacidad.

Requisitos:
- OCI CLI (`uv tool install oci-cli --python 3.12`; si falla con `No module named 'dateutil.rrule'`,
  reinstalar con `--force --reinstall --no-cache`).
- Autenticación una sola vez con `oci setup bootstrap` (abre el navegador; la clave API queda en `~/.oci`,
  nunca en el repositorio).
- Una VCN con subred pública llamada `synapse-public-subnet`, creada en la consola.

```bash
DRY_RUN=1 deploy/oracle/launch-a1.sh   # valida config, subred, AD e imagen sin lanzar
deploy/oracle/launch-a1.sh             # reintenta cada 90 s hasta RUNNING e imprime la IP pública
```

Variables: `SHAPE` (`VM.Standard.A1.Flex`), `OCPUS` (4) y `MEMORY_GB` (24) solo para formas `*.Flex`,
`BOOT_GB` (50), `NAME` (`synapse-showroom`), `SUBNET_NAME`, `SSH_KEY_FILE`
(`~/.ssh/id_ed25519_synapse_oracle.pub`), `RETRY_SECONDS` (90), `MAX_ATTEMPTS` (0 = sin límite),
`COMPARTMENT_ID` (por defecto la *tenancy* de `~/.oci/config`).

El script no lanza nada si ya existe una instancia no terminada con el mismo nombre, solo reintenta los
errores de capacidad, de límite de peticiones (429) y de red (timeouts), y antes de cada intento vuelve a
comprobar que la instancia no exista (un timeout puede haberla creado igual). Asigna IP pública. Con menos recursos
(`OCPUS=2 MEMORY_GB=12`) suele encontrar capacidad antes; todo queda dentro de Always Free.

Alternativa mientras no haya A1: la forma fija `VM.Standard.E2.1.Micro` (AMD x86_64, 1/8 OCPU, 1 GB,
también Always Free) casi siempre tiene capacidad:

```bash
NAME=synapse-micro SHAPE=VM.Standard.E2.1.Micro deploy/oracle/launch-a1.sh
```

Con 1 GB no se puede construir el stack en la VM: las imágenes se construyen en una máquina x86_64 y se
copian (`docker save | ssh … docker load`), y la VM necesita swap.

Desplegado así el 2026-11-17 en `synapse-micro`:

| Paso | Resultado |
|---|---|
| Swap de 4 GB (`/swapfile`, `vm.swappiness=10`) e iptables 80/443 | hecho |
| `docker build --platform linux/amd64` local + `docker save \| gzip -1 \| ssh … docker load` | 1,88 GB, 207 s |
| `pnpm assets:generate` en la VM | unos 20 min (1/8 OCPU); la sesión SSH se cortó, usar `nohup … &` |
| `pnpm db:seed` (con `nohup`) | completo |
| `up -d --no-build` | 4 servicios arriba; memoria 500 MB + 737 MB de swap |
| `https://showroom.134-65-28-81.sslip.io/`, manifiesto, GLB, `https://admin.…/login` | 200; HTTP → 308; HSTS, CSP y `nosniff` presentes |

Redespliegue del 2026-11-18 con reservas (commit `12d4518`): imagen copiada en 228 s y `up -d --no-build`; la
migración `0007_reservations` corre sola al arrancar el API. Después se añadió `PAYMENT_PROVIDER=mock` a
`.env.production` y se reinició solo el API. `GET /api/v1/public/reservations/settings` devuelve
`{"enabled":true,"depositAmount":"3000.00"}`, `/reservar/villa-5` y `/reservations` del admin responden 200 y
`/api/v1/admin/reservations` sin sesión responde 401. No se hizo una reserva de prueba en producción.

Redespliegue del 2026-11-18 con Stripe Checkout y enlaces copiables sin SMTP (commit `8db4a38`): sigue con
`PAYMENT_PROVIDER=mock` y sin SMTP. El showroom, el manifiesto y `/login` del admin responden 200, y
`/api/v1/admin/members` sin sesión responde 401. No se generaron invitaciones ni enlaces en producción.

Paso a Postgres del 2026-11-18 (commit `9571fef`): la VM corre ahora
`docker compose -f docker-compose.prod.yml -f docker-compose.postgres.yml`, con los datos de PGlite copiados a Postgres, el `asset-worker` aparte y backups diarios en
`~/synapse/backups`. El volumen PGlite `synapse_data` se conserva como vuelta atrás. Detalle y pruebas en
[BACKUPS.md](BACKUPS.md#en-la-vm-el-2026-11-18). Desde entonces todos los comandos `docker compose` de la VM
llevan los dos `-f`.

Redespliegue del 2026-11-18 con contenido en español e inglés (commit `7c7e988`, ADR-025): backup previo
`db-20261118T172213Z.dump`, imagen copiada y `up -d --no-build`. La migración `0008_content_translations` corrió
al arrancar el API: las siete tablas tienen `translations` con `{}`. El showroom, `/unidades/villa-6`, el
manifiesto y `/login` del admin responden 200. El seed de demo no se volvió a correr en producción, así que el
contenido sigue en español hasta cargar el inglés en el admin y publicar.

Redespliegue del 2026-11-18 con el arreglo de `sortOrder` en escenas (commit `3998e77`): imagen copiada y
`up -d --no-build`, sin migraciones. El API tardó cerca de un minuto en escuchar y mientras tanto Caddy respondía
502. Después el manifiesto, el showroom y `/login` del admin responden 200, y `PATCH /api/v1/admin/scenes/…` sin
sesión responde 401.

Textos en inglés cargados en producción el 2026-11-18. Tras un backup (`db-20261118T193636Z.dump`) se desplegó
la imagen con `pnpm seed:english` y se corrió en el contenedor del API, primero con `--dry-run`:
```bash
docker compose -f docker-compose.prod.yml -f docker-compose.postgres.yml exec -T -w /app/apps/api api pnpm seed:english --dry-run
```
El script rellena solo las `translations` vacías cuyo texto en español coincide con el seed de demo, y publica
una versión nueva únicamente si, frente a la última publicada, no cambió nada más que traducciones. Resultado:
39 filas traducidas y `lomas-del-faro` publicada como v2; `vista-alta` sin cambios. El manifiesto en vivo trae
`translations.en` y el tour de la villa 6 en inglés muestra «Living room» y «Go inside».

SMTP activado el 2026-11-19 con Gmail y una contraseña de aplicación (cuenta con verificación en 2 pasos,
myaccount.google.com/apppasswords). El usuario la cargó con un script interactivo en la VM, que guarda una copia
`.env.production.bak-<fecha>` y añade `SMTP_URL=smtps://<correo>:<contraseña>@smtp.gmail.com:465`, `MAIL_FROM` y
`ADMIN_PUBLIC_URL`; la contraseña no pasó por el chat ni por git. Luego se recreó solo el API
(`up -d --no-build api`, porque `restart` no relee `env_file`). `transporter.verify()` dentro del contenedor
autentica contra Gmail, y `POST /api/v1/auth/password-reset/request` responde 202 en lugar de 503. Gmail limita
el envío a unos 500 correos al día; para más volumen, usar un proveedor transaccional.

Para cobrar con Stripe (ADR-023), con una cuenta propia:
1. En el panel de Stripe, crear el endpoint de webhook
   `https://<SHOWROOM_HOST>/api/v1/public/reservations/stripe/webhook` con los eventos
   `checkout.session.completed`, `checkout.session.async_payment_succeeded`,
   `checkout.session.async_payment_failed` y `checkout.session.expired`.
2. En `.env.production`: `PAYMENT_PROVIDER=stripe`, `STRIPE_SECRET_KEY` (`sk_live_…` o una clave restringida
   `rk_live_…` con permiso de escritura en Checkout Sessions), `STRIPE_WEBHOOK_SECRET` (`whsec_…` del endpoint) y
   `SHOWROOM_PUBLIC_URL=https://<SHOWROOM_HOST>`. El API no arranca si falta alguna.
3. Reiniciar solo el API. Probar primero con claves `sk_test_…` y una tarjeta de prueba de Stripe.

Stripe en modo prueba activado el 2026-11-19 con una cuenta de Stripe propia, "Synapse", separada de otros
proyectos. Su destino de webhook "synapse-showroom" escucha los cuatro eventos de checkout con carga "snapshot". El
usuario pegó `sk_test_…` y `whsec_…` en un script interactivo de la VM, que exige esos prefijos y guarda una copia
`.env.production.bak-<fecha>`; las claves no pasaron por el chat ni por git. Luego se recreó solo el API
(`up -d --no-build api`). Prueba de punta a punta: reserva de Villa 5 desde el showroom y pago con la tarjeta
4242 4242 4242 4242. El checkout volvió con "Reserva confirmada", el webhook llegó, la reserva quedó `PAID` y la
unidad V5 `RESERVED`. La sesión SSH se cortaba mientras el script esperaba la clave: con
`-o ServerAliveInterval=10 -o ServerAliveCountMax=30` aguanta. Para cobrar de verdad hace falta verificar la empresa
en Stripe y repetir los pasos con claves `sk_live_…` y un webhook del modo real.

Para entrar al admin con Google (ADR-026):
1. En Google Cloud Console, crear un proyecto, configurar la pantalla de consentimiento (tipo «Externo», en
   modo prueba alcanza; sumar como testers los emails que van a entrar) y crear un ID de cliente OAuth de tipo
   «Aplicación web» con el origen JavaScript autorizado `https://<ADMIN_HOST>`. No hace falta URI de
   redirección ni client secret.
2. En `.env.production`: `GOOGLE_CLIENT_ID=<id>.apps.googleusercontent.com`. Reiniciar solo el API
   (`up -d --no-build api`); el botón aparece al recargar el login, porque el admin lee el ID de
   `GET /api/v1/auth/providers`. El admin sí necesita la imagen nueva por la CSP.
3. Solo entran emails que ya son miembros. Para sumar a alguien, invitarlo desde «Miembros» con su Gmail.

Redespliegue del 2026-11-20 con Google (commit `f235f1f`): imagen copiada en 253 s y
`up -d --no-build api admin`, sin migraciones. `GET /api/v1/auth/providers` devuelve el client ID y el login
muestra «Iniciar sesión con Google». En la consola de Google el tester agregado no aparecía en la lista al
recargar; si Google rechaza el login con «acceso bloqueado», volver a agregarlo en «Audience → Test users».

Redespliegue del 2026-11-22 con cuentas de comprador (commit `dce1536`): backup previo
`20261122T162859Z`, imagen copiada en 271 s y `up -d --no-build api admin showroom`. La migración
`0009_buyers` corrió al arrancar el API (`buyers` existe, vacía). `GET /api/v1/buyer/me` responde 401 sin
sesión y `/cuenta` responde 200 con el formulario y el botón de Google. Para que un comprador entre con Google,
el origen del showroom tiene que estar entre los orígenes autorizados del cliente OAuth y la app de Google tiene
que estar publicada (en «Testing» solo entran los test users).

Redespliegue del 2026-11-23 con el masterplan detallado (commit `cd448bb`): `up -d --no-build showroom`
con la imagen nueva (iluminación de cielo). El GLB no se regeneró en la VM: se generó local
(`ASSETS_ONLY=masterplan pnpm assets:generate`, 1,98 MB) y se copió con `docker cp` a
`/app/storage/demo/models/masterplan.glb` del contenedor `api`; el anterior quedó como `masterplan.prev.glb`.
`/media/...` se cachea 7 días en el navegador, así que quien ya lo visitó puede ver el modelo viejo hasta recargar
sin caché (desde `65bcb47`, ver abajo). Las `labelPosition` se actualizaron aparte por SQL (ver abajo).

Redespliegue del 2026-11-23 del API (commits `5cec694` resaltado y `65bcb47` caché): `/media/demo/*` responde
`Cache-Control: public, no-cache` con ETag (revalida y da 304 si no cambió), así un GLB o panorama regenerado en
el mismo path se ve sin recargar a mano; el resto de `/media` sigue con 7 días. El API tardó unos 60 s en responder.

2026-11-23, `labelPosition` de V1–V8 de `lomas-del-faro` al alto de los techos del masterplan nuevo
(`manifest.json`, `.model.units[]`), con un `UPDATE units SET label_position = ...` en una transacción
(sin re-sembrar). Antes: V1–V4 `[x, 12.4, -38]`, V5–V8 `[x, 5.8, 32]` con x = -66, -22, 22, 66.
Ahora: V1 13.9, V2 16.4, V3 13.6, V4 13.9, V5 9.8, V6 7, V7 7.3, V8 9.8 (solo cambia Y). El showroom lee la
última publicación (snapshot), así que después se insertó por SQL la publicación v3: copia de la v2 con
`version`, `publishedAt` y las `labelPosition` de `units` (por `code`), mismo `published_by`, sin fila de auditoría.
Tiene 7 unidades porque V8 está `UNLISTED`. Volver atrás: `DELETE FROM publications WHERE version = 3` de ese desarrollo.

Mismo día, etiquetas 2 m más arriba (el generador usa `altura + 5` en vez de `+ 3`): `units.label_position` de
V1–V8 con Y = 15.9, 18.4, 15.6, 15.9, 11.8, 9, 9.3, 11.8 y publicación v4 por SQL, copia de la v3 con esas
posiciones. Volver a la v3: `DELETE FROM publications WHERE version = 4` de ese desarrollo.

Redespliegue del 2026-11-23 del showroom (commit `82006d8`): las etiquetas del masterplan se apoyan en un palito
y quedan por encima del techo en pantalla. `up -d --no-build showroom`; Caddy dio error unos segundos mientras arrancaba.

Redespliegue del 2026-11-23 del showroom (commit `1aadd95`): tocar o hacer clic en la etiqueta de una villa la
deja seleccionada (antes el canvas lo tomaba como clic en el vacío y deseleccionaba). Verificado en producción
con Playwright en Pixel 7 y Desktop Chrome. La VM no tiene repo git: solo `docker load` + `up -d --no-build showroom`.

Redespliegue del 2026-11-23 del showroom (commit `a28d6f6`): en pantallas verticales la cámara se aleja hasta
que el masterplan entra en el ancho. Verificado en producción con Playwright: ninguna etiqueta cortada en Pixel 7
ni en Desktop Chrome, y tocar una etiqueta sigue seleccionando la villa.

Redespliegue del 2026-11-24 del showroom (commits `37f9a0a` y `ddcf4e1`): en pantallas verticales el masterplan
encuadra solo las villas, y las etiquetas de los hotspots del tour se corren hacia adentro junto al borde.
Verificado en producción con Playwright en Pixel 7: las 7 etiquetas del masterplan y la del punto de información
entran en el ancho.

Redespliegue del 2026-11-30 de todo el stack (commit `e9527fa`): backup previo `20261130T205345Z` y la imagen
anterior etiquetada `synapse-app:prev-20261130` (volver atrás: `docker tag synapse-app:prev-20261130 synapse-app:latest`
y `up -d --no-build api asset-worker showroom admin`). Imagen construida en 56 s y copiada en 418 s;
`up -d --no-build api asset-worker showroom admin`. Al arrancar el API corrieron las migraciones hasta `0023`
(24 en `drizzle.__drizzle_migrations`; `buildings`, `amenities` y `construction_updates` existen). El
`masterplan.glb` con interiores (para «Vista sin techo») se copió con `docker cp`; el anterior quedó como
`masterplan.20261123.glb`. Verificado con Playwright en 1920 px: en Villa 6 «Vista sin techo» y «Vista desde el
balcón» funcionan; `/proyectos`, `/obra`, `/unidades`, `/areas`, `/ubicacion` y `/login` del admin responden 200.
Los tours de Blender Cycles no están en producción: no se cargaron nunca, porque viven en datos del seed y en
producción no se re-siembra.

### Instalación en la VM
```bash
sudo apt-get update && sudo apt-get install -y docker.io docker-compose-v2 git
sudo usermod -aG docker $USER && newgrp docker
# Ubuntu en Oracle trae reglas iptables que bloquean 80/443 aunque la security list esté abierta:
sudo iptables -I INPUT 6 -p tcp -m multiport --dports 80,443 -j ACCEPT
sudo iptables -I INPUT 6 -p udp --dport 443 -j ACCEPT
sudo netfilter-persistent save
```

Copiar el repo (sin `node_modules`, `.data`, `storage` ni videos; `.dockerignore` ya los excluye de la
imagen) y crear la configuración:

```bash
cp .env.production.example .env.production
# Editar: SHOWROOM_HOST, ADMIN_HOST y CORS_ORIGINS con la IP real;
# SESSION_SECRET=$(openssl rand -hex 32); SEED_PASSWORD=$(openssl rand -base64 24)
chmod 600 .env.production
docker compose -f docker-compose.prod.yml build
```

### Carga inicial de la demo (una sola vez, con el API parado)
PGlite es monoproceso, así que el seed corre en un contenedor de un solo uso antes de levantar el API.
En producción el seed exige la confirmación explícita `SEED_ALLOW_PRODUCTION=wipe-database` y un
`SEED_PASSWORD` de 16 caracteres o más; borra y recrea solo las organizaciones de la demo.

```bash
docker compose -f docker-compose.prod.yml run --rm -e SEED_ALLOW_PRODUCTION=wipe-database api   sh -c "pnpm assets:generate && pnpm db:seed"
docker compose -f docker-compose.prod.yml up -d
```

Comprobar: `https://<SHOWROOM_HOST>/` y `https://<ADMIN_HOST>/login` (usuario `owner@synapse.local` con el
`SEED_PASSWORD` elegido).

### Tours 360 de Blender en una base existente
`pnpm --filter @synapse/api seed:blender-tours [slug] [--replace=V6,V7] [--dry-run]` carga los tours
exportados en `<SEED_DEMO_DIR>/tour-villa-*-360` en las unidades que aún no tienen escenas; no toca las que
ya tienen tour, salvo las de `--replace`, cuyas escenas y plano borra antes. Publica una versión nueva solo si el borrador no tiene cambios sin publicar (compara contra la
última publicación, ignorando orden y campos nuevos con valor por defecto). Corre con el API en marcha
(Postgres), sin seed. Antes, copiar las carpetas de tiles al volumen `storage` en `demo/` con dueño
`node:node`.

Hecho el 2026-12-01 en producción: 17 170 archivos (tiles, previews, planos) en
`/app/storage/demo/tour-villa-{2,6,7}-360`; V1–V5, V7 y V8 recibieron su tour (25–75 escenas) y se
publicó la v5. Luego `--replace=V6` cambió el tour placeholder de V6 (6 escenas) por el de Blender
(75) y publicó la v6; respaldo de las filas borradas en `~/backups/v6-placeholder-tour-2026-12-01/` de la
VM. Verificado con Playwright contra `/tour/villa-{3,1,7,6}`: 200, cambio de habitación, 0 errores de
página y 0 respuestas ≥ 400.

Hecho el 2026-12-02 en producción (masterplan de Blender y caminata 3D): respaldo `20261202T235348Z`,
imagen anterior etiquetada `synapse-app:prev-20261202`, build de 63 s y copia a la VM de 275 s;
la migración 0024 agregó `floor_plans.model_path`. Se copiaron `villa.glb` a
`demo/tour-villa-{2,6,7}-360/app/` y el nuevo `demo/models/masterplan.glb` (el anterior quedó como
`masterplan.20261130.glb`), con dueño `node:node`. `--replace=V1,V2,V3,V4,V5,V6,V7,V8` recargó los 8
tours con su modelo y publicó la v8. Verificado en Chrome: `/masterplan` con las villas de Blender,
«Caminar en 3D» en `/tour/villa-6` y `/tour/villa-1`, sin errores de consola. Rollback:
`docker tag synapse-app:prev-20261202 synapse-app:latest` y `up -d --no-build api asset-worker showroom admin`.

Hecho el 2026-12-08 en producción (marca Arco Sur y 5 tipologías): respaldo `20261208T175613Z`,
imagen anterior etiquetada `synapse-app:prev-20261208`, build de 126 s y copia a la VM de 456 s; la
migración 0025 aplicó al arrancar el API. Se copiaron 7014 archivos (`demo/typologies/` y
`demo/tour-{edificio-7-pisos,edificio-3-pisos,vivienda-dos-plantas,duplex,conjunto-4-casas}-360/`) con
dueño `node:node`, en 227 s, con `tar` por ssh a un `docker run` sobre el volumen `synapse_storage`.
`pnpm seed:typologies` (primero con `--dry-run`) renombró la organización, completó los campos de
Lomas del Faro, publicó su v9 e insertó y publicó los 5 proyectos. Verificado en Chrome: filas de la
portada, los 5 tours cargan tiles y el login del admin. Rollback:
`docker tag synapse-app:prev-20261208 synapse-app:latest` y `up -d --no-build api asset-worker showroom admin`.

Hecho el 2026-12-09 en producción (correcciones de render de las tipologías), sin rebuild: respaldo
`20261209T010817Z` más `~/backups/typology-tours-2026-12-08.tar.gz` (433 MB, las carpetas de tipologías
previas; el tar de storage del respaldo automático sale vacío). Se copiaron 2164 tiles (30 MB, 14 s) más
`app/`, `tour.json` y las portadas de `demo/typologies/`, con `tar` por ssh sobre `synapse_storage`.
`pnpm seed:typologies --refresh-tours` corrió en un `api` de una sola vez con `typologies-load.ts` y
`blender-tours-load.ts` montados desde `/tmp` (primero con `--dry-run`) y publicó la v2 de los 5 proyectos.
Verificado en Chrome: 6 portadas sin imágenes rotas, los 5 tours cargan los tiles nuevos desde su proyecto,
plano «Ir a un punto» con la planta nueva y sin errores de consola de la app. Rollback: extraer el tar
de `~/backups/` sobre el volumen y correr de nuevo `--refresh-tours`.

Hecho el 2026-12-09 en producción (links directos a tours, commit `7d91d6b`): respaldo `20261209T133733Z`,
imagen anterior etiquetada `synapse-app:prev-20261209`, build de 62 s y copia a la VM de 241 s;
`up -d --no-build showroom`, sin migraciones ni seed. Verificado en el navegador:
`/tour/duplex-a?proyecto=duplex` abre el tour con localStorage vacío y la URL agrega `scene=`, sin errores
de consola. Rollback: `docker tag synapse-app:prev-20261209 synapse-app:latest` y `up -d --no-build showroom`.

Hecho el 2026-12-09 en producción (links viejos de unidades y balcones por piso, commits `fdca331` y
`9174f61`): respaldo `20261209T143334Z`, tar de los dos tours de edificio en
`~/backups/building-tours-2026-12-09.tar.gz`, imagen anterior etiquetada `synapse-app:prev-20261209b`,
build de 54 s y copia a la VM de 234 s. Se copiaron 1210 archivos (`app/`, `tour.json` y los tiles
`balcon-p*` de `tour-edificio-{7,3}-pisos-360`) con dueño `node:node`, en 10 s. `up -d --no-build api
showroom` y `pnpm seed:typologies --refresh-tours` (primero con `--dry-run`), sin migraciones ni seed.
Verificado en el navegador: `/tour/departamento-1a?proyecto=edificio-7-pisos` lista los balcones de los
pisos 1 a 6 y el del piso 5 carga sus tiles (200, sin errores); `/tour/duplex-a` con localStorage vacío pasa
a `?proyecto=duplex`. Rollback: `docker tag synapse-app:prev-20261209b synapse-app:latest`, `up -d
--no-build api showroom`, extraer el tar de `~/backups/` sobre el volumen y correr de nuevo
`--refresh-tours`.

Hecho el 2026-12-09 en producción (logo provisorio de la marca demo Arco Sur), sin rebuild: se copió
`docs/marca/arco-sur-logo.png` a `published/<id de la organización>/arco-sur-logo.png` en `synapse_storage`
(dueño `node:node`) y se fijó `organizations.logo_path` de `synapse-demo`, que antes estaba vacío.
Verificado en Chrome: la portada muestra `portfolio-logo` cargado (1040 px). Rollback:
`update organizations set logo_path = null where slug = 'synapse-demo'`. Reemplazar por el logo real de la
constructora desde el admin (Mi cuenta → Marca) cuando llegue.

Hecho el 2026-12-10 en producción (foto de portada de Lomas del Faro), sin rebuild: respaldo
`20261210T162413Z`, copia del render Cycles `demo/typologies/lomas-del-faro.jpg` a `synapse_storage`
(dueño 1000:1000), `developments.hero_image_path` de `lomas-del-faro` pasa de `demo/hero.jpg` a ese archivo y
publicación v10 por SQL, copia de la v9 con `heroImageUrl`, `version` y `publishedAt` nuevos. Verificado en
Chrome: la tarjeta de Lomas del Faro en la portada carga la foto nueva (1920 px). Rollback:
`DELETE FROM publications WHERE version = 10` de ese desarrollo y volver `hero_image_path` a `demo/hero.jpg`.

Hecho el 2026-12-09 en producción (torre de Blender en el masterplan, commit `514533e`): respaldo
`20261209T165650Z`, imagen anterior etiquetada `synapse-app:prev-20261209c`, build de 83 s y copia a la VM
de 238 s; `up -d --no-build showroom`, sin migraciones ni seed. `/models/torre.glb` responde 200 (428 724 bytes)
y el masterplan de Lomas del Faro carga sin errores de consola. La torre no se ve todavía: producción no tiene
filas en `buildings`. Rollback: `docker tag synapse-app:prev-20261209c synapse-app:latest` y `up -d --no-build showroom`.

Hecho el 2026-12-09 en producción (masterplan propio de la torre, commit `48ce782`): respaldo
`20261209T180200Z`, imagen anterior etiquetada `synapse-app:prev-20261209d`, build de 67 s y copia a la VM de
391 s; `up -d --no-build showroom`, sin migraciones ni seed. Datos: edificio T1 «Torre Los Álamos» (8 pisos,
marcador `[0,0.05,0]`) con las unidades 1A, 2B, 3A, 5B y 7A en sus pisos, y publicación v4 hecha con un script en
el contenedor del API porque el admin pedía login. `/models/sitio.glb` responde 200 (164 272 bytes) y el
masterplan de Torre Los Álamos muestra la torre sola en su terreno con las unidades por piso y estado. Rollback:
`docker tag synapse-app:prev-20261209d synapse-app:latest` y `up -d --no-build showroom`; para los datos, borrar
la publicación v4 y el edificio T1 y dejar en null `building_id` y `floor_level` de esas unidades.

Hecho el 2026-12-09 en producción (`?proyecto=` en todas las páginas con manifiesto, commit `e7f198d`): imagen
anterior etiquetada `synapse-app:prev-20261209e`, build de 84 s, `up -d --no-build showroom`, sin migraciones,
seed ni cambios de datos. `/masterplan?proyecto=edificio-7-pisos` abre Torre Los Álamos aunque el navegador
tuviera otro proyecto activo. Rollback: `docker tag synapse-app:prev-20261209e synapse-app:latest` y
`up -d --no-build showroom`.

### Prueba local del stack
Chrome trata `http://*.localhost` como contexto seguro, así que la cookie `Secure` funciona sin HTTPS. En
`.env.production`: `SHOWROOM_HOST=http://showroom.localhost`, `ADMIN_HOST=http://admin.localhost` y
`CORS_ORIGINS` con esos dos orígenes. Con el prefijo `http://` Caddy no pide certificados. Después, los
mismos comandos de build, seed y `up -d` de arriba. El puerto 80 del host debe estar libre.

Resultado del 2026-11-15 (Windows 11, Docker Desktop, x86_64):

| Comprobación | Resultado |
|---|---|
| `build` de la imagen | 53 s, 1,88 GB |
| Seed sin `SEED_ALLOW_PRODUCTION` | rechazado, como se espera |
| Seed con confirmación + `assets:generate` | 27 s; no imprime la contraseña |
| Rutas del showroom y del admin vía Caddy | 200; URLs de media y manifiesto relativas; `/docs` 404 |
| Cabeceras de seguridad y escritura con `Origin` ajeno | presentes; 403 |
| GLB del masterplan | 200 desde `/media/demo/models/masterplan.glb` |
| `tests/e2e/csp.spec.ts` contra `http://showroom.localhost` | pasa (falló antes de añadir `'wasm-unsafe-eval'`) |
| Login del admin en Chromium | 200; cookie `HttpOnly`, `Secure`, `SameSite=Lax`; `/auth/me` 200 |
| Lead público vía Caddy | 201 |

### Operación
- Logs: `docker compose -f docker-compose.prod.yml logs -f api`.
- Actualizar: copiar el código nuevo, `build` y `up -d`.
- Backup: parar el API (`stop api`) y copiar los volúmenes `data` y `storage`, por ejemplo
  `docker run --rm -v synapse-real-estate_data:/d -v $PWD:/b alpine tar czf /b/data.tgz -C /d .`;
  luego `start api`.
- Limitaciones: una sola máquina, sin réplica ni backups gestionados; Oracle puede reclamar instancias
  Always Free inactivas.

## Producción — requisitos
- `NODE_ENV=production`, `SESSION_SECRET` aleatorio ≥ 32 caracteres (el API se niega a arrancar si no).
- `PUBLIC_API_URL` con la URL pública del API, o vacío si un proxy sirve el API en el mismo origen que cada app
  (las URLs de media se fijan al publicar: republicar si cambia).
- `CORS_ORIGINS` con los orígenes exactos del showroom y admin; `TRUST_PROXY=true` detrás de un proxy para
  que el rate limit use la IP real.
- Subdominio por organización (opcional): `NEXT_PUBLIC_SHOWROOM_BASE_DOMAIN=showroom.example.com` en el build
  del showroom, DNS comodín `*.showroom.example.com` y `https://*.showroom.example.com` en `CORS_ORIGINS`
  (acepta un solo nivel de subdominio). `acme.showroom.example.com` muestra la portada de la organización `acme`.
- Postgres gestionado con backups; `/media` detrás de CDN; HTTPS obligatorio (cookie `Secure`).
- Showroom y admin: `next build && next start`, con `NEXT_PUBLIC_API_URL` en tiempo de build.

## Opciones de hosting (no ejecutadas — requieren aprobación)
| Opción | Encaja | Coste aproximado |
|---|---|---|
| VPS único (Docker: API + 2 Next + Postgres + Caddy) | Simple, todo el stack tal cual | Desde ~5–10 USD/mes |
| Render / Railway / Fly (servicios separados + Postgres gestionado) | Menos operación | ~20–40 USD/mes |
| Cloudflare (Pages para frontends + R2 para media) | Requiere reescribir el API para Workers y adaptar storage a R2; Postgres externo | Free tier posible, más trabajo |

El API usa Node (Fastify, sharp, sistema de archivos) y no corre en Workers sin cambios; por eso no se
desplegó en Cloudflare por defecto.

Despliegue del 2026-12-10 de `/recorridos` (commit `f77ff09`): se respaldaron en la VM `deploy/Caddyfile` y `docker-compose.prod.yml` (`*.bak-20261210`), se copiaron los nuevos, `caddy validate` dio «Valid configuration» y `up -d --no-build caddy`. Se subieron `recorridos/h-yrigoyen-270/index.html` (58 KB) y `recorridos/pigue-aguado/index.html` (84 KB). Ambos responden 200 con `X-Robots-Tag: noindex` y la CSP; en Chrome, con el audio suspendido, cargan, pasan la bienvenida y entran en primera persona sin errores de consola. El showroom sigue en 200. No se cambiaron datos ni se tocó la base.

Despliegue del 2026-12-10 de la fila «Recorridos 3D» del home (commit `c08fd6a`): imagen anterior etiquetada `synapse-app:prev-20261210c`, build local `linux/amd64` (52 s) y copia con `docker save | gzip -1 | ssh … docker load` (254 s), `up -d --no-build showroom`, sin migraciones ni cambios de datos. La fila sale con `NEXT_PUBLIC_WALKTHROUGHS=true` (por defecto en el Dockerfile; apagada en local para no mover los snapshots e2e). Se subió también `recorridos/12-de-octubre/` y se reemplazaron los `index.html` de los otros dos (contacto a `/contacto`, sin correo) más una `portada.webp` por obra; los anteriores quedaron en `~/synapse/recorridos-bak/`, fuera de lo servido. En Chrome: home 200 con las tres tarjetas y sus portadas, y el tour de 12 de Octubre carga sin errores de consola. Rollback: `docker tag synapse-app:prev-20261210c synapse-app:latest` y `up -d --no-build showroom`.

Portadas de `/recorridos` rehechas el 2026-12-10: captura sin pantalla (Playwright, audio silenciado) de la vista maqueta con toda la interfaz oculta, 960×600 webp. Las anteriores quedaron en `~/synapse/recorridos-bak/<obra>-portada.webp.bak-20261210c`. Las tres responden 200 y el home las muestra en Chrome.

Despliegue del 2026-12-18 de «Observaciones 2» (commit `621d1a6`): respaldo `20261218T224143Z`, imagen anterior etiquetada `synapse-app:prev-20261218`, build local `linux/amd64` y copia con `docker save | gzip -1 | ssh … docker load` (959 s), `up -d --no-build api showroom admin`; el API aplicó la migración `0026_site_branding_and_walkthrough` al arrancar. Datos por SQL en una transacción: `organizations.about` de `synapse-demo` y `developments.walkthrough_url` de `duplex` (`/recorridos/pigue-aguado/`), `edificio-7-pisos` (`/recorridos/h-yrigoyen-270/`) y `edificio-3-pisos` (`/recorridos/12-de-octubre/`), con una publicación nueva por proyecto (copia de la última con `walkthroughUrl`, `version` y `publishedAt` nuevos). Sin número de WhatsApp de la empresa: el botón aparece cuando se cargue en el admin (Mi cuenta → Marca y apariencia del sitio). En Chrome: portada con logo grande, sección de la empresa, tarjetas de proyecto y pie con la franja de Synapse; en Dúplex Las Acacias, el botón «Recorrido 3D» y sin «El plano del desarrollo». Rollback: `docker tag synapse-app:prev-20261218 synapse-app:latest` y `up -d --no-build api showroom admin`, borrar las publicaciones nuevas de esos tres proyectos; las columnas nuevas pueden quedar.

Despliegue del 2026-12-19 de «Observaciones 3» y la página de Synapse (commits `b96ae56` y `1110d94`): respaldo `20261219T004105Z`, imagen anterior etiquetada `synapse-app:prev-20261218b`, `.env.production` copiado a `.env.production.bak-20261218b`. En `.env.production` se agregó `www.synapse-realty.duckdns.org` a `SHOWROOM_HOST` y a `CORS_ORIGINS`, y `SALES_INBOX_EMAIL` (solo en el servidor). Build local `linux/amd64`; la copia por tubería se cortó («Connection reset by peer») y se rehízo guardando el `.tar.gz`, `scp` y `docker load`. `up -d --no-build api showroom admin caddy`; el API aplicó `0027_sales_inquiries` al arrancar. Datos por SQL en una transacción sobre `organizations` de `synapse-demo`: colores `#0f4c5c`/`#e8b06a`, Verdana en títulos y texto, WhatsApp `+5492914747102` (campos que se leen en vivo, sin publicación nueva). Comprobado: `www` responde 200 con la página de Synapse (título, h1, precios, portal al admin, demo al showroom, WhatsApp); el dominio sin `www` muestra Arco Sur con barra INICIO/PROYECTOS/CONTACTO, buscador, Verdana, foto a todo el ancho y botón de WhatsApp; `POST /api/v1/public/sales-inquiries` vacío da 400 en ambos hosts. Rollback: `docker tag synapse-app:prev-20261218b synapse-app:latest`, restaurar el `.env.production.bak-20261218b` y `up -d --no-build api showroom admin caddy`; la tabla nueva puede quedar.

Despliegue del 2026-12-21 de la paleta de Synapse y el portal de propiedades (commits `ef9861e` y `f0b4eec`): imagen anterior etiquetada `synapse-app:prev-20261221`, build local `linux/amd64` con `NEXT_PUBLIC_SHOWROOM_URL` vacío (el admin arma el enlace al sitio de ventas desde su propio host), copia por `.tar.gz` + `scp` + `docker load` y `up -d --no-build api showroom admin`; la sesión SSH se cortó al final, pero la imagen `latest` del servidor coincide con la local (`d7aef20670c5`) y los tres contenedores arrancaron con ella. Sin migraciones ni cambios de datos. Comprobado: `www` responde 200 con la paleta nueva (CTA `rgb(167, 203, 228)`) y «Inicio» primero en la barra; el admin responde 200 en `/properties` y `/messages`; `GET /api/v1/admin/leads/summary` sin sesión da 401. Rollback: `docker tag synapse-app:prev-20261221 synapse-app:latest` y `up -d --no-build api showroom admin`.

Despliegue del 2026-12-21 del arreglo de botones del hero de Synapse (commit `12574fa`): imagen anterior etiquetada `synapse-app:prev-20261221b`, build local `linux/amd64` (imagen `ddd3b302b8f2`), `.tar.gz` + `scp` + `docker load` y `up -d --no-build api showroom admin`. Sin migraciones ni cambios de datos. Durante el arranque los hosts dieron 502 y algunos pedidos colgaron unos minutos; después: `www` y el dominio sin `www` 200, admin `/properties` 200, `GET /api/v1/admin/leads/summary` sin sesión 401, y el HTML de `www` trae la fila del hero con `sm:flex-wrap`. Rollback: `docker tag synapse-app:prev-20261221b synapse-app:latest` y `up -d --no-build api showroom admin`.

Despliegue del 2026-12-21 de la publicación automática en Propiedades y el arreglo de la marca (commits `ddc4c53`, `abeed75` y `ca24832`): imagen anterior etiquetada `synapse-app:prev-20261221c`, build local `linux/amd64` (imagen `724ff958b0b9`), `.tar.gz` + `scp` + `docker load` y `up -d --no-build api showroom admin`. Sin migraciones ni cambios de datos. Antes del deploy se confirmó que la organización de producción no había perdido datos por el bug de los guardados parciales (Verdana, WhatsApp, texto «La empresa» y logo presentes). Después del arranque (unos minutos de 502 en el API): `www`, el dominio sin `www` y el admin `/properties` 200; `GET /api/v1/admin/leads/summary` y `PATCH /api/v1/admin/organization` sin sesión 401; la organización sigue con Verdana, WhatsApp, logo y texto de la empresa. Rollback: `docker tag synapse-app:prev-20261221c synapse-app:latest` y `up -d --no-build api showroom admin`.

Despliegue del 2026-12-22 del editor de materiales y la publicación automática desde el desarrollo (commits `fe620d1`, `94c4a2e`, `9a9923c` y `9100920`): imagen anterior etiquetada `synapse-app:prev-20261222`, build local `linux/amd64` (imagen `16fe3f77ccbd`), `.tar.gz` + `scp` + `docker load` y `up -d --no-build api showroom admin`. Sin migraciones ni cambios de datos. Se subieron 280 máscaras (377 MB) a `demo/tour-*-360/panos/mascaras/` del volumen `synapse_storage`, en los 8 recorridos. Tras un par de minutos de 502: `www`, el dominio sin `www` y el admin `/properties` 200; `GET /api/v1/admin/leads/summary` sin sesión 401; el admin publicado incluye «Cambiar materiales», y desde su dominio Chrome lee en un canvas el panorama y las dos máscaras del living de la Villa 6. Sin probar en producción: guardar una variante (requiere sesión; `import_jobs` está vacía, así que el `asset-worker` todavía no procesó ninguna imagen ahí). El disco quedó al 93 % (3,5 GB libres); después se borraron, con aprobación, 11 etiquetas `prev-*` viejas y quedaron `prev-20261222`, `prev-20261221c` y `prev-20261209` (la usa el `asset-worker`). Rollback: `docker tag synapse-app:prev-20261222 synapse-app:latest` y `up -d --no-build api showroom admin`; las máscaras pueden quedar.

Despliegue del 2026-12-23 de los colores para el comprador, el estilo de Synapse en el admin y el arreglo del ingreso con Google (commits `3b0279f`, `3ac378b`, `bad5aab` y `b0f49d2`): imagen anterior etiquetada `synapse-app:prev-20261223`, build local `linux/amd64` (imagen `60af7b69f7ce`), `.tar.gz` + `scp` + `docker load` y `up -d --no-build api showroom admin asset-worker`. El `asset-worker` dejó la imagen vieja `6dffca69a504` y pasó de unos 477 MB (335 de RAM y 142 de swap) a 62 MB poco después de arrancar; no había trabajos en `import_jobs`. Sin migraciones ni cambios de datos. Comprobado: `www`, el dominio sin `www` y el admin `/login` 200 en menos de 1 s (la primera carga tras el reinicio tardó 8 a 9 s); `GET /api/v1/auth/providers` 200; `POST /api/v1/auth/google` con una credencial inválida 401; `GET /api/v1/admin/leads/summary` sin sesión 401; en Chrome, el login con el estilo nuevo y el sillón de la Villa 6 pintado de azul desde «Cambiar colores», sin errores de consola. Sin probar: un ingreso real con Google y las pantallas internas del admin en producción. Rollback: `docker tag synapse-app:prev-20261223 synapse-app:latest` y `up -d --no-build api showroom admin asset-worker`.

Despliegue del 2026-12-27 del arreglo de las reservas online (commit `d9c082e`, ADR-032) y de las librerías actualizadas por seguridad (`74174f8`): tests de GitHub en verde antes del deploy, imagen anterior etiquetada `synapse-app:prev-20261227`, build local `linux/amd64` (imagen `0461909a9496`), `.tar.gz` + `scp` + `docker load` y `up -d --no-build api showroom admin asset-worker`. Sin migraciones ni cambios de datos. Tras unos dos minutos de 502: `www`, el dominio sin `www` y el admin `/login` 200; `GET /api/v1/public/reservations/settings` 200 con las reservas activas; `GET /api/v1/admin/leads/summary` sin sesión 401; los cuatro contenedores usan la imagen nueva y el log del API no tiene errores. Sin probar: un pago con Stripe en producción. Rollback: `docker tag synapse-app:prev-20261227 synapse-app:latest` y `up -d --no-build api showroom admin asset-worker`.

Despliegue del 2026-12-27 de los avisos por mail de consultas y reservas (commit `001923a`, ADR-033): tests de GitHub en verde antes del deploy, imagen anterior etiquetada `synapse-app:prev-20261227b`, build local `linux/amd64` (imagen `423456209ff0`), `.tar.gz` + `scp` + `docker load` y `up -d --no-build api showroom admin asset-worker`. Sin migraciones ni cambios de datos. Tras el arranque: `www`, el dominio sin `www` y el admin `/login` 200; `GET /api/v1/public/reservations/settings` 200 con las reservas activas; `GET /api/v1/admin/leads/summary` sin sesión 401; los cuatro contenedores usan la imagen nueva, `SMTP_URL` está configurado y el log del API no tiene errores. Sin probar: el envío de un aviso real en producción. Rollback: `docker tag synapse-app:prev-20261227b synapse-app:latest` y `up -d --no-build api showroom admin asset-worker`.

Despliegue del 2026-12-27 de las mejoras de la maqueta 3D (commit `6ed43cc`, ADR-034): tests de GitHub en verde antes del deploy, imagen anterior etiquetada `synapse-app:prev-20261227c`, build local `linux/amd64` (imagen `911d59d9c024`), `.tar.gz` + `scp` + `docker load` y `up -d --no-build api showroom admin asset-worker`. Sin migraciones ni cambios de datos. Tras el arranque: `www`, `/masterplan` y el admin `/login` 200; reservas activas; `GET /api/v1/admin/leads/summary` sin sesión 401; los cuatro contenedores usan la imagen nueva y los logs del API y del showroom no tienen errores. La maqueta de producción se abrió en Chromium de escritorio: encuadre nuevo, ficha al elegir una unidad y consola sin errores. Sin probar: un celular real. Rollback: `docker tag synapse-app:prev-20261227c synapse-app:latest` y `up -d --no-build api showroom admin asset-worker`.

Despliegue del 2026-12-27 del pintado en segundo plano y la caminata a demanda (commit `dcd27bd`, ADR-035): tests de GitHub en verde antes del deploy, imagen anterior etiquetada `synapse-app:prev-20261227d`, build local `linux/amd64` (imagen `0f019c017f66`), `.tar.gz` + `scp` + `docker load` y `up -d --no-build api showroom admin asset-worker`. Sin migraciones ni cambios de datos. Tras el arranque: `www`, `/masterplan` y el admin `/login` 200; reservas activas; `GET /api/v1/admin/leads/summary` sin sesión 401; los cuatro contenedores usan la imagen nueva y los logs del API y del showroom no tienen errores. En el tour de la Villa 6 de producción, con Chromium de escritorio, se pintó el sillón y se caminó con el teclado, sin errores de consola. Sin probar: un celular real y el editor de materiales del admin en producción. Disco del servidor al 75 %. Rollback: `docker tag synapse-app:prev-20261227d synapse-app:latest` y `up -d --no-build api showroom admin asset-worker`.

Despliegue del 2026-12-28 de los interiores a demanda y los controles flotantes (commit `693e8a5`, ADR-036): tests de GitHub en verde antes del deploy, imagen anterior etiquetada `synapse-app:prev-20261228`, build local `linux/amd64` (imagen `df55ce5bba35`), `.tar.gz` + `scp` + `docker load` y `up -d --no-build api showroom admin asset-worker`. Después se copiaron a `/app/storage/demo/models/` del contenedor `api` la maqueta nueva (`masterplan.glb`, 2,9 MB) y `masterplan-interiors.glb` (4,0 MB); la anterior quedó como `masterplan.20261228.glb`. Sin migraciones ni cambios en la base. Tras unos minutos de 502: `www`, el dominio sin `www`, `/masterplan` y el admin `/login` 200; reservas activas; `GET /api/v1/admin/leads/summary` sin sesión 401; los cuatro contenedores usan la imagen nueva y sus logs no tienen errores. En producción, con Chromium emulando un celular y a 1440 px: los interiores se descargan recién al tocar «Vista sin techo», el botón de WhatsApp no tapa la hora, la ficha ni las miniaturas del tour, y la consola no tiene errores. Sin probar: un celular real. Rollback, en este orden: en el contenedor `api`, `cp masterplan.20261228.glb masterplan.glb` dentro de `/app/storage/demo/models/`; después `docker tag synapse-app:prev-20261228 synapse-app:latest` y `up -d --no-build api showroom admin asset-worker` (el visor anterior con la maqueta nueva muestra las villas vacías).

Despliegue del 2026-12-28 del encuadre de la villa en celular (commit `b60177a`, ADR-037): tests de GitHub en verde antes del deploy, imagen anterior etiquetada `synapse-app:prev-20261228b`, build local `linux/amd64` (imagen `78240f4b2198`), `.tar.gz` + `scp` + `docker load` y `up -d --no-build api showroom admin asset-worker`. Solo código: sin maquetas nuevas, migraciones ni cambios en la base. `www`, el dominio sin `www`, `/masterplan` y el admin `/login` 200; `GET /api/v1/admin/leads` sin sesión 401; los cuatro contenedores usan la imagen nueva y sus logs no tienen errores. En producción, con Chromium emulando un celular y a 1440 px: la villa elegida queda por encima de la ficha en «Vista sin techo» y la consola no tiene errores. La maqueta tardó 38 s en cargar justo después del reinicio, con el servidor muy cargado, y 7,6 s un minuto después. Detalle pendiente: en celular, el control de la hora tapa la etiqueta con el nombre de la villa elegida. Sin probar: un celular real. Rollback: `docker tag synapse-app:prev-20261228b synapse-app:latest` y `up -d --no-build api showroom admin asset-worker`.

Despliegue del 2026-12-28 de la etiqueta de la villa en celular (commit `246b150`, ADR-037), que resuelve el detalle pendiente del deploy anterior: tests de GitHub en verde antes del deploy, imagen anterior etiquetada `synapse-app:prev-20261228c`, build local `linux/amd64` (imagen `1ae6cd4c9a15`), `.tar.gz` + `scp` + `docker load` y `up -d --no-build api showroom admin asset-worker`. Solo código: sin maquetas nuevas, migraciones ni cambios en la base. `www`, el dominio sin `www`, `/masterplan` y el admin `/login` 200; `GET /api/v1/admin/leads` sin sesión 401 (502 mientras arrancaba el API); los cuatro contenedores usan la imagen nueva y sus logs no tienen errores. En producción, con Chromium emulando celulares de 412×839 y 375×667: el control de la hora ya no tapa la etiqueta de la villa elegida, con techo y sin techo. En 375×667 sin techo, el borde de la etiqueta queda unos 5 px bajo el encabezado. Sin probar: un celular real. Rollback: `docker tag synapse-app:prev-20261228c synapse-app:latest` y `up -d --no-build api showroom admin asset-worker`.

Despliegue del 2026-12-28 de los títulos y vistas previas por página (commit `06eb744`, ADR-038): los tests de GitHub fallaron una vez porque un test nuevo dependía de una portada que solo existe en la PC de desarrollo; corregido el test (`af33e19`, sin cambios en la aplicación), quedaron en verde antes del deploy. Imagen anterior etiquetada `synapse-app:prev-20261228d`, build local `linux/amd64` (imagen `7acffd7cb02d`), `.tar.gz` + `scp` (cortado por la conexión y retomado con `sftp reput`, sha256 comparado) + `docker load` y `up -d --no-build api showroom admin asset-worker`. Solo código: sin migraciones ni cambios en la base. `www`, el dominio sin `www` y el admin `/login` 200; `GET /api/v1/admin/leads` sin sesión 401; los cuatro contenedores usan la imagen nueva y sus logs no tienen errores. En producción, la Villa 6, su tour, el proyecto Dúplex, su unidad A y el masterplan salen con título, descripción y foto propios en alrededor de 1 s; una unidad y un proyecto inexistentes responden 404. Justo después del reinicio, con el servidor cargado, la API superó el límite de 4 s y varias páginas salieron unos minutos con el título general. Sin probar: la vista previa dentro de WhatsApp. Rollback: `docker tag synapse-app:prev-20261228d synapse-app:latest` y `up -d --no-build api showroom admin asset-worker`.

Despliegue del 2026-12-29 de la API y el worker de importación compilados (commit `1185ec7`, ADR-039) y del ícono para iPhone (`af46706`): los tests de GitHub fallaron una vez porque un test medía una etiqueta de la maqueta durante su animación; corregido el test (`3100289`, sin cambios en la aplicación), quedaron en verde antes del deploy. Imagen anterior etiquetada `synapse-app:prev-20261229`, build local `linux/amd64` (imagen `a51d32ca1060`), `.tar.gz` + `scp` (sha256 comparado) + `docker load` y `up -d --no-build api showroom admin asset-worker`. Sin migraciones ni cambios en la base. La API escuchó a los 59 s de iniciado su contenedor (113 s en el deploy anterior), con los cuatro servicios arrancando a la vez. `www`, el dominio sin `www`, la Villa 6, su tour, `/masterplan` y el admin `/login` 200; una unidad inexistente 404; reservas activas; `GET /api/v1/admin/leads` sin sesión 401; `apple-icon.png` 200 en ambos sitios; los cuatro contenedores usan la imagen nueva y sus logs no tienen errores. En producción, con Chromium emulando un celular: la maqueta, los interiores y el tour cargan sin errores de consola. Sin probar en producción: una importación de archivos (requiere sesión; cubierta por `flow-ze` contra la versión compilada) y el ícono en un iPhone real. Disco del servidor al 71 %. Rollback: `docker tag synapse-app:prev-20261229 synapse-app:latest` y `up -d --no-build api showroom admin asset-worker`.

Despliegue del 2026-12-29 de la apertura desde el ícono del celular y el ícono del panel (commit `5a727e2`): tests de GitHub en verde antes del deploy, imagen anterior etiquetada `synapse-app:prev-20261229b`, build local `linux/amd64` (imagen `f41139ee05e3`), `.tar.gz` + `scp` (sha256 comparado) + `docker load` y `up -d --no-build api showroom admin asset-worker`. Sin migraciones ni cambios en la base. `www`, el dominio sin `www`, la Villa 6, su tour, `/masterplan` y el admin `/login` 200; una unidad inexistente 404; reservas activas; `GET /api/v1/admin/leads` sin sesión 401; los cuatro contenedores usan la imagen nueva y sus logs no tienen errores. En producción, `/manifest.webmanifest` lleva el nombre de cada sitio y abre `/` sin modo kiosko, comprobado con Chromium emulando un celular; el panel sirve su ícono. Sin probar: un celular real. Disco del servidor al 74 %. Rollback: `docker tag synapse-app:prev-20261229b synapse-app:latest` y `up -d --no-build api showroom admin asset-worker`.

Despliegue del 2026-12-31 de la recuperación de contraseña del comprador y los arreglos de la revisión (commits `7f7b0db`, `997801c` y `fc8fb65`, ADR-040): tests de GitHub en verde y backup manual de la base (`20261231T030348Z`) antes del deploy, imagen anterior etiquetada `synapse-app:prev-20261230`, build local `linux/amd64` (imagen `ed06f4301cc3`), `.tar.gz` + `scp` (sha256 comparado) + `docker load` y `up -d --no-build api showroom admin asset-worker`. El API aplicó al arrancar la migración `0028_buyer_password_resets` (tabla y columna nuevas, comprobadas en la base). `deploy/Caddyfile` se copió al servidor, se validó con `caddy validate` y se reinició Caddy; el anterior quedó en `/home/ubuntu/Caddyfile.prev-20261230`. `www`, el dominio sin `www`, `/masterplan`, `/unidades`, `/cuenta/recuperar`, `/cuenta/nueva-contrasena` y el admin `/login` 200; el pedido de recuperación con un email inexistente 202 y la confirmación con datos inválidos 400; `robots.txt` y `sitemap.xml` propios en `www`; los dos edificios sin desborde a 360 px y el tour de la Villa 6 con título, con Chromium. Sin conexiones cortadas ni 502 en el log de Caddy en los minutos posteriores al reinicio; falta verlo durante unos días. Sin probar: el email de recuperación con Gmail. Disco del servidor al 78 %. Rollback: `docker tag synapse-app:prev-20261230 synapse-app:latest` y `up -d --no-build api showroom admin asset-worker`; la migración solo agrega, así que la versión anterior funciona con ella.

Despliegue del 2026-12-31 de la espera entre servicios al migrar y de `glob` corregido (commits `a68b356` y `0ca700d`): tests de GitHub en verde antes del deploy, incluido el nuevo de migraciones simultáneas sobre Postgres real; imagen anterior etiquetada `synapse-app:prev-20261231`, build local `linux/amd64` (imagen `3c9cc018c727`, con `glob` 15.0.20), `.tar.gz` + `scp` (sha256 comparado) + `docker load` y `up -d --no-build api showroom admin asset-worker`. Sin migraciones nuevas: la espera se probó con migraciones reales solo en los tests. `www`, el dominio sin `www`, `/masterplan`, `/unidades`, la Villa 6, su tour, `/cuenta/recuperar` y el admin `/login` 200; `GET /api/v1/admin/leads` sin sesión 401 (502 durante el primer minuto, mientras arrancaba el API); los cuatro contenedores usan la imagen nueva, sin reinicios ni errores en sus logs. Disco del servidor al 81 %. Rollback: `docker tag synapse-app:prev-20261231 synapse-app:latest` y `up -d --no-build api showroom admin asset-worker`.

Mantenimiento del servidor del 2026-12-31: backup manual (`20261231T222518Z`, copiado a la PC de desarrollo con sha256 verificado), `apt-get --with-new-pkgs upgrade` (35 paquetes actualizados y 6 nuevos, ninguno quitado) y reinicio, pendiente desde el 24 de diciembre. El núcleo pasó de `7.0.0-1013-oracle` a `7.0.0-1021-oracle`. Los siete contenedores, el firewall y la memoria de intercambio volvieron solos; los sitios respondieron a los 171 s de pedir el reinicio. Mismas cantidades de organizaciones, usuarios y unidades antes y después. Sin cambios en la aplicación.
