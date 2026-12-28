import sys; sys.path.insert(0,'.'); import numpy as np, bpy, math; from sculpt import *
h=float(sys.argv[1]) if len(sys.argv)>1 else .016
bpy.ops.wm.read_factory_settings(use_empty=True); S=bpy.context.scene
def add(v,f,col,rough=.45,metal=0.):
    me=bpy.data.meshes.new('m'); me.from_pydata([(a,-c,b) for a,b,c in v.tolist()],[],f.tolist()); me.shade_smooth(); o=bpy.data.objects.new('m',me); S.collection.objects.link(o)
    m=bpy.data.materials.new('m'); m.use_nodes=True; b=m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value=(*col,1); b.inputs['Roughness'].default_value=rough; b.inputs['Metallic'].default_value=metal; me.materials.append(m); return o
def both(f,lo,hi,col,**k):
    ax,p=grid((-hi[0],lo[1],lo[2]),hi,h); d=np.broadcast_to(f(warp(p)),[len(a) for a in ax]).astype(np.float32); v,fa,_,_=marching_cubes(d,0,spacing=(h,)*3); return add(v+(ax[0][0],ax[1][0],ax[2][0]),fa[:,::-1] if 0 else fa,col,**k)
both(skull,(0,-.7,-.7),(.75,.9,2.35),(.10,.13,.30)); both(jaw,(0,-.6,.1),(.6,.2,2.15),(.10,.13,.30))
both(horns,(0,.3,-2.05),(1.0,1.95,.4),(.75,.6,.35)); both(ears,(0,.05,-.7),(1.1,.6,.4),(.12,.12,.3))
both(lambda p:teeth(p,True),(0,-.3,1.0),(.3,.05,2.25),(.9,.86,.75)); both(lambda p:teeth(p,False),(0,-.2,1.1),(.3,.15,2.1),(.9,.86,.75))
for s in(-1,1):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=EYE[1],location=(lambda e:(s*e[0],-e[2],e[1]))(unwarp(EYE[0])),segments=48,ring_count=24); o=bpy.context.object; o.data.shade_smooth(); m=bpy.data.materials.new('e'); m.use_nodes=True; b=m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value=(1,.55,.08,1); b.inputs['Roughness'].default_value=.08; o.data.materials.append(m)
w=bpy.data.worlds.new('w'); S.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(.10,.12,.2,1)
def L(loc,e,size,c):
    l=bpy.data.lights.new('l','AREA'); l.energy=e; l.size=size; l.color=c; o=bpy.data.objects.new('l',l); o.location=loc; S.collection.objects.link(o); o.rotation_euler=(-__import__('mathutils').Vector(loc)+__import__('mathutils').Vector((0,-1,.2))).to_track_quat('-Z','Y').to_euler()
L((3,-4,4),260,2,(1,.9,.75)); L((-4,-2,2),120,2,(.5,.6,1)); L((0,3,3),200,2,(1,.7,.4))
c=bpy.data.cameras.new('c'); co=bpy.data.objects.new('c',c); S.collection.objects.link(co); S.camera=co; c.lens=60
from mathutils import Vector
S.render.engine='CYCLES'; S.cycles.samples=16; S.cycles.use_denoising=True; S.render.resolution_x=760; S.render.resolution_y=560; S.view_settings.view_transform='AgX'
for n,loc in enumerate([(5.6,-1.0,.6),(3.6,-5.0,.9),(0,-6.6,.5),(2.6,-4.2,3.2)]):
    co.location=loc; co.rotation_euler=(Vector((0,-.55,.35))-Vector(loc)).to_track_quat('-Z','Y').to_euler(); S.render.filepath=f'/home/claude/tools/d/p{n}.png'; bpy.ops.render.render(write_still=True)
