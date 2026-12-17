// The urban boxes and Renmin's cut-and-cover approaches share the
// streamed road set and ground cut logic, including the short forks.
export function boxRoute(road){
  return !!(road.data?.ringUnderpass||road.data?.yinchengUnderpass||road.data?.renmin);
}
