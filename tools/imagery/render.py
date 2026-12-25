"""
Studio imagery generator (Blender / Cycles).

Every picture this script makes is an ORIGINAL, UNBRANDED illustration. The bottle
shapes are generic: they are deliberately not copies of any real bottle, label or
logo. They stand in until the shop uploads photographs of the real stock.

Usage:  python render.py <scene> <out.png> <width> <height> <samples>
"""
import math
import random
import sys

import bpy
import numpy as np
from mathutils import Vector

# --------------------------------------------------------------------------- mesh helpers


def new_mesh(name, verts, faces, smooth=True, weighted=True):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], faces)
    mesh.update()
    if smooth:
        mesh.polygons.foreach_set("use_smooth", [True] * len(mesh.polygons))
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    if smooth and weighted:
        mod = obj.modifiers.new("wn", "WEIGHTED_NORMAL")
        mod.keep_sharp = True
    return obj


def section(kind, w, d, r, inset, n=160, flutes=0, depth=0.0):
    """A closed 2D outline, shrunk inward by `inset`."""
    w, d = max(w - inset, 0.002), max(d - inset, 0.002)
    if kind == "rect":
        r = max(min(r - inset, w, d), 0.0015)
        pts, per = [], n // 4
        for cx, cy, a0 in ((w - r, d - r, 0), (-(w - r), d - r, 90), (-(w - r), -(d - r), 180), (w - r, -(d - r), 270)):
            for i in range(per):
                a = math.radians(a0 + 90 * i / (per - 1))
                pts.append((cx + r * math.cos(a), cy + r * math.sin(a)))
        return pts
    if kind == "poly":  # r = number of sides, softened corners
        sides, pts = int(r), []
        for i in range(n):
            a = 2 * math.pi * i / n + math.pi / sides
            k = math.pi / sides
            local = ((a - math.pi / sides) % (2 * k)) - k
            hard = math.cos(k) / math.cos(local)
            soft = 0.90 * hard + 0.10 * (0.5 + 0.5 * math.cos(k))
            pts.append((w * soft * math.cos(a), d * soft * math.sin(a)))
        return pts
    pts = []
    for i in range(n):  # ellipse, optionally fluted
        a = 2 * math.pi * i / n
        k = 1.0 + (depth * abs(math.cos(a * flutes / 2)) if flutes else 0)
        pts.append((w * k * math.cos(a), d * k * math.sin(a)))
    return pts


def loft(name, rings, flip=False, weighted=True):
    verts, faces, n = [], [], len(rings[0][1])
    for z, pts in rings:
        verts += [(x, y, z) for x, y in pts]
    for j in range(len(rings) - 1):
        a, b = j * n, (j + 1) * n
        for i in range(n):
            k = (i + 1) % n
            faces.append((a + i, a + k, b + k, b + i))
    faces.append(tuple(reversed(range(n))))
    top = (len(rings) - 1) * n
    faces.append(tuple(range(top, top + n)))
    if flip:
        faces = [tuple(reversed(f)) for f in faces]
    return new_mesh(name, verts, faces, weighted=weighted)


def solid(name, kind, w, d, r, z0, z1, bevel=0.02, bevel_bottom=None, taper=None, steps=9, **kw):
    """Lofted solid with rounded top and bottom edges. taper(t) -> extra inset."""
    bb = bevel if bevel_bottom is None else bevel_bottom
    taper = taper or (lambda t: 0.0)
    rings, h = [], z1 - z0
    for i in range(steps):
        a = math.pi / 2 * i / (steps - 1)
        rings.append((z0 + bb * (1 - math.cos(a)), bb * (1 - math.sin(a))))
    mid = 48
    for i in range(1, mid):
        rings.append((z0 + bb + (h - bb - bevel) * i / mid, 0.0))
    for i in range(steps):
        a = math.pi / 2 * i / (steps - 1)
        rings.append((z1 - bevel + bevel * math.sin(a), bevel * (1 - math.cos(a))))
    out = [(z, section(kind, w, d, r, ins + taper((z - z0) / h), **kw)) for z, ins in rings]
    return loft(name, out)


# --------------------------------------------------------------------------- materials


def principled(name, **inputs):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes["Principled BSDF"]
    for key, val in inputs.items():
        bsdf.inputs[key.replace("_", " ")].default_value = val
    return mat


def grey(v, a=1.0):
    return (v, v, v * 1.01, a)


def glass(tint=(1, 1, 1), rough=0.0):
    return principled("glass", Base_Color=(*tint, 1), Roughness=rough, IOR=1.5, Transmission_Weight=1.0)


def liquid(tint):
    return principled("liquid", Base_Color=(*tint, 1), Roughness=0.0, IOR=1.36, Transmission_Weight=1.0)


def metal(v=0.75, rough=0.22, brushed=False):
    mat = principled("metal", Base_Color=grey(v), Metallic=1.0, Roughness=rough)
    if brushed:
        nt = mat.node_tree
        bsdf = nt.nodes["Principled BSDF"]
        tex, mp, co, bump = (nt.nodes.new(t) for t in ("ShaderNodeTexNoise", "ShaderNodeMapping", "ShaderNodeTexCoord", "ShaderNodeBump"))
        mp.inputs["Scale"].default_value = (2, 2, 420)
        tex.inputs["Scale"].default_value = 3
        bump.inputs["Strength"].default_value = 0.06
        nt.links.new(co.outputs["Object"], mp.inputs["Vector"])
        nt.links.new(mp.outputs["Vector"], tex.inputs["Vector"])
        nt.links.new(tex.outputs["Fac"] if "Fac" in tex.outputs else tex.outputs[0], bump.inputs["Height"])
        nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    return mat


def lacquer(v=0.012, rough=0.12):
    return principled("lacquer", Base_Color=grey(v), Roughness=rough, Coat_Weight=1.0, Coat_Roughness=0.03)


def matte(v=0.02, rough=0.5):
    return principled("matte", Base_Color=grey(v), Roughness=rough)


def stone(v=0.08, scale=3.0):
    mat = principled("stone", Base_Color=grey(v), Roughness=0.62)
    nt = mat.node_tree
    bsdf = nt.nodes["Principled BSDF"]
    co = nt.nodes.new("ShaderNodeTexCoord")
    n1 = nt.nodes.new("ShaderNodeTexNoise")
    n1.inputs["Scale"].default_value = scale
    n1.inputs["Detail"].default_value = 12
    n1.inputs["Roughness"].default_value = 0.68
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].position, ramp.color_ramp.elements[1].position = 0.35, 0.75
    ramp.color_ramp.elements[0].color, ramp.color_ramp.elements[1].color = grey(v * 0.62), grey(v * 1.5)
    n2 = nt.nodes.new("ShaderNodeTexNoise")
    n2.inputs["Scale"].default_value = 46
    n2.inputs["Detail"].default_value = 10
    bump = nt.nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.22
    bump.inputs["Distance"].default_value = 0.02
    nt.links.new(co.outputs["Object"], n1.inputs["Vector"])
    nt.links.new(co.outputs["Object"], n2.inputs["Vector"])
    nt.links.new(n1.outputs[0], ramp.inputs[0])
    nt.links.new(ramp.outputs[0], bsdf.inputs["Base Color"])
    nt.links.new(n2.outputs[0], bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    return mat


def assign(obj, mat):
    obj.data.materials.clear()
    obj.data.materials.append(mat)
    return obj


# --------------------------------------------------------------------------- bottles
# Units: 1.0 is roughly 10 cm. Each spec is a generic form.

BOTTLES = {
    "naxos": dict(kind="rect", w=0.40, d=0.21, r=0.05, h=1.02, fill=0.86, glass=(1, 1, 1), liq=(0.93, 0.74, 0.47),
                  cap=dict(kind="ellipse", w=0.17, d=0.17, h=0.40, mat="silver_brushed")),
    "br540": dict(kind="ellipse", w=0.41, d=0.41, r=0, h=0.80, base=0.15, fill=0.84, glass=(1, 1, 1), liq=(0.95, 0.83, 0.69),
                  cap=dict(kind="ellipse", w=0.25, d=0.25, h=0.20, mat="silver")),
    "aventus": dict(kind="rect", w=0.43, d=0.17, r=0.035, h=1.00, opaque="lacquer",
                    cap=dict(kind="rect", w=0.15, d=0.13, r=0.02, h=0.30, mat="silver_brushed")),
    "y": dict(kind="rect", w=0.42, d=0.20, r=0.04, h=0.98, fill=0.85, taper=0.10, glass=(0.80, 0.81, 0.84), liq=(0.42, 0.44, 0.50),
              cap=dict(kind="rect", w=0.19, d=0.14, r=0.02, h=0.34, mat="gunmetal")),
    "oudwood": dict(kind="ellipse", w=0.31, d=0.31, r=0, h=1.06, flutes=32, depth=0.055, fill=0.86, glass=(0.62, 0.58, 0.55), liq=(0.40, 0.31, 0.25),
                    cap=dict(kind="ellipse", w=0.205, d=0.205, h=0.27, mat="black")),
    "br540x": dict(kind="ellipse", w=0.34, d=0.34, r=0, h=0.72, base=0.17, fill=0.82, glass=(1, 1, 1), liq=(0.88, 0.68, 0.52),
                   cap=dict(kind="sphere", w=0.21, mat="silver")),
    "uomo": dict(kind="ellipse", w=0.46, d=0.19, r=0, h=1.00, fill=0.84, glass=(0.86, 0.87, 0.89), liq=(0.56, 0.58, 0.62),
                 cap=dict(kind="ellipse", w=0.18, d=0.145, h=0.31, mat="black")),
    "stronger": dict(kind="rect", w=0.38, d=0.25, r=0.13, h=0.90, fill=0.86, glass=(1, 1, 1), liq=(0.72, 0.42, 0.20),
                     cap=dict(kind="ellipse", w=0.155, d=0.155, h=0.34, mat="black")),
    "eros": dict(kind="disc", w=0.50, d=0.16, h=1.0, opaque="graphite",
                 cap=dict(kind="ellipse", w=0.12, d=0.12, h=0.25, mat="silver")),
    "layton": dict(kind="ellipse", w=0.36, d=0.36, r=0, h=0.92, shoulder=0.17, opaque="porcelain",
                   cap=dict(kind="ellipse", w=0.205, d=0.205, h=0.24, mat="silver_brushed")),
    "sauvage": dict(kind="ellipse", w=0.40, d=0.40, r=0, h=0.76, taper=0.13, opaque="matte",
                    cap=dict(kind="ellipse", w=0.225, d=0.225, h=0.30, mat="matte")),
    "imagination": dict(kind="ellipse", w=0.30, d=0.30, r=0, h=0.94, base=0.10, fill=0.88, glass=(1, 1, 1), liq=(0.86, 0.90, 0.91),
                        cap=dict(kind="ellipse", w=0.245, d=0.245, h=0.42, mat="silver")),
    "sideeffect": dict(kind="poly", w=0.40, d=0.40, r=6, h=0.90, opaque="matte",
                       cap=dict(kind="poly", w=0.25, d=0.25, r=6, h=0.32, mat="black")),
    "lemale": dict(kind="arch", w=0.40, d=0.18, h=1.10, opaque="steel",
                   cap=dict(kind="ellipse", w=0.115, d=0.115, h=0.22, mat="black")),
}


def cap_material(name):
    return {
        "silver": lambda: metal(0.80, 0.14),
        "silver_brushed": lambda: metal(0.74, 0.26, brushed=True),
        "gunmetal": lambda: metal(0.20, 0.24, brushed=True),
        "black": lambda: lacquer(0.010, 0.10),
        "matte": lambda: matte(0.018, 0.46),
    }[name]()


def opaque_material(name):
    return {
        "lacquer": lambda: lacquer(0.012, 0.12),
        "matte": lambda: matte(0.020, 0.44),
        "graphite": lambda: metal(0.16, 0.30),
        "steel": lambda: metal(0.62, 0.28),
        "porcelain": lambda: principled("porcelain", Base_Color=grey(0.80), Roughness=0.32, Coat_Weight=0.5, Coat_Roughness=0.12),
    }[name]()


def upright_outline(kind, w, h, n=220):
    """Front outline for bottles that are flat slabs with a shaped silhouette."""
    pts = []
    if kind == "disc":
        r, foot = h / 2, 0.19
        for i in range(n):
            a = 2 * math.pi * i / n - math.pi / 2
            x, z = r * math.cos(a), r + r * math.sin(a)
            pts.append((x, max(z, foot * 0.55) - foot * 0.55))
        return pts
    r = w
    straight = h - r
    seg = n // 4
    pts += [(-w + 2 * w * i / seg, 0) for i in range(seg)]
    pts += [(w, straight * i / seg) for i in range(seg)]
    pts += [(r * math.cos(math.pi * i / (2 * seg)), straight + r * math.sin(math.pi * i / (2 * seg))) for i in range(n - 3 * seg + seg)]
    pts += [(-w, straight * (1 - i / seg)) for i in range(1, seg)]
    return pts


def slab(name, outline, d, bevel):
    mesh = bpy.data.meshes.new(name)
    clean = [outline[0]]
    for p in outline[1:]:
        if (p[0] - clean[-1][0]) ** 2 + (p[1] - clean[-1][1]) ** 2 > 1e-7:
            clean.append(p)
    n = len(clean)
    verts = [(x, -d, z) for x, z in clean] + [(x, d, z) for x, z in clean]
    faces = [tuple(range(n)), tuple(reversed(range(n, 2 * n)))]
    faces += [(i, i + n, (i + 1) % n + n, (i + 1) % n) for i in range(n)]
    mesh.from_pydata(verts, [], faces)
    mesh.update()
    mesh.polygons.foreach_set("use_smooth", [True] * len(mesh.polygons))
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    bev = obj.modifiers.new("bevel", "BEVEL")
    bev.width, bev.segments, bev.limit_method, bev.angle_limit = bevel, 8, "ANGLE", math.radians(50)
    obj.modifiers.new("wn", "WEIGHTED_NORMAL")
    return obj


def build_bottle(key, loc=(0, 0, 0), rot=0.0, scale=1.0):
    s = BOTTLES[key]
    parts, h = [], s["h"]
    if s["kind"] in ("disc", "arch"):
        parts.append(assign(slab("body", upright_outline(s["kind"], s["w"], h), s["d"], 0.045), opaque_material(s["opaque"])))
        neck = h - (0.12 if s["kind"] == "disc" else 0.02)
    else:
        kw = {k: s[k] for k in ("flutes", "depth") if k in s}
        if s.get("flutes"):
            kw["n"] = s["flutes"] * 12
        tap = s.get("taper", 0)
        sh = s.get("shoulder", 0)
        if sh:
            taper = lambda t: sh * max(0.0, (t - 0.70) / 0.30) ** 2.0
        else:
            taper = lambda t: tap * t
        body = solid("body", s["kind"], s["w"], s["d"], s["r"], 0, h, bevel=0.035, bevel_bottom=0.03, taper=taper, **kw)
        parts.append(body)
        neck = h
        if "opaque" in s:
            assign(body, opaque_material(s["opaque"]))
        else:
            assign(body, glass(s["glass"]))
            wall, base = 0.034, s.get("base", 0.085)
            z1 = base + (h - 0.05 - base) * s["fill"] + 0.05
            ikw = dict(kw)
            # The liquid slightly overlaps the inner wall, which is how Cycles needs a
            # glass-to-liquid boundary to be modelled.
            void = solid("void", s["kind"], s["w"] - wall, s["d"] - wall, max(s["r"] - wall, 0.015) if s["kind"] == "rect" else s["r"],
                         base, h - 0.05, bevel=0.03, taper=taper, **ikw)
            void.data.flip_normals()
            assign(void, glass(s["glass"]))
            parts.append(void)
            fill = solid("liquid", s["kind"], s["w"] - wall + 0.002, s["d"] - wall + 0.002, max(s["r"] - wall, 0.015) if s["kind"] == "rect" else s["r"],
                         base - 0.002, z1, bevel=0.006, bevel_bottom=0.03, taper=lambda t: taper(t * (z1 - base) / h + base / h), **ikw)
            assign(fill, liquid(s["liq"]))
            parts.append(fill)
            tube = solid("tube", "ellipse", 0.011, 0.011, 0, base + 0.02, h - 0.03, bevel=0.002, n=24)
            assign(tube, principled("tube", Base_Color=grey(0.9), Roughness=0.2, Transmission_Weight=0.85, IOR=1.40))
            parts.append(tube)
    c = s["cap"]
    collar_w = 0.105 if c["kind"] != "sphere" else 0.12
    collar = solid("collar", "ellipse", collar_w, collar_w, 0, neck - 0.012, neck + 0.045, bevel=0.006)
    assign(collar, metal(0.78, 0.16))
    parts.append(collar)
    cz = neck + 0.030
    if c["kind"] == "sphere":
        bpy.ops.mesh.primitive_uv_sphere_add(segments=128, ring_count=64, radius=c["w"], location=(0, 0, cz + c["w"] * 0.93))
        cap = bpy.context.object
        bpy.ops.object.shade_smooth()
    else:
        cap = solid("cap", c["kind"], c["w"], c["d"], c.get("r", 0), cz, cz + c["h"], bevel=0.014, bevel_bottom=0.006)
    assign(cap, cap_material(c["mat"]))
    parts.append(cap)
    root = bpy.data.objects.new(key, None)
    bpy.context.collection.objects.link(root)
    for p in parts:
        p.parent = root
    root.location, root.rotation_euler, root.scale = loc, (0, 0, rot), (scale,) * 3
    return root


# --------------------------------------------------------------------------- knitwear


def yarn_material(rgb, melange=0.0):
    mat = principled("yarn", Base_Color=(*rgb, 1), Roughness=0.86, Sheen_Weight=0.16, Sheen_Roughness=0.4)
    nt = mat.node_tree
    bsdf = nt.nodes["Principled BSDF"]
    co, noise, ramp, fibre, bump = (nt.nodes.new(t) for t in (
        "ShaderNodeTexCoord", "ShaderNodeTexNoise", "ShaderNodeValToRGB", "ShaderNodeTexNoise", "ShaderNodeBump"))
    noise.inputs["Scale"].default_value = 130
    noise.inputs["Detail"].default_value = 5
    lo, hi = [c * (1 - melange) for c in rgb], [min(c * (1 + melange), 1) for c in rgb]
    ramp.color_ramp.elements[0].position, ramp.color_ramp.elements[1].position = 0.36, 0.64
    ramp.color_ramp.elements[0].color, ramp.color_ramp.elements[1].color = (*lo, 1), (*hi, 1)
    fibre.inputs["Scale"].default_value = 260
    fibre.inputs["Detail"].default_value = 6
    bump.inputs["Strength"].default_value = 0.22
    bump.inputs["Distance"].default_value = 0.006
    nt.links.new(co.outputs["Object"], noise.inputs["Vector"])
    nt.links.new(co.outputs["Object"], fibre.inputs["Vector"])
    nt.links.new(noise.outputs[0], ramp.inputs[0])
    nt.links.new(ramp.outputs[0], bsdf.inputs["Base Color"])
    nt.links.new(fibre.outputs[0], bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    return mat


def knit_height(u, v):
    """Height field of stocking stitch. u counts columns, v counts rows."""
    fu = u - np.floor(u)
    side = np.where(fu < 0.5, fu, 1 - fu) * 2            # 0 at column edge, 1 at the centre line
    lean = v + side * 0.62                                # legs of each V lean toward the centre
    fv = lean - np.floor(lean)
    leg = np.sin(np.pi * np.clip(side, 0, 1)) ** 0.62
    strand = np.sin(np.pi * fv) ** 0.72
    return leg * (0.35 + 0.65 * strand)


def knit_surface(name, radius_fn, height_fn, columns, rows, rib, depth, stitch, seg_u, seg_v, wobble=None, close_top=True):
    """Surface of revolution carrying ribs and stitches as real geometry."""
    th = np.linspace(0, 2 * np.pi, seg_u, endpoint=False)
    t = np.linspace(0, 1, seg_v)
    TH, T = np.meshgrid(th, t)
    R, Z = radius_fn(T), height_fn(T)
    dR, dZ = np.gradient(R, axis=0), np.gradient(Z, axis=0)
    ln = np.sqrt(dR ** 2 + dZ ** 2) + 1e-9
    nr, nz = dZ / ln, -dR / ln
    u = TH / (2 * np.pi) * columns
    ribs = 0.5 + 0.5 * np.cos(2 * np.pi * u / rib)
    ribs = ribs ** 0.75
    fade = np.clip(R / max(R.max(), 1e-6) * 2.4, 0, 1)
    disp = depth * ribs * fade + stitch * knit_height(u, T * rows) * fade * (0.35 + 0.65 * ribs)
    r2, z2 = R + nr * disp, Z + nz * disp
    X, Y = r2 * np.cos(TH), r2 * np.sin(TH)
    if wobble:
        X, Y, z2 = wobble(X, Y, z2, TH, T)
    verts = np.stack([X, Y, z2], -1).reshape(-1, 3)
    i = np.arange(seg_u)
    j = np.arange(seg_v - 1)[:, None]
    a = (j * seg_u + i).ravel()
    b = (j * seg_u + (i + 1) % seg_u).ravel()
    faces = np.stack([a, b, b + seg_u, a + seg_u], -1)
    mesh = bpy.data.meshes.new(name)
    mesh.vertices.add(len(verts))
    mesh.vertices.foreach_set("co", verts.astype(np.float32).ravel())
    mesh.loops.add(faces.size)
    mesh.loops.foreach_set("vertex_index", faces.astype(np.int32).ravel())
    mesh.polygons.add(len(faces))
    mesh.polygons.foreach_set("loop_start", np.arange(0, faces.size, 4, dtype=np.int32))
    mesh.polygons.foreach_set("use_smooth", np.ones(len(faces), dtype=bool))
    mesh.update(calc_edges=True)
    mesh.validate()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    return obj


def build_beanie(rgb, melange=0.0, loc=(0, 0, 0), rot=0.0, scale=1.0, seed=1, quality=1.0):
    rnd = random.Random(seed)
    phases = [rnd.uniform(0, 6.28) for _ in range(6)]

    def wobble(X, Y, Z, TH, T):
        # Soft irregularity so the knit looks relaxed instead of machined.
        reach = np.clip(np.sqrt(X ** 2 + Y ** 2) / 0.5, 0, 1)
        sag = 0.007 * np.sin(2 * TH + phases[0]) + 0.006 * np.sin(3 * TH + phases[1])
        Z = Z + sag * np.clip(Z / 0.95, 0, 1) * reach
        X = X * 1.06 + 0.050 * np.clip(Z - 0.45, 0, 1) ** 1.4 * math.cos(phases[2])
        Y = Y * 0.92
        dent = 0.016 * np.sin(5 * TH + phases[3] + 3.0 * Z) * np.clip(Z - 0.3, 0, 1) * reach
        return X * (1 + dent), Y * (1 + dent), Z

    def crown_r(t):
        k = np.clip((t - 0.24) / 0.76, 0, 1)
        return 0.560 * np.clip(1 - k ** 2.1, 0, 1) ** 0.70 * (1 + 0.030 * np.sin(np.pi * np.clip(t / 0.5, 0, 1))) + 0.004

    def crown_z(t):
        return 0.20 + 1.00 * np.sin(np.clip(t, 0, 1) * np.pi / 2) ** 1.05

    q = quality
    crown = knit_surface("crown", crown_r, crown_z, 144, 78, 4, 0.021, 0.0105, int(2880 * q), int(1100 * q), wobble)

    def cuff_r(t):  # rolls under at the hem and over the fold at the top
        edge = np.minimum(t / 0.07, (1 - t) / 0.10)
        return 0.560 + 0.062 * np.clip(edge, 0, 1) ** 0.45

    cuff = knit_surface("cuff", cuff_r, lambda t: 0.0 + 0.40 * t, 144, 30, 4, 0.024, 0.0108, int(2880 * q), int(520 * q), wobble)
    mat = yarn_material(rgb, melange)
    root = bpy.data.objects.new("beanie", None)
    bpy.context.collection.objects.link(root)
    for o in (crown, cuff):
        assign(o, mat)
        o.parent = root
    # A plain, blank woven tab. No logo.
    root.location, root.rotation_euler, root.scale = loc, (0, 0, rot), (scale,) * 3
    return root


# --------------------------------------------------------------------------- studio


def area(name, loc, target, size, power, color=(1, 1, 1), size_y=None):
    data = bpy.data.lights.new(name, "AREA")
    data.energy, data.color, data.size = power, color, size
    if size_y:
        data.shape, data.size_y = "RECTANGLE", size_y
    obj = bpy.data.objects.new(name, data)
    bpy.context.collection.objects.link(obj)
    obj.location = loc
    obj.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    return obj


def world(v):
    w = bpy.data.worlds.new("w")
    bpy.context.scene.world = w
    w.use_nodes = True
    bg = w.node_tree.nodes.get("Background")
    bg.inputs[0].default_value, bg.inputs[1].default_value = grey(v), 1.0


def cyclorama(v, y_back=2.6, radius=1.4, width=16, front=-9, height=9):
    pts = [(front, 0.0)]
    pts += [(y_back - radius + radius * math.sin(a), radius - radius * math.cos(a)) for a in np.linspace(0, math.pi / 2, 40)]
    pts.append((y_back, height))
    verts = [(x, y, z) for y, z in pts for x in (-width, width)]
    faces = [(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) for i in range(len(pts) - 1)]
    obj = new_mesh("cyc", verts, faces, weighted=False)
    return assign(obj, principled("cyc", Base_Color=grey(v), Roughness=0.85))


def camera(loc, target, lens, fstop=None, focus=None, shift=(0, 0)):
    data = bpy.data.cameras.new("cam")
    data.lens, data.shift_x, data.shift_y = lens, shift[0], shift[1]
    obj = bpy.data.objects.new("cam", data)
    bpy.context.collection.objects.link(obj)
    obj.location = loc
    obj.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    if fstop:
        data.dof.use_dof, data.dof.aperture_fstop = True, fstop
        data.dof.focus_distance = (Vector(focus or target) - Vector(loc)).length
    bpy.context.scene.camera = obj


def block(x, y, z, sx, sy, sz, mat, bevel=0.012):
    bpy.ops.mesh.primitive_cube_add(size=1, location=(x, y, z + sz / 2))
    o = bpy.context.object
    o.scale = (sx, sy, sz)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    b = o.modifiers.new("b", "BEVEL")
    b.width, b.segments = bevel, 4
    return assign(o, mat)


def light_studio(flags=False):
    """High-key set used for every catalogue picture, so the grid reads as one shoot."""
    world(0.55)
    cyclorama(0.80)
    area("key", (-3.2, -2.6, 4.2), (0, 0, 0.6), 2.6, 190)
    area("fill", (3.6, -3.0, 2.2), (0, 0, 0.6), 2.4, 55)
    area("strip", (2.4, 0.9, 1.6), (0, 0, 0.7), 0.5, 60, size_y=2.6)
    area("stripL", (-2.4, 0.9, 1.6), (0, 0, 0.7), 0.4, 45, size_y=2.6)
    if flags:
        ink = matte(0.004, 0.9)
        for x in (-1.25, 1.25):  # black flags just out of frame draw the glass edges
            bpy.ops.mesh.primitive_cube_add(size=1, location=(x, 0.25, 0.9))
            f = bpy.context.object
            f.scale = (0.02, 1.3, 2.0)
            f.visible_shadow = False
            f.visible_camera = False
            f.visible_diffuse = False
            assign(f, ink)


def dark_studio():
    world(0.012)
    assign(cyclorama(0.05, y_back=4.2, radius=2.2), stone(0.045, 0.7))


# --------------------------------------------------------------------------- scenes

BEANIES = {
    "beanie-black": ((0.0055, 0.0055, 0.006), 0.25),
    "beanie-grey": ((0.135, 0.138, 0.145), 0.25),
    "beanie-blue": ((0.010, 0.027, 0.078), 0.25),
}


def scene_product(key, angle=0):
    light_studio(flags=key not in BEANIES)
    if key in BEANIES:
        rgb, mel = BEANIES[key]
        if angle == 0:
            build_beanie(rgb, mel, rot=0.35, seed=4)
            camera((0, -7.4, 1.35), (0, 0, 0.54), 104)
        else:
            build_beanie(rgb, mel, rot=1.5, seed=9)
            camera((1.35, -3.1, 1.15), (0.04, 0, 0.42), 85, fstop=2.0, focus=(0.18, -0.52, 0.36))
        return
    h = BOTTLES[key]["h"] + BOTTLES[key]["cap"].get("h", 0.4)
    if angle == 0:
        build_bottle(key, rot=math.radians(-14 if BOTTLES[key]["kind"] in ("rect", "disc", "arch") else 0))
        camera((0, -9.4, 1.35), (0, 0, h * 0.485), 128)
    else:
        build_bottle(key, rot=math.radians(28))
        camera((0.9, -4.4, 1.75), (0, 0, h * 0.72), 92, fstop=2.8, focus=(0.0, -0.18, h * 0.74))


def scene_hero(portrait=False):
    dark_studio()
    s1, s2 = stone(0.070, 2.2), stone(0.105, 3.0)
    ox = 0.0 if portrait else 1.42
    block(ox - 0.02, 0.35, 0, 2.7, 1.7, 0.30, s1)
    block(ox + 0.42, 0.55, 0.30, 1.00, 0.95, 0.42, s2)
    block(ox - 0.92, 0.55, 0.30, 0.62, 0.66, 0.17, s2)
    build_bottle("aventus", (ox + 0.44, 0.55, 0.72), math.radians(-20))
    build_bottle("naxos", (ox - 0.36, 0.02, 0.30), math.radians(16))
    build_bottle("layton", (ox + 0.36, -0.16, 0.30), 0, 0.74)
    build_bottle("oudwood", (ox - 0.94, 0.56, 0.47), 0, 0.90)
    build_bottle("sideeffect", (ox + 1.02, 0.12, 0.30), math.radians(12), 0.80)
    area("key", (ox - 3.4, 0.6, 3.6), (ox, 0.2, 0.9), 1.3, 210, size_y=2.2)
    area("rim", (ox + 3.0, 2.2, 2.6), (ox, 0.2, 0.9), 0.6, 170, size_y=2.8)
    area("front", (ox - 1.4, -5.2, 3.0), (ox, 0.2, 0.7), 2.0, 62)
    area("wall", (ox + 0.7, 2.0, 5.4), (ox + 0.4, 4.0, 1.4), 1.6, 130)
    area("back", (ox - 0.05, 2.7, 1.05), (ox, 0.0, 0.95), 2.6, 15, size_y=1.7)
    if portrait:
        camera((0, -10.0, 1.75), (0, 0.2, 0.50), 86)
    else:
        camera((0.0, -9.6, 1.55), (0.0, 0.2, 1.06), 58)


def scene_exclusive():
    dark_studio()
    s = stone(0.085, 2.6)
    block(0, 0.3, 0, 1.7, 1.2, 0.55, s)
    build_bottle("lemale", (-0.42, 0.30, 0.55), math.radians(-24), 0.92)
    build_bottle("sauvage", (0.40, 0.12, 0.55), 0, 0.95)
    area("key", (-2.8, 0.2, 3.4), (0, 0.2, 1.2), 0.9, 150, size_y=2.4)
    area("rim", (2.6, 1.8, 2.2), (0, 0.2, 1.2), 0.5, 140, size_y=2.4)
    area("wall", (-0.2, 1.8, 5.0), (-0.2, 4.0, 1.7), 1.4, 100)
    area("front", (-1.6, -5, 3), (0, 0, 1.1), 1.6, 70)
    camera((0, -9.0, 1.9), (0, 0.2, 1.22), 78)


def scene_fragrance():
    light_studio()
    s = principled("plaster", Base_Color=grey(0.70), Roughness=0.8)
    block(0.45, 0.55, 0, 0.95, 0.9, 0.46, s)
    build_bottle("imagination", (0.46, 0.50, 0.46))
    build_bottle("stronger", (-0.42, 0.05, 0), math.radians(-18))
    build_bottle("br540x", (0.42, -0.42, 0), 0, 0.86)
    camera((0, -9.4, 1.7), (0.02, 0.1, 0.84), 104)


def scene_accessories():
    light_studio()
    s = principled("plaster", Base_Color=grey(0.70), Roughness=0.8)
    block(0.30, 0.75, 0, 1.45, 1.3, 0.62, s)
    build_beanie(*BEANIES["beanie-grey"], loc=(0.32, 0.70, 0.62), rot=0.2, scale=0.80, seed=5, quality=0.8)
    build_beanie(*BEANIES["beanie-black"], loc=(-0.52, -0.28, 0), rot=1.2, scale=0.80, seed=7, quality=0.8)
    build_beanie(*BEANIES["beanie-blue"], loc=(0.58, -0.48, 0), rot=2.4, scale=0.80, seed=3, quality=0.8)
    camera((0, -9.4, 1.8), (0.02, 0.1, 0.78), 100)


def scene_house():
    """Quiet material study used beside the brand introduction."""
    dark_studio()
    build_bottle("br540", (0, 0, 0), 0)
    area("key", (-2.4, 0.9, 2.2), (0, 0, 0.5), 0.6, 95, size_y=2.4)
    area("rim", (2.2, 1.4, 1.5), (0, 0, 0.5), 0.4, 90, size_y=2.4)
    area("under", (0.1, 1.9, 0.7), (0, 0, 0.45), 1.0, 22)
    camera((1.0, -4.4, 1.28), (0.02, 0, 0.62), 82, fstop=2.2, focus=(0, -0.36, 0.7))


SCENES = {
    "hero": scene_hero,
    "hero-portrait": lambda: scene_hero(True),
    "exclusive": scene_exclusive,
    "fragrance": scene_fragrance,
    "accessories": scene_accessories,
    "house": scene_house,
}


def main():
    name, out, w, h, samples = sys.argv[1], sys.argv[2], int(sys.argv[3]), int(sys.argv[4]), int(sys.argv[5])
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    if name in SCENES:
        SCENES[name]()
    else:
        key, _, ang = name.partition("@")
        scene_product(key, int(ang or 0))
    sc.render.engine = "CYCLES"
    sc.cycles.device = "CPU"
    sc.cycles.samples = samples
    sc.cycles.use_adaptive_sampling = True
    sc.cycles.adaptive_threshold = 0.012
    sc.cycles.use_denoising = True
    sc.cycles.max_bounces, sc.cycles.transmission_bounces, sc.cycles.glossy_bounces = 20, 18, 8
    sc.cycles.caustics_refractive = True
    sc.cycles.caustics_reflective = False
    sc.cycles.blur_glossy = 0.6
    sc.cycles.sample_clamp_indirect = 8
    sc.view_settings.view_transform = "AgX"
    dark = name in ("hero", "hero-portrait", "exclusive", "house")
    try:
        sc.view_settings.look = "AgX - Medium High Contrast"
    except TypeError:
        pass
    sc.view_settings.exposure = 0.35 if dark else 0.42
    sc.render.resolution_x, sc.render.resolution_y, sc.render.resolution_percentage = w, h, 100
    sc.render.image_settings.file_format = "PNG"
    sc.render.filepath = out
    bpy.ops.render.render(write_still=True)


main()
