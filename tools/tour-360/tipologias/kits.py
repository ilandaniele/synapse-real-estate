"""Piezas para escribir el tour.json de una tipología: muros con vanos, locales y muebles armados contra una pared."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from transformar import Transformacion  # noqa: E402

ESPESOR = 0.175
M = ESPESOR / 2
ALTO = 2.8
PISO = 3.07
CAMARA = 1.5


def r(v):
    return round(v, 4)


# ───────────── Muros y vanos ─────────────

def ventana(a, b, antepecho=0.9, dintel=2.2):
    return {"tipo": "ventana", "a": a, "b": b, "antepecho": antepecho, "dintel": dintel}


def corrediza(a, b, dintel=2.4):
    return {"tipo": "corrediza", "a": a, "b": b, "antepecho": 0, "dintel": dintel}


def paso(a, b, dintel=2.4):
    return {"tipo": "paso", "a": a, "b": b, "antepecho": 0, "dintel": dintel}


def puerta(a, b, hacia, bisagra=None):
    """Hoja abierta a 90° del lado de `bisagra` (a por defecto), apoyada hacia el lado `hacia` (±1) del muro."""
    return {"tipo": "puerta", "a": a, "b": b, "antepecho": 0, "dintel": 2.1, "hoja": {"bisagra": a if bisagra is None else bisagra, "hacia": hacia}}


def muro(eje, c, desde, hasta, exterior=0, vanos=(), nivel=0):
    m = {"eje": eje, "c": c, "desde": r(desde), "hasta": r(hasta), "exterior": exterior, "vanos": list(vanos)}
    return {**m, "nivel": nivel} if nivel else m


def fachada_x(c, x0, x1, hacia_adentro, vanos=(), nivel=0):
    """Muro exterior paralelo a X: cubre las esquinas."""
    return muro("x", c, x0 - M, x1 + M, hacia_adentro, vanos, nivel)


def fachada_z(c, z0, z1, hacia_adentro, vanos=(), nivel=0):
    """Muro exterior paralelo a Z: entra entre las fachadas X."""
    return muro("z", c, z0 + M, z1 - M, hacia_adentro, vanos, nivel)


def tabique(eje, c, a, b, vanos=(), nivel=0):
    return muro(eje, c, a + M, b - M, 0, vanos, nivel)


def caja_de_muros(x0, x1, z0, z1, vanos_n=(), vanos_s=(), vanos_o=(), vanos_e=(), nivel=0):
    return [fachada_x(z0, x0, x1, 1, vanos_n, nivel), fachada_x(z1, x0, x1, -1, vanos_s, nivel),
            fachada_z(x0, z0, z1, 1, vanos_o, nivel), fachada_z(x1, z0, z1, -1, vanos_e, nivel)]


# ───────────── Locales ─────────────

def spots(rect, separacion=3.3):
    x0, x1, z0, z1 = rect

    def ejes(a, b):
        n = max(1, round((b - a) / separacion))
        return [r(a + (b - a) * (k + 0.5) / n) for k in range(n)]
    return [ejes(x0, x1), ejes(z0, z1)]


def local(id_, nombre, rect, camara, mira, piso="madera", nivel=0, exposicion=1.2, luces=True, m2=None):
    x0, x1, z0, z1 = rect
    l = {"id": id_, "nombre": nombre, "m2": m2 if m2 is not None else r((x1 - x0) * (z1 - z0)), "rect": list(rect),
         "camara": list(camara), "mira": list(mira), "exposicion": exposicion}
    if piso:
        l["piso"] = piso
    if luces:
        l["spots"] = spots(rect)
    return {**l, "nivel": nivel} if nivel else l


def exterior(id_, nombre, camara, mira, rect=None, altura=None, exposicion=-0.6):
    """Con `altura` se marca nivel 0 para que exportar_app use esa altura de cámara."""
    l = {"id": id_, "nombre": nombre, "m2": None, "camara": list(camara), "mira": list(mira), "exposicion": exposicion}
    if rect:
        l["rect"] = list(rect)
    return {**l, "altura": altura, "nivel": 0} if altura is not None else l


def conexion(a, b, punto=None, alto=1.1, via=None):
    """`alto` se mide desde el piso del nivel de `a` (generar_tipologia lo pasa a altura absoluta); sin `alto` es un aro en el piso."""
    c = {"a": a, "b": b}
    if punto:
        c["punto"] = list(punto)
    if alto is not None:
        c["alto"] = alto
    return {**c, "via": via} if via else c


def balcones_por_piso(camara, mira, pisos, piso_tour, arriba, abajo, altura_camara=1.5):
    """Vista desde el balcón `balcon` en cada piso y flechas para subir (en `arriba`) y bajar (en `abajo`) de a un piso."""
    def id_de(n):
        return "balcon" if n == piso_tour else f"balcon-p{n}"
    pasos = [{"id": id_de(n), "local": "balcon", "nombre": f"Balcón · piso {n}", "camara": list(camara), "mira": list(mira),
              "altura": round(n * PISO + altura_camara, 4)} for n in range(1, pisos + 1) if n != piso_tour]
    entre_pisos = [conexion(id_de(n), id_de(n + 1), alto=round((n - piso_tour + 0.5) * PISO + altura_camara, 4),
                            via={id_de(n): list(arriba), id_de(n + 1): list(abajo)}) for n in range(1, pisos)]
    return pasos, entre_pisos


# ───────────── Muebles contra una pared ─────────────

class Marco:
    """Coordenadas de mueble: `u` se aleja de la cara interior del muro y `v` corre a lo largo; `frente` es hacia dónde mira (n, s, e, o)."""
    EJES = {"e": ((1, 0), (0, 1)), "s": ((0, 1), (-1, 0)), "o": ((-1, 0), (0, -1)), "n": ((0, -1), (1, 0))}
    MIRA = {"e": 90, "s": 0, "o": 270, "n": 180}

    def __init__(self, x, z, frente):
        self.x, self.z, self.frente = x, z, frente
        (self.ux, self.uz), (self.vx, self.vz) = self.EJES[frente]

    def p(self, u, v):
        return r(self.x + u * self.ux + v * self.vx), r(self.z + u * self.uz + v * self.vz)

    def rect(self, u0, u1, v0, v1):
        (xa, za), (xb, zb) = self.p(u0, v0), self.p(u1, v1)
        return [min(xa, xb), max(xa, xb), min(za, zb), max(za, zb)]

    def mira(self, m=90):
        return (m - 90 + self.MIRA[self.frente]) % 360

    def giro(self, g):
        """Inclinación [gx, gy, 0] expresada para frente este, girada al frente del marco."""
        bu, bv = g[0], -g[1]
        return [r(bu * self.ux + bv * self.vx), r(-(bu * self.uz + bv * self.vz)), g[2]]

    def caja(self, nombre, u0, u1, v0, v1, h0, h1, material, **kw):
        if "giro" in kw:
            kw["giro"] = self.giro(kw["giro"])
        return ["caja", nombre, *self.rect(u0, u1, v0, v1), h0, h1, material, *([kw] if kw else [])]

    def cuenco(self, nombre, u0, u1, v0, v1, h0, h1, material, **kw):
        return ["cuenco", nombre, *self.rect(u0, u1, v0, v1), h0, h1, material, kw]

    def cilindro(self, nombre, u, v, h0, h1, radio, material):
        return ["cilindro", nombre, *self.p(u, v), h0, h1, radio, material]

    def mueble(self, asset, u, v, mira=90, **kw):
        return ["mueble", asset, *self.p(u, v), self.mira(mira), *([kw] if kw else [])]

    def cuadro(self, v, h=1.6, escala=1.0):
        return ["cuadro", *self.p(0.004, v), self.mira(90), {"h": h, "escala": escala}]

    def grifo(self, nombre, v, h, largo=0.16):
        return [self.cilindro(nombre + "_cuerpo", 0.06, v, h, h + 0.3, 0.012, "cromo"),
                self.caja(nombre + "_pico", 0.06, 0.06 + largo, v - 0.01, v + 0.01, h + 0.28, h + 0.3, "cromo", bisel=0.006)]


def cama(m, v, ancho=1.6, largo=2.0, mesas=True):
    """Cabecera contra el muro del marco, centrada en `v`."""
    a, fin = ancho / 2, largo + 0.2125
    items = [
        m.caja("cabecera", 0.005, 0.1, v - a - 0.38, v + a + 0.38, 0.2, 1.25, "lino", bisel=0.03, blanda=True),
        m.caja("cama_base", 0.1125, fin + 0.0, v - a - 0.18, v + a + 0.18, 0.12, 0.3, "roble", bisel=0.006),
        m.caja("cama_zocalo", 0.3125, fin - 0.2, v - a + 0.02, v + a - 0.02, 0, 0.12, "zocalo_mueble"),
        m.caja("colchon", 0.1525, fin - 0.04, v - a, v + a, 0.3, 0.56, "lino_blanco", bisel=0.07, blanda=True),
        m.caja("acolchado", 0.8625, fin + 0.0, v - a - 0.04, v + a + 0.04, 0.36, 0.61, "lino", bisel=0.07, blanda=True),
        m.caja("pie_de_cama", fin - 0.55, fin + 0.02, v - a - 0.06, v + a + 0.06, 0.4, 0.635, "lino_oliva", bisel=0.06, blanda=True),
        m.caja("alfombra_cama", 1.0, fin + 0.9, v - a - 0.75, v + a + 0.75, 0, 0.012, "yute", bisel=0.004),
    ]
    almohadas = [(v - a + 0.12, v - 0.06), (v + 0.06, v + a - 0.12)] if ancho >= 1.3 else [(v - 0.36, v + 0.36)]
    items += [m.caja("almohada", 0.1525, 0.7525, v0, v1, 0.52, 0.8, "lino_blanco", bisel=0.11, blanda=True, giro=[0, -25, 0]) for v0, v1 in almohadas]
    if ancho >= 1.3:
        items.append(m.mueble("throw_pillows_01", 0.8625, v, 90, h=0.6))
    if mesas:
        for lado, adorno, escala in ((-1, "ceramic_vase_01", 0.7), (1, "wooden_bowl_01", 0.8)):
            items += [m.mueble("side_table_tall_01", 0.3325, v + lado * (a + 0.45)),
                      m.mueble(adorno, 0.3325, v + lado * (a + 0.45), h=0.76, escala=escala)]
    return items


def placard(m, v0, v1, prof=0.6, alto=2.4, nombre="placard"):
    """Placard de roble con puertas de ~0,55 m, juntas y tiradores."""
    hojas = max(1, round((v1 - v0) / 0.55))
    ancho = (v1 - v0) / hojas
    items = [m.caja(nombre, 0.005, prof, v0, v1, 0, alto, "roble", bisel=0.004),
             m.caja(nombre + "_zocalo", prof - 0.06, prof + 0.001, v0 + 0.01, v1 - 0.01, 0, 0.08, "zocalo_mueble")]
    for k in range(1, hojas):
        t = v0 + k * ancho
        items.append(m.caja(nombre + "_junta", prof, prof + 0.003, t - 0.002, t + 0.002, 0.08, alto - 0.01, "zocalo_mueble"))
    for k in range(hojas):
        t = v0 + (k + 0.5) * ancho + (0.2 if k % 2 == 0 else -0.2) * min(1, ancho / 0.55)
        items.append(m.caja(nombre + "_tirador", prof, prof + 0.025, t - 0.01, t + 0.01, 0.95, 1.35, "metal_oscuro", bisel=0.004))
    return items


def escritorio(m, v):
    return [m.mueble("wooden_table_02", 0.36, v, 90), m.mueble("dining_chair_02", 0.95, v, 270),
            m.mueble("ceramic_vase_01", 0.25, v - 0.4, h=0.8, escala=0.6), ["libros", "libros_escritorio", *m.p(0.3, v + 0.3), 0.8, {"giro": 20}],
            m.cuadro(v, h=1.55)]


def living(m, v, sillones=2, largo_alfombra=3.4):
    """Sofá contra el muro mirando al frente del marco, mesa ratona, sillones enfrentados y lámpara de pie."""
    items = [
        m.mueble("sofa_03", 0.52, v, 90),
        m.mueble("modern_coffee_table_01", 1.95, v, 90),
        m.mueble("wooden_bowl_01", 1.95, v - 0.2, h=0.39),
        ["libros", "libros_ratona", *m.p(1.95, v + 0.25), 0.39, {"giro": 12}],
        m.caja("alfombra_living", 0.66, 0.66 + largo_alfombra, v - 1.9, v + 1.9, 0, 0.012, "yute", bisel=0.004),
        m.mueble("side_table_tall_01", 0.36, v + 1.72),
        m.mueble("ceramic_vase_01", 0.36, v + 1.72, h=0.76),
        ["lampara_de_pie", "lampara_living", *m.p(0.42, v - 1.75)],
        m.cuadro(v - 0.55, h=1.75),
        m.cuadro(v + 0.55, h=1.75),
    ]
    for lado, mira in ((1, 235), (-1, 305))[:sillones]:
        items.append(m.mueble("mid_century_lounge_chair", 0.66 + largo_alfombra - 0.55, v + lado * 1.35, mira))
    return items


def tv(m, v, escala=1.0):
    return [m.mueble("modern_wooden_cabinet", 0.27 * escala + 0.005, v, 90, escala=escala),
            m.caja("tv", 0.02, 0.05, v - 0.62, v + 0.62, 1.0, 1.72, "vitro", bisel=0.004),
            m.caja("tv_marco", 0.005, 0.02, v - 0.6, v + 0.6, 1.02, 1.7, "metal_oscuro"),
            m.mueble("potted_plant_02", 0.27 * escala, v + 0.95 * escala, h=0.68 * escala, escala=0.55)]


def comedor(x0, x1, z0, z1, lamparas=True, cabeceras=False):
    """Mesa y sillas a lo largo del lado mayor; las lámparas cuelgan sobre el eje."""
    items = [["mesa", "mesa_comedor", x0, x1, z0, z1, 0.76]]
    largo_x = x1 - x0 >= z1 - z0
    a, b = (x0, x1) if largo_x else (z0, z1)
    n = max(1, int((b - a) / 0.75))
    centro = ((x0 + x1) / 2, (z0 + z1) / 2)
    for k in range(n):
        t = r(a + (b - a) * (k + 0.5) / n)
        if largo_x:
            items += [["mueble", "dining_chair_02", t, r(z0 - 0.23), 0], ["mueble", "dining_chair_02", t, r(z1 + 0.23), 180]]
        else:
            items += [["mueble", "dining_chair_02", r(x0 - 0.23), t, 90], ["mueble", "dining_chair_02", r(x1 + 0.23), t, 270]]
    if cabeceras:
        items += ([["mueble", "dining_chair_02", r(x0 - 0.22), centro[1], 90], ["mueble", "dining_chair_02", r(x1 + 0.22), centro[1], 270]] if largo_x
                  else [["mueble", "dining_chair_02", centro[0], r(z0 - 0.22), 0], ["mueble", "dining_chair_02", centro[0], r(z1 + 0.22), 180]])
    items += [["mueble", "wooden_bowl_01", *centro, {"h": 0.76}], ["mueble", "ceramic_vase_01", r(centro[0] - 0.4 * largo_x), r(centro[1] - 0.4 * (not largo_x)), {"h": 0.76}]]
    if lamparas:
        for d in (-0.6, 0.6):
            p = (r(centro[0] + d), centro[1]) if largo_x else (centro[0], r(centro[1] + d))
            items.append(["mueble", "modern_ceiling_lamp_01", *p, {"h": ALTO - 1.17}])
    return items


def cocina(x0, x1, zf, bacha, anafe, heladera="e", ventana=None):
    """Cocina lineal contra el muro norte de cara `zf`, mirando al sur: bajo mesada, alacenas fuera de `ventana`, campana y heladera."""
    xa, xb = (x0, x1 - 0.82) if heladera == "e" else (x0 + 0.82, x1) if heladera == "o" else (x0, x1)
    ba, bb = bacha
    items = [["modulos_bajos", "bajomesada", xa, xb, zf, r(zf + 0.62), 0.87, {"hueco": [ba, bb]}],
             ["caja", "mesada", xa, ba, zf, r(zf + 0.65), 0.87, 0.9, "mesada", {"bisel": 0.003}],
             ["caja", "mesada", bb, xb, zf, r(zf + 0.65), 0.87, 0.9, "mesada", {"bisel": 0.003}],
             ["caja", "mesada_fondo", ba, bb, zf, r(zf + 0.1525), 0.87, 0.9, "mesada", {"bisel": 0.003}],
             ["caja", "mesada_frente", ba, bb, r(zf + 0.5325), r(zf + 0.65), 0.87, 0.9, "mesada", {"bisel": 0.003}],
             ["caja", "bacha", r(ba - 0.005), r(bb + 0.005), r(zf + 0.1475), r(zf + 0.5375), 0.68, 0.895, "acero", {"abierta": True, "espesor": 0.004}],
             ["griferia", "grifo_cocina", r((ba + bb) / 2), r(zf + 0.0825), 0.9, 0.2, 1],
             ["caja", "anafe", r(anafe - 0.38), r(anafe + 0.38), r(zf + 0.12), r(zf + 0.58), 0.9, 0.906, "vitro", {"bisel": 0.002}],
             ["caja", "campana", r(anafe - 0.45), r(anafe + 0.45), zf, r(zf + 0.5), 1.62, 1.7, "acero", {"bisel": 0.004}],
             ["caja", "campana_chimenea", r(anafe - 0.16), r(anafe + 0.16), zf, r(zf + 0.26), 1.7, ALTO, "acero", {"bisel": 0.004}],
             ["caja", "revestimiento", xa, xb, zf, r(zf + 0.008), 0.9, 1.45, "mesada"]]
    huecos = sorted([(anafe - 0.47, anafe + 0.47)] + ([ventana] if ventana else []))
    t = xa
    for a, b in huecos + [(xb, xb)]:
        if a - t > 0.35:
            n = max(1, round((a - t) / 0.6))
            items.append(["caja", "alacena", r(t), r(a), zf, r(zf + 0.35), 1.5, 2.2, "roble", {"bisel": 0.003}])
            items += [["caja", "alacena_junta", r(t + (a - t) * k / n - 0.002), r(t + (a - t) * k / n + 0.002), r(zf + 0.35), r(zf + 0.353), 1.5, 2.2, "zocalo_mueble"] for k in range(1, n)]
        t = max(t, b)
    if heladera:
        h0 = x1 - 0.8 if heladera == "e" else x0 + 0.02
        items += [["caja", "heladera", r(h0), r(h0 + 0.78), r(zf + 0.01), r(zf + 0.7), 0.02, 2.0, "acero", {"bisel": 0.008}],
                  ["caja", "heladera_puerta", r(h0 + 0.005), r(h0 + 0.775), r(zf + 0.705), r(zf + 0.75), 0.9, 1.995, "acero", {"bisel": 0.006}],
                  ["caja", "heladera_freezer", r(h0 + 0.005), r(h0 + 0.775), r(zf + 0.705), r(zf + 0.75), 0.025, 0.89, "acero", {"bisel": 0.006}],
                  ["caja", "heladera_manija", r(h0 + 0.06), r(h0 + 0.08), r(zf + 0.76), r(zf + 0.79), 1.0, 1.7, "cromo", {"bisel": 0.006}],
                  ["caja", "heladera_manija", r(h0 + 0.06), r(h0 + 0.08), r(zf + 0.76), r(zf + 0.79), 0.35, 0.8, "cromo", {"bisel": 0.006}]]
    items += [["mueble", "wooden_bowl_01", r(xa + 0.45), r(zf + 0.35), {"h": 0.9}], ["mueble", "potted_plant_02", r(xb - 0.3), r(zf + 0.3), {"h": 0.9, "escala": 0.45}]]
    return items


def espejar_z(items, z):
    """Misma cocina (u otro conjunto) contra un muro sur: refleja respecto de la recta Z = z."""
    return Transformacion(sz=-1, dz=2 * z).muebles(items)


def espejar_x(items, x):
    return Transformacion(sx=-1, dx=2 * x).muebles(items)


def inodoro(m, v):
    return [m.caja("inodoro", 0.02, 0.56, v - 0.18, v + 0.18, 0.08, 0.4, "ceramica", bisel=0.1, blanda=True),
            m.caja("inodoro_tapa", 0.04, 0.56, v - 0.18, v + 0.18, 0.4, 0.43, "ceramica", bisel=0.012, blanda=True),
            m.caja("inodoro_mochila", 0.0, 0.012, v - 0.12, v + 0.12, 1.0, 1.16, "cromo", bisel=0.004)]


def vanitory(m, v0, v1, bachas=1):
    centro = (v0 + v1) / 2
    ejes = [centro] if bachas == 1 else [v0 + (v1 - v0) * 0.27, v1 - (v1 - v0) * 0.27]
    items = [m.caja("vanitory", 0.0, 0.5, v0, v1, 0.45, 0.82, "roble", bisel=0.003),
             m.caja("vanitory_tapa", 0.0, 0.53, v0 - 0.02, v1 + 0.02, 0.82, 0.85, "mesada", bisel=0.003),
             m.caja("espejo", 0.004, 0.012, v0 + 0.08, v1 - 0.08, 1.05, 1.95, "espejo"),
             m.caja("espejo_marco", 0.0, 0.004, v0 + 0.06, v1 - 0.06, 1.03, 1.97, "metal_oscuro")]
    for k, e in enumerate(ejes):
        items.append(m.cuenco("bacha_bano", 0.1, 0.42, e - 0.22, e + 0.22, 0.852, 0.98, "ceramica", radio=0.09, pared=0.012))
        items += m.grifo(f"grifo_bano{k}", e, 0.85, 0.14)
    return items


def ducha(m, u1, v0, v1, mampara_v=None):
    """Plato de `u` 0..u1 y `v` v0..v1, revestido en mármol, con mampara de vidrio sobre u1 hasta `mampara_v`."""
    items = [m.caja("plato_ducha", 0.0, u1, v0, v1, 0.0, 0.03, "ceramica", bisel=0.004),
             m.caja("revestimiento_ducha", 0.0, 0.01, v0, v1, 0.03, 2.2, "mesada"),
             m.cilindro("ducha_cano", 0.05, (v0 + v1) / 2, 1.0, 2.05, 0.011, "cromo"),
             m.caja("ducha_brazo", 0.05, 0.3, (v0 + v1) / 2 - 0.01, (v0 + v1) / 2 + 0.01, 2.03, 2.05, "cromo"),
             m.cilindro("ducha_flor", 0.3, (v0 + v1) / 2, 1.99, 2.01, 0.11, "cromo"),
             m.caja("ducha_grifo", 0.0, 0.05, (v0 + v1) / 2 - 0.05, (v0 + v1) / 2 + 0.05, 1.05, 1.15, "cromo", bisel=0.01)]
    if mampara_v:
        a, b = sorted(mampara_v)
        items += [m.caja("mampara", u1 - 0.005, u1 + 0.005, a, b, 0.03, 2.0, "vidrio"),
                  m.caja("mampara_perfil", u1 - 0.012, u1 + 0.012, a, b, 1.98, 2.0, "cromo")]
    return items


def toallero(m, v, h=1.2):
    return [m.caja("toallero", 0.03, 0.05, v - 0.25, v + 0.25, h, h + 0.02, "cromo", bisel=0.008),
            m.caja("toalla", 0.015, 0.065, v - 0.2, v + 0.2, h - 0.45, h + 0.035, "lino_blanco", bisel=0.02, blanda=True)]


def planta(x, z, grande=True, mira=0):
    return ["mueble", "potted_plant_01" if grande else "potted_plant_02", x, z, mira]


def cortina_x(nombre, z_cara, a, b):
    """Cortinas de lino delante de un vano en un muro paralelo a X; `z_cara` ya incluye el vuelo hacia adentro."""
    return ["cortinas", nombre, "x", r(z_cara), a, b]


def cortina_z(nombre, x_cara, a, b):
    return ["cortinas", nombre, "z", r(x_cara), a, b]


def piso(nombre, rect, material="madera"):
    return ["caja", "piso_" + nombre, *rect, -0.02, 0, material]


def escalera_u(x0, x1, z0, z1, alto, huella=0.26, divisor=0.14):
    """Escalera en U entre caras interiores: sube hacia +z por la mitad oeste, descanso al fondo y vuelve hacia -z por la mitad este."""
    n = round(alto / 0.18)
    contra = alto / n
    tramo = (n - 1) // 2
    xm = (x0 + x1) / 2
    oeste, este = (x0, xm - divisor / 2), (xm + divisor / 2, x1)
    fin_tramo = z0 + tramo * huella

    def escalon(k, xs, za, zb):
        tope = r(k * contra)
        return [["caja", "escalon", *xs, r(za), r(zb), 0, r(tope - 0.03), "muro"],
                ["caja", "huella", *xs, r(za), r(zb), r(tope - 0.03), tope, "roble", {"bisel": 0.004}]]
    items = []
    for k in range(1, tramo + 1):
        items += escalon(k, oeste, z0 + (k - 1) * huella, z0 + k * huella)
    items += escalon(tramo + 1, (x0, x1), fin_tramo, z1)
    for j, k in enumerate(range(tramo + 2, n + 1)):
        items += escalon(k, este, fin_tramo - (j + 1) * huella, fin_tramo - j * huella)
    items.append(["caja", "escalera_muro_central", r(xm - divisor / 2), r(xm + divisor / 2), z0, r(fin_tramo), 0, r(alto + 1.0), "muro"])
    return items


def baranda_vidrio(eje, c, a, b, alto=1.0):
    rect = [a, b, c - 0.01, c + 0.01] if eje == "x" else [c - 0.01, c + 0.01, a, b]
    pasamanos = [a, b, c - 0.025, c + 0.025] if eje == "x" else [c - 0.025, c + 0.025, a, b]
    return [["caja", "baranda", *map(r, rect), 0.03, alto - 0.04, "vidrio"],
            ["caja", "pasamanos", *map(r, pasamanos), alto - 0.04, alto, "acero", {"bisel": 0.008}]]


def ambientes(locales, extras=()):
    """Locales interiores del tour con su superficie, más los que no tienen punto 360."""
    return [{"nombre": l["nombre"], "m2": round(l["m2"], 1)} for l in locales if l.get("m2")] + [{"nombre": n, "m2": round(m2, 1)} for n, m2 in extras]

def vereda_y_calle(x0, x1, z, hacia=1):
    """Vereda de 2,5 m desde la línea municipal `z` y calzada detrás, del lado `hacia` (±1), apenas sobre el césped."""
    def franja(a, b):
        return sorted((r(z + hacia * a), r(z + hacia * b)))
    return [["caja", "vereda", x0, x1, *franja(0, 2.5), -0.17, -0.05, "vereda"],
            ["caja", "cordon", x0, x1, *franja(2.5, 2.65), -0.2, -0.04, "hormigon"],
            ["caja", "calle", x0, x1, *franja(2.65, 11), -0.2, -0.13, "asfalto"]]
