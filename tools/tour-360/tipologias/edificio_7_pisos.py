"""Edificio de planta baja y seis pisos, dos departamentos de dos dormitorios por piso espejados sobre el núcleo; el tour recorre el 4.º piso oeste."""
from .kits import (ALTO, M, PISO, Marco, ambientes, balcones_por_piso, baranda_vidrio, cama, cocina, comedor, conexion, corrediza, cortina_x, cortina_z, ducha,
                   espejar_z, exterior, fachada_x, fachada_z, inodoro, living, local, muro, paso, piso, placard, planta, puerta, tabique, tv,
                   vanitory, ventana, vereda_y_calle)

DEPTO, FONDO = 7.5, 9.5
NUCLEO = 8.75
ANCHO = 2 * NUCLEO
PISOS = 6
PISO_TOUR = 4
AZOTEA = (PISOS + 1) * PISO - 0.02
LINEA = -3.5
LOTE = [-4, ANCHO + 4, LINEA, 16]
BANO, PASILLO = 2.2, 3.2
CAMARA_BALCON, MIRA_BALCON = [5.4, -0.8], [5.4, -12.0]
BALCONES = balcones_por_piso(CAMARA_BALCON, MIRA_BALCON, PISOS, PISO_TOUR, arriba=[6.8, -1.4], abajo=[4.0, -1.4])


def muros():
    return [
        fachada_x(0, 0, NUCLEO - M, 1, [ventana(0.6, 2.6), corrediza(3.7, 7.0)]),
        fachada_x(FONDO, 0, NUCLEO - M, -1, [ventana(4.6, 5.9, antepecho=1.05)]),
        fachada_z(0, 0, FONDO, 1, [ventana(1.0, 2.4), ventana(4.4, 4.95, antepecho=1.6), ventana(7.2, 8.8)]),
        tabique("z", DEPTO, 0, FONDO, [puerta(4.0, 4.9, -1, bisagra=4.0)]),
        tabique("z", PASILLO, 0, FONDO, [paso(3.95, 4.9)]),
        tabique("x", 3.8, 0, PASILLO, [puerta(2.33, 3.08, -1, bisagra=2.33)]),
        tabique("x", 5.9, 0, PASILLO, [puerta(2.33, 3.08, 1, bisagra=3.08)]),
        tabique("z", BANO, 3.8, 5.9, [puerta(3.95, 4.65, -1, bisagra=3.95)]),
        muro("x", 3.6, DEPTO + M, NUCLEO), muro("x", 5.4, DEPTO + M, NUCLEO),
    ]


def del_departamento(l):
    """Nivel 0 explícito: generar_tipologia le pone la altura absoluta de cámara del 4.º piso."""
    return {**l, "nivel": 0}


def en_planta_baja(l):
    return {**l, "nivel": 1}


def locales():
    departamento = [
        local("living", "Living", [PASILLO, DEPTO, 0, 5.0], [5.2, 3.4], [5.4, 0], exposicion=1.3),
        local("cocina", "Cocina comedor", [PASILLO, DEPTO, 5.0, FONDO], [3.9, 5.7], [7.0, 9.0], exposicion=1.2),
        local("pasillo", "Pasillo", [BANO, PASILLO, 3.8, 5.9], [2.7, 5.4], [2.7, 3.8], exposicion=1.4),
        local("dormitorio", "Dormitorio principal", [0, PASILLO, 0, 3.8], [2.0, 2.8], [1.0, 0.3]),
        local("dormitorio2", "Dormitorio 2", [0, PASILLO, 5.9, FONDO], [2.6, 6.9], [0.8, 8.6]),
        local("bano", "Baño", [0, BANO, 3.8, 5.9], [1.6, 4.3], [0.3, 5.5], piso="caliza"),
        local("balcon", "Balcón", [3.6, 7.1, -1.6, -M], CAMARA_BALCON, MIRA_BALCON, piso="deck", luces=False, exposicion=0.0),
    ]
    calle = [exterior("frente", "Frente", [NUCLEO, LINEA - 5.5], [NUCLEO, 0, 9.0], altura=1.5),
             exterior("aereo", "Vista aérea", [-3.0, -5.0], [NUCLEO, FONDO / 2, 9.0], altura=26)]
    return [del_departamento(l) for l in departamento] + [en_planta_baja(l) for l in calle]


def conexiones():
    return [
        conexion("living", "balcon", [5.4, 0]), conexion("living", "cocina", [5.4, 5.0]),
        conexion("living", "pasillo", [PASILLO, 4.4]),
        conexion("pasillo", "dormitorio", [2.7, 3.8]), conexion("pasillo", "dormitorio2", [2.7, 5.9]),
        conexion("pasillo", "bano", [BANO, 4.3]),
        conexion("living", "frente", [DEPTO, 4.45]), conexion("frente", "aereo", alto=None),
    ] + BALCONES[1]


def borde_losa(x0, x1, z0, z1, h, lados="nso"):
    """Frente de losa de hormigón que sobresale 2 cm de la fachada entre un piso y el siguiente."""
    e = 0.02
    caras = {"n": (x0 - e, x1 + e * ("e" in lados), z0 - e, z0), "s": (x0 - e, x1 + e * ("e" in lados), z1, z1 + e),
             "o": (x0 - e, x0, z0 - e, z1 + e), "e": (x1, x1 + e, z0 - e, z1 + e)}
    return [["caja", "borde_losa", *caras[c], h + ALTO, h + PISO - 0.02, "hormigon"] for c in lados]


def departamento():
    sofa, tele = Marco(PASILLO + M, 0, "e"), Marco(DEPTO - M, 0, "o")
    d1 = Marco(PASILLO - M, 0, "o")
    d2 = Marco(0, FONDO - M, "n")
    bano_o, bano_n = Marco(M, 0, "e"), Marco(0, 3.8 + M, "s")
    zf = FONDO - M
    return (living(sofa, 2.0, sillones=0, largo_alfombra=2.8) + tv(tele, -2.0)
            + [planta(7.05, 0.5), cortina_x("cortina_living", M + 0.1, 3.7, 7.0)]
            + espejar_z(cocina(PASILLO + M, DEPTO - M, zf, (4.9, 5.5), 6.4, heladera="o", ventana=(4.6, 5.9)), zf)
            + comedor(4.4, 6.2, 6.6, 7.5)
            + cama(d1, -1.4, ancho=1.4) + [d1.cuadro(-1.4, h=1.95, escala=0.8)] + placard(Marco(0, 3.8 - M, "n"), 0.1, 1.7)
            + [cortina_x("cortina_dormitorio", M + 0.1, 0.6, 2.6), cortina_z("cortina_dormitorio_o", M + 0.1, 1.0, 2.4)]
            + cama(d2, 1.45, ancho=1.4) + [d2.cuadro(1.45, h=1.85, escala=0.7)] + placard(Marco(0, 5.9 + M, "s"), -2.1, -0.1)
            + [cortina_z("cortina_dorm2", M + 0.1, 7.2, 8.8)]
            + vanitory(bano_n, -1.15, -0.15) + inodoro(bano_o, 4.7) + ducha(Marco(0, 5.9 - M, "n"), 0.9, M, BANO - M, mampara_v=(M, 1.4)))


def balcon_y_nucleo():
    return ([["caja", "losa_balcon", 3.6, 7.1, -1.6, -M, -0.25, -0.02, "hormigon", {"bisel": 0.005}],
             ["mueble", "mid_century_lounge_chair", 4.4, -0.85, 180], planta(6.75, -1.2, grande=False),
             piso("palier", [DEPTO, NUCLEO, 3.6 + M, 5.4 - M], "caliza"),
             ["caja", "palier_led", 7.9, NUCLEO, 4.42, 4.58, ALTO - 0.02, ALTO, "led"],
             ["caja", "ascensor", 8.25, NUCLEO, 5.4 - M - 0.02, 5.4 - M, 0, 2.1, "acero", {"bisel": 0.003}],
             ["caja", "puerta_escalera", 8.35, NUCLEO, 3.6 + M, 3.6 + M + 0.03, 0, 2.05, "roble", {"bisel": 0.003}],
             ["caja", "revestimiento_nucleo", DEPTO, NUCLEO, -M - 0.03, -M, 0, ALTO, "roble"]]
            + baranda_vidrio("x", -1.55, 3.65, 7.05) + baranda_vidrio("z", 3.65, -1.55, -M) + baranda_vidrio("z", 7.05, -1.55, -M)
            + borde_losa(-M, NUCLEO, -M, FONDO + M, 0))


def azotea(x0, x1, z0, z1, h, maquinas):
    """Terraza transitable con parapetos de 95 cm y sala de máquinas en el rect `maquinas`."""
    return [["caja", "azotea", x0 + 0.2, x1 - 0.2, z0 + 0.2, z1 - 0.2, h - 0.01, h + 0.03, "hormigon"],
            ["caja", "parapeto_n", x0, x1, z0, z0 + 0.2, h - 0.02, h + 0.95, "muro"],
            ["caja", "parapeto_s", x0, x1, z1 - 0.2, z1, h - 0.02, h + 0.95, "muro"],
            ["caja", "parapeto_o", x0, x0 + 0.2, z0 + 0.2, z1 - 0.2, h - 0.02, h + 0.95, "muro"],
            ["caja", "parapeto_e", x1 - 0.2, x1, z0 + 0.2, z1 - 0.2, h - 0.02, h + 0.95, "muro"],
            ["caja", "sala_de_maquinas", *maquinas, h - 0.02, h + 2.7, "muro"]]


def planta_baja():
    vidriera = [["caja", "vidriera", M, 12.0, -0.01, 0.01, 0, ALTO, "vidrio"],
                ["caja", "vidriera_perfil", M, 12.0, -0.03, 0.03, ALTO - 0.06, ALTO, "metal_oscuro"],
                ["caja", "vidriera_perfil", M, 12.0, -0.03, 0.03, 0, 0.05, "metal_oscuro"]]
    vidriera += [["caja", "vidriera_parante", x - 0.025, x + 0.025, -0.03, 0.03, 0, ALTO, "metal_oscuro"] for x in (1.6, 3.1, 4.6, 6.1, 7.9, 9.6, 11.0)]
    cerramiento = [["caja", "muro_pb_o", -M, M, -M, FONDO + M, -0.15, ALTO + 0.02, "muro"],
                   ["caja", "muro_pb_e", ANCHO - M, ANCHO + M, -M, FONDO + M, -0.15, ALTO + 0.02, "muro"],
                   ["caja", "muro_pb_s", M, ANCHO - M, FONDO - M, FONDO + M, -0.15, ALTO + 0.02, "muro"],
                   ["caja", "muro_pb_n", 12.0, 12.5, -M, M, -0.15, ALTO + 0.02, "muro"],
                   ["caja", "muro_pb_n", 17.0, ANCHO - M, -M, M, -0.15, ALTO + 0.02, "muro"],
                   ["caja", "dintel_cochera", 12.5, 17.0, -M, M, 2.4, ALTO + 0.02, "muro"],
                   ["caja", "porton_cochera", 12.5, 17.0, -0.03, 0.03, 0, 2.4, "metal_oscuro", {"bisel": 0.004}],
                   ["caja", "muro_cochera", 12.0 - M, 12.0 + M, M, FONDO - M, 0, ALTO, "muro"],
                   ["caja", "losa_pb", -M + 0.005, ANCHO + M - 0.005, -M + 0.005, FONDO + M - 0.005, ALTO + 0.02, PISO - 0.02, "muro"],
                   ["caja", "cielorraso_pb", M, ANCHO - M, M, FONDO - M, ALTO, ALTO + 0.02, "cielorraso"],
                   ["caja", "piso_hall", M, 12.0 - M, -M, FONDO - M, -0.12, 0, "caliza"],
                   ["caja", "piso_cochera", 12.0 + M, ANCHO - M, -M, FONDO - M, -0.12, 0, "hormigon"]]
    hall = [["caja", "muro_recepcion", 6.0, 11.0, 6.0, 6.2, 0, ALTO, "roble"],
            ["caja", "ascensor_pb", 8.25, 9.25, 5.98, 6.0, 0, 2.1, "acero", {"bisel": 0.003}],
            ["caja", "led_recepcion", 6.1, 10.9, 5.97, 6.0, ALTO - 0.05, ALTO - 0.03, "led"],
            ["caja", "banco_hall", M, M + 0.45, 2.0, 4.0, 0, 0.45, "roble", {"bisel": 0.01}],
            ["mueble", "sofa_03", 3.5, 5.4, 180], ["mueble", "modern_coffee_table_01", 3.5, 4.3, 180],
            ["caja", "alfombra_hall", 2.0, 5.0, 3.6, 5.9, 0, 0.012, "yute", {"bisel": 0.004}],
            ["lampara_de_pie", "lampara_hall", 5.3, 5.6], planta(1.0, 0.8), planta(11.2, 5.4)]
    hall += [["cilindro", "spot_hall_led", x, z, ALTO - 0.01, ALTO, 0.05, "led"] for x in (2.5, 5.5, 8.5, 10.5) for z in (1.5, 4.0)]
    acceso = [["caja", "marquesina", 7.4, 10.1, -2.0, -M, 2.55, 2.72, "hormigon", {"bisel": 0.005}],
              ["caja", "senda", 7.9, 9.6, LINEA, -M, -0.16, -0.12, "vereda"],
              ["caja", "rampa_cochera", 12.5, 17.0, LINEA, -M, -0.17, -0.12, "hormigon"]]
    return (vidriera + cerramiento + hall + acceso + azotea(-M, ANCHO + M, -M, FONDO + M, AZOTEA, (7.0, 10.5, 2.5, 7.0))
            + borde_losa(-M, ANCHO + M, -M, FONDO + M, 0, lados="nsoe"))


def vecino(nombre, x0, x1, z0, z1, pisos):
    """Edificio vecino: volumen blanco con bandas de ventanas en las caras norte y sur."""
    items = [["caja", nombre, x0, x1, z0, z1, -0.15, pisos * PISO, "muro"]]
    for k in range(pisos):
        h = k * PISO
        items += [["caja", nombre + "_ventanas", x0 + 0.8, x1 - 0.8, z0 - 0.03, z0, h + 0.9, h + 2.3, "vitro"],
                  ["caja", nombre + "_ventanas", x0 + 0.8, x1 - 0.8, z1, z1 + 0.03, h + 0.9, h + 2.3, "vitro"]]
    return items


def entorno():
    arboles = [["arbol", f"arbol_vereda{k}", x, LINEA - 1.2, {"alto": 7.5, "copa": 3.0}] for k, x in enumerate((-9, -2, 3.0, 14.5, 21, 28))]
    arboles += [["arbol", "arbol_fondo_o", -1.5, 13.5, {"alto": 8, "copa": 3.4}], ["arbol", "arbol_fondo_e", 19.0, 13.0, {"alto": 7, "copa": 3.0}]]
    cercos = [["caja", "cerco_o", LOTE[0] - 0.03, LOTE[0] + 0.03, LINEA, LOTE[3], -0.15, 1.8, "roble"],
              ["caja", "cerco_e", LOTE[1] - 0.03, LOTE[1] + 0.03, LINEA, LOTE[3], -0.15, 1.8, "roble"]]
    vecinos = (vecino("vecino_o", -30, -10, -1.5, 14, 4) + vecino("vecino_e", 28, 46, -1.0, 13, 9)
               + vecino("vecino_frente_o", -28, 4, -36, -18, 5) + vecino("vecino_frente_e", 8, 32, -34, -18, 3))
    return arboles + cercos + vecinos + vereda_y_calle(-80, 100, LINEA, hacia=-1)


def copias():
    mismo_piso = [{"sx": -1, "dx": ANCHO}]
    otros = [d for d in range(1 - PISO_TOUR, PISOS - PISO_TOUR + 1) if d]
    return mismo_piso + [c for d in otros for c in ({"dh": d * PISO}, {"sx": -1, "dx": ANCHO, "dh": d * PISO})]


def tour():
    return {
        "nota": "Edificio de PB + 6 pisos, tipología de demo ficticia. Metros. X = este, Z = sur (norte en Z = 0). Generada por tools/tour-360/generar_tipologia.py.",
        "blend": "edificio-7-pisos", "nombre": "Edificio de 7 pisos",
        "alto": ALTO, "espesor": 0.175, "alturaCamara": 1.5, "nivelCesped": -0.15,
        "niveles": [{"id": "p4", "nombre": "Piso 4 · departamento", "h": PISO_TOUR * PISO},
                    {"id": "pb", "nombre": "Planta baja", "h": 0.0, "planoDx": LOTE[1] - LOTE[0] + 1}],
        "lote": LOTE, "medianeras": False, "setos": False,
        "matas": [[-2.5, -2.0], [-2.5, 12.0], [20.0, -2.0], [20.0, 12.0], [5.0, 13.5], [12.0, 14.0]],
        "locales": locales(), "pasos": BALCONES[0], "muros": muros(),
        "techos": [{"rects": [[-M + 0.005, NUCLEO, -M + 0.005, FONDO + M - 0.005]]}],
        "copias": copias(),
        "conexiones": conexiones(),
        "muebles": {"departamento": departamento(), "balcon_y_nucleo": balcon_y_nucleo(),
                    "planta_baja": {"nivel": 1, "copiar": False, "items": planta_baja()},
                    "entorno": {"nivel": 1, "copiar": False, "items": entorno()}},
    }


def ficha(tour):
    por_planta = (ANCHO + 2 * M) * (FONDO + 2 * M)
    return {
        "nombre": "Edificio de 7 pisos",
        "categoria": "MULTIFAMILIAR",
        "plantas": PISOS + 1,
        "unidades": 2 * PISOS,
        "ambientes": ambientes(tour["locales"]),
        "m2Cubiertos": round(por_planta * (PISOS + 1), 1),
        "m2CubiertosPorUnidad": round(DEPTO * FONDO, 1),
        "dormitorios": 2,
        "banos": 1,
        "descripcion": "Edificio de planta baja y seis pisos con dos departamentos por planta, frentes blancos con losas a la vista y balcones vidriados sobre la calle. "
                       "Cada unidad de dos dormitorios suma living con balcón, cocina comedor integrada y baño completo; "
                       "hall de acceso vidriado y cochera en planta baja.",
    }
