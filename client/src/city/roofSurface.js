import * as THREE from 'three';
// Static, spatially indexed upward-facing triangles from the visible landmark.
// Queries touch only triangles beneath the feet, not the full render mesh.
export function buildRoofSurface(root) {
  const cells=new Map(),size=8,a=new THREE.Vector3(),b=new THREE.Vector3(),c=new THREE.Vector3();
  root.updateWorldMatrix(true,true);
  root.traverse(mesh=>{
    if(!mesh.isMesh||!mesh.visible)return;
    const pos=mesh.geometry.attributes.position,index=mesh.geometry.index;if(!pos)return;
    const count=index?index.count:pos.count;
    for(let i=0;i+2<count;i+=3){
      a.fromBufferAttribute(pos,index?index.getX(i):i).applyMatrix4(mesh.matrixWorld);
      b.fromBufferAttribute(pos,index?index.getX(i+1):i+1).applyMatrix4(mesh.matrixWorld);
      c.fromBufferAttribute(pos,index?index.getX(i+2):i+2).applyMatrix4(mesh.matrixWorld);
      const ux=b.x-a.x,uy=b.y-a.y,uz=b.z-a.z,vx=c.x-a.x,vy=c.y-a.y,vz=c.z-a.z;
      const ny=uz*vx-ux*vz,nx=uy*vz-uz*vy,nz=ux*vy-uy*vx;
      if(ny<=0||ny/Math.hypot(nx,ny,nz)<.5)continue;
      const t={ax:a.x,az:a.z,ay:a.y,ux,uz,uy,vx,vz,vy,det:ux*vz-uz*vx};
      for(let x=Math.floor(Math.min(a.x,b.x,c.x)/size);x<=Math.floor(Math.max(a.x,b.x,c.x)/size);x++)
      for(let z=Math.floor(Math.min(a.z,b.z,c.z)/size);z<=Math.floor(Math.max(a.z,b.z,c.z)/size);z++){
        const key=`${x}_${z}`;let list=cells.get(key);if(!list)cells.set(key,list=[]);list.push(t);
      }
    }
  });
  return {heightAt(x,z,ceiling,maxDrop=Infinity){
    let best=null;
    for(const t of cells.get(`${Math.floor(x/size)}_${Math.floor(z/size)}`)||[]){
      const dx=x-t.ax,dz=z-t.az,u=(dx*t.vz-dz*t.vx)/t.det,v=(t.ux*dz-t.uz*dx)/t.det;
      if(u< -1e-6||v< -1e-6||u+v>1+1e-6)continue;
      const y=t.ay+u*t.uy+v*t.vy;
      if(y<=ceiling&&y>=ceiling-maxDrop&&(best===null||y>best))best=y;
    }
    return best;
  }};
}
