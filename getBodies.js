import * as THREE from "three";
import { GLTFLoader } from "jsm/loaders/GLTFLoader.js";
import { RoundedBoxGeometry } from "jsm/geometries/RoundedBoxGeometry.js";
const sceneMiddle = new THREE.Vector3(0, 0, 0);
const colorPallete = [
  0xffd6e7,
  0xffb6d2,
  0xff8fbd,
  0xf66fa8,
  0xe75480,
  0xc2185b,
];

 
// geos:
const geometries = [
  new THREE.SphereGeometry(0.65, 32, 32),
  new RoundedBoxGeometry(1.0, 1.0, 1.0, 2, 0.1),
  // new THREE.IcosahedronGeometry(1.0, 0),
  new THREE.TorusGeometry(0.65, 0.3, 16, 64),
  new THREE.TorusKnotGeometry(0.65, 0.25, 128, 32),
  new THREE.TetrahedronGeometry(1.0, 0),
  // new THREE.OctahedronGeometry(1.0, 0),
  // new THREE.DodecahedronGeometry(1.0),
];

const glbLoader = new GLTFLoader();
const glbPaths = ["gramaphone.glb", "mazda_mx5.glb", "hurdy-gurdy.glb", "uss_enterprise.glb"];

function getNormalizedModelGeometry(model) {
  model.updateMatrixWorld(true);

  const positions = [];
  const bounds = new THREE.Box3();
  model.traverse((child) => {
    if (!child.isMesh) return;

    const geometry = child.geometry.index
      ? child.geometry.toNonIndexed()
      : child.geometry;
    const position = geometry.attributes.position;
    const vertex = new THREE.Vector3();

    for (let i = 0; i < position.count; i += 1) {
      vertex.fromBufferAttribute(position, i).applyMatrix4(child.matrixWorld);
      positions.push(vertex.x, vertex.y, vertex.z);
      bounds.expandByPoint(vertex);
    }

    if (geometry !== child.geometry) geometry.dispose();
  });

  if (positions.length === 0) {
    throw new Error("GLTF model does not contain any mesh geometry.");
  }

  const center = bounds.getCenter(new THREE.Vector3());
  const dimensions = bounds.getSize(new THREE.Vector3());
  const maxDimension = Math.max(dimensions.x, dimensions.y, dimensions.z);
  if (maxDimension === 0) {
    throw new Error("GLTF model geometry has no size.");
  }

  const scale = 3 / maxDimension;
  for (let i = 0; i < positions.length; i += 3) {
    positions[i] = (positions[i] - center.x) * scale;
    positions[i + 1] = (positions[i + 1] - center.y) * scale;
    positions[i + 2] = (positions[i + 2] - center.z) * scale;
  }

  const normalizedGeometry = new THREE.BufferGeometry();
  normalizedGeometry.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(positions, 3)
  );
  normalizedGeometry.computeVertexNormals();
  return normalizedGeometry;
}

async function loadGLTFModels() {
  const promises = glbPaths.map((path) =>
    new Promise((resolve, reject) => {
      glbLoader.load(
        `glb/${path}`,
        (gltf) => {
          try {
            geometries.push(getNormalizedModelGeometry(gltf.scene));
            resolve();
          } catch (error) {
            reject(error);
          }
        },
        undefined,
        (error) => reject(error)
      );
    })
  );

  try {
    await Promise.all(promises);
    console.log("All GLTF models loaded successfully.");
  } catch (error) {
    console.error("Error loading GLTF models:", error);
  }
}

await loadGLTFModels();
function getGeometry(size) {
  const randomGeo = geometries[Math.floor(Math.random() * geometries.length)];
  const geo = randomGeo.clone();
  geo.scale(size, size, size);
  return geo;
}
    
function getBody(RAPIER, world) {
  const size = 0.5; // 0.1 + Math.random() * 0.25;
  const range = 12;
  const density = size * 1.0;
  let x = Math.random() * range - range * 0.5;
  let y = Math.random() * range - range * 0.5 + 3;
  let z = Math.random() * range - range * 0.5;
  
  let color = colorPallete[Math.floor(Math.random() * colorPallete.length)];
  const geometry = getGeometry(size);
  const prob = Math.random();
  const options = prob < 0.33 ? {
    color,
    // flatShading: true,
    metalness: 1,
    roughness: 0.1,
  } : prob < 0.66 ? {
    color,
    roughness: 0.1,
    transmission: 1.0,
    transparent: true,
    thickness: 3.0,
  } : {
    color,
    emissive: color,
    emissiveIntensity: 0.5,
    // wireframe: true,
    // flatShading: true,
    metalness: 0.0,
    roughness: 0.5,
  };
  const material = new THREE.MeshPhysicalMaterial(options);
  const mesh = new THREE.Mesh(geometry, material);

  // physics
  let rigidBodyDesc = RAPIER.RigidBodyDesc.dynamic()
    .setTranslation(x, y, z)
    // .setLinearDamping(1)
    // .setAngularDamping(1);
  let rigid = world.createRigidBody(rigidBodyDesc);
  let points = geometry.attributes.position.array;
  let colliderDesc = RAPIER.ColliderDesc.convexHull(points).setDensity(density);
  world.createCollider(colliderDesc, rigid);

  function update() {
    rigid.resetForces(true);
    let { x, y, z } = rigid.translation();
    let pos = new THREE.Vector3(x, y, z);
    let dir = pos.clone().sub(sceneMiddle).normalize();
    let q = rigid.rotation();
    let rote = new THREE.Quaternion(q.x, q.y, q.z, q.w);
    mesh.rotation.setFromQuaternion(rote);
    rigid.addForce(dir.multiplyScalar(-0.5), true);
    mesh.position.set(x, y, z);
  }
  return { mesh, rigid, update };
}

function getMouseBall(RAPIER, world) {
  const mouseSize = 0.25;
  const geometry = new THREE.IcosahedronGeometry(mouseSize, 8);
  const material = new THREE.MeshStandardMaterial({
    color: 0xff8fbd,
    emissive: 0x7f3159,
  });
  const mouseMesh = new THREE.Mesh(geometry, material);
  // RIGID BODY
  let bodyDesc = RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(0, 0, 0)
  let mouseRigid = world.createRigidBody(bodyDesc);
  let dynamicCollider = RAPIER.ColliderDesc.ball(mouseSize * 3.0);
  world.createCollider(dynamicCollider, mouseRigid);
  function update(mousePos) {
    mouseRigid.setTranslation({ x: mousePos.x, y: mousePos.y, z: mousePos.z });
    let { x, y, z } = mouseRigid.translation();
    mouseMesh.position.set(x, y, z);
  }
  return { mesh: mouseMesh, update };
}

export { getBody, getMouseBall };