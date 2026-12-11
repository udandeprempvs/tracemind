import {test} from 'node:test';
import assert from 'node:assert/strict';
import {edgeGeometry,fitCamera,layoutGraph,neighbors,shortestPath,zoomCamera,type GraphNode} from '../src/dashboard/graph-model.js';
const nodes:GraphNode[]=['a','b','c','d','isolated'].map((id,i)=>({id,type:i%2?'Task':'Session',data:{}}));
const edges=[{id:'ab',from:'a',to:'b',relationship:'HAS_TASK'},{id:'bc',from:'b',to:'c',relationship:'RETRIEVED'},{id:'cd',from:'c',to:'d',relationship:'DERIVED_FROM'},{id:'ca',from:'c',to:'a',relationship:'DERIVED_FROM'}];
test('cursor-anchored zoom preserves the point under the cursor after pan and repeated zoom',()=>{
 let camera={x:-240,y:180,w:1800,h:900};const anchor={x:760,y:390},rx=(anchor.x-camera.x)/camera.w,ry=(anchor.y-camera.y)/camera.h;
 for(const factor of [.8,.8,1.25,1.25]){camera=zoomCamera(camera,anchor,factor);assert.ok(Math.abs((anchor.x-camera.x)/camera.w-rx)<1e-10);assert.ok(Math.abs((anchor.y-camera.y)/camera.h-ry)<1e-10);assert.equal(camera.w/camera.h,2);}
 const minimum=zoomCamera(camera,anchor,1e-6);assert.equal(minimum.w,100);assert.ok(Number.isFinite(minimum.x));
});
test('neighborhood expansion respects stored direction and relationship type',()=>{
 assert.deepEqual(neighbors(['b'],edges,'outgoing'),['c']);
 assert.deepEqual(neighbors(['b'],edges,'incoming'),['a']);
 assert.deepEqual(neighbors(['b'],edges,'both','RETRIEVED'),['c']);
 assert.deepEqual(neighbors(['isolated'],edges),[]);
});
test('path exploration finds the shortest valid path and does not invent a connection',()=>{
 assert.deepEqual(shortestPath('a','d',edges,'outgoing'),{nodes:['a','b','c','d'],edges:['ab','bc','cd']});
 assert.deepEqual(shortestPath('a','c',edges,'both'),{nodes:['a','c'],edges:['ca']});
 assert.equal(shortestPath('d','a',edges,'outgoing'),null);
 assert.equal(shortestPath('a','d',edges,'both','HAS_TASK'),null);
 assert.equal(shortestPath('a','isolated',edges),null);
});
test('layouts preserve pinned coordinates and fit disconnected nodes on wide and narrow canvases',()=>{
 for(const mode of ['force','circle','type']){
  const p=layoutGraph(nodes,edges,mode,{b:{x:123,y:-75}});assert.deepEqual(p.b,{x:123,y:-75});
  for(const n of nodes){assert.ok(Number.isFinite(p[n.id]!.x));assert.ok(Number.isFinite(p[n.id]!.y));}
  for(const aspect of [.45,2.5]){const camera=fitCamera(Object.values(p),aspect);assert.ok(Math.abs(camera.w/camera.h-aspect)<1e-10);for(const point of Object.values(p)){assert.ok(point.x>=camera.x&&point.x<=camera.x+camera.w);assert.ok(point.y>=camera.y&&point.y<=camera.y+camera.h);}}
 }
 assert.ok(fitCamera([],1).w>0);
});
test('parallel relationships and self-loops have distinct finite geometry',()=>{
 const a={x:0,y:0},b={x:200,y:100},one=edgeGeometry(a,b,-35),two=edgeGeometry(a,b,35),loop=edgeGeometry(a,a);
 assert.notEqual(one.path,two.path);assert.match(loop.path,/ C /);
 for(const g of [one,two,loop]){assert.ok(!g.path.includes('NaN'));assert.ok(Number.isFinite(g.x)&&Number.isFinite(g.y));}
});
