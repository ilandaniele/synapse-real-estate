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
