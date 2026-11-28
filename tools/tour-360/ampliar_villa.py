"""Deriva la tipología 5D (casa de demo ficticia) sumando a la Villa 6 un ala oeste de dormitorios:
pasillo z 5..7 y, a cada lado, copias espejadas o trasladadas del dormitorio y el baño originales.

Uso: python tools/tour-360/ampliar_villa.py storage/demo/tour-villa-6-360 storage/demo/tour-villa-7-360 villa7 "Villa 7"
"""
import json
import os
import sys

from transformar import Transformacion

OESTE = -16
PASILLO = (5, 7)
ESPESOR = 0.0875
NORTE = Transformacion(sx=-1)
SUR = Transformacion(sx=-1, sz=-1, dz=12)

COPIAS = [
    ("dormitorio", "dormitorio_2", "Dormitorio 2", NORTE),
    ("bano", "bano_2", "Baño 2", NORTE),
    ("dormitorio", "dormitorio_3", "Dormitorio 3", Transformacion(dx=OESTE)),
    ("dormitorio", "dormitorio_4", "Dormitorio 4", SUR),
    ("dormitorio", "dormitorio_5", "Dormitorio 5", Transformacion(sx=-1, dx=-6, sz=-1, dz=12)),
    ("bano", "bano_3", "Baño 3", Transformacion(sx=-1, dx=-6, sz=-1, dz=12)),
]
EN_SUITE = [("dormitorio_2", "bano_2"), ("dormitorio_5", "bano_3")]
PUERTAS_AL_PASILLO = {"dormitorio_2": [-3, 5], "dormitorio_3": [-13, 5], "dormitorio_4": [-3, 7], "dormitorio_5": [-9, 7]}


def por_clave(lista, **clave):
    return next(e for e in lista if all(e.get(k) == v for k, v in clave.items()))


def muro(eje, c, desde, hasta, exterior=0, vanos=()):
    return {"eje": eje, "c": c, "desde": desde, "hasta": hasta, "exterior": exterior, "vanos": list(vanos)}


def puerta(a, b, bisagra, hacia):
    return {"tipo": "puerta", "a": a, "b": b, "antepecho": 0, "dintel": 2.1, "hoja": {"bisagra": bisagra, "hacia": hacia}}


def vanos_de_la_copia(t, muro_original, rect):
    """Vanos del muro original que, ya transformados, caen sobre el frente de la copia."""
    return [v for v in t.muro(muro_original)["vanos"] if rect[0] <= v["a"] and v["b"] <= rect[1]]


def muros(origen, copias):
    originales = origen["muros"]
    norte, medio, sur = (por_clave(originales, eje="x", c=c) for c in (0, 5, 12))
    oeste = por_clave(originales, eje="z", c=0)
    en_suite = por_clave(originales, eje="z", c=6)

    def frente(t, original, rect, lado):
        return vanos_de_la_copia(t, original, rect) if t.sz == lado else []

    def vanos_al(original, lado):
        return [v for local, t in copias for v in frente(t, original, local["rect"], lado)]

    resto = [m for m in originales if m not in (norte, sur, oeste)]
    return [
        {**norte, "desde": OESTE - ESPESOR, "vanos": norte["vanos"] + vanos_al(norte, 1)},
        {**sur, "desde": OESTE - ESPESOR, "vanos": sur["vanos"] + vanos_al(norte, -1)},
        {**oeste, "exterior": 0, "vanos": [puerta(5.5, 6.5, 5.5, 1)]},
        *resto,
        muro("x", PASILLO[0], OESTE + ESPESOR, -ESPESOR, vanos=vanos_al(medio, 1)),
        muro("x", PASILLO[1], OESTE + ESPESOR, -ESPESOR, vanos=vanos_al(medio, -1)),
        muro("z", OESTE, ESPESOR, 12 - ESPESOR, 1, [{"tipo": "ventana", "a": 5.3, "b": 6.7, "antepecho": 0.9, "dintel": 2.2}]),
        NORTE.muro(en_suite),
        copias[-1][1].muro(en_suite),
        muro("z", -10, ESPESOR, PASILLO[0] - ESPESOR),
        muro("z", -6, PASILLO[1] + ESPESOR, 12 - ESPESOR),
    ]


def ampliar(origen, blend, nombre):
    locales = {l["id"]: l for l in origen["locales"]}
    copias = [({**t.nodo(locales[base]), "id": id_, "nombre": nombre_local}, t) for base, id_, nombre_local, t in COPIAS]
    pasillo = {"id": "pasillo", "nombre": "Pasillo", "m2": 32, "piso": "madera", "rect": [OESTE, 0, *PASILLO],
               "camara": [-6.0, 6.0], "mira": [-15.0, 6.0], "exposicion": 1.3, "spots": [[-13, -8, -3], [6]]}
    sin_ala = [l for l in origen["locales"] if l["id"] != "aereo"]
    aereo = {**locales["aereo"], "camara": [1.0, 26.0], "altura": 12, "mira": [1.0, 7.0, 1.5]}
    en_suite = por_clave(origen["conexiones"], a="dormitorio", b="bano")
    transformacion = {local["id"]: t for local, t in copias}
    terraza, *otros_decks = origen["deck"]
    return {
        **origen,
        "nota": f"{nombre}, casa de demo ficticia de 5 dormitorios: {origen['nombre']} con un ala oeste (tools/tour-360/ampliar_villa.py). "
                "Metros. Modelo: X = este, Z = sur (norte en Z = 0), altura aparte. Blender: X = x, Y = -z, Z = altura.",
        "blend": blend,
        "nombre": nombre,
        "locales": [
            *({**l, "rect": [OESTE - 0.9, *l["rect"][1:]]} if l["id"] == "terraza" else l for l in sin_ala),
            pasillo,
            *(local for local, _ in copias),
            aereo,
        ],
        "lote": [OESTE - 4.5, *origen["lote"][1:]],
        "deck": [[OESTE - 0.9, *terraza[1:]], *otros_decks],
        "matas": [p for p in origen["matas"] if p[0] > 0 or p[1] < 0] + [[OESTE - 2.9, 9.0], [-8.0, -3.8], [-12.5, 17.6]],
        "muebles": {**origen["muebles"], **{local["id"]: t.muebles(origen["muebles"][base]) for (local, t), (base, *_) in zip(copias, COPIAS)}},
        "muros": muros(origen, copias),
        "conexiones": [
            *origen["conexiones"],
            {"a": "living", "b": "pasillo", "punto": [0, 6.0], "alto": 1.1},
            *({"a": "pasillo", "b": local, "punto": punto, "alto": 1.1} for local, punto in PUERTAS_AL_PASILLO.items()),
            *({**transformacion[dormitorio].conexion(en_suite), "a": dormitorio, "b": bano} for dormitorio, bano in EN_SUITE),
        ],
    }


def main():
    carpeta_origen, destino, blend, nombre = sys.argv[1:5]
    with open(os.path.join(carpeta_origen, "tour.json"), encoding="utf-8") as archivo:
        origen = json.load(archivo)
    tour = ampliar(origen, blend, nombre)
    os.makedirs(destino, exist_ok=True)
    with open(os.path.join(destino, "tour.json"), "w", encoding="utf-8") as archivo:
        json.dump(tour, archivo, ensure_ascii=False, indent=1)
    print("TOUR", os.path.join(destino, "tour.json"), len(tour["locales"]), "locales", sum(len(v) for v in tour["muebles"].values()), "muebles")


main()
