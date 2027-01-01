import * as T from 'three';
const TAU=2*Math.PI;
const V=(x,y,z)=>new T.Vector3(x,y,z);
function geometry(p,c,idx){const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('color',new T.Float32BufferAttribute(c,3));g.setIndex(idx);g.computeVertexNormals();return g}
function leafGeometry(){
  const pos=[],col=[],idx=[],rings=20,segs=96;const dark=new T.Color('#234c2e'),light=new T.Color('#699c3d'),vein=new T.Color('#91ae54');
  for(let j=0;j<=rings;j++)for(let i=0;i<=segs;i++){
    let r=Math.max(.002,j/rings),a=TAU*i/segs,edge=1+.055*Math.sin(7*a)+.035*Math.cos(11*a);
    const y=-.025+.14*r*r+.055*Math.sin(a*5+.8)*r*r+.017*Math.sin(a*11)*r**4,rad=r*edge;
    pos.push(Math.cos(a)*rad,y,Math.sin(a)*rad);
    let m=.44+.18*Math.sin(a*3.1+.1)+.16*Math.sin(r*9+Math.cos(a*11))-.18*r;
    let c=dark.clone().lerp(light,T.MathUtils.clamp(m,0,1));
    let primary=Math.exp(-Math.pow(Math.sin(a*8)*r*10,2))*.37;
    let secondary=Math.exp(-Math.pow(Math.sin(a*16+r*4)*r*16,2))*.13;
    c.lerp(vein,Math.min(.52,primary+secondary));col.push(c.r,c.g,c.b);
    if(j<rings&&i<segs){const k=j*(segs+1)+i;idx.push(k,k+1,k+segs+1,k+1,k+segs+2,k+segs+1);}
  }return geometry(pos,col,idx);
}
function petalGeometry(white){
  const p=[],c=[],ix=[],N=18,M=10;const root=new T.Color(white?'#f4e6bd':'#f5c9bf'),middle=new T.Color(white?'#fdf9e9':'#f2a6b4'),tip=new T.Color(white?'#f9f6df':'#c96c96');
  for(let i=0;i<=N;i++)for(let j=0;j<=M;j++){
    const u=i/N,v=j/M*2-1,w=Math.pow(Math.sin(Math.PI*u),.78)*.48,spread=u*.85;
    p.push(v*w,.10+u*.59+.34*u*u+.11*v*v*Math.sin(Math.PI*u),spread-.18*u*u*u);
    let color=root.clone().lerp(middle,Math.sin(u*Math.PI/2)).lerp(tip,Math.pow(u,3.5));
    color.multiplyScalar(.96+.04*Math.cos(v*13+u*8));c.push(color.r,color.g,color.b);
    if(i<N&&j<M){let k=i*(M+1)+j;ix.push(k,k+M+1,k+1,k+1,k+M+1,k+M+2)}
  }return geometry(p,c,ix)
}
export function addHueLotus(scene,pondX=3.8,pondZ=2.85){
  const leafMat=new T.MeshPhysicalMaterial({vertexColors:true,roughness:.48,clearcoat:.24,clearcoatRoughness:.38,side:T.DoubleSide,envMapIntensity:.48});
  const petals=[0,1].map(i=>new T.MeshPhysicalMaterial({vertexColors:true,roughness:.73,side:T.DoubleSide,envMapIntensity:.35,emissive:i?'#5b4033':'#4b2330',emissiveIntensity:.06}));
  const stemMat=new T.MeshStandardMaterial({color:'#718742',roughness:.78}),centerMat=new T.MeshStandardMaterial({color:'#e1b952',roughness:.75});
  const batches=[];const objects=[];let seed=6301;const r=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const leaf=leafGeometry(),petalGeo=[petalGeometry(false),petalGeometry(true)],stem=new T.CylinderGeometry(.013,.018,1,7),center=new T.SphereGeometry(1,14,8);
  const draw=(g,m,o)=>{let batch=batches.find(b=>b.g===g&&b.m===m);if(!batch){batch={g,m,all:[]};batches.push(batch)}o.updateMatrix();batch.all.push(o.matrix.clone())};
  const obj=(x,y,z,sx,sy,sz,rx=0,ry=0,rz=0)=>{const o=new T.Object3D();o.position.set(x,y,z);o.scale.set(sx,sy,sz);o.rotation.set(rx,ry,rz);return o};
  // The ornamental lotus is confined to four shoreline clusters, leaving the central swim zone clear.
  for(const angle of [.25,1.04,2.45,3.73,4.89,5.68]){
    for(let j=0;j<4;j++){const a=angle+(r()-.5)*.24,rr=.83+r()*.115,x=Math.cos(a)*pondX*rr,z=Math.sin(a)*pondZ*rr,h=.035+r()*.25,sz=.19+r()*.20;
      draw(leaf,leafMat,obj(x,h,z,sz,sz,sz,(r()-.5)*.29,r()*TAU,(r()-.5)*.28));draw(stem,stemMat,obj(x,(h-.20)/2,z,1,h+.20,1))}
    const a=angle+.10,x=Math.cos(a)*pondX*.86,z=Math.sin(a)*pondZ*.86,h=.30+r()*.18,white=r()>.65;
    draw(stem,stemMat,obj(x,(h-.2)/2,z,1,h+.2,1));
    for(let ring=0;ring<3;ring++){const n=ring===0?9:ring===1?7:5;for(let j=0;j<n;j++){
      let angle=TAU*j/n+ring*.43,sz=.16-ring*.027+r()*.01,o=obj(x,h+ring*.021,z,sz,sz,sz,.65-ring*.32,angle,0);
      o.rotation.order='YXZ';draw(petalGeo[white?1:0],petals[white?1:0],o);}}
    draw(center,centerMat,obj(x,h+.066,z,.041,.028,.041));
    for(let k=0;k<12;k++){let a=k*TAU/12;draw(center,centerMat,obj(x+Math.cos(a)*.044,h+.077,z+Math.sin(a)*.044,.006,.013,.006))}
  }
  for(const b of batches){const inst=new T.InstancedMesh(b.g,b.m,b.all.length);for(let i=0;i<b.all.length;i++)inst.setMatrixAt(i,b.all[i]);inst.instanceMatrix.needsUpdate=true;inst.computeBoundingSphere();inst.castShadow=true;inst.receiveShadow=true;scene.add(inst);objects.push(inst)}
  return objects;
}
