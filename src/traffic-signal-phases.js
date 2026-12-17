// Each plan has a green interval, an amber interval, and all-red clearance.
// District phase offsets encode the two opposing axes, with an optional
// exclusive pedestrian stage after both vehicle stages.
export const districtPlan=0, scramblePlan=1, bundMainPlan=2, bundCrossPlan=3;
// A pedestrian crossing the longest Lujiazui diagonal has about 67 m
// to cover. The ordinary 18 second pedestrian stage is too short.
export const ringPlan=4,pudongPlan=5;
// Estimated all-red stages for the 67 m diagonal and the 84 m skew
// crossing. Keep at least two seconds of clearance after each amber.
export const walkingCycle=plan=>plan===pudongPlan?144:128;
const mod=(v,m)=>((v%m)+m)%m;
export function signalAspect(seconds,offset,plan=districtPlan){
  if(plan===ringPlan||plan===pudongPlan){
    const t=mod(seconds+mod(offset,34),walkingCycle(plan))-(offset>=34?34:0);
    return t<0||t>=32?'red':t<29?'green':'amber';
  }
  if(plan===bundMainPlan || plan===bundCrossPlan){
    const t=mod(seconds+offset,64);
    if(plan===bundMainPlan)return t<34?'green':t<37?'amber':'red';
    return t>=39 && t<57?'green':t>=57 && t<60?'amber':'red';
  }
  const base=mod(offset,34), cycle=mod(seconds+base,86);
  if(plan===scramblePlan && cycle>=68)return 'red';
  const t=mod(plan===scramblePlan ? cycle+offset-base : seconds+offset,68);
  return t<29?'green':t<32?'amber':'red';
}
export const signalGLSL=`
  float vehicleLamp(float seconds,float offset,float plan){
    if(plan>3.5){
      float t=mod(seconds+mod(offset,34.),plan>4.5?144.:128.)-(offset>=34.?34.:0.);
      return t<0.||t>=32.?0.:t<29.?2.:1.;
    }
    if(plan>1.5){
      float t=mod(seconds+offset,64.);
      if(plan<2.5)return t<34.?2.:t<37.?1.:0.;
      return t>=39. && t<57.?2.:t>=57. && t<60.?1.:0.;
    }
    float base=mod(offset,34.), cycle=mod(seconds+base,86.);
    if(plan>.5 && cycle>=68.)return 0.;
    float t=mod(plan>.5 ? cycle+offset-base : seconds+offset,68.);
    return t<29.?2.:t<32.?1.:0.;
  }`;
export function signalSeconds(scene){
  return scene?.userData?.trafficSeconds ?? performance.now()*.001;
}
