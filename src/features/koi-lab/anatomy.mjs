// Preserve source UVs and surface detail while shortening ornamental butterfly fins.
// Deform positions with smooth one-axis remaps, then transform vertex normals by Jacobian.
const smooth=(x)=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x)};
function map(v){
 let [x,y,z]=v,ax=Math.abs(x);
 // Broad rounded carp shoulders, shorten and round the long pectoral-fin extensions.
 const shoulder=.24+.018*smooth((z+.15)/.5);
 const excess=Math.max(0,ax-shoulder);
 x=Math.sign(x)*(Math.min(ax,shoulder)+excess*(.30+.11*Math.exp(-excess*9)));
 if(y>.27)y=.27+(y-.27)*.39;
 if(y<-.30)y=-.30+(y+.30)*.40;
 if(z<-.49){z=-.49+(z+.49)*.62;y*=1-.17*smooth((-z-.49)/.25);}
 return [x,y,z];
}
export function remodelKoi(geo){
 const p=geo.attributes.position,n=geo.attributes.normal;
 for(let i=0;i<p.count;i++){const v=[p.getX(i),p.getY(i),p.getZ(i)],q=map(v);p.setXYZ(i,...q);
  if(n){const h=.0005,dx=map([v[0]+h,v[1],v[2]])[0]-map([v[0]-h,v[1],v[2]])[0],dy=map([v[0],v[1]+h,v[2]])[1]-map([v[0],v[1]-h,v[2]])[1],dz=map([v[0],v[1],v[2]+h])[2]-map([v[0],v[1],v[2]-h])[2];let a=n.getX(i)/Math.max(.0002,dx),b=n.getY(i)/Math.max(.0002,dy),c=n.getZ(i)/Math.max(.0002,dz),l=Math.hypot(a,b,c)||1;n.setXYZ(i,a/l,b/l,c/l)}
 }
 p.needsUpdate=true;if(n)n.needsUpdate=true;geo.computeBoundingBox();geo.computeBoundingSphere();return geo;
}
