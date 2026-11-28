"""Deriva el tour.json de una villa gemela espejando otra de este a oeste (tipología espejada del masterplan).

Uso: python tools/tour-360/espejar_villa.py storage/demo/tour-villa-6-360 storage/demo/tour-villa-2-360 villa2 "Villa 2"
"""
import json
import os
import sys

LARGO_REPOSERA = 0.68

FIRMAS = {
    "mueble": ["asset", "x", "z", "mira", "h", "escala", "variante"],
    "cuadro": ["x", "z", "mira", "h", "escala"],
    "caja": ["nombre", "x0", "x1", "z0", "z1", "h0", "h1", "material", "bisel", "giro", "blanda", "abierta", "espesor"],
    "mesa": ["nombre", "x0", "x1", "z0", "z1", "alto", "material"],
    "cilindro": ["nombre", "x", "z", "h0", "h1", "radio", "material", "giro"],
    "cuenco": ["nombre", "x0", "x1", "z0", "z1", "h0", "h1", "material", "radio", "pared"],
    "libros": ["nombre", "x", "z", "h", "giro"],
    "lampara_de_pie": ["nombre", "x", "z"],
    "cortinas": ["nombre", "eje", "t", "a", "b", "vuelo"],
    "modulos_bajos": ["nombre", "x0", "x1", "z_fondo", "z_frente", "alto", "hueco", "frente_sur"],
    "griferia": ["nombre", "x", "z", "h", "largo", "hacia_z"],
    "reposera": ["nombre", "x0", "z0"],
}


class Espejo:
    def __init__(self, ancho):
        self.ancho = ancho

    def x(self, x):
        return round(self.ancho - x, 4)

    def tramo(self, a, b):
        return self.x(b), self.x(a)

    def punto(self, p):
        return [self.x(p[0]), *p[1:]]

    def rect(self, r):
        return [*self.tramo(r[0], r[1]), r[2], r[3]]

    def mueble(self, funcion, entrada):
        *posicionales, = entrada
        nombrados = posicionales.pop() if posicionales and isinstance(posicionales[-1], dict) else {}
        d = {**dict(zip(FIRMAS[funcion], posicionales)), **nombrados}
        if "x" in d:
            d["x"] = self.x(d["x"])
        if "x0" in d and "x1" in d:
            d["x0"], d["x1"] = self.tramo(d["x0"], d["x1"])
        if funcion == "reposera":
            d["x0"] = round(self.ancho - d["x0"] - LARGO_REPOSERA, 4)
        if "mira" in d:
            d["mira"] = (-d["mira"]) % 360
        if isinstance(d.get("giro"), list):
            gx, gy, gz = d["giro"]
            d["giro"] = [gx, -gy, -gz]
        elif "giro" in d:
            d["giro"] = -d["giro"]
        if d.get("hueco"):
            d["hueco"] = list(self.tramo(*d["hueco"]))
        if funcion == "cortinas":
            if d["eje"] == "x":
                d["a"], d["b"] = self.tramo(d["a"], d["b"])
            else:
                d["t"] = self.x(d["t"])
        cantidad = len(posicionales)
        salida = [funcion, *(d[n] for n in FIRMAS[funcion][:cantidad])]
        resto = {n: d[n] for n in nombrados}
        return salida + [resto] if resto else salida

    def muro(self, m):
        m = json.loads(json.dumps(m))
        if m["eje"] == "x":
            m["desde"], m["hasta"] = self.tramo(m["desde"], m["hasta"])
            for vano in m["vanos"]:
                vano["a"], vano["b"] = self.tramo(vano["a"], vano["b"])
                if "hoja" in vano:
                    vano["hoja"]["bisagra"] = self.x(vano["hoja"]["bisagra"])
        else:
            m["c"] = self.x(m["c"])
            m["exterior"] = -m["exterior"]
            for vano in m["vanos"]:
                if "hoja" in vano:
                    vano["hoja"]["hacia"] = -vano["hoja"]["hacia"]
        return m

    def nodo(self, n):
        n = dict(n)
        for clave in ("camara", "mira"):
            if clave in n:
                n[clave] = self.punto(n[clave])
        if "rect" in n:
            n["rect"] = self.rect(n["rect"])
        if "spots" in n:
            xs, zs = n["spots"]
            n["spots"] = [sorted(self.x(x) for x in xs), zs]
        return n

    def conexion(self, c):
        c = dict(c)
        if "punto" in c:
            c["punto"] = self.punto(c["punto"])
        if "via" in c:
            c["via"] = {k: self.punto(p) for k, p in c["via"].items()}
        return c

    def tour(self, t):
        return {
            **t,
            "locales": [self.nodo(n) for n in t["locales"]],
            "pasos": [self.nodo(n) for n in t["pasos"]],
            "lote": [*self.tramo(t["lote"][0], t["lote"][1]), *t["lote"][2:]],
            "piscina": self.rect(t["piscina"]),
            "deck": [self.rect(r) for r in t["deck"]],
            "matas": [self.punto(p) for p in t["matas"]],
            "muebles": {local: [self.mueble(e[0], e[1:]) for e in entradas] for local, entradas in t["muebles"].items()},
            "muros": [self.muro(m) for m in t["muros"]],
            "conexiones": [self.conexion(c) for c in t["conexiones"]],
        }


def ancho_de_la_casa(t):
    xs = [m["c"] for m in t["muros"] if m["eje"] == "z"]
    return min(xs) + max(xs)


def main():
    carpeta_origen, destino, blend, nombre = sys.argv[1:5]
    with open(os.path.join(carpeta_origen, "tour.json"), encoding="utf-8") as archivo:
        origen = json.load(archivo)
    gemela = Espejo(ancho_de_la_casa(origen)).tour(origen)
    gemela.update(blend=blend, nombre=nombre,
                  nota=f"{nombre}: tipología de {origen['nombre']} espejada de este a oeste, casa de demo ficticia. Mismas convenciones de ejes.")
    os.makedirs(destino, exist_ok=True)
    with open(os.path.join(destino, "tour.json"), "w", encoding="utf-8") as archivo:
        json.dump(gemela, archivo, ensure_ascii=False, indent=1)
    print("TOUR", os.path.join(destino, "tour.json"), sum(len(v) for v in gemela["muebles"].values()), "muebles")


main()
