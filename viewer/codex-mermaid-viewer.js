// Codex Mermaid Viewer 1.4.0 — works from Typora's rendered SVG, offline.
(() => {
  'use strict';
  let modal;
  // A step path often ends with two identical points. Remove zero-length
  // segments before rounding corners: marker orientation uses the last tangent.
  function rounded(points) {
    const p = [];
    for (const [x,y] of points) {
      const a = p.at(-2), b = p.at(-1);
      if (b && x === b[0] && y === b[1]) continue;
      if (a && ((a[0] === x && b[0] === x) || (a[1] === y && b[1] === y))) p.pop();
      p.push([x,y]);
    }
    if (p.length < 2) return null;
    let d = 'M' + p[0];
    for (let i=1; i<p.length-1; i++) {
      const [x,y] = p[i], [ax,ay] = p[i-1], [bx,by] = p[i+1];
      const r = Math.min(6, Math.hypot(x-ax,y-ay)/2, Math.hypot(bx-x,by-y)/2);
      d += 'L'+[x+r*Math.sign(ax-x),y+r*Math.sign(ay-y)]+'Q'+p[i]+' '+[x+r*Math.sign(bx-x),y+r*Math.sign(by-y)];
    }
    return d+'L'+p.at(-1);
  }

  // Preserve Mermaid's rank and sibling ordering. Only reflow adjacent ranks
  // with simple box labels; never infer or remove connections by appearance.
  function layered(svg, links) {
    if (svg.querySelector('.cluster,.edgeLabel span:not(:empty),.edgeLabel text:not(:empty),.edgeLabel foreignObject[width]:not([width="0"]),.node a')) return false;
    const map = new Map(), levels = new Map();
    const ctx = document.createElement('canvas').getContext('2d');
    if (!ctx) return false;
    ctx.font = '600 12px "Segoe UI","Microsoft YaHei",sans-serif';
    for (const g of svg.querySelectorAll('g.node')) {
      const match = /^flowchart-(.+)-\d+$/.exec(g.id);
      const box = g.querySelector(':scope > rect.basic');
      const label = g.querySelector(':scope > g.label');
      const fo = label?.querySelector('foreignObject');
      const text = fo?.querySelector('.nodeLabel');
      if (!match || map.has(match[1]) || !box || !text || text.children.length || !text.textContent.trim() ||
          g.querySelector(':scope > path,:scope > polygon') || box.getAttribute('rx') > 0) return false;
      const pos = g.transform.baseVal.getItem(0).matrix;
      const w = Math.max(82, Math.ceil(ctx.measureText(text.textContent.trim()).width)+60);
      const n = {g,box,label,fo,w,x:pos.e,ins:[],outs:[]};
      map.set(match[1],n);
      if (!levels.has(pos.f)) levels.set(pos.f,[]);
      levels.get(pos.f).push(n);
    }
    const rows = [...levels.keys()].sort((a,b)=>a-b).map(y=>levels.get(y).sort((a,b)=>a.x-b.x));
    if (rows.length < 2) return false;
    rows.forEach((row,i)=>row.forEach((n,j)=>{n.rank=i;n.order=j;}));
    for (const path of links) {
      const id = prefix => [...path.classList].find(c=>c.startsWith(prefix))?.slice(prefix.length);
      const a=map.get(id('LS-')), b=map.get(id('LE-'));
      if (!a || !b || a.rank+1!==b.rank || path.hasAttribute('marker-start') ||
          !path.getAttribute('marker-end')?.includes('pointEnd')) return false;
      const edge={a,b,path};
      a.outs.push(edge); b.ins.push(edge);
    }
    for (const n of map.values()) {
      // Independent sources joining later need the column alignment pass.
      if (!n.ins.length && (n.rank>0 || !n.outs.length)) return false;
      n.ins.sort((a,b)=>a.a.order-b.a.order);
      n.outs.sort((a,b)=>a.b.order-b.b.order);
      n.w=Math.max(n.w,14*(1+Math.max(n.ins.length,n.outs.length)));
    }
    place(rows);
    const left = Math.min(...[...map.values()].map(n=>n.x-n.w/2))-6;
    const right = Math.max(...[...map.values()].map(n=>n.x+n.w/2))+6;
    for (const n of map.values()) {
      n.g.setAttribute('transform','translate('+n.x+','+n.y+')');
      const size=(el,w,h)=>{
        for (const [key,v] of Object.entries({width:w,height:h})) el.setAttribute(key,v);
      };
      size(n.box,n.w,51);
      n.box.setAttribute('x',-n.w/2); n.box.setAttribute('y',-25.5);
      n.label.setAttribute('transform','translate('+(-n.w/2)+',-25.5)');
      size(n.fo,n.w,51);
      for (const e of n.outs) e.path.setAttribute('d',e.d);
    }
    const width=right-left, height=rows.at(-1)[0].y+31.5;
    svg.setAttribute('viewBox',[left,0,width,height].join(' '));
    svg.style.maxWidth=width+'px';
    svg.setAttribute('data-codex-ranks','true');
    return true;
  }

  function place(rows) {
    const port=(n,side,i)=>n.x+n.w*((i+1)/(n[side].length+1)-.5);
    // Pack the widest row first. Carry spacing constraints up one-to-one
    // columns, then align fans with their first child and joins with the median.
    let widest=0;
    const span=row=>row.reduce((s,n)=>s+n.w+34,0);
    rows.forEach((row,i)=>{if(span(row)>span(rows[widest])) widest=i;});
    function pack(row,position) {
      let end=-Infinity;
      row.forEach(n=>{
        n.x=Math.max(position(n),end+n.w/2);
        end=n.x+n.w/2+34;
      });
    }
    pack(rows[widest],n=>n.w/2);
    for(let i=widest-1;i>=0;i--){
      pack(rows[i],n=>{
        if (!n.outs.length) return 0;
        const e=n.outs[0];
        return port(e.b,'ins',e.b.ins.indexOf(e))+n.w*(.5-1/(n.outs.length+1));
      });
    }
    for(let i=1;i<rows.length;i++){
      pack(rows[i],n=>{
        if (!n.ins.length) return i<=widest?n.x:0;
        const mid=Math.floor(n.ins.length/2);
        const source=e=>port(e.a,'outs',e.a.outs.indexOf(e));
        const x=(source(n.ins[mid])+source(n.ins[n.ins.length-1-mid]))/2;
        return i<=widest?Math.max(n.x,x):x;
      });
    }
    let y=31.5;
    for(const row of rows){
      const edges=row.flatMap(n=>n.outs);
      for(const n of row) n.y=y;
      for(const e of edges){
        e.x1=port(e.a,'outs',e.a.outs.indexOf(e));
        e.x2=port(e.b,'ins',e.b.ins.indexOf(e));
      }
      // Slanted runs share a horizontal lane only when their spans are disjoint.
      const lanes=[];
      const priority=e=>Math.abs(e.x1-e.x2)*(e.a.outs.length>1?-1:1);
      for(const e of edges.sort((a,b)=>priority(a)-priority(b))){
        const lo=Math.min(e.x1,e.x2),hi=Math.max(e.x1,e.x2);
        if(hi-lo<.01)continue;
        let k=lanes.findIndex(l=>l.every(([a,b])=>hi+6<a || lo>b+6));
        if(k<0){k=lanes.length;lanes.push([]);}
        lanes[k].push([lo,hi]); e.lane=k;
      }
      const top=y+25.5, bottom=top+17*(1+Math.max(1,lanes.length));
      for(const e of edges){
        const bend=top+17*(1+(e.lane||0));
        e.d=rounded([[e.x1,top],[e.x1,bend],[e.x2,bend],[e.x2,bottom-3]]);
      }
      y=bottom+25.5;
    }
  }

  // A wide row of mutually connected groups is hard to follow in a document.
  // Order by the net number of forward edges, keeping group contents intact.
  function stackGroups(root,owner,edges,reverse) {
    const groups=root.children.filter(n=>n.children);
    if(groups.length<3 || !groups.some(g=>[...g.after].some(p=>p.children && p.after.has(g))))return false;
    const links=edges.map(e=>({e,a:owner.get(e.a),b:owner.get(e.b)})).filter(l=>l.a!==l.b);
    if(!links.some(l=>l.e.lw) || groups.length>12)return false;
    const pending=new Set(groups), order=[];
    while(pending.size) {
      const score=new Map([...pending].map(g=>[g,0]));
      for(const {a,b} of links)if(pending.has(a)&&pending.has(b)) {
        score.set(a,score.get(a)+1);score.set(b,score.get(b)-1);
      }
      const first=[...pending].sort((a,b)=>score.get(b)-score.get(a)||a.native-b.native)[0];
      order.push(first);pending.delete(first);
    }
    // Place standalone sources at the entrance and publishing nodes immediately
    // after the last contributing group. Leave unrelated chains to normal ranking.
    const slots=Array.from({length:order.length+1},()=>[]);
    for(const n of root.children)if(!n.children) {
      if([...n.before,...n.after].some(p=>!p.children))return false;
      slots[1+Math.max(-1,...[...n.before].map(g=>order.indexOf(g)))].push(n);
    }
    const rows=[];
    for(const [i,slot] of slots.entries()) {
      if(slot.length)rows.push(slot);
      if(order[i])rows.push([order[i]]);
    }
    const bands=rows.map(()=>[]), side=rows.map(()=>[]);
    rows.forEach((row,i)=>row.forEach(n=>n.rank=i));
    for(const l of links)if(l.e.lw) {
      const lo=Math.min(l.a.rank,l.b.rank),hi=Math.max(l.a.rank,l.b.rank);
      if(hi===lo)continue;
      const band=rows[hi-1][0].children?hi-1:Math.max(lo,hi-2);
      // A link that skips an entire group can use the outside lane.
      const skip=rows.slice(lo+1,hi).find(r=>r[0].children);
      if(skip)side[skip[0].rank].push(l);
      else bands[band].push(l);
    }
    const span=row=>row.reduce((s,n)=>s+n.w+4,-4);
    const bandSpan=row=>row.reduce((s,l)=>s+l.e.lw+3,-3);
    const width=Math.max(...rows.map((row,i)=>span(row)+46+Math.max(0,bandSpan(side[i]))),...bands.map(bandSpan));
    root.w=width+20;
    let y=2;
    rows.forEach((row,i)=>{
      const height=Math.max(...row.map(n=>n.h));
      const fraction=(i+0.5)/(rows.length+1);
      let x=10+Math.floor((width-span(row)-Math.max(0,bandSpan(side[i])))*(row[0].children?fraction:i?0.15:0.30));
      for(const n of row) {
        n.x=x+n.w/2;n.y=y+height/2;x+=n.w+4;
      }
      for(const {e} of side[i]) {
        e.anchor={x:x+e.lw/2,y:y+Math.floor(height/2),w:e.lw,h:e.lh};
        x+=e.lw+3;
      }
      y+=height;
      if(i===rows.length-1)return;
      const band=bands[i];
      const captions=Math.max(0,...band.map(l=>l.e.lh));
      y+=band.length?5:3;
      x=10+Math.floor((width-bandSpan(band))*(i===1?0.08:fraction));
      // Keep short connections in the middle and send long returns outside.
      const offset=l=>!l.b.children?-2:l.b.rank===i && l.a.rank===i+1?-1:l.a.rank>l.b.rank?1:0;
      band.sort((a,b)=>offset(a)-offset(b)||a.e.a.rank-b.e.a.rank||a.e.a.native-b.e.a.native);
      for(const {e} of band) {
        e.anchor={x:x+e.lw/2,y:y+captions/2,w:e.lw,h:e.lh};
        x+=e.lw+3;
      }
      y+=captions+(band.length?5:3);
    });
    root.h=y+2;
    if(reverse)for(const n of [...root.children,...edges.map(e=>e.anchor).filter(Boolean)])n.y=root.h-n.y;
    root.stacked=true;
    return true;
  }

  // Compound layout. All coordinates are in 10px cells until the SVG commit.
  // A cluster participates as one item in its parent's rank calculation.
  // Compare whole rows before the expensive grid search. Only the top-level
  // group moves. Its children keep their local coordinates and routing ports.
  function orderRoadmap(rows,edges,owner,pad,gap,breadth) {
    const links=[];
    for(const {a,b} of edges) {
      const p=owner.get(a),q=owner.get(b);
      if(p!==q)links.push([p,q]);
    }
    const groups=rows.flat();
    if(!links.length || groups.length>36 || links.length>180)return;
    const position=row=>{
      const space=Math.floor((breadth-row.size)/(row.length+1));
      let left=pad+space;
      for(const n of row) {
        n.x=left+n.w/2;
        left+=n.w+gap+space;
      }
    };
    // Penalize inversions and long links threading through unrelated groups.
    const side=(a,b,c)=>(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);
    function cost() {
      let score=0;
      for(let i=0;i<links.length;i++) {
        const [a,b]=links[i];
        score+=Math.abs(a.x-b.x)/breadth;
        for(let j=0;j<i;j++) {
          const [c,d]=links[j];
          if(side(a,b,c)*side(a,b,d)<0 && side(c,d,a)*side(c,d,b)<0)score+=4;
        }
        for(const n of groups)if((n.rank-a.rank)*(n.rank-b.rank)<0 &&
          Math.abs(side(a,b,n))<Math.abs(b.y-a.y)*(n.w/2+2))score+=2;
      }
      return score;
    }
    let best=cost(),order=rows.map(row=>row.slice());
    function consider() {
      const score=cost();
      if(score>=best)return false;
      best=score;order=rows.map(row=>row.slice());
      return true;
    }
    for(let pass=0;pass<4;pass++) {
      for(const row of pass%2?rows:rows.slice().reverse()) {
        if(row.length<2)continue;
        for(const n of row) {
          const near=links.filter(([a,b])=>a===n || b===n).map(([a,b])=>a===n?b:a);
          n.center=near.reduce((x,p)=>x+p.x,n.x)/(1+near.length);
        }
        row.sort((a,b)=>a.center-b.center);
        position(row);
      }
      consider();
    }
    for(const row of rows)if(row.length>1) {
      row.splice(0,row.length,...order[row[0].rank]);
      position(row);
    }
    for(let pass=0;pass<2;pass++)for(const row of rows) {
      for(let i=1;i<row.length;i++) {
        const swap=()=>{[row[i-1],row[i]]=[row[i],row[i-1]];position(row);};
        swap();
        if(!consider())swap();
      }
    }
  }

  function arrange(root, edges, horizontal, reverse) {
    root.axis=horizontal?0:1;
    root.sign=reverse?-1:1;
    const u=horizontal?'y':'x', v=horizontal?'x':'y';
    const w=horizontal?'h':'w', h=horizontal?'w':'h';
    // In large roadmaps shorten vertical spacing without shrinking labels.
    const roadmap=!horizontal && root.children.filter(n=>n.children).length>=6 && !edges.some(e=>e.lw);
    root.roadmap=roadmap;
    const compact=!horizontal && root.children.filter(n=>n.children).length>=3 && edges.some(e=>e.lw);
    function pack(group) {
      const items=group.children, owner=new Map();
      function index(n,item) {
        owner.set(n,item);
        n.children?.forEach(c=>index(c,item));
      }
      for(const n of items) {
        if(n.children) pack(n);
        else if((compact || roadmap) && !n.diamond)n.w+=roadmap?6:4;
        index(n,n);
        n.before=new Set(); n.after=new Set(); n.rank=0;
      }
      for(const edge of edges) {
        const a=owner.get(edge.a), b=owner.get(edge.b);
        if(a && b && a!==b) {a.after.add(b); b.before.add(a);}
      }
      if(group===root && !horizontal && stackGroups(root,owner,edges,reverse))return;
      // Treat reciprocal group traffic as peers. Break remaining cycles for
      // ranking only; the router always receives the original directed edges.
      const waiting=new Set(items), rows=[];
      // When a cycle has no free source, continue from a reached node
      // so that a retry edge cannot lift the decision above the entry.
      const flat=items.every(n=>!n.children);
      const peers=n=>[...n.after].some(p=>p.children && p.before.has(n) && p.after.has(n));
      const forward=(a,b)=>!(a.children && b.children && peers(a) && peers(b));
      // A closed loop has no source. Start at the first declared connection
      // instead of promoting the largest fan-out to the top of the chart.
      const entry=flat && items.every(n=>n.before.size) ? owner.get(edges.find(e=>owner.has(e.a))?.a) : null;
      while(waiting.size) {
        let best, score=-Infinity;
        for(const n of waiting) {
          const incoming=[...n.before].filter(a=>waiting.has(a)&&forward(a,n)).length;
          const value=n===entry || !incoming ? Infinity :
            (flat && n.rank ? items.length*2 : 0)+[...n.after].filter(b=>waiting.has(b)).length-incoming;
          if(value>score) {best=n;score=value;}
          if(!incoming)break;
        }
        waiting.delete(best);
        (rows[best.rank]??=[]).push(best);
        for(const b of best.after) if(waiting.has(b)&&forward(best,b)) b.rank=Math.max(b.rank,best.rank+1);
      }
      // A late prerequisite should join the chain near its consumer. Moving
      // only sources keeps the longest path and feedback direction unchanged.
      if(flat && !compact && rows.length>2) {
        for(const n of [...rows[0]]) {
          if(n.before.size || !n.after.size)continue;
          const rank=Math.min(...[...n.after].map(b=>b.rank))-1;
          if(rank<=0)continue;
          rows[0].splice(rows[0].indexOf(n),1);
          n.rank=rank;rows[rank].push(n);
        }
      }
      const hasLabels=flat && edges.some(e=>e.lw && owner.has(e.a) && owner.has(e.b));
      const gap=roadmap?(flat?6:30):compact?2:group===root && !flat?10:hasLabels?6:4;
      const layerGap=roadmap?(flat?3:7):gap+(compact?1:2);
      // Reserve extra space only at the rank carrying wide horizontal labels.
      if(horizontal && hasLabels)for(const e of edges) {
        const a=owner.get(e.a), b=owner.get(e.b);
        if(a && b && e.lw && Math.abs(a.rank-b.rank)===1) {
          const row=rows[Math.min(a.rank,b.rank)];
          row.gap=Math.max(row.gap||layerGap,e.lw+4);
        }
      }
      const pad=compact || roadmap?2:4;
      let breadth=0, depth=0;
      for(const row of rows) {
        row.size=row.reduce((s,n)=>s+n[w]+gap,-gap);
        breadth=Math.max(breadth,row.size);
        row.depth=Math.max(...row.map(n=>n[h]));
        depth+=row.depth+(row.gap||layerGap);
      }
      const header=group.titleH?group.titleH+(compact?0:2):0;
      group[w]=breadth+2*pad;
      group[h]=depth-layerGap+2*pad;
      group.w=Math.max(group.w,(group.titleW||0)+2*pad);
      group.h+=header;
      let offset=pad;
      for(const row of rows) {
        const center=n=>{
          const prev=[...n.before].filter(p=>p.rank<n.rank);
          return prev.length?prev.reduce((s,p)=>s+p[u],0)/prev.length:n.native;
        };
        row.sort((a,b)=>(flat && a.rank>0 ? Number(!a.before.size)-Number(!b.before.size) : 0)||center(a)-center(b)||(compact && row.length>2?b.after.size-a.after.size:0));
        let pos=Math.floor((group[w]-(horizontal?header:0)-row.size)/2);
        if(roadmap && group===root && row.length===1 && row[0].rank<2) {
          const intro=Math.max(...rows.slice(0,2).map(r=>r.size));
          pos=pad+Math.floor((intro-row.size)/2);
        }
        const spread=roadmap && group===root && row.length>1?
          Math.floor((breadth-row.size)/(row.length+1)):0;
        if(spread)pos=pad+spread;
        if(compact && row.length===1 && row[0].before.size===1) {
          const parent=[...row[0].before][0];
          if(parent.rank<row[0].rank)pos=Math.max(pad,Math.min(group.w-pad-row.size,parent.x-row.size/2));
        }
        for(const n of row) {
          n[u]=pos+n[w]/2;
          n[v]=(reverse?group[h]-(horizontal?0:header)-offset-n[h]/2:offset+n[h]/2);
          n.y+=header;
          pos+=n[w]+gap+spread;
        }
        offset+=row.depth+(row.gap||layerGap);
      }
      if(roadmap && group===root)orderRoadmap(rows,edges,owner,pad,gap,breadth);
      // Align successive ranks on the same columns where space permits.
      // Constrain each sweep by its neighbours so boxes cannot overlap.
      if(flat && !compact) {
        for(let pass=0;pass<3;pass++) {
          const backward=pass%2===1;
          for(const row of backward?[...rows].reverse():rows) {
            const sequence=backward?[...row].reverse():row;
            for(const n of sequence) {
              const peers=[...(backward?n.after:n.before)].filter(p=>p.rank===n.rank+(backward?1:-1));
              if(!peers.length)continue;
              const left=row[row.indexOf(n)-1],right=row[row.indexOf(n)+1];
              const min=(left?left[u]+left[w]/2+gap:pad+(horizontal?header:0))+n[w]/2;
              const max=(right?right[u]-right[w]/2-gap:group[w]-pad)-n[w]/2;
              const trunk=peers.filter(p=>p.before.size && p.after.size);
              const aligned=group===root && trunk.length===1 && !backward?trunk:peers;
              const target=Math.round(aligned.reduce((s,p)=>s+p[u],0)/aligned.length);
              n[u]=Math.min(max,Math.max(min,target));
            }
          }
        }
      }
    }
    pack(root);
    function absolute(n,x,y) {
      n.x+=x;n.y+=y;
      n.children?.forEach(c=>absolute(c,n.x-n.w/2,n.y-n.h/2));
    }
    root.children.forEach(n=>absolute(n,0,0));
  }

  // Multi-source A* with independent costs for horizontal/vertical arrival.
  // Used segments cost more than crossings. Labels become obstacles as placed.
  function route(root,nodes,groups,edges) {
    const W=root.w,H=root.h,N=W*H;
    if(N>600000 || edges.length>500) return false;
    const block=new Uint8Array(N), used=new Uint8Array(N), borders=new Uint8Array(N);
    const at=(x,y)=>y*W+x;
    function area(x,y,w,h,paint) {
      for(let j=y;j<y+h;j++) for(let i=x;i<x+w;i++) paint(at(i,j));
    }
    for(const n of nodes) area(n.x-n.w/2,n.y-n.h/2,n.w+1,n.h+1,i=>block[i]=1);
    for(const g of groups) {
      const x=g.x-g.w/2,y=g.y-g.h/2;
      area(g.x-g.titleW/2,y+1,g.titleW+1,g.titleH+1,i=>block[i]=1);
      for(const side of [0,1]) {
        area(x+side*g.w,y,1,g.h+1,i=>borders[i]|=2);
        area(x,y+side*g.h,g.w+1,1,i=>borders[i]|=1);
      }
    }
    for(const {anchor:n} of edges)if(n)
      area(n.x-n.w/2,n.y-n.h/2,n.w+1,n.h+1,i=>block[i]=1);
    const dist=new Float64Array(2*N), prev=new Int32Array(2*N);
    // A small route can touch only a fraction of a large drawing.
    const seen=new Uint16Array(2*N);
    let generation=0;
    const delta=[1,W,-1,-W];
    function ports(n,other) {
      if(n.port) {
        const tip=at(n.x,n.y+n.port*n.h/2);
        return [{p:tip+n.port*W,tip,d:n.port>0?1:3,cost:0}];
      }
      const list=[];
      const forward=(other.rank-n.rank)*root.sign;
      for(let d=0;d<4;d++) {
        // Prefer entering from the upstream side. Avoid curling back toward a
        // terminal node merely to skip one crossing in a busy channel.
        const reversed=d%2===root.axis && (d<2?1:-1)!==Math.sign(forward);
        const sideCost=!groups.length && forward && reversed ? 250 : 0;
        const extent=(d%2?n.h:n.w)/2, half=(d%2?n.w:n.h)/2;
        const lim=n.diamond?0:half-2;
        for(let s=-lim;s<=lim;s++) {
          const tip=at(n.x,n.y)+delta[d]*extent+s*(d%2?1:W);
          const p=tip+delta[d];
          if(!block[p])list.push({p,tip,d,cost:sideCost+Math.abs(s)*2+((used[p]||used[tip])?(root.stacked?500:240):0)});
        }
      }
      return list;
    }
    function search(e) {
      const starts=ports(e.a,e.b),ends=ports(e.b,e.a);
      if(!starts.length||!ends.length)return false;
      generation++;
      const heap=[], goals=new Map(ends.map(t=>[t.p,t]));
      const longRun=!root.stacked && Math.abs(e.a.x-e.b.x)+Math.abs(e.a.y-e.b.y)>80;
      const bend=root.stacked?128:longRun?135:82;
      let finish,minimum=Infinity;
      function visit(k,c,parent) {
        if(seen[k]===generation && c>=dist[k])return;
        seen[k]=generation;
        prev[k]=parent;dist[k]=c;
        const p=k>>1;
        const dx=Math.max(0,Math.abs(p%W-e.b.x)-e.b.w/2);
        const dy=Math.max(0,Math.abs(Math.floor(p/W)-e.b.y)-e.b.h/2);
        const entry={k,c,f:c+(longRun?13:11)*(dx+dy)};
        let i=heap.length;
        while(i && heap[(i-1)>>1].f>entry.f) {
          heap[i]=heap[(i-1)>>1];i=(i-1)>>1;
        }
        heap[i]=entry;
      }
      starts.forEach((s,i)=>visit(2*s.p+s.d%2,s.cost,-1-i));
      while(heap.length) {
        const {k,c,f}=heap[0],last=heap.pop();
        if(f>=minimum)break;
        if(heap.length) {
          let i=0;
          while(2*i+1<heap.length) {
            let j=2*i+1;
            if(j+1<heap.length && heap[j+1].f<heap[j].f)j++;
            if(heap[j].f>=last.f)break;
            heap[i]=heap[j];i=j;
          }
          heap[i]=last;
        }
        if(c!==dist[k])continue;
        const p=k>>1, goal=goals.get(p);
        if(goal) {
          const total=c+goal.cost+((k&1)===goal.d%2?0:bend);
          if(total<minimum){minimum=total;finish=k;}
        }
        for(let d=0;d<4;d++) {
          const q=p+delta[d],axis=d%2,bit=1<<axis;
          if(q<W||q>=N-W||q%W===0||q%W===W-1||block[q])continue;
          const extra=(used[q]&bit?(root.stacked?300:200):used[q]?(root.stacked?22:root.roadmap?100:longRun?76:46):0)+(borders[q]&bit?35:0);
          visit(2*q+axis,c+10+extra+((k&1)===axis?0:bend),k);
        }
      }
      if(finish===undefined)return false;
      const cells=[goals.get(finish>>1).tip];
      while(finish>=0){cells.push(finish>>1);finish=prev[finish];}
      cells.push(starts[-1-finish].tip);
      cells.reverse();
      // Prefer the middle of a clear run. Never cover another line or node.
      if(e.lw) {
        let best=Infinity;
        for(let j=2;j<cells.length-2;j++) {
          const x=cells[j]%W,y=Math.floor(cells[j]/W);
          const left=x-e.lw/2,top=y-e.lh/2;
          if(left<1||left+e.lw>=W-1||top<1||top+e.lh>=H-1)continue;
          let cost=Math.abs(j-cells.length/2);
          if(!groups.length && e.b.rank===e.a.rank+1) {
            const mid=root.axis?(e.a.y+e.b.y)/2:(e.a.x+e.b.x)/2;
            cost+=3*Math.abs((root.axis?y:x)-mid);
          }
          area(left,top,e.lw+1,e.lh+1,i=>{
            if(block[i]||used[i])cost=Infinity;
            if(borders[i])cost+=3;
          });
          if(cost<best){best=cost;e.labelPos=[x,y];}
        }
        if(!e.labelPos)return false;
        area(e.labelPos[0]-e.lw/2,e.labelPos[1]-e.lh/2,e.lw+1,e.lh+1,i=>block[i]=1);
      }
      e.points=cells.map((p,i)=>{
        if(i) {
          const mask=Math.abs(p-cells[i-1])===1?1:2;
          used[p]|=mask;used[cells[i-1]]|=mask;
        }
        return [p%W,Math.floor(p/W)];
      });
      return true;
    }
    function connect(e) {
      if(!e.anchor)return search(e);
      const n=e.anchor, sign=Math.sign(e.b.y-e.a.y);
      const first={a:e.a,b:{...n,port:-sign}},last={a:{...n,port:sign},b:e.b};
      if(!search(first)||!search(last))return false;
      e.labelPos=[n.x,n.y];
      e.points=first.points.concat(Array.from({length:n.h-1},(_,i)=>[n.x,n.y+sign*(i+1-n.h/2)]),last.points);
      return true;
    }
    const length=e=>Math.abs(e.a.x-e.b.x)+Math.abs(e.a.y-e.b.y);
    // Reserve short internal links before routing long captioned returns.
    const priority=e=>root.stacked && !e.lw && length(e)<35?0:e.lw?1:2;
    return [...edges].sort((a,b)=>priority(a)-priority(b)||length(a)-length(b)).every(connect);
  }

  // Acyclic layers and single-return loops. Split long edges into virtual
  // columns so that intermediate boxes can never occupy the same space.
  // Everything stays in local pixel coordinates until validation succeeds.
  // Score orthogonal runs, not individual grid cells. Ignore end contacts
  // and zero-length legs when counting crossings and direction changes.
  function quality(root,edges) {
    const runs=[];
    let bends=0,length=0,crossings=0,overlap=0;
    for(const e of edges) {
      let prev;
      for(let i=1;i<e.points.length;i++) {
        const a=e.points[i-1],b=e.points[i],axis=+(a[0]===b[0]);
        const lo=Math.min(a[axis],b[axis]),hi=Math.max(a[axis],b[axis]);
        if(hi-lo<1e-6)continue;
        length+=hi-lo;
        if(prev && prev.axis===axis) {
          prev.lo=Math.min(prev.lo,lo);prev.hi=Math.max(prev.hi,hi);
        } else {
          if(prev)bends++;
          prev={axis,lo,hi,pos:a[1-axis],e};
          runs.push(prev);
        }
      }
    }
    for(let i=0;i<runs.length;i++) {
      const a=runs[i];
      for(let j=0;j<i;j++) {
        const b=runs[j];
        if(a.e===b.e)continue;
        if(a.axis===b.axis) {
          if(Math.abs(a.pos-b.pos)<1e-6)overlap+=Math.max(0,Math.min(a.hi,b.hi)-Math.max(a.lo,b.lo));
        } else if(a.pos>b.lo+1e-6 && a.pos<b.hi-1e-6 && b.pos>a.lo+1e-6 && b.pos<a.hi-1e-6)crossings++;
      }
    }
    return {crossings,overlap,bends,length,
      score:crossings*80+overlap*1000+bends*5+length*.12+(root.w+root.h)*.4};
  }

  function channels(root,nodes,edges) {
    if(nodes.length>100 || edges.length>160 || edges.some(e=>e.twoWay || e.lh>4 && e.lw))return false;
    // Keep the original layout as a candidate. Geometry is committed only
    // after the winner is known, without cloning or measuring the SVG again.
    let winner;
    const variants=nodes.length<=60 && edges.length<=90 && !edges.some(e=>e.lw)?5:1;
    for(let mode=0;mode<variants;mode++) {
      const copies=nodes.map(({pw,ph,diamond})=>({pw,ph,diamond}));
      const map=new Map(nodes.map((n,i)=>[n,copies[i]]));
      const paths=edges.map(e=>({a:map.get(e.a),b:map.get(e.b),lw:e.lw}));
      const frame={};
      if(!candidate(frame,copies,paths,mode))break;
      // Bound pairwise work on unusually dense, deep DAGs.
      const compare=variants>1 && frame.complex && !frame.loop &&
        paths.reduce((sum,e)=>sum+e.points.length,0)<=1500;
      const score=compare?quality(frame,paths).score:0;
      if(!winner || score<winner.score-1e-6)winner={frame,copies,paths,score,mode};
      if(!compare)break;
    }
    if(!winner)return false;
    Object.assign(root,winner.frame,{mode:winner.mode});
    nodes.forEach((n,i)=>Object.assign(n,winner.copies[i]));
    edges.forEach((e,i)=>{
      e.points=winner.paths[i].points;
      if(e.lw)e.labelPos=winner.paths[i].labelPos;
    });
    return true;
  }

  // 0 keeps the original geometry. 1 and 2 relax single ports or all
  // ports. 3 and 4 align virtual columns from opposite ends of a link.
  function candidate(root,nodes,edges,mode) {
    const map=new Map(nodes.map(n=>[n,{node:n,w:n.pw,h:n.ph,ins:[],outs:[],rank:0}]));
    const items=[...map.values()];
    const lines=edges.map(edge=>({edge,a:map.get(edge.a),b:map.get(edge.b),points:[]}));
    for(const l of lines){l.a.outs.push(l);l.b.ins.push(l);}
    if(items.some(n=>!n.ins.length && !n.outs.length))return false;

    // Peel both ends to find the cycle. Put a split (or the step preceding
    // a decision) at its entrance, and draw the original return on the left.
    const loop=new Set(items);
    for(let changed=true;changed;) {
      changed=false;
      for(const n of loop)if(!n.ins.some(l=>loop.has(l.a)) || !n.outs.some(l=>loop.has(l.b))) {
        loop.delete(n);changed=true;
      }
    }
    let back;
    if(loop.size) {
      const cycle=lines.filter(l=>loop.has(l.a)&&loop.has(l.b));

      const decision=cycle.find(l=>l.b.node.diamond);
      const head=decision?.a || [...loop].sort((a,b)=>b.outs.length-a.outs.length)[0];
      back=cycle.find(l=>l.b===head);
      if(!back || back.edge.lw)return false;
    }
    const todo=new Set(items);
    while(todo.size) {
      const n=[...todo].find(n=>n.ins.every(l=>l===back || !todo.has(l.a)));
      if(!n)return false;
      todo.delete(n);
      for(const l of n.outs)if(l!==back)l.b.rank=Math.max(l.b.rank,n.rank+1);
    }
    const rows=Array.from({length:1+Math.max(...items.map(n=>n.rank))},()=>[]);
    for(const n of items) {
      const next=n.outs.filter(l=>l!==back);
      if(!n.ins.length && next.length)n.rank=Math.min(...next.map(l=>l.b.rank))-1;
      // Short independent paths into a join can end alongside the longer one.
      if(n.ins.length===1 && next.length===1 && n.ins[0].a.outs.length>=3 &&
          next[0].b.ins.length>1 && next[0].b.rank===n.rank+2)n.rank++;
      rows[n.rank].push(n);
      n.up=[];n.down=[];
    }
    for(const l of lines)if(l!==back) {
      let p=l.a;
      for(let i=p.rank+1;i<=l.b.rank;i++) {
        const q=i===l.b.rank?l.b:{w:0,h:0,rank:i,up:[],down:[]};
        if(q!==l.b)rows[i].push(q);
        const seg={p,q,l};
        p.down.push(seg);q.up.push(seg);p=q;
      }
    }
    // Keep siblings in source order and move related branches together.
    const mean=a=>a.reduce((x,y)=>x+y,0)/a.length;
    for(const row of rows) {
      if(!row.length)return false;
      for(const n of row) {
        n.key=n.up.length?mean(n.up.map(s=>s.p.order+s.p.down.indexOf(s)/(s.p.down.length+1))):Infinity;
        if(!n.up.length && n.down.length===1) {
          const join=n.down[0].q;
          if(join.up.some(s=>s.p.down.length>1) || loop.has(join))n.key=-1;
        }
      }
      row.sort((a,b)=>a.key-b.key);
      row.forEach((n,i)=>n.order=i);
    }
    for(let pass=0;pass<4;pass++) {
      const down=pass%2===1;
      for(const row of down?rows:[...rows].reverse()) {
        if(row.some(n=>!n.up.length && n.rank>0))continue;
        for(const n of row) {
          const adjacent=down?n.up:n.down;
          n.key=adjacent.length?mean(adjacent.map(s=>(down?s.p:s.q).order)):n.order;
        }
        row.sort((a,b)=>a.key-b.key);
        row.forEach((n,i)=>n.order=i);
      }
    }
    // Keep wide subtrees at the outside of a fan. A long link carries the
    // ordering of its originating column through each intermediate rank.
    for(const row of rows) {
      const key=n=>{
        if(!n.up.length)return n.order;
        return mean(n.up.map(s=>s.p.order));
      };
      if(row.every(n=>n.up.length))row.sort((a,b)=>{
        const delta=key(a)-key(b);
        if(delta || a.up[0].p!==b.up[0].p)return delta;
        const parent=a.up[0].p;
        if(parent.down.length>=4 && parent.up[0]?.p.down.length>=2) {
          const downstream=n=>n.down.some(s=>s.q.down.some(t=>t.q.up.length>2));
          if(parent.up[0].p.down.length<4)return Number(downstream(a))-Number(downstream(b));
          const length=n=>!downstream(n) && n.down.length===1 && n.down[0].q.down.length===1?1:0;
          return length(a)-length(b)||parent.down.indexOf(a.up[0])-parent.down.indexOf(b.up[0]);
        }
        if(Math.max(a.down.length,b.down.length)>=4)return a.down.length-b.down.length;
        return 0;
      });
      row.forEach((n,i)=>n.order=i);
    }
    for(const row of rows)for(const n of row) {
      n.up.sort((a,b)=>a.p.order-b.p.order);
      n.down.sort((a,b)=>a.q.order-b.q.order);
      if(n.node)n.w=Math.max(n.w,14*(1+Math.max(n.up.length,n.down.length)));
    }
    function slot(n,list,s) {
      const extra=(back?.a===n && list===n.up || back?.b===n && list===n.down)?1:0;
      return n.w*((list.indexOf(s)+1+extra)/(list.length+1+extra)-.5);
    }
    const start=s=>s.p.x+slot(s.p,s.p.down,s);
    const end=s=>s.q.x+slot(s.q,s.q.up,s);
    const gap=34;
    // Lay out from the entry. Align the first incoming port with the
    // continuing column; a symmetric join uses its central port instead.
    for(const row of rows) {
      let right=-Infinity;
      for(const n of row) {
        let x=0;
        if(n.up.length) {
          const real=n.up.filter(s=>s.p.node);
          // At a final join continue the uninterrupted branch. When only
          // one real input remains, prefer it over pass-through columns.
          const chain=real.filter(s=>s.p.up.length===1 && s.p.up[0].p.node);
          let main=n.up[n.up.length===2?0:Math.floor(n.up.length/2)];
          if(n.up.length>=3 && real.length===1)main=real[0];
          if(loop.has(n) && n.up.some(s=>!loop.has(s.p)))main=n.up.find(s=>loop.has(s.p)) || main;
          if(n.up.length===2 && real.length===2 && chain.length===1 && !n.down.length)main=chain[0];
          x=start(main)-slot(n,n.up,main);
        } else if(n.down.length && n.order===0 && row.length>1) {
          const other=row.find(p=>p.up.length);
          if(other)x=start(other.up[0])-other.w/2-gap-n.w/2;
        }
        n.x=Math.max(x,right+n.w/2);
        right=n.x+n.w/2+gap;
      }
    }
    // Recenter earlier ranks over their chosen child, preserving separation.
    for(const row of [...rows].reverse()) {
      let left=Infinity;
      for(const n of [...row].reverse()) {
        if(n.down.length) {
          const fan=n.down.length>=4;
          const wide=fan && n.down.find(s=>s.q.down.length>=4);
          const branch=fan && n.down.find(s=>s.q.down.some(t=>t.q.down.length>=4));
          const terminal=fan && n.up[0]?.p.down.length>=4 && n.down.at(-1).q.down.length===1;
          const continuation=n.down.length===2 && n.down.find(s=>s.q.down.length && n.down.some(t=>!t.q.down.length));
          const track=n.down.find(s=>!s.q.node && s.l.b.up.length>=3);
          let s=n.down[0];
          if(terminal || back?.b===n || n.node?.diamond && back)s=n.down.at(-1);
          if(branch)s=n.down[1];
          s=continuation || track || wide || s;
          if((n.node?.diamond && back) || continuation || track || wide || branch || terminal || !n.up.length && n.down.length>1 || n.down.length===1 && s.q.up.length===1 || !n.node)
            n.x=end(s)-slot(n,n.down,s);
        }
        if(row.length===2 && n===row[0] && n.down.length===1 && !row[1].down.length) {
          const leaf=row[1];
          leaf.x=Math.max(leaf.x,n.x+n.w/2+gap+leaf.w/2);
          left=leaf.x-leaf.w/2-gap;
        }
        n.x=Math.min(n.x,left-n.w/2);left=n.x-n.w/2-gap;
      }
    }
    // Longest remaining path identifies a continuation at a split.
    // Sweep both ways within neighbour bounds. Virtual columns can move
    // along with their branch without passing through a box.
    root.loop=!!back;
    root.complex=items.some(n=>n.up.length>=3 || n.down.length>=4);
    if((mode===1 || mode===2) && root.complex && !back) {
      for(const row of rows.slice().reverse())for(const n of row)
        n.depth=1+Math.max(0,...n.down.map(s=>s.q.depth));
      for(let pass=0;pass<4;pass++) {
        const forward=pass%2===1;
        for(const row of forward?rows:rows.slice().reverse()) {
          for(const n of forward?row:row.slice().reverse()) {
            const links=forward?n.up:n.down;
            if(!links.length)continue;
            const target=s=>forward?start(s)-slot(n,n.up,s):end(s)-slot(n,n.down,s);
            const left=row[n.order-1],right=row[n.order+1];
            const lo=left?left.x+(left.w+n.w)/2+gap:-Infinity;
            const hi=right?right.x-(right.w+n.w)/2-gap:Infinity;
            let s=links[Math.floor((links.length-1)/2)];
            if(!forward)s=links.reduce((a,b)=>a.q.depth>=b.q.depth?a:b);
            if(mode===1 && links.length>1)continue;
            if(!forward && n.up.length===1 && n.up[0].p.down.length===1 && n.node)continue;
            if(forward && links.length>=3 && links.filter(l=>l.p.node).length===1)
              s=links.find(l=>l.p.node);
            n.x=Math.min(hi,Math.max(lo,target(s)));
          }
        }
      }
    }
    // Carry long links in stable columns from their source or destination.
    // At a join prefer a central port when it avoids dragging the trunk
    // across the drawing. Move independent sources with their neighbours.
    if(mode>=3 && root.complex && !back) {
      const move=(row,n,x)=>{
        const a=row[n.order-1],b=row[n.order+1];
        const lo=a?a.x+(a.w+n.w)/2+gap:-Infinity;
        const hi=b?b.x-(b.w+n.w)/2-gap:Infinity;
        n.x=Math.min(hi,Math.max(lo,x));
      };
      for(const row of rows) {
        for(const n of row) {
          if(!n.up.length)continue;
          if(!n.node && mode===3)move(row,n,start(n.up[0]));
          if(n.up.length===1 && n.up[0].p.down.length===1 && n.node) {
            const prev=row[n.order-1];
            if(prev && !prev.up.length)move(row,prev,start(n.up[0])-(n.w+prev.w)/2-gap);
            move(row,n,start(n.up[0]));
          }
          if(n.up.length>1) {
            const chain=n.up.filter(s=>s.p.node && s.p.up.length===1 && s.p.up[0].p.node);
            const s=n.up.length===2 && !n.down.length && chain.length===1?
              chain[0]:n.up[Math.floor((n.up.length-1)/2)];
            move(row,n,start(s)-slot(n,n.up,s));
          }
        }
      }
      for(const row of rows.slice().reverse())for(const n of row.slice().reverse()) {
        if(!n.node && mode===4)move(row,n,end(n.down[0]));
        if(n.node && n.down.length===2 && n.down.every(s=>s.q.node && s.q.up.length===1) &&
           n.down[0].q.down.length && n.down[1].q.down.length)
          move(row,n,end(n.down[0])-slot(n,n.down,n.down[0]));
        if(n.down.length===1 && n.down[0].q.up.length===1 && n.node)
          move(row,n,end(n.down[0]));
      }
    }
    const min=Math.min(...rows.flat().map(n=>n.x-n.w/2));
    const margin=back?42:12;
    for(const row of rows)for(const n of row)n.x+=margin-min;
    let y=13;
    for(const row of rows) {
      const h=Math.max(...row.map(n=>n.h));
      for(const n of row)n.y=y+h/2;
      const segments=row.flatMap(n=>n.down);
      const lanes=[];
      // A bend must stay behind an earlier overlapping span. Filling a
      // hole above it can force the same two edges to cross twice.
      const ordered=mode && root.complex && !back;
      const priority=s=>ordered?Math.sign(start(s)-end(s))*start(s):
        Math.abs(start(s)-end(s))*(s.p.down.length>1?-1:1);
      for(const s of segments.sort((a,b)=>priority(a)-priority(b))) {
        const lo=Math.min(start(s),end(s)),hi=Math.max(start(s),end(s));
        if(hi-lo<.01)continue;
        const clear=lane=>lane.every(([a,b])=>hi+6<a || lo>b+6);
        let k=lanes.length;
        if(ordered) {
          while(k && clear(lanes[k-1]))k--;
        } else {
          const free=lanes.findIndex(clear);
          if(free>=0)k=free;
        }
        if(k===lanes.length)lanes.push([]);
        lanes[k].push([lo,hi]);s.lane=k;
      }
      const captions=segments.filter(s=>s.l.edge.lw && s.q===s.l.b);
      const reserve=back && lanes.length && (row.includes(back.b) || row[0].rank===back.a.rank-1)?17:0;
      const top=y+h, clearance=reserve+17*(1+Math.max(1,lanes.length));
      for(const s of segments) {
        const x1=start(s),x2=end(s),turn=top+(back && row.includes(back.b)?reserve:0)+17*(1+(s.lane||0));
        s.l.points.push([x1,s.p.y+s.p.h/2],[x1,turn],[x2,turn]);
      }
      for(const s of captions)s.l.caption=[end(s),top+clearance+12];
      y=top+(segments.length?clearance+(captions.length?58:0):0);
    }
    const height=y+13;
    if(back) {
      const {a,b}=back;
      const x=a.x+a.w*(1/(a.up.length+2)-.5),z=b.x+b.w*(1/(b.down.length+2)-.5);
      const bottom=a.y-a.h/2,top=b.y+b.h/2;
      if(bottom-top<51)return false;
      back.points=[[x,bottom],[x,bottom-17],[12,bottom-17],[12,top+17],[z,top+17],[z,top+3]];
    }
    for(const l of lines) {
      if(l!==back)l.points.push([l.points.at(-1)[0],l.b.y-l.b.h/2-3]);
      if(l.caption && lines.some(k=>k!==l && k.caption && k.caption[1]===l.caption[1] &&
          Math.abs(k.caption[0]-l.caption[0])<(l.edge.lw+k.edge.lw)*5+5))return false;
    }
    // Do not cover another route with a caption. The obstacle router can
    // move it to a free segment if there is insufficient space here.
    for(const l of lines)if(l.caption) {
      const [x,y]=l.caption;
      for(const other of lines)if(other!==l) {
        const pts=other.points;
        for(let j=1;j<pts.length;j++) {
          const [a,b]=pts[j-1],[c,d]=pts[j];
          if(Math.min(a,c)<x+l.edge.lw*5 && Math.max(a,c)>x-l.edge.lw*5 &&
             Math.min(b,d)<y+12 && Math.max(b,d)>y-12)return false;
        }
      }
    }
    for(const n of items)Object.assign(n.node,{x:n.x/10,y:n.y/10,w:n.w/10,h:n.h/10});
    for(const l of lines) {
      l.edge.points=l.points.map(([x,y])=>[x/10,y/10]);
      if(l.caption)l.edge.labelPos=l.caption.map(v=>v/10);
    }
    root.w=(Math.max(...rows.flat().map(n=>n.x+n.w/2))+12)/10;
    root.h=height/10;
    root.channels=true;
    return true;
  }

  function compound(svg,links) {
    const nodes=[], groups=[], edges=[], root={children:[]}, ids=new Map();
    const even=px=>2*Math.ceil(px/20);
    const size=(el,name)=>Number(el?.getAttribute(name));
    const labels=[...svg.querySelectorAll('g.edgeLabel')];
    const ctx=document.createElement('canvas').getContext('2d');
    if(links.length>500 || !ctx || svg.querySelector('g.root g.root,.node a') || (labels.length && labels.length!==links.length))return false;
    ctx.font='600 12px "Segoe UI","Microsoft YaHei",sans-serif';
    for(const g of svg.querySelectorAll('g.cluster')) {
      const box=g.querySelector(':scope > rect'),label=g.querySelector('.cluster-label');
      const fo=label?.querySelector('foreignObject');
      if(!box||!fo||g.transform.baseVal.numberOfItems)return false;
      const left=size(box,'x'),top=size(box,'y'),width=size(box,'width'),height=size(box,'height');
      groups.push({g,box,label,left,top,width,height,cx:left+width/2,cy:top+height/2,
        titleW:even(size(fo,'width')+12),titleH:even(size(fo,'height')),children:[]});
    }
    for(const g of svg.querySelectorAll('g.node')) {
      const id=/^flowchart-(.+)-\d+$/.exec(g.id)?.[1];
      const box=g.querySelector(':scope > rect.basic,:scope > polygon');
      const label=g.querySelector(':scope > g.label'),fo=label?.querySelector('foreignObject');
      const span=fo?.querySelector('.nodeLabel'),matrix=g.transform.baseVal;
      if(!id||ids.has(id)||!box||!span||matrix.numberOfItems!==1||span.querySelector(':not(br)'))return false;
      const pos=matrix.getItem(0).matrix;
      const lines=[''];
      for(const part of span.childNodes) {
        if(part.localName==='br')lines.push('');
        else lines[lines.length-1]+=part.textContent;
      }
      const width=Math.max(...lines.map(s=>ctx.measureText(s).width));
      const diamond=box.localName==='polygon';
      if(diamond && (box.points.numberOfItems!==4 || !Array.from(box.points).every((p,i,pts)=>
        i%2?p.y===pts[1].y:p.x===pts[0].x)))return false;
      const n={g,box,label,fo,cx:pos.e,cy:pos.f,diamond,
        pw:Math.max(82,Math.min(228,Math.ceil(width))+60),
        ph:Math.max(51,22+lines.reduce((sum,s)=>sum+Math.max(1,Math.ceil(ctx.measureText(s).width/210)),0)*17),
        w:even(Math.max(90,width+48)),h:even(28+lines.length*17)};
      if(diamond)n.w=n.h=even(width+lines.length*17+48);
      nodes.push(n);ids.set(id,n);
    }
    let dx=0,dy=0;
    for(const [i,path] of links.entries()) {
      const end=p=>ids.get([...path.classList].find(c=>c.startsWith(p))?.slice(p.length));
      const a=end('LS-'),b=end('LE-'),label=labels[i];
      if(!a||!b||a===b)return false;
      const fo=label?.querySelector('foreignObject');
      const lw=size(fo,'width'),lh=size(fo,'height');
      if(label?.textContent.trim() && !lw)return false;
      edges.push({a,b,path,label,twoWay:path.hasAttribute('marker-start'),lw:lw?even(lw+8):0,lh:even(lh)});
      dx+=Math.sign(b.cx-a.cx);dy+=Math.sign(b.cy-a.cy);
    }
    // A single diagonal branch is ambiguous. Break ties using the native
    // extent, keeping long left-to-right chains horizontal.
    const horizontal=Math.abs(dx)>Math.abs(dy) || (dx!==0 && !groups.length && Math.abs(dx)===Math.abs(dy) &&
      Math.max(...nodes.map(n=>n.cx))-Math.min(...nodes.map(n=>n.cx)) >
      Math.max(...nodes.map(n=>n.cy))-Math.min(...nodes.map(n=>n.cy)));
    groups.sort((a,b)=>a.width*a.height-b.width*b.height);
    for(const n of [...nodes,...groups]) {
      const parent=groups.find(g=>g!==n && (!n.children || g.width*g.height>n.width*n.height) &&
        n.cx>=g.left && n.cx<=g.left+g.width && n.cy>=g.top && n.cy<=g.top+g.height);
      (parent||root).children.push(n);
      n.native=(horizontal?n.cy:n.cx)/10;
    }
    if(!nodes.length||nodes.length>600||groups.some(g=>!g.children.length))return false;
    if(groups.length || horizontal || dy<=0 || !channels(root,nodes,edges)) {
      arrange(root,edges,horizontal,(horizontal?dx:dy)<0);
      if(!route(root,nodes,groups,edges))return false;
    }

    // No SVG changes until every path and label has a valid placement.
    const move=(el,x,y)=>el.setAttribute('transform','translate('+x+','+y+')');
    function rect(el,x,y,width,height) {
      for(const [k,v] of Object.entries({x,y,width,height}))el.setAttribute(k,v);
    }
    for(const n of nodes) {
      move(n.g,n.x*10,n.y*10);
      const x=n.w*5,y=n.h*5;
      if(n.diamond && root.channels) {
        const condition=document.createElementNS(svg.namespaceURI,'rect');
        condition.setAttribute('class',n.box.getAttribute('class')||'basic');
        condition.setAttribute('data-codex-condition','true');
        rect(condition,-x,-y,x*2,y*2);
        n.box.replaceWith(condition);
      } else if(n.diamond) {
        n.box.removeAttribute('transform');
        n.box.setAttribute('points',[[0,-y],[x,0],[0,y],[-x,0]].join(' '));
      } else rect(n.box,-x,-y,x*2,y*2);
      move(n.label,-x,-y);
      rect(n.fo,0,0,x*2,y*2);
    }
    for(const g of groups) {
      const top=g.y*10-g.h*5;
      rect(g.box,g.x*10-g.w*5,top,g.w*10,g.h*10);
      move(g.label,g.x*10-size(g.label.querySelector('foreignObject'),'width')/2,top+10);
    }
    for(const e of edges) {
      const points=e.points.map(([x,y])=>[x*10,y*10]);
      e.path.setAttribute('d',rounded(points));
      if(e.labelPos) {
        move(e.label,e.labelPos[0]*10,e.labelPos[1]*10);
        if(e.anchor || (e.lh<=4 && !e.label.querySelector('br'))) {
          const pill=document.createElementNS(svg.namespaceURI,'rect');
          const w=e.lw*10, h=Math.max(24,e.lh*10-16);
          rect(pill,-w/2,-h/2,w,h);
          pill.setAttribute('rx',12);
          pill.setAttribute('class','codex-caption');
          e.label.classList.add('codex-pill');
          e.label.prepend(pill);
        }
      }
    }
    svg.setAttribute('viewBox',[0,0,root.w*10,root.h*10].join(' '));
    svg.style.maxWidth=root.w*10+'px';
    svg.setAttribute('data-codex-ranks',root.channels?'channels':root.stacked?'stacked':'compound');
    return true;
  }

  function polish(svg) {
    const paths=[...svg.querySelectorAll('path.flowchart-link')];
    if(!paths.length || !svg.isConnected || !getComputedStyle(svg).getPropertyValue('--codex-flow').trim()) return;
    if(paths.every(p=>processed.has(p)))return;
    if(!layered(svg,paths) && !compound(svg,paths)){
      for(const p of paths){
        const d=p.getAttribute('d')||'';
        if(!/^M[-\d.,L]+$/.test(d))continue;
        const pts=d.slice(1).split('L').map(pair=>pair.split(',').map(Number));
        if(pts.some(([x,y],i)=>!Number.isFinite(x+y)||(i && x!==pts[i-1][0] && y!==pts[i-1][1])))continue;
        const result=rounded(pts);
        if(result)p.setAttribute('d',result);
      }
    }
    for(const marker of svg.querySelectorAll('marker[id$="pointEnd"],marker[id$="pointStart"]')){
      const path=marker.querySelector('path');
      if(!path)continue;
      const end=marker.id.endsWith('pointEnd');
      for(const [name,value] of Object.entries({viewBox:'0 0 10 10',refX:end?9:1,refY:5,markerWidth:7,markerHeight:7,markerUnits:'userSpaceOnUse',orient:'auto'}))marker.setAttribute(name,value);
      path.setAttribute('d',end?'M4,1 L9,5 L4,9':'M6,1 L1,5 L6,9');
      path.setAttribute('data-codex-arrow','true');
    }
    paths.forEach(p=>processed.add(p));
  }
  const processed=new WeakSet(), queue=new Set();
  function enqueue(svg){
    if(!svg || !svg.closest('#write'))return;
    if(!queue.size) requestAnimationFrame(()=>{
      const batch=[...queue];queue.clear();
      for(const item of batch)polish(item);
    });
    queue.add(svg);
  }
  new MutationObserver(records=>{
    for(const record of records)for(const el of record.addedNodes){
      if(el.nodeType!==1)continue;
      if(el.ownerSVGElement)enqueue(el.ownerSVGElement);
      else if(el.matches('svg'))enqueue(el);
      else el.querySelectorAll('svg').forEach(enqueue);
    }
  }).observe(document.documentElement,{childList:true,subtree:true});
  window.addEventListener('load',()=>document.querySelectorAll('#write svg').forEach(enqueue));

  function diagram(target) {
    const svg = target.closest?.('svg');
    if (!svg || !svg.closest('#write')) return null;
    return svg.closest('[lang="mermaid"],.mermaid-svg') || svg.querySelector('.flowchart-link')
      ? svg : null;
  }

  // Freeze the active theme before leaving #write. Keep fragment references local.
  function snapshot(svg) {
    const copy = svg.cloneNode(true);
    const originals = [svg, ...svg.querySelectorAll('*')];
    const nodes = [copy, ...copy.querySelectorAll('*')];
    const props = ('color fill fill-opacity stroke stroke-width stroke-opacity stroke-dasharray stroke-dashoffset ' +
      'stroke-linejoin stroke-linecap opacity text-anchor dominant-baseline font-family font-size font-weight ' +
      'font-style letter-spacing line-height white-space text-align background-color border-radius display ' +
      'visibility rx ry overflow margin padding box-sizing marker-start marker-mid marker-end').split(' ');
    nodes.forEach((node, i) => {
      if (node.matches('script,style,iframe,object,embed,link,image,img,video,audio,animate,animateTransform,set')) {
        node.remove();
        return;
      }
      const css = getComputedStyle(originals[i]);
      for (const a of [...node.attributes]) {
        if (/^on/i.test(a.name) || /^(href|src|xlink:href)$/i.test(a.name) && !a.value.startsWith('#')) {
          node.removeAttribute(a.name);
        }
      }
      node.removeAttribute('style');
      for (const key of props) {
        const value = css.getPropertyValue(key).replace(/url\(["']?[^#)]*#([^"')]+)["']?\)/g,'url(#$1)');
        if (value && !/url\((?!#)/.test(value)) node.style.setProperty(key, value);
      }
      if (node.closest('marker') && css.transform !== 'none') {
        for (const key of ['transform','transform-origin','transform-box']) node.style.setProperty(key,css.getPropertyValue(key));
      }
      if (node.namespaceURI === 'http://www.w3.org/1999/xhtml') {
        for (const key of ['width','height','align-items','justify-content','vertical-align','word-break']) {
          node.style.setProperty(key,css.getPropertyValue(key));
        }
      }
    });
    return copy;
  }

  async function show(svg) {
    if (modal) return;
    const vb = svg.viewBox.baseVal;
    const w = vb.width || svg.clientWidth, h = vb.height || svg.clientHeight;
    if (!w || !h) return;
    const art = snapshot(svg);
    art.setAttribute('width', w);
    art.setAttribute('height', h);
    art.style.margin = '0';
    art.style.backgroundColor = getComputedStyle(document.body).backgroundColor;
    const xml = new XMLSerializer().serializeToString(art);
    const previous = document.activeElement;
    const host = document.createElement('dialog');
    host.setAttribute('aria-label','Mermaid 流程图查看器');
    host.style.cssText='position:fixed;inset:0;width:100vw;height:100vh;max-width:none;max-height:none;border:0;margin:0;padding:0;overflow:hidden;background:var(--bg-color,#fff);color:var(--text-color,#222)';
    const root = document.createElement('div');
    host.appendChild(root);
    const shadow = root.attachShadow({mode:'closed'});
    shadow.innerHTML = `<style>
      :host{display:flex;flex-direction:column;height:100vh;font:14px "Segoe UI","Microsoft YaHei",sans-serif}
      header{display:flex;align-items:center;justify-content:center;gap:6px;flex-wrap:wrap;padding:10px;border-bottom:1px solid #8884}
      button,a{border:0;border-radius:7px;padding:7px 12px;background:var(--panel,#eee);color:inherit;cursor:pointer;text-decoration:none;font:inherit}
      button:hover,a:hover{background:var(--blue,#e5f2ff);color:var(--blue-ink,#155da4)}
      output{min-width:60px;text-align:center;font-variant-numeric:tabular-nums}
      main{position:relative;overflow:hidden;flex:1;cursor:grab;touch-action:none;user-select:none}
      main:active{cursor:grabbing} svg{position:absolute;top:0;left:0;transform-origin:0 0;pointer-events:none}
      small{font-size:12px;opacity:.76;text-align:center;padding:7px}
    </style><header>
      <button id="fit">适应窗口</button><button id="real">1:1</button>
      <button id="minus" aria-label="缩小">−</button><output></output><button id="plus" aria-label="放大">＋</button>
      <a download="Mermaid.svg">导出 SVG</a><button id="close">关闭 · Esc</button>
    </header><main></main><small>滚轮缩放 · 左键拖动 · 双击恢复全图</small>`;
    const find = key => shadow.querySelector(key);
    const canvas = find('main');
    canvas.appendChild(art);
    const url = URL.createObjectURL(new Blob([xml],{type:'image/svg+xml;charset=utf-8'}));
    find('a').href = url;
    document.body.appendChild(host);
    modal = host;
    const ownScreen = !document.fullscreenElement && document.fullscreenEnabled;
    if (ownScreen) await document.documentElement.requestFullscreen().catch(()=>{ /* window-sized fallback */ });
    host.showModal();
    const screenChanged=()=>{if (!document.fullscreenElement && host.open)host.close();};
    if (ownScreen) document.addEventListener('fullscreenchange',screenChanged);
    let scale, x, y, drag, fitted;
    function draw() {
      art.style.transform = `translate(${x}px,${y}px) scale(${scale})`;
      find('output').textContent = (scale*100).toFixed(scale<.1?1:0)+'%';
    }
    function fit() {
      const width=canvas.clientWidth, height=canvas.clientHeight;
      scale=Math.min(1,Math.max(1,width-32)/w,Math.max(1,height-32)/h);
      x=(width-w*scale)/2; y=(height-h*scale)/2; fitted=true; draw();
    }
    // The point under the cursor must stay fixed while zooming.
    function zoom(s, px=canvas.clientWidth/2, py=canvas.clientHeight/2) {
      s=Math.min(16,Math.max(Math.min(.01,scale),s));
      x=px-(px-x)*s/scale; y=py-(py-y)*s/scale; scale=s; fitted=false; draw();
    }
    canvas.onwheel = e => {
      e.preventDefault(); e.stopPropagation();
      const rect=canvas.getBoundingClientRect();
      zoom(scale*Math.exp(-Math.sign(e.deltaY)*.19),e.clientX-rect.left,e.clientY-rect.top);
    };
    canvas.onpointerdown = e => {
      if (e.button!==0) return;
      canvas.setPointerCapture(e.pointerId);
      drag={dx:e.clientX-x,dy:e.clientY-y};
    };
    canvas.onpointermove = e => {
      if (!drag) return;
      x=e.clientX-drag.dx; y=e.clientY-drag.dy; fitted=false; draw();
    };
    canvas.onlostpointercapture = () => {drag=null;};
    canvas.ondblclick = fit;
    find('#fit').onclick=fit;
    find('#real').onclick=()=>zoom(1);
    find('#minus').onclick=()=>zoom(scale/1.25);
    find('#plus').onclick=()=>zoom(scale*1.25);
    find('#close').onclick=()=>host.close();
    const resize=()=>{if(fitted)fit();};
    window.addEventListener('resize',resize);
    host.onclose=()=>{
      window.removeEventListener('resize',resize);
      document.removeEventListener('fullscreenchange',screenChanged);
      if (ownScreen && document.fullscreenElement===document.documentElement) document.exitFullscreen();
      host.remove(); modal=null;
      setTimeout(()=>URL.revokeObjectURL(url),30000);
      previous?.focus?.({preventScroll:true});
    };
    fit();
  }

  window.addEventListener('keydown',e=>{
    if (!modal) return;
    if(e.key==='Escape' && modal.open){e.preventDefault();modal.close();}
    e.stopImmediatePropagation();
  },true);
  // Delay only preview clicks so the first press of a double click does
  // not expand Typora's source editor or shift the viewport.
  let pending;
  function cancelClick(){
    if (pending) clearTimeout(pending.timer);
    pending=null;
  }
  for (const type of ['mousedown','mouseup','click','dblclick']) {
    window.addEventListener(type,e=>{
      if (!e.isTrusted || modal || e.button!==0) return;
      const svg=diagram(e.target);
      if(!svg || e.target.closest('a') || e.ctrlKey || e.altKey || e.shiftKey) {
        if(type==='mousedown') cancelClick();
        return;
      }
      e.preventDefault();
      e.stopImmediatePropagation();
      if(type!=='click')return;
      if (pending && pending.svg===svg && Math.hypot(e.clientX-pending.x,e.clientY-pending.y)<7) {
        cancelClick();
        show(svg);
        return;
      }
      cancelClick();
      const target=e.target;
      const timer=setTimeout(()=>{
        pending=null;
        if(!target.isConnected || modal)return;
        for(const name of ['mousedown','mouseup','click']) {
          target.dispatchEvent(new MouseEvent(name,{bubbles:true,cancelable:true,view:window,
            clientX:e.clientX,clientY:e.clientY,detail:1,buttons:name==='mousedown'?1:0}));
        }
      },400);
      pending={timer,svg,x:e.clientX,y:e.clientY};
    },true);
  }
})();
