"""Exporta la villa del .blend abierto a un GLB liviano con color horneado en Cycles, para el masterplan y el modo caminar.

    blender --background storage/demo/tour-villa-6-360/villa6.blend --python-exit-code 1 --python tools/tour-360/exportar_glb.py -- \
        [--app app] [--lado 4096] [--device OPTIX] [--estilo calido]

Escribe <app>/villa.glb con los nodos Body, Roof, Pool, Garden, Plants, Interior e Inicio: centrado en el lote, suelo en y = 0,
jardín hacia +Z y un metro por unidad. Hornea color difuso por oclusión ambiental en dos atlas (exterior e interior); las plantas conservan sus texturas;
vidrios, agua y luces llevan materiales simples. No guarda el .blend.
"""

import argparse
import json
import math
import os
import re
import sys
import tempfile

import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from render_comun import leer_tour, usar_gpu  # noqa: E402
from variantes import aplicar_estilo  # noqa: E402

PARTES = (
    ("Plants", r"^(potted_plant|shrub)"),
    ("Pool", r"^(pileta|agua)"),
    ("Roof", r"^(losa|cielorraso|spot_)"),
    ("Body", r"^(muro|medianera|ventana|corrediza|puerta|platea|zocalo|alfeizar)"),
    ("Garden", r"^(cesped|deck|seto)"),
)
ATLAS = {"exterior": ("Body", "Roof", "Pool", "Garden"), "interior": ("Interior",)}
ESPECIALES = {
    "vidrio": ("Glass_Villa", (0.55, 0.66, 0.72, 0.28), 0.05, 0.0),
    "agua": ("Water_Villa", (0.08, 0.42, 0.58, 0.85), 0.08, 0.0),
    "led": ("Lamp_Villa", (1.0, 0.92, 0.78, 1.0), 0.4, 6.0),
}
CARAS_POR_METRO = 800
CARAS_MIN = 100
CARAS_MAX = 3000
ALTURA_DE_OJOS = 1.6
OCLUSION_METROS = 1.0


def argumentos():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    parser = argparse.ArgumentParser()
    parser.add_argument("--app", default="app")
    parser.add_argument("--lado", type=int, default=4096)
    parser.add_argument("--device", default="OPTIX")
    parser.add_argument("--estilo", default="calido")
    return parser.parse_args(argv)


def seleccionar(objetos):
    bpy.ops.object.select_all(action="DESELECT")
    for obj in objetos:
        obj.select_set(True)
    bpy.context.view_layer.objects.active = objetos[0]


def realizar_instancias(capa):
    while True:
        vacios = [o for o in capa.objects if o.instance_type == "COLLECTION" and o.instance_collection]
        if not vacios:
            return
        seleccionar(vacios)
        bpy.ops.object.duplicates_make_real()
        for vacio in vacios:
            vacio.instance_type = "NONE"


def mallas_visibles(capa):
    return [o for o in capa.objects if o.type == "MESH" and not o.hide_render and o.visible_get()]


def caras(obj):
    return len(obj.evaluated_get(bpy.context.evaluated_depsgraph_get()).data.polygons)


def aligerar(mallas):
    for obj in mallas:
        for mod in obj.modifiers:
            if mod.type == "SUBSURF":
                mod.levels = mod.render_levels = min(mod.levels, 1)
    for obj in mallas:
        n = caras(obj)
        tope = min(CARAS_MAX, max(CARAS_MIN, CARAS_POR_METRO * obj.dimensions.length))
        if n > tope:
            obj.modifiers.new("aligerar", "DECIMATE").ratio = tope / n
    seleccionar(mallas)
    bpy.ops.object.make_single_user(type="SELECTED_OBJECTS", object=True, obdata=True)
    bpy.ops.object.convert(target="MESH")


def recortar_al_lote(mallas, lote):
    o, e, n, s = lote
    for obj in mallas:
        if not obj.name.startswith("cesped"):
            continue
        inversa = obj.matrix_world.inverted()
        for v in obj.data.vertices:
            mundo = obj.matrix_world @ v.co
            mundo.x = min(max(mundo.x, o), e)
            mundo.y = min(max(mundo.y, -s), -n)
            v.co = inversa @ mundo


def caja(obj):
    esquinas = [obj.matrix_world @ Vector(c) for c in obj.bound_box]
    return Vector([min(c[i] for c in esquinas) for i in range(3)]), Vector([max(c[i] for c in esquinas) for i in range(3)])


def parte_de(obj, casa):
    for parte, patron in PARTES:
        if re.match(patron, obj.name):
            return parte
    bajo, alto = caja(obj)
    centro = (bajo + alto) / 2
    adentro = casa[0].x <= centro.x <= casa[1].x and casa[0].y <= centro.y <= casa[1].y and centro.z < casa[1].z
    return "Interior" if adentro else "Garden"


def especial_de(obj):
    nombres = {slot.material.name for slot in obj.material_slots if slot.material}
    especiales = nombres & ESPECIALES.keys()
    if obj.name == "agua":
        return "agua"
    if especiales and especiales != nombres:
        print(f"SYNAPSE_WARN {obj.name} mezcla {sorted(nombres)}", flush=True)
    return next(iter(especiales)) if especiales == nombres and especiales else None


def quitar_vidrio_de_cuadros(objetos):
    for obj in objetos:
        especiales = {i for i, slot in enumerate(obj.material_slots) if slot.material and slot.material.name in ESPECIALES}
        if not especiales or len(especiales) == len(obj.material_slots):
            continue
        malla = bmesh.new()
        malla.from_mesh(obj.data)
        bmesh.ops.delete(malla, geom=[f for f in malla.faces if f.material_index in especiales], context="FACES")
        malla.to_mesh(obj.data)
        malla.free()


def material_simple(nombre, color, rugosidad, emision):
    mat = bpy.data.materials.new(nombre)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = color
    bsdf.inputs["Alpha"].default_value = color[3]
    bsdf.inputs["Roughness"].default_value = rugosidad
    if emision:
        bsdf.inputs["Emission Color"].default_value = color
        bsdf.inputs["Emission Strength"].default_value = emision
    if color[3] < 1:
        mat.surface_render_method = "BLENDED"
    return mat


def desplegar(objetos):
    for obj in objetos:
        malla = obj.data
        render = next((uv for uv in malla.uv_layers if uv.active_render), None)
        malla.uv_layers.active = malla.uv_layers.new(name="horneado")
        if render is not None:
            render.active_render = True
    seleccionar(objetos)
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=0.002)
    bpy.ops.uv.average_islands_scale()
    bpy.ops.uv.pack_islands(margin=0.0005, margin_method="FRACTION")
    bpy.ops.object.mode_set(mode="OBJECT")


def apuntar_a(objetos, imagen):
    for mat in {slot.material for obj in objetos for slot in obj.material_slots if slot.material}:
        mat.use_nodes = True
        nodos = mat.node_tree.nodes
        nodo = nodos.get("horneado") or nodos.new("ShaderNodeTexImage")
        nodo.name = "horneado"
        nodo.image = imagen
        nodos.active = nodo


def hornear(objetos, nombre, lado, carpeta):
    desplegar(objetos)
    pixeles = {}
    for tipo, filtro in (("DIFFUSE", {"COLOR"}), ("AO", set())):
        imagen = bpy.data.images.new(f"{nombre}_{tipo}", lado, lado)
        apuntar_a(objetos, imagen)
        seleccionar(objetos)
        bpy.ops.object.bake(type=tipo, pass_filter=filtro, margin=2, use_clear=True, target="IMAGE_TEXTURES")
        datos = np.empty(lado * lado * 4, dtype=np.float32)
        imagen.pixels.foreach_get(datos)
        pixeles[tipo] = datos.reshape(-1, 4)
        print(f"SYNAPSE_INFO horneado {nombre} {tipo}", flush=True)
    final = bpy.data.images.new(f"Villa_{nombre}", lado, lado)
    color = pixeles["DIFFUSE"].copy()
    color[:, :3] *= np.power(pixeles["AO"][:, :1], 0.8)
    color[:, 3] = 1
    final.pixels.foreach_set(color.ravel())
    final.filepath_raw = os.path.join(carpeta, f"villa_{nombre}.png")
    final.file_format = "PNG"
    final.save()
    mat = bpy.data.materials.new(f"Villa_{nombre.capitalize()}")
    mat.use_nodes = True
    nodos = mat.node_tree.nodes
    bsdf = nodos["Principled BSDF"]
    bsdf.inputs["Roughness"].default_value = 0.85
    textura = nodos.new("ShaderNodeTexImage")
    textura.image = final
    mapa = nodos.new("ShaderNodeUVMap")
    mapa.uv_map = "horneado"
    mat.node_tree.links.new(mapa.outputs["UV"], textura.inputs["Vector"])
    mat.node_tree.links.new(textura.outputs["Color"], bsdf.inputs["Base Color"])
    return mat


def sin_rugosidad(objetos):
    for mat in {slot.material for obj in objetos for slot in obj.material_slots if slot.material}:
        bsdf = mat.node_tree.nodes.get("Principled BSDF")
        for entrada in ("Roughness", "Metallic"):
            for enlace in list(bsdf.inputs[entrada].links):
                mat.node_tree.links.remove(enlace)
        bsdf.inputs["Roughness"].default_value = 0.8
        bsdf.inputs["Metallic"].default_value = 0


def solo_material(obj, mat):
    obj.data.materials.clear()
    obj.data.materials.append(mat)
    for uv in [uv for uv in obj.data.uv_layers if uv.name != "horneado"]:
        obj.data.uv_layers.remove(uv)


def unificar_uv(objetos):
    for obj in objetos:
        capas = obj.data.uv_layers
        render = next((uv for uv in capas if uv.active_render), None)
        for uv in [uv for uv in capas if uv != render]:
            capas.remove(uv)
        if render is not None:
            render.name = "UVMap"


def juntar(objetos):
    seleccionar(objetos)
    if len(objetos) > 1:
        bpy.ops.object.join()
    return bpy.context.view_layer.objects.active


def unir(objetos, nombre, desplazamiento):
    unido = juntar(objetos)
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    unido.data.transform(Matrix.Translation(desplazamiento))
    unido.name = unido.data.name = nombre
    return unido


def main():
    args = argumentos()
    carpeta = os.path.join(os.path.dirname(bpy.data.filepath), args.app)
    escena = bpy.context.scene
    capa = bpy.context.view_layer
    print(f"SYNAPSE_INFO Cycles en {args.device}: {', '.join(usar_gpu(escena, args.device))}", flush=True)
    escena.render.engine = "CYCLES"
    escena.cycles.samples = 16
    escena.world.light_settings.distance = OCLUSION_METROS
    aplicar_estilo(args.estilo)

    lote = leer_tour()["lote"]
    realizar_instancias(capa)
    mallas = mallas_visibles(capa)
    aligerar(mallas)
    mallas = mallas_visibles(capa)
    recortar_al_lote(mallas, lote)
    unificar_uv(mallas)
    quitar_vidrio_de_cuadros(mallas)
    casa = caja(bpy.data.objects["platea"])
    casa = (casa[0], Vector((casa[1].x, casa[1].y, bpy.data.objects["losa"].matrix_world.translation.z + 2.8)))

    living = caja(bpy.data.objects["piso_living"])
    especiales = {obj: especial_de(obj) for obj in mallas}
    partes = {obj: parte_de(obj, casa) for obj in mallas}
    por_parte = {p: [] for p in ("Body", "Roof", "Pool", "Garden", "Plants", "Interior")}
    with tempfile.TemporaryDirectory() as temporal:
        horneables = {p: [o for o in mallas if partes[o] == p and not especiales[o]] for p in por_parte}
        for nombre, grupo in ATLAS.items():
            juntos = {p: juntar(horneables[p]) for p in grupo if horneables[p]}
            mat = hornear(list(juntos.values()), nombre, args.lado, temporal)
            for parte, obj in juntos.items():
                solo_material(obj, mat)
                por_parte[parte].append(obj)
        sin_rugosidad(horneables["Plants"])
        por_parte["Plants"].extend(horneables["Plants"])
        for clave, (nombre, color, rugosidad, emision) in ESPECIALES.items():
            mat = material_simple(nombre, color, rugosidad, emision)
            for obj in [o for o, especial in especiales.items() if especial == clave]:
                obj.data.materials.clear()
                obj.data.materials.append(mat)
                por_parte[partes[obj]].append(obj)

        o, e, n, s = lote
        desplazamiento = Vector((-(o + e) / 2, (n + s) / 2, 0))
        exportar = [unir(objs, parte, desplazamiento) for parte, objs in por_parte.items() if objs]
        inicio = bpy.data.objects.new("Inicio", None)
        inicio.location = (living[0] + living[1]) / 2 + desplazamiento + Vector((0, 0, ALTURA_DE_OJOS))
        escena.collection.objects.link(inicio)
        seleccionar(exportar + [inicio])
        destino = os.path.join(carpeta, "villa.glb")
        bpy.ops.export_scene.gltf(
            filepath=destino, export_format="GLB", use_selection=True, export_apply=True, export_yup=True,
            export_image_format="WEBP", export_image_quality=82, export_texcoords=True, export_normals=True,
            export_cameras=False, export_lights=False, export_extras=False, export_materials="EXPORT",
        )
    resumen = {p.name: len(p.data.polygons) for p in exportar}
    print(f"SYNAPSE_OUTPUT {json.dumps({'file': destino, 'caras': resumen, 'mitad': [(e - o) / 2, (s - n) / 2]})}", flush=True)


if __name__ == "__main__":
    main()
