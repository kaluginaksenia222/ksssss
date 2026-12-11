"""Процедурный архитектурный рендер ЖК в Blender (bpy), без ИИ-генерации.

Запуск:
  python3 build_scene.py scene.json out.png [--preview]

scene.json описывает здания (этажность, стиль фасада, положение), камеру,
солнце, ландшафт. Фасады рисуются numpy-текстурами (окна, белые рамки,
кирпич), стекло отражает небо, вода отражает дома.
"""
import os, sys, json, math, random
os.environ.setdefault(
    "OCIO", "/usr/local/lib/python3.13/dist-packages/bpy/5.3/datafiles/colormanagement/config.ocio")
import numpy as np
import bpy

# ---------------------------------------------------------------- utils
def srgb(c):
    return tuple(c)


def clear():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def np_to_image(name, arr):
    """arr: H x W x 4, float 0..1, row 0 = низ (как в Blender), sRGB."""
    h, w, _ = arr.shape
    img = bpy.data.images.new(name, w, h, alpha=True)
    img.alpha_mode = "CHANNEL_PACKED"
    img.pixels.foreach_set(np.ascontiguousarray(arr, dtype=np.float32).ravel())
    img.pack()
    return img


def lowfreq_noise(h, w, rng, cell=64, amp=0.05):
    gh, gw = max(2, h // cell + 2), max(2, w // cell + 2)
    g = rng.standard_normal((gh, gw)).astype(np.float32)
    ys = np.linspace(0, gh - 1.001, h)
    xs = np.linspace(0, gw - 1.001, w)
    y0, x0 = ys.astype(int), xs.astype(int)
    fy, fx = (ys - y0)[:, None], (xs - x0)[None, :]
    a = g[y0][:, x0]; b = g[y0][:, x0 + 1]
    c = g[y0 + 1][:, x0]; d = g[y0 + 1][:, x0 + 1]
    return 1 + amp * (a * (1 - fx) * (1 - fy) + b * fx * (1 - fy) + c * (1 - fx) * fy + d * fx * fy)


class Canvas:
    """Рисование прямоугольников в метрах. y от низа фасада."""
    def __init__(self, wm, hm, ppm, base):
        self.ppm = ppm
        self.w, self.h = max(8, int(wm * ppm)), max(8, int(hm * ppm))
        self.a = np.zeros((self.h, self.w, 4), np.float32)
        self.a[..., :3] = base
        self.a[..., 3] = 0.0  # alpha = стекло (1) / стена (0)

    def rect(self, x0, y0, x1, y1, color=None, glass=None):
        p = self.ppm
        X0, X1 = int(round(x0 * p)), int(round(x1 * p))
        Y0, Y1 = int(round(y0 * p)), int(round(y1 * p))
        X0, Y0 = max(0, X0), max(0, Y0)
        X1, Y1 = min(self.w, X1), min(self.h, Y1)
        if X1 <= X0 or Y1 <= Y0:
            return
        if color is not None:
            self.a[Y0:Y1, X0:X1, :3] = color
        if glass is not None:
            self.a[Y0:Y1, X0:X1, 3] = glass

    def finish(self, rng, grime=0.05):
        n = lowfreq_noise(self.h, self.w, rng, cell=int(self.ppm * 6), amp=grime)
        wall = self.a[..., 3] < 0.5
        self.a[..., :3][wall] *= n[wall][:, None]
        fine = 1 + rng.normal(0, 0.012, (self.h, self.w)).astype(np.float32)
        self.a[..., :3] *= fine[..., None]
        np.clip(self.a, 0, 1, out=self.a)
        return self.a


PAL = {
    "white": (0.86, 0.85, 0.82),
    "black": (0.085, 0.085, 0.09),
    "red": (0.43, 0.115, 0.08),
    "brick": (0.33, 0.085, 0.06),
    "brick_dark": (0.24, 0.06, 0.045),
}


def glass_color(rng):
    r = rng.random()
    if r < 0.07:   # шторы/свет в комнате
        v = rng.uniform(0.35, 0.6); return (v, v * 0.95, v * 0.88)
    v = rng.uniform(0.03, 0.10)
    return (v * 0.9, v, v * 1.1)


def window(cv, x, y, w, h, rng, frame=(0.75, 0.75, 0.74)):
    cv.rect(x, y, x + w, y + h, glass_color(rng), 1.0)
    fw = 0.06
    # импост: вертикальный и горизонтальный
    cv.rect(x + w * 0.5 - fw / 2, y, x + w * 0.5 + fw / 2, y + h, frame, 0.0)
    cv.rect(x, y + h * 0.72, x + w, y + h * 0.72 + fw, frame, 0.0)


# ------------------------------------------------------- фасадные текстуры
def tower_texture(circ, floors, fh, style, rng, ppm, podium=3):
    H = floors * fh
    base = PAL["white"] if style == "light" else PAL["black"]
    cv = Canvas(circ, H, ppm, base)
    ncol = max(8, round(circ / 2.5)); mod = circ / ncol
    ww, wh, sill = 1.45, 1.8, 0.8
    # окна
    for f in range(podium, floors):
        for c in range(ncol):
            x = c * mod + (mod - ww) / 2
            window(cv, x, f * fh + sill, ww, wh, rng)
            if style == "light" and rng.random() < 0.10:
                cv.rect(c * mod + 0.15, f * fh + 0.1, c * mod + mod - 0.15, f * fh + sill - 0.05, PAL["black"])
            if rng.random() < 0.02:
                cv.rect(x, f * fh + 0.15, x + ww, f * fh + sill - 0.1, PAL["red"])
    # «Мондриан»: группы колонн, вертикальные белые стойки и горизонтальные пояса
    if style != "light":
        c = 0
        while c < ncol:
            g = int(rng.integers(2, 5))
            x0, x1 = c * mod, min(ncol, c + g) * mod
            if rng.random() < 0.95:
                cv.rect(x0 - 0.25, podium * fh, x0 + 0.25, H, PAL["white"])
            f = podium + int(rng.integers(0, 3))
            while f < floors:
                cv.rect(x0, f * fh - 0.25, x1, f * fh + 0.25, PAL["white"])
                f += int(rng.integers(1, 5))
            # иногда белая панель на всю ячейку окна
            for ff in range(podium, floors):
                if rng.random() < 0.12:
                    cc = c + int(rng.integers(0, g))
                    cv.rect(cc * mod + 0.2, ff * fh + 0.15, cc * mod + 0.55, ff * fh + fh - 0.15, PAL["white"])
            c += g
    else:
        for f in range(podium, floors + 1):
            cv.rect(0, f * fh - 0.18, circ, f * fh + 0.18, PAL["white"])
    # подиум: кирпич, витрины
    cv.rect(0, 0, circ, podium * fh, PAL["brick"])
    for f in range(1, podium):
        cv.rect(0, f * fh - 0.15, circ, f * fh + 0.25, PAL["black"])
        for c in range(ncol):
            window(cv, c * mod + (mod - ww) / 2, f * fh + sill, ww, wh, rng)
    for c in range(ncol):
        cv.rect(c * mod + 0.25, 0.3, c * mod + mod - 0.25, fh - 0.2, glass_color(rng), 1.0)
    # парапет
    cv.rect(0, H - 0.6, circ, H, PAL["white"])
    return cv.finish(rng)


def slab_texture(width, floors, fh, kind, rng, ppm, podium=3):
    H = floors * fh
    base = PAL["red"] if kind == "red" else PAL["black"]
    cv = Canvas(width, H, ppm, base)
    mod = 2.2; ncol = max(1, int(width / mod)); off = (width - ncol * mod) / 2
    ww, wh, sill = 1.35, 1.75, 0.8
    for f in range(podium, floors):
        for c in range(ncol):
            x = off + c * mod + (mod - ww) / 2
            window(cv, x, f * fh + sill, ww, wh, rng)
            if kind == "red" and rng.random() < 0.10:
                cv.rect(x, f * fh + 0.25, x + ww, f * fh + sill - 0.08, PAL["white"])
    cv.rect(0, 0, width, podium * fh, PAL["brick_dark"] if kind == "red" else PAL["brick"])
    for f in range(1, podium):
        for c in range(ncol):
            window(cv, off + c * mod + (mod - ww) / 2, f * fh + sill, ww, wh, rng)
    for c in range(ncol):
        cv.rect(off + c * mod + 0.2, 0.3, off + c * mod + mod - 0.2, fh - 0.2, glass_color(rng), 1.0)
    if kind == "red":
        cv.rect(0, H - 0.5, width, H, PAL["red"])
    return cv.finish(rng)


def crown_texture(circ, height, ppm):
    cv = Canvas(circ, height, ppm, PAL["white"])
    cv.a[..., 3] = 1.0  # тут alpha = прозрачность (1 = дыра)
    cv.rect(0, height - 0.6, circ, height, glass=0.0)
    n = max(8, round(circ / 2.5)); mod = circ / n
    for c in range(n):
        cv.rect(c * mod - 0.2, 0, c * mod + 0.2, height, glass=0.0)
    return cv.a


# --------------------------------------------------------------- материалы
def facade_material(name, img, cutout=False):
    m = bpy.data.materials.new(name)
    nt = m.node_tree; nodes, links = nt.nodes, nt.links
    nodes.clear()
    out = nodes.new("ShaderNodeOutputMaterial")
    tex = nodes.new("ShaderNodeTexImage"); tex.image = img; tex.interpolation = "Linear"
    wall = nodes.new("ShaderNodeBsdfPrincipled")
    links.new(tex.outputs["Color"], wall.inputs["Base Color"])
    wall.inputs["Roughness"].default_value = 0.6
    mix = nodes.new("ShaderNodeMixShader")
    if cutout:
        tr = nodes.new("ShaderNodeBsdfTransparent")
        links.new(tex.outputs["Alpha"], mix.inputs["Fac"])
        links.new(wall.outputs[0], mix.inputs[1]); links.new(tr.outputs[0], mix.inputs[2])
    else:
        gl = nodes.new("ShaderNodeBsdfPrincipled")
        links.new(tex.outputs["Color"], gl.inputs["Base Color"])
        gl.inputs["Roughness"].default_value = 0.03
        gl.inputs["Coat Weight"].default_value = 1.0
        gl.inputs["Coat Roughness"].default_value = 0.0
        gl.inputs["Specular IOR Level"].default_value = 0.8
        links.new(tex.outputs["Alpha"], mix.inputs["Fac"])
        links.new(wall.outputs[0], mix.inputs[1]); links.new(gl.outputs[0], mix.inputs[2])
        inv = nodes.new("ShaderNodeMath"); inv.operation = "SUBTRACT"; inv.inputs[0].default_value = 1.0
        links.new(tex.outputs["Alpha"], inv.inputs[1])
        bump = nodes.new("ShaderNodeBump"); bump.inputs["Strength"].default_value = 0.6
        bump.inputs["Distance"].default_value = 0.08
        links.new(inv.outputs[0], bump.inputs["Height"])
        links.new(bump.outputs[0], wall.inputs["Normal"]); links.new(bump.outputs[0], gl.inputs["Normal"])
    links.new(mix.outputs[0], out.inputs[0])
    return m


def simple_material(name, color, rough=0.8, noise=None):
    m = bpy.data.materials.new(name)
    nt = m.node_tree; nodes, links = nt.nodes, nt.links
    p = nodes["Principled BSDF"]
    p.inputs["Base Color"].default_value = (*color, 1)
    p.inputs["Roughness"].default_value = rough
    return m, p, nodes, links


def grass_material():
    m, p, nodes, links = simple_material("grass", (0.05, 0.12, 0.02), 0.95)
    n = nodes.new("ShaderNodeTexNoise"); n.inputs["Scale"].default_value = 0.25
    n.inputs["Detail"].default_value = 8
    ramp = nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].color = (0.02, 0.05, 0.008, 1)
    ramp.color_ramp.elements[1].color = (0.06, 0.10, 0.018, 1)
    links.new(n.outputs["Fac"], ramp.inputs[0]); links.new(ramp.outputs[0], p.inputs["Base Color"])
    v = nodes.new("ShaderNodeTexNoise"); v.inputs["Scale"].default_value = 60
    b = nodes.new("ShaderNodeBump"); b.inputs["Strength"].default_value = 0.5
    links.new(v.outputs["Fac"], b.inputs["Height"]); links.new(b.outputs[0], p.inputs["Normal"])
    return m


def water_material():
    m, p, nodes, links = simple_material("water", (0.008, 0.02, 0.016), 0.12)
    p.inputs["Specular IOR Level"].default_value = 0.6
    n = nodes.new("ShaderNodeTexNoise"); n.inputs["Scale"].default_value = 2.5
    n.inputs["Detail"].default_value = 6
    mp = nodes.new("ShaderNodeMapping"); mp.inputs["Scale"].default_value = (1.0, 6.0, 1.0)
    tc = nodes.new("ShaderNodeTexCoord")
    links.new(tc.outputs["Object"], mp.inputs[0]); links.new(mp.outputs[0], n.inputs["Vector"])
    b = nodes.new("ShaderNodeBump"); b.inputs["Strength"].default_value = 0.35
    links.new(n.outputs["Fac"], b.inputs["Height"]); links.new(b.outputs[0], p.inputs["Normal"])
    return m


def foliage_material(name, c0, c1):
    m, p, nodes, links = simple_material(name, c0, 0.7)
    oi = nodes.new("ShaderNodeObjectInfo")
    ramp = nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].color = (*c0, 1); ramp.color_ramp.elements[1].color = (*c1, 1)
    vor = nodes.new("ShaderNodeTexVoronoi"); vor.inputs["Scale"].default_value = 9.0
    mix = nodes.new("ShaderNodeMix"); mix.data_type = "FLOAT"; mix.inputs["Factor"].default_value = 0.35
    links.new(oi.outputs["Random"], mix.inputs["A"]); links.new(vor.outputs["Distance"], mix.inputs["B"])
    links.new(mix.outputs["Result"], ramp.inputs[0]); links.new(ramp.outputs[0], p.inputs["Base Color"])
    p.inputs["Subsurface Weight"].default_value = 0.15
    p.inputs["Sheen Weight"].default_value = 0.3
    b = nodes.new("ShaderNodeBump"); b.inputs["Strength"].default_value = 1.0
    links.new(vor.outputs["Distance"], b.inputs["Height"]); links.new(b.outputs[0], p.inputs["Normal"])
    return m


# ----------------------------------------------------------------- геометрия
def mesh_obj(name, verts, faces, uvs=None, mat=None, smooth=False):
    me = bpy.data.meshes.new(name)
    me.from_pydata(verts, [], faces)
    if uvs:
        uv = me.uv_layers.new(name="UVMap")
        k = 0
        for poly in me.polygons:
            for li in poly.loop_indices:
                uv.data[li].uv = uvs[me.loops[li].vertex_index]
    me.update()
    if smooth:
        me.polygons.foreach_set("use_smooth", [True] * len(me.polygons))
    ob = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(ob)
    if mat:
        me.materials.append(mat)
    return ob


def cylinder(name, cx, cy, R, z0, z1, theta0, mat, segs=128, cap_mat=None):
    v, uv, f = [], [], []
    for i in range(segs + 1):
        t = theta0 + 2 * math.pi * i / segs
        x, y = cx + R * math.cos(t), cy + R * math.sin(t)
        v += [(x, y, z0), (x, y, z1)]; uv += [(i / segs, 0), (i / segs, 1)]
    for i in range(segs):
        a, b = 2 * i, 2 * i + 2
        f.append((a, b, b + 1, a + 1))
    ob = mesh_obj(name, v, f, uv, mat, smooth=True)
    if cap_mat:
        cv = [(cx + R * math.cos(2 * math.pi * i / segs), cy + R * math.sin(2 * math.pi * i / segs), z1)
              for i in range(segs)]
        mesh_obj(name + "_roof", cv, [tuple(range(segs))], None, cap_mat)
    return ob


def wall(name, p0, p1, z0, z1, mat):
    v = [(p0[0], p0[1], z0), (p1[0], p1[1], z0), (p1[0], p1[1], z1), (p0[0], p0[1], z1)]
    return mesh_obj(name, v, [(0, 1, 2, 3)], [(0, 0), (1, 0), (1, 1), (0, 1)], mat)


def building(b, idx, rng, ppm, roof_mat):
    fh = b.get("floor_height", 3.0)
    tx, ty = b["tower_center"]; R = b.get("tower_radius", 11.5)
    tf, sf = b["tower_floors"], b["slab_floors"]
    rot = math.radians(b.get("rotation", 0))
    ca, sa = math.cos(rot), math.sin(rot)
    def P(lx, ly):
        return (tx + lx * ca - ly * sa, ty + lx * sa + ly * ca)
    # пластина: локально справа от башни, чуть сзади
    sw, sd = b.get("slab_width", 30.0), b.get("slab_depth", 14.0)
    sx0, sy0 = b.get("slab_offset", [2.0, -4.0])
    corners = [P(sx0, sy0), P(sx0 + sw, sy0), P(sx0 + sw, sy0 + sd), P(sx0, sy0 + sd)]
    Hs = sf * fh
    front = facade_material(f"slab_front_{idx}", np_to_image(f"sf{idx}", slab_texture(sw, sf, fh, "red", rng, ppm)))
    side = facade_material(f"slab_side_{idx}", np_to_image(f"ss{idx}", slab_texture(sd, sf, fh, "black", rng, ppm)))
    back = facade_material(f"slab_back_{idx}", np_to_image(f"sb{idx}", slab_texture(sw, sf, fh, "red", rng, ppm)))
    wall(f"slab{idx}_front", corners[0], corners[1], 0, Hs, front)
    wall(f"slab{idx}_right", corners[1], corners[2], 0, Hs, side)
    wall(f"slab{idx}_back", corners[2], corners[3], 0, Hs, back)
    wall(f"slab{idx}_left", corners[3], corners[0], 0, Hs, side)
    mesh_obj(f"slab{idx}_roof", [(*c, Hs) for c in corners], [(0, 1, 2, 3)], None, roof_mat)
    # башня
    Ht = tf * fh
    circ = 2 * math.pi * R
    tmat = facade_material(f"tower_{idx}", np_to_image(f"t{idx}", tower_texture(
        circ, tf, fh, b.get("tower_style", "dark"), rng, ppm)))
    theta0 = rot + math.radians(30)  # шов текстуры прячем в сторону пластины
    cylinder(f"tower{idx}", tx, ty, R, 0, Ht, theta0, tmat, cap_mat=roof_mat)
    ch = b.get("crown_height", 3.2)
    cmat = facade_material(f"crown_{idx}", np_to_image(f"c{idx}", crown_texture(circ, ch, ppm)), cutout=True)
    cylinder(f"crown{idx}", tx, ty, R, Ht, Ht + ch, theta0, cmat)


def _leafy_bmesh(bm, centers, rng, sub=2, rough=0.45):
    import bmesh
    from mathutils import Matrix, Vector, noise
    for (x, y, z, r) in centers:
        res = bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=r,
                                         matrix=Matrix.Translation((x, y, z)))
        off = Vector((rng.uniform(0, 100), rng.uniform(0, 100), rng.uniform(0, 100)))
        for v in res["verts"]:
            n = (v.co - Vector((x, y, z))).normalized()
            d = noise.fractal(v.co * (1.2 / max(r, 0.3)) + off, 0.6, 2.2, 3)
            v.co += n * d * r * rough


def leafy_object(name, centers, mat, rng, sub=2, rough=0.45):
    import bmesh
    bm = bmesh.new()
    _leafy_bmesh(bm, centers, rng, sub, rough)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    me.polygons.foreach_set("use_smooth", [True] * len(me.polygons))
    ob = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(ob)
    me.materials.append(mat)
    return ob


def blob(name, loc, r, mat, seed, strength=0.35):
    rng = random.Random(seed)
    centers = [(loc[0] + rng.gauss(0, r * 1.2), loc[1] + rng.gauss(0, r * 0.6),
                rng.uniform(0.1, 0.45) * r, r * rng.uniform(0.2, 0.4)) for _ in range(28)]
    return leafy_object(name, centers, mat, rng, sub=1, rough=strength)


def tree(i, x, y, h, rng, leaf, bark, detail=1.0):
    import bmesh
    from mathutils import Matrix
    r = random.Random(int(rng.integers(0, 1 << 30)))
    trunk_h = h * r.uniform(0.35, 0.5)
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=8, radius1=max(0.18, h * 0.025),
                          radius2=max(0.1, h * 0.012), depth=trunk_h,
                          matrix=Matrix.Translation((x, y, trunk_h / 2)))
    # ветки
    for _ in range(4):
        a = r.uniform(0, 6.28); L = h * 0.2
        bmesh.ops.create_cone(bm, cap_ends=True, segments=6, radius1=h * 0.01, radius2=h * 0.004, depth=L,
                              matrix=Matrix.Translation((x + math.cos(a) * L * 0.3, y + math.sin(a) * L * 0.3,
                                                         trunk_h + L * 0.3)) @ Matrix.Rotation(0.7, 4, (math.sin(a), -math.cos(a), 0)))
    me = bpy.data.meshes.new(f"trunk{i}"); bm.to_mesh(me); bm.free()
    ob = bpy.data.objects.new(f"trunk{i}", me); bpy.context.collection.objects.link(ob); me.materials.append(bark)
    # крона: облако пучков листвы в эллипсоиде, с просветами
    cw, chh = h * r.uniform(0.28, 0.4), (h - trunk_h) * 0.55
    cz = trunk_h + chh * 0.9
    centers = []
    for _ in range(int((140 + h * 10) * detail)):
        while True:
            u = [r.uniform(-1, 1) for _ in range(3)]
            if sum(k * k for k in u) <= 1:
                break
        centers.append((x + u[0] * cw, y + u[1] * cw, cz + u[2] * chh, r.uniform(0.28, 0.6) * (h / 12) / math.sqrt(detail)))
    leafy_object(f"crown{i}", centers, leaf, r, sub=1, rough=0.6)


def gradient_sky(nt, bg, S):
    N, L = nt.nodes, nt.links
    tc = N.new("ShaderNodeTexCoord")
    sep = N.new("ShaderNodeSeparateXYZ"); L.new(tc.outputs["Generated"], sep.inputs[0])
    # градиент по высоте
    ramp = N.new("ShaderNodeValToRGB"); cr = ramp.color_ramp
    cr.elements[0].position = 0.0; cr.elements[0].color = (*S.get("horizon", (0.55, 0.66, 0.82)), 1)
    cr.elements[1].position = 0.6; cr.elements[1].color = (*S.get("zenith", (0.07, 0.17, 0.5)), 1)
    L.new(sep.outputs["Z"], ramp.inputs[0])
    # облака: проекция на плоскость неба
    add = N.new("ShaderNodeMath"); add.operation = "ADD"; add.inputs[1].default_value = 0.08
    L.new(sep.outputs["Z"], add.inputs[0])
    comb = N.new("ShaderNodeCombineXYZ")
    dx = N.new("ShaderNodeMath"); dx.operation = "DIVIDE"; L.new(sep.outputs["X"], dx.inputs[0]); L.new(add.outputs[0], dx.inputs[1])
    dy = N.new("ShaderNodeMath"); dy.operation = "DIVIDE"; L.new(sep.outputs["Y"], dy.inputs[0]); L.new(add.outputs[0], dy.inputs[1])
    L.new(dx.outputs[0], comb.inputs[0]); L.new(dy.outputs[0], comb.inputs[1])
    mp = N.new("ShaderNodeMapping"); mp.inputs["Scale"].default_value = (0.7, 2.2, 1)
    mp.inputs["Rotation"].default_value = (0, 0, math.radians(S.get("cloud_dir", 35)))
    L.new(comb.outputs[0], mp.inputs[0])
    nz = N.new("ShaderNodeTexNoise"); nz.inputs["Scale"].default_value = 1.6
    nz.inputs["Detail"].default_value = 12; nz.inputs["Roughness"].default_value = 0.62
    L.new(mp.outputs[0], nz.inputs["Vector"])
    cm = N.new("ShaderNodeValToRGB")
    cov = S.get("clouds", 0.45)
    cm.color_ramp.elements[0].position = 0.62 - cov * 0.2; cm.color_ramp.elements[1].position = 0.8
    L.new(nz.outputs["Fac"], cm.inputs[0])
    # облака гаснут у горизонта
    fade = N.new("ShaderNodeMapRange"); fade.inputs["From Min"].default_value = 0.02
    fade.inputs["From Max"].default_value = 0.25
    L.new(sep.outputs["Z"], fade.inputs["Value"])
    mul = N.new("ShaderNodeMath"); mul.operation = "MULTIPLY"
    L.new(cm.outputs["Color"], mul.inputs[0]); L.new(fade.outputs[0], mul.inputs[1])
    mix = N.new("ShaderNodeMix"); mix.data_type = "RGBA"
    L.new(mul.outputs[0], mix.inputs["Factor"])
    L.new(ramp.outputs["Color"], mix.inputs["A"])
    mix.inputs["B"].default_value = (0.92, 0.93, 0.96, 1)
    L.new(mix.outputs["Result"], bg.inputs[0])
    bg.inputs[1].default_value = S.get("sky_strength", 1.0)


# --------------------------------------------------------------------- сцена
def build(cfg, preview=False):
    clear()
    sc = bpy.context.scene
    rng = np.random.default_rng(cfg.get("seed", 7))
    prng = random.Random(cfg.get("seed", 7))
    ppm = cfg.get("texture_ppm", 28) * (0.5 if preview else 1)
    roof = simple_material("roof", (0.15, 0.15, 0.15), 0.8)[0]
    for i, b in enumerate(cfg["buildings"]):
        building(b, i, rng, ppm, roof)

    # земля, пруд
    L = cfg.get("landscape", {})
    shore = L.get("shore_y", -60)
    mesh_obj("ground", [(-600, shore, 0), (800, shore, 0), (800, 900, 0), (-600, 900, 0)],
             [(0, 1, 2, 3)], None, grass_material())
    bank_m = simple_material("bank", (0.06, 0.07, 0.03), 0.95)[0]
    mesh_obj("bank", [(-600, shore - 3, -0.35), (800, shore - 3, -0.35), (800, shore, 0), (-600, shore, 0)],
             [(0, 1, 2, 3)], None, bank_m)
    if L.get("pond", True):
        mesh_obj("water", [(-600, -900, -0.3), (800, -900, -0.3), (800, shore - 1, -0.3), (-600, shore - 1, -0.3)],
                 [(0, 1, 2, 3)], None, water_material())
    pave = simple_material("pave", (0.22, 0.21, 0.2), 0.85)[0]
    for i, b in enumerate(cfg["buildings"]):
        tx, ty = b["tower_center"]
        mesh_obj(f"plaza{i}", [(tx - 18, ty - 18, 0.02), (tx + 40, ty - 18, 0.02),
                               (tx + 40, ty + 20, 0.02), (tx - 18, ty + 20, 0.02)], [(0, 1, 2, 3)], None, pave)

    leaf = foliage_material("leaf", (0.018, 0.05, 0.01), (0.09, 0.15, 0.025))
    flower = foliage_material("flower", (0.07, 0.045, 0.11), (0.16, 0.11, 0.2))
    hedge = foliage_material("hedge", (0.02, 0.07, 0.015), (0.07, 0.14, 0.03))
    bark = simple_material("bark", (0.06, 0.045, 0.035), 0.9)[0]
    n = 0
    for t in L.get("trees", []):
        tree(n, t[0], t[1], t[2], rng, leaf, bark); n += 1
    band = L.get("tree_band")
    if band:
        for k in range(band["count"]):
            x = prng.uniform(*band["x"]); y = prng.uniform(*band["y"])
            tree(n, x, y, prng.uniform(*band["h"]), rng, leaf, bark); n += 1
    far = L.get("far_trees")
    if far:
        for k in range(far["count"]):
            x = prng.uniform(*far["x"]); y = prng.uniform(*far["y"])
            tree(n, x, y, prng.uniform(*far["h"]), rng, leaf, bark, detail=0.35); n += 1
    shrubs = L.get("shrubs")
    if shrubs:
        for k in range(shrubs["count"]):
            x = prng.uniform(*shrubs["x"]); y = prng.uniform(*shrubs["y"])
            blob(f"shrub{k}", (x, y, 0.3), prng.uniform(0.6, 1.4),
                 flower if prng.random() < shrubs.get("flower_share", 0.3) else hedge, k, 0.3)

    # небо и солнце
    S = cfg.get("sun", {})
    world = bpy.data.worlds.new("w"); sc.world = world
    nt = world.node_tree; bg = nt.nodes["Background"]
    if S.get("sky_mode", "gradient_clouds") == "gradient_clouds":
        gradient_sky(nt, bg, S)
    sky = nt.nodes.new("ShaderNodeTexSky"); sky.sky_type = "MULTIPLE_SCATTERING"
    sky.sun_disc = False
    sky.sun_elevation = math.radians(S.get("elevation", 35))
    sky.sun_rotation = math.radians(S.get("azimuth", 200))
    sky.air_density = S.get("air", 1.0); sky.aerosol_density = S.get("haze", 1.0)
    sky.altitude = S.get("altitude", 0.0)
    if S.get("sky_mode", "gradient_clouds") != "gradient_clouds":
        nt.links.new(sky.outputs[0], bg.inputs[0])
        bg.inputs[1].default_value = S.get("sky_strength", 0.25)
    sun = bpy.data.lights.new("sun", "SUN"); sun.energy = S.get("strength", 3.5)
    sun.angle = math.radians(0.8); sun.color = S.get("color", (1.0, 0.95, 0.88))
    so = bpy.data.objects.new("sun", sun); sc.collection.objects.link(so)
    el, az = math.radians(S.get("elevation", 35)), math.radians(S.get("azimuth", 200))
    # направление на солнце = (cos el sin az, cos el cos az, sin el) - согласовано с Sky
    so.rotation_euler = (math.pi / 2 - el, 0, math.pi - az)

    # камера
    C = cfg["camera"]
    cam = bpy.data.cameras.new("cam"); cam.lens = C.get("lens", 26)
    cam.shift_y = C.get("shift_y", 0.0); cam.sensor_width = 36
    co = bpy.data.objects.new("cam", cam); sc.collection.objects.link(co); sc.camera = co
    co.location = C["location"]
    co.rotation_euler = [math.radians(a) for a in C["rotation"]]

    # рендер
    R = cfg.get("render", {})
    sc.render.engine = "CYCLES"
    sc.cycles.device = "CPU"
    sc.cycles.samples = 24 if preview else R.get("samples", 128)
    sc.cycles.use_denoising = True
    sc.render.resolution_x, sc.render.resolution_y = R.get("size", [1800, 1012])
    sc.render.resolution_percentage = 50 if preview else 100
    sc.render.threads_mode = "AUTO"
    sc.view_settings.view_transform = "AgX"
    try:
        sc.view_settings.look = R.get("look", "AgX - Medium High Contrast")
    except TypeError:
        pass
    sc.view_settings.exposure = R.get("exposure", 0.0)
    sc.render.image_settings.file_format = "PNG"


def main():
    a = [x for x in sys.argv[1:] if not x.startswith("--")]
    cfg = json.load(open(a[0]))
    build(cfg, preview="--preview" in sys.argv)
    bpy.context.scene.render.filepath = os.path.abspath(a[1])
    if "--blend" in sys.argv:
        bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(a[1]).rsplit(".", 1)[0] + ".blend")
    bpy.ops.render.render(write_still=True)
    print("saved", a[1])


if __name__ == "__main__":
    main()
