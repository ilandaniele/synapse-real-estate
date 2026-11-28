"""Renderiza los cuadros de inicio y fin de cada transición entre locales contiguos (para generar los clips de video).

    blender --background storage/demo/tour-villa-6-360/villa6.blend --python-exit-code 1 --python tools/tour-360/render_transiciones.py -- \
        [--samples 256] [--output-dir transiciones] [--only living__comedor] [--device OPTIX]

Recorrido A -> B: cámara de A, punto intermedio de A si la conexión lo define (via), vano, via de B, cámara de B.
Inicio: desde el último punto antes del vano, mirándolo. Fin: desde la cámara de B, mirando en la dirección con la que se cruza de A a B (perpendicular al muro compartido), inclinada hacia el piso si el local define bajadaLlegada (radianes; es el pitch de marzipano).
"""

import argparse
import json
import math
import os
import sys

import bpy
from mathutils import Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from render_comun import leer_tour, usar_gpu  # noqa: E402

HFOV_GRADOS = 75
ANCHO, ALTO = 1920, 1080

TOUR = leer_tour()
LOCALES = {local["id"]: local for local in TOUR["locales"]}


def argumentos():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    parser = argparse.ArgumentParser()
    parser.add_argument("--output-dir", default="transiciones")
    parser.add_argument("--samples", type=int, default=256)
    parser.add_argument("--device", default="OPTIX")
    parser.add_argument("--only", default="")
    return parser.parse_args(argv)


def tramo(conexion, local):
    """Puntos del recorrido dentro de un local, desde su cámara hacia el vano."""
    via = conexion.get("via", {}).get(local)
    return [LOCALES[local]["camara"], *([via] if via else [])]


def transicion(conexion, origen, destino):
    salida = tramo(conexion, origen)
    llegada = [*([conexion["punto"]] if "punto" in conexion else []), *reversed(tramo(conexion, destino))]
    puntos = [*salida, *llegada]
    nombre = f"{origen}__{destino}"
    return {
        "from": origen,
        "to": destino,
        "inicio": f"{nombre}_inicio.jpg",
        "fin": f"{nombre}_fin.jpg",
        "metros": round(sum(math.dist(a, b) for a, b in zip(puntos, puntos[1:])), 2),
        "mira_al_vano": (salida[-1], llegada[0]),
    }


def marcha(origen, destino):
    """Dirección cardinal (x este, z sur) con la que se cruza de un local al contiguo: hacia donde queda el otro rectángulo."""
    ax0, ax1, az0, az1 = LOCALES[origen]["rect"]
    bx0, bx1, bz0, bz1 = LOCALES[destino]["rect"]
    separacion = {(1, 0): bx0 - ax1, (-1, 0): ax0 - bx1, (0, 1): bz0 - az1, (0, -1): az0 - bz1}
    return max(separacion, key=separacion.get)


def en_blender(dx, dz, bajada=0):
    """Dirección horizontal unitaria del plano llevada a Blender, inclinada `bajada` radianes hacia el piso."""
    return Vector((dx, -dz, -math.hypot(dx, dz) * math.tan(bajada)))


def crear_camara(escena):
    datos = bpy.data.cameras.new("transicion")
    datos.sensor_fit = "HORIZONTAL"
    datos.angle = math.radians(HFOV_GRADOS)
    datos.clip_start = 0.05
    camara = bpy.data.objects.new("transicion", datos)
    escena.collection.objects.link(camara)
    escena.camera = camara
    return camara


def renderizar(escena, camara, local, posicion, direccion, ruta):
    camara.location = (posicion[0], -posicion[1], TOUR["alturaCamara"])
    camara.rotation_euler = direccion.to_track_quat("-Z", "Y").to_euler()
    escena.view_settings.exposure = LOCALES[local]["exposicion"]
    escena.render.filepath = ruta
    bpy.ops.render.render(write_still=True)


def main():
    args = argumentos()
    escena = bpy.context.scene
    usar_gpu(escena, args.device)
    escena.cycles.samples = args.samples
    escena.render.resolution_x, escena.render.resolution_y, escena.render.resolution_percentage = ANCHO, ALTO, 100
    camara = crear_camara(escena)
    salida = os.path.abspath(args.output_dir)
    os.makedirs(salida, exist_ok=True)
    elegidas = set(filter(None, args.only.split(",")))
    transiciones = []
    for conexion in TOUR["conexiones"]:
        for origen, destino in ((conexion["a"], conexion["b"]), (conexion["b"], conexion["a"])):
            datos = transicion(conexion, origen, destino)
            desde, vano = datos.pop("mira_al_vano")
            dx, dz = marcha(origen, destino)
            bajada = LOCALES[destino].get("bajadaLlegada", 0)
            datos.update(yaw=round(math.atan2(dx, -dz), 4), pitch=bajada)
            transiciones.append(datos)
            if elegidas and f"{origen}__{destino}" not in elegidas:
                continue
            renderizar(escena, camara, origen, desde, en_blender(vano[0] - desde[0], vano[1] - desde[1]), os.path.join(salida, datos["inicio"]))
            renderizar(escena, camara, destino, LOCALES[destino]["camara"], en_blender(dx, dz, bajada), os.path.join(salida, datos["fin"]))
            print(f"SYNAPSE_OUTPUT {json.dumps(datos)}", flush=True)
    with open(os.path.join(salida, "transiciones.json"), "w", encoding="utf-8") as archivo:
        json.dump({"hfovGrados": HFOV_GRADOS, "transiciones": transiciones}, archivo, indent=2)


main()
