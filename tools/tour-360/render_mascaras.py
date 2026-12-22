"""Renderiza las máscaras de materiales de cada panorama: qué píxeles son sillón, piso, paredes, madera o textiles.

    blender --background storage/demo/tour-villa-6-360/villa6.blend --python-exit-code 1 --python tools/tour-360/render_mascaras.py -- \
        [--only living,cocina] [--width 4096] [--device OPTIX]

Escribe panos/mascaras/<vista>-1.png y -2.png para cada vista de panos/calido-dia. Cada canal RGB es la cobertura de una
parte (PARTES); las lee el editor «Cambiar materiales» del admin (apps/admin/src/lib/recolor.ts), que asume el mismo orden.
"""

import argparse
import os
import sys

import bpy

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from render_comun import leer_tour, marcar_nodos, usar_gpu  # noqa: E402

PARTES = [
    [["sofa_03", "sofa_03_fringe"], ["madera", "caliza", "damero"], ["muro", "cielorraso"]],
    [["roble", "modern_wooden_cabinet"], ["lino", "lino_oliva", "yute"], ["mid_century_lounge_chair"]],
]
TRANSPARENTES = {"vidrio", "agua"}
ESPEJOS = {"espejo"}


def argumentos():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    parser = argparse.ArgumentParser()
    parser.add_argument("--only", default="")
    parser.add_argument("--width", type=int, default=4096)
    parser.add_argument("--samples", type=int, default=32)
    parser.add_argument("--device", default="OPTIX")
    return parser.parse_args(argv)


def alfa_original(nodes, nuevo, links):
    """Conserva el recorte de las hojas: sin él, cada planta taparía lo que tiene detrás."""
    principled = next((n for n in nodes if n.type == "BSDF_PRINCIPLED"), None)
    if principled is None:
        return
    alfa = principled.inputs["Alpha"]
    if alfa.is_linked:
        links.new(alfa.links[0].from_socket, nuevo)
    else:
        nuevo.default_value = alfa.default_value


def preparar_material(material):
    """Reemplaza el material por una emisión plana y devuelve el nodo cuyo color marca la parte."""
    material.use_nodes = True
    nodes, links = material.node_tree.nodes, material.node_tree.links
    salida = next(n for n in nodes if n.type == "OUTPUT_MATERIAL" and n.is_active_output)
    if material.name in TRANSPARENTES:
        links.new(nodes.new("ShaderNodeBsdfTransparent").outputs[0], salida.inputs["Surface"])
        return None
    if material.name in ESPEJOS:
        espejo = nodes.new("ShaderNodeBsdfAnisotropic")
        espejo.inputs["Roughness"].default_value = 0
        links.new(espejo.outputs[0], salida.inputs["Surface"])
        return None
    emision = nodes.new("ShaderNodeEmission")
    mezcla = nodes.new("ShaderNodeMixShader")
    mezcla.inputs["Fac"].default_value = 1
    alfa_original(nodes, mezcla.inputs["Fac"], links)
    links.new(nodes.new("ShaderNodeBsdfTransparent").outputs[0], mezcla.inputs[1])
    links.new(emision.outputs[0], mezcla.inputs[2])
    links.new(mezcla.outputs[0], salida.inputs["Surface"])
    return emision


def apagar_luces(escena):
    for luz in bpy.data.lights:
        luz.energy = 0
    escena.world.node_tree.nodes["Background"].inputs["Strength"].default_value = 0


def configurar(escena, args):
    escena.cycles.samples = args.samples
    escena.cycles.use_denoising = False
    escena.cycles.use_adaptive_sampling = False
    escena.cycles.diffuse_bounces = 0
    escena.render.resolution_x, escena.render.resolution_y = args.width, args.width // 2
    escena.render.resolution_percentage = 100
    escena.view_settings.view_transform = "Raw"
    escena.view_settings.look = "None"
    escena.view_settings.exposure = 0
    escena.view_settings.gamma = 1
    escena.render.use_compositing = False
    escena.render.image_settings.file_format = "PNG"
    escena.render.image_settings.color_mode = "RGB"
    escena.render.image_settings.compression = 90


def main():
    args = argumentos()
    escena = bpy.context.scene
    usar_gpu(escena, args.device)
    marcar_nodos(escena, leer_tour())
    configurar(escena, args)
    apagar_luces(escena)
    emisiones = {m.name: preparar_material(m) for m in bpy.data.materials if not m.is_grease_pencil}
    panos = os.path.join(os.path.dirname(bpy.data.filepath), "panos")
    vistas = sorted(os.path.splitext(f)[0] for f in os.listdir(os.path.join(panos, "calido-dia")) if f.endswith(".jpg"))
    elegidas = set(filter(None, args.only.split(","))) or set(vistas)
    for numero, canales in enumerate(PARTES, start=1):
        for nombre, emision in emisiones.items():
            if emision:
                emision.inputs["Color"].default_value = (*(float(nombre in canal) for canal in canales), 1)
        for vista in (v for v in vistas if v in elegidas):
            escena.camera.location = escena.objects[f"PANO_{vista}"].location
            escena.render.filepath = os.path.join(panos, "mascaras", f"{vista}-{numero}.png")
            bpy.ops.render.render(write_still=True)
            print(f"SYNAPSE_OUTPUT {escena.render.filepath}", flush=True)


main()
