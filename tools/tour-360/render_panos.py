"""Renderiza un equirectangular por cada marcador PANO_* del .blend abierto (su tour.json va en la misma carpeta).

    blender --background storage/demo/tour-villa-6-360/villa6.blend --python-exit-code 1 --python tools/tour-360/render_panos.py -- \
        --width 4096 --samples 256 --output-dir panos [--only living,cocina] [--device OPTIX] \
        [--estilo calido|nordico|contemporaneo] [--hora dia|atardecer|noche]

Misma convención que workers/render-processing/blender/render_panorama.py (marcadores PANO_, líneas SYNAPSE_OUTPUT),
pero sobre el .blend nativo para no perder vidrio, agua, luces ni el cielo al pasar por GLB.
"""

import argparse
import json
import os
import sys
import time

import bpy

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from render_comun import leer_tour, marcar_nodos, usar_gpu  # noqa: E402
from variantes import aplicar_estilo, aplicar_hora  # noqa: E402

PREFIJO = "PANO_"


def argumentos():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    parser = argparse.ArgumentParser()
    parser.add_argument("--output-dir", default="panos")
    parser.add_argument("--width", type=int, default=4096)
    parser.add_argument("--samples", type=int, default=256)
    parser.add_argument("--device", default="OPTIX")
    parser.add_argument("--only", default="")
    parser.add_argument("--estilo", default="calido")
    parser.add_argument("--hora", default="dia")
    return parser.parse_args(argv)


def main():
    args = argumentos()
    escena = bpy.context.scene
    print(f"SYNAPSE_INFO Cycles en {args.device}: {', '.join(usar_gpu(escena, args.device))}", flush=True)
    escena.cycles.samples = args.samples
    escena.render.resolution_x, escena.render.resolution_y = args.width, args.width // 2
    escena.render.resolution_percentage = 100
    marcar_nodos(escena, leer_tour())
    aplicar_estilo(args.estilo)
    extra = aplicar_hora(escena, args.hora)
    salida = os.path.abspath(args.output_dir)
    os.makedirs(salida, exist_ok=True)
    elegidos = set(filter(None, args.only.split(",")))
    for marcador in sorted((o for o in escena.objects if o.name.startswith(PREFIJO)), key=lambda o: o.name):
        slug = marcador.name[len(PREFIJO):]
        if elegidos and slug not in elegidos:
            continue
        escena.camera.location = marcador.location
        escena.view_settings.exposure = marcador.get("exposicion", 0.0) + extra
        escena.render.filepath = os.path.join(salida, f"{slug}.jpg")
        inicio = time.perf_counter()
        bpy.ops.render.render(write_still=True)
        datos = {"slug": slug, "file": escena.render.filepath, "seconds": round(time.perf_counter() - inicio, 1)}
        print(f"SYNAPSE_OUTPUT {json.dumps(datos)}", flush=True)


main()
