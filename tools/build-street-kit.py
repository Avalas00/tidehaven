"""Original near-street architecture in Blender (no commercial models, no network).
Run from the repo with Blender 4.3+:
  blender -b -t 6 --python-exit-code 1 --python tools/build-street-kit.py
  blender -b -t 6 --python-exit-code 1 --python tools/build-street-kit.py -- mesh tea
  blender -b -t 6 --python-exit-code 1 --python tools/build-street-kit.py -- plates
Each kit exports an embedded glTF mesh and 8 matched low-device angle plates.
X-width, local -Y front, Z-up; each asset is based at 0 and rescaled into a lot.
"""
import bpy, sys, json, math, random
import numpy as np
from mathutils import Vector
from pathlib import Path

out=Path('dist/street-kit').absolute()
out.mkdir(exist_ok=True,parents=True)
MESH='plates' not in sys.argv
PLATES='mesh' not in sys.argv
VIEWS=8
rand=random.Random(18)

def rgb(s): return [((int(s[k:k+2],16)/255+.055)/1.055)**2.4 for k in [0,2,4]]

def palette(name,color,rough=.7,metal=.0,kind=None,glow=0,coat=0):
    m=bpy.data.materials.new(name)
    m.diffuse_color=(*rgb(color),1)
    m.use_nodes=True
    node=m.node_tree.nodes
    p=node.get('Principled BSDF')
    p.inputs['Base Color'].default_value=m.diffuse_color
    p.inputs['Roughness'].default_value=rough
    p.inputs['Metallic'].default_value=metal
    p.inputs['Coat Weight'].default_value=coat
    if glow:
        p.inputs['Emission Color'].default_value=(*rgb(color),1)
        p.inputs['Emission Strength'].default_value=glow
    if kind:
        s=192
        y,x=np.mgrid[0:s,0:s]/s
        seed=sum(map(ord,name))
        d=np.random.default_rng(seed)
        grain=d.normal(0,.027,(s,s))
        t=.91+.013*np.sin(2*np.pi*(x*3+y*4))+.019*np.sin(2*np.pi*(x*21-y*15))+grain
        if kind=='wood':
            w=x+.018*np.cos(y*2*np.pi)+.004*np.sin(2*np.pi*(4*y+x))
            t+=.088*np.sin(w*39*2*np.pi)+.045*np.cos(w*71*2*np.pi+y*3*np.pi)+.085*np.sin(w*7*2*np.pi)
        elif kind=='metal':
            t+=.088*np.sin(x*48*2*np.pi)
            t+=.055*np.cos(y*33*2*np.pi+x*.2)
        elif kind=='brick':
            row=np.floor(y*12)
            u=(x*5.+.5*(row%2))%1
            mortar=((y*12)%1<.046)|(u<.026)
            t+=.075*np.sin(row*59.+np.floor(x*5+.5*(row%2))*22)
            t[mortar]=1.26
        elif kind=='glass':
            t=np.clip(.84+.19*np.sin(2*np.pi*(x*.71+y*.87))+.13*np.sin(2*np.pi*y*1.18),.58,1.28)+grain*.2
        else:
            t+=.063*np.sin(x*28*2*np.pi)*np.cos(y*23*2*np.pi)
        c=np.array(rgb(color))
        data=np.ones((s,s,4),np.float32)
        data[:,:,:3]=np.clip(t[:,:,None]*c+(t[:,:,None]-.8)*.014,0,1)
        im=bpy.data.images.new(name+' base',width=s,height=s)
        im.colorspace_settings.name='sRGB'
        # Image pixels are supplied in display-space to the generated sRGB image.
        data[:,:,:3]=np.where(data[:,:,:3]<.00313,12.92*data[:,:,:3],1.055*np.power(data[:,:,:3],1/2.4)-.055)
        im.pixels.foreach_set(data.ravel())
        im.pack()
        albedo=node.new('ShaderNodeTexImage')
        albedo.image=im
        m.node_tree.links.new(albedo.outputs['Color'],p.inputs['Base Color'])
    return m

def make_palette():
    return {
      'cream':palette('Warm mineral plaster','d6cab4',.86,kind='plaster'),
      'white':palette('Bleached plaster','e4e1d6',.83,kind='plaster'),
      'gray':palette('Pebbled cast stone','a9aaa4',.93,kind='plaster'),
      'green':palette('Salt-worn sage paint','718271',.73,kind='plaster'),
      'wood':palette('Burnt cedar with grain','74533e',.63,kind='wood'),
      'darkWood':palette('Old cedar','3c332b',.56,kind='wood'),
      'honey':palette('Aged cypress','b69769',.67,kind='wood'),
      'copper':palette('Patinated bronze','6f8175',.57,.42,'metal'),
      'stone':palette('Basalt aggregate','747773',.9,kind='plaster'),
      'ipe':palette('Dark fired clay','515c61',.5,.05,'metal'),
      'ipe2':palette('Faded slate tile','6b7475',.6,.10,'plaster'),
      'rust':palette('Muted russet steel','83554b',.69,.22,'metal'),
      'rust2':palette('Dark salt oxidization','624941',.82,.05,'plaster'),
      'brick':palette('Fired brown brick','975b49',.88,kind='brick'),
      'brick2':palette('Rough brick and mortar','7e564b',.93,kind='brick'),
      'creamstone':palette('Limestone bands','cab99f',.76,kind='plaster'),
      'door':palette('Forest enamel','365450',.4,.20,'wood'),
      'iron':palette('Dark anodized metal','343d40',.46,.36,'metal'),
      'iron2':palette('Zinc sheeting','879191',.53,.36,'metal'),
      'glass':palette('Smoke-blue glazing','64787d',.20,.38,'glass',0,.66),
      'shade':palette('Unlit interior shadow','282b2b',.79),
      'warm':palette('Warm amber interior','b9936a',.42,0,'glass',.17),
      'linen':palette('Natural canvas','cabba1',.83,0,'plaster'),
      'indigo':palette('Indigo cloth','3b525e',.96,0,'plaster'),
      'leaf':palette('Olive foliage','64734d',.93,0,'plaster'),
      'leaf2':palette('Young foliage','828d64',.91,0,'plaster')
   }

# Each visible group becomes one material batch, not one draw call per board/tile.
series={}
def face(m,verts,uvs=None):
    bucket=series.setdefault(m,[[],[],[]])
    points,faces,uv=bucket
    n=len(points)
    points.extend(verts)
    faces.append(tuple(range(n,n+len(verts))))
    if uvs is None:
        a,b,c=map(Vector,verts[:3])
        v=(b-a).cross(c-a)
        dim=max(range(3),key=lambda i:abs(v[i]))
        axes=[i for i in range(3) if i!=dim]
        if dim==1 and ('wood' in m.lower() or m in ('honey','darkWood','door')): axes=[0,2]
        uvs=[(p[axes[0]]*.69,p[axes[1]]*.69) for p in verts]
    uv.extend(uvs)

def rect(m,x,y,z,w,d,h,rot=0,ch=0):
    # Local bevel pass gives grazing highlights without shader-dependent outlines.
    a,b,c=w/2,d/2,h/2
    e=min(ch,a*.4,b*.4)
    ring=[(-a+e,-b),(a-e,-b),(a,-b+e),(a,b-e),(a-e,b),(-a+e,b),(-a,b-e),(-a,-b+e)] if e>.0001 else [(-a,-b),(a,-b),(a,b),(-a,b)]
    co,si=math.cos(rot),math.sin(rot)
    loop=lambda height:[(x+co*u-si*v,y+si*u+co*v,height) for u,v in ring]
    lo,hi=loop(z-c),loop(z+c)
    face(m,hi)
    face(m,lo[::-1])
    for i in range(len(lo)):
        j=(i+1)%len(lo);face(m,[lo[i],lo[j],hi[j],hi[i]])

def tube(m,a,b,r=.04,sides=6):
    X,Y=Vector(a),Vector(b);v=(Y-X).normalized()
    z=Vector((0,0,1)) if abs(v.z)<.92 else Vector((0,1,0))
    U=v.cross(z).normalized()*r;W=v.cross(U)
    def ring(o): return [tuple(o+math.cos(i*math.tau/sides)*U+math.sin(i*math.tau/sides)*W) for i in range(sides)]
    A,B=ring(X),ring(Y)
    face(m,A[::-1]);face(m,B)
    for i in range(sides):
        j=(i+1)%sides;face(m,[A[i],A[j],B[j],B[i]])

def window(x,y,z,w,h,frame='honey',kind='recess',split=2):
    # Framing, jamb and dark well survive foreground side views.
    rect('shade',x,y+.087,z,w+.12,.105,h+.125,ch=.019)
    rect('stone',x,y-.039,z-h/2-.063,w+.25,.252,.083,ch=.018)
    face('glass' if kind!='lamp' else 'warm',[(x-w*.5,y-.004,z-h*.5),(x+w*.5,y-.004,z-h*.5),(x+w*.5,y-.004,z+h*.5),(x-w*.5,y-.004,z+h*.5)],[(0,0),(1,0),(1,1),(0,1)])
    for i in [-1,1]:
        rect(frame,x+i*(w*.5+.017),y-.068,z,.066,.122,h+.17,ch=.012)
        rect(frame,x,y-.069,z+i*(h*.5+.014),w+.11,.126,.081,ch=.01)
    for i in range(1,split):
        rect(frame,x+w*(i/split-.5),y-.053,z,.043,.080,h+.032,ch=.006)
    if kind!='door':
        rect(frame,x,y-.047,z-h*.175,w,.071,.039,ch=.009)
    else:
        rect('copper',x+w*.30,y-.075,z-.04,.036,.150,.235,ch=.01)

def course(w,d,zc,h,base,props):
    # Piecewise front wall physically goes around the apertures. Top and sides
    # have the same scanned-style grain scale, but never carry identical panes.
    windows=sorted(props,key=lambda q:q[0])
    Y=-d*.5
    rect(base,0,d*.5-.10,zc,w,.20,h)
    for s in [-1,1]:rect(base,s*(w*.5-.08),0,zc,.17,d,h)
    prev=-w*.5
    for x,z,ww,hh in windows:
        left,right=x-ww*.5,x+ww*.5
        if left>prev:rect(base,(prev+left)*.5,Y,zc,left-prev,.20,h)
        for L,R in [(zc-h*.5,z-hh*.5),(z+hh*.5,zc+h*.5)]:
            if R>L:rect(base,x,Y,(L+R)*.5,ww,.20,R-L)
        prev=right
    if prev<w*.5:rect(base,(prev+w*.5)*.5,Y,zc,w*.5-prev,.20,h)
    rect('shade',0,.31,zc,w-.14,.08,h-.12)

def roof(w,d,z,rise,offset=0,mono=False):
    we,depth=w/2+.34,d/2+.41
    def f(y):return z+(rise*(1-abs(y)/depth) if not mono else rise*(y+depth)/(2*depth))
    rail=[-depth,depth] if mono else [-depth,0,depth]
    for p,q in zip(rail,rail[1:]):
        for x0,x1 in [(-we,we)]:
            face('ipe',[(x0,p+offset,f(p)),(x1,p+offset,f(p)),(x1,q+offset,f(q)),(x0,q+offset,f(q))])
        for i in range(1+int(w/.136)):
            x=-we+.12+i*(2*we-.24)/int(w/.136)
            # Curved ceramic tile ribs, rounded at the eave.
            tone='ipe2' if i%13 in (1,6) else 'ipe'
            for j in range(7 if not mono else 5):
                den=7 if not mono else 5
                ys=p+(q-p)*j/den;ye=p+(q-p)*(j+1)/den+.014
                tube(tone,(x,ys+offset,f(ys)+.034),(x,ye+offset,f(ye)+.034),.043 if not mono else .030,5)
        for xx in [-we,we]:
            tube('darkWood',(xx,p+offset,f(p)-.06),(xx,q+offset,f(q)-.06),.103,8)
    if not mono:
        tube('ipe2',(-we-.06,offset,z+rise+.04),(we+.06,offset,z+rise+.04),.104,8)
    for side in [-1,1]:
        y=side*depth+offset
        tube('iron',(-we,y,f(side*depth)-.09),(we,y,f(side*depth)-.078),.058,7)
        if not mono:
            for i in range(23):
                x=-we+.18+i*(2*we-.36)/22
                rect('wood',x,y-side*.22,f(side*depth)-.111,.087,.45,.111,ch=.014)
    tube('iron',(we-.15,-depth+offset,z-.06),(we-.15,-depth+offset,0.16),.040,7)
    for side in [-1,1]:
        face('cream',[(side*(we-.3),-depth+offset,z-.038),(side*(we-.3),depth+offset,f(depth)-.038),(side*(we-.3),offset,f(0)-.01)])

def pot(x,y,s=1,h=.28):
    rect('rust',x,y,.17*s,s*.54,s*.42,s*.32,ch=.08*s)
    for i in range(13):
        u=rand.uniform(-.22,.22)*s;v=rand.uniform(-.13,.13)*s;p=rand.uniform(.26,.57)*s
        tube('leaf' if i%4 else 'leaf2',(x+u,y+v,.25*s),(x+1.25*u,y+1.32*v,p),rand.uniform(.036,.076)*s,5)

def base(w,d):
    rect('gray',0,0,.20,w+.20,d+.18,.40,ch=.065)
    for i in range(1+int(w/.38)):
        x=-w/2+.11+i*(w-.22)/int(w/.38)
        rect('stone',x,-d*.5-.047,.090,.17,.103,.17)
    rect('creamstone',0,-d*.5-.055,.37,w+.27,.184,.105,ch=.02)

def jp(name):
    tea=name=='tea';wooden=name=='machiya'
    w,d=(5.95,4.23) if tea else ((7.8,5.32) if wooden else (7.3,5.5))
    base(w,d)
    front=-d*.5
    ground=[(-w*.28,1.54,w*.24,1.68),(w*.075,1.57,w*.24,2.08),(w*.332,1.53,w*.188,1.71)]
    color='wood' if tea else 'cream'
    course(w,d,1.809,2.99,color,ground)
    for i,(x,z,ww,hh) in enumerate(ground):window(x,front-.135,z,ww,hh,'darkWood' if tea else 'iron','door' if i==1 else 'lamp',3 if tea else 2)
    for x in [-w/2+.11,-w*.135,w*.213,w/2-.11]:
        rect('darkWood' if tea else 'wood',x,front-.17,1.91,.164,.21,3.06,ch=.018)
    if tea or wooden:
        for i in range(int(w/.125)):
            x=-w/2+.12+i*(w-.24)/(int(w/.125)-1)
            rect('darkWood',x,front-.138,.623,.067,.091,.64+rand.uniform(-.03,.01),ch=.013)
    if tea:
        roof(w+.02,.33,3.20,.36,front-.59,True)
        for i in range(4):
            x=-w*.369+i*w*.248
            tube('darkWood',(x,front-.19,2.36),(x,front-.83,3.19),.070,7)
        for i in range(5):
            x=-.33+i*.299
            h=.53+.031*math.sin(i*4)
            rect('indigo',x,front-.71,2.73,.286,.045,h,ch=.01)
            for j in range(4):rect('indigo',x-.11+j*.07,front-.737,2.73,.034,.027,h-.04,ch=.008)
        for x in [-w*.46,w*.46]:
            tube('iron',(x,front-.78,3.14),(x,front-.78,2.70),.027,8)
            tube('warm',(x,front-.78,2.53),(x,front-.78,2.72),.116,10)
            tube('darkWood',(x,front-.78,2.50),(x,front-.78,2.54),.128,10)
        rect('wood',-w*.26,front-.64,1.11,w*.34,.326,.10,ch=.026)
    else:
        rect('wood',-w*.17,front-.64,3.04,w*.54,1.05,.153,ch=.018)
        for u in [-.423,.083]:
            rect('honey',u*w,front-.87,1.80,.131,.155,2.96,ch=.018)
            for r in [0.96,1.32]:rect('wood',u*w,front-.52,r,.07,.62,.071)
    uw=.87*w if not tea else .96*w
    ud=.81*d if not tea else .92*d
    upperZ=4.062 if not tea else 3.94
    upperH=1.88 if not tea else 1.38
    windows=[(-uw*.27,upperZ,uw*.215,.87),(uw*.27,upperZ,uw*.26,.88)]
    course(uw,ud,upperZ,upperH,'white' if not wooden else 'cream',windows)
    for x,z,ww,hh in windows:
        window(x,-ud*.5-.142,z,ww,hh,'darkWood','recess',4 if wooden else 2)
        if wooden or tea:
            for i in range(8):
                xx=x+(i/7-.5)*ww*.95
                rect('wood',xx,-ud*.5-.317,z,.042,.068,hh+.14,ch=.007)
    rect('wood',0,-ud*.50-.087,upperZ-upperH/2+.12,uw,.17,.18,ch=.009)
    for x in [-uw*.48,uw*.48]:rect('darkWood',x,-ud*.50-.07,upperZ,.121,.10,upperH,ch=.009)
    roof(uw+.06,ud+.08,upperZ+upperH*.5,1.03 if tea else 1.47)
    if wooden:
        rect('wood',uw*.12,-ud*.5-.44,3.31,uw*.76,.98,.191,ch=.025)
        for i in range(13):
            x=uw*(-.25+i*.062)
            rect('wood',x,-ud*.5-.93,3.74,.047,.068,.84,ch=.008)
        tube('iron',(-uw*.26,-ud*.5-.93,4.13),(uw*.49,-ud*.5-.93,4.13),.041)
    else:
        for i in range(13):
            x=+.13*w+i*.045
            rect('iron2',x,d*.5+.17,1.16,.027,.028,.34)
        rect('iron2',w*.18,d*.5+.20,1.16,.67,.35,.53,ch=.02)
    for i in range(6):
        x=(i*.34+.17)*(-1 if i<3 else 1)
        rect('gray',x,front-.75,.16,.46,1.31,.32,ch=.035)
    pot(-w*.43,front-.41,.68);pot(w*.47,front-.46,.95)
    rect('stone',w*.47,front-.46,.041,.60,.55,.082,ch=.028)

def arch(x,y,z,w,h,key='glass'):
    # Real segmented voussoirs, recessed glazing and frame. z is sill height.
    r=w*.47
    mid=z+h-r
    loop=[(x-w*.5,y+.038,z),(x+w*.5,y+.038,z)]
    loop += [(x+math.cos(i*math.pi/10)*w*.5,y+.038,mid+math.sin(i*math.pi/10)*r) for i in range(11)]
    face(key,loop,[(min(1,max(0,(p[0]-x+w*.5)/w)),(p[2]-z)/h) for p in loop])
    for j in range(13):
        a,b=(j+.043)*math.pi/13,(j+.957)*math.pi/13
        def wedge(q,f):return (x+math.cos(q)*(w*.5+f),y-.095,mid+math.sin(q)*(r+f))
        face('creamstone' if j%3==0 else 'brick2',[wedge(a,0),wedge(a,.16),wedge(b,.16),wedge(b,0)])
        tube('iron',wedge(a,.004),wedge(b,.004),.031,6)
    for u in [-.5,0,.5]:
        rect('iron',x+w*u,y-.085,(z+mid)/2,.063,.085,mid-z,ch=.011)
    rect('iron',x,y-.082,mid,w,.083,.065,ch=.014)
    rect('gray',x,y-.145,z-.04,w+.26,.26,.106,ch=.019)

def port(name):
    ware=name=='brickworks';salt=name=='saltworks'
    w,d=(11.4,6.9) if ware else ((13.1,7.4) if salt else (10.1,7.6))
    front=-d*.5
    base(w,d)
    zfloor=3.48
    n=3 if ware else 4
    f=w/(n+1)
    lower=[((i-(n-1)*.5)*f,1.88,f*.75,2.55) for i in range(n)]
    wall='brick' if ware else 'iron2' if salt else 'creamstone'
    course(w,d,1.80,2.84,wall,lower)
    for i,(x,z,ww,hh) in enumerate(lower):
        if ware:
            arch(x,front-.14,z-hh/2,ww,hh,'warm' if i==0 else 'glass')
        else:
            window(x,front-.136,z,ww,hh,'door' if salt else 'iron','door' if i==n-1 else 'lamp',2)
            rect('gray',x,front-.255,.46,ww+.22,.67,.13,ch=.016)
    rect(wall,0,0,zfloor-.133,w,d+.11,.303,ch=.024)
    rect('darkWood' if ware else 'copper',0,front-.445,zfloor,w+.25,.73,.20,ch=.025)
    for i in range(n+1):
        x=(i/n-.5)*w*.89
        tube('iron',(x,front-.16,2.81),(x,front-.70,3.40),.082)
    step=3.35 if not salt else 3.42
    rows=2 if ware else 1 if salt else 3
    for j in range(rows):
        z=zfloor+.5*step+j*step
        floorW=w-(j*.25 if not salt else 0)
        if j==rows-1 and not ware and not salt:floorW-=1.75
        av=[((i-(n-1)*.5)*f,z-.17,f*(.70 if j%2==0 else .61),1.63) for i in range(n)]
        course(floorW,d,z,step,wall,av)
        for i,(x,zz,ww,hh) in enumerate(av):
            window(x,front-.137,zz,ww,hh,'darkWood' if ware else 'iron','lamp' if (i+j)%5==0 else 'recess',3 if salt else 2)
            if not salt:
                rect('creamstone',x,front-.12,zz+hh/2+.11,ww+.31,.32,.137,ch=.023)
                if i%3==j%3 and not ware:
                    rect('gray',x,front-.61,zz-hh*.50-.18,ww+.51,1.18,.154,ch=.02)
                    for a in range(9):rect('iron',x+(a/8-.5)*(ww+.40),front-1.16,zz-hh/2+.29,.034,.062,.79)
                    tube('copper',(x-ww*.5-.24,front-1.16,zz-hh/2+.72),(x+ww*.5+.24,front-1.16,zz-hh/2+.72),.047)
        rect('gray' if salt else 'creamstone',0,front-.13,z-step*.48,floorW+.25,.40,.242,ch=.026)
    veryTop=zfloor+rows*step
    if salt:
        roof(w,d,veryTop,.94)
        for j in range(16):rect('copper',-w/2+.19+j*(w-.38)/15,front-.13,4.52,.067,.085,1.93,ch=.015)
    else:
        floorW=w-1.75 if not ware else w-.25
        rect('stone',0,0,veryTop-.09,floorW+.15,d+.10,.196,ch=.038)
        for q in [-1,1]:
            rect('creamstone',0,q*d/2,veryTop+.19,floorW+.22,.31,.52,ch=.034)
            rect('creamstone',q*floorW*.5,0,veryTop+.19,.31,d+.26,.52,ch=.034)
            if not ware:rect('gray',q*w*.19,.25*d,veryTop+.48,1.70,2.20,1.25,ch=.091)
        for r in [-.19,.19]:
            tube('iron',(w*r,d*.25,veryTop+.16),(w*r,d*.25,veryTop+.94),.131,8)
    for q in [-1,1]:
        for i in range(4):
            xx=q*(w/2+.106)
            yy=-d/2+.78+(d-1.55)*i/3
            # Visible side bay recess and mullions.
            for j in range(rows):
                Z=zfloor+.42*step+j*step
                rect('darkWood',xx,yy,Z,.205,1.12,1.38,ch=.012)
                rect('glass',xx+q*.106,yy,Z,.027,.96,1.15,ch=.008)
                rect('iron',xx+q*.131,yy,Z-.12,.028,.952,.078)
                rect('iron',xx+q*.134,yy,Z,.038,.054,1.18)
        tube('copper',(q*(w/2+.05),d/2,veryTop+.1),(q*(w/2+.05),d/2,.20),.066)
    for i in range(5):
        x=(i-2)*.74
        rect('gray',x,front-.60,.15,.71,.69,.32,ch=.044)
    if not salt:pot(-w*.45,front-.52,.9);pot(w*.44,front-.48,.76)

def build(name):
    global series
    series={}
    rand.seed(sum(map(ord,name))*7031)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene=bpy.context.scene
    mat=make_palette()
    jp(name) if name in ['tea','machiya','siding'] else port(name)
    verts=[]
    for key,(points,polys,uvs) in series.items():
        mesh=bpy.data.meshes.new(key)
        mesh.from_pydata(points,[],polys);mesh.update()
        # Per-loop UVs must match the post-creation vertex indices.
        uv=mesh.uv_layers.new()
        for i,l in enumerate(mesh.loops):uv.data[i].uv=uvs[l.vertex_index]
        obj=bpy.data.objects.new(key,mesh);scene.collection.objects.link(obj);obj.data.materials.append(mat[key])
        verts.extend(points)
    lo=[min(v[i] for v in verts) for i in range(3)];hi=[max(v[i] for v in verts) for i in range(3)]
    bb=Vector([(a+b)/2 for a,b in zip(lo,hi)])
    w,d,h=[b-a for a,b in zip(lo,hi)]
    for o in scene.objects:
        o.location.x-=bb.x;o.location.y-=bb.y;o.location.z-=lo[2]
    if MESH:
        # Original reusable source recipes and an editable Blender geometry file.
        bpy.context.preferences.filepaths.save_version=0
        directory=Path('model-source').absolute();directory.mkdir(exist_ok=True)
        bpy.ops.wm.save_as_mainfile(filepath=str(directory/f'{name}.blend'),compress=True)
        bpy.ops.export_scene.gltf(filepath=str(out/f'{name}.glb'),export_format='GLB',export_cameras=False,export_lights=False,export_apply=True)
    frameH=h*1.15
    frameW=max(math.hypot(w,d)*1.06,frameH*1.06)
    fit={'w':w,'d':d,'h':h,'frameW':frameW,'frameH':frameH,'low':-.075*h,'angles':VIEWS}
    if not PLATES:return fit
    scene.render.engine='CYCLES';scene.cycles.samples=24;scene.cycles.use_denoising=False;scene.cycles.max_bounces=3
    scene.render.film_transparent=True
    scene.render.resolution_x=min(820,round(frameW/frameH*670));scene.render.resolution_y=round(scene.render.resolution_x*frameH/frameW)
    scene.render.resolution_percentage=100
    scene.render.image_settings.file_format='WEBP';scene.render.image_settings.color_mode='RGBA';scene.render.image_settings.quality=89
    scene.world=bpy.data.worlds.new('Overcast studio');scene.world.use_nodes=True
    ambient=scene.world.node_tree.nodes.get('Background')
    ambient.inputs[0].default_value=(.73,.81,.94,1);ambient.inputs[1].default_value=.50
    bpy.ops.object.light_add(type='SUN')
    light=bpy.context.object;light.rotation_euler=Vector((-.46,.54,-.59)).to_track_quat('-Z','Y').to_euler()
    light.data.energy=2.7;light.data.angle=.097;light.data.color=(1,.9,.8)
    bpy.ops.object.camera_add()
    cam=bpy.context.object;cam.data.type='ORTHO';cam.data.ortho_scale=frameW
    scene.camera=cam
    centre=Vector((0,0,h*.5))
    for j in range(VIEWS):
        angle=math.tau*j/VIEWS
        cam.location=centre+Vector((math.sin(angle),-math.cos(angle),.071))*max(12,w*2)
        cam.rotation_euler=(centre-cam.location).to_track_quat('-Z','Y').to_euler()
        scene.render.filepath=str(out/f'{name}{j}.webp')
        bpy.ops.render.render(write_still=True)
    return fit

names=['tea','machiya','siding','brickworks','marina','saltworks']
only=set(sys.argv[sys.argv.index('--')+1:]).intersection(names) if '--' in sys.argv else set()
manifest=out/'manifest.json'
results=json.loads(manifest.read_text()) if manifest.exists() else {}
for name in names:
    if only and name not in only:continue
    results[name]=build(name)
    manifest.write_text(json.dumps(results,indent=2)+'\n')
