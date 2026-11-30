# plan-to-blender

Prototipo semi-automático: plano PDF vectorial con capas → muros en Blender → GLB con `PANO_*` → panoramas 360 y video guía.
Todo el resultado requiere revisión manual antes de publicarse.

## Pasos

1. **Configurar el proyecto.** Crear `projects/<obra>.json`, igual que `projects/12-de-octubre.json`:
   - página del PDF;
   - escala;
   - capas de muros;
   - recorte de cada planta en puntos PDF;
   - cotas de nivel;
   - números de ambiente;
   - ambientes que recorre la cámara, en orden.
2. **Extraer** muros, vanos, ambientes y la ruta de cámara, en metros:

   ```sh
   uv run -q --with pymupdf --with opencv-python-headless python extract_plan.py projects/<obra>.json <plano.pdf> ../../storage/plans/<obra>/plan.json
   ```

3. **Levantar** el modelo en Blender 4.5:

   ```sh
   blender -b --factory-startup -P build_model.py -- ../../storage/plans/<obra>/plan.json ../../storage/plans/<obra> [--stills] [--video] [--route ruta-camara.json]
   ```

   - `model.blend`: la curva `RUTA_CAMARA` y la cámara animada se ajustan a mano acá.
   - `model.glb`: muros de hormigón visto, piso de pino claro, losas color lino blanco y sol suave.
   - Un marcador `PANO_<planta>_<n>_<ambiente>` a 1,5 m por ambiente, orientado a la vista más abierta.
   - `--stills`: `paradas/NN_<ambiente>.png` con Cycles. Son los cuadros inicial y final de cada tramo, para un modelo de video guiado (opcional y pago).
   - `--video`: `recorrido-guia.mp4` con EEVEE. La cámara camina a 0,8 m/s, se detiene en cada ambiente y gira hacia la vista abierta.
4. **Renderizar 360** con el worker existente, que toma los `PANO_*`:

   ```sh
   blender -b --factory-startup -P ../../workers/render-processing/blender/render_panorama.py -- --input ../../storage/plans/<obra>/model.glb --output-dir <salida> --device CPU
   ```

## Cómo funciona

- **Muros.** El rayado de muros no es accesible como vector, así que cada planta se rasteriza a 300 dpi mostrando solo las capas de muros, se umbraliza y se vectoriza con OpenCV.
- **Vanos.** Los huecos de hasta 1 m entre muros alineados se tratan como puertas y reciben un dintel a 2,05 m. Los huecos más anchos quedan abiertos, como vidrio.
- **Ambientes.** Se ubican por el número de ambiente del plano y se desplazan al punto más despejado dentro de 1 m.
- **Ruta de cámara.** Sale de una búsqueda en anchura (BFS) sobre una grilla de 5 cm, con muros engrosados 25 cm y puertas abiertas.
- **Ruta dibujada.** En el admin, pestaña «Plano», se puede marcar la ruta con clics y bajarla con «Descargar para Blender». Con `--route` reemplaza la ruta automática de la primera planta. Los puntos se estiran sobre el contorno de los muros, así que la imagen del plano debe estar recortada al edificio; la parada inicial es el ambiente más cercano al primer punto.

## Límites conocidos

- Sin capas de muros, por ejemplo en H. Yrigoyen y Pigüé, el plano no se puede extraer: hay que modelar por volumen o separar capas en CAD.
- Cada planta se ancla en su propio muro inferior izquierdo. La alineación vertical entre plantas distintas se debe revisar.
- Medianeras dibujadas en otras capas no aparecen como muros.
- No se generan aberturas con carpintería, mobiliario ni texturas: son materiales planos, pensados como guía.

## Tests

```sh
uv run -q --with pytest python -m pytest -q test_plan_to_blender.py
```
