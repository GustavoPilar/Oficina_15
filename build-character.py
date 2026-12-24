"""Generate an original metrically scaled, skinned GLB character. No external assets."""
import math,json,struct,subprocess,tempfile,sys
from scipy.spatial import cKDTree
from PIL import Image
from collections import defaultdict
from pathlib import Path
import numpy as np
from math import sin,cos,pi
out=Path(__file__).parent
bones=[]; absolute=[]; parents=[]
def bone(name,p,parent=-1):
    i=len(bones); p=np.array(p,dtype=float);absolute.append(p);parents.append(parent);bones.append({'name':name,'translation':(p-(absolute[parent] if parent>=0 else 0)).tolist()})
    if parent>=0:bones[parent].setdefault('children',[]).append(i)
    return i
root=bone('pelvis',(0,.93,0)); spine=bone('spine',(0,1.11,0),root); chest=bone('chest',(0,1.39,0),spine);neck=bone('neck',(0,1.56,0),chest); head=bone('head',(0,1.64,0),neck)
rig={}
for side,sgn in [('L',-1),('R',1)]:
    s=sgn; sh=bone(side+'_shoulder',(s*.187,1.48,0),chest); el=bone(side+'_elbow',(s*.245,1.205,.018),sh); wr=bone(side+'_wrist',(s*.258,.965,.047),el)
    hi=bone(side+'_hip',(s*.091,.93,0),root); kn=bone(side+'_knee',(s*.102,.53,.012),hi); an=bone(side+'_ankle',(s*.104,.115,0),kn)
    rig[side]=(sh,el,wr,hi,kn,an)
# Each material is a mesh primitive; head materials can be hidden in FPS.
materials={
 'shirt':('#3a5546',.84,False),'shirtSeam':('#24392f',.86,False),'shirtPanel':('#3b5948',.86,False),
 'pants':('#46494a',.92,False),'pantsSeam':('#262d31',.93,False),'pocket':('#4c4e4e',.89,False),
 'skin':('#bc8f74',.68,False),'nail':('#d4a591',.60,False),'boot':('#3f342c',.78,False),'sole':('#333131',.94,False),'lace':('#8a7765',.85,False),'belt':('#262b2c',.76,False),'metal':('#848b87',.42,False),
 'headSkin':('#bc8f74',.68,True),'hair':('#40332b',.93,True),'eyeWhite':('#e7ddd3',.65,True),'iris':('#594c3b',.52,True),'pupil':('#222322',.35,True),'lip':('#9f6257',.72,True)}
groups=defaultdict(lambda: {'p':[],'n':[],'j':[],'w':[],'i':[]})
def normalized(v):return v/(np.linalg.norm(v) or 1)
def weights(*pairs):
    a=sorted(pairs,key=lambda p:-p[1])[:4];a += [(0,0)]*(4-len(a));total=sum(w for _,w in a) or 1
    return [j for j,w in a],[w/total for j,w in a]
def rigid(j):return weights((j,1))
def mesh(mat,verts,faces,ws):
    v=np.asarray(verts,dtype=float); n=np.zeros_like(v)
    for a,b,c in faces:
        cross=np.cross(v[b]-v[a],v[c]-v[a]);n[a]+=cross;n[b]+=cross;n[c]+=cross
    n=np.array([normalized(x) for x in n])
    g=groups[mat];off=len(g['p']);g['p']+=v.tolist();g['n']+=n.tolist();g['j']+=[x[0] for x in ws];g['w']+=[x[1] for x in ws];g['i']+=[off+i for f in faces for i in f]
def loft(mat,rows,ns=28,orient=(1,0,0),wrinkle=0):
    # rows: center, two radii, weights; skin follows rings with smooth blend.
    vs=[];ws=[];fs=[];points=[np.array(r[0],float) for r in rows]
    for k,(p,rx,rz,w) in enumerate(rows):
        axis=normalized(points[min(k+1,len(rows)-1)]-points[max(k-1,0)])
        a=np.array(orient,dtype=float);a=normalized(a-axis*np.dot(axis,a));b=np.cross(axis,a)
        for j in range(ns):
            t=2*pi*j/ns;d=1+wrinkle*(sin(t*5+k*.9)+.42*cos(t*9-k*1.4))
            if mat in ('shirt','pants'):
                y=points[k][1];d+=.011*sin(64*y+2.4*cos(t))+.006*sin(109*y-3*t)
            vs.append(points[k]+d*(a*rx*cos(t)+b*rz*sin(t)));ws.append(w)
    for k in range(len(rows)-1):
        for j in range(ns):
            a=k*ns+j;b=k*ns+(j+1)%ns;c=(k+1)*ns+(j+1)%ns;d=(k+1)*ns+j;fs.extend([(a,b,c),(a,c,d)])
    for k,flip in [(0,True),(len(rows)-1,False)]:
        i=len(vs);vs.append(points[k]);ws.append(rows[k][3])
        for j in range(ns):
            a=k*ns+j;b=k*ns+(j+1)%ns;fs.append((i,b,a) if flip else (i,a,b))
    mesh(mat,vs,fs,ws)
def ell(mat,p,r,j,ns=24,nr=12):
    # y-up elliptical closed surface.
    x,y,z=p;rx,ry,rz=r
    rows=[((x,y+ry*sin(a),z),max(.00008,rx*cos(a)),max(.00008,rz*cos(a)),rigid(j)) for a in np.linspace(-pi/2,pi/2,nr+1)]
    loft(mat,rows,ns)
def tube(mat,a,b,r,j,ns=10):
    aa=np.array(a);bb=np.array(b);axis=normalized(bb-aa);ort=(1,0,0) if abs(axis[0])<.8 else (0,0,1)
    loft(mat,[(aa,r,r,rigid(j)),(bb,r,r,rigid(j))],ns,ort)
def oval_patch(mat,p,r,j):
    ell(mat,p,r,j,20,8)
# Body: tailored shirt with real chest/waist/shoulder profile.
rows=[]
for y,rx,rz,z in [(.915,.168,.113,-.003),(.929,.171,.117,0),(.951,.170,.121,0),(.975,.166,.114,0),(1.003,.165,.119,0),(1.04,.16,.115,0),(1.085,.16,.117,0),(1.13,.163,.117,.002),(1.18,.171,.12,.004),(1.25,.182,.13,.005),(1.32,.19,.134,.007),(1.40,.199,.127,.005),(1.46,.204,.109,0),(1.50,.186,.099,-.004),(1.53,.143,.077,-.003),(1.555,.082,.067,0),(1.558,.063,.060,0)]:
    t=max(0,min(1,(y-1.04)/.22));w=weights((spine,1-t),(chest,t)) if y>1.04 else weights((root,max(0,min(1,(1.08-y)/.16))),(spine,1-max(0,min(1,(1.08-y)/.16))))
    rows.append(((0,y,z),rx,rz,w))
loft('shirt',rows,40,wrinkle=.018)
loft('shirtSeam',[((0,y,0),rx,rz,rigid(chest)) for y,rx,rz in [(1.547,.077,.068),(1.555,.074,.067),(1.561,.065,.06)]],32)
# Shirt hem and pocket.
loft('shirtSeam',[((0,.923,0),.161,.108,rigid(root)),((0,.94,0),.167,.113,rigid(root))],36)
# Flat sewn chest pocket, curved only as much as the chest.
pv=[(-.143,1.425,.107),(-.056,1.425,.128),(-.056,1.343,.133),(-.101,1.326,.123),(-.143,1.344,.104),(-.100,1.386,.123)]
mesh('shirtPanel',pv,[(0,5,1),(1,5,2),(2,5,3),(3,5,4),(4,5,0)],[rigid(chest)]*6)
for i in range(5):tube('shirtSeam',pv[i],pv[(i+1)%5],.0012,chest,8)
# Trousers hip and curved belt.
loft('pants',[((0,y,0),rx,rz,rigid(root)) for y,rx,rz in [(.814,.038,.036),(.829,.093,.074),(.85,.147,.097),(.89,.171,.109),(.94,.165,.105),(.965,.157,.105)]],36,wrinkle=.014)
loft('belt',[((0,y,0),rx,rz,rigid(root)) for y,rx,rz in [(.904,.171,.111),(.929,.167,.111)]],36)

# limbs
for side,s in [('L',-1),('R',1)]:
    sh,el,wr,hi,kn,an=rig[side]
    # sleeves taper outward, then bare curved arm. Weight blend at elbow.
    loft('shirt',[((s*x,y,z),rx,rz,rigid(sh)) for x,y,z,rx,rz in [(.140,1.474,0,.034,.044),(.17,1.469,.002,.053,.060),(.198,1.45,.004,.064,.069),(.217,1.422,.009,.061,.062),(.230,1.387,.014,.055,.057),(.237,1.357,.016,.050,.053)]],28,orient=(0,0,1),wrinkle=.015)
    loft('shirtSeam',[((s*.237,1.361,.016),.051,.054,rigid(sh)),((s*.239,1.349,.016),.050,.051,rigid(sh))],28,orient=(0,0,1))
    # arm extends from sleeve to wrist; elbow and forearm contours. no floating joints.
    arm=[]
    for x,y,z,r1,r2,t,u in [(.228,1.393,.013,.045,.047,0,0),(.233,1.35,.015,.043,.044,0,0),(.238,1.30,.014,.047,.045,0,0),(.243,1.25,.014,.038,.037,.25,0),(.245,1.205,.018,.034,.032,.67,0),(.248,1.16,.024,.040,.034,1,0),(.252,1.106,.033,.036,.030,1,0),(.256,1.043,.042,.024,.023,1,.1),(.258,.99,.046,.021,.019,1,.6),(.258,.965,.047,.021,.018,1,1)]:
        arm.append(((s*x,y,z),r1,r2,weights((sh,1-t),(el,t*(1-u)),(wr,t*u))))
    loft('skin',arm,28,orient=(0,0,1))
    # Hand held naturally, palm along Y, broad across Z; fingers individually jointed.
    # Palm is sculpted asymmetrically with soft knuckle contours.
    palm=[((s*x,y,z),rx,rz,rigid(wr)) for x,y,z,rx,rz in [(.258,.981,.046,.020,.021),(.260,.955,.053,.034,.019),(.261,.928,.056,.039,.019),(.262,.908,.057,.040,.018),(.262,.893,.056,.035,.016)]]
    loft('skin',palm,30,orient=(0,0,1),wrinkle=.008)
    # Four fingers, three articulations each. Folds and nail beds integrated with finger contours.
    for f,(offset,length,r) in enumerate([(.027,.072,.0105),(.008,.083,.0112),(-.012,.078,.0104),(-.030,.061,.0091)]):
        name=['index','middle','ring','little'][f];x=s*.263;z=.056+offset
        p0=(x,.898,z);p1=(x-s*.003,.898-length*.40,z+.002);p2=(x-s*.009,.898-length*.70,z+.006)
        j0=bone(side+'_'+name+'1',p0,wr);j1=bone(side+'_'+name+'2',p1,j0);j2=bone(side+'_'+name+'3',p2,j1)
        rows=[]
        for q,radius in [(0,.86),(.10,1),(.25,.89),(.36,.94),(.43,1),(.51,.88),(.62,.81),(.69,.91),(.77,.84),(.90,.79),(.98,.49),(1,.19)]:
            p=(x-s*.014*q*q,.898-length*q,z+.008*q*q)
            w=weights((j0,1-min(1,max(0,(q-.28)/.24))),(j1,min(1,max(0,(q-.28)/.24))*(1-min(1,max(0,(q-.60)/.25)))),(j2,min(1,max(0,(q-.60)/.25))))
            rows.append((p,r*radius,r*.88*radius,w))
        loft('skin',rows,16,orient=(0,0,1))
        ell('nail',(x+s*.003-s*.014*.86**2,.898-length*.88,z+.008*.88**2),(r*.12,.010*r/.01,r*.68),j2,12,6)
    # Thumb rests beside index in a curved natural opposition.
    p0=(s*.260,.940,.088);p1=(s*.245,.920,.102);p2=(s*.242,.899,.103)
    j0=bone(side+'_thumb1',p0,wr);j1=bone(side+'_thumb2',p1,j0);j2=bone(side+'_thumb3',p2,j1)
    loft('skin',[(p0,.013,.015,rigid(j0)),((s*.252,.931,.098),.013,.013,rigid(j0)),(p1,.011,.011,rigid(j1)),(p2,.010,.010,rigid(j2)),((s*.241,.885,.100),.005,.005,rigid(j2))],18,orient=(0,0,1))
    # trousers: anatomical thigh, patella, calf and ankle taper
    leg=[]
    for x,y,z,rx,rz,t,u in [(.091,.925,0,.087,.103,0,0),(.094,.865,.002,.086,.102,0,0),(.096,.80,.004,.088,.095,0,0),(.098,.72,.005,.082,.085,0,0),(.100,.65,.007,.074,.079,.09,0),(.101,.60,.008,.073,.075,.2,0),(.102,.57,.012,.069,.078,.33,0),(.102,.55,.012,.071,.075,.42,0),(.102,.53,.014,.066,.074,.55,0),(.102,.51,.014,.070,.074,.72,0),(.103,.465,.005,.068,.073,1,0),(.104,.385,-.007,.066,.069,1,0),(.104,.29,-.006,.061,.064,1,0),(.104,.23,0,.060,.065,1,.10),(.104,.20,0,.065,.065,1,.2),(.104,.177,0,.060,.066,1,.5),(.104,.153,0,.067,.065,1,.7),(.104,.13,0,.062,.065,1,1)]:
        leg.append(((s*x,y,z),rx,rz,weights((hi,1-t),(kn,t*(1-u)),(an,t*u))))
    loft('pants',leg,32,wrinkle=.022)
    # cargo pockets and trouser seam details
    # Structured box-pleated cargo pockets and flaps, following outer thigh.
    loft('pocket',[((s*x,y,z),rx,rz,rigid(hi)) for x,y,z,rx,rz in [( .164,.677,.020,.009,.041),(.166,.69,.020,.019,.054),(.169,.735,.021,.020,.056),(.168,.792,.020,.018,.055),(.163,.81,.020,.009,.048)]],24,wrinkle=.008)
    loft('pantsSeam',[((s*x,y,.020),rx,rz,rigid(hi)) for x,y,rx,rz in [(.169,.783,.015,.056),(.172,.790,.021,.059),(.169,.814,.017,.058),(.163,.823,.006,.051)]],24)
    # Reinforced knee patch and longitudinal stitch seams.
    for q in [-1,1]:
        tube('pantsSeam',(s*.103+q*.058,.59,.045),(s*.103+q*.057,.48,.042),.0012,kn,8)
    # Boot silhouette: full sole, raised toe and rounded upper shell.
    for mat,rs in [('sole',[(.001,.061,.129,.043),(.013,.063,.130,.044),(.029,.062,.129,.044),(.042,.060,.126,.043)]),('boot',[(.039,.059,.125,.043),(.053,.060,.125,.043),(.072,.058,.12,.043),(.091,.055,.108,.039),(.11,.052,.086,.025),(.135,.049,.065,.010),(.166,.048,.052,.001),(.190,.048,.047,0)])]:
        loft(mat,[((s*.104,y,z),rx,rz,rigid(an)) for y,rx,rz,z in rs],36,wrinkle=.007)
    for k in range(5):
        z=.045+k*.016;y=.152-k*.013
        for q in [-1,1]:
            ell('metal',(s*.104+q*.026,y,z),(.004,.003,.004),an,10,5)
        tube('lace',(s*.104-.025,y,z),(s*.104+.025,y-.007,z+.014),.0024,an,8)
        tube('lace',(s*.104+.025,y+.001,z),(s*.104-.025,y-.007,z+.014),.0024,an,8)
    for q in range(7):
        z=-.043+q*.027;rx=.052*math.sqrt(max(.16,1-((z-.043)/.126)**2))
        loft('sole',[((s*.104,y,z),rx,.009,rigid(an)) for y in [.002,.011]],12)
# Neck and full head, independently hidden inside FPS.
loft('headSkin',[((0,y,z),rx,rz,rigid(neck)) for y,z,rx,rz in [(1.535,0,.064,.06),(1.575,0,.057,.055),(1.61,0,.054,.052),(1.635,0,.058,.056)]],28)
# Dense, sculpted cranial surface: jaw angle, cheekbones, sockets, nose bridge/tip,
# lips and chin are deformations of one continuous surface, not separate floating balls.
from scipy.interpolate import PchipInterpolator
profile=np.array([(1.602,.018,.028,.021),(1.616,.047,.052,.012),(1.634,.061,.065,.007),(1.652,.071,.071,.004),(1.675,.075,.079,.000),(1.699,.079,.080,-.003),(1.722,.078,.079,-.006),(1.745,.076,.075,-.006),(1.766,.063,.065,-.006),(1.784,.038,.040,-.005),(1.794,.004,.006,-.004)])
ys=np.linspace(1.602,1.794,45);prof=PchipInterpolator(profile[:,0],profile[:,1:],axis=0)(ys)
v=[];w=[];f=[];N=80
def G(a,b,r):return math.exp(-((a-b)/r)**2)
for k,y in enumerate(ys):
    rx,rz,z0=prof[k]
    for j in range(N):
        t=2*pi*j/N;x=rx*cos(t);front=max(0,sin(t));z=z0+rz*sin(t)
        if front>0:
            jaw=(G(y,1.635,.024)*.006)*G(abs(x),.037,.026)
            cheek=.008*G(y,1.684,.018)*G(abs(x),.044,.021)
            sockets=-.011*G(y,1.704,.011)*G(abs(x),.032,.017)
            brow=.005*G(y,1.720,.008)*G(abs(x),.034,.022)
            bridge=.012*G(y,1.697,.032)*G(x,0,.010)
            tip=.019*G(y,1.673,.009)*G(x,0,.012)
            nostrils=.008*G(y,1.669,.006)*G(abs(x),.011,.006)
            mouth=.0065*G(y,1.648,.007)*G(x,0,.028)-.002*G(y,1.646,.0018)*G(x,0,.024)
            chin=.006*G(y,1.623,.011)*G(x,0,.024)
            z+=(jaw+cheek+sockets+brow+bridge+tip+nostrils+mouth+chin)*front**2
        v.append((x,y,z));w.append(rigid(head))
for k in range(len(ys)-1):
    for j in range(N):
        a=k*N+j;b=k*N+(j+1)%N;c=(k+1)*N+(j+1)%N;d=(k+1)*N+j
        # z basis is +Z on a +Y axis, reverse winding.
        f.extend([(a,c,b),(a,d,c)])
for k,sgn in [(0,-1),(len(ys)-1,1)]:
    i=len(v);v.append((0,ys[k],prof[k][2]));w.append(rigid(head))
    for j in range(N):f.append((i,k*N+j,k*N+(j+1)%N) if sgn<0 else (i,k*N+(j+1)%N,k*N+j))
mesh('headSkin',v,f,w)
for s in [-1,1]:
    ell('headSkin',(s*.077,1.683,-.004),(.014,.027,.017),head,28,14)
    ell('lip',(s*.087,1.682,.004),(.003,.015,.008),head,16,8)
# Hair follows scalp with a layered swept hairstyle and textured strands.
loft('hair',[((0,y,z),rx,rz,rigid(head)) for y,z,rx,rz in [(1.727,-.026,.076,.063),(1.739,-.016,.080,.073),(1.755,-.009,.079,.076),(1.775,-.010,.064,.065),(1.793,-.009,.046,.047),(1.8,-.008,.012,.014)]],64,wrinkle=.035)
# Shorten the bottom of the shirt a little; fill waist beneath the hem.
for name in ['shirt','shirtSeam']:
    for p in groups[name]['p']:
        if p[1]<1.075:p[1]+=.032*max(0,min(1,(1.075-p[1])/.15))
for name in ['pants','belt']:
    for p in groups[name]['p']:
        if p[1]>.90:p[1]+=.020*min(1,(p[1]-.90)/.06)
# Fuse the main cloth and the continuous hand/forearm skin using actual voxel remeshing.
# Transfer skin weights via nearest source surface vertices, with anatomical region guards.
with tempfile.TemporaryDirectory() as td:
    tmp=Path(td)/'mesh.json'
    specs={'shirt':(.005,3300),'pants':(.0055,3600),'skin':(.0026,6500)}
    tmp.write_text(json.dumps({name:{'p':groups[name]['p'],'f':np.asarray(groups[name]['i']).reshape(-1,3).tolist(),'voxel':vox,'budget':budget} for name,(vox,budget) in specs.items()},separators=(',',':')))
    subprocess.run(['blender','-b','-t','2','-P',str(out/'remesh-character.py'),'--',str(tmp)],check=True,stdout=subprocess.DEVNULL)
    r=json.loads(tmp.with_suffix('.out.json').read_text())
    for name,new in r.items():
        old=groups[name];verts=np.asarray(old['p']);query=np.asarray(new['p']);dist,ix=cKDTree(verts).query(query,k=4)
        js=np.asarray(old['j']);ws=np.asarray(old['w']);mapped=[]
        for d,ids in zip(dist,ix):
            coeff=1/(d+.0004)**2;coeff/=coeff.sum();total={}
            for c,i in zip(coeff,ids):
                for j,w in zip(js[i],ws[i]):
                    if w>0:total[int(j)]=total.get(int(j),0)+float(c*w)
            mapped.append(weights(*total.items()))
        del groups[name]
        mesh(name,new['p'],new['f'],mapped)
# Vertex colors: sample approved original concept for face and restrained fabric color variation.
# No raster image editing: the reference is read-only and color is baked into the 3D vertices.
refpath=Path(sys.argv[1]) if len(sys.argv)>1 else out.parent/'generated_images'/'exec-41c49471-df5c-4f5a-9711-17249445a8a4.png'
ref=np.array(Image.open(refpath).convert('RGB'),dtype=float)/255 if refpath.exists() else None
def color_for(mat,g):
    base=np.array([int(materials[mat][0][i:i+2],16)/255 for i in [1,3,5]])
    p=np.asarray(g['p']);n=np.asarray(g['n']);x,y,z=p.T;nx,ny,nz=n.T
    color=np.tile(base,(len(p),1))
    wave=.045*np.sin(x*177+y*127+z*99)+.025*np.sin(x*603-y*523+z*407)
    color*=1+wave[:,None]
    if mat in ['shirt','shirtPanel','pants','pocket','pantsSeam','shirtSeam']:
        color*=1+(.045*np.sin(y*65+x*25)+.03*np.cos(y*117+z*38))[:,None]
    if mat in ['skin','headSkin']:
        color*=1+(.018*np.sin(y*240+x*90)+.023*np.cos(x*190+z*77))[:,None]
    if mat=='hair':
        hair=.12*np.sin(x*420+y*230+z*110)+.07*np.cos(x*160-y*100+z*42)
        color*=1+hair[:,None]
    if ref is not None:
        if mat=='headSkin':
            # The face crop is mapped onto the continuous facial surface, with side/back fade.
            u=488+x*755;v=197-(y-1.605)*865
            fade=np.clip((nz-.04)/.72,0,1)*np.clip((y-1.616)/.026,0,1)*np.clip((1.771-y)/.03,0,1)*.94
            # side of ears and neck remain physical skin material
            use=(y>1.616)&(np.abs(x)<.075)
        elif mat in ['shirt','shirtPanel','shirtSeam']:
            u=520+x*750;v=650-(y-.915)*665
            fade=.25*np.clip((nz-.16)/.68,0,1)*np.clip((.18-np.abs(x))/.04,0,1);use=y<1.53
        elif mat in ['pants','pocket','pantsSeam']:
            u=521+x*805;v=655+(.93-y)*820
            fade=.23*np.clip((nz-.25)/.65,0,1);use=y<.94
        else:return np.rint(np.clip(color,0,1)**2.2*255).astype('u1')
        pix=ref[np.clip(np.rint(v).astype(int),0,len(ref)-1),np.clip(np.rint(u).astype(int),0,ref.shape[1]-1)]
        # Reject the pale background; keep geometry/material color at edges.
        if mat=='headSkin':good=(pix[:,0]>pix[:,2]*1.07)&(pix.mean(axis=1)<.88)
        else:good=pix.mean(axis=1)<.38
        blend=(fade*use*good)[:,None];color=color*(1-blend)+pix*blend
    return np.rint(np.clip(color,0,1)**2.2*255).astype('u1')
# GLB writer: valid skinned glTF 2.0; buffer aligned, all joints have inverse binds.
data=bytearray(); views=[]; accessors=[]
def acc(arr,dtype,typ,component,target=None,limits=False,norm=False):
    a=np.asarray(arr,dtype=dtype);raw=a.tobytes()
    while len(data)%4:data.append(0)
    view={'buffer':0,'byteOffset':len(data),'byteLength':len(raw)};data.extend(raw)
    if target:view['target']=target
    idx=len(views);views.append(view);item={'bufferView':idx,'componentType':component,'count':len(a),'type':typ}
    if norm:item['normalized']=True
    if limits:item['min']=a.min(axis=0).tolist();item['max']=a.max(axis=0).tolist()
    accessors.append(item);return len(accessors)-1
def byteweights(w):
    w=np.asarray(w,float)*255
    a=np.floor(w).astype('u1')
    frac=w-a
    for i,r in enumerate(255-a.sum(axis=1).astype(int)):
        a[i,np.argsort(-frac[i])[:r]]+=1
    return a
matlist=[];primitives=[]
for mat,g in groups.items():
    hex,rough,hidden=materials[mat];rgb=[int(hex[i:i+2],16)/255 for i in [1,3,5]]
    matlist.append({'name':mat,'pbrMetallicRoughness':{'baseColorFactor':[1,1,1,1],'roughnessFactor':rough,'metallicFactor':.4 if mat=='metal' else 0},'extras':{'hideFirstPerson':hidden}})
    attributes={'POSITION':acc(g['p'],'<f4','VEC3',5126,34962,True),'NORMAL':acc(g['n'],'<f4','VEC3',5126,34962),'COLOR_0':acc(np.column_stack([color_for(mat,g),np.full(len(g['p']),255,dtype='u1')]),'u1','VEC4',5121,34962,norm=True),'JOINTS_0':acc(g['j'],'u1','VEC4',5121,34962),'WEIGHTS_0':acc(byteweights(g['w']),'u1','VEC4',5121,34962,norm=True)}
    primitives.append({'attributes':attributes,'indices':acc(g['i'],'<u2','SCALAR',5123,34963),'material':len(matlist)-1,'mode':4})
bind=[]
for p in absolute:
    m=np.eye(4,dtype=float);m[:3,3]=-p;bind.append(m.T.flatten())
ib=acc(bind,'<f4','MAT4',5126)
node=len(bones);nodes=bones+[{'name':'Oficina15_Carpenter','mesh':0,'skin':0}]
gltf={'asset':{'version':'2.0','generator':'Oficina 15 original character builder'},'scene':0,'scenes':[{'nodes':[0,node]}],'nodes':nodes,'meshes':[{'name':'Character','primitives':primitives}],'skins':[{'name':'Skeleton','joints':list(range(len(bones))),'inverseBindMatrices':ib,'skeleton':0}],'materials':matlist,'bufferViews':views,'accessors':accessors,'buffers':[{'byteLength':len(data)}]}
j=json.dumps(gltf,separators=(',',':')).encode();j+=b' '*((-len(j))%4);data+=b'\0'*((-len(data))%4)
file=struct.pack('<III',0x46546c67,2,12+8+len(j)+8+len(data))+struct.pack('<II',len(j),0x4e4f534a)+j+struct.pack('<II',len(data),0x004e4942)+data
(out/'character.glb').write_bytes(file)
print('GLB',len(file),'bytes; joints',len(bones),'vertices',sum(len(g['p']) for g in groups.values()),'triangles',sum(len(g['i'])//3 for g in groups.values()))
