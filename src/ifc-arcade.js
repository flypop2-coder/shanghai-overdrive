import {arcade,arcadeHalf,arcadeY as y,podium} from './ifc-precinct.js';
import {frame,len,mix,pt,extendPath} from './pujiang-detail.js';
import {steel,white,gold,ink} from './plaza-details.js';
import {linear} from './city-geometry.js';

// A single floor and two continuous coved strips make the bend legible.
// The centreline is mapped. The cross section and displays are estimates.
export function mallArcade({k,r}){
  const line=extendPath(arcade,.33);
  const rims=k.ribbon(line,arcadeHalf*2,y,0xf1e4cd);
  k.ribbon(line,arcadeHalf*2,y-.42,0x898a88,k.solid);
  k.ribbon(line,arcadeHalf*2,y+4.32,0xe6d8c4,r.wood);
  // Alternating stone joints and secondary light lines turn with each bay.
  const at=(i,f)=>mix(rims[i].left,rims[i].right,f);
  for(let i=1;i<rims.length;i++){
    const d=len(line[i-1],line[i]),n=Math.max(1,Math.round(d/1.28));
    const atS=(s,f)=>mix(at(i-1,f),at(i,f),s);
    for(let j=0;j<n;j++){
      const t=j/n;
      k.beam(atS(t,.01),atS(t,.99),y+.002,.017,.008,0xb8a688);
      if(j%2===0)for(const f of [.22,.78]){
        const a=atS(t+.5/n,f);
        k.tube(a,a,y+4.262,y+4.296,.092,0xffefca,k.lights,10);
      }
    }
    for(const f of [.119,.13,.87,.881]){
      k.beam(at(i-1,f),at(i,f),y+.002,.019,.012,gold);
      k.beam(at(i-1,f),at(i,f),y+4.15,.124,.17,0xcfb990);
    }
    for(const f of [.154,.846]){
      k.face(k.lights,at(i-1,f),at(i,f),y+4.177,.116,0xffe7b6);
      k.face(k.lights,at(i-1,f),at(i,f),y+.019,.028,0xe4ba7a);
    }
    // Small horizontal inlays are visible from the deck and from
    // below. Vertical strip faces alone disappear when viewed head-on.
    for(const f of [.149,.851]){
      for(const h of [y+.024,y+4.169])
        k.lights.quad(pt(at(i-1,f-.007),h),pt(at(i,f-.007),h),
          pt(at(i,f+.007),h),pt(at(i-1,f+.007),h),linear(0xffd594));
    }
    for(const side of [-1,1]){
      const a=at(i-1,side>0?0:1),b=at(i,side>0?0:1);
      const F=frame(a,b),L=F.lengthM,N=Math.max(1,Math.round(L/1.94));
      const v=(s,t=0)=>F(s,side*t);
      k.face(k.walls,a,b,y-.14,4.54,white);
      k.face(r.wood,a,b,y,4.32,(i+(side>0?1:0))%3?0x958574:0x594432);
      k.beam(a,b,y,.28,.19,steel);
      k.beam(a,b,y+3.33,.28,.18,0xb79257);
      k.beam(a,b,y+3.51,.23,.79,ink);
      k.face(k.lights,v(0,-.13),v(L,-.13),y+3.55,.038,0xf6d6a0);
      k.face(k.lights,v(0,-.15),v(L,-.15),y+.2,.03,0xffe1a4);
      for(let j=0;j<N;j++){
        const s=j*L/N,t=(j+1)*L/N,m=(s+t)*.5;
        k.beam(v(s,-.04),v(s+.068,-.04),y,.21,3.48,gold);
        k.face(r.panes,v(s,-.158),v(t,-.158),y+.24,3.04,0xb4cccd);
        if((i+j)%3===0){
          k.beam(v(s+.1),v(t-.1),y+.21,.16,2.99,0xdac9aa);
          for(let l=0;l<9;l++){
            const d=m+L/N*(l-4)*.071;
            k.beam(v(d,-.091),v(d+.023,-.091),y+.3,.037,2.8,0x9e7752);
          }
        }else if((i*3+j+(side+1)/2)%4===0){
          // Full-height illuminated recess, curved display plinth and
          // two drop pendants between the narrower cabinetry bays.
          k.face(r.wood,v(s+.083,-.029),v(t-.083,-.029),y+.24,3.073,0xecd7aa);
          for(const dx of [-.28,.28]){
            const p=v(m+dx,-.094);
            k.tube(p,p,y+2.3,y+3.33,.014,gold);
            k.tube(p,p,y+2.14,y+2.36,.09,0xffe6b2,k.lights,10);
          }
          k.beam(v(m-.36,-.088),v(m+.36,-.088),y+.22,.12,.77,0x76634e);
          k.face(k.lights,v(m-.36,-.16),v(m+.36,-.16),y+.996,.03,0xffe092);
          for(let u=0;u<7;u++){
            const p=v(m+.148*Math.cos(u*1.81),-.09);
            k.tube(p,p,y+1.028,y+1.28+.059*u,.033,0xb67b43);
          }
        }else{
          // Abstract display cases behind the glass. Keep all trim off
          // the footpath and reserve the central aperture at each door.
          for(let l=0;l<3;l++){
            const h=y+.76+l*.79;
            k.beam(v(s+.15,-.03),v(t-.15,-.03),h,.22,.056,0xe3cfaa);
            k.face(k.lights,v(s+.17,-.146),v(t-.17,-.146),h,.022,0xfce2a0);
            k.beam(v(m-.21,-.067),v(m+.21,-.067),h+.056,.12,.27,[ink,0xb25938,0xb58845][(l+j+i)%3]);
            k.tube(v(m-.14,-.068),v(m,-.068),h+.32,h+.44,.014,0xc2a071);
            k.tube(v(m,-.068),v(m+.14,-.068),h+.44,h+.32,.014,0xc2a071);
          }
        }
      }
    }
  }
  for(const [i,t] of [[1,.74],[5,.42],[9,.5]]){
    const c=mix(line[i-1],line[i],t),f=frame(c,line[i]);
    k.beam(f(0,-1.69),f(0,1.69),y+3.24,.149,.61,0x3d352c);
    for(const sign of [-1,1]){
      const p=x=>f(sign*.098,-x*sign);
      k.sign(p(-1.55),p(1.55),y+3.345,.39,sign<0?15:16);
    }
    for(const sign of [-1,1])k.box(f(0,1.2*sign),y+3.81,.044,.04,.49,gold);
  }
  // Both bridge models terminate exactly at a kink in the footprint.
  // Keep the two door leaves beside the opening rather than across it.
  for(const i of [15,20])for(const side of [-1,1]){
    const d=frame(podium[i],podium[i+side]);
    const f=(s,t)=>d(s,-side*t);
    k.beam(f(0,.26),f(3.56,.26),y+3.63,.53,.46,steel);
    k.face(k.lights,f(0,.53),f(3.56,.53),y+3.71,.06,0xfff6dc);
    k.face(r.panes,f(2.17,.24),f(3.5,.24),y,3.62,0xa3b8b9);
    for(const u of [2.15,3.36]){
      k.box(f(u,.23),y,.092,.118,3.64,0xab9374);
      const a=f(u+.08,.37);
      k.tube(a,a,y+.79,y+1.91,.032,steel);
    }
    k.face(k.walls,f(2.16,.19),f(3.64,.19),y,3.5,white);
  }
  // A narrow soffit at each outside threshold conceals the floor joint.
  for(const i of [15,20]){
    const c=podium[i],f=frame(c,podium[i+1]);
    const p=(d,v)=>pt(f(d,v),y+3.6);
    k.solid.quad(p(-3.7,-.28),p(3.7,-.28),p(3.7,-1.41),p(-3.7,-1.41),linear(steel));
  }
}
