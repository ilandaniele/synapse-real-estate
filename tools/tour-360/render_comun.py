"""Lo que comparten render_panos.py y render_transiciones.py."""

import json
import os

import bpy


def leer_tour():
    """tour.json de la villa abierta: vive en la misma carpeta que su .blend."""
    with open(os.path.join(os.path.dirname(bpy.data.filepath), "tour.json"), encoding="utf-8") as archivo:
        return json.load(archivo)


def usar_gpu(escena, dispositivo):
    prefs = bpy.context.preferences.addons["cycles"].preferences
    prefs.compute_device_type = dispositivo
    prefs.get_devices()
    activos = []
    for entrada in prefs.devices:
        entrada.use = entrada.type == dispositivo
        if entrada.use:
            activos.append(entrada.name)
    if not activos:
        raise RuntimeError(f"No hay dispositivo {dispositivo}")
    escena.cycles.device = "GPU"
    return activos


def marcar_nodos(escena, tour):
    """Crea o actualiza un marcador PANO_<id> por cada local y paso de tour.json."""
    exposicion = {local["id"]: local["exposicion"] for local in tour["locales"]}
    for nodo in tour["locales"] + tour["pasos"]:
        nombre = f"PANO_{nodo['id']}"
        marcador = escena.objects.get(nombre)
        if marcador is None:
            marcador = bpy.data.objects.new(nombre, None)
            marcador.empty_display_size = 0.3
            escena.collection.objects.link(marcador)
        x, z = nodo["camara"]
        marcador.location = (x, -z, nodo.get("altura", tour["alturaCamara"]))
        marcador["exposicion"] = exposicion[nodo.get("local", nodo["id"])]
