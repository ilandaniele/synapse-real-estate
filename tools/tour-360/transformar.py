"""Mueve y espeja datos de tour.json (muebles, muros, nodos, conexiones): x' = sx·x + dx, z' = sz·z + dz, con sx y sz en ±1."""
import json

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


def argumentos(funcion, entrada):
    """[*posicionales, {nombrados}] -> (dict con todo, cantidad de posicionales, nombres de los nombrados)."""
    posicionales = list(entrada)
    nombrados = posicionales.pop() if posicionales and isinstance(posicionales[-1], dict) else {}
    return {**dict(zip(FIRMAS[funcion], posicionales)), **nombrados}, len(posicionales), list(nombrados)


class Transformacion:
    def __init__(self, sx=1, dx=0.0, sz=1, dz=0.0):
        self.sx, self.dx, self.sz, self.dz = sx, dx, sz, dz

    def x(self, x):
        return round(self.sx * x + self.dx, 4)

    def z(self, z):
        return round(self.sz * z + self.dz, 4)

    def tramo_x(self, a, b):
        return tuple(sorted((self.x(a), self.x(b))))

    def tramo_z(self, a, b):
        return tuple(sorted((self.z(a), self.z(b))))

    def punto(self, p):
        return [self.x(p[0]), self.z(p[1]), *p[2:]]

    def rect(self, r):
        return [*self.tramo_x(r[0], r[1]), *self.tramo_z(r[2], r[3])]

    def mira(self, grados):
        if self.sx < 0:
            grados = -grados
        if self.sz < 0:
            grados = 180 - grados
        return grados % 360

    def giro(self, giro):
        if isinstance(giro, list):
            gx, gy, gz = giro
            if self.sx < 0:
                gy, gz = -gy, -gz
            if self.sz < 0:
                gx, gz = -gx, -gz
            return [gx, gy, gz]
        return giro * self.sx * self.sz

    def mueble(self, funcion, entrada):
        d, cantidad, nombrados = argumentos(funcion, entrada)
        for clave in ("x",):
            if clave in d:
                d[clave] = self.x(d[clave])
        for clave in ("z", "z_fondo", "z_frente"):
            if clave in d:
                d[clave] = self.z(d[clave])
        if "x0" in d and "x1" in d:
            d["x0"], d["x1"] = self.tramo_x(d["x0"], d["x1"])
        if "z0" in d and "z1" in d:
            d["z0"], d["z1"] = self.tramo_z(d["z0"], d["z1"])
        if funcion == "reposera":
            d["x0"] = round(self.x(d["x0"]) - LARGO_REPOSERA, 4) if self.sx < 0 else self.x(d["x0"])
            d["z0"] = self.z(d["z0"])
        if "mira" in d:
            d["mira"] = self.mira(d["mira"])
        if "giro" in d:
            d["giro"] = self.giro(d["giro"])
        if d.get("hueco"):
            d["hueco"] = list(self.tramo_x(*d["hueco"]))
        if "frente_sur" in d and self.sz < 0:
            d["frente_sur"] = not d["frente_sur"]
        if "hacia_z" in d:
            d["hacia_z"] *= self.sz
        if funcion == "cortinas":
            if d["eje"] == "x":
                d["t"] = self.z(d["t"])
                d["a"], d["b"] = self.tramo_x(d["a"], d["b"])
            else:
                d["t"] = self.x(d["t"])
                d["a"], d["b"] = self.tramo_z(d["a"], d["b"])
        salida = [funcion, *(d[n] for n in FIRMAS[funcion][:cantidad])]
        resto = {n: d[n] for n in nombrados}
        return salida + [resto] if resto else salida

    def muro(self, m):
        m = json.loads(json.dumps(m))
        a_lo_largo, a_lo_ancho = (self.tramo_x, self.z) if m["eje"] == "x" else (self.tramo_z, self.x)
        signo_ancho = self.sz if m["eje"] == "x" else self.sx
        bisagra = self.x if m["eje"] == "x" else self.z
        m["c"] = a_lo_ancho(m["c"])
        m["desde"], m["hasta"] = a_lo_largo(m["desde"], m["hasta"])
        m["exterior"] *= signo_ancho
        for vano in m["vanos"]:
            vano["a"], vano["b"] = a_lo_largo(vano["a"], vano["b"])
            if "hoja" in vano:
                vano["hoja"]["bisagra"] = bisagra(vano["hoja"]["bisagra"])
                vano["hoja"]["hacia"] *= signo_ancho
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
            n["spots"] = [sorted(self.x(x) for x in xs), sorted(self.z(z) for z in zs)]
        return n

    def conexion(self, c):
        c = dict(c)
        if "punto" in c:
            c["punto"] = self.punto(c["punto"])
        if "via" in c:
            c["via"] = {k: self.punto(p) for k, p in c["via"].items()}
        return c

    def muebles(self, entradas):
        return [self.mueble(e[0], e[1:]) for e in entradas]

    def tour(self, t):
        return {
            **t,
            "locales": [self.nodo(n) for n in t["locales"]],
            "pasos": [self.nodo(n) for n in t["pasos"]],
            "lote": self.rect(t["lote"]),
            "piscina": self.rect(t["piscina"]),
            "deck": [self.rect(r) for r in t["deck"]],
            "matas": [self.punto(p) for p in t["matas"]],
            "muebles": {local: self.muebles(entradas) for local, entradas in t["muebles"].items()},
            "muros": [self.muro(m) for m in t["muros"]],
            "conexiones": [self.conexion(c) for c in t["conexiones"]],
        }
