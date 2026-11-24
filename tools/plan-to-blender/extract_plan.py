"""Extracts walls, openings and room labels from a layered PDF plan into a JSON model in meters.

    uv run -q --with pymupdf --with opencv-python-headless python extract_plan.py <project.json> <plan.pdf> <out.json>

Walls are hatch-filled in most CAD exports, which the PDF vector API does not expose, so each level is
rasterised with only its wall layers visible and the resulting mask is traced back into polygons.
"""

import json
import sys

from geometry import keep_near_building, loops_to_meters, pixel_size_m, simplify_polyline
from route import nearest_free, shortest_path

DPI = 300
INK_THRESHOLD = 252
NOISE_PX = 5
MIN_AREA_M2 = 0.02
DOOR_GAP_M = 1.0
LABEL_REACH_M = 1.0
ROUTE_CELL_M = 0.05
ROUTE_CLEARANCE_M = 0.25
ROUTE_SMOOTHING_M = 0.1
VIEW_RAYS = 72
VIEW_REACH_M = 12.0
VIEW_SPREAD_RAYS = 9


def isolate_layers(doc, visible=None):
    for layer in doc.layer_ui_configs():
        doc.set_layer_ui_config(layer["number"], action=0 if visible is None or layer["text"] in visible else 2)


def layer_ink(doc, page, clip, layers, cv2, np):
    isolate_layers(doc, layers)
    pix = page.get_pixmap(clip=clip, dpi=DPI, colorspace="GRAY")
    gray = np.frombuffer(pix.samples, dtype=np.uint8).reshape(pix.height, pix.width)
    return (gray < INK_THRESHOLD).astype(np.uint8) * 255


def without_thin_lines(mask, cv2, np):
    return cv2.morphologyEx(mask, cv2.MORPH_OPEN, np.ones((NOISE_PX, NOISE_PX), np.uint8))


def trace(mask, cv2):
    contours, _ = cv2.findContours(mask, cv2.RETR_CCOMP, cv2.CHAIN_APPROX_SIMPLE)
    return [[(float(x), float(y)) for [[x, y]] in cv2.approxPolyDP(c, 1.5, True)] for c in contours if len(c) >= 3]


def openings_mask(walls, px_m, cv2, np):
    """Door-sized gaps between aligned wall ends; they get a lintel. Wider gaps stay as full-height glazing."""
    span = int(DOOR_GAP_M / px_m)
    bridged = cv2.bitwise_or(
        cv2.morphologyEx(walls, cv2.MORPH_CLOSE, np.ones((1, span), np.uint8)),
        cv2.morphologyEx(walls, cv2.MORPH_CLOSE, np.ones((span, 1), np.uint8)),
    )
    return without_thin_lines(cv2.bitwise_and(bridged, cv2.bitwise_not(walls)), cv2, np)


def clearest_point(point, solid, px_m, cv2, np):
    """Most open spot within reach of a label, so the 360 camera never sits against a wall."""
    clearance = cv2.distanceTransform(cv2.bitwise_not(solid), cv2.DIST_L2, 5)
    reach = int(LABEL_REACH_M / px_m)
    x, y = int(point[0]), int(point[1])
    x0, y0 = max(x - reach, 0), max(y - reach, 0)
    window = clearance[y0:y + reach, x0:x + reach]
    dy, dx = np.unravel_index(np.argmax(window), window.shape)
    return (float(x0 + dx), float(y0 + dy))


def open_view_yaw(point, walls, px_m, np):
    """Camera yaw (radians, 0 = looking north) towards the deepest free view from a room position."""
    angles = np.linspace(0, 2 * np.pi, VIEW_RAYS, endpoint=False)
    steps = np.arange(1, int(VIEW_REACH_M / px_m), 2)
    xs = np.clip((point[0] + np.outer(np.cos(angles), steps)).astype(int), 0, walls.shape[1] - 1)
    ys = np.clip((point[1] - np.outer(np.sin(angles), steps)).astype(int), 0, walls.shape[0] - 1)
    hits = walls[ys, xs] > 0
    depth = np.where(hits.any(axis=1), hits.argmax(axis=1), len(steps))
    spread = np.convolve(np.concatenate([depth[-VIEW_SPREAD_RAYS:], depth, depth[:VIEW_SPREAD_RAYS]]), np.ones(VIEW_SPREAD_RAYS), "same")
    best = angles[int(np.argmax(spread[VIEW_SPREAD_RAYS:-VIEW_SPREAD_RAYS]))]
    return round(float(best - np.pi / 2), 3)


def room_labels(doc, page, clip, rooms):
    isolate_layers(doc)
    words = page.get_text("words", clip=clip)
    found = {}
    for i, (x0, y0, x1, y1, text, block, line, _) in enumerate(words):
        if text not in rooms or text in found:
            continue
        nxt = words[i + 1] if i + 1 < len(words) else None
        if nxt and (nxt[5], nxt[6]) == (block, line):
            x1 = max(x1, nxt[2])
        found[text] = ((x0 + x1) / 2 - clip.x0, (y0 + y1) / 2 - clip.y0)
    return found


def camera_route(walls, labels, room_ids, px_m, cv2, np):
    """Walkable path through the rooms in order, keeping the camera clear of the walls; doors are open."""
    radius = int(ROUTE_CLEARANCE_M / px_m)
    padded = cv2.dilate(walls, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * radius + 1, 2 * radius + 1)))
    factor = px_m / ROUTE_CELL_M
    blocked = (cv2.resize(padded, None, fx=factor, fy=factor, interpolation=cv2.INTER_AREA) > 0).tolist()
    cells = [nearest_free(blocked, (int(labels[i][1] * factor), int(labels[i][0] * factor))) for i in room_ids]
    segments = []
    for start, goal in zip(cells, cells[1:]):
        path = shortest_path(blocked, start, goal) or [start, goal]
        segments.append(simplify_polyline([(c / factor, r / factor) for r, c in path], ROUTE_SMOOTHING_M / px_m))
    return segments


def extract_level(doc, level, project, deps):
    pymupdf, cv2, np = deps
    page = doc[project["page"]]
    clip = pymupdf.Rect(*level["clip"])
    px_m = pixel_size_m(DPI, project["scale"])
    walls = without_thin_lines(layer_ink(doc, page, clip, project["wallLayers"], cv2, np), cv2, np)
    wall_loops = keep_near_building(trace(walls, cv2), px_m, MIN_AREA_M2)
    anchor = (min(x for loop in wall_loops for x, _ in loop), max(y for loop in wall_loops for _, y in loop))
    openings = openings_mask(walls, px_m, cv2, np)
    opening_loops = keep_near_building(trace(openings, cv2), px_m, MIN_AREA_M2)
    pt_to_px = DPI / 72
    solid = cv2.bitwise_or(walls, openings)
    labels = {
        k: clearest_point((x * pt_to_px, y * pt_to_px), solid, px_m, cv2, np)
        for k, (x, y) in room_labels(doc, page, clip, level["rooms"]).items()
    }
    path = project.get("cameraPath") or {}
    route = camera_route(walls, labels, path["rooms"], px_m, cv2, np) if path.get("level") == level["name"] else []
    return {
        "name": level["name"],
        "elevations": level["elevations"],
        "height": level["height"],
        "walls": loops_to_meters(wall_loops, anchor, px_m),
        "openings": loops_to_meters(opening_loops, anchor, px_m),
        "rooms": [
            {
                "id": num,
                "name": name,
                "position": loops_to_meters([[labels[num]]], anchor, px_m)[0][0],
                "yaw": open_view_yaw(labels[num], walls, px_m, np),
            }
            for num, name in level["rooms"].items()
            if num in labels
        ],
        "missingRooms": [num for num in level["rooms"] if num not in labels],
        "cameraRoute": {"stops": path["rooms"], "segments": loops_to_meters(route, anchor, px_m)} if route else None,
    }


def main():
    import cv2
    import numpy as np
    import pymupdf

    project_path, pdf_path, out_path = sys.argv[1:4]
    with open(project_path, encoding="utf-8") as f:
        project = json.load(f)
    doc = pymupdf.open(pdf_path)
    levels = [extract_level(doc, level, project, (pymupdf, cv2, np)) for level in project["levels"]]
    with open(out_path, "w", encoding="utf-8") as f:
        json.dump({"name": project["name"], "levels": levels}, f, ensure_ascii=False)
    for lv in levels:
        print(lv["name"], "walls", len(lv["walls"]), "openings", len(lv["openings"]), "rooms", len(lv["rooms"]), "missing", lv["missingRooms"], "route", [len(s) for s in (lv["cameraRoute"] or {}).get("segments", [])])


if __name__ == "__main__":
    main()
