import * as THREE from 'three';
export function createPigeon() {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const mat = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: .65, ...extra });
  const grey = mat('#8792a5'), dark = mat('#394357'), pale = mat('#b6c0cc'), neck = mat('#477d77', { metalness: .45 }), purple = mat('#77547b'), pink = mat('#d7898b'), orange = mat('#edab4c'), black = mat('#151d29');
  function ellipsoid(parent, material, position, scale) { const m = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 12), material); m.position.set(...position); m.scale.set(...scale); m.castShadow = true; parent.add(m); return m; }
  ellipsoid(body, grey, [0,.32,0], [.21,.23,.34]);
  ellipsoid(body, pale, [0,.31,-.19], [.18,.2,.18]);
  ellipsoid(body, purple, [0,.49,-.19], [.12,.16,.13]);
  ellipsoid(body, neck, [0,.56,-.22], [.115,.15,.12]);
  ellipsoid(body, grey, [0,.69,-.24], [.13,.13,.15]);
  ellipsoid(body, dark, [0,.67,-.405], [.045,.035,.085]);
  for (const side of [-1,1]) {
    ellipsoid(body, orange, [side*.12,.72,-.29], [.022,.029,.029]);
    ellipsoid(body, black, [side*.139,.722,-.3], [.01,.018,.018]);
    ellipsoid(body, pink, [side*.085,.075,-.025], [.018,.075,.018]);
    ellipsoid(body, pink, [side*.085,.018,-.08], [.055,.018,.085]);
  }
  ellipsoid(body, dark, [0,.22,.34], [.14,.035,.22]).rotation.x = -.2;
  const wings = [-1,1].map(side => {
    const pivot = new THREE.Group(); pivot.position.set(side*.15,.38,.02); body.add(pivot);
    ellipsoid(pivot, grey, [side*.18,-.04,.08], [.28,.045,.18]);
    for (let j=0;j<5;j++) ellipsoid(pivot, dark, [side*(.28+j*.035),-.045,.1+j*.025], [.15,.025,.04]);
    return { pivot, side };
  });
  root.userData.animate = (time, state, speed, bank) => {
    for (const {pivot,side} of wings) pivot.rotation.z = side * (state === 'grounded' ? -1.1 : state === 'flying' ? Math.sin(time*19)*.65 : -.08);
    body.rotation.z = THREE.MathUtils.lerp(body.rotation.z, bank * -.2, .12);
    body.position.y = state === 'grounded' ? Math.sin(time*16)*Math.min(speed,.025) : 0;
  };
  return root;
}
