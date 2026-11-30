import pytest

from geometry import convex_hull, keep_near_building, loops_to_meters, pixel_size_m, polygon_area, simplify_polyline
from route import drawn_route, nearest_free, shortest_path


def square(x, y, size):
    return [(x, y), (x + size, y), (x + size, y + size), (x, y + size)]


def test_pixel_size_at_1_100_and_300_dpi():
    assert pixel_size_m(300, 100) == pytest.approx(0.008467, abs=1e-6)


def test_polygon_area():
    assert polygon_area(square(0, 0, 10)) == 100


def test_keep_near_building_drops_specks_and_far_annotations():
    building = square(0, 0, 200)
    speck = square(50, 50, 1)
    far_symbol = square(5000, 5000, 20)
    kept = keep_near_building([building, speck, far_symbol], px_m=0.01, min_area_m2=0.02)
    assert kept == [building]


def test_loops_to_meters_flips_y_around_the_anchor():
    assert loops_to_meters([[(110, 90)]], anchor=(100, 100), px_m=0.5) == [[(5.0, 5.0)]]


def test_drawn_route_spans_the_walls_and_starts_in_the_nearest_room():
    walls = [square(0, 0, 10)]
    rooms = [{"id": "1", "position": (2, 8)}, {"id": "2", "position": (8, 2)}]
    route = drawn_route([{"x": 0.1, "y": 0.1}, {"x": 1, "y": 1}], walls, rooms)
    assert route == {"stops": ["1"], "segments": [[(1.0, 9.0), (10.0, 0.0)]]}


def test_convex_hull_drops_inner_points():
    hull = convex_hull([(0, 0), (4, 0), (4, 4), (0, 4), (2, 2), (1, 3)])
    assert sorted(hull) == [(0, 0), (0, 4), (4, 0), (4, 4)]


def test_simplify_polyline_keeps_only_the_corner_of_a_staircase():
    stairs = [(0, 0), (1, 0), (2, 0), (3, 0), (3, 1), (3, 2), (3, 3)]
    assert simplify_polyline(stairs, tolerance=0.1) == [(0, 0), (3, 0), (3, 3)]


WALL_WITH_DOOR = [
    [0, 0, 0, 0, 0],
    [1, 1, 0, 1, 1],
    [0, 0, 0, 0, 0],
]


def test_shortest_path_goes_through_the_door():
    path = shortest_path(WALL_WITH_DOOR, (0, 0), (2, 0))
    assert path[0] == (0, 0) and path[-1] == (2, 0)
    assert (1, 2) in path
    assert all(not WALL_WITH_DOOR[r][c] for r, c in path)


def test_shortest_path_does_not_cut_wall_corners():
    grid = [
        [0, 1],
        [1, 0],
    ]
    assert shortest_path(grid, (0, 0), (1, 1)) is None


def test_nearest_free_steps_off_a_wall():
    assert nearest_free(WALL_WITH_DOOR, (1, 0)) == (0, 0)
