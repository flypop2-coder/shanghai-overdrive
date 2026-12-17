// An OSM via-way restriction is a sequence of turns. Only drivers arriving
// from the signed approach carry it; starting halfway along a road is legal.
export class ViaTurns {
  constructor(rows=[]) {
    this.rules=rows;
    this.starts=new Map();
    this.states=[[]];
    this.ids=new Map([['',0]]);
    for (const [i,[, ,ways,nodes]] of rows.entries()) {
      if (!this.starts.has(nodes[0])) this.starts.set(nodes[0],new Map());
      const node=this.starts.get(nodes[0]);
      if (!node.has(ways[0])) node.set(ways[0],[]);
      node.get(ways[0]).push(i);
    }
  }
  step(state,node,from,to,reversal=false) {
    const start=this.starts.get(node)?.get(from);
    if (!state && !start) return 0;
    const next=[];
    let needsOnly=false, allowsOnly=false;
    for (const [rule,progress] of this.states[state] ?? []) {
      const [,only,ways,nodes]=this.rules[rule];
      if (only) needsOnly=true;
      const atExit=node===nodes[progress];
      if (atExit && ways[progress+1]===to) {
        if (progress+2===ways.length) {
          if (!only) return -1;
        } else next.push([rule,progress+1]);
        if (only) allowsOnly=true;
      } else if (!atExit && !reversal && ways[progress]===to) {
        next.push([rule,progress]);
        if (only) allowsOnly=true;
      }
    }
    if (needsOnly && !allowsOnly) return -1;
    needsOnly=false; allowsOnly=false;
    for (const rule of start ?? []) {
      const [,only,ways]=this.rules[rule];
      if (only) needsOnly=true;
      if (ways[1]===to) {
        next.push([rule,1]);
        if (only) allowsOnly=true;
      }
    }
    if (needsOnly && !allowsOnly) return -1;
    if (!next.length) return 0;
    next.sort((a,b)=>a[0]-b[0] || a[1]-b[1]);
    const key=next.map(pair=>pair.join('.')).join('/');
    if (!this.ids.has(key)) {
      this.ids.set(key,this.states.length);
      this.states.push(next);
    }
    return this.ids.get(key);
  }
}
