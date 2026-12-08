"""Arma el .blend de una villa de demo ficticia a partir de su tour.json, para renderizar panoramas 360 con Cycles.

    blender --background --factory-startup --python-exit-code 1 --python tools/tour-360/build_scene.py -- --carpeta storage/demo/tour-villa-2-360

Las texturas y modelos salen de tour-villa-6-v2/assets, carpeta hermana de la villa. El .blend se guarda en la carpeta con el nombre `blend` de tour.json.

Ejes. El plano (tour.json) usa X = este, Z = sur (norte en Z = 0) y la altura aparte.
Blender usa Z hacia arriba, así que acá: Blender X = x, Blender Y = -z, Blender Z = altura.
El norte queda en +Y y no hay espejado. Todas las funciones reciben coordenadas del plano.

Los marcadores PANO_<local> siguen la convención de workers/render-processing/blender/render_panorama.py.
"""

import contextlib
import itertools
import json
import math
import os
import random
import sys

import bmesh
import bpy
import numpy as np
from mathutils import Euler, Matrix, Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from render_comun import marcar_nodos  # noqa: E402

def carpeta_de_la_villa():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    if "--carpeta" not in argv:
        sys.exit("Falta -- --carpeta <carpeta de la villa>")
    return os.path.abspath(argv[argv.index("--carpeta") + 1])


CARPETA = carpeta_de_la_villa()
ASSETS = os.path.normpath(os.path.join(CARPETA, "..", "tour-villa-6-v2", "assets"))
TOUR = json.load(open(os.path.join(CARPETA, "tour.json"), encoding="utf-8"))

ALTO = TOUR["alto"]
ESPESOR = TOUR["espesor"]
MEDIO = ESPESOR / 2
CESPED = TOUR["nivelCesped"]
LOSA = 0.25
LEJOS = 600
NIVELES = TOUR.get("niveles", [{"h": 0.0}])

SOL_AZIMUT = math.radians(55)  # desde el norte hacia el este: media mañana en Argentina
SOL_ELEVACION = math.radians(47.6)
SOL_FUERZA = 5.0
CIELO_FUERZA = 0.2

SUR, ESTE, NORTE, OESTE = 0, 90, 180, 270

MAT = {}
ASSET_COLS = {}
CUADRO = "hanging_picture_frame_01"
LAMINA = itertools.count()
PALETAS = (
    ((0.93, 0.9, 0.84), (0.72, 0.36, 0.24), (0.2, 0.27, 0.33), (0.82, 0.66, 0.38)),
    ((0.9, 0.88, 0.82), (0.38, 0.44, 0.3), (0.76, 0.6, 0.42), (0.16, 0.17, 0.16)),
    ((0.94, 0.92, 0.88), (0.12, 0.22, 0.36), (0.78, 0.42, 0.3), (0.62, 0.68, 0.7)),
    ((0.88, 0.84, 0.76), (0.56, 0.25, 0.2), (0.85, 0.72, 0.5), (0.3, 0.36, 0.34)),
    ((0.92, 0.91, 0.89), (0.15, 0.15, 0.16), (0.7, 0.52, 0.36), (0.5, 0.56, 0.5)),
)


# ───────────── Conversión de ejes ─────────────

def punto(x, z, h=0.0):
    return Vector((x, -z, h))


# ───────────── Materiales ─────────────

def nuevo_material(nombre):
    mat = bpy.data.materials.new(nombre)
    mat.use_nodes = True
    return mat, mat.node_tree.nodes, mat.node_tree.links, mat.node_tree.nodes["Principled BSDF"]


def liso(nombre, color, rugosidad, metal=0.0, capa=0.0, emision=None):
    mat, _, _, bsdf = nuevo_material(nombre)
    bsdf.inputs["Base Color"].default_value = (*color, 1)
    bsdf.inputs["Roughness"].default_value = rugosidad
    bsdf.inputs["Metallic"].default_value = metal
    bsdf.inputs["Coat Weight"].default_value = capa
    if emision:
        bsdf.inputs["Emission Color"].default_value = (*color, 1)
        bsdf.inputs["Emission Strength"].default_value = emision
    MAT[nombre] = mat
    return mat


def imagen(nodes, textura, sufijo, color):
    nodo = nodes.new("ShaderNodeTexImage")
    nodo.image = bpy.data.images.load(os.path.join(ASSETS, "textures", f"{textura}_{sufijo}.jpg"), check_existing=True)
    if not color:
        nodo.image.colorspace_settings.name = "Non-Color"
    return nodo


def pbr(nombre, textura, lado, tinte=None, gris=False, aclarar=0.0, rugosidad=1.0, relieve=1.0):
    """Material con difuso, rugosidad y normal de Poly Haven; `lado` es el tamaño real del mosaico en metros."""
    mat, nodes, links, bsdf = nuevo_material(nombre)
    uv = nodes.new("ShaderNodeTexCoord")
    mapa = nodes.new("ShaderNodeMapping")
    mapa.inputs["Scale"].default_value = (1 / lado, 1 / lado, 1)
    links.new(uv.outputs["UV"], mapa.inputs["Vector"])
    difuso, rug, normal = imagen(nodes, textura, "diff", True), imagen(nodes, textura, "rough", False), imagen(nodes, textura, "nor", False)
    for nodo in (difuso, rug, normal):
        links.new(mapa.outputs["Vector"], nodo.inputs["Vector"])
    salida = difuso.outputs["Color"]
    if gris:
        tono = nodes.new("ShaderNodeHueSaturation")
        tono.inputs["Saturation"].default_value = 0
        links.new(salida, tono.inputs["Color"])
        salida = tono.outputs["Color"]
    if aclarar:
        mezcla = nodes.new("ShaderNodeMix")
        mezcla.data_type = "RGBA"
        mezcla.inputs["Factor"].default_value = aclarar
        mezcla.inputs["B"].default_value = (1, 1, 1, 1)
        links.new(salida, mezcla.inputs["A"])
        salida = mezcla.outputs["Result"]
    if tinte:
        mult = nodes.new("ShaderNodeMix")
        mult.data_type = "RGBA"
        mult.blend_type = "MULTIPLY"
        mult.inputs["Factor"].default_value = 1
        mult.inputs["B"].default_value = (*tinte, 1)
        links.new(salida, mult.inputs["A"])
        salida = mult.outputs["Result"]
    links.new(salida, bsdf.inputs["Base Color"])
    escala = nodes.new("ShaderNodeMath")
    escala.operation = "MULTIPLY"
    escala.use_clamp = True
    escala.inputs[1].default_value = rugosidad
    links.new(rug.outputs["Color"], escala.inputs[0])
    links.new(escala.outputs["Value"], bsdf.inputs["Roughness"])
    mapa_normal = nodes.new("ShaderNodeNormalMap")
    mapa_normal.inputs["Strength"].default_value = relieve
    links.new(normal.outputs["Color"], mapa_normal.inputs["Color"])
    links.new(mapa_normal.outputs["Normal"], bsdf.inputs["Normal"])
    MAT[nombre] = mat
    return mat


def traslucido_a_la_luz(mat, nodes, links, superficie):
    """Deja pasar el sol (rayos de sombra y difusos) como si el vidrio no estuviera: sin cáusticas, sin ruido."""
    camino = nodes.new("ShaderNodeLightPath")
    maximo = nodes.new("ShaderNodeMath")
    maximo.operation = "MAXIMUM"
    links.new(camino.outputs["Is Shadow Ray"], maximo.inputs[0])
    links.new(camino.outputs["Is Diffuse Ray"], maximo.inputs[1])
    transparente = nodes.new("ShaderNodeBsdfTransparent")
    mezcla = nodes.new("ShaderNodeMixShader")
    links.new(maximo.outputs["Value"], mezcla.inputs["Fac"])
    links.new(superficie, mezcla.inputs[1])
    links.new(transparente.outputs["BSDF"], mezcla.inputs[2])
    links.new(mezcla.outputs["Shader"], nodes["Material Output"].inputs["Surface"])
    return transparente


def material_vidrio():
    mat, nodes, links, bsdf = nuevo_material("vidrio")
    nodes.remove(bsdf)
    vidrio = nodes.new("ShaderNodeBsdfGlass")
    vidrio.inputs["IOR"].default_value = 1.45
    vidrio.inputs["Roughness"].default_value = 0
    traslucido_a_la_luz(mat, nodes, links, vidrio.outputs["BSDF"])
    MAT["vidrio"] = mat


def material_agua():
    mat, nodes, links, bsdf = nuevo_material("agua")
    nodes.remove(bsdf)
    agua = nodes.new("ShaderNodeBsdfGlass")
    agua.inputs["IOR"].default_value = 1.33
    agua.inputs["Roughness"].default_value = 0
    ruido = nodes.new("ShaderNodeTexNoise")
    ruido.inputs["Scale"].default_value = 3.5
    ruido.inputs["Detail"].default_value = 3
    relieve = nodes.new("ShaderNodeBump")
    relieve.inputs["Strength"].default_value = 0.12
    relieve.inputs["Distance"].default_value = 0.05
    links.new(ruido.outputs["Fac"], relieve.inputs["Height"])
    links.new(relieve.outputs["Normal"], agua.inputs["Normal"])
    transparente = traslucido_a_la_luz(mat, nodes, links, agua.outputs["BSDF"])
    transparente.inputs["Color"].default_value = (0.75, 0.93, 0.96, 1)
    absorcion = nodes.new("ShaderNodeVolumeAbsorption")
    absorcion.inputs["Color"].default_value = (0.45, 0.85, 0.92, 1)
    absorcion.inputs["Density"].default_value = 0.35
    links.new(absorcion.outputs["Volume"], nodes["Material Output"].inputs["Volume"])
    MAT["agua"] = mat


def material_seto():
    """Follaje recortado procedural: racimos de hojas (Voronoi) con relieve fuerte y variación de verde por zonas."""
    mat, nodes, links, bsdf = nuevo_material("seto")
    coords = nodes.new("ShaderNodeTexCoord")
    hojas = nodes.new("ShaderNodeTexVoronoi")
    hojas.feature = "DISTANCE_TO_EDGE"
    hojas.inputs["Scale"].default_value = 14
    manchas = nodes.new("ShaderNodeTexNoise")
    manchas.inputs["Scale"].default_value = 1.6
    manchas.inputs["Detail"].default_value = 6
    for textura in (hojas, manchas):
        links.new(coords.outputs["Object"], textura.inputs["Vector"])
    verdes = nodes.new("ShaderNodeValToRGB")
    verdes.color_ramp.elements[0].color = (0.035, 0.075, 0.022, 1)
    verdes.color_ramp.elements[1].color = (0.22, 0.34, 0.08, 1)
    links.new(manchas.outputs["Fac"], verdes.inputs["Fac"])
    hueco = nodes.new("ShaderNodeMath")
    hueco.operation = "MINIMUM"
    hueco.inputs[1].default_value = 0.12
    links.new(hojas.outputs["Distance"], hueco.inputs[0])
    sombra = nodes.new("ShaderNodeMix")
    sombra.data_type = "RGBA"
    sombra.blend_type = "MULTIPLY"
    sombra.inputs["B"].default_value = (0.25, 0.3, 0.2, 1)
    invertir = nodes.new("ShaderNodeMapRange")
    invertir.inputs["From Max"].default_value = 0.12
    invertir.inputs["To Min"].default_value = 1
    invertir.inputs["To Max"].default_value = 0
    links.new(hueco.outputs["Value"], invertir.inputs["Value"])
    links.new(invertir.outputs["Result"], sombra.inputs["Factor"])
    links.new(verdes.outputs["Color"], sombra.inputs["A"])
    links.new(sombra.outputs["Result"], bsdf.inputs["Base Color"])
    relieve = nodes.new("ShaderNodeBump")
    relieve.inputs["Strength"].default_value = 0.9
    relieve.inputs["Distance"].default_value = 0.04
    links.new(hueco.outputs["Value"], relieve.inputs["Height"])
    links.new(relieve.outputs["Normal"], bsdf.inputs["Normal"])
    bsdf.inputs["Roughness"].default_value = 0.55
    bsdf.inputs["Subsurface Weight"].default_value = 0.08
    return mat


def material_cortina():
    mat = pbr("cortina", "rough_linen", 0.5, tinte=(0.95, 0.93, 0.88), gris=True, aclarar=0.55)
    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    tras = nodes.new("ShaderNodeBsdfTranslucent")
    tras.inputs["Color"].default_value = (0.9, 0.87, 0.8, 1)
    mezcla = nodes.new("ShaderNodeMixShader")
    mezcla.inputs["Fac"].default_value = 0.35
    links.new(nodes["Principled BSDF"].outputs["BSDF"], mezcla.inputs[1])
    links.new(tras.outputs["BSDF"], mezcla.inputs[2])
    links.new(mezcla.outputs["Shader"], nodes["Material Output"].inputs["Surface"])


def lamina(k):
    """Imagen abstracta generada por código: manchas de borde suave sobre papel, distinta para cada `k`."""
    azar = np.random.default_rng(60 + k)
    papel, *tintas = PALETAS[k % len(PALETAS)]
    ancho, alto = 512, 768
    v, u = np.mgrid[0:alto, 0:ancho] / alto
    pixeles = np.ones((alto, ancho, 3)) * papel
    for n in range(6):
        du, dv = u - azar.uniform(0.12, 0.55), v - azar.uniform(0.15, 0.85)
        radio, angulo = azar.uniform(0.08, 0.26), azar.uniform(0, math.pi)
        distancia = (np.hypot(du, dv) - radio,
                     np.maximum(abs(du) - radio, abs(dv) - radio * azar.uniform(0.3, 1.2)),
                     abs(du * math.cos(angulo) + dv * math.sin(angulo)) - radio * 0.25)[k % 3]
        mancha = np.clip(0.5 - distancia / 0.004, 0, 1)[..., None] * 0.9
        pixeles = pixeles * (1 - mancha) + np.array(tintas[n % len(tintas)]) * mancha
    pixeles += azar.normal(0, 0.012, pixeles.shape)
    img = bpy.data.images.new(f"lamina{k}", ancho, alto)
    img.pixels.foreach_set(np.dstack((np.clip(pixeles, 0, 1), np.ones((alto, ancho)))).astype(np.float32).ravel())
    img.pack()
    return img


def material_vereda():
    """Losetas de hormigón de 60 cm: revoque gris con juntas finas más oscuras."""
    mat = pbr("vereda", "white_plaster_02", 3.0, tinte=(0.66, 0.64, 0.61), gris=True, relieve=0.6)
    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    base = nodes["Principled BSDF"].inputs["Base Color"]
    hormigon = base.links[0].from_socket
    losetas = nodes.new("ShaderNodeTexBrick")
    losetas.offset = 0
    losetas.inputs["Scale"].default_value = 1
    losetas.inputs["Brick Width"].default_value = 0.6
    losetas.inputs["Row Height"].default_value = 0.6
    losetas.inputs["Mortar Size"].default_value = 0.008
    losetas.inputs["Bias"].default_value = 0
    losetas.inputs["Color1"].default_value = (1, 1, 1, 1)
    losetas.inputs["Color2"].default_value = (0.93, 0.92, 0.9, 1)
    losetas.inputs["Mortar"].default_value = (0.5, 0.5, 0.5, 1)
    links.new(nodes["Texture Coordinate"].outputs["UV"], losetas.inputs["Vector"])
    juntas = nodes.new("ShaderNodeMix")
    juntas.data_type = "RGBA"
    juntas.blend_type = "MULTIPLY"
    juntas.inputs["Factor"].default_value = 1
    links.new(hormigon, juntas.inputs["A"])
    links.new(losetas.outputs["Color"], juntas.inputs["B"])
    links.new(juntas.outputs["Result"], base)


def material_lamina(k):
    """La lámina se proyecta sobre el frente del cuadro (ancho = X, alto = Z del objeto), sin depender de sus UV."""
    mat, nodes, links, bsdf = nuevo_material(f"lamina{k}")
    coords, separa, junta = nodes.new("ShaderNodeTexCoord"), nodes.new("ShaderNodeSeparateXYZ"), nodes.new("ShaderNodeCombineXYZ")
    textura = nodes.new("ShaderNodeTexImage")
    textura.image = lamina(k)
    links.new(coords.outputs["Generated"], separa.inputs["Vector"])
    links.new(separa.outputs["X"], junta.inputs["X"])
    links.new(separa.outputs["Z"], junta.inputs["Y"])
    links.new(junta.outputs["Vector"], textura.inputs["Vector"])
    links.new(textura.outputs["Color"], bsdf.inputs["Base Color"])
    bsdf.inputs["Roughness"].default_value = 0.7
    return mat


def crear_materiales():
    pbr("muro", "white_plaster_02", 2.0, tinte=(0.97, 0.95, 0.9), aclarar=0.72, relieve=0.5)
    pbr("madera", "wood_floor", 1.8, tinte=(0.72, 0.63, 0.52), rugosidad=0.9)
    pbr("caliza", "marble_01", 2.4, tinte=(0.74, 0.69, 0.62))
    pbr("deck", "marble_01", 2.4, tinte=(0.8, 0.77, 0.72), rugosidad=1.3)
    pbr("mesada", "marble_01", 2.4, aclarar=0.35, rugosidad=0.6)
    pbr("damero", "floor_tiles_06", 1.6, aclarar=0.2)
    pbr("roble", "oak_veneer_01", 1.2, rugosidad=0.9)
    pbr("lino", "rough_linen", 0.5, tinte=(0.8, 0.74, 0.63), gris=True, aclarar=0.3)
    pbr("lino_blanco", "rough_linen", 0.5, tinte=(0.96, 0.95, 0.92), gris=True, aclarar=0.6)
    pbr("lino_oliva", "rough_linen", 0.5, tinte=(0.5, 0.56, 0.36), gris=True, aclarar=0.3)
    pbr("yute", "rough_linen", 0.25, tinte=(0.7, 0.58, 0.4), gris=True, aclarar=0.2, relieve=2.0)
    pbr("cesped", "leafy_grass", 2.5, tinte=(0.55, 0.95, 0.4))
    pbr("hormigon", "white_plaster_02", 3.0, tinte=(0.6, 0.59, 0.57), gris=True, relieve=0.8)
    pbr("asfalto", "white_plaster_02", 4.0, tinte=(0.09, 0.09, 0.095), gris=True, rugosidad=1.2)
    material_vereda()
    liso("cielorraso", (0.9, 0.9, 0.9), 0.9)
    liso("pintura", (0.88, 0.87, 0.84), 0.5)
    liso("metal_oscuro", (0.03, 0.03, 0.035), 0.4, metal=1)
    liso("acero", (0.62, 0.63, 0.65), 0.28, metal=1)
    liso("cromo", (0.85, 0.85, 0.86), 0.08, metal=1)
    liso("espejo", (0.92, 0.92, 0.92), 0.01, metal=1)
    liso("ceramica", (0.9, 0.9, 0.88), 0.08, capa=0.5)
    liso("vitro", (0.02, 0.02, 0.02), 0.05, capa=1)
    liso("venecita", (0.42, 0.78, 0.86), 0.25)
    liso("zocalo_mueble", (0.05, 0.05, 0.05), 0.6)
    liso("led", (1.0, 0.86, 0.68), 0.5, emision=25)
    liso("libro_terracota", (0.55, 0.22, 0.14), 0.6)
    liso("libro_azul", (0.1, 0.16, 0.24), 0.6)
    liso("libro_crema", (0.8, 0.75, 0.65), 0.6)
    material_vidrio()
    material_agua()
    material_cortina()
    MAT["seto"] = material_seto()


# ───────────── Geometría ─────────────

def uv_en_metros(bm, centro):
    """UV por caras según el eje dominante de la normal, en metros de mundo: las texturas quedan a escala real."""
    capa = bm.loops.layers.uv.verify()
    for cara in bm.faces:
        n = cara.normal
        eje = max(range(3), key=lambda i: abs(n[i]))
        for loop in cara.loops:
            p = loop.vert.co + centro
            loop[capa].uv = {0: (p.y, p.z), 1: (p.x, p.z), 2: (p.x, p.y)}[eje]


def objeto_de_bmesh(nombre, bm, centro, material, suave=False):
    uv_en_metros(bm, centro)
    malla = bpy.data.meshes.new(nombre)
    bm.to_mesh(malla)
    bm.free()
    if suave:
        for cara in malla.polygons:
            cara.use_smooth = True
        malla.set_sharp_from_angle(angle=math.radians(40))
    obj = bpy.data.objects.new(nombre, malla)
    obj.location = centro
    obj.data.materials.append(MAT[material])
    bpy.context.scene.collection.objects.link(obj)
    return obj


def caja(nombre, x0, x1, z0, z1, h0, h1, material, bisel=0.0, giro=None, blanda=False, abierta=False, espesor=0.0):
    """Caja alineada al plano. `giro` son grados (x, y, z) de Blender alrededor de su centro."""
    centro = punto((x0 + x1) / 2, (z0 + z1) / 2, (h0 + h1) / 2)
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1)
    bmesh.ops.scale(bm, vec=(abs(x1 - x0), abs(z1 - z0), abs(h1 - h0)), verts=bm.verts)
    if abierta:
        bmesh.ops.delete(bm, geom=[c for c in bm.faces if c.normal.z > 0.9], context="FACES")
    obj = objeto_de_bmesh(nombre, bm, centro, material, suave=blanda)
    if giro:
        obj.rotation_euler = Euler([math.radians(g) for g in giro])
    if bisel:
        mod = obj.modifiers.new("bisel", "BEVEL")
        mod.width = bisel
        mod.segments = 5 if blanda else 3
        mod.limit_method = "NONE" if abierta else "ANGLE"
    if blanda:
        obj.modifiers.new("suave", "SUBSURF").levels = 2
        obj.modifiers["suave"].render_levels = 2
    if espesor:
        obj.modifiers.new("espesor", "SOLIDIFY").thickness = espesor
    return obj


def cuenco(nombre, x0, x1, z0, z1, h0, h1, material, radio, pared):
    """Bañera o bacha: caja sin tapa, redondeada y con espesor."""
    obj = caja(nombre, x0, x1, z0, z1, h0, h1, material, bisel=radio, blanda=True, abierta=True)
    solido = obj.modifiers.new("espesor", "SOLIDIFY")
    solido.thickness = pared
    solido.offset = -1
    obj.modifiers.move(obj.modifiers.find("espesor"), 1)
    return obj


def cilindro(nombre, x, z, h0, h1, radio, material, giro=None):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=32, radius1=radio, radius2=radio, depth=abs(h1 - h0))
    obj = objeto_de_bmesh(nombre, bm, punto(x, z, (h0 + h1) / 2), material, suave=True)
    if giro:
        obj.rotation_euler = Euler([math.radians(g) for g in giro])
    return obj


def caja_en_muro(nombre, eje, c, a, b, h0, h1, espesor, material, desplazamiento=0.0, bisel=0.0):
    """Caja que corre a lo largo de un muro: `a`..`b` sobre el eje del muro, centrada en `c + desplazamiento`."""
    t0, t1 = c + desplazamiento - espesor / 2, c + desplazamiento + espesor / 2
    if eje == "x":
        return caja(nombre, a, b, t0, t1, h0, h1, material, bisel)
    return caja(nombre, t0, t1, a, b, h0, h1, material, bisel)


# ───────────── Arquitectura ─────────────

def tramos_llenos(muro, solo_piso=False):
    """Partes del muro sin vano (o sin vano que llegue al piso, para zócalos)."""
    pos, tramos = muro["desde"], []
    for vano in sorted(muro["vanos"], key=lambda v: v["a"]):
        if solo_piso and vano["antepecho"] > 0:
            continue
        if vano["a"] > pos:
            tramos.append((pos, vano["a"]))
        pos = vano["b"]
    if muro["hasta"] > pos:
        tramos.append((pos, muro["hasta"]))
    return tramos


def altura_de(elemento):
    return NIVELES[elemento.get("nivel", 0)]["h"]


@contextlib.contextmanager
def elevado(h):
    """Sube `h` metros todo lo que se agrega a la escena dentro del bloque: arma los pisos altos con las mismas funciones."""
    antes = set(bpy.context.scene.collection.objects)
    yield
    for obj in set(bpy.context.scene.collection.objects) - antes:
        obj.location.z += h


def construir_muro(i, muro):
    eje, c = muro["eje"], muro["c"]
    base = (CESPED if not muro.get("nivel") else -0.02) if muro["exterior"] else 0.0
    for a, b in tramos_llenos(muro):
        caja_en_muro(f"muro{i}", eje, c, a, b, base, ALTO, ESPESOR, "muro")
    for vano in muro["vanos"]:
        if vano["antepecho"] > 0:
            caja_en_muro(f"muro{i}_antepecho", eje, c, vano["a"], vano["b"], base, vano["antepecho"], ESPESOR, "muro")
        caja_en_muro(f"muro{i}_dintel", eje, c, vano["a"], vano["b"], vano["dintel"], ALTO, ESPESOR, "muro")
        CARPINTERIAS[vano["tipo"]](i, muro, vano)
    lados = [muro["exterior"]] if muro["exterior"] else [-1, 1]
    for lado in lados:
        for a, b in tramos_llenos(muro, solo_piso=True):
            caja_en_muro(f"zocalo{i}", eje, c, a, b, 0, 0.09, 0.014, "pintura", lado * (MEDIO + 0.007), bisel=0.003)


def marco_vidriado(nombre, eje, c, a, b, h0, h1, fondo=0.07, desplazamiento=0.0, paño_max=1.6):
    perfil = 0.045
    barra = lambda n, a0, b0, g0, g1: caja_en_muro(f"{nombre}_{n}", eje, c, a0, b0, g0, g1, fondo, "metal_oscuro", desplazamiento, 0.003)
    barra("izq", a, a + perfil, h0, h1)
    barra("der", b - perfil, b, h0, h1)
    barra("sup", a + perfil, b - perfil, h1 - perfil, h1)
    barra("inf", a + perfil, b - perfil, h0, h0 + perfil)
    paños = max(1, math.ceil((b - a) / paño_max))
    for k in range(1, paños):
        m = a + (b - a) * k / paños
        barra(f"parteluz{k}", m - perfil / 2, m + perfil / 2, h0 + perfil, h1 - perfil)
    caja_en_muro(f"{nombre}_vidrio", eje, c, a + perfil / 2, b - perfil / 2, h0 + perfil / 2, h1 - perfil / 2, 0.008, "vidrio", desplazamiento)


def ventana(i, muro, vano):
    marco_vidriado(f"ventana{i}_{vano['a']}", muro["eje"], muro["c"], vano["a"], vano["b"], vano["antepecho"], vano["dintel"])
    if vano["antepecho"] > 0:
        caja_en_muro(f"alfeizar{i}", muro["eje"], muro["c"], vano["a"], vano["b"], vano["antepecho"] - 0.02, vano["antepecho"] + 0.004,
                     ESPESOR + 0.04, "mesada", bisel=0.004)


def corrediza(i, muro, vano):
    """Puerta-ventana abierta: las dos hojas quedan apiladas sobre la mitad oeste y la mitad este queda libre."""
    eje, c, a, b = muro["eje"], muro["c"], vano["a"], vano["b"]
    medio = (a + b) / 2
    for n, a0, b0 in (("izq", a, a + 0.03), ("der", b - 0.03, b)):
        caja_en_muro(f"corrediza_{n}", eje, c, a0, b0, 0, vano["dintel"], 0.11, "metal_oscuro")
    caja_en_muro("corrediza_sup", eje, c, a, b, vano["dintel"] - 0.03, vano["dintel"], 0.11, "metal_oscuro")
    caja_en_muro("corrediza_guia", eje, c, a, b, 0, 0.012, 0.11, "metal_oscuro")
    for desplazamiento, corrimiento in ((-0.025, 0.0), (0.025, 0.05)):
        marco_vidriado(f"corrediza_hoja{desplazamiento}", eje, c, a + 0.03 + corrimiento, medio + 0.03 + corrimiento, 0.012,
                       vano["dintel"] - 0.03, fondo=0.04, desplazamiento=desplazamiento)


def puerta(i, muro, vano):
    """Marco de roble y hoja abierta a 90°, apoyada del lado de la bisagra hacia donde indica `hoja.hacia`."""
    eje, c, a, b, dintel, hoja = muro["eje"], muro["c"], vano["a"], vano["b"], vano["dintel"], vano["hoja"]
    for n, a0, b0, h0, h1 in (("izq", a, a + 0.03, 0, dintel), ("der", b - 0.03, b, 0, dintel), ("sup", a + 0.03, b - 0.03, dintel - 0.03, dintel)):
        caja_en_muro(f"puerta{i}_marco_{n}", eje, c, a0, b0, h0, h1, ESPESOR + 0.02, "roble", bisel=0.003)
    en_a = abs(hoja["bisagra"] - a) < 1e-6
    e0, e1 = (a + 0.03, a + 0.07) if en_a else (b - 0.07, b - 0.03)
    ancho = b - a - 0.07
    t0 = c + hoja["hacia"] * MEDIO
    t1 = t0 + hoja["hacia"] * ancho
    manija = t1 - hoja["hacia"] * 0.08
    args_hoja = (e0, e1, min(t0, t1), max(t0, t1)) if eje == "x" else (min(t0, t1), max(t0, t1), e0, e1)
    caja(f"puerta{i}_hoja", *args_hoja, 0.01, dintel - 0.035, "roble", bisel=0.003)
    for lado in (e0 - 0.035, e1 + 0.035):
        m = (lado - 0.012, lado + 0.012, manija - 0.06, manija + 0.06) if eje == "x" else (manija - 0.06, manija + 0.06, lado - 0.012, lado + 0.012)
        caja(f"puerta{i}_manija", *m, 1.0, 1.02, "cromo", bisel=0.004)
        eje_manija = (min(lado, (e0 + e1) / 2), max(lado, (e0 + e1) / 2), manija - 0.01, manija + 0.01)
        if eje != "x":
            eje_manija = (manija - 0.01, manija + 0.01, min(lado, (e0 + e1) / 2), max(lado, (e0 + e1) / 2))
        caja(f"puerta{i}_eje", *eje_manija, 1.0, 1.02, "cromo")


def paso(i, muro, vano):
    pass


CARPINTERIAS = {"ventana": ventana, "corrediza": corrediza, "puerta": puerta, "paso": paso}


def contorno_de_la_casa():
    """Ejes extremos de los muros exteriores de planta baja: (oeste, este, norte, sur)."""
    bajos = [m for m in TOUR["muros"] if not m.get("nivel")]
    xs = [m["c"] for m in bajos if m["eje"] == "z"]
    zs = [m["c"] for m in bajos if m["eje"] == "x"]
    return min(xs), max(xs), min(zs), max(zs)


def techar(nombre, x0, x1, z0, z1):
    caja(f"losa{nombre}", x0, x1, z0, z1, ALTO + 0.02, ALTO + LOSA, "muro")
    caja(f"cielorraso{nombre}", x0 + 0.01, x1 - 0.01, z0 + 0.01, z1 - 0.01, ALTO, ALTO + 0.02, "cielorraso")


def construir_casa():
    for i, muro in enumerate(TOUR["muros"]):
        with elevado(altura_de(muro)):
            construir_muro(i, muro)
    o, e, n, s = contorno_de_la_casa()
    caja("platea", o - MEDIO + 0.01, e + MEDIO - 0.01, n - MEDIO + 0.01, s + MEDIO - 0.01, CESPED, -0.02, "muro")
    if "techos" not in TOUR:
        caja("losa", o - MEDIO, e + MEDIO, n - MEDIO, s + MEDIO, ALTO + 0.02, ALTO + LOSA, "muro")
        caja("cielorraso", o - MEDIO + 0.01, e + MEDIO - 0.01, n - MEDIO + 0.01, s + MEDIO - 0.01, ALTO, ALTO + 0.02, "cielorraso")
    for k, techo in enumerate(TOUR.get("techos", [])):
        with elevado(altura_de(techo)):
            for j, rect in enumerate(techo["rects"]):
                techar(f"{k}_{j}", *rect)
    for local in TOUR["locales"]:
        with elevado(altura_de(local)):
            if "piso" in local:
                caja(f"piso_{local['id']}", *local["rect"], -0.02, 0, local["piso"])
            xs, zs = local.get("spots", ((), ()))
            for x in xs:
                for z in zs:
                    spot_embutido(f"spot_{local['id']}", x, z)


def luz_calida(nombre, tipo, x, z, h, potencia):
    luz = bpy.data.lights.new(nombre, tipo)
    luz.energy = potencia
    luz.color = (1.0, 0.9, 0.78)
    luz.shadow_soft_size = 0.04
    obj = bpy.data.objects.new(nombre, luz)
    obj.location = punto(x, z, h)
    bpy.context.scene.collection.objects.link(obj)
    return luz


def spot_embutido(nombre, x, z):
    cilindro(nombre + "_aro", x, z, ALTO - 0.006, ALTO, 0.055, "pintura")
    cilindro(nombre + "_led", x, z, ALTO - 0.009, ALTO - 0.005, 0.04, "led")
    luz = luz_calida(nombre, "SPOT", x, z, ALTO - 0.02, 120)
    luz.spot_size = math.radians(115)
    luz.spot_blend = 0.7


# ───────────── Muebles ─────────────

def coleccion_de_asset(nombre, variante=None):
    """Importa el glTF una vez por `variante`; en los cuadros la variante es el número de lámina."""
    clave = (nombre, variante)
    if clave not in ASSET_COLS:
        antes = set(bpy.data.objects)
        bpy.ops.import_scene.gltf(filepath=os.path.join(ASSETS, "models", nombre, f"{nombre}.gltf"))
        col = bpy.data.collections.new(f"ASSET_{nombre}_{variante}")
        for obj in set(bpy.data.objects) - antes:
            for usada in obj.users_collection:
                usada.objects.unlink(obj)
            col.objects.link(obj)
            for ranura in obj.material_slots if nombre == CUADRO else ():
                if "glass" in ranura.material.name:
                    ranura.material = MAT["vidrio"]
                elif "artwork" in ranura.material.name:
                    ranura.material = material_lamina(variante)
        ASSET_COLS[clave] = col
    return ASSET_COLS[clave]


def mueble(asset, x, z, mira=SUR, h=0.0, escala=1.0, variante=None):
    """Instancia un glTF de Poly Haven. Su frente (+Z del glTF) mira al sur con mira = 0; 90 = este, 180 = norte, 270 = oeste."""
    obj = bpy.data.objects.new(f"{asset}_{x}_{z}", None)
    obj.instance_type = "COLLECTION"
    obj.instance_collection = coleccion_de_asset(asset, variante)
    obj.location = punto(x, z, h)
    obj.rotation_euler = (0, 0, math.radians(mira))
    obj.scale = (escala, escala, escala)
    bpy.context.scene.collection.objects.link(obj)
    return obj


def cuadro(x, z, mira, h=1.6, escala=1.0):
    mueble(CUADRO, x, z, mira, h, escala, variante=next(LAMINA))


def libros(nombre, x, z, h, giro=0):
    for k, tapa in enumerate(("libro_azul", "libro_crema", "libro_terracota")):
        mitad = 0.11 - 0.012 * k
        caja(f"{nombre}{k}", x - mitad, x + mitad, z - mitad * 1.35, z + mitad * 1.35, h + 0.032 * k, h + 0.032 * k + 0.03, tapa,
             bisel=0.002, giro=(0, 0, giro + 9 * k))


def lampara_de_pie(nombre, x, z):
    cilindro(nombre + "_base", x, z, 0, 0.025, 0.15, "metal_oscuro")
    cilindro(nombre + "_pie", x, z, 0.025, 1.36, 0.011, "metal_oscuro")
    cilindro(nombre + "_pantalla", x, z, 1.33, 1.68, 0.2, "cortina")
    luz_calida(nombre, "POINT", x, z, 1.5, 150)


def cortina(nombre, eje, t, a, b, h0=0.02, h1=2.62):
    """Paño de lino fruncido: cinta ondulada a lo largo de `a`..`b`, a distancia `t` sobre el otro eje."""
    pasos = max(8, int((b - a) * 70))
    bm = bmesh.new()
    columnas = []
    for k in range(pasos + 1):
        u = a + (b - a) * k / pasos
        onda = 0.035 * math.sin(u * 2 * math.pi / 0.13) + 0.012 * math.sin(u * 2 * math.pi / 0.047)
        x, z = (u, t + onda) if eje == "x" else (t + onda, u)
        columnas.append((bm.verts.new(punto(x, z, h0)), bm.verts.new(punto(x, z, h1))))
    for (a0, a1), (b0, b1) in zip(columnas, columnas[1:]):
        bm.faces.new((a0, b0, b1, a1))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    objeto_de_bmesh(nombre, bm, Vector((0, 0, 0)), "cortina", suave=True)


def barral(nombre, eje, t, a, b, h=2.64):
    args = (a, b, t - 0.012, t + 0.012) if eje == "x" else (t - 0.012, t + 0.012, a, b)
    caja(nombre, *args, h - 0.012, h + 0.012, "metal_oscuro", bisel=0.008)


def cortinas(nombre, eje, t, a, b, vuelo=0.75):
    barral(nombre + "_barral", eje, t, a - 0.5, b + 0.5)
    cortina(nombre + "_1", eje, t, a - 0.45, a - 0.45 + vuelo)
    cortina(nombre + "_2", eje, t, b + 0.45 - vuelo, b + 0.45)


def mesa(nombre, x0, x1, z0, z1, alto, material="roble"):
    caja(nombre + "_tapa", x0, x1, z0, z1, alto - 0.04, alto, material, bisel=0.006)
    for x in (x0 + 0.08, x1 - 0.15):
        for z in (z0 + 0.08, z1 - 0.15):
            caja(nombre + "_pata", x, x + 0.07, z, z + 0.07, 0, alto - 0.04, material, bisel=0.004)


def modulos_bajos(nombre, x0, x1, z_fondo, z_frente, alto, hueco=None, frente_sur=True):
    """Bajo mesada de roble en módulos de ~0,6 m con juntas, zócalo retirado y frentes lisos. `hueco` = (x0, x1) de la bacha."""
    signo = 1 if frente_sur else -1
    caja(nombre + "_zocalo", x0 + 0.01, x1 - 0.01, z_fondo, z_frente - signo * 0.06, 0, 0.1, "zocalo_mueble")
    cantidad = max(1, round((x1 - x0) / 0.6))
    ancho = (x1 - x0) / cantidad
    for k in range(cantidad):
        a, b = x0 + k * ancho, x0 + (k + 1) * ancho
        bajo_bacha = hueco and a < hueco[1] and b > hueco[0]
        caja(f"{nombre}_cuerpo{k}", a, b, z_fondo, z_frente - signo * 0.02, 0.1, 0.62 if bajo_bacha else alto, "roble")
        caja(f"{nombre}_frente{k}", a + 0.002, b - 0.002, z_frente - signo * 0.02, z_frente, 0.105, alto - 0.004, "roble", bisel=0.002)


def griferia(nombre, x, z, h, largo, hacia_z):
    cilindro(nombre + "_cuerpo", x, z, h, h + 0.3, 0.012, "cromo")
    args = (x - 0.01, x + 0.01, min(z, z + hacia_z * largo), max(z, z + hacia_z * largo))
    caja(nombre + "_pico", *args, h + 0.28, h + 0.3, "cromo", bisel=0.006)


def reposera(nombre, x0, z0):
    x1, largo = x0 + 0.68, 1.95
    caja(nombre + "_bastidor", x0, x1, z0, z0 + largo, 0.22, 0.28, "roble", bisel=0.005)
    for z in (z0 + 0.1, z0 + largo - 0.16):
        for x in (x0 + 0.03, x1 - 0.09):
            caja(nombre + "_pata", x, x + 0.06, z, z + 0.06, 0, 0.22, "roble")
    caja(nombre + "_colchoneta", x0 + 0.03, x1 - 0.03, z0 + 0.62, z0 + largo - 0.02, 0.28, 0.36, "lino_blanco", bisel=0.03, blanda=True)
    caja(nombre + "_respaldo", x0 + 0.03, x1 - 0.03, z0 - 0.02, z0 + 0.66, 0.42, 0.5, "lino_blanco", bisel=0.03, blanda=True, giro=(-32, 0, 0))


def arbol(nombre, x, z, alto=6.0, copa=2.4, h=CESPED):
    """Árbol de vereda: tronco y copa de follaje abultada."""
    cilindro(nombre + "_tronco", x, z, h, h + alto * 0.55, 0.13, "roble")
    abultar(caja(nombre + "_copa", x - copa / 2, x + copa / 2, z - copa / 2, z + copa / 2, h + alto * 0.45, h + alto, "seto", bisel=copa / 3))


AMOBLADORES = {f.__name__: f for f in (mueble, cuadro, caja, mesa, cilindro, cuenco, libros, lampara_de_pie, cortinas,
                                       modulos_bajos, griferia, reposera, arbol)}


def grupos_de_muebles(copiables):
    """Un grupo de `muebles` es una lista de entradas o {"nivel", "copiar", "items"}; los que no se copian van al final."""
    for grupo in TOUR["muebles"].values():
        grupo = grupo if isinstance(grupo, dict) else {"items": grupo}
        if grupo.get("copiar", True) == copiables:
            yield grupo


def amoblar(copiables=True):
    """Cada entrada de `muebles` en tour.json es [función, *argumentos posicionales, {argumentos con nombre}]."""
    for grupo in grupos_de_muebles(copiables):
        with elevado(altura_de(grupo)):
            for funcion, *args in grupo["items"]:
                kwargs = args.pop() if args and isinstance(args[-1], dict) else {}
                AMOBLADORES[funcion](*args, **kwargs)


def copiar_unidad():
    """Repite lo construido hasta acá (casa y muebles) por cada `copias`: x' = sx·x + dx, z' = sz·z + dz, h' = h + dh."""
    unidad = list(bpy.context.scene.collection.objects)
    for k, copia in enumerate(TOUR.get("copias", [])):
        sx, sz = copia.get("sx", 1), copia.get("sz", 1)
        marco = bpy.data.objects.new(f"copia{k}", None)
        marco.matrix_world = Matrix(((sx, 0, 0, copia.get("dx", 0)), (0, sz, 0, -copia.get("dz", 0)), (0, 0, 1, copia.get("dh", 0)), (0, 0, 0, 1)))
        bpy.context.scene.collection.objects.link(marco)
        for obj in unidad:
            doble = obj.copy()
            bpy.context.scene.collection.objects.link(doble)
            doble.parent = marco


# ───────────── Exterior ─────────────

def construir_exterior():
    for k, rect in enumerate(TOUR.get("deck", [])):
        caja(f"deck{k}", *rect, CESPED, 0, "deck")
    if "piscina" in TOUR:
        construir_piscina(*TOUR["piscina"])
    else:
        caja("cesped", -LEJOS, LEJOS, -LEJOS, LEJOS, CESPED - 0.3, CESPED, "cesped")
    lote = dict(zip(("o", "e", "n", "s"), TOUR["lote"]))
    if TOUR.get("medianeras", True):
        alto_medianera = 2.3
        caja("medianera_n", lote["o"], lote["e"], lote["n"] - 0.2, lote["n"], CESPED, alto_medianera, "muro")
        caja("medianera_s", lote["o"], lote["e"], lote["s"], lote["s"] + 0.2, CESPED, alto_medianera, "muro")
        caja("medianera_o", lote["o"] - 0.2, lote["o"], lote["n"], lote["s"], CESPED, alto_medianera, "muro")
        caja("medianera_e", lote["e"], lote["e"] + 0.2, lote["n"], lote["s"], CESPED, alto_medianera, "muro")
    plantar(lote)


def construir_piscina(x0, x1, z0, z1):
    fondo = -1.4
    for n, rect in (("o", (-LEJOS, x0, -LEJOS, LEJOS)), ("e", (x1, LEJOS, -LEJOS, LEJOS)), ("n", (x0, x1, -LEJOS, z0)), ("s", (x0, x1, z1, LEJOS))):
        caja(f"cesped_{n}", *rect, CESPED - 0.3, CESPED, "cesped")
    caja("pileta_fondo", x0 - 0.2, x1 + 0.2, z0 - 0.2, z1 + 0.2, fondo - 0.2, fondo, "venecita")
    for n, rect in (("o", (x0 - 0.2, x0, z0, z1)), ("e", (x1, x1 + 0.2, z0, z1)), ("n", (x0 - 0.2, x1 + 0.2, z0 - 0.2, z0)), ("s", (x0 - 0.2, x1 + 0.2, z1, z1 + 0.2))):
        caja(f"pileta_{n}", *rect, fondo, CESPED - 0.001, "venecita")
    for n, rect in (("o", (x0, x0 + 0.01, z0, z1)), ("e", (x1 - 0.01, x1, z0, z1)), ("n", (x0, x1, z0, z0 + 0.01)), ("s", (x0, x1, z1 - 0.01, z1))):
        caja(f"pileta_borde_{n}", *rect, CESPED, -0.03, "venecita")
    caja("agua", x0 + 0.011, x1 - 0.011, z0 + 0.011, z1 - 0.011, fondo + 0.001, -0.09, "agua")


def abultar(obj):
    """Silueta irregular de seto podado: subdivide la caja y la empuja con ruido."""
    obj.modifiers.new("malla", "SUBSURF").subdivision_type = "SIMPLE"
    obj.modifiers["malla"].levels = obj.modifiers["malla"].render_levels = 6
    ruido = bpy.data.textures.get("bultos_seto") or bpy.data.textures.new("bultos_seto", "CLOUDS")
    ruido.noise_scale = 0.45
    ruido.noise_depth = 3
    empuje = obj.modifiers.new("bultos", "DISPLACE")
    empuje.texture = ruido
    empuje.texture_coords = "GLOBAL"
    empuje.strength = 0.24
    empuje.mid_level = 0.5
    return obj


def plantar(lote):
    """Seto recortado contra las cuatro medianeras, arbustos sueltos por delante y matas de hoja ancha en el césped."""
    azar = random.Random(6)
    fondo, alto_seto, maceta = 0.8, 2.45, 0.5
    if TOUR.get("setos", True):
        plantar_setos(lote, azar, fondo, alto_seto)
    for x, z in TOUR.get("matas", []):
        for _ in range(5):
            escala = azar.uniform(1.3, 2.2)
            mueble("potted_plant_01", x + azar.uniform(-1.3, 1.3), z + azar.uniform(-0.7, 0.7), azar.uniform(0, 360),
                   h=CESPED - maceta * escala, escala=escala)


def plantar_setos(lote, azar, fondo, alto_seto):
    setos = {"s": (lote["o"], lote["e"], lote["s"] - fondo, lote["s"]), "n": (lote["o"], lote["e"], lote["n"], lote["n"] + fondo),
             "e": (lote["e"] - fondo, lote["e"], lote["n"], lote["s"]), "o": (lote["o"], lote["o"] + fondo, lote["n"], lote["s"])}
    for lado, rect in setos.items():
        abultar(caja(f"seto_{lado}", *rect, CESPED, alto_seto, "seto", bisel=0.12))

    def fila(eje, fijo, desde, hasta, mira):
        u = desde
        while u < hasta:
            t = fijo + azar.uniform(-0.25, 0.25)
            mueble("shrub_02", *((u, t) if eje == "x" else (t, u)), mira + azar.uniform(-40, 40), h=CESPED, escala=azar.uniform(0.9, 1.7))
            u += azar.uniform(2.2, 3.6)

    fila("x", lote["s"] - 1.6, lote["o"] + 2, lote["e"] - 2, SUR)
    fila("x", lote["n"] + 1.6, lote["o"] + 2, lote["e"] - 2, NORTE)
    fila("z", lote["e"] - 1.6, lote["n"] + 3, lote["s"] - 3, ESTE)
    fila("z", lote["o"] + 1.6, lote["n"] + 3, lote["s"] - 3, OESTE)


# ───────────── Luz, cámaras y render ─────────────

def agregar_nubes(nodes, links, color_cielo):
    """Cúmulos sueltos proyectados sobre un plano alto: se achican hacia el horizonte y toman el brillo del cielo."""
    direccion = nodes.new("ShaderNodeTexCoord")
    ejes = nodes.new("ShaderNodeSeparateXYZ")
    links.new(direccion.outputs["Generated"], ejes.inputs["Vector"])
    altura = nodes.new("ShaderNodeMath")
    altura.operation = "MAXIMUM"
    altura.inputs[1].default_value = 0.03
    links.new(ejes.outputs["Z"], altura.inputs[0])
    plano = nodes.new("ShaderNodeVectorMath")
    plano.operation = "DIVIDE"
    links.new(direccion.outputs["Generated"], plano.inputs[0])
    links.new(altura.outputs["Value"], plano.inputs[1])
    forma = nodes.new("ShaderNodeTexNoise")
    forma.inputs["Scale"].default_value = 0.7
    forma.inputs["Detail"].default_value = 8
    forma.inputs["Roughness"].default_value = 0.6
    links.new(plano.outputs["Vector"], forma.inputs["Vector"])
    cobertura = nodes.new("ShaderNodeMapRange")
    cobertura.inputs["From Min"].default_value = 0.52
    cobertura.inputs["From Max"].default_value = 0.68
    links.new(forma.outputs["Fac"], cobertura.inputs["Value"])
    horizonte = nodes.new("ShaderNodeMapRange")
    horizonte.inputs["From Min"].default_value = 0.03
    horizonte.inputs["From Max"].default_value = 0.22
    links.new(ejes.outputs["Z"], horizonte.inputs["Value"])
    mascara = nodes.new("ShaderNodeMath")
    mascara.operation = "MULTIPLY"
    links.new(cobertura.outputs["Result"], mascara.inputs[0])
    links.new(horizonte.outputs["Result"], mascara.inputs[1])
    brillo = nodes.new("ShaderNodeRGBToBW")
    links.new(color_cielo, brillo.inputs["Color"])
    blanco = nodes.new("ShaderNodeMix")
    blanco.data_type = "RGBA"
    blanco.blend_type = "MULTIPLY"
    blanco.inputs["Factor"].default_value = 1
    blanco.inputs["B"].default_value = (2.6, 2.5, 2.35, 1)
    links.new(brillo.outputs["Val"], blanco.inputs["A"])
    mezcla = nodes.new("ShaderNodeMix")
    mezcla.data_type = "RGBA"
    links.new(mascara.outputs["Value"], mezcla.inputs["Factor"])
    links.new(color_cielo, mezcla.inputs["A"])
    links.new(blanco.outputs["Result"], mezcla.inputs["B"])
    return mezcla.outputs["Result"]


def sin_suelo_negro(nodes, links):
    """El cielo Nishita es negro bajo el horizonte: debajo repite la bruma del horizonte."""
    direccion = nodes.new("ShaderNodeTexCoord")
    ejes = nodes.new("ShaderNodeSeparateXYZ")
    links.new(direccion.outputs["Generated"], ejes.inputs["Vector"])
    altura = nodes.new("ShaderNodeMath")
    altura.operation = "MAXIMUM"
    altura.inputs[1].default_value = 0.02
    links.new(ejes.outputs["Z"], altura.inputs[0])
    vector = nodes.new("ShaderNodeCombineXYZ")
    links.new(ejes.outputs["X"], vector.inputs["X"])
    links.new(ejes.outputs["Y"], vector.inputs["Y"])
    links.new(altura.outputs["Value"], vector.inputs["Z"])
    unitario = nodes.new("ShaderNodeVectorMath")
    unitario.operation = "NORMALIZE"
    links.new(vector.outputs["Vector"], unitario.inputs[0])
    return unitario.outputs["Vector"]


def iluminar(escena):
    """Cielo procedural despejado y lámpara de sol en la misma dirección: media mañana."""
    mundo = bpy.data.worlds.new("cielo")
    mundo.use_nodes = True
    nodes, links = mundo.node_tree.nodes, mundo.node_tree.links
    cielo = nodes.new("ShaderNodeTexSky")
    cielo.sky_type = "NISHITA"
    cielo.sun_disc = False
    cielo.sun_elevation = SOL_ELEVACION
    cielo.sun_rotation = SOL_AZIMUT
    links.new(sin_suelo_negro(nodes, links), cielo.inputs["Vector"])
    links.new(agregar_nubes(nodes, links, cielo.outputs["Color"]), nodes["Background"].inputs["Color"])
    nodes["Background"].inputs["Strength"].default_value = CIELO_FUERZA
    escena.world = mundo

    acimut = math.pi / 2 - SOL_AZIMUT  # ángulo en el plano XY de Blender (norte = +Y)
    hacia_el_sol = Vector((math.cos(acimut) * math.cos(SOL_ELEVACION), math.sin(acimut) * math.cos(SOL_ELEVACION), math.sin(SOL_ELEVACION)))
    sol = bpy.data.lights.new("sol", "SUN")
    sol.energy = SOL_FUERZA
    sol.angle = math.radians(1.2)
    sol.color = (1.0, 0.95, 0.88)
    obj = bpy.data.objects.new("sol", sol)
    obj.rotation_euler = hacia_el_sol.to_track_quat("Z", "Y").to_euler()
    escena.collection.objects.link(obj)


def marcar_camaras(escena):
    marcar_nodos(escena, TOUR)
    datos = bpy.data.cameras.new("pano")
    datos.type = "PANO"
    datos.panorama_type = "EQUIRECTANGULAR"
    datos.clip_start = 0.02
    datos.clip_end = 2 * LEJOS
    camara = bpy.data.objects.new("pano", datos)
    camara.rotation_euler = (math.radians(90), 0, 0)  # el centro del panorama mira al norte (+Y)
    escena.collection.objects.link(camara)
    escena.camera = camara


def configurar_render(escena):
    escena.render.engine = "CYCLES"
    ciclos = escena.cycles
    ciclos.use_adaptive_sampling = True
    ciclos.adaptive_threshold = 0.015
    ciclos.use_denoising = True
    ciclos.denoiser = "OPTIX"
    ciclos.denoising_input_passes = "RGB_ALBEDO_NORMAL"
    ciclos.max_bounces = 12
    ciclos.diffuse_bounces = 6
    ciclos.glossy_bounces = 6
    ciclos.transmission_bounces = 12
    ciclos.transparent_max_bounces = 16
    ciclos.volume_bounces = 0
    ciclos.caustics_reflective = False
    ciclos.caustics_refractive = False
    ciclos.sample_clamp_indirect = 8
    escena.view_settings.view_transform = "AgX"
    escena.view_settings.look = "AgX - Medium High Contrast"
    escena.render.image_settings.file_format = "JPEG"
    escena.render.image_settings.quality = 93


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    escena = bpy.context.scene
    crear_materiales()
    construir_casa()
    amoblar()
    copiar_unidad()
    amoblar(copiables=False)
    construir_exterior()
    iluminar(escena)
    marcar_camaras(escena)
    configurar_render(escena)
    bpy.ops.file.pack_all()
    bpy.context.preferences.filepaths.save_version = 0
    destino = os.path.join(CARPETA, f"{TOUR['blend']}.blend")
    bpy.ops.wm.save_as_mainfile(filepath=destino)
    print(f"ESCENA {destino} guardada con {len(escena.objects)} objetos")


main()
