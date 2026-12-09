"""Exporta del edificio de 7 pisos los módulos con que el masterplan apila cualquier torre: planta baja, piso tipo y azotea.

    blender --background storage/demo/tour-edificio-7-pisos-360/edificio-7-pisos.blend --python-exit-code 1 \
        --python tools/tour-360/exportar_torre.py -- --destino apps/showroom/public/models/torre.glb [--lado 2048] [--device OPTIX]

Escribe un GLB con los nodos Planta, Piso y Azotea, cada uno con su base en y = 0, centrado en la planta del edificio, frente hacia -Z
y un metro por unidad. Solo la envolvente: sin muebles, vecinos, árboles ni calle. Color difuso horneado con oclusión ambiental en un atlas.
No guarda el .blend.
"""

import argparse
import json
import os
import re
import sys
import tempfile

import bpy
from mathutils import Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from exportar_glb import (ESPECIALES, OCLUSION_METROS, aligerar, caja, especial_de, hornear, juntar, mallas_visibles,  # noqa: E402
                          material_simple, quitar_vidrio_de_cuadros, realizar_instancias, seleccionar, solo_material, unificar_uv, unir)
from render_comun import usar_gpu  # noqa: E402
from tipologias.edificio_7_pisos import ANCHO, FONDO, PISO, PISOS  # noqa: E402

ENVOLVENTE = r"^(muro|ventana|corrediza|alfeizar|borde_losa|losa|baranda|pasamanos|revestimiento|azotea|parapeto|sala_de_maquinas|vidriera|dintel|porton|marquesina|cielorraso|piso_)"
TECHO = (PISOS + 1) * PISO
CORTE = 0.1
MODULOS = {"Planta": (-1.0, PISO - CORTE), "Piso": (PISO - CORTE, 2 * PISO - CORTE), "Azotea": (TECHO - CORTE, TECHO + 10)}
BASES = {"Planta": 0.0, "Piso": PISO, "Azotea": TECHO}


def argumentos():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    parser = argparse.ArgumentParser()
    parser.add_argument("--destino", required=True)
    parser.add_argument("--lado", type=int, default=2048)
    parser.add_argument("--device", default="OPTIX")
    return parser.parse_args(argv)


def modulo_de(obj):
    if not re.match(ENVOLVENTE, obj.name):
        return None
    bajo, alto = caja(obj)
    centro = (bajo.z + alto.z) / 2
    return next((nombre for nombre, (desde, hasta) in MODULOS.items() if desde <= centro < hasta), None)


def main():
    args = argumentos()
    escena = bpy.context.scene
    capa = bpy.context.view_layer
    print(f"SYNAPSE_INFO Cycles en {args.device}: {', '.join(usar_gpu(escena, args.device))}", flush=True)
    escena.render.engine = "CYCLES"
    escena.cycles.samples = 16
    escena.world.light_settings.distance = OCLUSION_METROS

    realizar_instancias(capa)
    modulos = {obj: modulo_de(obj) for obj in mallas_visibles(capa)}
    sobran = [obj for obj, modulo in modulos.items() if modulo is None]
    bpy.data.batch_remove(sobran)
    capa.update()
    mallas = mallas_visibles(capa)
    aligerar(mallas)
    mallas = mallas_visibles(capa)
    unificar_uv(mallas)
    quitar_vidrio_de_cuadros(mallas)
    modulos = {obj: modulo_de(obj) for obj in mallas}
    especiales = {obj: especial_de(obj) for obj in mallas}

    por_modulo = {nombre: [] for nombre in MODULOS}
    with tempfile.TemporaryDirectory() as temporal:
        horneables = {m: [o for o in mallas if modulos[o] == m and not especiales[o]] for m in MODULOS}
        juntos = {m: juntar(objs) for m, objs in horneables.items() if objs}
        mat = hornear(list(juntos.values()), "torre", args.lado, temporal)
        for modulo, obj in juntos.items():
            solo_material(obj, mat)
            por_modulo[modulo].append(obj)
        for clave, (nombre, color, rugosidad, emision) in ESPECIALES.items():
            simple = material_simple(nombre, color, rugosidad, emision)
            for obj in [o for o, especial in especiales.items() if especial == clave]:
                obj.data.materials.clear()
                obj.data.materials.append(simple)
                por_modulo[modulos[obj]].append(obj)

        exportar = [unir(objs, nombre, Vector((-ANCHO / 2, FONDO / 2, -BASES[nombre]))) for nombre, objs in por_modulo.items() if objs]
        seleccionar(exportar)
        os.makedirs(os.path.dirname(os.path.abspath(args.destino)), exist_ok=True)
        bpy.ops.export_scene.gltf(
            filepath=args.destino, export_format="GLB", use_selection=True, export_apply=True, export_yup=True,
            export_image_format="WEBP", export_image_quality=82, export_texcoords=True, export_normals=True,
            export_cameras=False, export_lights=False, export_extras=False, export_materials="EXPORT",
        )
    resumen = {o.name: len(o.data.polygons) for o in exportar}
    print(f"SYNAPSE_OUTPUT {json.dumps({'file': args.destino, 'caras': resumen, 'piso': PISO, 'planta': [ANCHO, FONDO]})}", flush=True)


main()
