// Shanghai IFC's upper hotel floors follow the south tower floor schedule.
// The residence is a separate serviced-apartment block.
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

// Scene-linear lamp colours after adaptation to the street. These are art
// direction anchors, not a measured spectrum. Keep the peak separate from
// the white point: warmer offices should not always be the brightest ones.
export const lampSpectrum = `
  vec3 roomWhite(float warmth,float lampShift) {
    vec3 white=mix(vec3(.44,.72,1.12),vec3(1.,.95,.82),smoothstep(.10,.46,warmth));
    white=mix(white,vec3(1.22,.535,.187),smoothstep(.45,.78,warmth));
    white=mix(white,vec3(1.24,.385,.105),smoothstep(.86,1.,warmth));
    // Slight green or rose shifts from lamp phosphors and coated panes.
    return white*mix(vec3(1.07,.92,1.02),vec3(.86,1.07,.96),lampShift);
  }
  float roomPower(float level) {
    // Lots of dim indirect light, fewer task lights and a short bright tail.
    return .105+.49*level*level+.52*smoothstep(.86,1.,level);
  }
`;

// Return emitted linear light inside an aperture. Glass tint, the frame,
// reflective coating and exterior architectural lighting belong to the caller.
// Cells follow the unwrapped number of bays and storeys around the building.
export const tenantInteriors = lampSpectrum + `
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
    float span=floor(.5+(privateRoom ? mix(apartment?1.:1.5,apartment?3.5:2.5,building)
                           : mix(shop?3.:3.5,shop?6.:7.,building)));
    float band=privateRoom ? 0. : floor(storey/4.);
    float suite=floor((floor(cells.x)+floor(span*tenantHash(vec2(seed+3.,band))))/span);
    float column=tenantHash(vec2(suite,seed+17.));
    float depth=privateRoom || shop ? 1. : 1.+step(.76,column);
    float leaseFloor=floor((storey+floor(column*2.))/depth);
    float district=tenantHash(vec2(floor(suite/3.)+seed,floor(storey/5.)));
    float floorActivity=tenantHash(vec2(seed+12.,storey));
    float chance=min(.78,occupancy*mix(.52,1.48,district)*
        mix(privateRoom?.80:.34,privateRoom?1.20:1.66,floorActivity));
    float unit=tenantHash(vec2(suite+seed*3.,leaseFloor+21.));
    float occupied=1.-step(chance,unit);

    // Sub-pixel windows converge to the local expected energy. A distant
    // tower retains its dark parts without grain when the camera moves.
    float merged=smoothstep(.35,1.6,max(fw.x/span,fw.y/depth));
    float wide=smoothstep(.55,1.45,max(fw.x/(3.*span),fw.y/5.));
    occupied=mix(occupied,mix(chance,occupancy,wide),merged);
    float tenant=tenantHash(vec2(suite+23.+seed,leaseFloor));
    float circuit=tenantHash(vec2(leaseFloor+71.,seed+12.));
    float level=tenantHash(vec2(suite+seed+9.,leaseFloor+63.));
    float lampShift=tenantHash(vec2(suite+seed*2.,leaseFloor+13.));
    float warm=hotelRoom ? .53+.38*tenant+.08*building :
               apartment ? .16+.81*tenant : shop ? .36+.52*tenant :
               .01+.51*tenant+.19*circuit+.09*building;
    float avgWarm=privateRoom ? (hotelRoom?.79:.60) : shop?.62:.39;
    vec3 white=roomWhite(mix(warm,avgWarm,merged),mix(lampShift,.5,merged));
    vec3 glassTint=tint/max(.04,dot(tint,vec3(.2126,.7152,.0722)));
    white*=mix(vec3(1.),clamp(glassTint,vec3(.60),vec3(1.35)),.24);
    float bay=tenantHash(vec2(floor(cells.x)+seed,storey+39.));
    float cover=mix(.93,privateRoom?.18:.40,smoothstep(.32,.88,bay));
    float cutoff=mix(.21,.98,bay);
    float y=fract(cells.y), aa=min(.47,fw.y*.5);
    float behindBlind=mix(1.,cover,smoothstep(cutoff-aa-.025,cutoff+aa+.025,y));
    float ceiling=1.-smoothstep(.016-aa,.042+aa,abs(y-.73-.054*lampShift));
    // The ceiling luminaires have a much smaller projected area than the
    // rear wall. Recesses, desks and partitions break up a lit suite.
    float x=fract(cells.x), ax=min(.42,fw.x*.5);
    float dividerShadow=1.-smoothstep(.018-ax,.045+ax,abs(x-mix(.35,.64,bay)));
    float desk=(1.-smoothstep(.15-aa,.30+aa,y))*smoothstep(.08-ax,.22+ax,x)*
               (1.-smoothstep(.68-ax,.86+ax,x));
    // A bedside lamp is low and local, office strips run along the ceiling.
    float tableLamp=1.-smoothstep(.065,.32+ax,length(vec2(x-.26-.47*lampShift,(y-.38)*1.24)));
    float rear=mix(privateRoom?.12:.076,privateRoom?.22:.183,smoothstep(.11,.70,y));
    float source=privateRoom ? .21*tableLamp+.047*ceiling : .27*ceiling;
    float drape=privateRoom ? mix(.25,1.,smoothstep(.05,.13+ax,min(x,1.-x)+.22*bay-.12)) : 1.;
    float interior=(rear+source)*behindBlind*mix(.48,1.,bay)*drape;
    interior*=(1.-.57*dividerShadow)*(1.-.61*desk);
    interior=mix(interior,privateRoom?.084:.095,smoothstep(.28,1.,max(fw.x,fw.y)));
    float gain=shop?2.30:hotelRoom?1.81:privateRoom?1.74:1.94;
    float brightness=roomPower(level)*gain;
    // Filter the radiance, not just the on/off mask. The unresolved mean
    // must not inherit the colour or power of the last visible room.
    return white*occupied*interior*mix(brightness,.34*gain,merged);
  }
`;
