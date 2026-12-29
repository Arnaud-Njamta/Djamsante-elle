# Pétales en suspension, fond transparent. Usage : python3 outils/petales.py <sortie.png> [largeur hauteur echantillons]
import bpy, sys, math, random
from mathutils import Vector, noise
out=sys.argv[1]; W,H,S=(int(x) for x in (sys.argv[2:5] or (450,900,48)))
random.seed(11)
bpy.ops.wm.read_factory_settings(use_empty=True)
sc=bpy.context.scene; sc.render.engine='CYCLES'; c=sc.cycles; c.device='CPU'; c.samples=S; c.use_denoising=True; c.max_bounces=6
sc.render.resolution_x,sc.render.resolution_y=W,H; sc.render.film_transparent=True; sc.view_settings.view_transform='Standard'
def matiere(base,tip):
    m=bpy.data.materials.new('p'); m.use_nodes=True; N,L=m.node_tree.nodes,m.node_tree.links; b=N['Principled BSDF']
    uv=N.new('ShaderNodeUVMap'); sep=N.new('ShaderNodeSeparateXYZ'); L.new(uv.outputs[0],sep.inputs[0])
    r=N.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].color=(*base,1); r.color_ramp.elements[1].color=(*tip,1); L.new(sep.outputs[0],r.inputs[0])
    nz=N.new('ShaderNodeTexNoise'); mp=N.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value=(1.6,46,1); L.new(uv.outputs[0],mp.inputs[0]); L.new(mp.outputs[0],nz.inputs[0]); nz.inputs['Scale'].default_value=2.2
    bu=N.new('ShaderNodeBump'); bu.inputs['Strength'].default_value=.2; bu.inputs['Distance'].default_value=.02; L.new(nz.outputs[0],bu.inputs['Height']); L.new(bu.outputs[0],b.inputs['Normal'])
    L.new(r.outputs[0],b.inputs['Base Color']); b.inputs['Roughness'].default_value=.45; b.inputs['Sheen Weight'].default_value=.4; b.inputs['Subsurface Weight'].default_value=.25; b.inputs['Subsurface Scale'].default_value=.3
    tr=N.new('ShaderNodeBsdfTranslucent'); L.new(r.outputs[0],tr.inputs[0]); mx=N.new('ShaderNodeMixShader'); mx.inputs[0].default_value=.4; L.new(b.outputs[0],mx.inputs[1]); L.new(tr.outputs[0],mx.inputs[2]); L.new(mx.outputs[0],N['Material Output'].inputs[0]); return m
M=[matiere((.92,.20,.36),(1,.60,.68)),matiere((.42,.18,.72),(.84,.70,.98)),matiere((.95,.36,.24),(1,.76,.58))]
def petale(loc,rot,k,m,g):
    nu,nv=36,24; vs=[];uvs=[]; x=z=0
    for i in range(nu+1):
        u=i/nu; th=.25+1.25*u+.9*max(0,u-.6)**2*4; w=.52*(.2+.8*min(1,u*1.7)**.85)*math.sqrt(max(0,1-max(0,(u-.5)/.5)**2.6))+.002
        for j in range(nv+1):
            v=j/nv*2-1; n=noise.noise(Vector((v*1.7+g,u*2.3,g*.7))); d=(1-.4*u)*.6*v*v*w+.12*u*u*n
            vs.append((x-math.cos(th)*d,v*w,z+math.sin(th)*d)); uvs.append((u,j/nv))
        x+=math.sin(th)*1.3/nu; z+=math.cos(th)*1.3/nu
    fs=[(a:=i*(nv+1)+j,a+1,a+nv+2,a+nv+1) for i in range(nu) for j in range(nv)]
    me=bpy.data.meshes.new('p'); me.from_pydata(vs,[],fs); ul=me.uv_layers.new()
    for l in me.loops: ul.data[l.index].uv=uvs[l.vertex_index]
    for q in me.polygons: q.use_smooth=True
    me.materials.append(m); o=bpy.data.objects.new('p',me); sc.collection.objects.link(o); o.location=loc; o.rotation_euler=rot; o.scale=(k,)*3
    s=o.modifiers.new('e','SOLIDIFY'); s.thickness=.008; o.modifiers.new('s','SUBSURF').render_levels=1
# (x, profondeur, z, taille) : les pétales restent près des bords, le texte occupe le milieu.
for i,(x,y,z,k) in enumerate([(1.12,-.2,2.35,.85),(-1.15,.9,1.75,.55),(1.35,1.6,.75,.5),(-1.28,-.9,.15,.95),(1.2,.3,-.9,.7),(-1.05,1.8,-1.45,.45),(1.25,-1.2,-2.35,1.0),(-1.2,.2,-2.5,.62),(.1,2.6,2.75,.35)]):
    petale((x,y,z),tuple(random.uniform(0,6.28) for _ in range(3)),k*.72,M[i%3],i*3.1)
def lampe(loc,size,p,col):
    l=bpy.data.lights.new('a','AREA'); l.energy=p; l.size=size; l.color=col; o=bpy.data.objects.new('a',l); o.location=loc; sc.collection.objects.link(o); o.rotation_euler=(-Vector(loc)).to_track_quat('-Z','Y').to_euler()
lampe((-3,-4,4),3,250,(1,.92,.88)); lampe((3,3,2),2.5,240,(.85,.75,1)); lampe((0,-5,-3),4,80,(1,.85,.9))
w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(1,.94,.97,1); w.node_tree.nodes['Background'].inputs[1].default_value=.5
cam=bpy.data.cameras.new('c'); cam.lens=50; cam.sensor_fit='HORIZONTAL'; o=bpy.data.objects.new('c',cam); o.location=(0,-9,0); o.rotation_euler=(math.pi/2,0,0); sc.collection.objects.link(o); sc.camera=o
cam.sensor_width=17.5; cam.dof.use_dof=True; cam.dof.focus_distance=8.8; cam.dof.aperture_fstop=.55
sc.render.filepath=out; sc.render.image_settings.file_format='PNG'; sc.render.image_settings.color_mode='RGBA'; bpy.ops.render.render(write_still=True)

# Deux versions : claires sur fond clair, profondes sur fond sombre. Le texte posé dessus garde son contraste.
import numpy as np
from PIL import Image
im=np.asarray(Image.open(out).convert('RGBA')).astype(float)/255; c,a=im[...,:3],im[...,3:]
v=c.max(-1,keepdims=True); teinte=c/np.maximum(v,1e-3)
for nom,x in (('clair',1-(1-teinte)*.62*(1.25-.5*v)),('sombre',teinte**1.6*(.16+.26*v))):
    Image.fromarray((np.concatenate([x.clip(0,1),a],-1)*255).astype('uint8')).save(out.replace('.png',f'-{nom}.webp'),quality=84,method=6)
