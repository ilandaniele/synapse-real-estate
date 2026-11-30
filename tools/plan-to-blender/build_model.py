"""Raises the extracted plan into a Blender scene: walls, lintels, slabs, 360 markers and a camera route.

    blender -b -P build_model.py -- <plan.json> <out_dir> [--route ruta-camara.json] [--stills] [--video]

Writes model.blend (to adjust the route by hand), model.glb (PANO_* markers for the render worker),
and optionally the stop stills (first/last frames for a guide-video model) and a low-res guide video.
"""

import json
import math
import os
import re
import sys

import bpy

sys.path.append(os.path.dirname(os.path.abspath(__file__)))
from geometry import convex_hull  # noqa: E402
from route import drawn_route  # noqa: E402

SLAB_M = 0.15
FLOOR_FINISH_M = 0.02
LINTEL_FROM_M = 2.05
EYE_HEIGHT_M = 1.5
FPS = 24
WALK_SPEED_MS = 0.8
HOLD_FRAMES = 48
TURN_FRAMES = 24
STILL_EXPOSURE = 1.5
STILL_SAMPLES = 64
MATERIALS = {
    "hormigon-visto": ((0.56, 0.55, 0.52), 0.85),
    "pino-claro": ((0.80, 0.64, 0.44), 0.55),
    "lino-blanco": ((0.93, 0.91, 0.86), 0.9),
}


def slug(text):
    return re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-")


def make_material(name, color, roughness):
    material = bpy.data.materials.new(name)
    material.use_nodes = True
    bsdf = material.node_tree.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = (*color, 1.0)
    bsdf.inputs["Roughness"].default_value = roughness
    return material


def prism(name, loops, z0, z1, material):
    """Extrudes closed 2D loops between two heights; inner loops become holes."""
    curve = bpy.data.curves.new(name, "CURVE")
    curve.dimensions = "2D"
    curve.fill_mode = "BOTH"
    curve.extrude = (z1 - z0) / 2
    for loop in loops:
        spline = curve.splines.new("POLY")
        spline.points.add(len(loop) - 1)
        for point, (x, y) in zip(spline.points, loop):
            point.co = (x, y, 0.0, 1.0)
        spline.use_cyclic_u = True
    shape = bpy.data.objects.new(name, curve)
    shape.location.z = (z0 + z1) / 2
    bpy.context.scene.collection.objects.link(shape)
    mesh = bpy.data.meshes.new_from_object(shape.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    bpy.data.objects.remove(shape)
    bpy.data.curves.remove(curve)
    mesh.materials.append(material)
    obj = bpy.data.objects.new(name, mesh)
    obj.location.z = (z0 + z1) / 2
    bpy.context.scene.collection.objects.link(obj)
    return obj


def build_level(level, materials):
    hull = convex_hull([p for loop in level["walls"] for p in map(tuple, loop)])
    for elevation in level["elevations"]:
        tag = f"{level['name']} {elevation:+.2f}"
        top = elevation + level["height"] - SLAB_M
        prism(f"{tag} losa", [hull], elevation - SLAB_M, elevation - FLOOR_FINISH_M, materials["lino-blanco"])
        prism(f"{tag} piso", [hull], elevation - FLOOR_FINISH_M, elevation, materials["pino-claro"])
        prism(f"{tag} muros", level["walls"], elevation, top, materials["hormigon-visto"])
        if level["openings"]:
            prism(f"{tag} dinteles", level["openings"], elevation + LINTEL_FROM_M, top, materials["hormigon-visto"])
    return hull


def add_roof(level, hull, materials):
    top = level["elevations"][-1] + level["height"]
    prism(f"{level['name']} azotea", [hull], top - SLAB_M, top, materials["lino-blanco"])


def add_markers(level):
    elevation = level["elevations"][0]
    for room in level["rooms"]:
        marker = bpy.data.objects.new(f"PANO_{slug(level['name'])}_{room['id']}_{slug(room['name'])}", None)
        marker.location = (*room["position"], elevation + EYE_HEIGHT_M)
        marker.rotation_euler.z = room["yaw"]
        bpy.context.scene.collection.objects.link(marker)


def add_daylight(scene):
    sun = bpy.data.objects.new("sol", bpy.data.lights.new("sol", "SUN"))
    sun.data.energy = 4.0
    sun.data.angle = math.radians(8)
    sun.rotation_euler = (math.radians(50), 0.0, math.radians(140))
    scene.collection.objects.link(sun)
    world = bpy.data.worlds.new("cielo")
    world.use_nodes = True
    background = world.node_tree.nodes["Background"]
    background.inputs["Color"].default_value = (0.78, 0.86, 1.0, 1.0)
    background.inputs["Strength"].default_value = 0.5
    scene.world = world


def add_route_curve(points, z):
    curve = bpy.data.curves.new("RUTA_CAMARA", "CURVE")
    curve.dimensions = "3D"
    spline = curve.splines.new("POLY")
    spline.points.add(len(points) - 1)
    for point, (x, y) in zip(spline.points, points):
        point.co = (x, y, z, 1.0)
    bpy.context.scene.collection.objects.link(bpy.data.objects.new("RUTA_CAMARA", curve))


def heading(a, b):
    return math.atan2(b[1] - a[1], b[0] - a[0]) - math.pi / 2


def unwrap(angle, previous):
    while angle - previous > math.pi:
        angle -= 2 * math.pi
    while angle - previous < -math.pi:
        angle += 2 * math.pi
    return angle


def key_camera(camera, frame, point, z, yaw):
    camera.location = (*point, z)
    camera.rotation_euler = (math.radians(90), 0.0, yaw)
    camera.keyframe_insert("location", frame=frame)
    camera.keyframe_insert("rotation_euler", frame=frame)


def add_route_camera(scene, level, route):
    """Walks the route at a steady pace; in each room it turns to the most open view, pauses, then pans to the exit."""
    z = level["elevations"][0] + EYE_HEIGHT_M
    camera = bpy.data.objects.new("camara-recorrido", bpy.data.cameras.new("camara-recorrido"))
    camera.data.lens = 18
    scene.collection.objects.link(camera)
    scene.camera = camera
    views = {room["id"]: room["yaw"] for room in level["rooms"]}
    starts = [segment[0] for segment in route["segments"]] + [route["segments"][-1][-1]]
    frame, yaw, stops = 1, views[route["stops"][0]], []
    for index, (room, point) in enumerate(zip(route["stops"], starts)):
        frame += TURN_FRAMES if index else 0
        yaw = unwrap(views[room], yaw)
        key_camera(camera, frame, point, z, yaw)
        stops.append(frame)
        frame += HOLD_FRAMES
        segment = route["segments"][index] if index < len(route["segments"]) else []
        for a, b in zip(segment, segment[1:]):
            yaw = unwrap(heading(a, b), yaw)
            key_camera(camera, frame, a, z, yaw)
            frame += max(1, round(math.dist(a, b) / WALK_SPEED_MS * FPS))
            key_camera(camera, frame, b, z, yaw)
    for curve in camera.animation_data.action.fcurves:
        for point in curve.keyframe_points:
            point.interpolation = "LINEAR"
    scene.frame_start, scene.frame_end = 1, frame
    add_route_curve([p for segment in route["segments"] for p in segment], z)
    return stops


def use_eevee(scene):
    engines = {item.identifier for item in scene.render.bl_rna.properties["engine"].enum_items}
    scene.render.engine = "BLENDER_EEVEE_NEXT" if "BLENDER_EEVEE_NEXT" in engines else "BLENDER_EEVEE"


def use_cycles(scene):
    scene.render.engine = "CYCLES"
    scene.cycles.samples = STILL_SAMPLES
    scene.cycles.use_denoising = True


def configure_preview(scene, out_dir):
    scene.render.fps = FPS
    scene.render.resolution_x, scene.render.resolution_y = 1280, 720
    scene.view_settings.view_transform = "AgX"
    scene.view_settings.exposure = STILL_EXPOSURE
    os.makedirs(out_dir, exist_ok=True)


def render_stills(scene, stops, room_ids, out_dir):
    use_cycles(scene)
    for index, (frame, room) in enumerate(zip(stops, room_ids)):
        scene.frame_set(frame)
        scene.render.image_settings.file_format = "PNG"
        scene.render.filepath = os.path.join(out_dir, f"{index:02d}_{room}.png")
        bpy.ops.render.render(write_still=True)


def render_video(scene, out_dir):
    use_eevee(scene)
    scene.render.resolution_percentage = 50
    scene.render.image_settings.file_format = "FFMPEG"
    scene.render.ffmpeg.format = "MPEG4"
    scene.render.ffmpeg.codec = "H264"
    scene.render.filepath = os.path.join(out_dir, "recorrido-guia.mp4")
    bpy.ops.render.render(animation=True)


def main():
    argv = sys.argv[sys.argv.index("--") + 1:]
    plan_path, out_dir = argv[0], os.path.abspath(argv[1])
    with open(plan_path, encoding="utf-8") as f:
        plan = json.load(f)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    materials = {name: make_material(name, *spec) for name, spec in MATERIALS.items()}
    hull = None
    for level in plan["levels"]:
        hull = build_level(level, materials)
        add_markers(level)
    add_roof(plan["levels"][-1], hull, materials)
    add_daylight(scene)
    if "--route" in argv:
        with open(argv[argv.index("--route") + 1], encoding="utf-8") as f:
            drawn = json.load(f)["points"]
        first = plan["levels"][0]
        first["cameraRoute"] = drawn_route(drawn, first["walls"], first["rooms"])
    routed = next((level for level in plan["levels"] if level.get("cameraRoute")), None)
    stops = add_route_camera(scene, routed, routed["cameraRoute"]) if routed else []
    os.makedirs(out_dir, exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(out_dir, "model.blend"))
    bpy.ops.export_scene.gltf(filepath=os.path.join(out_dir, "model.glb"), export_lights=True)
    if stops and ("--stills" in argv or "--video" in argv):
        configure_preview(scene, out_dir)
        if "--stills" in argv:
            render_stills(scene, stops, routed["cameraRoute"]["stops"], os.path.join(out_dir, "paradas"))
        if "--video" in argv:
            render_video(scene, out_dir)
    print("built", plan["name"], "stops at frames", stops)


main()
