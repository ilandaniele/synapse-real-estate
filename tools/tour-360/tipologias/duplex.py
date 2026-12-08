"""Dúplex: dos casas de dos plantas espejadas sobre una medianera común; el tour recorre la unidad oeste."""
from .kits import (ALTO, M, PISO, Marco, ambientes, baranda_vidrio, cama, caja_de_muros, cocina, comedor, conexion, corrediza, ducha,
                   escalera_u, escritorio, espejar_z, exterior, inodoro, living, local, paso, piso, placard, planta, puerta, tabique,
                   toallero, vanitory, ventana, vereda_y_calle)

ANCHO, FONDO = 7.5, 9.5
LOTE = [-3, 2 * ANCHO + 3, -10, 14]
HUECO = (5.3 + M, ANCHO - M, 5.0 + M, 8.3 - M)
MEDIO_HUECO = (HUECO[0] + HUECO[1]) / 2


def muros():
    pb = caja_de_muros(
        0, ANCHO, 0, FONDO,
        vanos_n=[corrediza(0.6, 3.4), corrediza(4.3, 7.0)],
        vanos_s=[ventana(1.0, 2.2, antepecho=1.05), puerta(4.0, 4.9, -1, bisagra=4.9), ventana(6.9, 7.3, antepecho=1.6)],
        vanos_o=[ventana(5.8, 7.0, antepecho=1.0)])
    pb += [tabique("x", 5.0, 0, ANCHO, [paso(0.6, 3.0), paso(3.75, 5.15), paso(HUECO[0], MEDIO_HUECO - 0.07, dintel=2.1)]),
           tabique("z", 3.6, 5.0, FONDO), tabique("z", 5.3, 5.0, FONDO, [puerta(8.5, 9.25, 1)]), tabique("x", 8.3, 5.3, ANCHO)]
    pa = caja_de_muros(
        0, ANCHO, 0, FONDO,
        vanos_n=[ventana(0.8, 3.4), ventana(5.0, 6.8)],
        vanos_s=[ventana(3.2, 4.6)],
        vanos_o=[ventana(6.9, 7.9, antepecho=1.5, dintel=2.1)], nivel=1)
    pa += [tabique("x", 3.9, 0, ANCHO, [puerta(3.3, 4.05, -1, bisagra=4.05), puerta(4.35, 5.1, -1)], nivel=1),
           tabique("x", 5.0, 0, ANCHO, [puerta(1.4, 2.15, 1, bisagra=2.15), puerta(2.6, 3.35, 1), paso(HUECO[0], HUECO[1])], nivel=1),
           tabique("z", 4.2, 0, 3.9, nivel=1), tabique("z", 2.4, 5.0, FONDO, nivel=1), tabique("z", 5.3, 5.0, FONDO, nivel=1),
           tabique("x", 8.3, 5.3, ANCHO, nivel=1)]
    return pb + pa


def locales():
    return [
        local("living", "Living comedor", [0, ANCHO, 0, 5.0], [4.3, 4.3], [0.5, 2.0], exposicion=1.4),
        local("cocina", "Cocina", [0, 3.6, 5.0, FONDO], [3.0, 5.9], [0.6, 8.8], piso="caliza", exposicion=1.1),
        local("hall", "Hall de entrada", [3.6, 5.3, 5.0, FONDO], [4.45, 6.0], [4.4, 9.4], exposicion=1.3),
        local("pasillo", "Pasillo · planta alta", [0, ANCHO, 3.9, 5.0], [3.1, 4.45], [0.3, 4.45], nivel=1, exposicion=1.3),
        local("dormitorio", "Dormitorio principal", [0, 4.2, 0, 3.9], [3.0, 3.0], [0.4, 1.4], nivel=1),
        local("dormitorio2", "Dormitorio 2", [4.2, ANCHO, 0, 3.9], [4.9, 2.7], [7.3, 1.2], nivel=1),
        local("dormitorio3", "Dormitorio 3 / estudio", [2.4, 5.3, 5.0, FONDO], [4.4, 5.9], [3.0, 9.2], nivel=1),
        local("bano", "Baño", [0, 2.4, 5.0, FONDO], [1.6, 6.7], [0.5, 9.2], piso="caliza", nivel=1),
        exterior("jardin", "Jardín", [3.7, -7.0], [3.7, 2.0], rect=[LOTE[0], ANCHO, LOTE[2], 0]),
        exterior("frente", "Frente", [ANCHO, 15.4], [ANCHO, 5.0]),
        exterior("aereo", "Vista aérea", [-7.0, -10.0], [ANCHO, 5.0, 2.0], altura=12),
    ]


def pasos():
    return [{"id": "comedor", "local": "living", "nombre": "Comedor", "camara": [6.9, 1.0], "mira": [0.5, 3.5]}]


def conexiones():
    escalera = {"pasillo": [MEDIO_HUECO - 0.54, 7.0]}
    return [
        conexion("living", "comedor", alto=None),
        conexion("living", "cocina", [1.8, 5.0]), conexion("comedor", "hall", [4.45, 5.0]),
        conexion("living", "jardin", [2.0, 0]), conexion("comedor", "jardin", [5.6, 0]),
        conexion("hall", "frente", [4.45, FONDO]), conexion("jardin", "frente", [-1.5, 4.5]),
        conexion("aereo", "jardin", alto=None),
        conexion("living", "pasillo", alto=1.4, via={"living": [MEDIO_HUECO - 0.54, 6.0], **escalera}),
        conexion("pasillo", "dormitorio", [3.68, 3.9]), conexion("pasillo", "dormitorio2", [4.72, 3.9]),
        conexion("pasillo", "dormitorio3", [2.98, 5.0]), conexion("pasillo", "bano", [1.78, 5.0]),
    ]


def planta_baja():
    oeste, este = Marco(M, 0, "e"), Marco(ANCHO - M, 0, "o")
    zf = FONDO - M
    isla = [["caja", "isla", 1.0, 2.6, 6.7, 7.3, 0, 0.87, "roble", {"bisel": 0.003}],
            ["caja", "isla_tapa", 0.95, 2.65, 6.65, 7.35, 0.87, 0.9, "mesada", {"bisel": 0.003}],
            ["mueble", "wooden_bowl_01", 2.1, 7.0, {"h": 0.9}], ["mueble", "modern_ceiling_lamp_01", 1.4, 7.0, {"h": ALTO - 1.17}],
            ["mueble", "modern_ceiling_lamp_01", 2.2, 7.0, {"h": ALTO - 1.17}]]
    toilette_s, toilette_e = Marco(0, FONDO - M, "n"), Marco(ANCHO - M, 0, "o")
    return (living(oeste, 2.5) + comedor(4.8, 6.6, 2.0, 2.9)
            + [este.mueble("modern_wooden_cabinet", 0.27, -2.45), este.cuadro(-2.0), este.cuadro(-2.9),
               este.mueble("ceramic_vase_01", 0.27, -1.8, h=0.68, escala=0.8), planta(7.0, 4.55),
               ["cortinas", "cortina_living", "x", M + 0.1, 0.6, 3.4], ["cortinas", "cortina_comedor", "x", M + 0.1, 4.3, 7.0]]
            + espejar_z(cocina(M, 3.6 - M, zf, (1.3, 1.9), 2.8, heladera="o", ventana=(1.0, 2.2)), zf) + isla
            + placard(Marco(3.6 + M, 0, "e"), 7.0, 8.6, prof=0.4, nombre="guardarropa") + [Marco(5.3 - M, 0, "o").cuadro(-6.4, h=1.55)]
            + vanitory(toilette_s, 6.1, 6.6) + inodoro(toilette_e, -8.9) + toallero(toilette_s, 5.65, h=1.3)
            + [piso("toilette", [5.3, ANCHO, 8.3, FONDO], "damero"), piso("escalera", [5.3, ANCHO, 5.0, 8.3])]
            + escalera_u(*HUECO, PISO))


def planta_alta():
    d1, d1_e = Marco(M, 0, "e"), Marco(4.2 - M, 0, "o")
    d2 = Marco(ANCHO - M, 0, "o")
    sur_dorms = Marco(0, 3.9 - M, "n")
    d3_o, d3_e = Marco(2.4 + M, 0, "e"), Marco(5.3 - M, 0, "o")
    bano_o, bano_e, bano_s = Marco(M, 0, "e"), Marco(2.4 - M, 0, "o"), Marco(0, FONDO - M, "n")
    return (cama(d1, 1.75) + placard(sur_dorms, 0.9, 3.0) + escritorio(d1_e, -1.6)
            + [["cortinas", "cortina_dormitorio", "x", M + 0.1, 0.8, 3.4], d1.cuadro(1.75, h=1.95, escala=0.8)]
            + cama(d2, -1.6, ancho=1.4) + placard(sur_dorms, 5.4, 7.3) + [["cortinas", "cortina_dorm2", "x", M + 0.1, 5.0, 6.8], d2.cuadro(-1.6, h=1.85, escala=0.7)]
            + cama(d3_e, -7.6, ancho=1.0) + escritorio(d3_o, 6.4) + [["cortinas", "cortina_dorm3", "x", FONDO - M - 0.1, 3.2, 4.6]]
            + vanitory(bano_o, 5.4, 6.4) + inodoro(bano_o, 7.4) + toallero(bano_e, -6.9)
            + ducha(bano_s, 0.9, M, 2.4 - M, mampara_v=(M, 1.5))
            + [planta(0.45, 4.45, grande=False), Marco(0, 3.9 + M, "s").cuadro(-2.0, h=1.6)]
            + baranda_vidrio("x", 5.0, HUECO[0], MEDIO_HUECO - 0.07))


def frente_unidad():
    """Lo que se repite en la unidad espejada: alero al jardín, senda, cochera y revestimiento de madera."""
    return [["caja", "alero", -0.2, ANCHO, -1.4, -M, ALTO + 0.02, PISO - 0.02, "hormigon", {"bisel": 0.01}],
            ["mueble", "outdoor_table_chair_set_01", 2.0, -1.4, 90], ["reposera", "reposera_deck", 5.0, -2.2],
            ["caja", "senda", 4.0, 4.9, FONDO + M, LOTE[3], -0.16, -0.12, "vereda"],
            ["caja", "escalon_entrada", 3.85, 5.05, FONDO + M, FONDO + 0.6, -0.16, -0.02, "caliza", {"bisel": 0.004}],
            ["caja", "cochera", 0.3, 2.9, FONDO + 0.2, LOTE[3], -0.17, -0.12, "hormigon"],
            ["caja", "revestimiento_madera", 5.3, ANCHO, FONDO + M, FONDO + M + 0.03, PISO, PISO + ALTO, "roble"]]


def exterior_lote():
    return [["caja", "cerco_jardines", ANCHO - 0.03, ANCHO + 0.03, LOTE[2] + 0.5, -M - 0.01, -0.15, 1.6, "roble"],
            ["arbol", "arbol_vereda_o", 2.0, LOTE[3] + 1.2], ["arbol", "arbol_vereda_e", 13.0, LOTE[3] + 1.2, {"alto": 7, "copa": 3}],
            ["arbol", "arbol_fondo_o", -1.5, -8.5, {"alto": 7.5, "copa": 3.2}], ["arbol", "arbol_fondo_e", 16.5, -8.0, {"alto": 6.5, "copa": 2.8}]] + vereda_y_calle(LOTE[0] - 20, LOTE[1] + 20, LOTE[3])


def tour():
    return {
        "nota": "Dúplex de dos unidades espejadas, tipología de demo ficticia. Metros. X = este, Z = sur (norte en Z = 0). Generada por tools/tour-360/generar_tipologia.py.",
        "blend": "duplex", "nombre": "Dúplex",
        "alto": ALTO, "espesor": 0.175, "alturaCamara": 1.5, "nivelCesped": -0.15,
        "niveles": [{"id": "pb", "nombre": "Planta baja", "h": 0.0}, {"id": "pa", "nombre": "Planta alta", "h": PISO, "planoDx": LOTE[1] - LOTE[0] + 1}],
        "lote": LOTE, "medianeras": False, "setos": False,
        "deck": [[-0.2, ANCHO - 0.03, -2.6, -M], [ANCHO + 0.03, 2 * ANCHO + 0.2, -2.6, -M]],
        "matas": [[-2.0, -5.0], [-2.0, 3.0], [17.0, -4.0], [17.0, 3.0], [3.5, -9.0], [11.5, -9.0]],
        "locales": locales(), "pasos": pasos(), "muros": muros(),
        "techos": [{"rects": [[-M, ANCHO, -M, HUECO[2]], [-M, HUECO[0], HUECO[2], FONDO + M], [HUECO[1], ANCHO, HUECO[2], FONDO + M],
                              [HUECO[0], HUECO[1], HUECO[3], FONDO + M]]},
                   {"nivel": 1, "rects": [[-M, ANCHO, -M, FONDO + M]]}],
        "copias": [{"sx": -1, "dx": 2 * ANCHO}],
        "conexiones": conexiones(),
        "muebles": {"planta_baja": planta_baja(), "planta_alta": {"nivel": 1, "items": planta_alta()}, "frente": frente_unidad(),
                    "exterior": {"copiar": False, "items": exterior_lote()}},
    }


def ficha(tour):
    return {
        "nombre": "Dúplex",
        "categoria": "BIFAMILIAR",
        "plantas": 2,
        "unidades": 2,
        "ambientes": ambientes(tour["locales"], [("Toilette", 2.2 * 1.2), ("Escalera", 2.2 * 3.3)]),
        "m2Cubiertos": round(2 * 2 * ANCHO * FONDO, 1),
        "m2CubiertosPorUnidad": round(2 * ANCHO * FONDO, 1),
        "dormitorios": 3,
        "banos": 1,
        "toilettes": 1,
        "descripcion": "Dos casas gemelas de dos plantas unidas por una medianera, cada una con jardín propio al norte, deck y cochera al frente. "
                       "Abajo, living comedor abierto al jardín, cocina con isla y toilette; arriba, dos dormitorios con placard, "
                       "un tercer dormitorio o estudio y baño completo.",
    }
