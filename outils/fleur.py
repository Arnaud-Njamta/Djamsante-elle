# Rendu des images de phase. Usage : python3 outils/fleur.py <phase> <sortie.png> [largeur hauteur echantillons]
import bpy, sys, math, random
from mathutils import Vector, noise
phase, out = sys.argv[1], sys.argv[2]
W, H, S = (int(x) for x in (sys.argv[3:6] or (540, 640, 32)))
PH = {
 # ouverture, teinte base/bord petale, fond haut/bas, lumiere cle, contre-jour
 'regles':        dict(o=.20, base=(.30,.006,.03), tip=(.62,.03,.10), bg=((.16,.012,.045),(.035,.002,.014)), key=(1,.72,.70), rim=(1,.25,.38), tilt=.10),
 'folliculaire':  dict(o=.50, base=(.92,.16,.34), tip=(1,.52,.62), bg=((.05,.30,.27),(.008,.07,.075)), key=(1,.95,.86), rim=(.45,1,.88), tilt=.30),
 'ovulation':     dict(o=1.0, base=(.95,.25,.20), tip=(1,.70,.50), bg=((.80,.36,.14),(.24,.05,.07)), key=(1,.86,.62), rim=(1,.72,.30), tilt=.62),
 'luteale':       dict(o=.82, base=(.36,.12,.62), tip=(.80,.62,.96), bg=((.20,.11,.46),(.035,.015,.13)), key=(.95,.86,1), rim=(.62,.45,1), tilt=.52),
 'premenstruelle':dict(o=.38, base=(.16,.07,.40), tip=(.50,.36,.82), bg=((.05,.06,.22),(.008,.008,.045)), key=(.70,.78,1), rim=(.98,.45,.62), tilt=.22),
}
PH['ensemble']=dict(PH['luteale'],bg=((.07,.045,.17),(.012,.008,.04)),key=(1,.86,.80),rim=(.75,.55,1))
P=PH[phase]
random.seed(4)
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
sc.render.engine='CYCLES'; c=sc.cycles; c.device='CPU'; c.samples=S; c.use_denoising=True; c.max_bounces=8; c.transparent_max_bounces=6; c.adaptive_threshold=.03
sc.render.resolution_x, sc.render.resolution_y = W, H
sc.view_settings.view_transform='AgX'; sc.view_settings.look='AgX - Medium High Contrast'
sc.render.threads_mode='AUTO'

def mat(name, build):
    m=bpy.data.materials.new(name); m.use_nodes=True; nt=m.node_tree; build(nt, nt.nodes['Principled BSDF']); return m
def petal_mat(nt,b):
    N,L=nt.nodes,nt.links
    uv=N.new('ShaderNodeUVMap'); sep=N.new('ShaderNodeSeparateXYZ'); L.new(uv.outputs[0],sep.inputs[0])
    ramp=N.new('ShaderNodeValToRGB'); e=ramp.color_ramp.elements
    e[0].color=(*P['base'],1); e[0].position=.05; e[1].color=(*P['tip'],1); e[1].position=.85
    nz=N.new('ShaderNodeTexNoise'); mp=N.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value=(1.6,46,1); L.new(uv.outputs[0],mp.inputs[0]); L.new(mp.outputs[0],nz.inputs[0]); nz.inputs['Scale'].default_value=2.2; nz.inputs['Detail'].default_value=5
    add=N.new('ShaderNodeMath'); add.operation='MULTIPLY_ADD'; L.new(nz.outputs[0],add.inputs[0]); add.inputs[1].default_value=.42; L.new(sep.outputs[0],add.inputs[2]) 
    sub=N.new('ShaderNodeMath'); sub.operation='SUBTRACT'; L.new(add.outputs[0],sub.inputs[0]); sub.inputs[1].default_value=.21; L.new(sub.outputs[0],ramp.inputs[0])
    L.new(ramp.outputs[0],b.inputs['Base Color'])
    b.inputs['Roughness'].default_value=.42; b.inputs['Sheen Weight'].default_value=.35; b.inputs['Sheen Roughness'].default_value=.4
    b.inputs['Subsurface Weight'].default_value=.25; b.inputs['Subsurface Radius'].default_value=(.12,.05,.05); b.inputs['Subsurface Scale'].default_value=.35
    bump=N.new('ShaderNodeBump'); bump.inputs['Strength'].default_value=.22; bump.inputs['Distance'].default_value=.02; L.new(nz.outputs[0],bump.inputs['Height']); L.new(bump.outputs[0],b.inputs['Normal'])
    tr=N.new('ShaderNodeBsdfTranslucent'); L.new(ramp.outputs[0],tr.inputs[0]); L.new(bump.outputs[0],tr.inputs[1])
    mix=N.new('ShaderNodeMixShader'); mix.inputs[0].default_value=.38; L.new(b.outputs[0],mix.inputs[1]); L.new(tr.outputs[0],mix.inputs[2]); L.new(mix.outputs[0],N['Material Output'].inputs[0])
def simple(col,rough,metal=0,trans=0,emit=0,sss=0):
    def f(nt,b):
        b.inputs['Base Color'].default_value=(*col,1); b.inputs['Roughness'].default_value=rough; b.inputs['Metallic'].default_value=metal; b.inputs['Transmission Weight'].default_value=trans
        b.inputs['Subsurface Weight'].default_value=sss
        if trans: b.inputs['IOR'].default_value=1.33
        if emit: b.inputs['Emission Color'].default_value=(*col,1); b.inputs['Emission Strength'].default_value=emit
    return f
def sph(loc,r,m,parent='r',sq=1):
    parent=root if parent=='r' else parent
    bpy.ops.mesh.primitive_uv_sphere_add(segments=24,ring_count=14,radius=r,location=loc); ob=bpy.context.object; ob.scale.z=sq
    for p in ob.data.polygons: p.use_smooth=True
    ob.data.materials.append(m); ob.parent=parent; return ob
MG=MA=MD=None
def fleur(pal,o,tilt,loc,rotz=.3,scale=1,seed=4):
    global P,MP,root,drops,MG,MA,MD
    bgP=P; P=dict(P,base=pal['base'],tip=pal['tip']); random.seed(seed); MP=mat('petale',petal_mat)
    MG=mat('tige',simple((.05,.16,.06),.5,sss=.1)); MA=mat('anthere',simple((.95,.55,.12),.55)); MD=mat('goutte',simple((1,1,1),.0,trans=1))

    root=bpy.data.objects.new('fleur',None); sc.collection.objects.link(root)
    drops=[]
    def petal(ang, length, width, th0, th1, curl, z0, r0, seed, ruffle):
        nu,nv=44,28; vs=[];uvs=[];fs=[]
        # ligne centrale : theta = angle depuis la verticale
        x,z=r0,z0; cl=[]
        for i in range(nu+1):
            u=i/nu; th=th0+(th1-th0)*u**1.25+curl*max(0,u-.62)**2*6
            cl.append((x,z,th)); x+=math.sin(th)*length/nu; z+=math.cos(th)*length/nu
        for i,(x,z,th) in enumerate(cl):
            u=i/nu; w=width*(.22+.78*min(1,u*1.75)**.85)*math.sqrt(max(0,1-max(0,(u-.52)/.48)**2.7))+.002
            for j in range(nv+1):
                v=j/nv*2-1; cup=(1-.45*u)*.55*v*v*w
                a=v*w; n=noise.noise(Vector((v*1.7+seed,u*2.3,seed*.7)))
                rf=ruffle*u*u*(abs(v)**1.5*math.sin(v*9+seed*3)*.6+n*.9)
                # repere local : tangente (radiale), normale vers l'interieur
                nx,nz=-math.cos(th),math.sin(th)
                px=x+nx*(cup+rf); pz=z+nz*(cup+rf)
                vs.append((px*math.cos(ang)-a*math.sin(ang), px*math.sin(ang)+a*math.cos(ang), pz)); uvs.append((u,j/nv))
        for i in range(nu):
            for j in range(nv):
                k=i*(nv+1)+j; fs.append((k,k+1,k+nv+2,k+nv+1))
        me=bpy.data.meshes.new('p'); me.from_pydata(vs,[],fs); ul=me.uv_layers.new()
        for l in me.loops: ul.data[l.index].uv=uvs[l.vertex_index]
        for p in me.polygons: p.use_smooth=True
        me.materials.append(MP); ob=bpy.data.objects.new('p',me); ob.parent=root; sc.collection.objects.link(ob)
        so=ob.modifiers.new('e','SOLIDIFY'); so.thickness=.006; so.offset=0; ob.modifiers.new('s','SUBSURF').render_levels=1
        return vs,nu,nv
    rings=[(5,1.02,.34,.02,.10),(6,1.22,.43,.16,.55),(8,1.42,.50,.34,1.05),(9,1.50,.52,.55,1.38)]
    for k,(n,L_,w_,a0,a1) in enumerate(rings):
        for i in range(n):
            s=k*10+i; ang=2*math.pi*i/n+k*.41+random.uniform(-.09,.09); f=random.uniform(.93,1.07)
            op=o*(.55+.45*k/3) if o<1 else 1
            t0=.05+a0*op*1.05; t1=-.18*(1-op)+a1*op*1.12+random.uniform(-.05,.05)
            vs,nu,nv=petal(ang,L_*f,w_*f,t0,t1,.55*op*(.3+k*.35),.02*(3-k),.035+.02*k,s,.055+.05*op)
            if k>=2:
                for _ in range(5):
                    i2=random.randint(int(nu*.35),int(nu*.9)); j2=random.randint(5,nv-5); drops.append(vs[i2*(nv+1)+j2])
    def sph(loc,r,m,parent='r',sq=1):
        parent=root if parent=='r' else parent
        bpy.ops.mesh.primitive_uv_sphere_add(segments=24,ring_count=14,radius=r,location=loc); ob=bpy.context.object; ob.scale.z=sq
        for p in ob.data.polygons: p.use_smooth=True
        ob.data.materials.append(m); ob.parent=parent; return ob
    if o>.7:
        for i in range(48):
            a=i*2.399; r=.009*math.sqrt(i)*1.4; h=.42+.1*random.random()-r*.5; t=Vector((math.cos(a)*r*3.0,math.sin(a)*r*3.0,h))
            cu=bpy.data.curves.new('f','CURVE'); cu.dimensions='3D'; cu.bevel_depth=.0045; sp=cu.splines.new('BEZIER'); sp.bezier_points.add(1)
            for q,(pt,hd) in enumerate(((Vector((t.x*.25,t.y*.25,.05)),Vector((0,0,.15))),(t,Vector((t.x*.4,t.y*.4,.05))))):
                bp=sp.bezier_points[q]; bp.co=pt; bp.handle_left=pt-hd; bp.handle_right=pt+hd
            cu.materials.append(MA); ob=bpy.data.objects.new('f',cu); ob.parent=root; sc.collection.objects.link(ob); sph(t,.017,MA,sq=1.5)
    for d in drops: sph(Vector(d)+Vector((0,0,.008)),random.uniform(.008,.022),MD,sq=.8)
    cu=bpy.data.curves.new('t','CURVE'); cu.dimensions='3D'; cu.bevel_depth=.045; sp=cu.splines.new('BEZIER'); sp.bezier_points.add(1)
    for q,pt in enumerate((Vector((0,0,.05)),Vector((.3,.1,-7)))): bp=sp.bezier_points[q]; bp.co=pt; bp.handle_left=pt+Vector((0,0,.6)); bp.handle_right=pt-Vector((0,0,.6))
    cu.materials.append(MG); st=bpy.data.objects.new('t',cu); st.parent=root; sc.collection.objects.link(st)
    root.rotation_euler=(tilt,.06,rotz); root.location=loc; root.scale=(scale,)*3; P=bgP


if phase=='ensemble':
    for (k,oo,ti,lo,rz,sc_) in [('ovulation',1,.75,(-.95,.2,.05),.2,.72),('luteale',.85,.6,(.75,.35,.62),1.1,.70),('regles',.55,.5,(-.12,-.55,-.62),2.0,.66),('folliculaire',.75,.65,(1.2,-.25,-.45),.8,.62),('premenstruelle',.5,.35,(-.35,.7,1.05),.4,.62)]:
        fleur(PH[k],oo,ti,(lo[0]*.8,lo[1],lo[2]*.9+.05),rz,sc_,seed=int(rz*10)+3)
else: fleur(P,P['o'],P['tilt'],(0,0,-.15 if P['o']<.6 else .1))
# fond degrade + bokeh
def bgm(nt,b):
    N,L=nt.nodes,nt.links; tc=N.new('ShaderNodeTexCoord'); g=N.new('ShaderNodeTexGradient'); g.gradient_type='SPHERICAL'; mp=N.new('ShaderNodeMapping'); mp.inputs['Location'].default_value=(-.52,-.62,0); mp.inputs['Scale'].default_value=(1.05,1.05,1)
    L.new(tc.outputs['UV'],mp.inputs[0]); L.new(mp.outputs[0],g.inputs[0]); r=N.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].color=(*P['bg'][1],1); r.color_ramp.elements[1].color=(*P['bg'][0],1); r.color_ramp.interpolation='EASE'
    L.new(g.outputs[0],r.inputs[0]); em=N.new('ShaderNodeEmission'); em.inputs[1].default_value={'ovulation':.62,'folliculaire':.55,'luteale':.72}.get(phase,.8); L.new(r.outputs[0],em.inputs[0]); L.new(em.outputs[0],N['Material Output'].inputs[0])
bpy.ops.mesh.primitive_plane_add(size=16,location=(0,5,0),rotation=(math.pi/2,0,0)); bpy.context.object.data.materials.append(mat('fond',bgm))
MB=mat('bokeh',simple(P['rim'],1,emit=1.6))
for i in range(46): sph((random.uniform(-3.6,3.6),random.uniform(1.6,4.5),random.uniform(-3,3.6)),random.uniform(.008,.026),MB,None)
def area(loc,size,power,col):
    l=bpy.data.lights.new('a','AREA'); l.energy=power; l.size=size; l.color=col; ob=bpy.data.objects.new('a',l); ob.location=loc; sc.collection.objects.link(ob); ob.rotation_euler=(Vector((0,0,.3))-Vector(loc)).to_track_quat('-Z','Y').to_euler()
area((-2.6,-2.6,3.2),2.4,230,P['key']); area((2.8,1.8,2.2),1.4,330,P['rim']); area((-2.4,2.2,.4),1.2,130,P['rim']); area((.5,-4,-.8),3,30,P['key'])
w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(*P['bg'][0],1); w.node_tree.nodes['Background'].inputs[1].default_value=.35
cam=bpy.data.cameras.new('c'); cam.lens=62; co=bpy.data.objects.new('c',cam); co.location=(0,-6.1,1.35); sc.collection.objects.link(co); sc.camera=co
co.rotation_euler=(Vector((0,0,.28))-co.location).to_track_quat('-Z','Y').to_euler(); cam.dof.use_dof=True; cam.dof.focus_distance=5.75; cam.dof.aperture_fstop=1.4
sc.render.filepath=out; sc.render.image_settings.file_format='PNG'; bpy.ops.render.render(write_still=True)
