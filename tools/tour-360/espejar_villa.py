"""Deriva el tour.json de una villa gemela espejando otra de este a oeste (tipología espejada del masterplan).

Uso: python tools/tour-360/espejar_villa.py storage/demo/tour-villa-6-360 storage/demo/tour-villa-2-360 villa2 "Villa 2"
"""
import json
import os
import sys

from transformar import Transformacion


def ancho_de_la_casa(t):
    xs = [m["c"] for m in t["muros"] if m["eje"] == "z"]
    return min(xs) + max(xs)


def main():
    carpeta_origen, destino, blend, nombre = sys.argv[1:5]
    with open(os.path.join(carpeta_origen, "tour.json"), encoding="utf-8") as archivo:
        origen = json.load(archivo)
    gemela = Transformacion(sx=-1, dx=ancho_de_la_casa(origen)).tour(origen)
    gemela.update(blend=blend, nombre=nombre,
                  nota=f"{nombre}: tipología de {origen['nombre']} espejada de este a oeste, casa de demo ficticia. Mismas convenciones de ejes.")
    os.makedirs(destino, exist_ok=True)
    with open(os.path.join(destino, "tour.json"), "w", encoding="utf-8") as archivo:
        json.dump(gemela, archivo, ensure_ascii=False, indent=1)
    print("TOUR", os.path.join(destino, "tour.json"), sum(len(v) for v in gemela["muebles"].values()), "muebles")


main()
