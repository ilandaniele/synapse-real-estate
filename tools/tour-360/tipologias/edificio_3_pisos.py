"""Edificio boutique de planta baja y dos pisos, un departamento de un dormitorio al frente y otro al contrafrente por piso; el tour recorre el frente del 2.º piso."""
from .edificio_7_pisos import azotea, borde_losa, vecino
from .kits import (ALTO, M, PISO, Marco, ambientes, balcones_por_piso, cama, cocina, comedor, conexion, corrediza, cortina_x, ducha, espejar_z, exterior,
                   fachada_x, fachada_z, inodoro, living, local, muro, paso, piso, placard, planta, puerta, tabique, toallero, vanitory,
                   ventana, vereda_y_calle)

ANCHO, FONDO = 8.7, 6.8
EJE = 8.2
ESPEJO = 2 * EJE
PISOS = 2
AZOTEA = (PISOS + 1) * PISO - 0.02
LINEA = -3.5
LOTE = [-3, ANCHO + 3, LINEA, ESPEJO + 6]
DORM, BANO = 4.1, 2.0
RECIBIDOR = 3.3
CAMARA_BALCON, MIRA_BALCON = [4.0, -0.8], [4.0, -12.0]
BALCONES = balcones_por_piso(CAMARA_BALCON, MIRA_BALCON, PISOS, PISOS, arriba=[5.4, -1.4], abajo=[2.6, -1.4])


def muros():
    return [
        fachada_x(0, 0, ANCHO, 1, [corrediza(1.0, 2.9), corrediza(3.9, 8.2)]),
        fachada_x(FONDO, 0, ANCHO, -1, [puerta(2.25, 3.1, -1)]),
        fachada_z(0, 0, FONDO, 1, [ventana(4.4, 5.0, antepecho=1.6, dintel=2.1)]),
        fachada_z(ANCHO, 0, FONDO, -1, [ventana(4.5, 5.8, antepecho=1.05)]),
        muro("z", 0, FONDO + M, EJE, 1), muro("z", ANCHO, FONDO + M, EJE, -1),
        tabique("x", DORM, 0, RECIBIDOR, [puerta(2.4, 3.15, -1, bisagra=3.15)]),
        tabique("z", BANO, DORM, FONDO, [puerta(4.4, 5.1, -1, bisagra=5.1)]),
        tabique("z", RECIBIDOR, 0, FONDO, [paso(4.3, 5.6)]),
    ]


def del_departamento(l):
    return {**l, "nivel": 0}


def en_planta_baja(l):
    return {**l, "nivel": 1}


def locales():
    departamento = [
        local("living", "Living comedor", [RECIBIDOR, ANCHO, 0, FONDO], [4.6, 3.95], [8.0, 0.6], exposicion=1.3),
        local("dormitorio", "Dormitorio", [0, RECIBIDOR, 0, DORM], [2.75, 3.0], [0.5, 1.75]),
        local("bano", "Baño", [0, BANO, DORM, FONDO], [1.0, 4.95], [1.0, 6.7], piso="caliza"),
        local("recibidor", "Recibidor", [BANO, RECIBIDOR, DORM, FONDO], [2.75, 5.3], [6.0, 5.0], exposicion=1.4),
        local("balcon", "Balcón", [0, ANCHO, -1.6, -M], CAMARA_BALCON, MIRA_BALCON, piso="deck", luces=False, exposicion=0.0),
    ]
    calle = [exterior("frente", "Frente", [5.8, LINEA - 3.3], [ANCHO / 2, 0, 4.0], altura=1.5),
             exterior("aereo", "Vista aérea", [-3.0, -7.0], [ANCHO / 2, EJE, 4.0], altura=15)]
    return [del_departamento(l) for l in departamento] + [en_planta_baja(l) for l in calle]


def pasos():
    return [{"id": "cocina", "local": "living", "nombre": "Cocina", "camara": [7.6, 4.0], "mira": [5.0, 6.7]}] + BALCONES[0]


def conexiones():
    return [
        conexion("living", "cocina", alto=None),
        conexion("living", "balcon", [6.0, 0]),
        conexion("living", "recibidor", [RECIBIDOR, 4.95]),
        conexion("recibidor", "dormitorio", [2.78, DORM]), conexion("recibidor", "bano", [BANO, 4.75]),
        conexion("dormitorio", "balcon", [1.95, 0]),
        conexion("recibidor", "frente", [2.68, FONDO]), conexion("frente", "aereo", alto=None),
    ] + BALCONES[1]


def baranda_de_barrotes(eje, c, a, b, alto=1.0, paso_barrote=0.11):
    """Baranda de hierro negro: pasamanos y barrotes verticales cada `paso_barrote`."""
    def rect(u0, u1, w):
        return [u0, u1, round(c - w, 4), round(c + w, 4)] if eje == "x" else [round(c - w, 4), round(c + w, 4), u0, u1]
    n = int((b - a) / paso_barrote)
    items = [["caja", "pasamanos", *rect(a, b, 0.025), alto - 0.04, alto, "metal_oscuro", {"bisel": 0.006}],
             ["caja", "zocalo_baranda", *rect(a, b, 0.015), 0.04, 0.08, "metal_oscuro"]]
    for k in range(n + 1):
        u = round(a + (b - a) * k / n, 4)
        items.append(["caja", "barrote", *rect(round(u - 0.008, 4), round(u + 0.008, 4), 0.008), 0.0, alto - 0.04, "metal_oscuro"])
    return items


def departamento():
    sofa, comedor_e = Marco(RECIBIDOR + M, 0, "e"), Marco(ANCHO - M, 0, "o")
    zf = FONDO - M
    isla = [["caja", "isla", 4.4, 6.6, 4.55, 5.1, 0, 0.87, "roble", {"bisel": 0.003}],
            ["caja", "isla_tapa", 4.35, 6.65, 4.5, 5.15, 0.87, 0.9, "mesada", {"bisel": 0.003}],
            ["mueble", "wooden_bowl_01", 5.9, 4.82, {"h": 0.9}], ["mueble", "modern_ceiling_lamp_01", 5.0, 4.82, {"h": ALTO - 0.7, "escala": 0.6}],
            ["mueble", "modern_ceiling_lamp_01", 6.0, 4.82, {"h": ALTO - 0.7, "escala": 0.6}]]
    living_cocina = (living(sofa, 1.9, sillones=1, largo_alfombra=2.4) + comedor(6.9, 7.9, 1.4, 3.2, lamparas=False)
                     + [comedor_e.cuadro(-2.3, h=1.6), cortina_x("cortina_living", M + 0.1, 3.9, 8.2), planta(8.3, 0.45)]
                     + espejar_z(cocina(RECIBIDOR + 0.9, ANCHO - M, zf, (5.6, 6.2), 7.0, ventana=None), zf) + isla)
    dormitorio = (cama(Marco(M, 0, "e"), 1.75, ancho=1.4) + placard(Marco(0, DORM - M, "n"), 0.1, 2.2)
                  + [cortina_x("cortina_dormitorio", M + 0.1, 1.0, 2.9), Marco(M, 0, "e").cuadro(1.75, h=1.95, escala=0.8)])
    bano = (vanitory(Marco(0, DORM + M, "s"), -1.2, -0.3) + inodoro(Marco(M, 0, "e"), 5.4)
            + toallero(Marco(BANO - M, 0, "o"), -5.6) + ducha(Marco(0, FONDO - M, "n"), 0.9, M, BANO - M, mampara_v=(M, 1.2)))
    recibidor = [Marco(RECIBIDOR - M, 0, "o").cuadro(-6.3, h=1.55), piso("bano", [0, BANO, DORM, FONDO], "damero")]
    return living_cocina + dormitorio + bano + recibidor


def balcon_y_palier():
    balcon = ([["caja", "losa_balcon", -M, ANCHO + M, -1.6, -M, -0.25, -0.02, "hormigon", {"bisel": 0.005}],
               ["caja", "jardinera", 0.1, 0.95, -1.5, -1.05, 0, 0.5, "roble", {"bisel": 0.004}], planta(0.52, -1.27, grande=False),
               ["caja", "jardinera", ANCHO - 0.95, ANCHO - 0.1, -1.5, -1.05, 0, 0.5, "roble", {"bisel": 0.004}],
               planta(ANCHO - 0.52, -1.27, grande=False),
               ["mueble", "mid_century_lounge_chair", 7.0, -0.85, 180],
               ["caja", "revestimiento_frente", 2.95, 3.85, -M - 0.03, -M, 0, ALTO, "roble"]]
              + baranda_de_barrotes("x", -1.57, -M + 0.03, ANCHO + M - 0.03)
              + baranda_de_barrotes("z", -M + 0.03, -1.55, -M) + baranda_de_barrotes("z", ANCHO + M - 0.03, -1.55, -M))
    palier = [piso("palier", [M, ANCHO - M, FONDO + M, EJE], "caliza"),
              ["caja", "caja_escalera", M, 2.6, FONDO + M, EJE, 0, ALTO, "muro"],
              ["caja", "puerta_escalera", 2.6, 2.63, 7.6, EJE, 0, 2.05, "roble", {"bisel": 0.003}],
              ["caja", "ascensor", ANCHO - M - 0.02, ANCHO - M, 7.7, EJE, 0, 2.1, "acero", {"bisel": 0.003}],
              ["caja", "palier_led", 3.0, 8.0, EJE - 0.08, EJE, ALTO - 0.02, ALTO, "led"]]
    return balcon + palier + borde_losa(-M, ANCHO + M, -M, EJE - 0.02, 0, lados="noe")


def planta_baja():
    fondo = ESPEJO + M
    vidriera = [["caja", "vidriera", M, 4.4, -0.01, 0.01, 0, ALTO, "vidrio"],
                ["caja", "vidriera_perfil", M, 4.4, -0.03, 0.03, ALTO - 0.06, ALTO, "metal_oscuro"]]
    vidriera += [["caja", "vidriera_parante", x - 0.025, x + 0.025, -0.03, 0.03, 0, ALTO, "metal_oscuro"] for x in (1.2, 2.3, 3.4)]
    cerramiento = [["caja", "muro_pb_o", -M, M, -M, fondo, -0.15, ALTO + 0.02, "muro"],
                   ["caja", "muro_pb_e", ANCHO - M, ANCHO + M, -M, fondo, -0.15, ALTO + 0.02, "muro"],
                   ["caja", "muro_pb_s", M, ANCHO - M, fondo - 2 * M, fondo, -0.15, ALTO + 0.02, "muro"],
                   ["caja", "muro_pb_n", 4.4, 4.9, -M, M, -0.15, ALTO + 0.02, "muro"],
                   ["caja", "dintel_cochera", 4.9, 8.1, -M, M, 2.4, ALTO + 0.02, "muro"],
                   ["caja", "muro_pb_n", 8.1, ANCHO - M, -M, M, -0.15, ALTO + 0.02, "muro"],
                   ["caja", "porton_cochera", 4.9, 8.1, -0.03, 0.03, 0, 2.4, "metal_oscuro", {"bisel": 0.004}],
                   ["caja", "muro_cochera", 4.4 - M, 4.4 + M, M, fondo - 2 * M, 0, ALTO, "muro"],
                   ["caja", "losa_pb", -M + 0.005, ANCHO + M - 0.005, -M + 0.005, fondo - 0.005, ALTO + 0.02, PISO - 0.02, "muro"],
                   ["caja", "cielorraso_pb", M, ANCHO - M, M, fondo - 2 * M, ALTO, ALTO + 0.02, "cielorraso"],
                   ["caja", "piso_hall", M, 4.4 - M, -M, fondo - 2 * M, -0.12, 0, "caliza"],
                   ["caja", "piso_cochera", 4.4 + M, ANCHO - M, -M, fondo - 2 * M, -0.12, 0, "hormigon"]]
    hall = [["caja", "muro_recepcion", M, 4.4 - M, 7.0, 7.2, 0, ALTO, "roble"],
            ["caja", "led_recepcion", 0.3, 4.1, 6.97, 7.0, ALTO - 0.05, ALTO - 0.03, "led"],
            ["caja", "banco_hall", M, M + 0.45, 2.5, 4.3, 0, 0.45, "roble", {"bisel": 0.01}],
            ["lampara_de_pie", "lampara_hall", 0.5, 5.2], planta(0.6, 0.7), planta(3.8, 6.5, grande=False)]
    hall += [["cilindro", "spot_hall_led", x, z, ALTO - 0.01, ALTO, 0.05, "led"] for x in (1.2, 3.2) for z in (1.5, 4.5)]
    acceso = [["caja", "senda", 1.6, 3.2, LINEA, -M, -0.16, -0.12, "vereda"],
              ["caja", "rampa_cochera", 4.9, 8.1, LINEA, -M, -0.17, -0.12, "hormigon"]]
    return (vidriera + cerramiento + hall + acceso + azotea(-M, ANCHO + M, -M, fondo, AZOTEA, (2.8, 6.0, 6.6, 9.8))
            + borde_losa(-M, ANCHO + M, -M, fondo, 0, lados="nsoe"))


def entorno():
    arboles = [["arbol", f"arbol_vereda{k}", x, LINEA - 1.2, {"alto": 7.5, "copa": 3.0}] for k, x in enumerate((-8, 1.0, 10.5, 18))]
    arboles += [["arbol", "arbol_fondo", 2.0, ESPEJO + 3.5, {"alto": 7, "copa": 3.0}], ["arbol", "arbol_fondo_e", 9.5, ESPEJO + 4.5, {"alto": 6, "copa": 2.6}]]
    cercos = [["caja", "cerco_o", LOTE[0] - 0.03, LOTE[0] + 0.03, LINEA, LOTE[3], -0.15, 1.8, "roble"],
              ["caja", "cerco_e", LOTE[1] - 0.03, LOTE[1] + 0.03, LINEA, LOTE[3], -0.15, 1.8, "roble"],
              ["caja", "cerco_s", LOTE[0], LOTE[1], LOTE[3] - 0.03, LOTE[3] + 0.03, -0.15, 1.8, "roble"]]
    vecinos = (vecino("vecino_o", -22, -4, -1.0, 16, 2) + vecino("vecino_e", 12.7, 30, -1.5, 15, 4)
               + vecino("vecino_frente_o", -24, 2, -34, -18, 3) + vecino("vecino_frente_e", 6, 28, -33, -18, 2))
    return arboles + cercos + vecinos + vereda_y_calle(-80, 90, LINEA, hacia=-1)


def copias():
    contrafrente = {"sz": -1, "dz": ESPEJO}
    return [contrafrente, {"dh": -PISO}, {**contrafrente, "dh": -PISO}]


def tour():
    return {
        "nota": "Edificio boutique de PB + 2 pisos, tipología de demo ficticia. Metros. X = este, Z = sur (norte en Z = 0). Generada por tools/tour-360/generar_tipologia.py.",
        "blend": "edificio-3-pisos", "nombre": "Edificio boutique de 3 pisos",
        "alto": ALTO, "espesor": 0.175, "alturaCamara": 1.5, "nivelCesped": -0.15,
        "niveles": [{"id": "p2", "nombre": "Piso 2 · departamento", "h": PISOS * PISO},
                    {"id": "pb", "nombre": "Planta baja", "h": 0.0, "planoDx": LOTE[1] - LOTE[0] + 1}],
        "lote": LOTE, "medianeras": False, "setos": False,
        "matas": [[-2.0, 1.0], [-2.0, 12.0], [ANCHO + 2.0, 2.0], [ANCHO + 2.0, 13.0], [5.5, ESPEJO + 3.0]],
        "locales": locales(), "pasos": pasos(), "muros": muros(),
        "techos": [{"rects": [[-M + 0.005, ANCHO + M - 0.005, -M + 0.005, EJE]]}],
        "copias": copias(),
        "conexiones": conexiones(),
        "muebles": {"departamento": departamento(), "balcon_y_palier": balcon_y_palier(),
                    "planta_baja": {"nivel": 1, "copiar": False, "items": planta_baja()},
                    "entorno": {"nivel": 1, "copiar": False, "items": entorno()}},
    }


def ficha(tour):
    por_planta = (ANCHO + 2 * M) * (ESPEJO + 2 * M)
    return {
        "nombre": "Edificio boutique de 3 pisos",
        "categoria": "MULTIFAMILIAR",
        "plantas": PISOS + 1,
        "unidades": 2 * PISOS,
        "ambientes": ambientes(tour["locales"]),
        "m2Cubiertos": round(por_planta * (PISOS + 1), 1),
        "m2CubiertosPorUnidad": round(ANCHO * FONDO, 1),
        "dormitorios": 1,
        "banos": 1,
        "descripcion": "Edificio boutique de planta baja y dos pisos con solo cuatro departamentos, uno al frente y otro al contrafrente por planta. "
                       "Cada unidad de un dormitorio abre living, cocina integrada con isla y dormitorio a un balcón corrido con baranda de hierro y jardineras; "
                       "hall vidriado, cochera y azotea común.",
    }
