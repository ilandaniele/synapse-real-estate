"""Renderiza una vista fija (fotografía) del .blend abierto: hero de exterior o interior para fichas de tipología.

    blender --background storage/demo/tour-x-360/x.blend --python-exit-code 1 --python tools/tour-360/render_vista.py -- \
        --salida storage/demo/typologies/x.jpg --camara 10,30,1.6 --mira 10,8,4 [--ancho 1920 --alto 1080] [--lente 24] \
        [--samples 192] [--hora dorada] [--estilo calido] [--exposicion 0] [--device OPTIX]

Coordenadas del plano (x este, z sur, altura). No guarda el .blend.
"""

import argparse
import json
import os
import sys
import time

import bpy
from mathutils import Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from render_comun import usar_gpu  # noqa: E402
from variantes import aplicar_estilo, aplicar_hora  # noqa: E402


def terna(texto):
    x, z, h = (float(v) for v in texto.split(","))
    return Vector((x, -z, h))


def argumentos():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    parser = argparse.ArgumentParser()
    parser.add_argument("--salida", required=True)
    parser.add_argument("--camara", type=terna, required=True)
    parser.add_argument("--mira", type=terna, required=True)
    parser.add_argument("--ancho", type=int, default=1920)
    parser.add_argument("--alto", type=int, default=1080)
    parser.add_argument("--lente", type=float, default=24)
    parser.add_argument("--samples", type=int, default=192)
    parser.add_argument("--hora", default="dorada")
    parser.add_argument("--estilo", default="calido")
    parser.add_argument("--exposicion", type=float, default=0.0)
    parser.add_argument("--device", default="OPTIX")
    return parser.parse_args(argv)


def camara_fija(escena, desde, hacia, lente):
    datos = bpy.data.cameras.new("vista")
    datos.lens = lente
    datos.clip_start = 0.05
    datos.clip_end = 600
    camara = bpy.data.objects.new("vista", datos)
    camara.location = desde
    camara.rotation_euler = (hacia - desde).to_track_quat("-Z", "Y").to_euler()
    escena.collection.objects.link(camara)
    escena.camera = camara


def main():
    args = argumentos()
    escena = bpy.context.scene
    print(f"SYNAPSE_INFO Cycles en {args.device}: {', '.join(usar_gpu(escena, args.device))}", flush=True)
    escena.cycles.samples = args.samples
    escena.render.resolution_x, escena.render.resolution_y = args.ancho, args.alto
    escena.render.resolution_percentage = 100
    aplicar_estilo(args.estilo)
    escena.view_settings.exposure = aplicar_hora(escena, args.hora) + args.exposicion
    camara_fija(escena, args.camara, args.mira, args.lente)
    escena.render.filepath = os.path.abspath(args.salida)
    inicio = time.perf_counter()
    bpy.ops.render.render(write_still=True)
    print(f"SYNAPSE_OUTPUT {json.dumps({'file': escena.render.filepath, 'seconds': round(time.perf_counter() - inicio, 1)})}", flush=True)


main()
