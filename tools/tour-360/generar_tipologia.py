"""Escribe tour.json de una tipología y su ficha: python tools/tour-360/generar_tipologia.py <slug>.

Cada tipología es un módulo de tipologias/ con `tour()` y `ficha(tour)`. Deja:
  storage/demo/tour-<slug>-360/tour.json (+ clips/ y transiciones/ vacíos para exportar_app)
  storage/demo/typologies/<slug>.json
"""
import argparse
import importlib
import json
import os

RAIZ = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
DEMO = os.path.join(RAIZ, "storage", "demo")


def escribir(ruta, datos, si_falta=False):
    if si_falta and os.path.exists(ruta):
        return
    os.makedirs(os.path.dirname(ruta), exist_ok=True)
    with open(ruta, "w", encoding="utf-8", newline="\n") as f:
        json.dump(datos, f, ensure_ascii=False, indent=2)
        f.write("\n")


def completar(tour):
    """Altura de cámara de los locales de pisos altos y `alto` de las conexiones relativo al nivel del nodo `a`."""
    niveles = tour.get("niveles", [{"h": 0.0}])
    for l in tour["locales"]:
        if "nivel" in l and "altura" not in l:
            l["altura"] = round(niveles[l["nivel"]]["h"] + tour["alturaCamara"], 4)
    altura_de = {l["id"]: l["altura"] for l in tour["locales"] if "altura" in l}
    for p in tour["pasos"]:
        if p["local"] in altura_de and "altura" not in p:
            p["altura"] = altura_de[p["local"]]
    nivel_de = {l["id"]: l.get("nivel", 0) for l in tour["locales"]}
    nivel_de.update({p["id"]: nivel_de[p["local"]] for p in tour["pasos"]})
    for c in tour["conexiones"]:
        if "alto" in c:
            c["alto"] = round(c["alto"] + niveles[nivel_de[c["a"]]]["h"], 4)
    return tour


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("slug")
    slug = parser.parse_args().slug
    modulo = importlib.import_module("tipologias." + slug.replace("-", "_"))
    tour = completar(modulo.tour())
    carpeta = os.path.join(DEMO, f"tour-{slug}-360")
    escribir(os.path.join(carpeta, "tour.json"), tour)
    escribir(os.path.join(carpeta, "clips", "clips.json"), [], si_falta=True)
    escribir(os.path.join(carpeta, "transiciones", "transiciones.json"), {"hfovGrados": 75, "transiciones": []}, si_falta=True)
    escribir(os.path.join(DEMO, "typologies", f"{slug}.json"), {"slug": slug, **modulo.ficha(tour)})
    print(carpeta)


if __name__ == "__main__":
    main()
