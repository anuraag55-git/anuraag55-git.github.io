"""Dragon, step 2: sculpt at full resolution with real scales, retopologise, unwrap, bake, export.
   python3 build_dragon.py [voxel size]   ->  ../assets/dragon/head.glb and texture maps"""
import sys, os, time; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np, bpy, math
from sculpt import *
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets', 'dragon'); os.makedirs(OUT, exist_ok=True)
H = float(sys.argv[1]) if len(sys.argv) > 1 else .0085; SIZE = 2048
bpy.ops.wm.read_factory_settings(use_empty=True); S = bpy.context.scene; S.render.engine = 'CYCLES'; S.cycles.samples = 1
t0 = time.time(); log = lambda *a: print(f'[{time.time() - t0:5.0f}s]', *a, flush=True)
BRONZE, ANTIQUE, GOLD, PALE, PLUM, BONE = (np.array(c, F) for c in ((.050, .023, .009), (.47, .275, .085), (.90, .585, .19), (.56, .44, .27), (.10, .022, .030), (.72, .60, .38)))
mix = lambda a, b, t: a + (b - a) * np.clip(t, 0, 1)[:, None]
near = lambda d, w: np.exp(-(np.maximum(d, 0) / w) ** 2)

def surface(f, lo, hi, h, sym=True, warped=True):
    lo = (-hi[0], lo[1], lo[2]) if sym else lo; ax, p = grid(lo, hi, h); d = np.broadcast_to(f(warp(p) if warped else p), [len(a) for a in ax]).astype(F)
    v, fa, _, _ = marching_cubes(d, 0, spacing=(h,) * 3); return (v + (ax[0][0], ax[1][0], ax[2][0])).astype(F), fa
def normals(v, f):
    a, b, c = v[f[:, 0]], v[f[:, 1]], v[f[:, 2]]; n = np.cross(b - a, c - a); N = np.zeros_like(v)
    for i in range(3): np.add.at(N, f[:, i], n)
    return N / np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9)
def detail(v, f, size, mask, amp):
    P = v.copy(); P[:, 0] = np.abs(P[:, 0]); c = np.zeros(len(v), F)
    for i in range(0, len(v), 200000): c[i:i + 200000] = cells(P[i:i + 200000], size)
    N = normals(v, f); sgn = 1 if (N * (v - v.mean(0))).sum() > 0 else -1; return v + N * sgn * ((c - .35) * amp * mask)[:, None], c

def obj(name, v, f, col=None, mr=None):
    me = bpy.data.meshes.new(name); me.vertices.add(len(v)); me.vertices.foreach_set('co', np.stack([v[:, 0], -v[:, 2], v[:, 1]], 1).ravel())
    me.loops.add(len(f) * 3); me.loops.foreach_set('vertex_index', f.astype(np.int32).ravel()); me.polygons.add(len(f)); me.polygons.foreach_set('loop_start', np.arange(0, len(f) * 3, 3, dtype=np.int32)); me.update(); me.validate()
    if col is not None:
        for n, a in (('col', col), ('mr', mr)): at = me.attributes.new(n, 'FLOAT_COLOR', 'POINT'); at.data.foreach_set('color', np.concatenate([a, np.ones((len(a), 1), F)], 1).astype(F).ravel())
    me.shade_smooth(); o = bpy.data.objects.new(name, me); S.collection.objects.link(o); return o
def low(src_v, src_f, name, tris):
    o = obj(name, src_v, src_f); m = o.modifiers.new('d', 'DECIMATE'); m.ratio = min(1, tris / len(src_f)); bpy.context.view_layer.objects.active = o; bpy.ops.object.modifier_apply(modifier='d'); o.data.shade_smooth(); return o

PAIRS = []
def part(name, f, lo, hi, tris, paint, size=.055, amp=.011, sym=True, warped=True, h=H):
    v, fa = surface(f, lo, hi, h, sym, warped); w = np.stack(warp((v[:, 0], v[:, 1], v[:, 2])) if warped else (v[:, 0], v[:, 1], v[:, 2]), 1).astype(F); mask, colour = paint(w, None)
    base = v; v2, c = detail(v, fa, size, mask, amp) if amp else (v, np.ones(len(v), F)); _, colour = paint(w, c); col, mr = colour
    hi_o = obj(name + '_hi', v2, fa, np.clip(col, 0, 1).astype(F), mr.astype(F)); lo_v, lo_f = surface(f, lo, hi, h * 1.7, sym, warped); lo_o = low(lo_v, lo_f, name, tris); PAIRS.append((hi_o, lo_o)); log(name, len(fa), 'to', len(lo_o.data.polygons))

def scaly(c, k, tint, gold):  # antique gold on the exposed face, deep bronze in the recess, richer gold on the raised bone
    n = len(c); rng = np.random.default_rng(1); base = mix(np.tile(BRONZE, (n, 1)), np.tile(ANTIQUE, (n, 1)), np.clip(c * 1.25 - .12, 0, 1) * tint); rim = near(np.abs(c - .30), .055) * k * np.clip(.45 + 1.6 * gold, 0, 1); m = np.clip(rim * .7 + gold, 0, 1)
    col = mix(base, np.tile(GOLD, (n, 1)), m); mr = np.stack([np.ones(n), np.clip(.52 - .15 * c + .02 * rng.random(n) - .12 * gold, .1, 1), np.clip(.80 + m * .2, 0, 1)], 1); return col, mr
def paint_skull(w, c):
    q = (np.abs(w[:, 0]), w[:, 1], w[:, 2]); x, y, z = q
    lip = near(chain(q, [((.215, .0, .78), .055), ((.235, -.02, 1.1), .06), ((.235, .0, 1.45), .058), ((.225, -.015, 1.78), .062), ((.15, .03, 2.06), .06), ((0, .035, 2.15), .06)], .05), .035)
    lid = near(ell(q, (.345, .30, .92), (.15, .14, .185)), .03); nose = near(ell(q, (.10, .19, 2.06), (.2, .13, .17)), .06); inside = np.clip(near(ell(q, (0, -.11, 1.35), (.165, .125, .72)), .012) + ((x < .19) & (y < -.03) & (z > .75)) * 1., 0, 1)
    brow = near(chain(q, [((.12, .37, 1.20), .055), ((.29, .455, .96), .085), ((.40, .50, .66), .085), ((.50, .60, .36), .045), ((.56, .70, .14), .012)], .05), .02); tip = np.clip((.62 - z) * 2.2, 0, 1)
    cheek = near(chain(q, [((.40, .10, .66), .075), ((.50, .06, .36), .035), ((.60, .03, .10), .010)], .05), .02) * np.clip((.55 - z) * 3, 0, 1)
    bridge = sum(near(ell(q, (0, .455 - (zz - 1.) * .2, zz), (r * .8, r, r * 1.35), -.5), .012) for zz, r in ((1.02, .06), (1.2, .055), (1.38, .05), (1.55, .044)))
    mask = np.clip(1 - lip * .9 - lid - nose * .9 - inside - brow * .55 - bridge * .8, 0, 1)
    if c is None: return mask, None
    gold = np.clip(brow * (.35 + .65 * tip) + cheek + bridge * .9 + lid * .30 + lip * .06, 0, 1); belly = np.clip((-.12 - y) * 5, 0, 1) * np.clip((.55 - z) * 4, 0, 1)
    col, mr = scaly(np.where(mask > .3, c, .75), mask, 1 - .35 * nose, gold); col = mix(col, np.tile(PALE * .55, (len(c), 1)), belly * c); col = mix(col, np.tile(PLUM, (len(c), 1)), inside); mr[:, 1] = np.where(inside > .5, .28, mr[:, 1]); mr[:, 2] *= 1 - inside; return mask, (col, mr)
def paint_jaw(w, c):
    x, y, z = np.abs(w[:, 0]), w[:, 1], w[:, 2]; inside = np.clip(((x < .15) & (y > -.19) & (z > .55)) * 1. + near(ell((x, y, z), (0, -.045, 1.35), (.135, .135, .62)), .02), 0, 1) * np.clip((1.66 - z) * 12, 0, 1); lip = np.clip((y + .155) * 14, 0, 1) * (z > .7); mask = np.clip(1 - inside - lip, 0, 1)
    if c is None: return mask, None
    spur = np.clip((.52 - z) * 3.5, 0, 1) * (y < -.2); col, mr = scaly(np.where(mask > .3, c, .75), mask, np.ones(len(c)), spur + lip * .1); under = np.clip((-.27 - y) * 12, 0, 1); col = mix(col, np.tile(PALE * .6, (len(c), 1)), under * c * (1 - spur)); col = mix(col, np.tile(PLUM * 1.3, (len(c), 1)), inside); mr[:, 1] = np.where(inside > .5, .3, mr[:, 1]); mr[:, 2] *= (1 - inside) * (1 - under * .8); return mask, (col, mr)
def paint_horn(w, c):
    n = len(w); t = np.clip((-w[:, 2] + .2) / 2.1, 0, 1)
    if c is None: return np.zeros(n, F), None
    rng = np.random.default_rng(2); col = mix(np.tile(BRONZE * 1.6, (n, 1)), np.tile(BONE, (n, 1)), t * 1.5 - .1); col = mix(col, np.tile(GOLD, (n, 1)), (t - .72) * 5) * (.86 + .14 * rng.random((n, 1))); return 0, (col, np.stack([np.ones(n), .46 - .2 * t, np.clip((t - .72) * 5, 0, 1)], 1))
def paint_bone(w, c):
    n = len(w)
    if c is None: return np.zeros(n, F), None
    return 0, (np.tile(BONE * 1.1, (n, 1)), np.tile(np.array([1, .28, 0.], F), (n, 1)))
def paint_talon(w, c):
    n = len(w)
    if c is None: return np.zeros(n, F), None
    t = np.clip((-.99 - w[:, 1]) / .16, 0, 1); return 0, (mix(np.tile(BRONZE * 1.4, (n, 1)), np.tile(GOLD, (n, 1)), t * 1.4), np.stack([np.ones(n), .34 - .1 * t, .2 + .8 * t], 1))
def paint_ear(w, c):
    n = len(w); a = np.abs(w[:, 0])
    if c is None: return np.ones(n, F) * .4, None
    col, mr = scaly(c, np.ones(n) * .3, np.ones(n), np.clip((a - .72) * 2.6, 0, .9)); return 0, (col, mr)
def paint_leg(w, c):
    n = len(w); q = (w[:, 0], w[:, 1], w[:, 2]); spur = near(chain(q, [((.37, -.56, -.46), .07), ((.44, -.58, -.68), .035), ((.50, -.52, -.86), .004)], .03), .02)
    if c is None: return np.clip(1 - spur, 0, 1), None
    col, mr = scaly(c, np.ones(n), np.ones(n), np.clip(spur * np.clip((-.5 - w[:, 2]) * 3, 0, 1) + np.clip((-.9 - w[:, 1]) * 5, 0, .12), 0, 1)); return 0, (col, mr)

part('skull', skull, (0, -.75, -.62), (.75, 1.0, 2.15), 15000, paint_skull, size=.068, amp=.014)
part('jaw', jaw, (0, -.62, .1), (.55, .2, 1.95), 4200, paint_jaw, size=.05)
part('horns', horns, (0, .4, -2.05), (1.0, 2.15, .4), 5200, paint_horn, amp=0, h=H * 1.15)
part('ears', ears, (0, .15, -.7), (1.12, .65, .4), 1500, paint_ear, size=.045, amp=.006)
part('teethU', lambda p: teeth(p, True), (0, -.32, .95), (.3, .06, 2.05), 1500, paint_bone, amp=0, h=H * .7)
part('teethL', lambda p: teeth(p, False), (0, -.22, 1.0), (.3, .2, 1.95), 1000, paint_bone, amp=0, h=H * .7)
part('leg', leg, (-.5, -1.12, -.95), (.98, .5, .85), 4600, paint_leg, size=.06, amp=.011, sym=False, warped=False)
part('talons', talons, (.1, -1.22, -.12), (1.05, -.92, .92), 900, paint_talon, amp=0, sym=False, warped=False, h=H * .8)

TILE = {'skull': (0, .36, .64), 'jaw': (.64, .64, .36), 'horns': (.64, .28, .36), 'leg': (0, 0, .36), 'ears': (.36, .0, .27), 'teethU': (.64, .1, .17), 'teethL': (.82, .1, .17), 'talons': (.64, 0, .1)}
for _, o in PAIRS:
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o; bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=math.radians(62), island_margin=.006); bpy.ops.object.mode_set(mode='OBJECT')
    uv = o.data.uv_layers.active.data; a = np.empty(len(uv) * 2, F); uv.foreach_get('uv', a); x, y, s = TILE[o.name]; a = a.reshape(-1, 2) * (s - .008) + (x + .004, y + .004); uv.foreach_set('uv', a.astype(F).ravel())
log('unwrapped')
imgs = {n: bpy.data.images.new(n, SIZE, SIZE, is_data=n != 'color') for n in ('color', 'mr', 'normal', 'ao')}
mt = bpy.data.materials.new('bake'); mt.use_nodes = True; nt = mt.node_tree; tex = nt.nodes.new('ShaderNodeTexImage')
hm = bpy.data.materials.new('hi'); hm.use_nodes = True; ht = hm.node_tree; ht.nodes.clear(); out = ht.nodes.new('ShaderNodeOutputMaterial'); em = ht.nodes.new('ShaderNodeEmission'); at = ht.nodes.new('ShaderNodeAttribute'); ht.links.new(at.outputs['Color'], em.inputs['Color']); ht.links.new(em.outputs[0], out.inputs[0])
for h, l in PAIRS: h.data.materials.append(hm); l.data.materials.append(mt)
S.render.bake.use_selected_to_active = True; S.render.bake.cage_extrusion = .022; S.render.bake.max_ray_distance = .06; S.render.bake.margin = 8
first = {}
for kind, typ, attr, spp in (('color', 'EMIT', 'col', 2), ('mr', 'EMIT', 'mr', 1), ('normal', 'NORMAL', None, 2), ('ao', 'AO', None, 12)):
    tex.image = imgs[kind]; nt.nodes.active = tex; S.cycles.samples = spp
    if attr: at.attribute_name = attr
    for h, l in PAIRS:
        for q, r in PAIRS: q.hide_render = kind == 'ao' and False or q is not h; r.hide_render = r is not l
        bpy.ops.object.select_all(action='DESELECT'); h.select_set(True); l.select_set(True); bpy.context.view_layer.objects.active = l; bpy.ops.object.bake(type=typ, use_clear=kind not in first); first[kind] = 1
    log('baked', kind)
px = {k: np.array(i.pixels[:], F).reshape(SIZE, SIZE, 4)[::-1] for k, i in imgs.items()}
from PIL import Image
sv = lambda a, n, q=88: Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8)).save(os.path.join(OUT, n), quality=q)
srgb = lambda c: np.where(c <= .0031308, c * 12.92, 1.055 * np.clip(c, 1e-6, None) ** (1 / 2.4) - .055)
sv(px['color'][..., :3], 'head-color.webp'); orm = px['mr'][..., :3].copy(); orm[..., 0] = px['ao'][..., 0]; sv(orm, 'head-orm.webp', 84); sv(px['normal'][..., :3], 'head-normal.webp', 90)
for h, _ in PAIRS: bpy.data.objects.remove(h)
bpy.ops.object.select_all(action='SELECT')
for m in bpy.data.materials: m.use_nodes = False
bpy.ops.export_scene.gltf(filepath=os.path.join(HERE, 'export', 'head.glb'), export_format='GLB', export_materials='NONE', export_yup=True, use_selection=True, export_apply=True)
log({f: os.path.getsize(os.path.join(OUT, f)) for f in os.listdir(OUT)}); print('EYE', unwarp(EYE[0]), EYE[1])
