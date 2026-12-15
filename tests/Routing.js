// Node 18+, no installed packages. Exercise the actual viewer geometry offline.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync(require.resolve('../viewer/codex-mermaid-viewer.js'),'utf8');
const geometry = source.slice(source.indexOf('function rounded('),source.indexOf('function compound('));
const {arrange,route,rounded,channels,place,quality,candidate} = vm.runInNewContext(geometry+'\n;({arrange,route,rounded,channels,place,quality,candidate})');
const node = (_,native)=>({w:14,h:6,native});
const group = (children,native)=>({children,native,titleW:18,titleH:4});
function check(root,nodes,groups,edges,horizontal,reverse) {
  arrange(root,edges,horizontal,reverse);
  assert.ok(route(root,nodes,groups,edges));
  const occupied=new Set();
  for(const e of edges) {
    const p=e.points;
    assert.ok(p.length>=2 && rounded(p).startsWith('M'));
    const boundary=([x,y],n)=>Math.max(Math.abs(x-n.x)*2/n.w,Math.abs(y-n.y)*2/n.h)===1;
    assert.ok(boundary(p[0],e.a) && boundary(p.at(-1),e.b));
    if(e.lw) assert.ok(e.labelPos);
    for(let i=1;i<p.length;i++) {
      const [x,y]=p[i];
      assert.equal(Math.abs(x-p[i-1][0])+Math.abs(y-p[i-1][1]),1);
      const key=[p[i-1].join(),p[i].join()].sort().join(':');
      assert.ok(!occupied.has(key),'overlap '+key);
      occupied.add(key);
      if(i===p.length-1)continue;
      for(const n of nodes)assert.ok(Math.abs(x-n.x)>n.w/2||Math.abs(y-n.y)>n.h/2);
      for(const l of edges)if(l!==e && l.lw)
        assert.ok(Math.abs(x-l.labelPos[0])>l.lw/2||Math.abs(y-l.labelPos[1])>l.lh/2);
    }
  }
}
for(const horizontal of [true,false])for(const reverse of [true,false]) {
  const nodes=Array.from({length:7},node);
  const [a,b,c,d,e,f,g]=nodes;
  d.diamond=true;d.h=d.w;
  const edges=[[a,b],[b,c],[c,d],[d,e],[d,f],[e,b],[f,g]].map(([a,b])=>({a,b}));
  Object.assign(edges[3],{lw:4,lh:2});
  check({children:nodes},nodes,[],edges,horizontal,reverse);
  assert.ok(b.rank<d.rank && d.rank<e.rank);
  const axis=horizontal?'x':'y';
  assert.equal(Math.sign(b[axis]-a[axis]),reverse?-1:1);
}
{
  const nodes=Array.from({length:6},node);
  const [a,b,c,d,e,f]=nodes;
  const sub=group([a,b],0),left=group([sub,c],0),right=group([d,e,f],1);
  const edges=[[a,b],[b,c],[c,d],[c,d],[d,e],[d,f],[f,a]].map(([a,b])=>({a,b}));
  Object.assign(edges[6],{lw:10,lh:4});
  check({children:[left,right]},nodes,[sub,left,right],edges,false,false);
  assert.equal(left.rank,right.rank);
  assert.ok(Math.abs(sub.x-left.x)+sub.w/2<=left.w/2);
}
// A source, three communicating teams, and a publication sink. Use
// different identifiers and declaration order to avoid diagram-specific rules.
for(const reverse of [false,true]) {
  const nodes=Array.from({length:9},node);
  const [src,out,a,b,c,d,e,f,g]=nodes;
  const start=group([a,b,c],1),hub=group([d,e],0),end=group([f,g],2);
  const groups=[hub,end,start],root={children:[out,...groups,src]};
  const edges=[[src,b],[a,b],[b,c],[d,e],[f,g],[out,a],[out,d],[out,f],
    [b,d],[c,d],[d,a],[d,f],[e,g],[g,d],[d,out],[c,g]]
    .map(([a,b],i)=>({a,b,lw:i>=8?10:0,lh:4}));
  check(root,nodes,groups,edges,false,reverse);
  assert.ok(root.stacked);
  const flow=[src,start,hub,out,end].map(n=>reverse?-n.y:n.y);
  assert.ok(flow.every((y,i)=>!i||y>flow[i-1]));
  assert.equal(edges[8].labelPos[1],edges[10].labelPos[1]);
  assert.ok(edges.at(-1).labelPos[0]>hub.x+hub.w/2);
}
// Closed-loop entry, late prerequisites and a long horizontal caption.
{
  const nodes=Array.from({length:6},node);
  const [a,b,c,d,e,f]=nodes;
  const edges=[[a,b],[b,c],[c,d],[c,e],[d,f],[e,f],[f,a]].map(([a,b])=>({a,b}));
  check({children:nodes},nodes,[],edges,false,false);
  assert.equal(a.rank,0);
  assert.ok(f.y>c.y && c.y>a.y);
}
{
  const nodes=Array.from({length:8},node);
  const [a,b,c,d,e,f,g,h]=nodes;
  const edges=[[a,b],[b,c],[c,d],[d,e],[e,f],[g,d],[h,e]].map(([a,b])=>({a,b}));
  check({children:nodes},nodes,[],edges,false,false);
  assert.equal(g.y,c.y);
  assert.equal(h.y,d.y);
  assert.equal(f.x,a.x);
}
for(const reverse of [false,true]) {
  const nodes=Array.from({length:4},node);
  const [a,b,c,d]=nodes;
  const edges=[{a,b},{a:b,b:c,lw:18,lh:4},{a:c,b:d}];
  check({children:nodes},nodes,[],edges,true,reverse);
  assert.ok(Math.abs(c.x-b.x)>Math.abs(a.x-b.x));
  assert.ok(Math.abs(c.x-b.x)>32);
}
assert.equal(route({w:2000,h:2000},[],[],[]),false);
assert.equal(rounded([[0,0],[0,5],[0,10],[0,10]]),'M0,0L0,10');
// Use pixel-level checks for the ordered renderer, which has its own ports.
function ordered(count,pairs,decision) {
  const nodes=Array.from({length:count},(_,i)=>({pw:140,ph:51,diamond:i===decision}));
  const edges=pairs.map(([a,b,lw=0])=>({a:nodes[a],b:nodes[b],lw,lh:4}));
  const root={};
  assert.ok(channels(root,nodes,edges));
  for(const e of edges) {
    const pts=e.points;
    assert.ok(pts.length>=2);
    if(e.lw)assert.ok(e.labelPos);
    for(let i=1;i<pts.length;i++) {
      const [x,y]=pts[i-1],[u,v]=pts[i];
      assert.ok(x===u || y===v);
      assert.ok(x>=0 && x<=root.w && y>=0 && y<=root.h);
      for(const n of nodes)assert.ok(Math.min(x,u)>=n.x+n.w/2-1e-6 ||
        Math.max(x,u)<=n.x-n.w/2+1e-6 || Math.min(y,v)>=n.y+n.h/2-1e-6 ||
        Math.max(y,v)<=n.y-n.h/2+1e-6);
    }
  }
  return {root,nodes,edges};
}
{
  const {nodes}=ordered(7,[[0,1],[1,2],[3,2],[2,4],[5,4],[4,6]]);
  assert.ok(nodes[2].x>nodes[1].x && nodes[2].x<nodes[3].x);
  assert.ok(nodes[4].x>nodes[2].x && nodes[4].x<nodes[5].x);
}
{
  const {nodes,edges}=ordered(7,[[0,1],[1,2],[2,3],[3,4],[4,5,4],[5,1],[4,6,4]],4);
  assert.ok(nodes[3].y<nodes[4].y);
  assert.ok(nodes[0].y===nodes[5].y);
  assert.ok(edges[2].points.at(-1)[1]>nodes[3].y);
  assert.ok(edges[4].labelPos[1]===edges[6].labelPos[1]);
}
ordered(7,[[0,1],[0,2],[1,3],[2,4],[3,5],[4,5],[5,6],[6,0]]);
ordered(6,[[0,1],[0,2],[1,3],[2,4],[3,4],[4,5],[0,5]]);
{
  const [a,b,c]=Array.from({length:3},()=>({w:130,ins:[],outs:[]}));
  for(const n of [b,c]) {
    const e={a,b:n};a.outs.push(e);n.ins.push(e);
  }
  place([[a],[b,c]]);
  assert.ok(a.outs.every(e=>e.d.startsWith('M')));
}
{
  const points=[[[0,2],[2,2],[4,2]],[[2,0],[2,4]],[[3,2],[5,2]]];
  const metrics=quality({w:6,h:6},points.map(points=>({points})));
  assert.equal(metrics.crossings,1);
  assert.equal(metrics.overlap,1);
  assert.equal(metrics.bends,0);
}
{
  // The narrower rank used to receive both centering and distributed padding.
  const nodes=Array.from({length:10},node);
  const groups=nodes.map((n,i)=>group([n],i));
  const root={children:groups};
  const edges=[[0,1],[0,2],[0,3],[0,4],[0,5],[1,6],[2,7],[3,6],[4,7],[5,6],[6,8],[7,8],[8,9]]
    .map(([a,b])=>({a:nodes[a],b:nodes[b]}));
  check(root,nodes,groups,edges,false,false);
  for(const g of groups)assert.ok(g.x>=g.w/2 && g.x+g.w/2<=root.w);
}
{
  const pairs=[[0,1],[1,2],[2,3],[4,5],[3,5],[1,6],[6,7],[0,8],[8,9],[7,10],[9,10],[3,10],[5,11],[10,11],[11,12]];
  const {root,nodes,edges}=ordered(13,pairs);
  const baseline=nodes.map(()=>({pw:140,ph:51}));
  const paths=pairs.map(([a,b])=>({a:baseline[a],b:baseline[b]}));
  const frame={};
  assert.ok(candidate(frame,baseline,paths,0));
  const result=quality(root,edges),prior=quality(frame,paths);
  assert.ok(result.score<prior.score && result.bends<prior.bends);
  assert.equal(result.crossings+result.overlap,0);
}
console.log('Routing tests passed.');
