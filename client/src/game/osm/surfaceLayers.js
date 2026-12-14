// Separate the converter's coplanar surface layers in actual world geometry.
// Collision is built afterwards from these exact vertices.
export function stabilizeStreetLayers(root){
 let surfaces=0,markings=0;
 root.traverse(o=>{if(!o.isMesh)return;const surface=o.name.startsWith('SurfaceArea'),road=o.name.startsWith('Road');if(!surface&&!road)return;
  // GLTF primitives may share buffers: never mutate another object's geometry.
  o.geometry=o.geometry.clone();const p=o.geometry.attributes.position,c=o.geometry.attributes.color;
  for(let i=0;i<p.count;i++){
   const y=p.getY(i);if(surface&&Math.abs(y)<.001){p.setY(i,-.025);surfaces++;}
   else if(road&&Math.abs(y)<.001&&c&&Math.min(c.getX(i),c.getY(i),c.getZ(i))>.65){p.setY(i,.006);markings++;}
  }
  p.needsUpdate=true;o.geometry.computeBoundingBox();o.geometry.computeBoundingSphere();
 });return {surfaceVertices:surfaces,markingVertices:markings};
}
