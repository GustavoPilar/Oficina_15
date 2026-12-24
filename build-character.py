"""Generate an original metrically scaled, skinned GLB character. No external assets."""
import math,json,struct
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
 'shirt':('#304c3e',.84,False),'shirtSeam':('#24392f',.86,False),'shirtPanel':('#3b5948',.86,False),
 'pants':('#343b40',.92,False),'pantsSeam':('#262d31',.93,False),'pocket':('#414a4e',.89,False),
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
for y,rx,rz,z in [(.915,.159,.106,-.003),(.94,.165,.11,0),(.98,.166,.115,0),(1.04,.159,.113,0),(1.11,.15,.112,.002),(1.18,.156,.116,.004),(1.25,.166,.125,.005),(1.32,.179,.129,.007),(1.40,.194,.122,.005),(1.46,.202,.104,0),(1.50,.183,.092,-.004),(1.53,.143,.077,-.003),(1.555,.082,.067,0),(1.558,.063,.060,0)]:
    t=max(0,min(1,(y-1.04)/.22));w=weights((spine,1-t),(chest,t)) if y>1.04 else weights((root,max(0,min(1,(1.08-y)/.16))),(spine,1-max(0,min(1,(1.08-y)/.16))))
    rows.append(((0,y,z),rx,rz,w))
loft('shirt',rows,40,wrinkle=.018)
loft('shirtSeam',[((0,y,0),rx,rz,rigid(chest)) for y,rx,rz in [(1.547,.077,.068),(1.555,.074,.067),(1.561,.065,.06)]],32)
# Shirt hem and pocket.
loft('shirtSeam',[((0,.923,0),.161,.108,rigid(root)),((0,.94,0),.167,.113,rigid(root))],36)
oval_patch('shirtPanel',(-.096,1.375,.116),(.048,.056,.009),chest)
tube('shirtSeam',(-.14,1.414,.121),(-.053,1.414,.121),.0025,chest)
# Trousers hip and curved belt.
loft('pants',[((0,y,0),rx,rz,rigid(root)) for y,rx,rz in [(.814,.038,.036),(.829,.093,.074),(.85,.147,.097),(.89,.171,.109),(.94,.165,.105),(.965,.157,.105)]],36,wrinkle=.014)
loft('belt',[((0,y,0),rx,rz,rigid(root)) for y,rx,rz in [(.904,.171,.111),(.929,.167,.111)]],36)
oval_patch('metal',(0,.916,.117),(.023,.014,.005),root)
# limbs
for side,s in [('L',-1),('R',1)]:
    sh,el,wr,hi,kn,an=rig[side]
    # sleeves taper outward, then bare curved arm. Weight blend at elbow.
    loft('shirt',[((s*x,y,z),rx,rz,rigid(sh)) for x,y,z,rx,rz in [(.140,1.474,0,.034,.044),(.17,1.469,.002,.053,.060),(.198,1.45,.004,.064,.069),(.217,1.422,.009,.061,.062),(.230,1.387,.014,.055,.057),(.237,1.357,.016,.050,.053)]],28,orient=(0,0,1),wrinkle=.015)
    loft('shirtSeam',[((s*.237,1.361,.016),.051,.054,rigid(sh)),((s*.239,1.349,.016),.050,.051,rigid(sh))],28,orient=(0,0,1))
    # arm extends from sleeve to wrist; elbow and forearm contours. no floating joints.
    arm=[]
    for x,y,z,r1,r2,t,u in [(.228,1.393,.013,.045,.047,0,0),(.233,1.35,.015,.043,.044,0,0),(.238,1.30,.014,.043,.040,0,0),(.243,1.25,.014,.035,.034,.25,0),(.245,1.205,.018,.034,.032,.67,0),(.248,1.16,.024,.037,.032,1,0),(.252,1.106,.033,.034,.029,1,0),(.256,1.043,.042,.024,.023,1,.1),(.258,.99,.046,.021,.019,1,.6),(.258,.965,.047,.021,.018,1,1)]:
        arm.append(((s*x,y,z),r1,r2,weights((sh,1-t),(el,t*(1-u)),(wr,t*u))))
    loft('skin',arm,28,orient=(0,0,1))
    # Hand held naturally, palm along Y, broad across Z; fingers individually jointed.
    # Palm is sculpted asymmetrically with soft knuckle contours.
    palm=[((s*x,y,z),rx,rz,rigid(wr)) for x,y,z,rx,rz in [(.258,.981,.046,.020,.021),(.260,.955,.053,.037,.021),(.261,.928,.056,.041,.021),(.262,.900,.057,.041,.019),(.262,.885,.056,.036,.016)]]
    loft('skin',palm,30,orient=(0,0,1),wrinkle=.008)
    # Four fingers, three articulations each. Folds and nail beds integrated with finger contours.
    for f,(offset,length,r) in enumerate([(.027,.072,.0105),(.008,.083,.0112),(-.012,.078,.0104),(-.030,.061,.0091)]):
        name=['index','middle','ring','little'][f];x=s*.263;z=.056+offset
        p0=(x,.898,z);p1=(x-s*.003,.898-length*.40,z+.002);p2=(x-s*.009,.898-length*.70,z+.006)
        j0=bone(side+'_'+name+'1',p0,wr);j1=bone(side+'_'+name+'2',p1,j0);j2=bone(side+'_'+name+'3',p2,j1)
        rows=[]
        for q,radius in [(0,.86),(.10,1),(.26,.96),(.40,.93),(.51,.93),(.67,.84),(.77,.82),(.91,.75),(1,.20)]:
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
    for x,y,z,rx,rz,t,u in [(.091,.925,0,.087,.103,0,0),(.094,.865,.002,.086,.102,0,0),(.096,.80,.004,.080,.091,0,0),(.098,.72,.005,.071,.079,0,0),(.101,.62,.008,.060,.066,.14,0),(.102,.55,.012,.053,.061,.42,0),(.102,.51,.014,.055,.062,.72,0),(.103,.465,.005,.057,.063,1,0),(.104,.385,-.007,.056,.062,1,0),(.104,.29,-.006,.046,.052,1,0),(.104,.20,0,.038,.043,1,.15),(.104,.14,0,.040,.044,1,.7),(.104,.12,0,.041,.046,1,1)]:
        leg.append(((s*x,y,z),rx,rz,weights((hi,1-t),(kn,t*(1-u)),(an,t*u))))
    loft('pants',leg,32,wrinkle=.022)
    # cargo pockets and trouser seam details
    oval_patch('pocket',(s*.157,.738,.031),(.016,.077,.048),hi)
    oval_patch('pantsSeam',(s*.158,.791,.031),(.019,.018,.049),hi)
    # Boot silhouette: full sole, raised toe and rounded upper shell.
    for mat,rs in [('sole',[(.001,.052,.112,.039),(.033,.057,.116,.04),(.052,.056,.115,.04)]),('boot',[(.049,.054,.112,.04),(.064,.054,.115,.04),(.090,.052,.111,.04),(.116,.049,.088,.027),(.145,.046,.061,.008),(.17,.044,.047,.001),(.184,.042,.043,0)])]:
        loft(mat,[((s*.104,y,z),rx,rz,rigid(an)) for y,rx,rz,z in rs],36,wrinkle=.007)
    for k in range(5):
        z=.035+k*.012;y=.155-k*.011
        tube('lace',(s*.104-.026,y,z),(s*.104+.026,y-.003,z+.007),.0027,an,8)
# Neck and full head, independently hidden inside FPS.
loft('headSkin',[((0,y,z),rx,rz,rigid(neck)) for y,z,rx,rz in [(1.535,0,.064,.06),(1.575,0,.057,.055),(1.61,0,.054,.052),(1.635,0,.058,.056)]],28)
head_rows=[]
for y,rx,rz,z in [(1.605,.022,.031,.015),(1.619,.043,.049,.013),(1.638,.059,.063,.007),(1.658,.071,.073,.004),(1.681,.079,.079,0),(1.706,.081,.082,-.002),(1.733,.079,.080,-.003),(1.757,.068,.070,-.004),(1.78,.046,.049,-.004),(1.791,.008,.009,-.004)]:
    head_rows.append(((0,y,z),rx,rz,rigid(head)))
loft('headSkin',head_rows,40)
# Facial details: nose, lips, eyes and ears, kept small at realistic scale.
for s in [-1,1]:
    ell('headSkin',(s*.080,1.688,-.002),(.014,.029,.016),head,22,12)
    ell('lip',(s*.087,1.687,.009),(.004,.016,.008),head,12,8)
    ell('eyeWhite',(s*.031,1.706,.067),(.014,.006,.005),head,20,10)
    ell('iris',(s*.031,1.706,.074),(.005,.005,.002),head,16,8)
    ell('pupil',(s*.031,1.706,.077),(.0025,.0025,.0013),head,12,6)
    ell('hair',(s*.032,1.719,.071),(.019,.004,.003),head,16,8)
ell('headSkin',(0,1.688,.079),(.012,.023,.019),head,24,12)
ell('headSkin',(0,1.678,.092),(.015,.009,.012),head,20,10)
ell('lip',(0,1.651,.065),(.024,.004,.004),head,24,8)
loft('hair',[((0,y,z),rx,rz,rigid(head)) for y,z,rx,rz in [(1.731,-.016,.077,.071),(1.749,-.008,.079,.077),(1.773,-.006,.065,.065),(1.793,-.006,.043,.046),(1.8,-.006,.005,.006)]],40,wrinkle=.025)
# GLB writer: valid skinned glTF 2.0; buffer aligned, all joints have inverse binds.
data=bytearray(); views=[]; accessors=[]
def acc(arr,dtype,typ,component,target=None,limits=False):
    a=np.asarray(arr,dtype=dtype);raw=a.tobytes()
    while len(data)%4:data.append(0)
    view={'buffer':0,'byteOffset':len(data),'byteLength':len(raw)};data.extend(raw)
    if target:view['target']=target
    idx=len(views);views.append(view);item={'bufferView':idx,'componentType':component,'count':len(a),'type':typ}
    if limits:item['min']=a.min(axis=0).tolist();item['max']=a.max(axis=0).tolist()
    accessors.append(item);return len(accessors)-1
matlist=[];primitives=[]
for mat,g in groups.items():
    hex,rough,hidden=materials[mat];rgb=[int(hex[i:i+2],16)/255 for i in [1,3,5]]
    matlist.append({'name':mat,'pbrMetallicRoughness':{'baseColorFactor':rgb+[1],'roughnessFactor':rough,'metallicFactor':.4 if mat=='metal' else 0},'extras':{'hideFirstPerson':hidden}})
    attributes={'POSITION':acc(g['p'],'<f4','VEC3',5126,34962,True),'NORMAL':acc(g['n'],'<f4','VEC3',5126,34962),'JOINTS_0':acc(g['j'],'u1','VEC4',5121,34962),'WEIGHTS_0':acc(g['w'],'<f4','VEC4',5126,34962)}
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
