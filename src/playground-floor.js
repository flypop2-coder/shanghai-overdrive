import * as T from 'three';
import {Batch,flat,WHITE,meshInto} from './city-geometry.js';
import {outdoor,indoor,airRing} from './playground-site.js';

// Local court metres. The outdoor ribbon and the indoor maple pattern
// are drawn here, so no photograph, external image or broadcast is needed.
function airColor(g){
  g.fillStyle='#234c9a';g.fillRect(-12,-19,24,38);
  const shape=(tone,path)=>{
    g.fillStyle=tone;g.beginPath();
    for(const p of path)if(p.length===2)g.lineTo(...p);else g.bezierCurveTo(...p);
    g.fill();
  };
  const ribbon=(tone,a,b,w)=>{g.beginPath();g.moveTo(...a);g.bezierCurveTo(...b);g.lineWidth=w;g.strokeStyle=tone;g.stroke();};
  // Paint the broad bands first. Local control points use the key, the
  // sidelines and the centre stripe as a common set of reference lines.
  g.save();
  g.transform(0,1/21.59,-1/21.58,0,238/21.58,-482.45/21.59);
  shape('#156cb5',[[36,-21],[898,-21],[898,503],[425,503],[31,397]]);
  shape('#1e4588',[[100,299],[142,238,166,200,215,131],[275,48],[624,-23],[496,142],[160,413]]);
  shape('#663985',[[95,388],[257,313,403,-5,498,15],[905,1],[905,499],[54,486]]);
  shape('#d2326d',[[168,473],[132,289],[485,103,427,149,453,139],[522,52,604,79,686,29],
    [843,262],[749,475]]);
  shape('#079dd9',[[308,409],[515,82,440,110,640,-36],[885,51],[873,455],[656,401],
    [492,437,355,440,308,409]]);
  shape('#1f70c4',[[617,3],[778,219],[813,368,612,335,688,478],[888,498],[912,2]]);
  shape('#f8ae4a',[[608,444],[616,302,551,112,718,62],[882,25],[865,157],[767,38,683,235,857,361],
    [838,488],[661,453]]);
  shape('#805899',[[103,119],[248,121],[409,149,530,242,257,446],[242,314,266,290,317,215],
    [344,180,315,149,205,121]]);
  shape('#eb864f',[[180,35],[286,25],[356,17,377,127,486,112],[548,103,605,100,606,185],
    [632,333,470,445,375,240],[441,154,294,146,180,77]]);
  shape('#fbe425',[[224,26],[347,25],[365,76,454,120,547,117],[612,122,670,293,495,318],
    [434,300,424,293,376,240],[467,162,300,148,172,83]]);
  shape('#f7b781',[[105,123],[83,24],[283,27],[321,70,303,128,244,125]]);
  shape('#ef7247',[[373,235],[472,324,541,249,546,343],[467,363,406,315,373,235]]);
  ribbon('#c14372',[511,94],[378,159,557,363,625,262],48);
  ribbon('#faac88',[462,87],[385,201,564,263,609,375],44);
  ribbon('#eea678',[501,196],[442,123,563,54,573,163],42);
  ribbon('#da486c',[441,237],[633,102,543,404,758,327],42);
  ribbon('#85cbe7',[291,357],[329,303,376,269,415,242],33);
  ribbon('#fac68f',[567,459],[595,337,550,280,539,236],58);
  ribbon('#feb57e',[769,-22],[646,87,635,223,881,222],59);
  ribbon('#4f65bb',[370,352],[328,445,309,421,269,454],53);
  ribbon('#ed5699',[806,1],[599,128,879,224,742,411],35);
  g.restore();
}
function maple(g){
  g.fillStyle='#133a68';g.fillRect(-12,-19,24,38);
  let seed=290512;
  const rnd=()=>((seed=seed*48271%2147483647)/2147483647);
  g.save();g.beginPath();g.rect(-7.5,-14,15,28);g.clip();
  for(let i=0;i<129;i++){
    const x=-7.5+.117*i;
    let z=-16.33+2*rnd();
    while(z<14){
      const len=1.286+rnd()*.924;
      g.fillStyle='hsl('+(33+8*rnd())+' 55% '+(71+11*rnd())+'%)';
      g.fillRect(x,z,.118,len+.01);
      g.fillStyle='#944c2222';g.fillRect(x+.002,z,.012,len);
      for(let j=0;j<4;j++){
        const s=rnd()*.103;
        g.fillStyle=rnd()<.5?'#efffce23':'#6335180b';
        g.fillRect(x+s,z,.006,len*rnd());
      }
      z+=len;
    }
  }
  g.restore();
}
function groundLabel(g,str,x,z,w,size,angle=0,col='#f0f6ef'){
  g.save();g.translate(x,z);g.rotate(angle);
  g.font='bold 100px Helvetica, Arial, sans-serif';
  g.textAlign='center';g.textBaseline='middle';g.fillStyle=col;
  g.scale(w/g.measureText(str).width,size/100);
  g.fillText(str,0,0);g.restore();
}
function markings(g,air){
  const PI=Math.PI;
  g.strokeStyle=air?'#fffde9':'#e2e8ec';g.lineWidth=.058;
  g.save();g.strokeRect(-7.5,-14,15,28);
  g.beginPath();g.moveTo(-7.76,0);g.lineTo(7.76,0);g.stroke();
  for(let i=0;i<2;i++){
    g.rotate(PI);
    const arc=(x,z,r,start,end)=>{g.beginPath();g.arc(x,z,r,start,end);g.stroke();};
    const basket=12.425;
    const r=6.75,b=6.6,theta=Math.acos(b/r),d=basket-r*Math.sin(theta);
    g.beginPath();g.moveTo(-b,14);g.lineTo(-b,d);g.arc(0,basket,r,PI+theta,2*PI-theta);g.lineTo(b,14);
    if(!air){
      g.fillStyle='#143f73';g.fill();
      g.fillStyle='#ede4cf';g.fillRect(-2.45,8.2,4.9,5.8);
      g.fillStyle='#18447f';g.fillRect(-2.45,8.2,4.9,.053);
    }
    g.stroke();
    g.strokeRect(-2.45,8.2,4.9,5.8);
    for(const side of [-1,1]){
      for(const q of [1.75,2.6,3.45,4.3]){
        g.beginPath();g.moveTo(side*2.46,14-q);g.lineTo(side*2.63,14-q);g.stroke();
      }
      g.beginPath();g.moveTo(side*7.5,5.68);g.lineTo(side*7.66,5.68);g.stroke();
    }
    arc(0,8.2,1.8,PI,PI*2);g.setLineDash([.32,.33]);arc(0,8.2,1.8,0,PI);g.setLineDash([]);
    g.beginPath();g.moveTo(-1.25,12.86);g.lineTo(-1.25,basket);
    g.arc(0,basket,1.25,PI,2*PI);g.lineTo(1.25,12.86);g.stroke();
    groundLabel(g,'HOOP PARK',air?4.626:-5.3,14.686,3.721,.666,PI);
    if(air){
      groundLabel(g,'playground X',-8.226,1.259,5.731,.889,-PI*.5);
      groundLabel(g,'playground X',-4.238,10.943,2.047,.471,PI);
    }
  }
  g.restore();
  g.fillStyle=air?'#2f3f86':'#194578';
  g.beginPath();g.arc(0,0,1.794,0,2*PI);g.fill();
  g.strokeStyle='#f6f0df';g.lineWidth=.065;g.stroke();
  groundLabel(g,'HOOP',0,-.415,2.225,1.031,0);
  groundLabel(g,air?'AIR':'PARK',0,.555,1.79,.859,0,air?'#ffbe56':'#fb715d');
}
function paint({w,l},air){
  if(typeof document==='undefined')return null;
  const canvas=document.createElement('canvas');canvas.width=1024;canvas.height=2048;
  const g=canvas.getContext('2d');
  g.translate(512,1024);g.scale(1024/w,2048/l);
  if(air)airColor(g);else maple(g);
  markings(g,air);
  const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=8;
  return tex;
}
export function courtFloors({k}){
  const mats=[];
  for(const pitch of [indoor,outdoor]){
    const {f,y,w,l}=pitch,air=pitch===outdoor;
    const floor=new Batch(),outline=air?airRing():f.rect(-w/2,-l/2,w/2,l/2);
    flat(floor,outline,y,WHITE);
    for(let i=0;i<floor.p.length;i+=3){
      const [a,b]=f.local(floor.p[i],floor.p[i+2]);
      floor.uv[2*i/3]=a/w+.5;floor.uv[2*i/3+1]=.5-b/l;
    }
    const map=paint(pitch,air);
    const mat=new T.MeshStandardMaterial({map,color:air?0xf7f4f1:0xfff4e1,
      roughness:air?.762:.302,metalness:air?.02:.096,side:T.DoubleSide});
    const mesh=meshInto(k.group,floor,mat);
    mesh.name=air?'活力舞台 · 露天球场':'活力舞台 · 室内场木地板';
    mesh.receiveShadow=true;mesh.userData.walkSurface='paving';
    mat.emissiveMap=map;
    mats.push(mat);
  }
  return model=>{
    const release=model.release,set=model.setNight;
    model.release=()=>{for(const m of mats){m.map?.dispose();m.dispose();}release();};
    model.setNight=value=>{
      set(value);
      mats[0].emissive.setHex(value?0xb8aea3:0x867c6f);
      mats[1].emissive.setHex(value?0x998e87:0x454339);
    };
  };
}
