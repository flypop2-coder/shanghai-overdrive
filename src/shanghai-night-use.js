// The owner of Shanghai IFC describes 18 hotel floors above the offices in
// its 58-storey south tower. The residence is a separate serviced-apartment block.
const ifcSouth = 'w164968674';
const ifcResidence = 'w165166878';
const uses = {office:0, home:1, hotel:2, retail:3, industrial:5, civic:5};

export function buildingNightUse(b, parent, family) {
  if (b.id === ifcSouth || b.parent === ifcSouth) return 4;
  if (b.id === ifcResidence || b.parent === ifcResidence) return 1;
  if (family === 'podium') return 3;
  if (family === 'hotel') return 2;
  if (family === 'museum' || family === 'crown') return 5;
  const name = b.name || parent?.name || '';
  if (/写字楼|办公楼/.test(name)) return 0;
  const tagged = uses[b.use] ?? uses[parent?.use];
  if (tagged != null) return tagged;
  if (/公寓|住宅|小区|家园|新村|花园洋房|公馆|宿舍/.test(name)) return 1;
  if (/酒店|旅馆|饭店|宾馆/.test(name)) return 2;
  if (/商场|购物中心|百货|商城/.test(name)) return 3;
  if (/学校|小学|中学|幼儿园|图书馆|博物馆|礼堂|教堂|仓库|厂房/.test(name)) return 5;
  return 0;
}

// Return emitted linear light inside an aperture. Glass tint, the frame,
// reflective coating and exterior architectural lighting belong to the caller.
// Cells follow the unwrapped number of bays and storeys around the building.
export const tenantInteriors = `
  float tenantHash(vec2 p) {
    vec3 v=fract(p.xyx*vec3(.1031,.11369,.13787));
    v+=dot(v,v.yzx+19.19);
    return fract((v.x+v.y)*v.z);
  }
  vec3 tenantLight(vec2 cells,float seed,float use,float occupancy,vec3 tint) {
    vec2 fw=fwidth(cells);
    if (occupancy<=0.) return vec3(0.);
    seed=floor(seed+.5);
    use=floor(use+.5);
    bool apartment=use==1., hotelRoom=use==2., shop=use==3.;
    bool privateRoom=apartment || hotelRoom;
    float storey=floor(cells.y);
    float building=tenantHash(vec2(seed,11.7));
    // Stacked apartments share a plan. Office suites cover wider groups of
    // bays and can lease adjoining floors. Their light is switched together.
    float span=privateRoom ? mix(apartment?2.0:1.5,apartment?4.2:2.5,building)
                           : mix(shop?3.5:4.5,shop?7.5:8.5,building);
    float band=privateRoom ? 0. : floor(storey/4.);
    float suite=floor((cells.x+span*tenantHash(vec2(seed+3.,band)))/span);
    float column=tenantHash(vec2(suite,seed+17.));
    float depth=privateRoom || shop ? 1. : 1.+step(.76,column);
    float leaseFloor=floor((storey+floor(column*2.))/depth);
    float district=tenantHash(vec2(floor(suite/3.)+seed,floor(storey/5.)));
    float chance=min(.86,occupancy*mix(.44,1.56,district));
    float unit=tenantHash(vec2(suite+seed*3.,leaseFloor+21.));
    float occupied=1.-step(chance,unit);

    // Sub-pixel windows converge to the local expected energy. A distant
    // tower retains its dark parts without grain when the camera moves.
    float merged=smoothstep(.35,1.6,max(fw.x/span,fw.y/depth));
    float wide=smoothstep(.55,1.45,max(fw.x/(3.*span),fw.y/5.));
    occupied=mix(occupied,mix(chance,occupancy,wide),merged);
    float tenant=tenantHash(vec2(suite+23.+seed,leaseFloor));
    float warm=privateRoom ? clamp(.52+.31*tenant+.14*building,0.,1.) :
               shop ? .36+.27*building+.13*tenant : .06+.26*building+.10*tenant;
    // Neutral office LEDs and warmer lamps in a dwelling share a white
    // point within each suite. Window-to-window variation comes from shades.
    vec3 white=mix(vec3(.97,.98,.94),vec3(1.,.77,.55),warm);
    vec3 glassTint=tint/max(.04,dot(tint,vec3(.2126,.7152,.0722)));
    white*=mix(vec3(1.),clamp(glassTint,vec3(.63),vec3(1.34)),.17);
    float bay=tenantHash(vec2(floor(cells.x)+seed,storey+39.));
    float cover=mix(.93,privateRoom?.18:.40,smoothstep(.32,.88,bay));
    float cutoff=mix(.36,.92,bay);
    float y=fract(cells.y), aa=min(.47,fw.y*.5);
    float behindBlind=mix(1.,cover,smoothstep(cutoff-aa-.025,cutoff+aa+.025,y));
    float ceiling=1.-smoothstep(.047-aa,.080+aa,abs(y-.77));
    // The ceiling luminaires have a much smaller projected area than the
    // rear wall. Recesses, desks and partitions break up a lit suite.
    float x=fract(cells.x), ax=min(.42,fw.x*.5);
    float dividerShadow=1.-smoothstep(.018-ax,.045+ax,abs(x-mix(.35,.64,bay)));
    float desk=(1.-smoothstep(.15-aa,.30+aa,y))*smoothstep(.08-ax,.22+ax,x)*
               (1.-smoothstep(.68-ax,.86+ax,x));
    float rear=mix(privateRoom?.15:.11,privateRoom?.25:.20,smoothstep(.11,.70,y));
    float interior=(rear+ceiling*(privateRoom?.18:.43))*behindBlind*mix(.48,1.,bay);
    interior*=(1.-.57*dividerShadow)*(1.-.61*desk);
    interior=mix(interior,privateRoom?.14:.16,smoothstep(.34,1.,fw.y));
    float brightness=mix(privateRoom?.55:.72,privateRoom?1.16:1.29,tenant);
    return white*occupied*interior*mix(brightness,privateRoom?.86:1.,merged);
  }
`;
