import {len,frame,edges} from './pujiang-detail.js';
import {glass,loop} from './plaza-details.js';
import {serviceRoof} from './x3-facades.js';
import {lion as at,lionWest,lionEast,lionJoin,twinTowers} from './changzhi-site.js';

const limestone=0xe7d9c2,smoke=0x4d332d,ivory=0xf5ead5,metal=0x645852,
  warm=0xffca78,bronze=0x886644,glassBlue=0x32475c;
const podium=12.46,officeTop=81.43;

export const lionGlass={
  name:'双狮汇 · 深色窗带与铜色窗间墙',
  entrances:[[-437,-2846,16],[-351,-2897,15],[-322,-2896,11]],
  fragment:`
    vec2 m=fract(moduleUV),edge=min(m,1.-m);
    vec2 span=clamp(fwidth(moduleUV),.0003,.19);
    float panel=smoothstep(.019,.039+span.x*.27,edge.x);
    float glazing=panel*smoothstep(.076,.094+span.y*.45,m.y)*(1.-smoothstep(.741,.778+span.y*.5,m.y));
    float key=fract(sin(dot(floor(moduleUV*vec2(.5,1.)),vec2(43.7,9.27)))*13921.);
    float blind=1.-smoothstep(.08+key*.39,.14+key*.39,m.y);
    float lit=smoothstep(.58,.77,key);
    float trim=step(.79,m.y)*step(m.y,.98);
    vec3 ray=inverseTransformDirection(normalize(vViewPosition),viewMatrix);
    vec3 n=inverseTransformDirection(normal,viewMatrix);
    vec3 refl=reflect(-ray,n);
    float sky=smoothstep(-.04,.35,refl.y);
    diffuseColor.rgb=mix(vec3(.057,.031,.025),diffuseColor.rgb*(.38+.49*key+.18*blind),glazing);
    diffuseColor.rgb+=vec3(.054,.026,.014)*trim*panel;
    totalEmissiveRadiance+=glazing*mix(vec3(.015,.023,.035),vec3(.042,.085,.13),sky)*(1.-evening);
    vec3 bulb=mix(vec3(.94,.59,.29),vec3(.59,.77,.96),step(.86,key));
    totalEmissiveRadiance+=evening*(vec3(.019,.016,.012)*trim+
      bulb*glazing*lit*(.34+.24*blind+.22*step(.67,m.y)));
  `};

function tower({k,r,walls},box,index){
  const {outline}=box;
  edges(outline,(a,b,i)=>{
    const f=frame(a,b),L=f.lengthM,n=i%2?9:8;
    const grain=128*index+29*i;
    glass(r,a,b,podium,officeTop,2*n,16,glassBlue,grain);
    // Express the alternating recessed bays and limestone ribs in plan.
    // Wider spandrels divide base, shaft and two-storey crown.
    for(const [y,h]of [[12.33,.38],[16.74,.54],[33.93,.18],[51.16,.18],[68.44,.34],[72.71,.65],[81.18,.78]]){
      k.beam(f(-.27,-.27),f(L+.27,-.27),y,.435,h,limestone);
      if(h>.32){
        k.beam(f(-.32,-.3),f(L+.32,-.3),y+h-.094,.521,.118,ivory);
        k.face(k.lights,f(0,-.502),f(L,-.502),y+.003,.043,warm);
      }
    }
    const pier=(s,w,y,Y,depth,material)=>{
      k.beam(f(s-w*.5,-depth*.5),f(s+w*.5,-depth*.5),y,depth,Y-y,material);
    };
    for(let j=0;j<=n;j++){
      const s=L*j/n;
      const band=j===0||j===n?.99:j===1||j===n-1?.856:.66;
      pier(s,band,podium,81.84,.388,limestone);
      pier(s,.22,13.08,72.49,.479,ivory);
      pier(s,.21,73.12,81.6,.49,ivory);
      if(j===0||j===n){
        pier(s,.84,80.9,82.43,.54,limestone);
      }
      if(j===n)continue;
      const m=s+.5*L/n;
      pier(m,.084,12.52,81.28,.128,smoke);
      for(const y of [13.1,17.24,68.81,73.26]){
        k.face(k.lights,f(s-.04,-.47),f(s+.04,-.47),y,.482,warm);
      }
    }
  });
  serviceRoof(k,outline,81.69,index?1.47:3.48,6);
  loop(k,outline,82.19,.38,.208,ivory);
  if(!index){
    const {l,t}=box;
    k.block(at.rect(l+7,t+13,l+24,t+25),84.13,1.84,0x797774);
    for(let i=0;i<10;i++){
      const p=at(l+7+i*1.78,t+13),q=at(l+7+i*1.78,t+25);
      k.beam(p,q,85.96,.129,.071,0x393837);
    }
  }
  walls.push({ring:outline,base:podium,height:82.38});
}

function stoneBase(ctx,outline,omit){
  const {k,r,walls}=ctx;
  edges(outline,(a,b,i)=>{
    const L=len(a,b);if(omit.includes(i))return;
    const f=frame(a,b),n=Math.max(1,Math.round(L/4.2));
    glass(r,a,b,.035,podium,n*2,2,0x384555,37+13*i);
    for(let j=0;j<=n;j++){
      const s=j*L/n;
      k.beam(f(s-.45,-.25),f(s+.45,-.25),.015,.48,12.26,limestone);
      k.beam(f(s-.167,-.525),f(s+.167,-.525),.035,.15,11.36,ivory);
      k.beam(f(s-.194,-.679),f(s+.194,-.679),3.46,.14,1.76,metal);
      k.face(k.lights,f(s-.116,-.752),f(s+.116,-.752),3.63,1.44,warm);
    }
    for(const y of [5.86,11.41,12.19]){
      k.beam(f(-.17,-.3),f(L+.17,-.3),y,y===5.86?.25:.66,.38,limestone);
      k.face(k.lights,f(0,-.656),f(L,-.656),y+.03,.092,warm);
    }
  });
  k.floor(outline,podium,0x726f67,k.solid);
  loop(k,outline,podium,.18,.344,limestone);
  walls.push({ring:outline,base:0,height:podium});
}

// Four deep frames face East Changzhi Road. Fine warm light slots
// turn the corners of the jambs and repeat inside each reveal.
function arcade({k,r}){
  const f=frame(at(-69,-11.6),at(-36.53,-17.11)),L=f.lengthM;
  const bay=L/4;
  for(let i=0;i<4;i++){
    const a=i*bay,b=a+bay;
    glass(r,f(a),f(b),.02,12.37,4,2,glassBlue,181+i*5);
    k.beam(f(a,.245),f(b,.245),5.47,.323,.86,smoke);
    k.beam(f(a,.246),f(b,.246),3.1,.156,.084,metal);
    for(let j=0;j<5;j++){
      const s=a+bay*j/4;
      k.beam(f(s-.057,.15),f(s+.057,.15),.15,.212,11.38,metal);
    }
    for(let j=0;j<4;j++){
      const w=.36*j+.14,h=12.44-.61*j,t=2.1-.411*j;
      const tone=j===0?ivory:j%2?0x926547:0x9f795c;
      for(const u of [a+w,b-w]){
        k.beam(f(u-.19,t),f(u+.19,t),.095,.51,h,tone);
        k.face(k.lights,f(u-.037,t+.262),f(u+.037,t+.262),.175,h-.16,warm);
      }
      k.beam(f(a+w-.19,t),f(b-w+.19,t),h-.37,.51,.5,tone);
      k.face(k.lights,f(a+w,t+.262),f(b-w,t+.262),h-.059,.092,warm);
    }
    const s=(a+b)*.5;
    const front=f(s-2.38,2.51),back=f(s+2.38,2.51);
    k.beam(f(s-2.41,1.32),f(s+2.41,1.32),3.53,2.41,.14,0xa7b1af);
    k.face(k.lights,front,back,3.531,.076,0xfff0cc);
    for(let h=-2;h<=2;h++){
      k.beam(f(s+h*1.18,.17),f(s+h*1.18,2.524),3.49,.074,.056,metal);
      if(h<2)k.floor([f(s+h*1.18+.04,.25),f(s+h*1.18+.04,2.45),
        f(s+(h+1)*1.18-.04,2.45),f(s+(h+1)*1.18-.04,.25)],3.519,0xfff3d1,k.lights);
    }
    r.screen(f(s-2.04,.39),f(s+2.04,.39),.19,3.29,4,false);
    k.beam(f(s-2.08,.396),f(s+2.08,.396),2.87,.078,.115,metal);
    for(const sign of [-1,1]){
      k.tube(f(s+.25*sign,.498),f(s+.25*sign,.498),.74,1.71,.043,bronze);
      k.beam(f(s+2.63*sign,2.6),f(s+2.63*sign,4.64),.219,.057,.014,warm);
    }
    k.floor([f(a),f(a,2.26),f(b,2.26),f(b)],12.78,0xb2b0ac,k.solid);
    k.floor([f(a),f(a,2.26),f(b,2.26),f(b)],10.128,bronze,k.solid);
  }
  const canopy=at.path([[-68.7,-41],[-44.3,-41],[-44.3,-26],[-68.7,-26]]);
  k.block(canopy,12.482,.67,0x4c6265);
  for(let i=0;i<10;i++)k.beam(at(-68.5+2.63*i,-41),at(-68.5+2.63*i,-26),13.15,.086,.081,0xc1cbc9);
  for(let i=0;i<7;i++)k.beam(at(-68.6,-41+2.5*i),at(-44.3,-41+2.5*i),13.16,.104,.071,0xb7bfbe);
}

function signPlinth({k,walls}){
  const f=(s,d)=>at(-67.84+s,-2.61+d);
  for(let j=0;j<3;j++){
    const a=.416*j-1.42,b=1.42-.416*j,c=5.48-.46*j;
    const r=[f(-c,a),f(c,a),f(c,b),f(-c,b)];
    k.block(r,.165+j*.163,.162,0x987355);
    edges(r,(a,b)=>k.face(k.lights,a,b,.264+.163*j,.033,warm));
    if(!j)walls.push({ring:r,base:0,height:1.66});
  }
  k.beam(f(-4.4,0),f(4.4,0),.652,.55,1.16,0x685348);
  k.sign(f(-1.31,.296),f(3.66,.296),.789,.93,0,0xffdf9d);
  const points=[[-4.32,1.13],[-4.19,1.59],[-3.78,2.014],[-3.37,2.39],[-2.85,2.28],[-2.36,1.92],
    [-2.49,1.69],[-2.96,1.73],[-3.23,2.01],[-3.33,1.63],[-2.87,1.22],[-2.53,1.52],[-2.25,1.46],[-1.92,.71]];
  for(const line of [points,[[-4.15,.79],[-3.61,1.18],[-3.71,1.73],[-3.26,1.27],[-3,.82]]])
    for(let i=1;i<line.length;i++){
      const [a,y]=line[i-1],[b,Y]=line[i];
      k.tube(f(a,.32),f(b,.32),y,Y,.073,0xffd990,k.lights,7);
    }
}

function lobby({k,r},tower,name){
  const {l,b}=tower;
  const f=(s,v)=>at(l+s,b+v);
  const s=16.97;
  k.beam(f(s-5.63,2.46),f(s+5.63,2.46),5.53,4.96,.36,bronze);
  for(let i=-4;i<=4;i++)k.beam(f(s+1.28*i,.09),f(s+1.28*i,4.82),5.88,.088,.079,metal);
  k.face(k.lights,f(s-5.58,4.957),f(s+5.58,4.957),5.58,.06,warm);
  k.sign(f(s-3.36,4.965),f(s+3.36,4.965),5.67,.174,name);
  for(const x of [s-3.82,s,s+3.82]){
    k.tube(f(x,2.33),f(x,2.33),5.31,5.52,.187,0xfff2ce,k.lights);
    k.block([f(x-1.11,.65),f(x+1.11,.65),f(x+1.11,1.28),f(x-1.11,1.28)],.18,3.67,0x273539);
    r.screen(f(x-1.04,1.36),f(x+1.04,1.36),.19,3.46,2,true);
    k.face(k.walls,f(x-1.11,1.23),f(x+1.11,1.23),.16,3.66,0xffffff);
  }
}
// The subway stairs turn west under this low wing. Keep the street
// cladding and the parcel collision on the outside of the stairwell.
function eastWing({k,plants}){
  const silver=0xb9c4c4;
  const casing=at.path([[-13.76,-17.09],[6.46,-17.09],[10.32,-13.2],[10.32,3.68],[7.78,6],
    [3.49,6],[3.49,-.81],[-4.24,-.81],[-4.24,6],[-13.29,6],[-17.36,2.14],[-17.36,-11.62],[-13.76,-11.62]]);
  const roof=6.94;
  // Wrap around both ends of the glass canopy, including the chamfer.
  edges(casing,(a,b,i)=>{
    if(i===0||i>=5&&i<=7)return;
    const f=frame(a,b),L=f.lengthM,n=Math.ceil(L/2.28);
    const shop=i===8||i===9||i===3;
    if(shop){
      k.face(k.glass,a,b,.16,3.38,0xffd298);
      k.beam(a,b,3.48,.38,.57,smoke);
      k.face(k.lights,f(0,-.204),f(L,-.204),3.52,.046,warm);
      for(let j=0;j<=n*2;j++){
        const s=j*L/(n*2);
        k.beam(f(s-.036,-.07),f(s+.036,-.07),.16,.12,3.34,metal);
      }
    }
    const foot=shop?4:.03;
    k.face(k.stone,a,b,foot,roof-foot,limestone,5.17);
    for(let j=0;j<=n;j++){
      const s=j*L/n;
      k.beam(f(s-.04,-.025),f(s+.04,-.025),foot,.082,roof-foot,ivory);
    }
    k.beam(a,b,roof-.13,.28,.24,ivory);
    k.face(k.walls,a,b,.008,roof,0xffffff);
  });
  k.floor(casing,roof,0x999386,k.solid);
  k.block(at.rect(-14.64,-9.63,-6.48,-2.15),roof,.46,0x4d5456);
  for(let i=0;i<8;i++)k.beam(at(-14.31+i*1.063,-9.56),at(-14.31+i*1.063,-2.18),roof+.46,.12,.079,silver);
  for(let i=0;i<5;i++)k.beam(at(-14.51,-9.33+i*1.67),at(-6.52,-9.33+i*1.67),roof+.53,.137,.097,silver);
  k.block(at.rect(-13.51,-.54,-5.15,4.68),roof,.23,0x879354);
  for(let i=0;i<13;i++)plants.leaf(at(-13.08+i*.61,.37),roof+.41,.544,.31,0x6d893c);
  // Metal coping and deep reveal at the outside of the station skylight.
  for(const s of [-4.24,3.49]){
    const side=s<0?-.12:.12;
    k.beam(at(s+side,-.84),at(s+side,6.08),5.86,.27,1.19,limestone);
    k.beam(at(s+side,-.84),at(s+side,6.08),7.04,.347,.114,ivory);
  }
  k.face(k.stone,at(-4.24,-.804),at(3.49,-.804),5.88,1.09,limestone);
  k.beam(at(-4.24,5.97),at(3.49,5.97),5.78,.136,.16,metal);
  // A continuous back closes the gap between the underpass exit and the
  // tower shaft. The walkable portal itself is part of magnolia-portals.
  k.face(k.solid,at(-13.83,-17.1),at(6.46,-17.1),.02,roof,limestone);
  k.face(k.walls,at(-13.83,-17.1),at(6.46,-17.1),.02,roof,0xffffff);
}

export function twinLion(ctx){
  const {k}=ctx;
  stoneBase(ctx,lionWest,[1]);stoneBase(ctx,lionJoin,[0,2,3]);stoneBase(ctx,lionEast,[3]);
  arcade(ctx);signPlinth(ctx);eastWing(ctx);
  twinTowers.forEach((box,i)=>{tower(ctx,box,i);lobby(ctx,box,i+1);});
  // Western plant terrace. Low planted bands alternate with vent rows.
  for(let j=0;j<3;j++){
    const s=-137.65+10.5*j;
    for(const z of [-40.5,-36,-24.6,-20.4]){
      k.block(at.rect(s,z,s+8.55,z+3),12.61,.82,0x838988);
      for(let n=0;n<3;n++){
        const center=at(s+1.46+2.8*n,z+1.54);
        k.tube(center,center,13.43,13.5,1.24,0x424743,k.solid,10);
        k.tube(center,center,13.5,13.55,.455,0x929794,k.solid,9);
      }
    }
    k.block(at.rect(s,-32.2,s+10.36,-26.35),12.52,.19,0x829052);
  }
}
