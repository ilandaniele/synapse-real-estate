"""Estilos (materiales) y horas del día (sol, cielo y luces) sobre el .blend de una villa, sin reconstruir la escena."""

import math

import bpy
from mathutils import Vector

from render_comun import leer_tour

ESTILOS = {
    "calido": {},
    "nordico": {
        "madera": {"tinte": (0.98, 0.93, 0.85), "aclarar": 0.42},
        "muro": {"tinte": (1.0, 1.0, 0.99), "aclarar": 0.8},
        "roble": {"tinte": (1.0, 0.95, 0.88), "aclarar": 0.38},
        "lino": {"tinte": (0.9, 0.9, 0.88), "aclarar": 0.45},
        "lino_oliva": {"tinte": (0.68, 0.74, 0.78), "aclarar": 0.3},
        "yute": {"tinte": (0.86, 0.82, 0.74), "aclarar": 0.35},
    },
    "contemporaneo": {
        "madera": {"tinte": (0.4, 0.31, 0.25), "aclarar": 0.0},
        "muro": {"tinte": (0.84, 0.8, 0.74), "aclarar": 0.55},
        "roble": {"tinte": (0.42, 0.33, 0.27), "aclarar": 0.0},
        "lino": {"tinte": (0.3, 0.3, 0.31), "aclarar": 0.08},
        "lino_oliva": {"tinte": (0.62, 0.34, 0.22), "aclarar": 0.1},
        "yute": {"tinte": (0.42, 0.4, 0.37), "aclarar": 0.1},
    },
    "mediterraneo": {
        "madera": {"tinte": (0.92, 0.78, 0.6), "aclarar": 0.25},
        "muro": {"tinte": (1.0, 0.98, 0.94), "aclarar": 0.88},
        "roble": {"tinte": (0.9, 0.76, 0.58), "aclarar": 0.22},
        "lino": {"tinte": (0.95, 0.9, 0.8), "aclarar": 0.4},
        "lino_oliva": {"tinte": (0.22, 0.42, 0.66), "aclarar": 0.12},
        "yute": {"tinte": (0.9, 0.78, 0.6), "aclarar": 0.25},
    },
}

HORAS = {
    "dia": None,
    "amanecer": {"azimut": 95, "elevacion": 6, "sol": 3.0, "color": (1.0, 0.66, 0.5), "cielo": 0.3, "exposicion": 0.15},
    "dorada": {"azimut": 300, "elevacion": 11, "sol": 4.2, "color": (1.0, 0.72, 0.45), "cielo": 0.24, "exposicion": 0.1},
    "atardecer": {"azimut": 250, "elevacion": 4, "sol": 3.5, "color": (1.0, 0.48, 0.22), "cielo": 0.22, "exposicion": 0.0},
    "noche": {"azimut": 292, "elevacion": -2.8, "sol": 0.0, "color": (1.0, 1.0, 1.0), "cielo": 1.0, "exposicion": 0.5},
}


def mezcla(nodes, tipo):
    return next((n for n in nodes if n.type == "MIX" and n.data_type == "RGBA" and n.blend_type == tipo), None)


def intercalar(nodes, links, entrada, tipo, color):
    """Pone una mezcla RGBA entre `entrada` y lo que la alimentaba."""
    nodo = nodes.new("ShaderNodeMix")
    nodo.data_type = "RGBA"
    nodo.blend_type = tipo
    nodo.inputs["B"].default_value = color
    links.new(entrada.links[0].from_socket, nodo.inputs["A"])
    links.new(nodo.outputs["Result"], entrada)
    return nodo


def recolorear(mat, tinte, aclarar):
    """Ajusta el aclarado y el tinte de un material pbr(); agrega los nodos que el material no tenga."""
    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    base = nodes["Principled BSDF"].inputs["Base Color"]
    mult = mezcla(nodes, "MULTIPLY") or intercalar(nodes, links, base, "MULTIPLY", (1, 1, 1, 1))
    mult.inputs["Factor"].default_value = 1
    mult.inputs["B"].default_value = (*tinte, 1)
    claro = mezcla(nodes, "MIX") or intercalar(nodes, links, mult.inputs["A"], "MIX", (1, 1, 1, 1))
    claro.inputs["Factor"].default_value = aclarar


def aplicar_estilo(estilo):
    for nombre, cambio in ESTILOS[estilo].items():
        recolorear(bpy.data.materials[nombre], **cambio)


def luz_de_piscina(escena):
    x0, x1, z0, z1 = leer_tour()["piscina"]
    luz = bpy.data.lights.new("luz_piscina", "AREA")
    luz.shape = "RECTANGLE"
    luz.size, luz.size_y = x1 - x0 - 0.4, z1 - z0 - 0.4
    luz.energy = 140
    luz.color = (0.55, 0.85, 1.0)
    obj = bpy.data.objects.new("luz_piscina", luz)
    obj.location = Vector(((x0 + x1) / 2, -(z0 + z1) / 2, -0.35))
    escena.collection.objects.link(obj)


def aplicar_hora(escena, hora):
    """Devuelve cuánto sumar a la exposición de cada panorama."""
    datos = HORAS[hora]
    if datos is None:
        return 0.0
    azimut, elevacion = math.radians(datos["azimut"]), math.radians(datos["elevacion"])
    nodes = escena.world.node_tree.nodes
    cielo = next(n for n in nodes if n.type == "TEX_SKY")
    cielo.sun_rotation, cielo.sun_elevation = azimut, elevacion
    nodes["Background"].inputs["Strength"].default_value = datos["cielo"]
    sol = bpy.data.objects["sol"]
    sol.data.energy, sol.data.color = datos["sol"], datos["color"]
    angulo = math.pi / 2 - azimut
    hacia = Vector((math.cos(angulo) * math.cos(elevacion), math.sin(angulo) * math.cos(elevacion), math.sin(elevacion)))
    sol.rotation_euler = hacia.to_track_quat("Z", "Y").to_euler()
    if hora == "noche":
        luz_de_piscina(escena)
    return datos["exposicion"]
