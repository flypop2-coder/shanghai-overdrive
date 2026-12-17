import {weavePeriodCloth} from './period-cloth.js';
import * as T from 'three';

// Shanghai, c. 1936. Original cuts and palettes informed by the Shanghai Museum
// dress collection and street photographs, not reconstructions of individuals.
// https://www.shanghaimuseum.net/mu/frontend/pg/m/article/id/I00004954
// https://www.loc.gov/item/2003674898/
// https://m.thepaper.cn/newsDetail_forward_22810155
const {sin,cos,abs,sqrt,max,min,PI}=Math, tau=2*PI, sides=[-1,1];
const ink=0x252328,ivory=0xefe8d8,brass=0xc29858,brown=0x663326;
const tint=(k,f)=>new T.Color(k).multiplyScalar(f).getHex();
const blend=(a,b,t)=>a+(b-a)*t;


// Indexed surfaces of revolution with variable sections. Separate sections
// share their normals at curved seams but not at hems or folded lapels.
class Cloth {
 p=[]; c=[]; indices=[];
 pt(v,k,f=1){
  const c=new T.Color(k);
  this.c.push(c.r*f,c.g*f,c.b*f);
  return this.p.push(...v)/3-1;
 }
 loft(rows,k,n=10,pleat=0){
  let last,ri=0;
  for(const row of rows){
   const [y,w,d,z=0,x=0,shade=1]=row, base=this.p.length/3;
   for(let i=0;i<n;i++){
    const a=tau*i/n, ripple=pleat*cos(a*8)*(.55+.45*ri/rows.length);
    this.pt([x+(w+ripple)*sin(a),y,z+(d+ripple)*cos(a)],k,shade*(1+ripple*17)*(.955+.045*cos(2*a)));
    if(last!==undefined){
     const j=(i+1)%n;
     this.indices.push(last+i,last+j,base+i,base+i,last+j,base+j);
    }
   }
   last=base;ri++;
  }
 }
 egg(x,y,z,w,h,d,k,n=8){
  this.loft([-.495,-.29,0,.29,.495].map(s=>{
   const t=s*PI;return [y+h*sin(t),w*cos(t),d*cos(t),z,x,.86+.14*sin(t)];
  }),k,n);
 }
 trim(a,b,r,k,R=r,n=5){
  const v=new T.Vector3(...b).sub(new T.Vector3(...a)).normalize(),
   x=new T.Vector3(0,1,0);
  if(abs(v.y)>.92)x.set(1,0,0);
  x.cross(v).normalize();
  const z=x.clone().cross(v),base=this.p.length/3;
  for(const [p,h] of [[a,r],[b,R]])for(let i=0;i<n;i++){
   const u=tau*i/n;
   this.pt(new T.Vector3(...p).addScaledVector(x,sin(u)*h).addScaledVector(z,cos(u)*h).toArray(),k);
   if(p===b){
    const j=(i+1)%n;
    this.indices.push(base+i,base+j,base+i+n,base+i+n,base+j,base+j+n);
   }
  }
 }
 piping(path,r,k){
  for(let i=1;i<path.length;i++)this.trim(path[i-1],path[i],r,k);
 }
 panel(path,k){
  const start=this.p.length/3;
  for(const p of path)this.pt(p,k);
  for(let i=2;i<path.length;i++)this.indices.push(start,start+i-1,start+i);
 }
 attach(parent,name,x=0,y=0,z=0){
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(this.p,3));
  g.setAttribute('color',new T.Float32BufferAttribute(this.c,3));
  g.setIndex(this.indices);g.computeVertexNormals();
  const mesh=new T.Mesh(g,new T.MeshPhongMaterial({vertexColors:true,side:T.DoubleSide,specular:0x11100f,shininess:18}));
  mesh.position.set(x,y,z);mesh.name=name;mesh.castShadow=mesh.receiveShadow=true;
  parent.add(mesh);return mesh;
 }
}

export function citizenHead(body,{headAnchor,skin,hat,female:f},id,s=()=>0){
 const h=new Cloth(),hair=id===11?0x4f4540:0x231c1b,shadow=tint(skin,.63);
 const jaw=(f?.057:.063)+.008*s('jaw')+.003*cos(id*3),chin=.028+.006*s('chinWidth');
 const cheek=.075+.006*s('cheekWidth')+.002*sin(id*2),temple=.075+.006*s('foreheadWidth');
 const cheekZ=.093+.005*s('cheekDepth');
 // Concentrate the sampling around the eyelids, nasolabial folds and
 // cheeks. Bake the cavity shadows once per person, shared by every clone.
 const sections=[[-.112-.009*s('chinLength'),.006,.012,.056],[-.104,chin,.033,.047+.004*s('chinDepth')],
  [-.085,jaw*.8,.067,.018],[-.063,jaw,.083,.003],[-.044,.069,.093,-.002],
  [-.024,cheek,cheekZ],[-.007,.074,.094,-.002],[.007,.072,.093,-.001],
  [.022,temple,.098,-.002],[.051,temple,.091,-.005],[.08,.062,.077,-.01],[.104,.025,.035,-.02]];
 const rings=sections.flatMap((row,i)=>i>0&&i<10?
   [row.map((v,j)=>blend(sections[i-1][j]||0,v,.5)),row]:[row]);
 h.loft(rings,skin,32);
 const fade=(x,y)=>Math.exp(-x*x-y*y);
 const faceWidth=1+.04*sin(7.3*id);
 const lipTilt=.0022*sin(id*.8);
 for(let n=0;n<h.p.length;n+=3){
  const x=abs(h.p[n]),y=h.p[n+1],z=h.p[n+2];
  if(z<.015)continue;
  const eye=fade((x-.032)/.018,(y-.001)/.009);
  const brow=fade((x-.029)/.022,(y-.016)/.008);
  const flush=fade((x-.044)/.021,(y+.024)/.018);
  const line=fade((x-.019+.33*(y+.04))/.005,(y+.047)/.014);
  const mouth=fade(x/.021,(y+.071)/.006);
  const septum=fade(x/.014,(y+.043)/.005);
  const beard=(!f&&id%3===1)?.21*fade(x/.051,(y+.083)/.035):0;
  const shade=1.-.31*eye-.12*brow-.10*line-.26*mouth-.32*septum-beard;
  h.p[n]*=1+(faceWidth-1)*flush;
  h.p[n+2]+=.0023*flush+.0015*brow-.0038*eye-.0013*mouth-.001*line;
  h.c[n]*=shade+.038*flush;h.c[n+1]*=shade-.091*flush;h.c[n+2]*=shade-.055*flush;
 }
 for(const d of sides){
  const x=d*(.032+.004*s('eyeSpacing')),y=.005*s('eyeHeight'),w=.014+.002*s('eyeWidth');
  const z=.093-x*x*8-.001*s('eyeDepth'),r=.0043+.001*s('eyeOpen');
  h.egg(d*.075,-.009,-.012,.011,.03,.017,skin);
  h.egg(d*.08,-.008,-.001,.006,.016,.006,shadow);
  if(f)h.egg(d*.08,-.039,-.001,.005,.006,.005,ivory);
  // Taper the eyelids around the curved facial plane.
  const eye=(u,v)=>[x+d*w*u,y+v*r+u*(.001+.002*s('eyeTilt')),z-x*d*w*u*16+.002];
  h.panel([eye(-1,0),eye(-.24,.85),eye(.45,.74),eye(1,0),eye(.35,-.85),eye(-.21,-.78)],0xddd1bc);
  h.egg(x,y,z+.001,.0054,r,.003,0x452e22,10);
  h.egg(x,y,z+.003,.0027,r*.70,.0014,0x181616,8);
  h.egg(x-.001,y+.001,z+.004,.001,.001,.001,ivory,5);
  h.piping([eye(-1,0),eye(-.24,.88),eye(.45,.78),eye(1.14,.1)],.0011,hair);
  h.piping([eye(-.92,-.12),eye(-.24,-.93),eye(.44,-.84),eye(1.,0.)],.00066,shadow);
  h.piping([eye(-.76,1.01),eye(-.24,1.55),eye(.45,1.35),eye(.99,.48)],.00068,shadow);
  const by=.014+y+.005*s('browHeight');
  if(!f&&id%4===3){
   const rim=i=>[d*(.033+.024*cos(i*PI/6)),y+.021*sin(i*PI/6),.104-.005*cos(i*PI/6)];
   h.piping(Array.from({length:13},(_,i)=>rim(i)),.00135,0x856537);
   h.piping([rim(0),[d*.07,.003,.082],[d*.079,.011,-.012]],.0014,0x584736);
   h.trim(rim(6),[0,y+.004,.111],.0015,0x856537);
  }
  h.piping([[-.94,0],[.04,.003],[.6,.004+.003*s('browArch')],[1.38,-.001]].map(([u,v])=>
   [x+u*d*w,by+v,.096-7.8*(x+u*d*w)**2]),f?.00215:.003,0x45302a);
 }
 const nose=.106+.006*s('nose'),ny=-.033-.005*s('noseLength')+.002*s('noseTip'),width=.013+.003*s('alarWidth');
 h.loft([[ny-.01,.004,.007,.091],[ny-.005,width,.008,.094],[ny+.002,.009,.011,nose-.011],[.009,.006+.002*s('bridgeWidth'),.008,.091+.002*s('bridgeHeight')]],skin,10);
 for(const d of sides)h.egg(.008*d,ny-.006,.1,.0028,.0015,.0015,shadow,5);
 const ly=-.061+.005*s('mouthHeight'),lip=f?0x9f463d:tint(skin,.54);
 h.egg(0,ly-.001,.086,.021+.004*s('mouthWidth'),.0048+.002*s('lowerLip'),.004,lip);
 for(const d of sides)h.egg(.006*d,ly+.002,.087,.012+.002*s('mouthWidth'),.004+.0018*s('upperLip'),.003,tint(lip,.79));
 const w=.022+.005*s('mouthWidth'),dz=.089+.002*s('lipDepth');
 h.piping([[-w,lipTilt+.002*s('mouthCorner'),.082],[0,0,dz],[w,lipTilt+.002*s('mouthCorner'),.082]].map(([x,t,z])=>[x,ly+t,z]),.001,tint(lip,.4));
 h.egg(0,.064,-.018,.084,.066,.106,hair,16);
 h.egg(0,.007,-.058,.079,.083,.063,hair,14);
 for(const d of sides){
  h.egg(.066*d,.038,-.003,.017,.045,.072,hair);
  if(f){
   for(let j=0;j<3;j++)h.egg(d*(.066+.008*cos(j)),.042-j*.033,-.022-j*.018,.023,.039,.07,hair);
  }
 }
 if(f&&id%3===0)h.egg(0,-.062,-.11,.059,.056,.051,hair,12);
 if(!hat){
  for(const d of sides){
   const r=d<0?.028:.054;
   h.egg(d<0?-.051:.02,.074,.047,r,.033,.046,hair,14);
   for(let i=0;i<4;i++)h.piping([[d*.029,.101-i*.006,.074],[d*.055,.087-i*.006,.069],[d*.076,.067-i*.006,.041]],.002,tint(hair,1.55));
  }
 }
 const head=h.attach(body,'head',...headAnchor);
 head.rotation.set(.021*cos(id*1.18),.056*sin(id*1.94),.027*cos(3.7*id));
 head.scale.set((f?.96:1)+.075*s('faceWidth'),(f?.96:1)+.067*s('faceLength'),1);
}

// Natural adult sizes in metres. Separate suit, work clothes, diagonal closure
// robes and blouses use the same underlying pelvic, shoulder and knee pivots.
const styles=['suit','porter','cheongsam','changshan','blouse','worker','cheongsam','suit',
 'changshan','blouse','suit','changshan','cheongsam','worker','blouse','suit'];
const colors=[0x364454,0xad9575,0x466765,0x374759,0xe3d7c5,0x546071,0x773a42,0x5e5147,
 0x755f51,0xb5ced0,0x303139,0x93999a,0x324663,0x655c53,0xe0bf97,0x4f5858];
const skins={porcelain:0xf6d8c1,ivory:0xecc4a3,honey:0xcb926b,bronze:0xad7050,deep:0x87533c};
export function resident(id=0,appearance=null,indoor=false,tennis=false){
 const choice=appearance?.periodOutfit, female=appearance?.gender==='female';
 const i=appearance ? (female ? {formal:2,day:4,evening:6}[choice]??2 :
  {formal:0,day:3,evening:10}[choice]??0) : id%16;
 const root=new T.Group(),b=new Cloth(),s=k=>Math.min(1,Math.max(-1,Number(appearance?.[k])||0));
 const style=styles[i];
 const q=style==='cheongsam',blouse=style==='blouse',f=q||blouse,robe=q||style==='changshan',
  skirt=blouse||robe,suit=style==='suit',porter=style==='porter',worker=porter||style==='worker';
 const skin=appearance?.skinHex??skins[appearance?.skinTone]??(f?[0xe5b598,0xdba885,0xeac2a8]:[0xd3a07d,0xb6805c,0xc9936c])[i%3];
 const coat=tennis?0xf2eee0:colors[i],hat=!indoor&&(porter||(suit&&i%3===0)||i===11);
 const trim=tint(coat,1.46),dark=tint(coat,.53),pants=tennis?0xe4ddcc:blouse?(i%2?0x293947:0x423434):worker?0x343946:coat;
 const size=appearance?1:(f?[.952,.972,.929]:[1.008,.974,.944])[i%3];
 const mass=1+.085*s('build')+(appearance?0:.05*sin(4*i));
 const hip=.902+.042*s('legLength'),torso=1-(hip-.902)/.58;
 const shoulder=(f?.163:.183)*mass+.021*s('shoulders'),armY=(.467+.012*s('shoulderSlope'))*torso;
 const chest=(f?.161:.184)*mass+.015*s('chestWidth')+.012*s('backWidth'),depth=(f?.119:.131)*mass+.014*s('chestDepth');
 const waist=(f?.136:.163)*mass+.018*s('waist'),pelvis=(f?.181:.174)*mass+.017*s('hips'),seat=.127*mass+.012*s('hipDepth');
 const neck=(f?.047:.054)+.006*s('neckWidth'),headAnchor=[0,.699-(hip-.902),.023];
 root.scale.setScalar(size);root.name='市民';
 root.userData={style,female:f,skin,coat,hat,headAnchor,hip,shoulder,armY,skirt,porter};
 const at=y=>y*torso,rows=[[-.098,pelvis*1.09,seat*1.16,.003,0,.86],[-.024,pelvis*1.08,seat*1.11,-.001],
  [.055,pelvis,seat,-.005],[.135,waist,.111*mass+.015*s('abdomen'),.015*s('abdomen')],[.204,blend(waist,chest,.25),.115*mass+.009*s('abdomen'),.009*s('abdomen')],
  [.308,chest*.97,depth,.009,0,.96],[.36,chest,depth,.013],[.415,chest,depth*.95,.004],
  [armY/torso-.012,shoulder,.101*mass],[armY/torso+.022,shoulder*1.07,.09*mass],
  [armY/torso+.032,shoulder*1.02,.087*mass],[.527,.119,.081],[.557,neck,.064,.01]].map(([y,...r])=>[at(y),...r]);
 b.loft(blouse||worker?rows.slice(3):skirt?rows.slice(2):rows,coat,24);
 if(worker)b.loft([[-.08,pelvis*1.02,seat],[.01,pelvis*1.05,seat*1.06],[at(.153),waist+.008,.115*mass]],pants,18);
 // Place seams, collars and lapels on the deformed cloth, including over
 // chest and waist changes from the appearance controls.
 function face(x,t,offset=.003){
  const y=at(t),j=max(1,rows.findIndex(r=>r[0]>=y)),a=rows[j-1],c=rows[j];
  const val=k=>blend(a[k]||0,c[k]||0,(y-a[0])/(c[0]-a[0]));
  return [x,y,val(3)+val(2)*sqrt(max(.01,1-(x/val(1))**2))+offset];
 }
 const seam=(path,r,k)=>b.piping(path.map(([x,y])=>face(x,y,.005)),r,k);
 b.loft([[at(.509),neck*1.13,.069,0,0,.78],[at(.568),neck,.056,.006,0,.94],
   [headAnchor[1]-.091,neck*.96,.058,.009,0,.84],[headAnchor[1]-.052,neck*1.03,.059,.009,0,.58]],skin,22);
 if(suit||blouse){
  const shirt=blouse?trim:ivory;
  b.loft([[at(.514),neck+.025,.088,.009],[at(.551),neck+.016,.079,.009],[at(.572),neck+.005,.068,.009]],shirt,18);
  for(const d of sides){
   // Triangulate each folded lapel along the convex chest.
   const patch=(xy,col,z)=>{
    const [a,c,e]=xy,m=4;
    function pt(u,v){
     const lerp=k=>a[k]+((c[k]-a[k])*u+(e[k]-a[k])*v)/m;
     return face(d*lerp(0),lerp(1),z);
    }
    let j=b.p.length/3;
    for(let i=0;i<=m;i++){
     const n=m-i;
     for(let k=0;k<=n;k++){
      b.pt(pt(i,k),col);
      if(k<n)b.indices.push(j,j+n+1,j+1);
      if(k<n-1)b.indices.push(j+1,j+n+1,j+n+2);
      j++;
     }
    }
   };
   patch([[0,.536],[.062,.536],[0,.293]],shirt,.006);
   if(suit){
    patch([[.056,.533],[.123,.464],[.043,.431]],trim,.01);
    patch([[0,.267],[.118,.441],[.039,.466]],tint(coat,1.24),.011);
    seam([[d*.118,.441],[d*.08,.377],[d*.036,.313],[0,.267]],.0016,dark);
    seam([[d*.069,.089],[d*.103,.086],[d*.144,.091]],.006,dark);
   }
   patch([[0,.507],[.044,.534],[.046,.451]],ivory,.014);
  }
  if(suit){
   for(const [y,w,y2,w2] of [[.504,.024,.464,.012],[.464,.012,.404,.016],[.404,.016,.36,.015],[.36,.015,.295,.006]]){
    b.panel([face(-w,y,.015),face(w,y,.015),face(w2,y2,.015),face(-w2,y2,.015)],i%2?0x314556:0x873b32);
   }
   for(const y of [.235,.159])b.egg(...face(.005,y,.006),.009,.009,.005,ink);
   seam([[-.124,.358],[-.08,.355]],.006,trim);
  }else{
   for(let j=0;j<4;j++)b.egg(...face(0,.205+j*.059,.004),.006,.006,.005,brass);
  }
 }else{
  b.loft([[at(.528),neck+.021,.082,.01],[at(.581),neck+.012,.07,.012],[at(.585),neck+.012,.07,.012]],coat,16);
  b.loft([[at(.58),neck+.014,.072,.012],[at(.586),neck+.014,.072,.012]],worker?dark:ivory,16);
  const flap=worker?[[0,.53],[0,.419],[0,.36],[0,.28],[0,.13]]:[[0,.539],[-.033,.49],[-.079,.453],[-.112,.414],[-.139,.381],[-.151,.351]];
  seam(flap,.0035,q?ivory:dark);
  for(const [x,y] of flap.slice(0,-1)){
   seam([[x-.02,y],[x,y],[x+.02,y]],.0038,q?ivory:dark);
   b.egg(...face(x,y,.009),.006,.006,.006,q?ivory:ink,6);
  }
  if(worker)b.loft([[at(.118),waist+.02,.136*mass],[at(.163),waist+.014,.128*mass]],ink,14);
 }

 // Hats sit relative to the skull rather than to the shoulder line.
 const eyeY=headAnchor[1],hatbase=eyeY+.055;
 if(hat){
  if(porter){
   b.loft([[hatbase-.022,.222,.222,.019],[hatbase-.015,.224,.224,.019],
     [hatbase+.11,.056,.056,.019],[hatbase+.119,.002,.002,.019]],0xc7a16c,20);
   for(let j=0;j<16;j++){
    const t=tau*j/16;
    b.trim([.219*sin(t),hatbase-.013,.019+.219*cos(t)],[.026*sin(t),hatbase+.115,.019+.026*cos(t)],.002,0x98774e);
   }
  }else{
   const felt=i===11?0x353435:i===15?0x726151:0x503e34;
   b.loft([[hatbase-.008,.065,.075,.02],[hatbase-.006,.146,.17,.02],
    [hatbase,.147,.169,.02],[hatbase+.003,.098,.116,.02],
    [hatbase+.09,.089,.105,.023],[hatbase+.107,.077,.087,.021],
    [hatbase+.091,.046,.066,.02],[hatbase+.091,.001,.001,.02]],felt,20);
   b.loft([[hatbase+.006,.1,.117,.02],[hatbase+.031,.099,.116,.02]],ink,20);
  }
 }
 // A bamboo yoke curves into its two loads at shoulder height.
 if(porter){
  const wood=0xad7d49;
  for(const d of sides){
   b.piping([[0,armY+.055,-.064],[d*.285,armY+.049,-.064],[d*.573,armY+.022,-.064]],.016,wood);
   for(const m of sides)b.trim([d*.539,armY+.022,-.064],[d*.539,-.024,.136*m-.064],.005,0x876340);
   b.loft([[-.293,.001,.001,-.064,d*.539],[-.293,.115,.115,-.064,d*.539],[-.033,.15,.15,-.064,d*.539],[-.028,.125,.125,-.064,d*.539],[-.043,.001,.001,-.064,d*.539,.4]],0xb17c42,14);
   for(let j=0;j<5;j++)b.loft([0,.009].map(h=>[-.266+j*.055+h,.124+j*.007,.124+j*.007,-.064,d*.539]),0x734e31,14);
  }
 }
 // The full robe and pleated skirt share a stride-dependent drape. Only
 // the vertices below the waist morph, so the bodice and neck stay put.
 const firstHem=b.p.length,drop=(q?.658:blouse?.506:.638)+(hip-.902);
 if(skirt){
  const hemWidth=pelvis+(blouse?.086:.028),hemColor=blouse?pants:coat;
  const folds=blouse?.01:q?.002:.004;
  const garment=[[-drop,hemWidth,.166],[-drop+.021,hemWidth-.002,.164],
   [-drop*.7,blend(pelvis,hemWidth,.6),.151],[-drop*.54,blend(pelvis,hemWidth,.38),.154],
   [-drop*.36,pelvis*1.061,.149],[-.091,pelvis*1.06,seat+.013],[-.016,pelvis*1.094,seat+.015,-.002],
   [at(.056),pelvis+.006,seat+.005,-.005],[at(.132),waist+.002,.113*mass]];
  b.loft(garment,hemColor,32,folds);
  if(blouse)b.loft([[at(.088),blend(pelvis,waist,.31)+.02,seat+.014],[at(.141),waist+.018,.131*mass]],brown,24);
  if(q){
   b.loft([[-drop-.001,hemWidth+.0015,.168],[-drop+.008,hemWidth+.0015,.168]],ivory,32,folds);
   // Narrow contrasting braid and geometric woven border, continuing
   // around the rear hem and following both stretch and twist targets.
   const edge=(t,h)=>[(hemWidth+.003)*sin(t),-drop+h,.168*cos(t)];
   if(i!==12)for(let j=0;j<32;j++){
    const angle=tau*j/32,center=angle+PI/32;
    b.piping([edge(angle,.024),edge(center,.045),edge(angle+tau/32,.024)],.0023,trim);
   }
  }
 }
 const body=b.attach(root,'body',0,hip,0);
 if(skirt){
  const sweep=new Float32Array(b.p.length),wave=new Float32Array(sweep.length),lift=new Float32Array(sweep.length);
  const left=new Float32Array(sweep.length),right=new Float32Array(sweep.length);
  for(let k=firstHem;k<b.p.length;k+=3){
   const x=b.p[k],y=b.p[k+1],z=b.p[k+2],w=max(0,-y/drop);
   const across=Math.min(1,abs(x)/(.85*pelvis));
   sweep[k+2]=Math.sign(z)*w*(.198-.046*across)*min(abs(z)*13,1);
   // Let the fabric ride over the swinging shin before the toe passes
   // under the hem. Anchor both the near waist and the trailing leg.
   const clearance=(blouse?.099:.061)*min(1,w*1.8)*min(1,max(0,z*18));
   left[k+2]=clearance*T.MathUtils.smoothstep(x,-.07,.048);
   right[k+2]=clearance*T.MathUtils.smoothstep(-x,-.07,.048);
   sweep[k+1]=w**2*.019;
   wave[k+2]=x*w*.83;
   lift[k+2]=w*(.043+(z>0?1:-.62)*min(abs(z)*14,1)*.088)+max(0,min(z*14,1))*.128*sin(w*PI);
   lift[k+1]=w*w*(.04+.05*z);
   wave[k+1]=x*w*.13;
  }
  const g=body.geometry;
  g.morphTargetsRelative=true;
  g.morphAttributes.position=[sweep,wave,lift,left,right].map(a=>new T.BufferAttribute(a,3));
  body.updateMorphTargets();
 }
 weavePeriodCloth(body,coat,style,i);
 citizenHead(body,root.userData,i,s);
 // Pivots are dimensioned once in metres. The stride solver uses the
 // same measured lengths as the geometry, including customized limbs.
 const thighLength=(hip-.081)*.507,shinLength=hip-.081-thighLength;
 const legOffset=pelvis*(skirt?.47:.52)+.012*s('legGap'),knee=.012*s('legShape')-.01;
 const armLength=(f?.284:.301)+.023*s('armLength');
 const luggage=!appearance&&!indoor&&((suit&&i!==10)||(f&&i%2===0));
 Object.assign(root.userData,{legOffset,thighLength,shinLength,armLength,luggage});
 for(const d of [1,-1]){
  const upper=new Cloth(),fore=new Cloth(),thigh=new Cloth(),shin=new Cloth(),foot=new Cloth();
  const sleeve=(f?.055:.065)*mass+.008*s('upperArm'),wrist=(f?.036:.041)*mass+.005*s('forearm');
  const short=worker||q&&i!==6,roll=short?ivory:trim;
  upper.loft([
   [-armLength-.022,sleeve*.55,sleeve*.56,0,.027*d],[-armLength,sleeve*.76,sleeve*.88,0,.029*d],
   [-armLength+.036,sleeve*.83,sleeve*.89,-.008,.03*d],[-armLength+.054,sleeve*.76,sleeve*.85,-.01,.031*d],
   [-armLength*.51,sleeve*.94,sleeve*1.09,-.006,.027*d],
   [-.066,sleeve,sleeve*1.13,0,.021*d],[-.02,sleeve,sleeve*1.14,0,.009*d],
   [.015,sleeve*.92,sleeve,0,.003*d],[.032,sleeve*.72,sleeve*.79,0,-.013*d],
   [.047,.018,.025,0,-.045*d]],coat,12);
  const arm=upper.attach(root,'arm',d*shoulder,hip+armY,0);
  weavePeriodCloth(arm,coat,style,i);
  const elbowToWrist=armLength*.833;
  fore.loft([[-elbowToWrist,short?.024:wrist,short?.028:wrist,0,-.012*d],[-elbowToWrist*.63,wrist*.95,wrist*1.11],
   [-elbowToWrist*.34,wrist*1.2,wrist*1.32],[-.029,wrist*1.22,wrist*1.39],
   [.012,sleeve*.69,sleeve*.75],[.037,sleeve*.4,sleeve*.45]],short?skin:coat,10);
  const cuff=short?-.052:-elbowToWrist;
  fore.loft([[cuff,wrist*(short?1.55:1.08),wrist*(short?1.63:1.15),0,short?0:-.011*d],
   [cuff+(short?.06:.019),short?sleeve*.88:wrist*1.12,short?sleeve*.98:wrist*1.16,0,short?0:-.01*d]],roll,10);
  const hand=-elbowToWrist,knuckle=hand-.094,dx=-.013*d;
  fore.loft([[knuckle-.052,.014,.026,.025,dx-.01*d],[knuckle-.03,.018,.036,.013,dx-.008*d],
   [knuckle,.022,.043,.009,dx],[hand-.043,.023,.042,.01,dx],[hand-.009,.023,.031,.005,dx],[hand+.021,.027,.03,0,dx]],skin,10);
  fore.trim([dx-.005*d,hand-.023,.027],[dx-.016*d,hand-.089,.055],.016,skin,.011);
  for(let finger=0;finger<4;finger++){
   const z=.037-.017*finger,tip=knuckle-(.052-.006*abs(1-finger));
   fore.trim([dx+.014*d,knuckle,z],[dx-.012*d,tip,z+.007],.009,skin,.007,5);
  }
  if(luggage&&d===-1){
   const x=-.057,w=f?.111:.192,h=f?.164:.273,top=knuckle-.097;
   fore.piping([[x,top,-.06],[x,knuckle,-.046],[dx,knuckle,-.023],[dx,knuckle,.032],[x,knuckle,.056],[x,top,.067]],.009,brown);
   fore.loft([[top-h,.01,.012,0,x],[top-h+.009,.053,w*.96,0,x],[top-.016,.057,w,0,x],[top,.048,w*.95,0,x],[top+.003,.003,.015,0,x]],f?0x633432:0x603921,12);
   fore.loft([[top-.051,.06,w,0,x],[top-.044,.06,w,0,x]],0x331d14,12);
   fore.egg(x-.058,top-.044,0,.006,.015,.018,brass);
  }
  const sleeveEnd=fore.attach(arm,'forearm',d*.029,-armLength,0);
  if(!short)weavePeriodCloth(sleeveEnd,coat,style,i);
  const tw=(f?.074:.087)*mass+.009*s('thigh'),sw=(f?.047:.07)*mass+.008*s('calf');
  const kx=d*knee,th=-thighLength,sh=-shinLength;
  if(!skirt)thigh.loft([[th-.03,tw*.51,tw*.5,0,kx],[th-.005,tw*.79,tw*.86,0,kx],
   [th+.034,tw*.83,tw*.9,-.005,kx],[th+.06,tw*.79,tw*.86,-.008,kx],
   [th+.155,tw*.92,tw*1.12,-.005,kx*.67],[-.132,tw,tw*1.22,-.003],
   [-.052,tw,tw*1.27,-.012],[.04,tw*.9,tw*1.24,-.009]],f?skin:pants,10);
  const leg=skirt?new T.Group():thigh.attach(root,'leg',d*legOffset,hip,0);
  if(skirt){leg.name='leg';leg.position.set(d*legOffset,hip,0);root.add(leg);}
  const shinSections=[[sh-.025,sw*(f?.56:1.03),sw*(f?.66:1.2),.009,-kx],
   [sh+.024,sw*(f?.58:1.09),sw*(f?.68:1.27),.008,-kx],
   [sh+.064,sw*(f?.61:1),sw*(f?.72:1.11),0,-kx],
   [sh*.55,sw*.9,sw*1.12,-.013,-kx*.56],[sh*.35,sw,sw*1.22,-.021,-kx*.34],
   [-.057,sw*.98,sw*1.13,-.011],[0,tw*.76,tw*.89],[.031,tw*.55,tw*.62]];
  if(skirt){
   // Keep the hidden portion narrower than the draped cloth at the knee.
   const segments=shinSections.slice(0,blouse?5:4);
   segments.push(blouse?[-.058,sw*.72,sw*.74,-.008]:[-.143,sw*.72,sw*.76,-.01]);
   segments.push(blouse?[.003,.011,.011]:[-.099,.011,.011]);
   shin.loft(segments,f?skin:pants,10);
  }else shin.loft(shinSections,pants,10);
  if(worker)shin.loft([[sh-.03,sw*1.07,sw*1.26,.01,-kx],[sh+.012,sw*1.11,sw*1.29,.009,-kx]],tint(pants,1.6));
  const calf=shin.attach(leg,'calf',kx,th,0);
  const shoe=f?.051:.057,heel=f?.039:.021,leather=worker?ink:f?0x512a2a:0x33271f;
  foot.loft([[-.081,.002,.003,-.03],[-.08,shoe*.79,.041,-.029],[-.08+heel,shoe*.76,.04,-.028]],ink,10);
  foot.loft([[-.081,.001,.006,.121],[-.08,shoe*.93,.081,.111],[-.064,shoe,.086,.111]],worker?0xab9c87:ink,12);
  foot.loft([[-.074,shoe*.9,.071,.115],[-.063,shoe,.096,.096],
   [-.049,shoe,.128,.061],[-.032,shoe*.98,.128,.058],[-.011,shoe*.83,.095,.025],
   [.016,shoe*.76,.056,-.009],[.022,.02,.03,-.016]],leather,12);
  if(!worker)for(let j=0;j<3;j++)foot.trim([-.028,-.013+j*.007,.108-j*.016],[.028,-.013+j*.007,.108-j*.016],.002,tint(leather,1.6));
  foot.attach(calf,'foot',-kx,sh,0);
 }
 gait(root,0,0);
 return root;
}

// Analytic two-link stance. Support feet slide backwards relative to the hips
// at road speed, then roll through a higher, knee-flexed return stroke.
export function gait(root,phase,v){
 const {hip,shoulder,armY,thighLength:a,shinLength:b,porter,luggage,skirt}=root.userData;
 const speed=abs(v),walk=min(1,speed/.9),run=min(1,max(0,(speed-2)/3.65));
 const stride=(cos(phase)*.54+.46*(1-2*Math.acos(cos(phase))/PI))*walk,lift=sin(phase)*walk;
 const bounce=walk*(.017+run*(skirt?.015:.036))*cos(2*phase);
 const y=hip-.004-walk*(.035+(skirt?.018:.048)*run)-bounce;
 const turn=-stride*(porter?.036:.107+run*.068),roll=.033*lift;
 for(const joint of root.children){
  const d=Math.sign(joint.position.x);
  if(joint.name==='body'){
   joint.position.y=y;
   joint.rotation.set(.014+run*(skirt?.063:.154)+(porter?.046:0),turn,roll);
   if(skirt){
    joint.morphTargetInfluences[0]=abs(stride)*1.11+abs(lift)*.38;
    joint.morphTargetInfluences[1]=stride*.76+lift*.16;
    joint.morphTargetInfluences[2]=run;
    joint.morphTargetInfluences[3]=max(0,-lift)*(1-run*.54);
    joint.morphTargetInfluences[4]=max(0,lift)*(1-run*.54);
   }
  }else if(joint.name==='arm'){
   const holding=luggage&&d<0;
   joint.position.set(d*shoulder-armY*roll,y+armY+d*shoulder*roll,-turn*d*shoulder+run*(skirt?.032:.08));
   joint.rotation.set(.125+d*stride*(holding?.143:.306+run*.32)+.34*run,0,d*(holding?.097:.067+run*.086));
   joint.children[0].rotation.x=holding?-.144:-.324-run*.82-max(0,-d*stride)*.12;
  }else if(joint.name==='leg'){
   const swing=max(0,-d*lift),h=d*stride*(.315+(skirt?.031:.104)*run)+swing*.028;
   const reach=y-.081-swing*(.088+(skirt?.076:.24)*run);
   const knee=Math.acos(T.MathUtils.clamp((reach*reach+h*h-a*a-b*b)/(2*a*b),-1,1));
   const angle=-Math.atan2(h,reach)-Math.atan2(b*sin(knee),a+b*cos(knee));
   joint.position.y=y;
   joint.rotation.x=angle;
   const calf=joint.children[0];
   calf.rotation.x=knee;
   const foot=calf.children[0];
   foot.rotation.x=-angle-knee+swing*(.26+run*.44);
   foot.rotation.y=d*.069;
  }
 }
}
