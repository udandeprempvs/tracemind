export type Point={x:number;y:number};
export type Camera={x:number;y:number;w:number;h:number};
export type GraphNode={id:string;type:string;data:Record<string,any>;[key:string]:any};
export type GraphEdge={id?:string;from:string;to:string;relationship:string;[key:string]:any};
export type Direction='both'|'outgoing'|'incoming';
export function neighbors(ids:string[],edges:GraphEdge[],direction:Direction='both',relationship='') {
 const selected=new Set(ids),found=new Set<string>();
 for(const e of edges){if(relationship&&e.relationship!==relationship)continue;if(direction!=='incoming'&&selected.has(e.from))found.add(e.to);if(direction!=='outgoing'&&selected.has(e.to))found.add(e.from);}
 return [...found];
}
export function shortestPath(from:string,to:string,edges:GraphEdge[],direction:Direction='both',relationship='') {
 const previous=new Map<string,{node:string;edge:string}>(),seen=new Set([from]),queue=[from];
 for(let i=0;i<queue.length;i++){
  const id=queue[i]!;if(id===to)break;
  edges.forEach((e,index)=>{if(relationship&&e.relationship!==relationship)return;let next:string|undefined;if(e.from===id&&direction!=='incoming')next=e.to;else if(e.to===id&&direction!=='outgoing')next=e.from;if(next&&!seen.has(next)){seen.add(next);previous.set(next,{node:id,edge:e.id??`edge-${index}`});queue.push(next);}});
 }
 if(!seen.has(to))return null;
 const nodes=[to],pathEdges:string[]=[];let current=to;
 while(current!==from){const p=previous.get(current)!;nodes.unshift(p.node);pathEdges.unshift(p.edge);current=p.node;}
 return {nodes,edges:pathEdges};
}
// The anchor stays under the cursor, including when the canvas is already panned.
export function zoomCamera(camera:Camera,anchor:Point,factor:number):Camera {
 const w=Math.max(100,Math.min(20000,camera.w*factor)),ratio=w/camera.w;
 return {x:anchor.x-(anchor.x-camera.x)*ratio,y:anchor.y-(anchor.y-camera.y)*ratio,w,h:camera.h*ratio};
}
export function fitCamera(points:Point[],aspect=1.4,padding=90):Camera {
 if(!points.length)return {x:-300,y:-200,w:600,h:600/aspect};
 const left=Math.min(...points.map(p=>p.x))-padding,right=Math.max(...points.map(p=>p.x))+padding,top=Math.min(...points.map(p=>p.y))-padding,bottom=Math.max(...points.map(p=>p.y))+padding;
 const w=Math.max(300,right-left,(bottom-top)*aspect),h=w/aspect;
 return {x:(left+right-w)/2,y:(top+bottom-h)/2,w,h};
}
export function layoutGraph(nodes:GraphNode[],edges:GraphEdge[],mode='force',pinned:Record<string,Point>={}):Record<string,Point> {
 const positions:Record<string,Point>={};
 const ids=new Set(nodes.map(n=>n.id)),links=edges.filter(e=>ids.has(e.from)&&ids.has(e.to));
 const groups=[...new Set(nodes.map(n=>n.type))];
 nodes.forEach((n,i)=>{
  if(pinned[n.id]){positions[n.id]={...pinned[n.id]!};return;}
  const angle=i*2.399963,radius=90+Math.sqrt(i)*85;
  if(mode==='circle'){const a=i/Math.max(1,nodes.length)*Math.PI*2;positions[n.id]={x:Math.cos(a)*Math.max(170,nodes.length*20),y:Math.sin(a)*Math.max(170,nodes.length*20)};}
  else if(mode==='type'){const group=groups.indexOf(n.type),index=nodes.slice(0,i).filter(x=>x.type===n.type).length;positions[n.id]={x:group*240,y:index*115};}
  else positions[n.id]={x:Math.cos(angle)*radius,y:Math.sin(angle)*radius};
 });
 if(mode!=='force')return positions;
 for(let tick=0;tick<320;tick++){
  const forces:Record<string,Point>=Object.fromEntries(nodes.map(n=>[n.id,{x:0,y:0}]));
  for(let i=0;i<nodes.length;i++)for(let j=i+1;j<nodes.length;j++){
   const a=positions[nodes[i]!.id]!,b=positions[nodes[j]!.id]!,dx=a.x-b.x,dy=a.y-b.y,d=Math.max(1,Math.hypot(dx,dy));
   const f=18000/(d*d)+(d<105?(105-d)*.15:0),fx=dx/d*f,fy=dy/d*f;
   forces[nodes[i]!.id]!.x+=fx;forces[nodes[i]!.id]!.y+=fy;forces[nodes[j]!.id]!.x-=fx;forces[nodes[j]!.id]!.y-=fy;
  }
  for(const e of links){if(e.from===e.to)continue;const a=positions[e.from]!,b=positions[e.to]!,dx=b.x-a.x,dy=b.y-a.y,d=Math.max(1,Math.hypot(dx,dy)),f=(d-190)*.018;forces[e.from]!.x+=dx/d*f;forces[e.from]!.y+=dy/d*f;forces[e.to]!.x-=dx/d*f;forces[e.to]!.y-=dy/d*f;}
  for(const n of nodes){if(pinned[n.id])continue;const p=positions[n.id]!,f=forces[n.id]!;p.x+=Math.max(-12,Math.min(12,f.x-p.x*.001));p.y+=Math.max(-12,Math.min(12,f.y-p.y*.001));}
 }
 return positions;
}
export function edgeGeometry(a:Point,b:Point,offset=0) {
 if(a.x===b.x&&a.y===b.y)return {path:`M ${a.x-16} ${a.y-22} C ${a.x-100} ${a.y-130} ${a.x+100} ${a.y-130} ${a.x+16} ${a.y-22}`,x:a.x,y:a.y-102};
 const dx=b.x-a.x,dy=b.y-a.y,d=Math.max(1,Math.hypot(dx,dy)),cx=(a.x+b.x)/2-dy/d*offset,cy=(a.y+b.y)/2+dx/d*offset;
 const da=Math.max(1,Math.hypot(cx-a.x,cy-a.y)),db=Math.max(1,Math.hypot(cx-b.x,cy-b.y));
 return {path:`M ${a.x+(cx-a.x)/da*29} ${a.y+(cy-a.y)/da*29} Q ${cx} ${cy} ${b.x+(cx-b.x)/db*32} ${b.y+(cy-b.y)/db*32}`,x:(a.x+2*cx+b.x)/4,y:(a.y+2*cy+b.y)/4-6};
}
