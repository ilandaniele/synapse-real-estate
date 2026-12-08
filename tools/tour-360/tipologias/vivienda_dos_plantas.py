"""Vivienda unifamiliar en dos plantas: social y galería al jardín norte en planta baja, tres dormitorios arriba."""
from .kits import (ALTO, M, PISO, Marco, ambientes, baranda_vidrio, cama, caja_de_muros, cocina, comedor, conexion, corrediza, escalera_u,
                   escritorio, espejar_z, exterior, inodoro, living, local, muro, paso, piso, placard, planta, puerta, tabique, toallero, ducha,
                   vanitory, ventana, vereda_y_calle)

ANCHO, FONDO = 11.0, 8.5
LOTE = [-4, 15, -13, 13]
HUECO = (4.3 + M, 6.5 - M, 5.2 + M, FONDO - M)


def muros():
    pb = caja_de_muros(
        0, ANCHO, 0, FONDO,
        vanos_n=[corrediza(0.8, 4.4), corrediza(6.4, 10.2)],
        vanos_s=[ventana(1.1, 2.2, antepecho=1.05), ventana(7.0, 7.4, antepecho=1.6), puerta(8.8, 9.8, -1, bisagra=9.8)],
        vanos_o=[ventana(5.9, 7.3)],
        vanos_e=[ventana(0.7, 1.5, antepecho=1.0)])
    pb += [tabique("x", 5.2, 0, ANCHO, [paso(0.6, 3.6), paso(HUECO[0], 5.33, dintel=2.1), paso(7.2, 10.4)]),
           tabique("z", 4.3, 5.2, FONDO), tabique("z", 6.5, 5.2, FONDO),
           tabique("x", 6.9, 6.5, 8.1, [puerta(6.75, 7.5, 1)]), tabique("z", 8.1, 6.9, FONDO)]
    pa = caja_de_muros(
        0, ANCHO, 0, FONDO,
        vanos_n=[ventana(0.8, 3.6), ventana(5.0, 7.0), ventana(8.4, 10.4)],
        vanos_s=[ventana(4.7, 6.2, antepecho=1.0, dintel=2.4), ventana(7.9, 8.5, antepecho=1.5), ventana(9.3, 10.6)],
        vanos_o=[ventana(5.6, 6.4, antepecho=1.5, dintel=2.1)], nivel=1)
    pa += [tabique("x", 5.2, 0, ANCHO, [puerta(0.3, 1.1, 1), paso(2.6, 3.4), paso(HUECO[0], HUECO[1]), puerta(7.0, 7.8, 1), puerta(9.1, 9.9, 1)], nivel=1),
           tabique("z", 4.3, 0, FONDO, [puerta(4.2, 5.05, -1, bisagra=5.05)], nivel=1),
           tabique("x", 3.9, 4.3, ANCHO, [puerta(6.6, 7.45, -1, bisagra=7.45), puerta(7.9, 8.75, -1)], nivel=1),
           tabique("z", 7.7, 0, 3.9, nivel=1), tabique("z", 2.4, 5.2, FONDO, nivel=1), tabique("z", 6.5, 5.2, FONDO, nivel=1),
           tabique("z", 8.8, 5.2, FONDO, nivel=1)]
    return pb + pa


def locales():
    return [
        local("living", "Living comedor", [0, ANCHO, 0, 5.2], [4.3, 4.4], [0.5, 2.2], exposicion=1.4),
        local("cocina", "Cocina", [0, 4.3, 5.2, FONDO], [0.75, 5.75], [3.8, 8.0], piso="caliza", exposicion=1.1),
        local("hall", "Hall de entrada", [8.1, ANCHO, 5.2, FONDO], [9.4, 6.2], [8.4, 1.5], m2=12.3, exposicion=1.3),
        local("pasillo", "Pasillo · planta alta", [4.3, ANCHO, 3.9, 5.2], [5.9, 4.55], [10.8, 4.4], nivel=1, exposicion=1.3),
        local("dormitorio", "Dormitorio principal", [0, 4.3, 0, 5.2], [3.3, 4.4], [0.5, 2.2], nivel=1, exposicion=1.2),
        local("bano", "Baño en suite", [0, 2.4, 5.2, FONDO], [0.95, 6.7], [1.0, 8.4], piso="caliza", nivel=1, exposicion=1.2),
        local("dormitorio2", "Dormitorio 2", [4.3, 7.7, 0, 3.9], [7.0, 2.85], [4.5, 1.5], nivel=1, exposicion=1.2),
        local("dormitorio3", "Dormitorio 3", [7.7, ANCHO, 0, 3.9], [8.4, 2.85], [10.8, 1.5], nivel=1, exposicion=1.2),
        exterior("galeria", "Galería", [8.6, -1.7], [2.5, -0.5], rect=[-0.2, 11.2, -3.0, 0]),
        exterior("jardin", "Jardín", [5.5, -9.0], [5.5, 2.0], rect=[-4, 15, -13, -3.0]),
        exterior("frente", "Frente", [12.6, 11.6], [6.0, 6.5]),
        exterior("aereo", "Vista aérea", [-4.0, -6.0], [5.5, 4.2, 2.0], altura=10),
    ]


def pasos():
    return [{"id": "comedor", "local": "living", "nombre": "Comedor", "camara": [5.6, 4.3], "mira": [9.5, 1.0]}]


def conexiones():
    return [
        conexion("living", "comedor", alto=None),
        conexion("living", "cocina", [2.1, 5.2]), conexion("comedor", "hall", [8.8, 5.2]),
        conexion("living", "galeria", [2.6, 0]), conexion("comedor", "galeria", [8.3, 0]),
        conexion("galeria", "jardin", alto=None), conexion("hall", "frente", [9.3, FONDO]),
        conexion("jardin", "frente", [13.5, 4.0]), conexion("aereo", "jardin", alto=None),
        conexion("aereo", "galeria", alto=None),
        conexion("comedor", "pasillo", alto=1.4, via={"comedor": [4.86, 6.0], "pasillo": [4.86, 7.0]}),
        conexion("pasillo", "dormitorio", [4.3, 4.6]), conexion("pasillo", "dormitorio2", [7.0, 3.9]),
        conexion("pasillo", "dormitorio3", [8.3, 3.9]), conexion("dormitorio", "bano", [0.7, 5.2]),
    ]


def social():
    oeste, este = Marco(M, 0, "e"), Marco(ANCHO - M, 0, "o")
    return (living(oeste, 2.6)
            + comedor(6.4, 9.2, 2.15, 3.05, cabeceras=True)
            + [este.mueble("modern_wooden_cabinet", 0.27, -2.6), este.cuadro(-2.15), este.cuadro(-3.05),
               este.mueble("ceramic_vase_01", 0.27, -1.9, h=0.68, escala=0.8), planta(10.45, 0.55), planta(5.4, 0.45),
               ["cortinas", "cortina_living", "x", M + 0.1, 0.8, 4.4], ["cortinas", "cortina_comedor", "x", M + 0.1, 6.4, 10.2]])


def cocina_y_hall():
    zf = FONDO - M
    isla = [["caja", "isla", 1.05, 3.15, 6.25, 6.85, 0, 0.87, "roble", {"bisel": 0.003}],
            ["caja", "isla_tapa", 1.0, 3.2, 6.2, 6.9, 0.87, 0.9, "mesada", {"bisel": 0.003}],
            ["mueble", "wooden_bowl_01", 2.4, 6.55, {"h": 0.9}], ["mueble", "modern_ceiling_lamp_01", 1.6, 6.55, {"h": ALTO - 1.17}],
            ["mueble", "modern_ceiling_lamp_01", 2.6, 6.55, {"h": ALTO - 1.17}]]
    toilette = Marco(0, FONDO - M, "n")
    banito = Marco(8.1 - M, 0, "o")
    hall = Marco(ANCHO - M, 0, "o")
    consola = Marco(8.1 + M, 0, "e")
    return (espejar_z(cocina(M, 4.3 - M, zf, (1.25, 2.05), 3.0, heladera="o", ventana=(1.1, 2.2)), zf) + isla
            + inodoro(toilette, 7.65) + vanitory(banito, -7.6, -7.05) + toallero(banito, -7.85, h=1.3)
            + placard(hall, -7.6, -5.6, nombre="guardarropa")
            + [consola.caja("consola", 0, 0.35, 7.3, 8.25, 0.76, 0.8, "roble", bisel=0.004), consola.mueble("ceramic_vase_01", 0.18, 7.5, h=0.8, escala=0.7),
               consola.cuadro(7.78, h=1.55), planta(10.6, 8.0, grande=False)]
            + [piso("hall_toilette", [6.5, 8.1, 5.2, 6.9]), piso("toilette", [6.5, 8.1, 6.9, FONDO], "damero"),
               piso("escalera", [4.3, 6.5, 5.2, FONDO])]
            + escalera_u(*HUECO, PISO))


def planta_alta():
    dorm = Marco(M, 0, "e")
    dorm_e = Marco(4.3 - M, 0, "o")
    bano_s, bano_e = Marco(0, FONDO - M, "n"), Marco(2.4 - M, 0, "o")
    vest_o, vest_e = Marco(2.4 + M, 0, "e"), Marco(4.3 - M, 0, "o")
    d2, d3 = Marco(4.3 + M, 0, "e"), Marco(ANCHO - M, 0, "o")
    sur_dorms = Marco(0, 3.9 - M, "n")
    b2_s, b2_e = Marco(0, FONDO - M, "n"), Marco(8.8 - M, 0, "o")
    estudio = Marco(ANCHO - M, 0, "o")
    return (cama(dorm, 2.3) + [dorm.cuadro(1.85, h=1.95, escala=0.8), dorm.cuadro(2.75, h=1.95, escala=0.8)]
            + placard(dorm_e, -3.6, -0.3) + [["cortinas", "cortina_dormitorio", "x", M + 0.1, 0.8, 3.6], ["lampara_de_pie", "lampara_dormitorio", 0.45, 0.42]]
            + vanitory(bano_s, 0.25, 1.6, bachas=2) + inodoro(bano_e, -7.0) + ducha(bano_e, 0.9, -6.5, -5.2 - M, mampara_v=(-6.5, -5.2 - M))
            + toallero(Marco(M, 0, "e"), 7.4)
            + placard(vest_o, 5.6, 8.35, prof=0.55, nombre="vestidor_o") + placard(vest_e, -8.35, -5.6, prof=0.55, nombre="vestidor_e")
            + cama(d2, 1.55, ancho=1.4) + placard(sur_dorms, 4.5, 6.4) + [["cortinas", "cortina_dorm2", "x", M + 0.1, 5.0, 7.0], d2.cuadro(1.55, h=1.85, escala=0.7)]
            + cama(d3, -1.55, ancho=1.4) + placard(sur_dorms, 9.0, 10.8) + [["cortinas", "cortina_dorm3", "x", M + 0.1, 8.4, 10.4], d3.cuadro(-1.55, h=1.85, escala=0.7)]
            + vanitory(b2_e, -6.6, -5.7) + ducha(b2_s, 0.9, 6.5 + M, 7.6, mampara_v=(6.5 + M, 7.6)) + inodoro(b2_s, 8.25)
            + escritorio(estudio, -7.0) + [planta(9.2, 8.0)]
            + [piso("vestidor", [2.4, 4.3, 5.2, FONDO]), piso("bano2", [6.5, 8.8, 5.2, FONDO], "caliza"), piso("estudio", [8.8, ANCHO, 5.2, FONDO])]
            + baranda_vidrio("x", 5.2, HUECO[0], 5.33)
            + [planta(10.6, 4.6, grande=False), ["cuadro", 10.0, 3.9 + M + 0.004, 0, {"h": 1.6}]])


def exterior_lote():
    galeria = [["caja", "galeria_losa", -0.2, ANCHO + 0.2, -3.0, -M, ALTO + 0.02, PISO - 0.02, "hormigon", {"bisel": 0.01}],
               ["caja", "galeria_columna", 0.05, 0.2, -2.95, -2.8, 0, ALTO + 0.02, "metal_oscuro"],
               ["caja", "galeria_columna", ANCHO - 0.2, ANCHO - 0.05, -2.95, -2.8, 0, ALTO + 0.02, "metal_oscuro"],
               ["mueble", "outdoor_table_chair_set_01", 2.6, -1.5, 90], ["mueble", "potted_plant_01", 10.4, -0.5],
               ["reposera", "reposera_galeria", 7.0, -2.3]]
    frente = [["caja", "senda", 8.8, 9.8, FONDO + M, LOTE[3], -0.16, -0.12, "vereda"],
              ["caja", "escalon_entrada", 8.6, 10.0, FONDO + M, FONDO + 0.6, -0.16, -0.02, "caliza", {"bisel": 0.004}],
              ["caja", "cochera", 11.4, 14.0, 6.5, LOTE[3], -0.17, -0.12, "hormigon"]] + vereda_y_calle(LOTE[0] - 20, LOTE[1] + 20, LOTE[3])
    arboles = [["arbol", "arbol_vereda_o", 1.5, LOTE[3] + 1.2], ["arbol", "arbol_vereda_e", 12.5, LOTE[3] + 1.2, {"alto": 7, "copa": 3}],
               ["arbol", "arbol_fondo_o", -2.2, -10.5, {"alto": 8, "copa": 3.6}], ["arbol", "arbol_fondo_e", 13.2, -11.0, {"alto": 7, "copa": 3.2}],
               ["arbol", "arbol_lateral", 13.5, -3.0, {"alto": 5.5, "copa": 2.4}]]
    return galeria + frente + arboles


def tour():
    return {
        "nota": "Vivienda unifamiliar en dos plantas, tipología de demo ficticia. Metros. X = este, Z = sur (norte en Z = 0). Generada por tools/tour-360/generar_tipologia.py.",
        "blend": "vivienda-dos-plantas", "nombre": "Vivienda en dos plantas",
        "alto": ALTO, "espesor": 0.175, "alturaCamara": 1.5, "nivelCesped": -0.15,
        "niveles": [{"id": "pb", "nombre": "Planta baja", "h": 0.0}, {"id": "pa", "nombre": "Planta alta", "h": PISO, "planoDx": LOTE[1] - LOTE[0] + 1}],
        "lote": LOTE, "medianeras": False, "setos": False,
        "deck": [[-0.2, ANCHO + 0.2, -3.0, -M]],
        "matas": [[-3.0, -6.0], [-3.0, 3.0], [14.0, -7.0], [2.0, -12.0], [9.0, -12.2], [2.5, 11.5], [6.0, 11.8], [-3.0, 10.0]],
        "locales": locales(), "pasos": pasos(), "muros": muros(),
        "techos": [{"rects": [[-M, ANCHO + M, -M, HUECO[2]], [-M, HUECO[0], HUECO[2], FONDO + M], [HUECO[1], ANCHO + M, HUECO[2], FONDO + M],
                              [HUECO[0], HUECO[1], HUECO[3], FONDO + M]]},
                   {"nivel": 1, "rects": [[-M, ANCHO + M, -M, FONDO + M]]}],
        "conexiones": conexiones(),
        "muebles": {"social": social(), "cocina_hall": cocina_y_hall(), "planta_alta": {"nivel": 1, "items": planta_alta()},
                    "exterior": {"copiar": False, "items": exterior_lote()}},
    }


def ficha(tour):
    extras = [("Toilette", 1.6 * 1.6), ("Vestidor", 1.9 * 3.3), ("Baño 2", 2.3 * 3.3), ("Estudio", 2.2 * 3.3), ("Escalera", 2.2 * 3.3)]
    return {
        "nombre": "Vivienda en dos plantas",
        "categoria": "UNIFAMILIAR",
        "plantas": 2,
        "unidades": 1,
        "ambientes": ambientes(tour["locales"], extras),
        "m2Cubiertos": round(2 * ANCHO * FONDO, 1),
        "m2Semicubiertos": round((ANCHO + 0.4) * 3.0, 1),
        "dormitorios": 3,
        "banos": 2,
        "toilettes": 1,
        "descripcion": "Casa de dos plantas sobre lote de 19 × 26 m, con living comedor integrado que se abre a una galería y al jardín orientado al norte. "
                       "Arriba, suite principal con vestidor y baño propio, dos dormitorios con placard, baño completo y un estudio. "
                       "Cocina con isla, toilette de recepción y cochera descubierta al frente.",
    }
