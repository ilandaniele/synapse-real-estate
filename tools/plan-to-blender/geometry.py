CM_PER_INCH = 2.54
BUILDING_LOOP_M2 = 1.0
BUILDING_MARGIN_M = 0.5


def pixel_size_m(dpi, scale):
    return CM_PER_INCH * scale / (100 * dpi)


def polygon_area(loop):
    return abs(sum(x0 * y1 - x1 * y0 for (x0, y0), (x1, y1) in zip(loop, loop[1:] + loop[:1]))) / 2


def bbox(loops):
    xs = [x for loop in loops for x, _ in loop]
    ys = [y for loop in loops for _, y in loop]
    return min(xs), min(ys), max(xs), max(ys)


def keep_near_building(loops, px_m, min_area_m2):
    """Drops specks and the annotation symbols drawn on wall layers away from the building."""
    px2 = px_m * px_m
    sized = [loop for loop in loops if polygon_area(loop) * px2 >= min_area_m2]
    core = [loop for loop in sized if polygon_area(loop) * px2 >= BUILDING_LOOP_M2] or sized
    if not core:
        return []
    margin = BUILDING_MARGIN_M / px_m
    x0, y0, x1, y1 = bbox(core)
    x0, y0, x1, y1 = x0 - margin, y0 - margin, x1 + margin, y1 + margin
    return [loop for loop in sized if not (lambda b: b[2] < x0 or b[0] > x1 or b[3] < y0 or b[1] > y1)(bbox([loop]))]


def loops_to_meters(loops, anchor, px_m):
    """Pixel loops (y down) to meters with the anchor at the origin and y up."""
    return [[(round((x - anchor[0]) * px_m, 3), round((anchor[1] - y) * px_m, 3)) for x, y in loop] for loop in loops]


def convex_hull(points):
    pts = sorted(set(points))
    if len(pts) < 3:
        return pts

    def cross(o, a, b):
        return (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])

    def half(sequence):
        chain = []
        for p in sequence:
            while len(chain) >= 2 and cross(chain[-2], chain[-1], p) <= 0:
                chain.pop()
            chain.append(p)
        return chain[:-1]

    return half(pts) + half(reversed(pts))


def simplify_polyline(points, tolerance):
    """Ramer-Douglas-Peucker: keeps the corners of a grid path, drops the stair steps."""
    if len(points) < 3:
        return list(points)
    (ax, ay), (bx, by) = points[0], points[-1]
    length = ((bx - ax) ** 2 + (by - ay) ** 2) ** 0.5 or 1e-9
    distances = [abs((bx - ax) * (ay - y) - (ax - x) * (by - ay)) / length for x, y in points[1:-1]]
    far = max(range(len(distances)), key=distances.__getitem__) + 1
    if distances[far - 1] <= tolerance:
        return [points[0], points[-1]]
    return simplify_polyline(points[: far + 1], tolerance)[:-1] + simplify_polyline(points[far:], tolerance)
