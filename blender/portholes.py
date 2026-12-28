"""The six project windows, path traced. Every screen shows a real capture from that project; AEGIS has none, because its interface is private.
   python3 portholes.py name [size] [samples]"""
import bpy, math, sys, os, random
from mathutils import Vector
HERE = os.path.dirname(os.path.abspath(__file__)); A = os.path.join(HERE, '..', 'assets'); name = sys.argv[1]; SIZE = int(sys.argv[2]) if len(sys.argv) > 2 else 760; SPP = int(sys.argv[3]) if len(sys.argv) > 3 else 110
bpy.ops.wm.read_factory_settings(use_empty=True); S = bpy.context.scene; S.render.engine = 'CYCLES'; S.cycles.samples = SPP; S.cycles.use_denoising = True; S.cycles.max_bounces = 7; S.cycles.sample_clamp_indirect = 6; S.render.resolution_x = S.render.resolution_y = SIZE; S.view_settings.view_transform = 'AgX'; S.view_settings.look = 'AgX - Medium High Contrast'
W = bpy.data.worlds.new('w'); S.world = W; W.use_nodes = True
def world(c, k): b = W.node_tree.nodes['Background']; b.inputs[0].default_value = (*c, 1); b.inputs[1].default_value = k
def hexc(h): h = h.lstrip('#'); return tuple((int(h[i:i + 2], 16) / 255) ** 2.2 for i in (0, 2, 4))
def mat(col, rough=.3, metal=0., bump=0., scale=40., var=.0, coat=0., emit=None, ek=0., trans=0., ior=1.45, stretch=None):
    m = bpy.data.materials.new('m'); m.use_nodes = True; n = m.node_tree; b = n.nodes['Principled BSDF']; I = b.inputs; I['Base Color'].default_value = (*(hexc(col) if isinstance(col, str) else col), 1); I['Roughness'].default_value = rough; I['Metallic'].default_value = metal; I['Coat Weight'].default_value = coat; I['Coat Roughness'].default_value = .06; I['Transmission Weight'].default_value = trans; I['IOR'].default_value = ior
    if emit: I['Emission Color'].default_value = (*hexc(emit), 1); I['Emission Strength'].default_value = ek
    if bump or var:
        tc = n.nodes.new('ShaderNodeTexCoord'); mp = n.nodes.new('ShaderNodeMapping'); t = n.nodes.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value = scale; t.inputs['Detail'].default_value = 9; mp.inputs['Scale'].default_value = stretch or (1, 1, 1); n.links.new(tc.outputs['Object'], mp.inputs[0]); n.links.new(mp.outputs[0], t.inputs['Vector'])
        if bump: bp = n.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = bump; bp.inputs['Distance'].default_value = .02; n.links.new(t.outputs[0], bp.inputs['Height']); n.links.new(bp.outputs[0], I['Normal'])
        if var: r = n.nodes.new('ShaderNodeMapRange'); r.inputs[1].default_value = .3; r.inputs[2].default_value = .7; r.inputs[3].default_value = max(.03, rough - var); r.inputs[4].default_value = rough + var; n.links.new(t.outputs[0], r.inputs[0]); n.links.new(r.outputs[0], I['Roughness'])
    return m
def fin(o, m, bevel=0., seg=3, smooth=True):
    if m: o.data.materials.clear(); o.data.materials.append(m)
    if bevel: q = o.modifiers.new('b', 'BEVEL'); q.width = bevel; q.segments = seg; q.limit_method = 'ANGLE'
    if smooth: o.data.shade_smooth(); e = o.modifiers.new('w', 'WEIGHTED_NORMAL') if bevel else None
    return o
def cube(s, l, m, bevel=.01, r=(0, 0, 0)): bpy.ops.mesh.primitive_cube_add(size=1, location=l, rotation=r); o = bpy.context.object; o.scale = s; bpy.ops.object.transform_apply(location=False, rotation=False, scale=True); return fin(o, m, bevel)
def cyl(r, h, l, m, v=64, bevel=.006, rot=(0, 0, 0), r2=None): bpy.ops.mesh.primitive_cone_add(vertices=v, radius1=r, radius2=r if r2 is None else r2, depth=h, location=l, rotation=rot); return fin(bpy.context.object, m, bevel, smooth=v > 12)
def tube(r, wall, h, l, m, rot): bpy.ops.mesh.primitive_cylinder_add(vertices=128, radius=r, depth=h, location=l, rotation=rot, end_fill_type='NOTHING'); o = bpy.context.object; q = o.modifiers.new('s', 'SOLIDIFY'); q.thickness = wall; q.offset = -1; return fin(o, m, .008)
def backdrop(col, k, at=(0, 6, 1.1), size=11):
    bpy.ops.mesh.primitive_plane_add(size=size, location=at, rotation=(math.pi / 2, 0, 0)); p = bpy.context.object; m = bpy.data.materials.new('bd'); m.use_nodes = True; n = m.node_tree; n.nodes.clear(); o = n.nodes.new('ShaderNodeOutputMaterial'); e = n.nodes.new('ShaderNodeEmission'); g = n.nodes.new('ShaderNodeTexGradient'); g.gradient_type = 'SPHERICAL'; t = n.nodes.new('ShaderNodeTexCoord'); mp = n.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (.20, .30, 1); pw = n.nodes.new('ShaderNodeMath'); pw.operation = 'POWER'; pw.inputs[1].default_value = 1.7; ml = n.nodes.new('ShaderNodeMath'); ml.operation = 'MULTIPLY'; ml.inputs[1].default_value = k; e.inputs[0].default_value = (*hexc(col), 1)
    for a, b in ((t.outputs['Object'], mp.inputs[0]), (mp.outputs[0], g.inputs[0]), (g.outputs['Fac'], pw.inputs[0]), (pw.outputs[0], ml.inputs[0]), (ml.outputs[0], e.inputs[1]), (e.outputs[0], o.inputs[0])): n.links.new(a, b)
    p.data.materials.append(m)
def ball(r, l, m, sc=(1, 1, 1)): bpy.ops.mesh.primitive_uv_sphere_add(segments=64, ring_count=32, radius=r, location=l); o = bpy.context.object; o.scale = sc; return fin(o, m)
def tor(R, r, l, m, rot=(0, 0, 0)): bpy.ops.mesh.primitive_torus_add(major_radius=R, minor_radius=r, major_segments=128, minor_segments=20, location=l, rotation=rot); return fin(bpy.context.object, m)
def area(l, to, size, col, k, sy=None): d = bpy.data.lights.new('a', 'AREA'); d.energy = k * 1.75; d.color = hexc(col); d.size = size; d.shape = 'RECTANGLE' if sy else 'SQUARE'; d.size_y = sy or size; o = bpy.data.objects.new('a', d); S.collection.objects.link(o); o.location = l; o.rotation_euler = (Vector(to) - Vector(l)).to_track_quat('-Z', 'Y').to_euler(); return o
def camera(l, to, lens=55, f=2.2, focus=None): c = bpy.data.cameras.new('c'); c.lens = lens; c.dof.use_dof = True; c.dof.aperture_fstop = f; o = bpy.data.objects.new('c', c); S.collection.objects.link(o); o.location = l; o.rotation_euler = (Vector(to) - Vector(l)).to_track_quat('-Z', 'Y').to_euler(); c.dof.focus_distance = (Vector(focus or to) - Vector(l)).length; S.camera = o
def screen(img, w, asp, loc, yaw=0, lean=.10, k=1.0, crop=None, stand=True):
    """a thin display with a real capture on it; crop = (u0, v0, u1, v1) from the top left"""
    h = w / asp; root = bpy.data.objects.new('r', None); S.collection.objects.link(root); root.location = loc; root.rotation_euler = (-lean, 0, yaw); body = mat('#15171b', .32, .9, var=.08); parts = [cube((w + .07, .045, h + .07), (0, .03, h / 2 + .06), body, .016)]
    bpy.ops.mesh.primitive_plane_add(size=1, rotation=(math.pi / 2, 0, 0)); p = bpy.context.object; p.scale = (w, h, 1); p.location = (0, .0, h / 2 + .06); uv = p.data.uv_layers.active.data; u0, v0, u1, v1 = crop or (0, 0, 1, 1)
    for d in uv: d.uv = (u0 + d.uv[0] * (u1 - u0), 1 - v1 + d.uv[1] * (v1 - v0))
    m = bpy.data.materials.new('s'); m.use_nodes = True; n = m.node_tree; b = n.nodes['Principled BSDF']; t = n.nodes.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(os.path.abspath(os.path.join(A, img))); n.links.new(t.outputs[0], b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value = k; b.inputs['Base Color'].default_value = (.004, .004, .005, 1); b.inputs['Roughness'].default_value = .09; b.inputs['Coat Weight'].default_value = .4; p.data.materials.append(m); parts.append(p)
    if stand: parts += [cube((w * .32, .26, .022), (0, .10, .011), body, .008), cube((.10, .03, .3), (0, .085, .15), body, .008)]
    for q in parts: q.parent = root
    return root
def plasma():
    m = bpy.data.materials.new('pl'); m.use_nodes = True; n = m.node_tree; b = n.nodes['Principled BSDF']; t = n.nodes.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value = 5.5; t.inputs['Detail'].default_value = 7; t.inputs['Distortion'].default_value = 2.4; c = n.nodes.new('ShaderNodeValToRGB'); E = c.color_ramp.elements; E[0].position = .40; E[0].color = (0, .010, .05, 1); E[1].position = .72; E[1].color = (.75, .95, 1, 1); q = E.new(.55); q.color = (0, .16, .75, 1); tc = n.nodes.new('ShaderNodeTexCoord'); n.links.new(tc.outputs['Object'], t.inputs['Vector']); n.links.new(t.outputs[0], c.inputs[0]); n.links.new(c.outputs[0], b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value = 3.2; b.inputs['Base Color'].default_value = (0, .02, .08, 1); b.inputs['Roughness'].default_value = .2; return m
def table(col='#0c0d10', rough=.20, scale=9): bpy.ops.mesh.primitive_plane_add(size=30); return fin(bpy.context.object, mat(col, rough, .0, bump=.05, scale=scale, var=.10, coat=.5), smooth=False)
random.seed(5)
if name == 'marketing':
    backdrop('#8a5a1c', 0.5)
    world((.010, .014, .028), 1); table('#0b0c10'); screen('evidence-marketing-overview.jpg', 2.55, 1.782, (-.32, 1.05, 0), .10, k=.62); brass = mat('#d9a24a', .20, 1, var=.09, scale=30, stretch=(1, 1, .04)); dark = mat('#17181c', .35, .9)
    for i, v in enumerate((10.7, 4.3, 5.1, 8.3, 5.5, 9.1)):   # platform revenue, in the order the report lists it
        x = -1.02 + i * .42; h = v * .105; cyl(.135, h, (x, -.10 - i * .03, h / 2 + .05), brass, 8, .008); cyl(.175, .05, (x, -.10 - i * .03, .025), dark, 48, .008)
    area((-3, -2.4, 3.4), (0, 0, .4), 1.5, '#ffd9a0', 170); area((3.4, 1.4, 1.8), (0, 0, .5), .6, '#3f7dff', 120, 2.6); area((0, 3.0, 3.4), (0, .4, .4), 2.4, '#ffb45e', 80); camera((.62, -4.3, 1.42), (-.02, .2, .66), 52, 1.6, (0, -.15, .6))
elif name == 'aeromind':
    backdrop('#0f6a50', 0.42)
    world((.006, .020, .018), 1); table('#0a0f0e'); screen('evidence-aeromind-tests.jpg', 2.6, 1.78, (.05, 1.25, 0), -.06, k=1.7); shell = mat('#d8dcdc', .28, .0, coat=.6, var=.05); carbon = mat('#101214', .38, .3, bump=.03, scale=90); alu = mat('#9aa3a8', .24, 1, var=.05); z = .36
    ball(.30, (0, -.35, z), shell, (1, .62, .34)); cube((.30, .22, .05), (0, -.35, z + .085), carbon, .02); ball(.07, (0, -.565, z - .055), carbon); cyl(.045, .05, (0, -.625, z - .055), alu, 48, .004, (math.pi / 2, 0, 0)); cyl(.034, .012, (0, -.652, z - .055), mat('#05070c', .03, 0, coat=1), 48, .002, (math.pi / 2, 0, 0)); cyl(.012, .01, (.085, -.54, z + .03), mat('#ffffff', .3, emit='#4dffb8', ek=26), 24, .001, (math.pi / 2, 0, 0)); cyl(.012, .01, (-.085, -.54, z + .03), mat('#ffffff', .3, emit='#4dffb8', ek=26), 24, .001, (math.pi / 2, 0, 0))
    for sx in (-1, 1):
        for sy in (-1, 1):
            c = Vector((sx * .62, -.35 + sy * .40, z + .05)); mid = (c + Vector((sx * .12, -.35, z))) / 2; d = c - Vector((sx * .12, -.35, z)); a = cyl(.024, d.length, mid, carbon, 24, .003); a.rotation_euler = d.to_track_quat('Z', 'Y').to_euler(); cyl(.050, .085, c, alu, 48, .006); cyl(.010, .05, c + Vector((0, 0, .055)), alu, 24, .001); t = random.random() * 3
            for q in (0, math.pi): p = cube((.34, .036, .006), c + Vector((math.cos(t + q) * .18, math.sin(t + q) * .18, .070)), carbon, .003); p.rotation_euler = (.16, 0, t + q)
            tor(.385, .009, c + Vector((0, 0, .07)), carbon)
        cyl(.010, .42, (sx * .19, -.35, .05), carbon, 16, .002, (math.pi / 2, 0, 0)); [cyl(.009, .30, (sx * .165, -.35 + q, .18), carbon, 16, .001, (0, -sx * .17, 0)) for q in (-.12, .12)]
    area((-2.6, -2.8, 3.0), (0, -.2, .3), 1.5, '#fff0d8', 170); area((3.2, 1.0, 1.6), (0, -.2, .4), .6, '#2fd09a', 130, 2.4); area((-2.8, 1.8, 2.0), (0, 0, .4), .6, '#37b0a0', 70, 2.4); camera((.75, -3.7, 1.30), (.02, .0, .52), 50, 1.8, (0, -.5, .4))
elif name == 'jarvis':
    backdrop('#1c4a9a', 0.5)
    world((.006, .012, .028), 1); table('#090b11'); screen('evidence-jarvis-widget.jpg', 2.25, 1.62, (.10, 1.15, 0), -.05, k=2.4, crop=(0, .0, 1, .71)); steel = mat('#aab4c2', .20, 1, var=.07, scale=50); gun = mat('#22262d', .34, .9, var=.06)
    ball(.40, (-.34, -.25, .52), mat('#dff4ff', .0, 0, trans=1, ior=1.42)); ball(.215, (-.34, -.25, .52), plasma()); tor(.33, .035, (-.34, -.25, .115), steel); cyl(.40, .08, (-.34, -.25, .04), gun, 96, .02)
    [tor(.47 + i * .05, .010, (-.34, -.25, .52), steel, (1.1 + i * .9, .5 * i + .3, 0)) for i in range(2)]
    cyl(.19, .04, (.66, -.35, .02), gun, 64, .01); cyl(.016, .5, (.66, -.35, .28), steel, 24, .002); cyl(.095, .30, (.66, -.35, .62), gun, 64, .02, (.18, 0, 0)); tor(.098, .010, (.66, -.35, .63), steel, (.18, 0, 0)); ball(.098, (.66, -.376, .77), mat('#8b95a3', .32, 1, bump=1., scale=160))
    area((-2.8, -2.4, 3.2), (0, 0, .5), 1.3, '#dce8ff', 110); area((3.0, .8, 1.7), (0, -.2, .5), .5, '#7a5cff', 120, 2.6); area((-3.0, 1.2, 1.6), (0, 0, .5), .5, '#2f8dff', 110, 2.4); camera((.35, -4.0, 1.22), (.08, .1, .62), 52, 1.7, (-.3, -.4, .5))
elif name == 'houseai':
    backdrop('#7a3f86', 0.45)
    world((.020, .016, .030), 1); table('#0f0c0b'); screen('evidence-houseai-prediction.jpg', 1.95, 1.25, (.60, 1.35, 0), -.16, k=.55, crop=(0, .06, 1, .86)); wall = mat('#e4ddd2', .62, 0, bump=.10, scale=60); wood = mat('#7a4a28', .42, 0, bump=.12, scale=14, var=.08, stretch=(1, 1, 9)); slate = mat('#1b1c20', .42, .1, bump=.10, scale=50); frame = mat('#0d0e10', .35, .7); warm = mat('#2a1608', .25, emit='#ffb060', ek=5.5); glass = mat('#ffffff', .0, 0, trans=1, ior=1.1); grass = mat('#24341c', .95, 0, bump=1., scale=120)
    ox, oy = -.28, -.25; cube((2.0, 1.45, .10), (ox, oy, .05), wood, .015); cube((1.92, 1.37, .02), (ox, oy, .105), grass, .004); cube((.52, .62, .016), (ox + .50, oy - .36, .117), mat('#77736c', .7, bump=.2, scale=80), .004)
    def storey(x, y, z, w, d, h, glaz):
        cube((w, .03, h), (x, y + d / 2, z + h / 2), wall, .004); cube((.03, d, h), (x - w / 2, y, z + h / 2), wall, .004); cube((.03, d, h), (x + w / 2, y, z + h / 2), wall, .004); cube((w + .16, d + .18, .035), (x, y - .02, z + h + .017), slate, .006); cube((w - .04, .02, h - .03), (x, y + d / 2 - .06, z + h / 2), warm, 0); n = glaz
        for i in range(n + 1): cube((.014, .022, h), (x - w / 2 + i * w / n, y - d / 2, z + h / 2), frame, .002)
        cube((w, .022, .014), (x, y - d / 2, z + h - .007), frame, .002); cube((w * .32, d * .3, h * .22), (x - w * .15, y + .02, z + h * .11), wood, .01); l = bpy.data.lights.new('p', 'POINT'); l.energy = 9; l.color = hexc('#ffb463'); l.shadow_soft_size = .05; o = bpy.data.objects.new('p', l); S.collection.objects.link(o); o.location = (x + w * .2, y, z + h * .72)
    storey(ox - .20, oy + .08, .115, 1.05, .62, .34, 7); storey(ox - .02, oy + .10, .49, .86, .54, .31, 6); cube((.22, .56, .72), (ox + .45, oy + .10, .475), wood, .006); cube((.50, .30, .02), (ox - .52, oy - .33, .128), wood, .003)
    for i in range(9):
        a = random.random() * 6.28; x, y = ox + (.80 if i % 2 else -.86) + random.uniform(-.09, .09), oy + random.uniform(-.6, .55); h = random.uniform(.16, .34); cyl(.010, h, (x, y, .115 + h / 2), wood, 12, .001); [ball(random.uniform(.055, .10), (x + random.uniform(-.05, .05), y + random.uniform(-.05, .05), .115 + h + random.uniform(-.03, .07)), mat((.035 + random.random() * .03, .075, .022), .9, bump=1., scale=70)) for _ in range(5)]
    area((-3, -2.6, 3.4), (0, 0, .3), 1.2, '#ffe2bd', 110); area((3.2, 1.0, 2.0), (0, 0, .4), .6, '#8a5cff', 110, 2.6); area((-1, 3, 3), (0, 0, .4), 2, '#ff9a4a', 60); camera((.55, -3.9, 1.62), (.0, .05, .48), 50, 2.2, (-.2, -.55, .4))
elif name == 'aegis':
    backdrop('#8a1a10', 0.55)
    world((.016, .005, .005), 1); table('#0d0a0b'); body = mat('#202227', .36, .9, bump=.03, scale=120, var=.08); satin = mat('#8e8a88', .22, 1, var=.06, stretch=(1, 1, 1)); gold = mat('#cf9444', .20, 1, var=.06); black = mat('#040405', .45); y = -.1; F = (math.pi / 2, 0, 0); z = .98
    tube(.86, .06, .9, (0, y + .55, z), body, F); cyl(.84, .04, (0, y + .98, z), black, 96, .004, F); tube(.90, .10, .11, (0, y + .12, z), body, F); tor(.865, .022, (0, y + .055, z), gold, F); tube(.80, .07, .5, (0, y + .33, z), black, F); [tor(.70 - i * .085, .020 - i * .002, (0, y + .02 + i * .055, z), satin if i % 2 else body, F) for i in range(5)]
    ball(.60, (0, y + .34, z), mat('#ffffff', .0, 0, trans=1, ior=1.5), (1, .42, 1)); cyl(.36, .02, (0, y + .50, z), mat('#180404', .15, 0, coat=1), 96, .004, F); [cube((.40, .010, .19), (math.cos(i * math.pi / 3 + .3) * .25, y + .47, z + math.sin(i * math.pi / 3 + .3) * .25), body, .004, (0, -(i * math.pi / 3 + .3) + 1.05, 0)) for i in range(6)]; ball(.115, (0, y + .52, z), mat('#ff3a24', .3, emit='#ff2c16', ek=22))
    for i in range(28): a = i / 28 * 6.2832; cyl(.013, .02, (math.cos(a) * .805, y + .045, z + math.sin(a) * .805), mat('#ffffff', .3, emit='#ff3a22', ek=9 if i % 7 else 34), 20, .002, F)
    for i in range(6): a = i / 6 * 6.2832 + .26; cyl(.024, .03, (math.cos(a) * .885, y + .065, z + math.sin(a) * .885), satin, 6, .003, F)
    cube((.42, .5, .30), (0, y + .6, .13), body, .03); area((-2.6, -2.8, 3.0), (0, 0, 1), 1.0, '#ffe0c0', 120, 1.8); area((2.8, -.8, 2.2), (0, 0, 1), .35, '#ff5a3c', 90, 2.8); area((0, 2.4, 3.2), (0, 0, 1), 1.6, '#ff6a4a', 140); camera((.62, -3.5, 1.28), (0, 0, .90), 52, 2.4, (0, -.1, 1))
elif name == 'neurobeats':
    backdrop('#0e6478', 0.45)
    world((.006, .016, .024), 1); table('#080b0e'); screen('evidence-neurobeats-ui.jpg', 2.0, 1.467, (.12, 1.30, .10), -.05, k=1.15); ivory = mat('#ece7da', .16, 0, coat=.8, var=.04); ebony = mat('#0b0b0d', .14, 0, coat=.9, var=.04); wood = mat('#120d0b', .16, 0, coat=1, bump=.03, scale=20); glow = mat('#bfefff', .2, emit='#27c4ff', ek=2.6); brass = mat('#cfa24e', .2, 1)
    cube((4.6, .10, .34), (0, .52, .17), wood, .03); cube((4.6, .22, .10), (0, -.72, .05), wood, .03); cube((4.6, 1.2, .06), (0, -.1, .03), wood, .01); w = .152; lit = {-7: 1, -3: 1, 0: 1, 4: 1, 8: 1}
    for i in range(-14, 15):
        dn = -.022 if i in lit else 0; o = cube((w - .006, 1.02, .12), (i * w, -.09, .14 + dn), ivory, .009)
        if i in lit: cube((w - .05, .30, .004), (i * w, -.42, .2025 + dn), glow, .001)
        if i % 7 in (0, 1, 3, 4, 5): cube((.082, .64, .12), (i * w + w / 2, .10, .245), ebony, .012)
    cube((4.5, .02, .012), (0, .465, .215), mat('#7a1418', .9), .002); cube((4.6, .012, .03), (0, .463, .30), brass, .003)
    area((-2.6, -2.6, 3.2), (0, 0, .2), 1.4, '#fff0dc', 130); area((3.0, .4, 1.6), (0, 0, .2), .5, '#29b8d8', 130, 2.8); area((-2.6, 1.6, 2.4), (0, 0, .3), .7, '#2f7dff', 80, 2.2); camera((.95, -3.2, 1.45), (.06, .10, .46), 48, 1.8, (.1, -.45, .2))
out = os.path.join(HERE, 'export', f'world-{name}.png'); S.render.filepath = out; bpy.ops.render.render(write_still=True)
from PIL import Image; Image.open(out).convert('RGB').resize((720, 720), Image.LANCZOS).save(out.replace('.png', '.jpg'), quality=88); os.remove(out)
