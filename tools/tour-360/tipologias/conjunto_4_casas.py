"""Conjunto de cuatro casas de una planta enfrentadas sobre una senda común, con espacio verde al norte y estacionamiento al sur; el tour recorre la casa noroeste."""
from .kits import (ALTO, M, PISO, Marco, ambientes, caja_de_muros, cama, cocina, comedor, conexion, corrediza, cortina_x, cortina_z, ducha,
                   exterior, inodoro, living, local, paso, piso, placard, planta, puerta, tabique, toallero, vanitory, ventana, vereda_y_calle)

ANCHO, FONDO = 10.0, 9.0
SENDA = (13.4, 14.6)
ESPEJO = 2 * ANCHO + 8.0
FILA = FONDO + 3.0
LINEA = 27.5
LOTE = [-8, ESPEJO + 8, -10, LINEA]
ESTACIONAMIENTO = (8.0, 20.0, 22.5, LINEA - 0.5)


def muros():
    casa = caja_de_muros(
        0, ANCHO, 0, FONDO,
        vanos_n=[ventana(1.2, 3.6), ventana(7.3, 8.9, antepecho=1.05)],
        vanos_s=[ventana(0.9, 2.5), ventana(4.0, 5.0, antepecho=1.6, dintel=2.1), ventana(7.0, 8.8)],
        vanos_o=[corrediza(0.7, 4.0), ventana(6.0, 8.0)],
        vanos_e=[ventana(1.2, 2.6, antepecho=1.05), puerta(4.75, 5.65, -1, bisagra=5.65)])
    return casa + [tabique("x", 4.6, 0, ANCHO, [paso(3.95, 5.95)]),
                   tabique("z", 6.2, 0, 4.6, [paso(1.0, 3.9)]),
                   tabique("z", 3.4, 4.6, FONDO, [puerta(4.75, 5.55, -1)]),
                   tabique("x", 5.8, 3.4, ANCHO, [puerta(3.75, 4.5, 1), puerta(5.85, 6.65, 1)]),
                   tabique("z", 5.6, 5.8, FONDO)]


def locales():
    return [
        local("living", "Living comedor", [0, 6.2, 0, 4.6], [5.5, 3.9], [0.4, 1.6], exposicion=1.3),
        local("cocina", "Cocina", [6.2, ANCHO, 0, 4.6], [8.0, 3.7], [7.8, 0.3], piso="caliza", exposicion=1.1),
        local("pasillo", "Hall y pasillo", [3.4, ANCHO, 4.6, 5.8], [5.2, 5.2], [3.6, 5.2], exposicion=1.4),
        local("dormitorio", "Dormitorio principal", [0, 3.4, 4.6, FONDO], [0.6, 5.7], [3.0, 7.6]),
        local("dormitorio2", "Dormitorio 2", [5.6, ANCHO, 5.8, FONDO], [7.0, 6.4], [9.6, 7.6]),
        local("bano", "Baño", [3.4, 5.6, 5.8, FONDO], [4.4, 6.5], [4.5, 8.9], piso="caliza"),
        exterior("jardin", "Jardín", [-4.0, 2.4], [3.0, 2.4], rect=[LOTE[0], 0, -1.5, FILA - 1.5]),
        exterior("senda", "Senda común", [SENDA[0] - 0.4, 5.2], [ANCHO, 5.2]),
        exterior("acceso", "Acceso y estacionamiento", [14.0, 28.6], [14.0, 0.0]),
        exterior("aereo", "Vista aérea", [-16.0, -18.0], [14.0, 10.5, 0.0], altura=22),
    ]


def conexiones():
    return [
        conexion("living", "cocina", [6.2, 2.4]), conexion("living", "pasillo", [4.95, 4.6]),
        conexion("cocina", "pasillo", [6.2, 3.2], via={"living": [5.4, 3.6]}),
        conexion("pasillo", "dormitorio", [3.4, 5.15]), conexion("pasillo", "bano", [4.12, 5.8]),
        conexion("pasillo", "dormitorio2", [6.25, 5.8]),
        conexion("living", "jardin", [0, 2.3]), conexion("pasillo", "senda", [ANCHO, 5.2]),
        conexion("senda", "acceso", [14.0, 16.0]),
        conexion("aereo", "jardin", alto=None), conexion("aereo", "senda", alto=None), conexion("aereo", "acceso", alto=None),
    ]


def interior():
    living_s = Marco(0, 4.6 - M, "n")
    isla = [["caja", "isla", 7.3, 8.9, 2.2, 2.75, 0, 0.87, "roble", {"bisel": 0.003}],
            ["caja", "isla_tapa", 7.25, 8.95, 2.15, 2.8, 0.87, 0.9, "mesada", {"bisel": 0.003}],
            ["mueble", "wooden_bowl_01", 8.4, 2.47, {"h": 0.9}], ["mueble", "modern_ceiling_lamp_01", 7.7, 2.47, {"h": ALTO - 1.17}],
            ["mueble", "modern_ceiling_lamp_01", 8.5, 2.47, {"h": ALTO - 1.17}]]
    living_y_cocina = (living(living_s, 1.95, sillones=1, largo_alfombra=2.8) + comedor(4.2, 5.8, 1.3, 2.3)
                       + [cortina_z("cortina_living", M + 0.1, 0.7, 4.0), cortina_x("cortina_norte", M + 0.1, 1.2, 3.6), planta(5.85, 0.4)]
                       + cocina(6.2 + M, ANCHO - M, M, (7.8, 8.4), 6.8, ventana=(7.3, 8.9)) + isla)
    pasillo = [Marco(0, 4.6 + M, "s").cuadro(-7.8, h=1.55), Marco(0, 4.6 + M, "s").cuadro(-8.6, h=1.55), planta(9.6, 5.45, grande=False)]
    dormitorio = (cama(Marco(3.4 - M, 0, "o"), -7.05) + placard(Marco(0, 4.6 + M, "s"), -2.3, -0.1)
                  + [cortina_z("cortina_dormitorio", M + 0.1, 6.0, 8.0), cortina_x("cortina_dorm_sur", FONDO - M - 0.1, 0.9, 2.5)])
    dormitorio2 = (cama(Marco(ANCHO - M, 0, "o"), -7.4, ancho=1.4) + placard(Marco(5.6 + M, 0, "e"), 6.9, 8.8)
                   + [cortina_x("cortina_dorm2", FONDO - M - 0.1, 7.0, 8.8)])
    bano_e = Marco(5.6 - M, 0, "o")
    bano = (vanitory(bano_e, -7.0, -6.1) + inodoro(bano_e, -7.6) + toallero(Marco(3.4 + M, 0, "e"), 7.0)
            + ducha(Marco(0, FONDO - M, "n"), 0.9, 3.4 + M, 5.6 - M, mampara_v=(3.4 + M, 4.6)))
    return living_y_cocina + pasillo + dormitorio + dormitorio2 + bano + [piso("bano", [3.4, 5.6, 5.8, FONDO], "damero")]


def frente_casa():
    """Lo que se repite en cada casa: entrada desde la senda, revestimiento de madera, alero al jardín y árbol propio."""
    return [["caja", "senda_casa", ANCHO + M, SENDA[0], 4.75, 5.65, -0.16, -0.12, "vereda"],
            ["caja", "escalon_entrada", ANCHO + M, ANCHO + 0.7, 4.6, 5.8, -0.16, -0.02, "caliza", {"bisel": 0.004}],
            ["caja", "revestimiento_madera", ANCHO + M, ANCHO + M + 0.03, 5.95, FONDO + M, -0.12, PISO - 0.02, "roble"],
            ["caja", "alero", -1.6, -M, 0.3, 4.4, ALTO + 0.02, PISO - 0.02, "hormigon", {"bisel": 0.01}],
            ["mueble", "outdoor_table_chair_set_01", -1.6, 6.5, 0], ["reposera", "reposera_jardin", -6.0, 4.6],
            planta(ANCHO + 0.5, 4.2), ["arbol", "arbol_jardin", -5.5, 7.8, {"alto": 6.5, "copa": 2.6}]]


def cerco(nombre, x0, x1, z0, z1):
    return ["caja", nombre, x0, x1, z0, z1, -0.15, 1.6, "roble"]


def comun():
    x0, x1, e0, e1 = LOTE[0], LOTE[1], ESPEJO, ESPEJO + 8
    cercos = [cerco("cerco_o", x0 - 0.03, x0 + 0.03, -1.5, FILA + FONDO + 1.5), cerco("cerco_e", x1 - 0.03, x1 + 0.03, -1.5, FILA + FONDO + 1.5)]
    for z in (-1.5, FILA - 1.5, FILA + FONDO + 1.5):
        cercos += [cerco("cerco_jardin", x0, -M - 0.01, z - 0.03, z + 0.03), cerco("cerco_jardin", ESPEJO + M + 0.01, x1, z - 0.03, z + 0.03)]
    ea, eb, ez0, ez1 = ESTACIONAMIENTO
    cocheras = [["caja", "estacionamiento", ea, eb, ez0, ez1, -0.17, -0.12, "hormigon"]]
    cocheras += [["caja", "linea_cochera", round(ea + 0.4 + 2.8 * k, 2), round(ea + 0.5 + 2.8 * k, 2), ez0 + 0.4, ez1 - 0.6, -0.12, -0.115, "pintura"]
                 for k in range(5)]
    for x in (ea + 0.2, eb - 0.2):
        cocheras += [["cilindro", "pergola_poste", x, z, -0.12, 2.6, 0.06, "metal_oscuro"] for z in (ez0 + 0.3, ez1 - 0.3)]
    cocheras += [["caja", "pergola_viga", ea, eb, ez0 + 0.2, ez0 + 0.4, 2.45, 2.65, "metal_oscuro"],
                 ["caja", "pergola_viga", ea, eb, ez1 - 0.4, ez1 - 0.2, 2.45, 2.65, "metal_oscuro"]]
    cocheras += [["caja", "pergola_listón", round(ea + 0.3 * k, 2), round(ea + 0.3 * k + 0.06, 2), ez0, ez1, 2.65, 2.75, "roble"]
                 for k in range(int((eb - ea) / 0.3) + 1)]
    senda = [["caja", "senda_comun", *SENDA, -7.0, ez0, -0.16, -0.12, "vereda"],
             ["caja", "plaza", 10.5, 17.5, -8.5, -4.5, -0.16, -0.12, "vereda"]]
    senda += [["cilindro", "farol", SENDA[1] + 0.35, z, -0.15, 0.75, 0.06, "metal_oscuro"] for z in (-2.5, 3.0, 9.0, 15.0, 21.0)]
    senda += [["cilindro", "farol_luz", SENDA[1] + 0.35, z, 0.72, 0.76, 0.05, "led"] for z in (-2.5, 3.0, 9.0, 15.0, 21.0)]
    verde = [["caja", "banco", 11.2, 13.0, -7.9, -7.45, 0.0, 0.45, "roble", {"bisel": 0.01}],
             ["caja", "banco", 15.0, 16.8, -7.9, -7.45, 0.0, 0.45, "roble", {"bisel": 0.01}],
             ["arbol", "arbol_plaza", 14.0, -9.2, {"alto": 8, "copa": 3.4}], ["arbol", "arbol_verde_o", 3.0, -6.5],
             ["arbol", "arbol_verde_e", 25.0, -6.0, {"alto": 7, "copa": 3}], ["arbol", "arbol_senda", 11.0, 10.5, {"alto": 5.5, "copa": 2.2}],
             ["arbol", "arbol_senda", 17.0, 10.5, {"alto": 5.5, "copa": 2.2}]]
    muro_frente = [["caja", "muro_frente", x0, ea, LINEA - 0.15, LINEA, -0.15, 1.2, "hormigon", {"bisel": 0.005}],
                   ["caja", "muro_frente", eb, x1, LINEA - 0.15, LINEA, -0.15, 1.2, "hormigon", {"bisel": 0.005}]]
    calle = [["arbol", "arbol_vereda", x, LINEA + 1.3, {"alto": 7, "copa": 3}] for x in (-4.0, 6.0, 22.0, 32.0)] + vereda_y_calle(x0 - 30, x1 + 30, LINEA)
    return cercos + cocheras + senda + verde + muro_frente + calle


def tour():
    return {
        "nota": "Conjunto de cuatro casas de una planta, tipología de demo ficticia. Metros. X = este, Z = sur (norte en Z = 0). Generada por tools/tour-360/generar_tipologia.py.",
        "blend": "conjunto-4-casas", "nombre": "Conjunto de 4 casas",
        "alto": ALTO, "espesor": 0.175, "alturaCamara": 1.5, "nivelCesped": -0.15,
        "lote": LOTE, "medianeras": False, "setos": False,
        "deck": [[-3.6, -M, 0.3, 4.4], [-3.6, -M, FILA + 0.3, FILA + 4.4], [ESPEJO + M, ESPEJO + 3.6, 0.3, 4.4], [ESPEJO + M, ESPEJO + 3.6, FILA + 0.3, FILA + 4.4]],
        "matas": [[-7.0, -0.5], [-7.0, FILA + 7.5], [ESPEJO + 7.0, -0.5], [ESPEJO + 7.0, FILA + 7.5], [11.5, 1.0], [16.5, 1.0], [11.5, 19.0], [16.5, 19.0]],
        "locales": locales(), "pasos": [], "muros": muros(),
        "techos": [{"rects": [[-M, ANCHO + M, -M, FONDO + M]]}],
        "copias": [{"dz": FILA}, {"sx": -1, "dx": ESPEJO}, {"sx": -1, "dx": ESPEJO, "dz": FILA}],
        "conexiones": conexiones(),
        "muebles": {"casa": interior(), "frente": frente_casa(), "comun": {"copiar": False, "items": comun()}},
    }


def ficha(tour):
    return {
        "nombre": "Conjunto de 4 casas",
        "categoria": "CONJUNTO",
        "plantas": 1,
        "unidades": 4,
        "ambientes": ambientes(tour["locales"]),
        "m2Cubiertos": round(4 * ANCHO * FONDO, 1),
        "m2CubiertosPorUnidad": round(ANCHO * FONDO, 1),
        "dormitorios": 2,
        "banos": 1,
        "descripcion": "Cuatro casas de una planta enfrentadas sobre una senda peatonal arbolada, con jardín privado y deck hacia el oeste o el este. "
                       "Un espacio verde común con bancos al norte y un estacionamiento con pérgola sobre la calle completan el conjunto. "
                       "Cada casa tiene living comedor abierto al jardín, cocina con isla, dos dormitorios y baño completo.",
    }
