"""Renderiza la planta cenital realista del .blend abierto, sin techo, con el encuadre del plano que escribió exportar_app.mts.

    blender --background storage/demo/tour-villa-6-360/villa6.blend --python-exit-code 1 --python tools/tour-360/render_planta.py -- \
        [--app app] [--px-por-metro 60] [--samples 256] [--device OPTIX] [--estilo calido] [--hora dia]

Lee <app>/tour.json (floorPlan.encuadre) y escribe <app>/plano.jpg. No guarda el .blend.
Con `niveles` en tour.json renderiza cada planta cortada a su altura y las pega una al lado de la otra (`planoDx`).
"""

import argparse
import json
import os
import sys

import bpy
import numpy as np
from mathutils import Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from render_comun import leer_tour, usar_gpu  # noqa: E402
from variantes import aplicar_estilo, aplicar_hora  # noqa: E402

ALTURA_DE_CORTE = 1.3
ALTURA_DE_CAMARA = 40.0
CALIDAD_JPEG = 82


def argumentos():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    parser = argparse.ArgumentParser()
    parser.add_argument("--app", default="app")
    parser.add_argument("--px-por-metro", type=int, default=60)
    parser.add_argument("--samples", type=int, default=256)
    parser.add_argument("--device", default="OPTIX")
    parser.add_argument("--estilo", default="calido")
    parser.add_argument("--hora", default="dia")
    return parser.parse_args(argv)


def cortar_por_encima(escena, corte=ALTURA_DE_CORTE):
    for obj in escena.objects:
        if obj.type == "MESH":
            obj.hide_render = min((obj.matrix_world @ Vector(c)).z for c in obj.bound_box) > corte
        elif obj.instance_type == "COLLECTION":
            obj.hide_render = obj.matrix_world.translation.z > corte


def camara_cenital(escena, encuadre, px_por_metro, corrimiento=0.0):
    datos = bpy.data.cameras.new("planta")
    datos.type = "ORTHO"
    datos.ortho_scale = max(encuadre["ancho"], encuadre["alto"])
    datos.sensor_fit = "AUTO"
    datos.clip_end = ALTURA_DE_CAMARA * 2
    camara = bpy.data.objects.new("planta", datos)
    camara.location = (encuadre["x0"] + encuadre["ancho"] / 2 - corrimiento, -(encuadre["z0"] + encuadre["alto"] / 2), ALTURA_DE_CAMARA)
    escena.collection.objects.link(camara)
    escena.camera = camara
    escena.render.resolution_x = round(encuadre["ancho"] * px_por_metro)
    escena.render.resolution_y = round(encuadre["alto"] * px_por_metro)
    escena.render.resolution_percentage = 100


def renderizar_niveles(escena, encuadre, px_por_metro, niveles):
    """Una toma cenital por planta; cada una ocupa la franja de columnas que le toca en el plano compuesto."""
    destino = escena.render.filepath
    lote = leer_tour()["lote"]
    corrimientos = [n.get("planoDx", 0) for n in niveles]
    cortes = [(lote[1] + a + lote[0] + b) / 2 for a, b in zip(corrimientos, corrimientos[1:])]
    tomas = []
    for i, nivel in enumerate(niveles):
        cortar_por_encima(escena, nivel["h"] + ALTURA_DE_CORTE)
        if i == 0:
            camara_cenital(escena, encuadre, px_por_metro, corrimientos[i])
        else:
            escena.camera.location.x = encuadre["x0"] + encuadre["ancho"] / 2 - corrimientos[i]
        escena.render.filepath = f"{destino}.nivel{i}.jpg"
        bpy.ops.render.render(write_still=True)
        tomas.append(escena.render.filepath)
    ancho, alto = escena.render.resolution_x, escena.render.resolution_y
    imagenes = [bpy.data.images.load(t) for t in tomas]
    pixeles = [np.array(img.pixels[:]).reshape(alto, ancho, 4) for img in imagenes]
    compuesto = pixeles[0].copy()
    for corte, capa in zip(cortes, pixeles[1:]):
        columna = round((corte - encuadre["x0"]) / encuadre["ancho"] * ancho)
        compuesto[:, columna:] = capa[:, columna:]
    salida = bpy.data.images.new("plano", ancho, alto)
    salida.pixels = compuesto.ravel()
    salida.filepath_raw = destino
    salida.file_format = "JPEG"
    salida.save(quality=CALIDAD_JPEG)
    for t in tomas:
        os.remove(t)


def main():
    args = argumentos()
    carpeta = os.path.join(os.path.dirname(bpy.data.filepath), args.app)
    with open(os.path.join(carpeta, "tour.json"), encoding="utf-8") as archivo:
        encuadre = json.load(archivo)["floorPlan"]["encuadre"]
    escena = bpy.context.scene
    print(f"SYNAPSE_INFO Cycles en {args.device}: {', '.join(usar_gpu(escena, args.device))}", flush=True)
    escena.cycles.samples = args.samples
    aplicar_estilo(args.estilo)
    escena.view_settings.exposure = aplicar_hora(escena, args.hora)
    escena.render.image_settings.quality = CALIDAD_JPEG
    escena.render.filepath = os.path.join(carpeta, "plano.jpg")
    niveles = leer_tour().get("niveles")
    if niveles:
        renderizar_niveles(escena, encuadre, args.px_por_metro, niveles)
    else:
        cortar_por_encima(escena)
        camara_cenital(escena, encuadre, args.px_por_metro)
        bpy.ops.render.render(write_still=True)
    print(f"SYNAPSE_OUTPUT {json.dumps({'file': escena.render.filepath})}", flush=True)


main()
