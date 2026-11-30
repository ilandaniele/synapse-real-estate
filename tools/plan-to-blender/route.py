import math
from collections import deque

from geometry import bbox

STEPS = [(-1, 0), (1, 0), (0, -1), (0, 1), (-1, -1), (-1, 1), (1, -1), (1, 1)]


def nearest_free(blocked, cell):
    """Breadth-first search outwards from a cell to the closest walkable one."""
    rows, cols = len(blocked), len(blocked[0])
    seen, queue = {cell}, deque([cell])
    while queue:
        r, c = queue.popleft()
        if not blocked[r][c]:
            return (r, c)
        for dr, dc in STEPS[:4]:
            nxt = (r + dr, c + dc)
            if 0 <= nxt[0] < rows and 0 <= nxt[1] < cols and nxt not in seen:
                seen.add(nxt)
                queue.append(nxt)
    return None


def shortest_path(blocked, start, goal):
    """Cells from start to goal through walkable cells, or None when the goal is unreachable."""
    rows, cols = len(blocked), len(blocked[0])
    parent, queue = {start: None}, deque([start])
    while queue:
        cell = queue.popleft()
        if cell == goal:
            path = []
            while cell is not None:
                path.append(cell)
                cell = parent[cell]
            return path[::-1]
        r, c = cell
        for dr, dc in STEPS:
            nxt = (r + dr, c + dc)
            if 0 <= nxt[0] < rows and 0 <= nxt[1] < cols and nxt not in parent and not blocked[nxt[0]][nxt[1]]:
                if dr and dc and (blocked[r + dr][c] or blocked[r][c + dc]):
                    continue
                parent[nxt] = cell
                queue.append(nxt)
    return None


def drawn_route(points, walls, rooms):
    """A route drawn in the admin on the plan image (0..1, y down), stretched over the walls' extent in meters."""
    x0, y0, x1, y1 = bbox(walls)
    meters = [(round(x0 + p["x"] * (x1 - x0), 3), round(y1 - p["y"] * (y1 - y0), 3)) for p in points]
    start = min(rooms, key=lambda room: math.dist(room["position"], meters[0]))
    return {"stops": [start["id"]], "segments": [meters]}
