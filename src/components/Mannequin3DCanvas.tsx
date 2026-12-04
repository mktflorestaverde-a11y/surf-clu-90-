import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { RectAreaLightUniformsLib } from 'three/examples/jsm/lights/RectAreaLightUniformsLib.js';
import type { Product } from '../types/store';
import {
  deriveGarmentVisualSpec,
  getCameraPreset,
  type KitCameraPreset,
  type KitSlotKey,
  type MannequinPose,
} from '../utils/kit3dLogic';
import {
  createTailoredNeckCollarGeometry,
  createTailoredShirtSleeveGeometry,
  createTailoredShirtTorsoGeometry,
  createTailoredShortsPelvisGeometry,
} from '../utils/kit3dGeometry';
import {
  createContactShadowTexture,
  createSharedSurfaceTextures,
  createStudioFloorTexture,
  paintSandalFootbedAlbedo,
  paintShirtAlbedo,
  paintShirtSleeveAlbedo,
  paintShortsAlbedo,
} from '../utils/kit3dTextures';

interface Mannequin3DCanvasProps {
  shirtProduct: Product | null;
  shortsProduct: Product | null;
  sandalProduct: Product | null;
  activeSlot: KitSlotKey;
  cameraPreset: KitCameraPreset;
  cameraRequestNonce: number;
  pose: MannequinPose;
  isDarkTheme: boolean;
  onSelectSlot?: (slot: KitSlotKey) => void;
}

let rectAreaUniformsReady = false;

function detectSoftwareWebGL(): boolean {
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2');
    if (!gl) return true;
    const debugInfo = gl.getExtension('WEBGL_debug_renderer_info');
    const renderer = String(
      (debugInfo ? gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL) : null) ??
        gl.getParameter(gl.RENDERER) ??
        ''
    );
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(renderer);
  } catch {
    return true;
  }
}

function tryComputeTangents(geometry: THREE.BufferGeometry): void {
  if (
    geometry.index &&
    geometry.attributes.position &&
    geometry.attributes.normal &&
    geometry.attributes.uv
  ) {
    geometry.computeTangents();
  }
}

function buildFootOutlineShape(side: 'left' | 'right', expand = 0): THREE.Shape {
  const mirror = side === 'left' ? 1 : -1;
  const scaleX = 1 + expand;
  const shape = new THREE.Shape();
  shape.moveTo(0.0 * mirror, 0.095 + expand * 0.08);
  shape.bezierCurveTo(
    0.04 * mirror * scaleX,
    0.095 + expand * 0.08,
    0.048 * mirror * scaleX,
    0.058,
    0.045 * mirror * scaleX,
    0.012
  );
  shape.bezierCurveTo(
    0.042 * mirror * scaleX,
    -0.032,
    0.054 * mirror * scaleX,
    -0.088,
    0.052 * mirror * scaleX,
    -0.138
  );
  shape.bezierCurveTo(
    0.05 * mirror * scaleX,
    -0.175 - expand * 0.05,
    0.022 * mirror * scaleX,
    -0.192 - expand * 0.06,
    -0.008 * mirror * scaleX,
    -0.19 - expand * 0.06
  );
  shape.bezierCurveTo(
    -0.04 * mirror * scaleX,
    -0.186 - expand * 0.06,
    -0.054 * mirror * scaleX,
    -0.152,
    -0.05 * mirror * scaleX,
    -0.102
  );
  shape.bezierCurveTo(
    -0.044 * mirror * scaleX,
    -0.048,
    -0.038 * mirror * scaleX,
    0.015,
    -0.042 * mirror * scaleX,
    0.056
  );
  shape.bezierCurveTo(
    -0.044 * mirror * scaleX,
    0.084 + expand * 0.05,
    -0.028 * mirror * scaleX,
    0.095 + expand * 0.08,
    0.0 * mirror,
    0.095 + expand * 0.08
  );
  return shape;
}

function markKitSlot(obj: THREE.Object3D, slot: KitSlotKey): void {
  obj.traverse((child) => {
    child.userData.kitSlot = slot;
    child.layers.enable(1);
    if ((child as THREE.Mesh).isMesh) {
      child.castShadow = true;
      child.receiveShadow = true;
    }
  });
}

function buildProductSignature(p: Product | null): string {
  if (!p) return 'none';
  return `${p.id}|${p.colorHex}|${p.brand}|${p.material}|${p.name}`;
}

export const Mannequin3DCanvas: React.FC<Mannequin3DCanvasProps> = ({
  shirtProduct,
  shortsProduct,
  sandalProduct,
  activeSlot,
  cameraPreset,
  cameraRequestNonce,
  pose,
  isDarkTheme,
  onSelectSlot,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasHostRef = useRef<HTMLDivElement | null>(null);
  const [contextLost, setContextLost] = useState(false);

  const onSelectSlotRef = useRef(onSelectSlot);
  onSelectSlotRef.current = onSelectSlot;

  const sceneControllerRef = useRef<{
    updateGarments: (
      shirt: Product | null,
      shorts: Product | null,
      sandal: Product | null
    ) => void;
    updateCameraPreset: (preset: KitCameraPreset) => void;
    updatePose: (nextPose: MannequinPose) => void;
    updateBackdropTheme: (dark: boolean) => void;
    highlightSlot: (slot: KitSlotKey) => void;
  } | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    const host = canvasHostRef.current;
    if (!container || !host) return;

    const isSoftwareGl = detectSoftwareWebGL();
    const disposables: { dispose: () => void }[] = [];
    const track = <T extends { dispose: () => void }>(item: T): T => {
      disposables.push(item);
      return item;
    };

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: true,
    });
    renderer.setPixelRatio(
      isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2)
    );
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.0;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.outline = 'none';
    host.appendChild(renderer.domElement);

    const width = Math.max(container.clientWidth, 320);
    const height = Math.max(container.clientHeight, 320);
    renderer.setSize(width, height, false);

    const maxAnisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    const scene = new THREE.Scene();

    const getBgHex = (dark: boolean) => (dark ? 0x0f141c : 0xd6e0ec);
    const initialBg = getBgHex(isDarkTheme);
    scene.background = new THREE.Color(initialBg);
    scene.fog = new THREE.Fog(initialBg, 5.2, 13.5);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = track(pmremGenerator.fromScene(roomEnv, 0.04));
    scene.environment = envTarget.texture;
    roomEnv.dispose();
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 35);
    const initialPreset = getCameraPreset(cameraPreset);
    camera.position.set(...initialPreset.position);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(...initialPreset.target);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.08;
    controls.enablePan = false;
    controls.minDistance = 0.78;
    controls.maxDistance = 4.6;
    controls.minPolarAngle = 0.28;
    controls.maxPolarAngle = Math.PI * 0.51;
    controls.update();

    // Three-point lighting + GPU Studio Softboxes (RectAreaLight)
    const hemiLight = new THREE.HemisphereLight(0xf6faff, 0x2f3744, 0.5);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff4e6, 1.75);
    keyLight.position.set(2.8, 4.9, 3.4);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(isSoftwareGl ? 512 : 2048, isSoftwareGl ? 512 : 2048);
    keyLight.shadow.radius = 3;
    keyLight.shadow.camera.near = 0.8;
    keyLight.shadow.camera.far = 11.5;
    keyLight.shadow.camera.left = -1.25;
    keyLight.shadow.camera.right = 1.25;
    keyLight.shadow.camera.top = 2.3;
    keyLight.shadow.camera.bottom = -0.25;
    keyLight.shadow.bias = -0.0004;
    keyLight.shadow.normalBias = 0.015;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x9bc4ff, 0.88);
    rimLight.position.set(-2.9, 3.3, -2.8);
    scene.add(rimLight);

    const fillLight = new THREE.DirectionalLight(0xeef4ff, 0.32);
    fillLight.position.set(-2.2, 1.4, 2.6);
    scene.add(fillLight);

    if (!isSoftwareGl) {
      if (!rectAreaUniformsReady) {
        RectAreaLightUniformsLib.init();
        rectAreaUniformsReady = true;
      }
      const leftSoftbox = new THREE.RectAreaLight(0xfff8ee, 1.85, 3.2, 3.6);
      leftSoftbox.position.set(2.4, 1.75, 2.2);
      leftSoftbox.lookAt(0, 1.0, 0);
      scene.add(leftSoftbox);

      const rightSoftbox = new THREE.RectAreaLight(0xd9e9ff, 1.35, 2.6, 3.4);
      rightSoftbox.position.set(-2.5, 1.85, -1.7);
      rightSoftbox.lookAt(0, 0.95, 0);
      scene.add(rightSoftbox);
    }

    // Studio Cyclorama Radial Floor & Chamfered 2-Tier Plinth
    const floorTexLight = track(createStudioFloorTexture(false, maxAnisotropy));
    const floorTexDark = track(createStudioFloorTexture(true, maxAnisotropy));

    const floorMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: isDarkTheme ? floorTexDark : floorTexLight,
        roughness: 0.9,
        metalness: 0.02,
      })
    );
    const floorMesh = new THREE.Mesh(track(new THREE.CircleGeometry(7.2, 48)), floorMat);
    floorMesh.rotation.x = -Math.PI / 2;
    floorMesh.position.y = -0.062;
    floorMesh.receiveShadow = true;
    scene.add(floorMesh);

    const plinthBaseMat = track(
      new THREE.MeshStandardMaterial({
        color: isDarkTheme ? 0x161b24 : 0x1d2532,
        roughness: 0.46,
        metalness: 0.16,
      })
    );
    const plinthLower = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.56, 0.59, 0.044, 64)),
      plinthBaseMat
    );
    plinthLower.position.y = -0.040;
    plinthLower.receiveShadow = true;
    scene.add(plinthLower);

    const plinthTopMat = track(
      new THREE.MeshStandardMaterial({
        color: isDarkTheme ? 0x222938 : 0x2a3446,
        roughness: 0.38,
        metalness: 0.22,
      })
    );
    const plinthUpper = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.52, 0.54, 0.018, 64)),
      plinthTopMat
    );
    plinthUpper.position.y = -0.009;
    plinthUpper.receiveShadow = true;
    scene.add(plinthUpper);

    const plinthRingMat = track(
      new THREE.MeshPhysicalMaterial({
        color: 0xb0bccb,
        roughness: 0.22,
        metalness: 0.9,
        anisotropy: 0.7,
      })
    );
    const plinthRing = new THREE.Mesh(
      track(new THREE.TorusGeometry(0.532, 0.0045, 16, 72)),
      plinthRingMat
    );
    plinthRing.rotation.x = Math.PI / 2;
    plinthRing.position.y = -0.001;
    scene.add(plinthRing);

    const shadowTex = track(createContactShadowTexture());
    const contactShadowMat = track(
      new THREE.MeshBasicMaterial({
        map: shadowTex,
        transparent: true,
        opacity: 0.46,
        depthWrite: false,
      })
    );
    const contactShadow = new THREE.Mesh(
      track(new THREE.CircleGeometry(0.46, 48)),
      contactShadowMat
    );
    contactShadow.rotation.x = -Math.PI / 2;
    contactShadow.position.y = 0.002;
    scene.add(contactShadow);

    // =========================================================================
    // MANNEQUIN BODY ("Boneco 3D")
    // =========================================================================
    const rootGroup = new THREE.Group();
    scene.add(rootGroup);

    const bodyMat = track(
      new THREE.MeshPhysicalMaterial({
        color: 0xa2adba,
        roughness: 0.5,
        metalness: 0.06,
        clearcoat: 0.08,
        clearcoatRoughness: 0.55,
      })
    );
    const jointMetalMat = track(
      new THREE.MeshPhysicalMaterial({
        color: 0x64748b,
        roughness: 0.24,
        metalness: 0.88,
        anisotropy: 0.6,
      })
    );

    const upperBodyGroup = new THREE.Group();
    upperBodyGroup.position.set(0, 0.94, 0);
    rootGroup.add(upperBodyGroup);

    const pelvisMesh = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.118, 0.128, 0.15, 28)),
      bodyMat
    );
    pelvisMesh.scale.set(1.12, 1, 0.74);
    pelvisMesh.position.set(0, -0.02, 0);
    pelvisMesh.castShadow = true;
    pelvisMesh.receiveShadow = true;
    upperBodyGroup.add(pelvisMesh);

    const torsoProfile = [
      new THREE.Vector2(0.01, -0.02),
      new THREE.Vector2(0.118, 0.0),
      new THREE.Vector2(0.114, 0.09),
      new THREE.Vector2(0.125, 0.19),
      new THREE.Vector2(0.142, 0.31),
      new THREE.Vector2(0.140, 0.395),
      new THREE.Vector2(0.072, 0.452),
      new THREE.Vector2(0.048, 0.486),
      new THREE.Vector2(0.005, 0.495),
    ];
    const torsoBodyMesh = new THREE.Mesh(
      track(new THREE.LatheGeometry(torsoProfile, 32)),
      bodyMat
    );
    torsoBodyMesh.scale.set(1.12, 1, 0.74);
    torsoBodyMesh.position.set(0, 0.01, 0);
    torsoBodyMesh.castShadow = true;
    torsoBodyMesh.receiveShadow = true;
    upperBodyGroup.add(torsoBodyMesh);

    const neckMesh = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.047, 0.052, 0.125, 24)),
      bodyMat
    );
    neckMesh.position.set(0, 0.542, 0.002);
    neckMesh.castShadow = true;
    upperBodyGroup.add(neckMesh);

    const neckCollar = new THREE.Mesh(
      track(new THREE.TorusGeometry(0.049, 0.0042, 14, 32)),
      jointMetalMat
    );
    neckCollar.rotation.x = Math.PI / 2;
    neckCollar.position.set(0, 0.566, 0.002);
    upperBodyGroup.add(neckCollar);

    const headMesh = new THREE.Mesh(
      track(new THREE.SphereGeometry(0.098, 28, 24)),
      bodyMat
    );
    headMesh.scale.set(0.86, 1.15, 0.96);
    headMesh.position.set(0, 0.695, 0.012);
    headMesh.castShadow = true;
    headMesh.receiveShadow = true;
    upperBodyGroup.add(headMesh);

    const jawMesh = new THREE.Mesh(
      track(new THREE.SphereGeometry(0.068, 20, 16)),
      bodyMat
    );
    jawMesh.scale.set(0.84, 0.85, 0.92);
    jawMesh.position.set(0, 0.635, 0.025);
    jawMesh.castShadow = true;
    upperBodyGroup.add(jawMesh);

    // =========================================================================
    // SHARED PBR NORMAL/ROUGHNESS MAPS + HIGH-RES ALBEDO CANVASES (1024x1024)
    // =========================================================================
    const surfaceTex = track(createSharedSurfaceTextures(maxAnisotropy));

    const shirtCanvas = document.createElement('canvas');
    shirtCanvas.width = 1024;
    shirtCanvas.height = 1024;
    const shirtColorTex = track(new THREE.CanvasTexture(shirtCanvas));
    shirtColorTex.colorSpace = THREE.SRGBColorSpace;
    shirtColorTex.anisotropy = maxAnisotropy;

    const sleeveCanvas = document.createElement('canvas');
    sleeveCanvas.width = 512;
    sleeveCanvas.height = 512;
    const sleeveColorTex = track(new THREE.CanvasTexture(sleeveCanvas));
    sleeveColorTex.colorSpace = THREE.SRGBColorSpace;
    sleeveColorTex.anisotropy = maxAnisotropy;

    const shortsCanvas = document.createElement('canvas');
    shortsCanvas.width = 1024;
    shortsCanvas.height = 1024;
    const shortsColorTex = track(new THREE.CanvasTexture(shortsCanvas));
    shortsColorTex.colorSpace = THREE.SRGBColorSpace;
    shortsColorTex.anisotropy = maxAnisotropy;

    const footbedCanvas = document.createElement('canvas');
    footbedCanvas.width = 512;
    footbedCanvas.height = 1024;
    const footbedTex = track(new THREE.CanvasTexture(footbedCanvas));
    footbedTex.colorSpace = THREE.SRGBColorSpace;
    footbedTex.anisotropy = maxAnisotropy;

    // PBR Materials with Subtle Fabric Sheen & Alias-Free Micro-Normal Maps
    const shirtMat = track(
      new THREE.MeshPhysicalMaterial({
        color: 0xffffff,
        map: shirtColorTex,
        normalMap: surfaceTex.cottonNormal,
        normalScale: new THREE.Vector2(0.24, 0.24),
        roughnessMap: surfaceTex.cottonRoughness,
        roughness: 1.0,
        metalness: 0.01,
        sheen: 0.18,
        sheenRoughness: 0.78,
        sheenColor: new THREE.Color(0xcbd5e1),
        side: THREE.DoubleSide,
      })
    );
    const shirtSleeveMat = track(
      new THREE.MeshPhysicalMaterial({
        color: 0xffffff,
        map: sleeveColorTex,
        normalMap: surfaceTex.cottonNormal,
        normalScale: new THREE.Vector2(0.24, 0.24),
        roughnessMap: surfaceTex.cottonRoughness,
        roughness: 1.0,
        metalness: 0.01,
        sheen: 0.18,
        sheenRoughness: 0.78,
        sheenColor: new THREE.Color(0xcbd5e1),
        side: THREE.DoubleSide,
      })
    );
    const shirtCollarMat = track(
      new THREE.MeshPhysicalMaterial({
        color: 0x27272a,
        normalMap: surfaceTex.cottonNormal,
        normalScale: new THREE.Vector2(0.32, 0.32),
        roughness: 0.88,
        metalness: 0.01,
        sheen: 0.16,
        sheenRoughness: 0.82,
      })
    );
    const shirtTrimMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xe2e8f0,
        roughness: 0.64,
        metalness: 0.04,
      })
    );

    const shortsMat = track(
      new THREE.MeshPhysicalMaterial({
        color: 0xffffff,
        map: shortsColorTex,
        normalMap: surfaceTex.dryTechNormal,
        normalScale: new THREE.Vector2(0.26, 0.26),
        roughnessMap: surfaceTex.dryTechRoughness,
        roughness: 1.0,
        metalness: 0.02,
        sheen: 0.14,
        sheenRoughness: 0.7,
        sheenColor: new THREE.Color(0x94a3b8),
        side: THREE.DoubleSide,
      })
    );
    const shortsAccentMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xf8fafc,
        roughness: 0.58,
        metalness: 0.05,
      })
    );
    const shortsCordMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xf1f5f9,
        normalMap: surfaceTex.twillNormal,
        normalScale: new THREE.Vector2(0.4, 0.4),
        roughness: 0.76,
        metalness: 0.02,
      })
    );

    const sandalSoleMat = track(
      new THREE.MeshStandardMaterial({
        color: 0x090d16,
        normalMap: surfaceTex.soleNormal,
        normalScale: new THREE.Vector2(0.55, 0.55),
        roughness: 0.68,
        metalness: 0.04,
      })
    );
    const sandalMidsoleMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xe2e8f0,
        roughness: 0.42,
        metalness: 0.06,
      })
    );
    const sandalFootbedMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: footbedTex,
        normalMap: surfaceTex.soleNormal,
        normalScale: new THREE.Vector2(0.45, 0.45),
        roughnessMap: surfaceTex.soleRoughness,
        roughness: 1.0,
        metalness: 0.04,
      })
    );
    const sandalStrapMat = track(
      new THREE.MeshPhysicalMaterial({
        color: 0x133c73,
        normalMap: surfaceTex.twillNormal,
        normalScale: new THREE.Vector2(0.35, 0.35),
        roughness: 0.44,
        metalness: 0.06,
        clearcoat: 0.14,
        clearcoatRoughness: 0.38,
      })
    );
    const sandalAccentMat = track(
      new THREE.MeshPhysicalMaterial({
        color: 0xf8fafc,
        roughness: 0.28,
        metalness: 0.32,
        clearcoat: 0.4,
        clearcoatRoughness: 0.22,
      })
    );

    // =========================================================================
    // GARMENT 1: CAMISETA (Sculpted Anatomical Torso + Contoured Collar + Set-In Sleeves)
    // =========================================================================
    const shirtGroup = new THREE.Group();
    upperBodyGroup.add(shirtGroup);

    const shirtTorsoGeo = track(createTailoredShirtTorsoGeometry());
    const shirtTorsoMesh = new THREE.Mesh(shirtTorsoGeo, shirtMat);
    shirtGroup.add(shirtTorsoMesh);

    const collarGeo = track(createTailoredNeckCollarGeometry());
    const collarMesh = new THREE.Mesh(collarGeo, shirtCollarMat);
    shirtGroup.add(collarMesh);

    markKitSlot(shirtGroup, 'shirt');

    const interactables: THREE.Object3D[] = [shirtGroup];

    // Articulated Arms + Tailored Set-In Sleeves (flush shoulder yoke seam)
    const createArm = (side: 'left' | 'right') => {
      const sign = side === 'left' ? -1 : 1;
      const shoulderPivot = new THREE.Group();
      shoulderPivot.position.set(sign * 0.180, 0.402, -0.002);
      upperBodyGroup.add(shoulderPivot);

      const shoulderBall = new THREE.Mesh(
        track(new THREE.SphereGeometry(0.032, 20, 18)),
        bodyMat
      );
      shoulderBall.castShadow = true;
      shoulderPivot.add(shoulderBall);

      const sleeveGroup = new THREE.Group();
      const sleeveGeo = track(createTailoredShirtSleeveGeometry(side));
      const sleeveMesh = new THREE.Mesh(sleeveGeo, shirtSleeveMat);
      sleeveGroup.add(sleeveMesh);

      const sleeveCuff = new THREE.Mesh(
        track(new THREE.TorusGeometry(0.055, 0.0036, 10, 28)),
        shirtTrimMat
      );
      sleeveCuff.rotation.x = Math.PI / 2;
      sleeveCuff.position.set(0, -0.171, 0);
      sleeveGroup.add(sleeveCuff);

      markKitSlot(sleeveGroup, 'shirt');
      shoulderPivot.add(sleeveGroup);
      interactables.push(sleeveGroup);

      const upperArm = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.041, 0.036, 0.27, 18)),
        bodyMat
      );
      upperArm.position.set(0, -0.145, 0);
      upperArm.castShadow = true;
      shoulderPivot.add(upperArm);

      const elbowPivot = new THREE.Group();
      elbowPivot.position.set(0, -0.28, 0);
      shoulderPivot.add(elbowPivot);

      const elbowJoint = new THREE.Mesh(
        track(new THREE.SphereGeometry(0.036, 16, 14)),
        bodyMat
      );
      elbowJoint.castShadow = true;
      elbowPivot.add(elbowJoint);

      const forearm = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.035, 0.028, 0.24, 18)),
        bodyMat
      );
      forearm.position.set(0, -0.125, 0);
      forearm.castShadow = true;
      elbowPivot.add(forearm);

      const wristRing = new THREE.Mesh(
        track(new THREE.TorusGeometry(0.029, 0.0035, 10, 20)),
        jointMetalMat
      );
      wristRing.rotation.x = Math.PI / 2;
      wristRing.position.set(0, -0.245, 0);
      elbowPivot.add(wristRing);

      const hand = new THREE.Mesh(
        track(new THREE.SphereGeometry(0.034, 16, 14)),
        bodyMat
      );
      hand.scale.set(0.65, 1.55, 0.88);
      hand.position.set(0, -0.295, 0.008);
      hand.castShadow = true;
      elbowPivot.add(hand);

      return { shoulderPivot, elbowPivot, sign };
    };

    const leftArm = createArm('left');
    const rightArm = createArm('right');

    // =========================================================================
    // GARMENT 2: BERMUDA (Sculpted Hip Shell + Tailored Leg Drape + Drawstring)
    // =========================================================================
    const shortsGroup = new THREE.Group();
    rootGroup.add(shortsGroup);

    const shortsPelvisGeo = track(createTailoredShortsPelvisGeometry());
    const shortsPelvisMesh = new THREE.Mesh(shortsPelvisGeo, shortsMat);
    shortsGroup.add(shortsPelvisMesh);

    const waistTrimMesh = new THREE.Mesh(
      track(new THREE.TorusGeometry(0.136, 0.004, 10, 40)),
      shortsAccentMat
    );
    waistTrimMesh.rotation.x = Math.PI / 2;
    waistTrimMesh.scale.set(1.22, 0.84, 1);
    waistTrimMesh.position.set(0, 0.955, 0);
    shortsGroup.add(waistTrimMesh);

    // Braided Drawstring Cords
    const buildDrawstring = (sideSign: number) => {
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(sideSign * 0.018, 0.922, 0.114),
        new THREE.Vector3(sideSign * 0.026, 0.885, 0.125),
        new THREE.Vector3(sideSign * 0.024, 0.825, 0.128),
        new THREE.Vector3(sideSign * 0.028, 0.775, 0.125),
      ]);
      const cord = new THREE.Mesh(
        track(new THREE.TubeGeometry(curve, 16, 0.0038, 8, false)),
        shortsCordMat
      );
      shortsGroup.add(cord);

      const aglet = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.0046, 0.0046, 0.014, 10)),
        jointMetalMat
      );
      aglet.position.set(sideSign * 0.028, 0.772, 0.125);
      shortsGroup.add(aglet);
    };
    buildDrawstring(-1);
    buildDrawstring(1);

    markKitSlot(shortsGroup, 'shorts');
    interactables.push(shortsGroup);

    // =========================================================================
    // LEGS + SHORTS LEGS + ANKLES + FEET
    // =========================================================================
    const createLeg = (side: 'left' | 'right') => {
      const sign = side === 'left' ? -1 : 1;
      const hipPivot = new THREE.Group();
      hipPivot.position.set(sign * 0.095, 0.832, 0);
      rootGroup.add(hipPivot);

      const thigh = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.073, 0.055, 0.38, 22)),
        bodyMat
      );
      thigh.position.set(0, -0.185, 0);
      thigh.castShadow = true;
      thigh.receiveShadow = true;
      hipPivot.add(thigh);

      const shortsLegGroup = new THREE.Group();
      const shortLegGeo = track(
        new THREE.CylinderGeometry(0.095, 0.083, 0.315, 36, 1, true)
      );
      tryComputeTangents(shortLegGeo);
      const shortLeg = new THREE.Mesh(shortLegGeo, shortsMat);
      shortLeg.rotation.y = Math.PI;
      shortLeg.scale.set(1.04, 1, 0.96);
      shortLeg.position.set(0, -0.145, 0);
      shortsLegGroup.add(shortLeg);

      const shortCuff = new THREE.Mesh(
        track(new THREE.TorusGeometry(0.083, 0.0042, 10, 32)),
        shortsAccentMat
      );
      shortCuff.rotation.x = Math.PI / 2;
      shortCuff.scale.set(1.04, 0.96, 1);
      shortCuff.position.set(0, -0.302, 0);
      shortsLegGroup.add(shortCuff);

      markKitSlot(shortsLegGroup, 'shorts');
      hipPivot.add(shortsLegGroup);
      interactables.push(shortsLegGroup);

      const kneePivot = new THREE.Group();
      kneePivot.position.set(0, -0.375, 0);
      hipPivot.add(kneePivot);

      const kneeBall = new THREE.Mesh(
        track(new THREE.SphereGeometry(0.052, 18, 16)),
        bodyMat
      );
      kneeBall.castShadow = true;
      kneePivot.add(kneeBall);

      const calf = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.054, 0.038, 0.36, 20)),
        bodyMat
      );
      calf.position.set(0, -0.18, 0);
      calf.castShadow = true;
      calf.receiveShadow = true;
      kneePivot.add(calf);

      const anklePivot = new THREE.Group();
      anklePivot.position.set(0, -0.37, 0);
      kneePivot.add(anklePivot);

      const ankleJoint = new THREE.Mesh(
        track(new THREE.SphereGeometry(0.036, 16, 14)),
        bodyMat
      );
      ankleJoint.castShadow = true;
      anklePivot.add(ankleJoint);

      const heel = new THREE.Mesh(
        track(new THREE.SphereGeometry(0.035, 18, 14)),
        bodyMat
      );
      heel.scale.set(0.9, 0.8, 1.08);
      heel.position.set(0, -0.044, -0.025);
      heel.castShadow = true;
      anklePivot.add(heel);

      const archFoot = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.032, 0.038, 0.13, 18)),
        bodyMat
      );
      archFoot.rotation.x = Math.PI / 2 - 0.14;
      archFoot.scale.set(1.06, 1, 0.58);
      archFoot.position.set(0, -0.046, 0.04);
      archFoot.castShadow = true;
      anklePivot.add(archFoot);

      const forefoot = new THREE.Mesh(
        track(new THREE.SphereGeometry(0.037, 20, 16)),
        bodyMat
      );
      forefoot.scale.set(1.02, 0.5, 1.48);
      forefoot.position.set(0, -0.055, 0.112);
      forefoot.castShadow = true;
      anklePivot.add(forefoot);

      return { hipPivot, kneePivot, anklePivot, sign };
    };

    const leftLeg = createLeg('left');
    const rightLeg = createLeg('right');

    // =========================================================================
    // GARMENT 3: CHINELOS (Outsole + EVA Midsole Layer + Footbed + Slide/Thong)
    // =========================================================================
    const sandalsGroup = new THREE.Group();
    rootGroup.add(sandalsGroup);

    const sandalControllers: {
      slideGroup: THREE.Group;
      thongGroup: THREE.Group;
      footGroup: THREE.Group;
      sign: number;
    }[] = [];

    const createSandal = (side: 'left' | 'right') => {
      const sign = side === 'left' ? -1 : 1;
      const footGroup = new THREE.Group();
      footGroup.position.set(sign * 0.104, 0, 0.015);
      sandalsGroup.add(footGroup);

      const footShape = buildFootOutlineShape(side);
      const midsoleShape = buildFootOutlineShape(side, 0.015);

      // Layer 1: High-traction Outsole base (0.000 -> 0.009)
      const outsoleGeo = track(
        new THREE.ExtrudeGeometry(footShape, {
          depth: 0.006,
          bevelEnabled: true,
          bevelThickness: 0.002,
          bevelSize: 0.003,
          bevelSegments: 2,
          curveSegments: 24,
        })
      );
      outsoleGeo.rotateX(-Math.PI / 2);
      const outsole = new THREE.Mesh(outsoleGeo, sandalSoleMat);
      outsole.position.set(0, 0.002, 0);
      footGroup.add(outsole);

      // Layer 2: Contrasting Midsole cushion stripe (0.009 -> 0.015)
      const midsoleGeo = track(
        new THREE.ExtrudeGeometry(midsoleShape, {
          depth: 0.0045,
          bevelEnabled: true,
          bevelThickness: 0.0012,
          bevelSize: 0.0012,
          bevelSegments: 2,
          curveSegments: 24,
        })
      );
      midsoleGeo.rotateX(-Math.PI / 2);
      const midsole = new THREE.Mesh(midsoleGeo, sandalMidsoleMat);
      midsole.position.set(0, 0.0095, 0);
      footGroup.add(midsole);

      // Layer 3: Molded Footbed plate with UV-mapped traction & heel badge (0.015 -> 0.023)
      const footbedGeo = track(
        new THREE.ExtrudeGeometry(footShape, {
          depth: 0.0065,
          bevelEnabled: true,
          bevelThickness: 0.0018,
          bevelSize: 0.001,
          bevelSegments: 2,
          curveSegments: 24,
        })
      );
      footbedGeo.rotateX(-Math.PI / 2);
      footbedGeo.computeBoundingBox();
      const bbox = footbedGeo.boundingBox!;
      const uvAttr = footbedGeo.attributes.uv;
      const posAttr = footbedGeo.attributes.position;
      const dx = Math.max(bbox.max.x - bbox.min.x, 0.001);
      const dz = Math.max(bbox.max.z - bbox.min.z, 0.001);
      for (let i = 0; i < posAttr.count; i++) {
        const u = (posAttr.getX(i) - bbox.min.x) / dx;
        const v = 1 - (posAttr.getZ(i) - bbox.min.z) / dz;
        uvAttr.setXY(i, u, v);
      }
      uvAttr.needsUpdate = true;

      const footbed = new THREE.Mesh(footbedGeo, sandalFootbedMat);
      footbed.position.set(0, 0.0155, 0);
      footGroup.add(footbed);

      // Mode A: Wide Athletic Slide Arch Strap
      const slideGroup = new THREE.Group();
      const archCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.052, 0.018, 0.068),
        new THREE.Vector3(-0.048, 0.066, 0.068),
        new THREE.Vector3(0.0, 0.082, 0.072),
        new THREE.Vector3(0.048, 0.066, 0.068),
        new THREE.Vector3(0.052, 0.018, 0.068),
      ]);
      const archShape = new THREE.Shape();
      archShape.moveTo(-0.036, -0.0065);
      archShape.lineTo(0.036, -0.0065);
      archShape.lineTo(0.032, 0.0065);
      archShape.lineTo(-0.032, 0.0065);
      archShape.closePath();

      const slideStrap = new THREE.Mesh(
        track(
          new THREE.ExtrudeGeometry(archShape, {
            steps: 24,
            bevelEnabled: false,
            extrudePath: archCurve,
          })
        ),
        sandalStrapMat
      );
      slideGroup.add(slideStrap);

      const slideStripeCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.045, 0.056, 0.068),
        new THREE.Vector3(0.0, 0.089, 0.072),
        new THREE.Vector3(0.045, 0.056, 0.068),
      ]);
      const slideStripe = new THREE.Mesh(
        track(new THREE.TubeGeometry(slideStripeCurve, 18, 0.0045, 8, false)),
        sandalAccentMat
      );
      slideGroup.add(slideStripe);
      footGroup.add(slideGroup);

      // Mode B: Classic Y-Strap Thong Flip-Flop
      const thongGroup = new THREE.Group();
      const postX = -sign * 0.007;
      const postZ = 0.145;

      const toePost = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.0048, 0.0052, 0.034, 12)),
        sandalStrapMat
      );
      toePost.position.set(postX, 0.036, postZ);
      thongGroup.add(toePost);

      const strapMedial = new THREE.Mesh(
        track(
          new THREE.TubeGeometry(
            new THREE.CatmullRomCurve3([
              new THREE.Vector3(postX, 0.054, postZ),
              new THREE.Vector3(-sign * 0.028, 0.064, 0.09),
              new THREE.Vector3(-sign * 0.048, 0.024, 0.034),
            ]),
            18,
            0.0065,
            10,
            false
          )
        ),
        sandalStrapMat
      );
      thongGroup.add(strapMedial);

      const strapLateral = new THREE.Mesh(
        track(
          new THREE.TubeGeometry(
            new THREE.CatmullRomCurve3([
              new THREE.Vector3(postX, 0.054, postZ),
              new THREE.Vector3(sign * 0.024, 0.062, 0.09),
              new THREE.Vector3(sign * 0.048, 0.024, 0.034),
            ]),
            18,
            0.0065,
            10,
            false
          )
        ),
        sandalStrapMat
      );
      thongGroup.add(strapLateral);

      const thongBridgeBadge = new THREE.Mesh(
        track(new THREE.SphereGeometry(0.0075, 12, 10)),
        sandalAccentMat
      );
      thongBridgeBadge.scale.set(1.25, 0.55, 1.35);
      thongBridgeBadge.position.set(postX, 0.057, postZ - 0.005);
      thongGroup.add(thongBridgeBadge);

      footGroup.add(thongGroup);

      markKitSlot(footGroup, 'sandal');
      sandalControllers.push({ slideGroup, thongGroup, footGroup, sign });
      return footGroup;
    };

    const leftSandal = createSandal('left');
    const rightSandal = createSandal('right');
    interactables.push(sandalsGroup);

    // =========================================================================
    // POSE KINEMATICS & EXPONENTIAL DAMPING RENDER LOOP (ON-DEMAND)
    // =========================================================================
    const targetCamPos = new THREE.Vector3(...initialPreset.position);
    const targetCamLook = new THREE.Vector3(...initialPreset.target);
    let cameraTransitionActive = false;

    let poseMixTarget = pose === 'athletic' ? 1 : 0;
    let poseMixCurrent = poseMixTarget;

    const applyPoseImmediate = (mix: number) => {
      const armOut = 0.08 + mix * 0.07;
      const armFwd = mix * 0.04;
      const elbowBend = -0.08 - mix * 0.18;
      leftArm.shoulderPivot.rotation.set(armFwd, 0, -armOut);
      rightArm.shoulderPivot.rotation.set(-armFwd * 0.5, 0, armOut);
      leftArm.elbowPivot.rotation.set(elbowBend, 0, 0);
      rightArm.elbowPivot.rotation.set(elbowBend, 0, 0);

      const legSplay = 0.022 + mix * 0.032;
      leftLeg.hipPivot.rotation.set(-mix * 0.02, 0, -legSplay);
      rightLeg.hipPivot.rotation.set(mix * 0.015, 0, legSplay);
      leftLeg.kneePivot.rotation.set(mix * 0.035, 0, 0);
      rightLeg.kneePivot.rotation.set(-mix * 0.015, 0, 0);
      leftLeg.anklePivot.rotation.set(-mix * 0.015, -mix * 0.07, legSplay);
      rightLeg.anklePivot.rotation.set(0, mix * 0.07, -legSplay);

      const footOffsetX = 0.098 + Math.sin(legSplay) * 0.745;
      leftSandal.position.set(-footOffsetX, 0, mix * 0.01);
      leftSandal.rotation.y = -mix * 0.07;
      rightSandal.position.set(footOffsetX, 0, -mix * 0.008);
      rightSandal.rotation.y = mix * 0.07;

      upperBodyGroup.rotation.y = mix * 0.035;
    };

    applyPoseImmediate(poseMixCurrent);

    // Pre-allocated scratch objects (zero allocations inside tick)
    const scratchBgColor = new THREE.Color();
    const scratchPointerDown = { x: 0, y: 0 };
    const pointerNdc = new THREE.Vector2();
    const raycaster = new THREE.Raycaster();
    raycaster.layers.set(1);

    let renderBusy = false;
    let renderDirty = false;
    let rafId = 0;
    let fenceTimerId = 0;
    let disposed = false;
    let lastFrameTime = performance.now();

    const glCtx = isSoftwareGl
      ? (renderer.getContext() as WebGL2RenderingContext)
      : null;

    const afterDraw = (done: () => void) => {
      if (glCtx && 'fenceSync' in glCtx) {
        const sync = glCtx.fenceSync(glCtx.SYNC_GPU_COMMANDS_COMPLETE, 0);
        if (sync) {
          glCtx.flush();
          const poll = () => {
            if (disposed) {
              glCtx.deleteSync(sync);
              return;
            }
            const status = glCtx.clientWaitSync(sync, 0, 0);
            if (status === glCtx.TIMEOUT_EXPIRED) {
              fenceTimerId = window.setTimeout(poll, 4);
              return;
            }
            glCtx.deleteSync(sync);
            fenceTimerId = window.setTimeout(done, 12);
          };
          fenceTimerId = window.setTimeout(poll, 4);
          return;
        }
      }
      done();
    };

    const requestRender = () => {
      if (disposed) return;
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      lastFrameTime = performance.now();
      rafId = requestAnimationFrame(renderFrame);
    };

    const renderFrame = (now: number) => {
      rafId = 0;
      if (disposed) return;

      const dt = Math.min((now - lastFrameTime) / 1000, 0.05);
      lastFrameTime = now;
      renderDirty = false;

      let stillAnimating = false;

      if (cameraTransitionActive) {
        const lambda = isSoftwareGl ? 16 : 9.5;
        camera.position.x = THREE.MathUtils.damp(
          camera.position.x,
          targetCamPos.x,
          lambda,
          dt
        );
        camera.position.y = THREE.MathUtils.damp(
          camera.position.y,
          targetCamPos.y,
          lambda,
          dt
        );
        camera.position.z = THREE.MathUtils.damp(
          camera.position.z,
          targetCamPos.z,
          lambda,
          dt
        );
        controls.target.x = THREE.MathUtils.damp(
          controls.target.x,
          targetCamLook.x,
          lambda,
          dt
        );
        controls.target.y = THREE.MathUtils.damp(
          controls.target.y,
          targetCamLook.y,
          lambda,
          dt
        );
        controls.target.z = THREE.MathUtils.damp(
          controls.target.z,
          targetCamLook.z,
          lambda,
          dt
        );

        if (
          camera.position.distanceTo(targetCamPos) < 0.003 &&
          controls.target.distanceTo(targetCamLook) < 0.003
        ) {
          camera.position.copy(targetCamPos);
          controls.target.copy(targetCamLook);
          cameraTransitionActive = false;
        } else {
          stillAnimating = true;
        }
      }

      if (Math.abs(poseMixTarget - poseMixCurrent) > 0.002) {
        const poseLambda = isSoftwareGl ? 18 : 11;
        poseMixCurrent = THREE.MathUtils.damp(
          poseMixCurrent,
          poseMixTarget,
          poseLambda,
          dt
        );
        if (Math.abs(poseMixTarget - poseMixCurrent) <= 0.002) {
          poseMixCurrent = poseMixTarget;
        } else {
          stillAnimating = true;
        }
        applyPoseImmediate(poseMixCurrent);
      }

      if (controls.update()) {
        stillAnimating = true;
      }

      renderer.render(scene, camera);

      const finish = () => {
        renderBusy = false;
        if (stillAnimating || renderDirty) {
          requestRender();
        }
      };

      if (isSoftwareGl) {
        afterDraw(finish);
      } else {
        finish();
      }
    };

    const handleControlsChange = () => {
      if (!cameraTransitionActive) {
        requestRender();
      }
    };
    const handleControlsStart = () => {
      cameraTransitionActive = false;
      requestRender();
    };

    controls.addEventListener('change', handleControlsChange);
    controls.addEventListener('start', handleControlsStart);

    // Narrow raycast over garment interactables only
    const handlePointerDown = (e: PointerEvent) => {
      scratchPointerDown.x = e.clientX;
      scratchPointerDown.y = e.clientY;
    };
    const handlePointerUp = (e: PointerEvent) => {
      const dist = Math.hypot(
        e.clientX - scratchPointerDown.x,
        e.clientY - scratchPointerDown.y
      );
      if (dist > 5) return;
      const rect = renderer.domElement.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      pointerNdc.set(
        ((e.clientX - rect.left) / rect.width) * 2 - 1,
        -((e.clientY - rect.top) / rect.height) * 2 + 1
      );
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObjects(interactables, true);
      const firstHit = hits.find((h) => h.object.userData?.kitSlot);
      if (firstHit) {
        const hitSlot = firstHit.object.userData.kitSlot as KitSlotKey;
        onSelectSlotRef.current?.(hitSlot);
      }
    };
    renderer.domElement.addEventListener('pointerdown', handlePointerDown);
    renderer.domElement.addEventListener('pointerup', handlePointerUp);

    const resizeObserver = new ResizeObserver(() => {
      if (disposed) return;
      const nextW = Math.max(container.clientWidth, 240);
      const nextH = Math.max(container.clientHeight, 240);
      camera.aspect = nextW / nextH;
      camera.updateProjectionMatrix();
      renderer.setSize(nextW, nextH, false);
      requestRender();
    });
    resizeObserver.observe(container);

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const handleContextRestored = () => {
      setContextLost(false);
      requestRender();
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
    renderer.domElement.addEventListener(
      'webglcontextrestored',
      handleContextRestored
    );

    // =========================================================================
    // DIRTY-GUARDED IMPERATIVE GARMENT UPDATERS
    // =========================================================================
    let lastShirtSig = '';
    let lastShortsSig = '';
    let lastSandalSig = '';

    const applyGarments = (
      shirt: Product | null,
      shorts: Product | null,
      sandal: Product | null
    ) => {
      let dirty = false;

      const shirtSig = buildProductSignature(shirt);
      if (shirtSig !== lastShirtSig) {
        lastShirtSig = shirtSig;
        dirty = true;
        if (shirt) {
          const spec = deriveGarmentVisualSpec(shirt);
          paintShirtAlbedo(shirtCanvas, spec);
          shirtColorTex.needsUpdate = true;

          paintShirtSleeveAlbedo(sleeveCanvas, spec);
          sleeveColorTex.needsUpdate = true;

          const isDry = spec.fabricPattern === 'dry_tech';
          const targetNormal = isDry
            ? surfaceTex.dryTechNormal
            : surfaceTex.cottonNormal;
          const targetRough = isDry
            ? surfaceTex.dryTechRoughness
            : surfaceTex.cottonRoughness;

          shirtMat.normalMap = targetNormal;
          shirtMat.roughnessMap = targetRough;
          shirtMat.sheen = isDry ? 0.10 : 0.18;
          shirtMat.sheenRoughness = isDry ? 0.62 : 0.78;
          shirtMat.sheenColor.setHex(spec.isLightColor ? 0xf8fafc : 0x94a3b8);
          shirtMat.needsUpdate = true;

          shirtSleeveMat.normalMap = targetNormal;
          shirtSleeveMat.roughnessMap = targetRough;
          shirtSleeveMat.sheen = shirtMat.sheen;
          shirtSleeveMat.sheenRoughness = shirtMat.sheenRoughness;
          shirtSleeveMat.sheenColor.copy(shirtMat.sheenColor);
          shirtSleeveMat.needsUpdate = true;

          shirtCollarMat.color.set(spec.baseHex);
          shirtTrimMat.color.set(spec.accentHex);
          shirtGroup.visible = true;
        } else {
          shirtGroup.visible = false;
        }
      }

      const shortsSig = buildProductSignature(shorts);
      if (shortsSig !== lastShortsSig) {
        lastShortsSig = shortsSig;
        dirty = true;
        if (shorts) {
          const spec = deriveGarmentVisualSpec(shorts);
          paintShortsAlbedo(shortsCanvas, spec);
          shortsColorTex.needsUpdate = true;

          const isTwill = spec.fabricPattern === 'chino_twill';
          shortsMat.normalMap = isTwill
            ? surfaceTex.twillNormal
            : surfaceTex.dryTechNormal;
          shortsMat.roughnessMap = isTwill
            ? surfaceTex.twillRoughness
            : surfaceTex.dryTechRoughness;
          shortsMat.sheen = isTwill ? 0.18 : 0.11;
          shortsMat.sheenColor.setHex(spec.isLightColor ? 0xf8fafc : 0x94a3b8);
          shortsMat.needsUpdate = true;

          shortsAccentMat.color.set(spec.accentHex);
          shortsCordMat.color.set(spec.isLightColor ? '#334155' : '#F8FAFC');
          shortsGroup.visible = true;
        } else {
          shortsGroup.visible = false;
        }
      }

      const sandalSig = buildProductSignature(sandal);
      if (sandalSig !== lastSandalSig) {
        lastSandalSig = sandalSig;
        dirty = true;
        if (sandal) {
          const spec = deriveGarmentVisualSpec(sandal);
          paintSandalFootbedAlbedo(footbedCanvas, spec);
          footbedTex.needsUpdate = true;

          sandalSoleMat.color.set(spec.isLightColor ? '#7B5F47' : '#090D16');
          sandalMidsoleMat.color.set(spec.accentHex);
          sandalStrapMat.color.set(spec.baseHex);
          sandalStrapMat.roughness = spec.roughness;
          sandalAccentMat.color.set(spec.accentHex);

          for (const ctrl of sandalControllers) {
            ctrl.slideGroup.visible = spec.sandalStyle === 'slide';
            ctrl.thongGroup.visible = spec.sandalStyle === 'thong';
          }
          sandalsGroup.visible = true;
        } else {
          sandalsGroup.visible = false;
        }
      }

      if (dirty) {
        requestRender();
      }
    };

    sceneControllerRef.current = {
      updateGarments: applyGarments,
      updateCameraPreset: (preset) => {
        const cfg = getCameraPreset(preset);
        targetCamPos.set(...cfg.position);
        targetCamLook.set(...cfg.target);
        if (isSoftwareGl) {
          camera.position.copy(targetCamPos);
          controls.target.copy(targetCamLook);
          controls.update();
          cameraTransitionActive = false;
        } else {
          cameraTransitionActive = true;
        }
        requestRender();
      },
      updatePose: (nextPose) => {
        poseMixTarget = nextPose === 'athletic' ? 1 : 0;
        if (isSoftwareGl) {
          poseMixCurrent = poseMixTarget;
          applyPoseImmediate(poseMixCurrent);
        }
        requestRender();
      },
      updateBackdropTheme: (dark) => {
        const hex = getBgHex(dark);
        scratchBgColor.setHex(hex);
        scene.background = scratchBgColor.clone();
        if (scene.fog instanceof THREE.Fog) {
          scene.fog.color.setHex(hex);
        }
        floorMat.map = dark ? floorTexDark : floorTexLight;
        floorMat.needsUpdate = true;
        plinthBaseMat.color.setHex(dark ? 0x161b24 : 0x1d2532);
        plinthTopMat.color.setHex(dark ? 0x222938 : 0x2a3446);
        requestRender();
      },
      highlightSlot: () => {
        requestRender();
      },
    };

    applyGarments(shirtProduct, shortsProduct, sandalProduct);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    requestRender();

    return () => {
      disposed = true;
      sceneControllerRef.current = null;
      if (rafId) cancelAnimationFrame(rafId);
      if (fenceTimerId) clearTimeout(fenceTimerId);
      resizeObserver.disconnect();
      controls.removeEventListener('change', handleControlsChange);
      controls.removeEventListener('start', handleControlsStart);
      renderer.domElement.removeEventListener('pointerdown', handlePointerDown);
      renderer.domElement.removeEventListener('pointerup', handlePointerUp);
      renderer.domElement.removeEventListener(
        'webglcontextlost',
        handleContextLost
      );
      renderer.domElement.removeEventListener(
        'webglcontextrestored',
        handleContextRestored
      );
      controls.dispose();
      for (const item of disposables) {
        item.dispose();
      }
      renderer.dispose();
      if (renderer.domElement.parentNode === host) {
        host.removeChild(renderer.domElement);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    sceneControllerRef.current?.updateGarments(
      shirtProduct,
      shortsProduct,
      sandalProduct
    );
  }, [shirtProduct, shortsProduct, sandalProduct]);

  useEffect(() => {
    sceneControllerRef.current?.updateCameraPreset(cameraPreset);
  }, [cameraPreset, cameraRequestNonce]);

  useEffect(() => {
    sceneControllerRef.current?.updatePose(pose);
  }, [pose]);

  useEffect(() => {
    sceneControllerRef.current?.updateBackdropTheme(isDarkTheme);
  }, [isDarkTheme]);

  useEffect(() => {
    sceneControllerRef.current?.highlightSlot(activeSlot);
  }, [activeSlot]);

  return (
    <div
      ref={containerRef}
      data-testid="mannequin-3d-viewport"
      className="relative w-full h-full select-none overflow-hidden"
    >
      <div
        ref={canvasHostRef}
        className="w-full h-full cursor-grab active:cursor-grabbing"
      />
      {contextLost && (
        <div className="absolute inset-0 flex items-center justify-center bg-slate-900/90 text-white p-6 text-center">
          <div>
            <p className="font-display text-lg font-bold">
              Contexto 3D pausado pelo navegador
            </p>
            <p className="text-xs text-slate-300 mt-1">
              Aguardando restauração automática da GPU ou recarregue a página.
            </p>
          </div>
        </div>
      )}
    </div>
  );
};
