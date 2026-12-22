# Tour 360

Visor Marzipano y scripts de Blender para los tours 360 de las villas de demo. Los datos pesados (`tour.json`, `.blend`, panoramas, tiles, clips) viven en `storage/demo/tour-villa-<n>-360/`, que no se versiona.

Comandos, desde la raíz del repo (`blender` = Blender 4.5):

```sh
# Villa gemela espejada
python tools/tour-360/espejar_villa.py storage/demo/tour-villa-6-360 storage/demo/tour-villa-2-360 villa2 "Villa 2"
# Escena .blend desde tour.json
blender --background --factory-startup --python-exit-code 1 --python tools/tour-360/build_scene.py -- --carpeta storage/demo/tour-villa-2-360
# Panoramas (ver opciones en el docstring)
blender --background storage/demo/tour-villa-2-360/villa2.blend --python-exit-code 1 --python tools/tour-360/render_panos.py -- ...
# Tiles (requiere caras de 2048 px, o sea render completo)
pnpm exec tsx tools/tour-360/build_tiles.mts storage/demo/tour-villa-2-360
# Índice de clips
python tools/tour-360/listar_clips.py storage/demo/tour-villa-6-360
```

Para publicar el visor, copiar `index.html` a `storage/demo/` y servir esa carpeta. Se elige la villa con `?villa=6` o `?villa=2`. Prueba con Playwright:

```sh
cd storage/demo && python -m http.server 8774 --bind 127.0.0.1
pnpm --dir tests exec node ../tools/tour-360/verificar.mjs ../storage/demo/tour-villa-6-360 "http://127.0.0.1:8774/index.html?villa=6"
```

Para llevar el tour al showroom (V6 y V2), exportar cada villa y volver a sembrar con el API parado. Sin `app/tour.json`, V6 usa el tour placeholder (CI y e2e lo fuerzan con `SEED_BLENDER_TOURS=off`):

```sh
pnpm exec tsx tools/tour-360/exportar_app.mts storage/demo/tour-villa-6-360
pnpm exec tsx tools/tour-360/exportar_app.mts storage/demo/tour-villa-2-360
pnpm db:seed
```

Plano realista para «Ir a un punto»: después de exportar, renderizar la planta cenital con Cycles (sin techo, mismo encuadre que el SVG) y volver a exportar; `exportar_app` usa `app/plano.jpg` si existe. Para una base ya sembrada, `pnpm --dir apps/api seed:blender-tours --replace=V1,V2,...`.

```sh
blender --background storage/demo/tour-villa-6-360/villa6.blend --python-exit-code 1 --python tools/tour-360/render_planta.py
pnpm exec tsx tools/tour-360/exportar_app.mts storage/demo/tour-villa-6-360
```

Modelo 3D para el masterplan y el modo «Caminar» (ADR-027): hornea la textura en Cycles y escribe `app/villa.glb`; después `pnpm assets:generate` lo comprime y rearma el masterplan, y el seed lo enlaza al plano de la unidad.

```sh
blender --background storage/demo/tour-villa-6-360/villa6.blend --python-exit-code 1 --python tools/tour-360/exportar_glb.py
pnpm assets:generate
```

## Tipologías

Cinco tipologías ficticias (`vivienda-dos-plantas`, `duplex`, `edificio-7-pisos`, `conjunto-4-casas`, `edificio-3-pisos`) definidas en `tipologias/<slug>.py` con los kits de `tipologias/kits.py`. Todo se arma con Blender Cycles local y materiales procedurales. `generar_tipologia.py` escribe `storage/demo/tour-<slug>-360/tour.json` y `storage/demo/typologies/<slug>.json`. Con `S=<slug>` y `D=storage/demo/tour-$S-360`:

```sh
python tools/tour-360/generar_tipologia.py $S
blender --background --factory-startup --python-exit-code 1 --python tools/tour-360/build_scene.py -- --carpeta $D
blender --background $D/$S.blend --python-exit-code 1 --python tools/tour-360/render_panos.py -- --width 6600 --samples 128 --output-dir $D/panos/calido-dia
pnpm exec tsx tools/tour-360/build_tiles.mts $D
pnpm exec tsx tools/tour-360/exportar_app.mts $D
blender --background $D/$S.blend --python-exit-code 1 --python tools/tour-360/render_planta.py
pnpm exec tsx tools/tour-360/exportar_app.mts $D
```

Para que el admin pueda cambiar el color del sillón, el piso o las paredes (Escenas → «Cambiar materiales»), generá también las zonas; vale igual para las villas:

```sh
blender --background $D/$S.blend --python-exit-code 1 --python tools/tour-360/render_mascaras.py
```

`build_tiles` saltea las escenas que ya tienen `tiles/calido-dia/<escena>/preview.jpg`. Si volvés a renderizar un panorama con `--only <escena>`, borrá antes `$D/tiles/calido-dia/<escena>`. Cualquier cambio de cámara o conexión exige volver a correr `generar_tipologia` y `build_scene`.

Portada (1920×1080, hora dorada) e interior (1200×800) en `storage/demo/typologies/`. Coordenadas: x este, z sur y altura absoluta. En edificios, la altura del interior es `h` del nivel más 1,5 m. Un valor negativo va con `=`:

```sh
blender --background $D/$S.blend --python-exit-code 1 --python tools/tour-360/render_vista.py -- --salida storage/demo/typologies/$S.jpg --camara=X,Z,H --mira X,Z,H --lente 26 --samples 192 --hora dorada
blender --background $D/$S.blend --python-exit-code 1 --python tools/tour-360/render_vista.py -- --salida storage/demo/typologies/$S-interior.jpg --camara X,Z,H --mira X,Z,H --lente 20 --ancho 1200 --alto 800 --samples 192 --hora dia --exposicion 0.8
```

| Tipología | Portada `--camara` / `--mira` / `--lente` | Interior `--camara` / `--mira` |
|---|---|---|
| vivienda-dos-plantas | `-13,-9,8` / `5.5,4.5,2.2` / 26 | `10.3,4.7,1.5` / `2,1.8,1.1` |
| duplex | `3,-18,10` / `7.5,4.75,1.8` / 26 | `7.1,4.7,1.5` / `0.8,0.8,1.1` |
| edificio-7-pisos | `-5,-16.5,3` / `9.5,4.75,10.5` / 18 | `3.6,4.7,13.78` / `7.0,0.3,13.3` |
| conjunto-4-casas | `-12,44,22` / `14,10,-1` / 30 | `5.8,4.2,1.5` / `0.5,0.9,1.1` |
| edificio-3-pisos | `10,-13,2.2` / `3.8,3,5.2` / 20 | `8.3,0.5,7.64` / `3.6,5.5,7.2` |

Verificación (sirve `storage/demo` en segundo plano y después lo cierra):

```sh
(cd storage/demo && python -m http.server 8774 --bind 127.0.0.1) &
pnpm --dir tests exec node ../tools/tour-360/verificar.mjs ../storage/demo/tour-$S-360 "http://127.0.0.1:8774/index.html?tour=$S"
kill %1
```
