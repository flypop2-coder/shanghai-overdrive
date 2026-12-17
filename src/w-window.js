// Reference views show a dark hotel vestibule with warm reception desks,
// a recessed set of lift doors and red and white suspended neon. Use
// several parallax planes to suggest that depth through the actual glazing.
// These surfaces do not register an unverified interior pedestrian route.
export const hotelWindow=`
  vec2 q=vec2(p.x,p.y*4.295);
  vec2 view=vec2(dot(vec2(-outward.z,outward.x),sight.xz),sight.y);
  vec2 a=q-view*1.91,b=q-view*4.87,c=q-view*8.12;
  float angle=atan(r.z,r.x);
  float column=abs(fract(a.x*.152+.35)-.5);
  float floorLight=1.-smoothstep(-1.1,.13,c.y);
  float wall=fract(c.x*.122);
  float backlight=.091+.42*pow(abs(sin(c.x*.47)),4.);
  float door=step(.31,wall)*step(wall,.682)*step(.0,c.y)*step(c.y,3.27);
  float edge=abs(fract(wall*5.32)-.5);
  float returnLight=exp(-101.*edge);
  float marble=sin(7.*c.x+12.*c.y+2.4*cos(c.y*8.+c.x)+.4*sin(7.*c.y-12.*c.x));
  vec3 tint=vec3(.97,.725,.409);
  vec3 room=tint*(.086+.53*backlight+.023*marble+.84*returnLight);
  room=mix(room,vec3(.14,.111,.083)*(.62+.32*cos(c.x*8.16)),door);
  room+=tint*(.23+.53*returnLight)*exp(-12.*abs(c.y-3.37));
  // Light tubes are seen through the top panes of the entrance.
  vec2 line=abs(fract((b+vec2(.251*b.y,.133*b.x))*vec2(.261,.749))-.5);
  float neon=exp(-min(line.x,line.y)*87.)*smoothstep(2.34,2.881,b.y);
  room+=neon*mix(vec3(2.52,.067,.049),vec3(1.68,1.516,1.418),step(.68,fract(b.x*.31)));
  room+=tint*exp(-abs(b.y-3.72)*28.)*1.417;
  vec2 lamp=vec2((fract(b.x*.481)-.5)*2.08,b.y-3.462);
  room+=vec3(2.412,1.664,.93)*exp(-8.72*length(lamp));
  vec2 tiling=abs(fract(c*vec2(.74,.53)+.5)-.5);
  float grout=.77+.23*smoothstep(.003,.027,min(tiling.x,tiling.y));
  room=mix(room,vec3(.328,.272,.214)*(.66+.34*backlight)*grout,floorLight);
  float timber=.123+.076*cos(104.*b.x);
  float counter=step(.28,fract(b.x*.098))*step(-.061,b.y)*step(b.y,1.14);
  room=mix(room,tint*(timber+.853*exp(-abs(b.y-1.046)*39.)),counter);
  vec2 leaf=vec2((fract(a.x*.127)-.5)*8.,a.y-1.237);
  float spoke=atan(leaf.y,leaf.x);
  float planter=1.-smoothstep(.381,.42,length(leaf*vec2(1.273,.631))+.268*cos(spoke*11.));
  room=mix(room,vec3(.039,.057,.018),planter);
  float post=1.-smoothstep(.043,.048,column);
  room=mix(room,vec3(.535,.469,.387)*(.543+.383*cos(44.*column)),post);
  float transom=1.-smoothstep(.016,.029,abs(q.y-3.514));
  float shine=.47+.47*cos(24.5*angle);
  float canopy=step(.23,r.y);
  vec3 outside=mix(vec3(.037,.063,.071),vec3(.235,.286,.322),shine*canopy);
  float viewMix=.228+.598*pow(clamp(1.-dot(sight,outward),0.,1.),2.2);
  float lampLine=exp(-abs(q.y-3.983)*53.);
  float frame=smoothstep(.001,.018+fwidth(q.x)*.137,abs(fract(q.x*.746+.5)-.5));
  room*=frame*(1.-.714*transom);
  diffuseColor.rgb=mix(vec3(.027,.026,.025),outside,viewMix)*(.59+.41*frame);
  totalEmissiveRadiance+=room*(.37+.837*dusk)*(1.-.73*viewMix)
    +outside*(.096+.29*viewMix)+tint*.73*lampLine;
`;
