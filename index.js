import * as THREE from "three";
import { getBody, getMouseBall } from "./getBodies.js?v=2";
import RAPIER from 'rapier';
import { UltraHDRLoader } from 'jsm/loaders/UltraHDRLoader.js';
import { FontLoader } from 'jsm/loaders/FontLoader.js';
import { TextGeometry } from 'jsm/geometries/TextGeometry.js';
import getLayer from "./getLayer.js?v=2";
const w = window.innerWidth;
const h = window.innerHeight;
const scene = new THREE.Scene();
// scene.backgroundBlurriness = 0.1;
const siteHeader = document.querySelector(".site-header");
if (!(siteHeader instanceof HTMLElement)) {
  throw new Error("The site header is missing.");
}
function updateHeaderScrollState() {
  siteHeader.classList.toggle("is-scrolled", window.scrollY > 24);
}
updateHeaderScrollState();

const camera = new THREE.PerspectiveCamera(75, w / h, 0.1, 1000);
camera.position.z = 5;
const initialCameraYOffset = 1;
function updateCameraScrollOffset() {
  const scrollProgress = THREE.MathUtils.clamp(
    window.scrollY / window.innerHeight,
    0,
    1
  );
  camera.position.y = initialCameraYOffset * (1 - scrollProgress);
}
updateCameraScrollOffset();

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.setSize(w, h);
renderer.setClearColor(0x000000, 0);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.outputColorSpace = THREE.SRGBColorSpace;
document.body.appendChild(renderer.domElement);

const hdrLoader = new UltraHDRLoader();
hdrLoader.load('envs/san_giuseppe_bridge_2k.jpg', (hdr) => {
  hdr.mapping = THREE.EquirectangularReflectionMapping;
  // scene.background = hdr;
  scene.environment = hdr;
});

await RAPIER.init();
const titleFont = await new FontLoader().loadAsync(
  "https://cdn.jsdelivr.net/npm/three@0.175/examples/fonts/helvetiker_bold.typeface.json"
);
const gravity = { x: 0.0, y: 0, z: 0.0 };
const world = new RAPIER.World(gravity);

const numBodies = 50;
const bodies = [];
for (let i = 0; i < numBodies; i++) {
  const body = getBody(RAPIER, world);
  bodies.push(body);
  scene.add(body.mesh);
}

const mouseBall = getMouseBall(RAPIER, world);
scene.add(mouseBall.mesh);

const hemiLight = new THREE.HemisphereLight(0xffb6d2, 0x7f3159);
hemiLight.intensity = 0.2;
scene.add(hemiLight);

// Sprites BG
const gradientBackground = getLayer({
  hue: 0.93,
  numSprites: 8,
  opacity: 0.2,
  radius: 10,
  size: 24,
  z: -10.5,
});
scene.add(gradientBackground);

const pointsGeo = new THREE.BufferGeometry();
const pointsMat = new THREE.PointsMaterial({ 
  size: 0.035, 
  vertexColors: true
});
const points = new THREE.Points(pointsGeo, pointsMat);
scene.add(points);

function renderDebugView() {
  const { vertices, colors } = world.debugRender();
  pointsGeo.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  pointsGeo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
}

// Mouse Interactivity
const raycaster = new THREE.Raycaster();
const pointerPos = new THREE.Vector2(0, 0);
const mousePos = new THREE.Vector3(0, 0, 0);
const bodyMeshes = bodies.map((body) => body.mesh);
const titleElement = document.querySelector(".hero h1");
if (!(titleElement instanceof HTMLElement)) {
  throw new Error("The hero heading is missing.");
}

const titleText = titleElement.textContent.trim();
const titleDepth = 1.1;
const titleGroup = new THREE.Group();
scene.add(titleGroup);
const titleLetters = [];
const titleMaterials = [
  new THREE.MeshPhysicalMaterial({
    color: 0x2d2a30,
    metalness: 0.08,
    roughness: 0.34,
    clearcoat: 0.25,
  }),
  new THREE.MeshPhysicalMaterial({
    color: 0xc94f83,
    metalness: 0.1,
    roughness: 0.28,
    clearcoat: 0.45,
  }),
];
const scrollCue = document.querySelector(".scroll-cue");
if (!(scrollCue instanceof HTMLAnchorElement)) {
  throw new Error("The hero scroll cue is missing.");
}
const scrollCueGroup = new THREE.Group();
const arrowMaterials = [
  new THREE.MeshPhysicalMaterial({
    color: 0xe6a0bd,
    metalness: 0,
    roughness: 0.08,
    transmission: 0.96,
    thickness: 0.5,
    ior: 1.45,
    clearcoat: 1,
    clearcoatRoughness: 0.04,
    attenuationColor: 0xd96e9f,
    attenuationDistance: 2,
  }),
  new THREE.MeshPhysicalMaterial({
    color: 0xfff0f5,
    metalness: 0,
    roughness: 0.04,
    transmission: 0.98,
    thickness: 0.5,
    ior: 1.45,
    clearcoat: 1,
    clearcoatRoughness: 0.025,
    attenuationColor: 0xd96e9f,
    attenuationDistance: 2,
  }),
];
const arrowShape = new THREE.Shape();
arrowShape.moveTo(-0.06, 0.22);
arrowShape.lineTo(0.06, 0.22);
arrowShape.lineTo(0.06, -0.05);
arrowShape.lineTo(0.18, -0.05);
arrowShape.lineTo(0, -0.25);
arrowShape.lineTo(-0.18, -0.05);
arrowShape.lineTo(-0.06, -0.05);
arrowShape.closePath();
const arrowGeometry = new THREE.ExtrudeGeometry(arrowShape, {
  depth: 0.11,
  bevelEnabled: true,
  bevelThickness: 0.025,
  bevelSize: 0.012,
  bevelSegments: 4,
});
arrowGeometry.center();
scrollCueGroup.add(new THREE.Mesh(arrowGeometry, arrowMaterials));
scene.add(scrollCueGroup);
const scrollCueDepth = 3.5;
const scrollCueBasePosition = new THREE.Vector3();
const scrollCuePlane = new THREE.Plane(
  new THREE.Vector3(0, 0, 1),
  -scrollCueDepth
);
const scrollCuePointerPosition = new THREE.Vector3();
const prefersReducedMotion = window.matchMedia(
  "(prefers-reduced-motion: reduce)"
);
const fontResolution = titleFont.data.resolution;
const titleGlyphs = [];
const titleLetterSpacing = 0.025;
const spaceGlyph = titleFont.data.glyphs[" "];
const spaceAdvance = spaceGlyph ? spaceGlyph.ha / fontResolution : 0.35;
let titleWidth = 0;

for (const character of titleText) {
  if (character === " ") {
    titleWidth += spaceAdvance;
    continue;
  }

  const glyph = titleFont.data.glyphs[character];
  if (!glyph) {
    throw new Error(`The 3D font does not include "${character}".`);
  }

  const geometry = new TextGeometry(character, {
    font: titleFont,
    size: 1,
    depth: 0.09,
    curveSegments: 8,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.008,
    bevelSegments: 3,
  });
  geometry.computeBoundingBox();

  const bounds = geometry.boundingBox;
  geometry.translate(
    -(bounds.min.x + bounds.max.x) / 2,
    -(bounds.min.y + bounds.max.y) / 2,
    -bounds.min.z
  );

  const advance = glyph.ha / fontResolution;
  titleGlyphs.push({ geometry, offset: titleWidth, advance });
  titleWidth += advance + titleLetterSpacing;
}

titleWidth -= titleLetterSpacing;
for (const glyph of titleGlyphs) {
  const mesh = new THREE.Mesh(glyph.geometry, titleMaterials);
  mesh.position.x = glyph.offset + glyph.advance / 2 - titleWidth / 2;
  titleGroup.add(mesh);
  titleLetters.push({ mesh, basePosition: mesh.position.clone() });
}
titleElement.classList.add("three-title-rendered");

function updateTitleLayout() {
  const range = document.createRange();
  range.selectNodeContents(titleElement);
  const textBounds = range.getBoundingClientRect();
  const fontSize = parseFloat(window.getComputedStyle(titleElement).fontSize);
  const distance = camera.position.z - titleDepth;
  const visibleHeight =
    2 * distance * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  const worldPerPixel = visibleHeight / window.innerHeight;
  const ndcX = (textBounds.left + textBounds.width / 2) / window.innerWidth * 2 - 1;
  const ndcY = 1 - (textBounds.top + textBounds.height / 2) / window.innerHeight * 2;

  titleGroup.scale.set(
    (textBounds.width * worldPerPixel) / titleWidth,
    fontSize * worldPerPixel,
    fontSize * worldPerPixel
  );
  titleGroup.position.set(
    ndcX * visibleHeight * camera.aspect / 2,
    camera.position.y + ndcY * visibleHeight / 2,
    titleDepth
  );
}

function updateScrollCueLayout() {
  const cueBounds = scrollCue.getBoundingClientRect();
  const distance = camera.position.z - scrollCueDepth;
  const visibleHeight =
    2 * distance * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  const worldPerPixel = visibleHeight / window.innerHeight;
  const ndcX = (cueBounds.left + cueBounds.width / 2) / window.innerWidth * 2 - 1;
  const ndcY = 1 - (cueBounds.top + cueBounds.height / 2) / window.innerHeight * 2;
  const cueHeight = cueBounds.height * worldPerPixel;

  scrollCueGroup.scale.setScalar((cueHeight / 0.5) * 1.6);
  scrollCueGroup.position.set(
    ndcX * visibleHeight * camera.aspect / 2,
    camera.position.y + ndcY * visibleHeight / 2,
    scrollCueDepth
  );
  scrollCueBasePosition.copy(scrollCueGroup.position);
}

updateTitleLayout();
updateScrollCueLayout();

function handleScroll() {
  updateCameraScrollOffset();
  updateTitleLayout();
  updateScrollCueLayout();
  updateHeaderScrollState();
}
window.addEventListener("scroll", handleScroll, { passive: true });

const mousePlaneGeo = new THREE.PlaneGeometry(48, 48, 48, 48);
const mousePlaneMat = new THREE.MeshBasicMaterial({
  wireframe: true,
  color: 0x00ff00,
  transparent: true,
  opacity: 0.0
});
const mousePlane = new THREE.Mesh(mousePlaneGeo, mousePlaneMat);
mousePlane.position.set(0, 0, 0.2);
scene.add(mousePlane);


window.addEventListener('mousemove', (evt) => {
  pointerPos.set(
    (evt.clientX / window.innerWidth) * 2 - 1,
    -(evt.clientY / window.innerHeight) * 2 + 1
  );
});

let cameraDirection = new THREE.Vector3();
function handleRaycast() {
  // orient the mouse plane to the camera
  camera.getWorldDirection(cameraDirection);
  cameraDirection.multiplyScalar(-1);
  mousePlane.lookAt(cameraDirection);

  raycaster.setFromCamera(pointerPos, camera);
  const bodyIntersections = raycaster.intersectObjects(bodyMeshes, false);
  if (bodyIntersections.length > 0) {
    mousePos
      .copy(bodyIntersections[0].point)
      .addScaledVector(raycaster.ray.direction, -0.1);
    return;
  }

  const intersects = raycaster.intersectObjects(
    [mousePlane],
    false
  );
  if (intersects.length > 0) {
    mousePos.copy(intersects[0].point);
  }
}

const titleWorldPosition = new THREE.Vector3();
function updateTitleInteraction() {
  titleGroup.updateMatrixWorld(true);

  for (const { mesh, basePosition } of titleLetters) {
    mesh.getWorldPosition(titleWorldPosition);
    const dx = titleWorldPosition.x - mousePos.x;
    const dy = titleWorldPosition.y - mousePos.y;
    const distance = Math.hypot(dx, dy);
    const influenceRadius = 1.05;
    const influence = THREE.MathUtils.smoothstep(
      influenceRadius - distance,
      0,
      influenceRadius
    );
    const directionX = distance > 0.001 ? dx / distance : 0;
    const directionY = distance > 0.001 ? dy / distance : 0;
    const targetX =
      basePosition.x +
      (directionX * influence * 0.065) / titleGroup.scale.x;
    const targetY =
      basePosition.y +
      (directionY * influence * 0.065) / titleGroup.scale.y;
    const targetZ =
      basePosition.z + (influence * 0.035) / titleGroup.scale.z;

    mesh.position.x += (targetX - mesh.position.x) * 0.18;
    mesh.position.y += (targetY - mesh.position.y) * 0.18;
    mesh.position.z += (targetZ - mesh.position.z) * 0.18;
    mesh.rotation.x +=
      (directionY * influence * 0.14 - mesh.rotation.x) * 0.16;
    mesh.rotation.y +=
      (-directionX * influence * 0.14 - mesh.rotation.y) * 0.16;
  }
}

function updateScrollCueInteraction() {
  raycaster.setFromCamera(pointerPos, camera);
  const pointerPosition = raycaster.ray.intersectPlane(
    scrollCuePlane,
    scrollCuePointerPosition
  );
  if (!pointerPosition) {
    return;
  }

  const dx = scrollCueBasePosition.x - pointerPosition.x;
  const dy = scrollCueBasePosition.y - pointerPosition.y;
  const distance = Math.hypot(dx, dy);
  const influenceRadius = 1.05;
  const influence = THREE.MathUtils.smoothstep(
    influenceRadius - distance,
    0,
    influenceRadius
  );
  const directionX = distance > 0.001 ? dx / distance : 0;
  const directionY = distance > 0.001 ? dy / distance : 0;
  const targetX = scrollCueBasePosition.x + directionX * influence * 0.065;
  const targetY = scrollCueBasePosition.y + directionY * influence * 0.065;
  const targetZ = scrollCueBasePosition.z + influence * 0.035;

  scrollCueGroup.position.x += (targetX - scrollCueGroup.position.x) * 0.18;
  scrollCueGroup.position.y += (targetY - scrollCueGroup.position.y) * 0.18;
  scrollCueGroup.position.z += (targetZ - scrollCueGroup.position.z) * 0.18;
  scrollCueGroup.rotation.x +=
    (directionY * influence * 0.14 - scrollCueGroup.rotation.x) * 0.16;
  scrollCueGroup.rotation.y +=
    (-directionX * influence * 0.14 - scrollCueGroup.rotation.y) * 0.16;
}

function animate() {
  requestAnimationFrame(animate);
  world.step();
  handleRaycast();
  mouseBall.update(mousePos);
  updateTitleInteraction();
  if (prefersReducedMotion.matches) {
    scrollCueGroup.position.copy(scrollCueBasePosition);
    scrollCueGroup.rotation.set(0, 0, 0);
  } else {
    updateScrollCueInteraction();
  }
  // renderDebugView();
  bodies.forEach(b => b.update());
  renderer.render(scene, camera);
}

animate();

function handleWindowResize () {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  updateCameraScrollOffset();
  updateTitleLayout();
  updateScrollCueLayout();
}
window.addEventListener('resize', handleWindowResize, false);

const photoCarousel = document.querySelector('.photo-carousel');

if (photoCarousel) {
  const carouselTrack = photoCarousel.querySelector('.carousel-track');
  const carouselSlides = Array.from(photoCarousel.querySelectorAll('.carousel-slide'));
  const previousButton = photoCarousel.querySelector('.carousel-arrow-prev');
  const nextButton = photoCarousel.querySelector('.carousel-arrow-next');
  let carouselIndex = 0;
  let carouselTimer;

  const showCarouselSlide = (index) => {
    carouselIndex = (index + carouselSlides.length) % carouselSlides.length;
    carouselTrack.style.transform = `translateX(-${carouselIndex * 100}%)`;
  };

  const restartCarouselTimer = () => {
    window.clearInterval(carouselTimer);
    carouselTimer = window.setInterval(() => {
      showCarouselSlide(carouselIndex + 1);
    }, 3000);
  };

  previousButton.addEventListener('click', () => {
    showCarouselSlide(carouselIndex - 1);
    restartCarouselTimer();
  });

  nextButton.addEventListener('click', () => {
    showCarouselSlide(carouselIndex + 1);
    restartCarouselTimer();
  });

  photoCarousel.addEventListener('mouseenter', () => window.clearInterval(carouselTimer));
  photoCarousel.addEventListener('mouseleave', restartCarouselTimer);
  photoCarousel.addEventListener('focusin', () => window.clearInterval(carouselTimer));
  photoCarousel.addEventListener('focusout', restartCarouselTimer);

  restartCarouselTimer();
}

