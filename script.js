import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';

// ===== CONFIGURATION =====
let config = null;
const WORLD_LENGTH = 300;
const LOOK_AHEAD = 8;
const CAMERA_DISTANCE = 15;
const CAMERA_HEIGHT = 6;
const CAMERA_SMOOTH = 0.05;

// ===== GLOBAL VARIABLES =====
let scene, camera, renderer, composer;
let character, particleSystem;
let animationTime = 0;
let spinDescentComplete = false;
let scrollProgress = 0;
let targetCameraX = 0;
let targetCameraZ = 0;
let currentCameraX = 0;
let currentCameraZ = 0;
let isDragging = false;
let previousMouseX = 0;
let cameraAngle = 0;

// ===== WAIT FOR DOM =====
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initializeApp);
} else {
    initializeApp();
}

function initializeApp() {
    // ===== SCENE SETUP =====
    scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x1a1a2e, 0.008);

    camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 500);
    
    const canvas = document.getElementById('canvas3d');
    if (!canvas) {
        console.error('Canvas element not found!');
        return;
    }
    
    renderer = new THREE.WebGLRenderer({
        canvas: canvas,
        antialias: true,
        alpha: false
    });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
        renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    // ===== POST-PROCESSING =====
    composer = new EffectComposer(renderer);
    composer.addPass(new RenderPass(scene, camera));
    const bloomPass = new UnrealBloomPass(
        new THREE.Vector2(window.innerWidth, window.innerHeight),
        1.2,  // strength
        0.5,  // radius
        0.2   // threshold
    );
    composer.addPass(bloomPass);

    // ===== LIGHTING =====
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.7);
    scene.add(ambientLight);

    const directionalLight = new THREE.DirectionalLight(0xffffff, 0.5);
    directionalLight.position.set(10, 20, 10);
    directionalLight.castShadow = true;
    directionalLight.shadow.camera.far = 100;
    directionalLight.shadow.camera.left = -50;
    directionalLight.shadow.camera.right = 50;
    directionalLight.shadow.camera.top = 50;
    directionalLight.shadow.camera.bottom = -50;
    scene.add(directionalLight);

    // Setup event listeners
    setupEventListeners();
    
    // Start initialization
    init();
}

// ===== PATH FUNCTION =====
function getPathX(z) {
    return Math.sin(z * 0.05) * 12 + Math.sin(z * 0.02) * 5;
}

// ===== MATERIAL CREATION =====
function createAnimeMaterial(color, emissive = 0x000000, emissiveIntensity = 0) {
    return new THREE.MeshToonMaterial({
        color: color,
        emissive: emissive,
        emissiveIntensity: emissiveIntensity,
        gradientMap: createGradientTexture()
    });
}

function createGradientTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 3;
    canvas.height = 1;
    const ctx = canvas.getContext('2d');
    
    ctx.fillStyle = '#222222';
    ctx.fillRect(0, 0, 1, 1);
    ctx.fillStyle = '#888888';
    ctx.fillRect(1, 0, 1, 1);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(2, 0, 1, 1);
    
    const texture = new THREE.CanvasTexture(canvas);
    texture.minFilter = THREE.NearestFilter;
    texture.magFilter = THREE.NearestFilter;
    return texture;
}

// ===== OUTLINE FUNCTION =====
function addOutline(mesh, thickness = 0.02) {
    const outlineMaterial = new THREE.MeshBasicMaterial({
        color: 0x000000,
        side: THREE.BackSide
    });
    
    const outlineMesh = new THREE.Mesh(mesh.geometry.clone(), outlineMaterial);
    outlineMesh.scale.multiplyScalar(1 + thickness);
    outlineMesh.castShadow = false;
    outlineMesh.receiveShadow = false;
    
    const group = new THREE.Group();
    group.add(mesh);
    group.add(outlineMesh);
    
    return group;
}

// ===== CHARACTER CREATION =====
function createCharacter() {
    const character = new THREE.Group();
    
    // Body (coral suit)
    const bodyGeo = new THREE.BoxGeometry(0.8, 1.2, 0.5);
    const bodyMat = createAnimeMaterial(0xff7675);
    const body = new THREE.Mesh(bodyGeo, bodyMat);
    body.position.y = 0.6;
    body.castShadow = true;
    const bodyWithOutline = addOutline(body, 0.02);
    character.add(bodyWithOutline);
    
    // Head (light skin)
    const headGeo = new THREE.SphereGeometry(0.4, 16, 16);
    const headMat = createAnimeMaterial(0xffdcb6);
    const head = new THREE.Mesh(headGeo, headMat);
    head.position.y = 1.6;
    head.castShadow = true;
    const headWithOutline = addOutline(head, 0.02);
    character.add(headWithOutline);
    
    // Backpack (yellow)
    const backpackGeo = new THREE.BoxGeometry(0.6, 0.8, 0.4);
    const backpackMat = createAnimeMaterial(0xfdcb6e);
    const backpack = new THREE.Mesh(backpackGeo, backpackMat);
    backpack.position.set(0, 0.8, -0.4);
    backpack.castShadow = true;
    const backpackWithOutline = addOutline(backpack, 0.02);
    character.add(backpackWithOutline);
    
    // Legs (dark pants)
    const legGeo = new THREE.BoxGeometry(0.3, 0.8, 0.3);
    const legMat = createAnimeMaterial(0x2d3436);
    
    const leftLeg = new THREE.Mesh(legGeo, legMat);
    leftLeg.position.set(-0.2, -0.4, 0);
    leftLeg.castShadow = true;
    const leftLegOutline = addOutline(leftLeg, 0.02);
    character.add(leftLegOutline);
    
    const rightLeg = new THREE.Mesh(legGeo, legMat);
    rightLeg.position.set(0.2, -0.4, 0);
    rightLeg.castShadow = true;
    const rightLegOutline = addOutline(rightLeg, 0.02);
    character.add(rightLegOutline);
    
    // Arms
    const armGeo = new THREE.BoxGeometry(0.25, 0.8, 0.25);
    const armMat = createAnimeMaterial(0xffdcb6);
    
    const leftArm = new THREE.Mesh(armGeo, armMat);
    leftArm.position.set(-0.55, 0.6, 0);
    leftArm.castShadow = true;
    const leftArmOutline = addOutline(leftArm, 0.02);
    character.add(leftArmOutline);
    
    const rightArm = new THREE.Mesh(armGeo, armMat);
    rightArm.position.set(0.55, 0.6, 0);
    rightArm.castShadow = true;
    const rightArmOutline = addOutline(rightArm, 0.02);
    character.add(rightArmOutline);
    
    character.scale.set(1.5, 1.5, 1.5);
    character.position.set(0, 50, 0);
    
    return character;
}

// ===== GROUND CREATION =====
function createGround() {
    const groundGroup = new THREE.Group();
    const segments = 150;
    const width = 40;
    
    for (let i = 0; i < segments; i++) {
        const z = -i * (WORLD_LENGTH / segments);
        const nextZ = -(i + 1) * (WORLD_LENGTH / segments);
        
        const x1 = getPathX(z);
        const x2 = getPathX(nextZ);
        
        const planeGeo = new THREE.PlaneGeometry(width, WORLD_LENGTH / segments, 10, 1);
        const planeMat = createAnimeMaterial(0x34495e);
        const plane = new THREE.Mesh(planeGeo, planeMat);
        
        plane.rotation.x = -Math.PI / 2;
        plane.position.set((x1 + x2) / 2, 0, (z + nextZ) / 2);
        plane.receiveShadow = true;
        
        const planeWithOutline = addOutline(plane, 0.01);
        groundGroup.add(planeWithOutline);
    }
    
    return groundGroup;
}

// ===== ZONE 1: INTRO =====
function createIntroZone() {
    const group = new THREE.Group();
    
    // Platform
    const platformGeo = new THREE.CylinderGeometry(5, 5, 0.5, 32);
    const platformMat = createAnimeMaterial(0x00d9ff, 0x00d9ff, 0.3);
    const platform = new THREE.Mesh(platformGeo, platformMat);
    platform.position.set(getPathX(-10), 0.25, -10);
    platform.receiveShadow = true;
    group.add(addOutline(platform, 0.015));
    
    // Cyan ring
    const ringGeo = new THREE.TorusGeometry(3, 0.3, 16, 50);
    const ringMat = createAnimeMaterial(0x00d9ff, 0x00d9ff, 0.8);
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.position.set(getPathX(-10), 5, -10);
    ring.rotation.x = Math.PI / 2;
    group.add(ring);
    
    return group;
}

// ===== ZONE 2: ABOUT =====
function createAboutZone() {
    const group = new THREE.Group();
    const startZ = -25;
    const endZ = -65;
    
    // Trees
    for (let i = 0; i < 12; i++) {
        const z = startZ + (endZ - startZ) * (i / 11);
        const x = getPathX(z) + (Math.random() - 0.5) * 15;
        
        const trunkGeo = new THREE.CylinderGeometry(0.3, 0.4, 2, 8);
        const trunkMat = createAnimeMaterial(0x6d4c41);
        const trunk = new THREE.Mesh(trunkGeo, trunkMat);
        trunk.position.set(x, 1, z);
        trunk.castShadow = true;
        group.add(addOutline(trunk, 0.02));
        
        const leavesGeo = new THREE.SphereGeometry(1.2, 8, 8);
        const leavesMat = createAnimeMaterial(0x27ae60);
        const leaves = new THREE.Mesh(leavesGeo, leavesMat);
        leaves.position.set(x, 3, z);
        leaves.castShadow = true;
        group.add(addOutline(leaves, 0.02));
    }
    
    // Green orbs
    for (let i = 0; i < 25; i++) {
        const z = startZ + (endZ - startZ) * Math.random();
        const x = getPathX(z) + (Math.random() - 0.5) * 20;
        const y = 0.5 + Math.random() * 3;
        
        const orbGeo = new THREE.SphereGeometry(0.3, 16, 16);
        const orbMat = createAnimeMaterial(0x2ecc71, 0x2ecc71, 0.5);
        const orb = new THREE.Mesh(orbGeo, orbMat);
        orb.position.set(x, y, z);
        group.add(orb);
    }
    
    return group;
}

// ===== ZONE 3: EXPERIENCE =====
function createExperienceZone() {
    const group = new THREE.Group();
    const startZ = -65;
    const endZ = -115;
    
    // Buildings
    for (let i = 0; i < 20; i++) {
        const z = startZ + (endZ - startZ) * (i / 19);
        const pathX = getPathX(z);
        const side = i % 2 === 0 ? 1 : -1;
        const distance = 8 + Math.random() * 7;
        const x = pathX + side * distance;
        
        const height = 3 + Math.random() * 8;
        const width = 1 + Math.random() * 1.5;
        
        const buildingGeo = new THREE.BoxGeometry(width, height, width);
        const buildingMat = createAnimeMaterial(0x7f8c8d);
        const building = new THREE.Mesh(buildingGeo, buildingMat);
        building.position.set(x, height / 2, z);
        building.scale.set(1.5, 1.5, 1.5);
        building.castShadow = true;
        building.receiveShadow = true;
        group.add(addOutline(building, 0.03));
    }
    
    return group;
}

// ===== ZONE 4: PROJECTS =====
function createProjectsZone() {
    const group = new THREE.Group();
    const startZ = -115;
    const endZ = -175;
    
    // Cyan holographic floor
    const floorGeo = new THREE.PlaneGeometry(60, Math.abs(endZ - startZ), 20, 20);
    const floorMat = new THREE.MeshBasicMaterial({
        color: 0x00d9ff,
        transparent: true,
        opacity: 0.2,
        wireframe: true
    });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(getPathX((startZ + endZ) / 2), 0.1, (startZ + endZ) / 2);
    group.add(floor);
    
    // Tech pillars
    for (let i = 0; i < 6; i++) {
        const z = startZ + (endZ - startZ) * (i / 5);
        const x = getPathX(z) + (i % 2 === 0 ? -6 : 6);
        
        const pillarGeo = new THREE.CylinderGeometry(0.5, 0.5, 6, 8);
        const pillarMat = createAnimeMaterial(0x00d9ff, 0x00d9ff, 0.5);
        const pillar = new THREE.Mesh(pillarGeo, pillarMat);
        pillar.position.set(x, 3, z);
        pillar.castShadow = true;
        group.add(addOutline(pillar, 0.02));
        
        // Top cube
        const cubeGeo = new THREE.BoxGeometry(1, 1, 1);
        const cubeMat = createAnimeMaterial(0xff00ff, 0xff00ff, 0.3);
        const cube = new THREE.Mesh(cubeGeo, cubeMat);
        cube.position.set(x, 6.5, z);
        group.add(cube);
    }
    
    return group;
}

// ===== ZONE 5: SKILLS =====
function createSkillsZone() {
    const group = new THREE.Group();
    const centerZ = -200;
    const centerX = getPathX(centerZ);
    
    // Magenta wireframe core
    const coreGeo = new THREE.IcosahedronGeometry(3, 1);
    const coreMat = new THREE.MeshBasicMaterial({
        color: 0xff00ff,
        wireframe: true,
        transparent: true,
        opacity: 0.8
    });
    const core = new THREE.Mesh(coreGeo, coreMat);
    core.position.set(centerX, 4, centerZ);
    group.add(core);
    
    // Orbiting orbs
    for (let i = 0; i < 10; i++) {
        const angle = (i / 10) * Math.PI * 2;
        const radius = 5;
        const x = centerX + Math.cos(angle) * radius;
        const z = centerZ + Math.sin(angle) * radius;
        
        const orbGeo = new THREE.SphereGeometry(0.4, 16, 16);
        const orbMat = createAnimeMaterial(0xff00ff, 0xff00ff, 0.6);
        const orb = new THREE.Mesh(orbGeo, orbMat);
        orb.position.set(x, 4, z);
        orb.userData.angle = angle;
        orb.userData.radius = radius;
        orb.userData.centerX = centerX;
        orb.userData.centerZ = centerZ;
        group.add(orb);
    }
    
    return group;
}

// ===== ZONE 6: EDUCATION =====
function createEducationZone() {
    const group = new THREE.Group();
    const centerZ = -245;
    const centerX = getPathX(centerZ);
    
    // Gold monument
    const monumentGeo = new THREE.ConeGeometry(2, 5, 4);
    const monumentMat = createAnimeMaterial(0xffd700, 0xffd700, 0.4);
    const monument = new THREE.Mesh(monumentGeo, monumentMat);
    monument.position.set(centerX, 2.5, centerZ);
    monument.castShadow = true;
    group.add(addOutline(monument, 0.02));
    
    // Columns
    for (let i = 0; i < 4; i++) {
        const angle = (i / 4) * Math.PI * 2;
        const radius = 4;
        const x = centerX + Math.cos(angle) * radius;
        const z = centerZ + Math.sin(angle) * radius;
        
        const columnGeo = new THREE.CylinderGeometry(0.4, 0.4, 4, 8);
        const columnMat = createAnimeMaterial(0xffd700);
        const column = new THREE.Mesh(columnGeo, columnMat);
        column.position.set(x, 2, z);
        column.castShadow = true;
        group.add(addOutline(column, 0.02));
    }
    
    return group;
}

// ===== ZONE 7: CONTACT =====
function createContactZone() {
    const group = new THREE.Group();
    const centerZ = -282;
    const centerX = getPathX(centerZ);
    
    // Blue portal
    const portalGeo = new THREE.TorusGeometry(4, 0.5, 16, 50);
    const portalMat = new THREE.MeshBasicMaterial({
        color: 0x00d9ff,
        transparent: true,
        opacity: 0.7
    });
    const portal = new THREE.Mesh(portalGeo, portalMat);
    portal.position.set(centerX, 4, centerZ);
    portal.rotation.y = Math.PI / 2;
    group.add(portal);
    
    // Portal particles
    for (let i = 0; i < 100; i++) {
        const angle = Math.random() * Math.PI * 2;
        const radius = Math.random() * 4;
        const x = centerX + Math.cos(angle) * radius;
        const z = centerZ + Math.sin(angle) * radius;
        const y = Math.random() * 8;
        
        const particleGeo = new THREE.SphereGeometry(0.1, 8, 8);
        const particleMat = createAnimeMaterial(0x00d9ff, 0x00d9ff, 0.8);
        const particle = new THREE.Mesh(particleGeo, particleMat);
        particle.position.set(x, y, z);
        particle.userData.speed = 0.02 + Math.random() * 0.03;
        group.add(particle);
    }
    
    return group;
}

// ===== PARTICLES =====
function createParticles() {
    const particles = new THREE.Group();
    
    // Dust particles
    const dustGeo = new THREE.BufferGeometry();
    const dustPositions = [];
    for (let i = 0; i < 1000; i++) {
        dustPositions.push(
            (Math.random() - 0.5) * 100,
            Math.random() * 50,
            -Math.random() * WORLD_LENGTH
        );
    }
    dustGeo.setAttribute('position', new THREE.Float32BufferAttribute(dustPositions, 3));
    const dustMat = new THREE.PointsMaterial({
        color: 0xffffff,
        size: 0.1,
        transparent: true,
        opacity: 0.6
    });
    const dust = new THREE.Points(dustGeo, dustMat);
    particles.add(dust);
    
    // Cyan streamers
    for (let i = 0; i < 600; i++) {
        const streamerGeo = new THREE.BoxGeometry(0.05, 1, 0.05);
        const streamerMat = createAnimeMaterial(0x00d9ff, 0x00d9ff, 0.5);
        const streamer = new THREE.Mesh(streamerGeo, streamerMat);
        streamer.position.set(
            (Math.random() - 0.5) * 80,
            30 + Math.random() * 20,
            -Math.random() * WORLD_LENGTH
        );
        streamer.userData.fallSpeed = 0.05 + Math.random() * 0.1;
        particles.add(streamer);
    }
    
    // Stars
    const starGeo = new THREE.BufferGeometry();
    const starPositions = [];
    for (let i = 0; i < 2000; i++) {
        starPositions.push(
            (Math.random() - 0.5) * 200,
            20 + Math.random() * 80,
            -Math.random() * WORLD_LENGTH - 50
        );
    }
    starGeo.setAttribute('position', new THREE.Float32BufferAttribute(starPositions, 3));
    const starMat = new THREE.PointsMaterial({
        color: 0xffffff,
        size: 0.2,
        transparent: true,
        opacity: 0.8
    });
    const stars = new THREE.Points(starGeo, starMat);
    particles.add(stars);
    
    return particles;
}

// ===== SIGNBOARDS (NEW FEATURE) =====
function createSignboards() {
    const signboards = new THREE.Group();
    
    const zones = [
        { name: '📖 ABOUT ME', z: -20, color: 0x2ecc71 },
        { name: '💼 EXPERIENCE', z: -55, color: 0xff6348 },
        { name: '🚀 PROJECTS', z: -110, color: 0xe84393 },
        { name: '⚡ SKILLS', z: -165, color: 0xffd700 },
        { name: '🎓 EDUCATION', z: -210, color: 0x00d9ff },
        { name: '📧 CONTACT', z: -255, color: 0xff00ff }
    ];
    
    zones.forEach(zone => {
        // Signboard post
        const postGeo = new THREE.CylinderGeometry(0.15, 0.15, 4, 8);
        const postMat = createAnimeMaterial(0x6d4c41);
        const post = new THREE.Mesh(postGeo, postMat);
        post.position.set(getPathX(zone.z) + 8, 2, zone.z);
        post.castShadow = true;
        signboards.add(addOutline(post, 0.02));
        
        // Sign board - dark matte background
        const boardGeo = new THREE.BoxGeometry(5, 2, 0.2);
        const boardMat = new THREE.MeshToonMaterial({
            color: 0x1a1a2e,
            emissive: 0x000000
        });
        const board = new THREE.Mesh(boardGeo, boardMat);
        board.position.set(getPathX(zone.z) + 8, 5, zone.z);
        board.castShadow = true;
        signboards.add(addOutline(board, 0.02));
        
        // Create text canvas - black background, white text
        const canvas = document.createElement('canvas');
        canvas.width = 2048;
        canvas.height = 1024;
        const ctx = canvas.getContext('2d');
        
        // Pure black background
        ctx.fillStyle = '#000000';
        ctx.fillRect(0, 0, 2048, 1024);
        
        // Thick colored border
        ctx.strokeStyle = '#' + zone.color.toString(16).padStart(6, '0');
        ctx.lineWidth = 30;
        ctx.strokeRect(15, 15, 2018, 994);
        
        // Draw text - HUGE and BOLD
        ctx.font = 'bold 140px Orbitron, Arial';
        ctx.fillStyle = '#ffffff';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(zone.name, 1024, 512);
        
        const texture = new THREE.CanvasTexture(canvas);
        texture.needsUpdate = true;
        texture.minFilter = THREE.LinearFilter;
        texture.magFilter = THREE.LinearFilter;
        
        // Use basic material - no lighting interference
        const textMat = new THREE.MeshBasicMaterial({
            map: texture,
            side: THREE.DoubleSide
        });
        const textGeo = new THREE.PlaneGeometry(4.9, 1.95);
        const textMesh = new THREE.Mesh(textGeo, textMat);
        textMesh.position.set(getPathX(zone.z) + 8, 5, zone.z + 0.12);
        signboards.add(textMesh);
    });
    
    return signboards;
}

// ===== SCROLL & CAMERA =====
function updateScroll() {
    const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
    scrollProgress = window.scrollY / maxScroll;
    
    // Update progress bar
    const progressFill = document.getElementById('progress-fill');
    if (progressFill) {
        progressFill.style.height = `${scrollProgress * 100}%`;
    }
    
    // Update zone
    updateZone();
}

function updateZone() {
    const zones = [
        { name: 'INTRO', icon: '👨‍💻', desc: 'Introduction', start: 0, end: 0.14 },
        { name: 'ABOUT', icon: '📖', desc: 'About Me', start: 0.14, end: 0.28 },
        { name: 'EXPERIENCE', icon: '💼', desc: 'Work Experience', start: 0.28, end: 0.48 },
        { name: 'PROJECTS', icon: '🚀', desc: 'My Projects', start: 0.48, end: 0.68 },
        { name: 'SKILLS', icon: '⚡', desc: 'Technical Skills', start: 0.68, end: 0.82 },
        { name: 'EDUCATION', icon: '🎓', desc: 'Education & Achievements', start: 0.82, end: 0.92 },
        { name: 'CONTACT', icon: '📧', desc: 'Get In Touch', start: 0.92, end: 1.0 }
    ];
    
    let currentZoneIndex = 0;
    for (let i = 0; i < zones.length; i++) {
        if (scrollProgress >= zones[i].start && scrollProgress <= zones[i].end) {
            currentZoneIndex = i;
            break;
        }
    }
    
    const currentZone = zones[currentZoneIndex];
    
    // Update section indicator (new feature)
    const sectionIcon = document.getElementById('section-icon');
    const sectionName = document.getElementById('section-name');
    if (sectionIcon && sectionName) {
        sectionIcon.textContent = currentZone.icon;
        sectionName.textContent = currentZone.name;
    }
    
    // Update old zone indicator
    const zoneName = document.getElementById('zone-name');
    if (zoneName) {
        zoneName.textContent = currentZone.name;
    }
    
    // Update progress dots
    document.querySelectorAll('.progress-dot').forEach((dot, index) => {
        dot.classList.toggle('active', index === currentZoneIndex);
    });
    
    // Show/hide content panels
    document.querySelectorAll('.content-panel').forEach((panel, index) => {
        panel.classList.toggle('visible', index === currentZoneIndex);
    });
}

// ===== ANIMATION =====
function animate() {
    requestAnimationFrame(animate);
    animationTime += 0.016;
    
    // Character movement
    if (character) {
        const charZ = -scrollProgress * WORLD_LENGTH;
        const charX = getPathX(charZ);
        
        // Spin descent
        if (!spinDescentComplete && character.position.y > 1) {
            character.position.y -= 0.3;
            character.rotation.y += 0.1;
            if (character.position.y <= 1) {
                spinDescentComplete = true;
                character.position.y = 1;
            }
        } else {
            character.position.y = 1;
        }
        
        character.position.x = charX;
        character.position.z = charZ;
        
        // Character rotation
        const nextZ = charZ - LOOK_AHEAD;
        const nextX = getPathX(nextZ);
        character.rotation.y = Math.PI + Math.atan2(nextX - charX, -LOOK_AHEAD);
        
        // Walking animation
        if (spinDescentComplete) {
            if (character.children[3]) {
                character.children[3].children[0].rotation.x = Math.sin(animationTime * 5) * 0.3;
            }
            if (character.children[4]) {
                character.children[4].children[0].rotation.x = Math.sin(animationTime * 5 + Math.PI) * 0.3;
            }
        }
        
        // Camera following
        targetCameraX = charX;
        targetCameraZ = charZ + CAMERA_DISTANCE;
        
        currentCameraX += (targetCameraX - currentCameraX) * CAMERA_SMOOTH;
        currentCameraZ += (targetCameraZ - currentCameraZ) * CAMERA_SMOOTH;
        
        camera.position.set(currentCameraX, CAMERA_HEIGHT, currentCameraZ);
        camera.lookAt(charX, 2, charZ);
    }
    
    // Animate particles
    if (particleSystem) {
        particleSystem.children.forEach(child => {
            if (child.userData.fallSpeed) {
                child.position.y -= child.userData.fallSpeed;
                if (child.position.y < 0) {
                    child.position.y = 50;
                }
            }
            if (child.userData.speed) {
                child.position.y += child.userData.speed;
                if (child.position.y > 8) {
                    child.position.y = 0;
                }
            }
        });
    }
    
    // Animate skills orbs
    scene.children.forEach(child => {
        if (child.userData && child.userData.angle !== undefined) {
            child.userData.angle += 0.01;
            const x = child.userData.centerX + Math.cos(child.userData.angle) * child.userData.radius;
            const z = child.userData.centerZ + Math.sin(child.userData.angle) * child.userData.radius;
            child.position.x = x;
            child.position.z = z;
        }
        
        // Animate signboards (bobbing and glowing)
        if (child.userData && child.userData.isSignboardGlow) {
            child.material.opacity = 0.2 + Math.sin(animationTime * 2) * 0.1;
        }
        if (child.userData && child.userData.isSignboardArrow) {
            child.position.y = child.userData.originalY + Math.sin(animationTime * 3) * 0.2;
        }
    });
    
    composer.render();
}

// ===== UI GENERATION =====
async function loadConfig() {
    try {
        console.log('Loading config.json...');
        const response = await fetch('config.json');
        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }
        config = await response.json();
        console.log('Config loaded successfully:', config);
        return config;
    } catch (error) {
        console.error('Error loading config:', error);
        alert('Error loading configuration. Please check console.');
        throw error;
    }
}

function generateContentPanels() {
    const container = document.getElementById('content-panels');
    if (!container || !config) return;
    
    // Intro panel
    let html = `
        <div class="content-panel" data-zone="0">
            <h2 class="panel-title">${config.personal.avatar} ${config.personal.name}</h2>
            ${config.personal.status ? `
                <div class="status-badge" style="background: ${config.personal.status.gradient}; display: inline-block; padding: 8px 16px; border-radius: 20px; margin: 10px 0; font-weight: bold; font-size: 0.9rem;">
                    ${config.personal.status.available ? '🟢' : '🔴'} ${config.personal.status.message}
                </div>
            ` : ''}
            <div class="panel-content">
                <p><strong>${config.personal.title}</strong></p>
                ${config.personal.bio.map(text => `<p>${text}</p>`).join('')}
                <div class="stat-grid">
                    ${config.personal.stats.map(stat => `
                        <div class="stat-item">
                            <div class="stat-value">${stat.value}</div>
                            <div class="stat-label">${stat.label}</div>
                        </div>
                    `).join('')}
                </div>
                ${config.personal.resumeUrl ? `
                    <div style="margin-top: 20px;">
                        <a href="${config.personal.resumeUrl}" target="_blank" class="action-button" style="display: inline-block; padding: 12px 24px; background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; text-decoration: none; border-radius: 8px; font-weight: bold; margin-right: 10px; transition: transform 0.3s;">
                            📄 Download Resume
                        </a>
                        <button onclick="copyEmail()" class="action-button" style="padding: 12px 24px; background: linear-gradient(135deg, #f093fb 0%, #f5576c 100%); color: white; border: none; border-radius: 8px; font-weight: bold; cursor: pointer; transition: transform 0.3s;">
                            📧 Copy Email
                        </button>
                    </div>
                ` : ''}
            </div>
        </div>
    `;
    
    // About panel (same as intro for this design)
    html += `
        <div class="content-panel" data-zone="1">
            <h2 class="panel-title">ABOUT ME</h2>
            <div class="panel-content">
                ${config.personal.bio.map(text => `<p>${text}</p>`).join('')}
            </div>
        </div>
    `;
    
    // Experience panel
    html += `
        <div class="content-panel" data-zone="2">
            <h2 class="panel-title">EXPERIENCE</h2>
            <div class="panel-content">
                ${config.experience.map(exp => `
                    <div class="experience-item">
                        <div class="item-header">
                            <div>
                                <div class="item-title">${exp.title}</div>
                                <div class="item-company">${exp.company}</div>
                            </div>
                            <div class="item-period">${exp.period}</div>
                        </div>
                        <div class="item-description">${exp.description}</div>
                    </div>
                `).join('')}
            </div>
        </div>
    `;
    
    // Projects panel
    html += `
        <div class="content-panel" data-zone="3">
            <h2 class="panel-title">PROJECTS</h2>
            <div class="panel-content">
                ${config.projects.map(proj => `
                    <div class="project-item">
                        <div class="project-emoji">${proj.emoji}</div>
                        <div class="item-title">${proj.name}</div>
                        <div class="item-description">${proj.description}</div>
                        <div class="project-tags">
                            ${proj.tags.map(tag => `<span class="project-tag">${tag}</span>`).join('')}
                        </div>
                    </div>
                `).join('')}
            </div>
        </div>
    `;
    
    // Skills panel
    html += `
        <div class="content-panel" data-zone="4">
            <h2 class="panel-title">SKILLS</h2>
            <div class="panel-content">
                ${config.techStack ? `
                    <div style="margin-bottom: 30px;">
                        <div class="skill-category-title">${config.techStack.title}</div>
                        <p style="margin-bottom: 20px; opacity: 0.8;">${config.techStack.description}</p>
                        <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(140px, 1fr)); gap: 15px; margin-bottom: 30px;">
                            ${config.techStack.featured.map(tech => `
                                <div class="tech-card" style="background: linear-gradient(135deg, rgba(${parseInt(tech.color.slice(1,3),16)}, ${parseInt(tech.color.slice(3,5),16)}, ${parseInt(tech.color.slice(5,7),16)}, 0.2), rgba(${parseInt(tech.color.slice(1,3),16)}, ${parseInt(tech.color.slice(3,5),16)}, ${parseInt(tech.color.slice(5,7),16)}, 0.05)); padding: 20px; border-radius: 12px; text-align: center; border: 2px solid rgba(${parseInt(tech.color.slice(1,3),16)}, ${parseInt(tech.color.slice(3,5),16)}, ${parseInt(tech.color.slice(5,7),16)}, 0.3); transition: all 0.3s;">
                                    <div style="font-size: 2.5rem; margin-bottom: 8px;">${tech.icon}</div>
                                    <div style="font-weight: bold; margin-bottom: 4px;">${tech.name}</div>
                                    <div style="font-size: 0.85rem; opacity: 0.7;">${tech.yearsOfExp} exp</div>
                                </div>
                            `).join('')}
                        </div>
                    </div>
                ` : ''}
                ${config.skills.map(category => `
                    <div class="skill-category">
                        <div class="skill-category-title">${category.category}</div>
                        ${category.items.map(skill => `
                            <div class="skill-item">
                                <div class="skill-name">
                                    <span>${skill.name}</span>
                                    <span>${skill.level}%</span>
                                </div>
                                <div class="skill-bar">
                                    <div class="skill-fill" style="width: ${skill.level}%"></div>
                                </div>
                            </div>
                        `).join('')}
                    </div>
                `).join('')}
            </div>
        </div>
    `;
    
    // Education panel
    html += `
        <div class="content-panel" data-zone="5">
            <h2 class="panel-title">EDUCATION</h2>
            <div class="panel-content">
                ${config.education.map(edu => `
                    <div class="education-item">
                        <div class="project-emoji">${edu.icon}</div>
                        <div class="item-title">${edu.degree}</div>
                        <div class="item-company">${edu.institution}</div>
                        <div class="item-period">${edu.period}</div>
                        <div class="item-description">${edu.description}</div>
                    </div>
                `).join('')}
                <div style="margin-top: 30px;">
                    <div class="skill-category-title">Achievements</div>
                    ${config.achievements ? config.achievements.map(ach => `<p>• ${ach}</p>`).join('') : ''}
                </div>
                <div style="margin-top: 20px;">
                    <div class="skill-category-title">Certifications</div>
                    ${config.certifications.map(cert => `<p>• ${cert}</p>`).join('')}
                </div>
            </div>
        </div>
    `;
    
    // Contact panel
    html += `
        <div class="content-panel" data-zone="6">
            <h2 class="panel-title">CONTACT</h2>
            <div class="panel-content">
                <p><strong>${config.contact.greeting}</strong></p>
                <p>${config.contact.message}</p>
                <div class="contact-links">
                    ${config.contact.links.map(link => `
                        <a href="${link.url}" class="contact-link" target="_blank">
                            <span class="contact-icon">${link.icon}</span>
                            <span class="contact-text">${link.text}</span>
                        </a>
                    `).join('')}
                </div>
            </div>
        </div>
    `;
    
    container.innerHTML = html;
}

// ===== INITIALIZATION =====
async function init() {
    try {
        console.log('Starting initialization...');
        
        // Show loading
        const loadingScreen = document.getElementById('loading-screen');
        const loadingProgress = document.getElementById('loading-progress');
        const loadingPercent = document.getElementById('loading-percent');
        
        if (!loadingScreen || !loadingProgress || !loadingPercent) {
            console.error('Loading screen elements not found');
            return;
        }
        
        let progress = 0;
        const loadingInterval = setInterval(() => {
            progress += 5;
            if (progress <= 100) {
                loadingProgress.style.width = `${progress}%`;
                loadingPercent.textContent = `${progress}%`;
            }
        }, 50);
        
        console.log('Loading config...');
        // Load config
        await loadConfig();
        
        console.log('Creating 3D world...');
        // Create world
        const ground = createGround();
        scene.add(ground);
        
        character = createCharacter();
        scene.add(character);
        
        scene.add(createIntroZone());
        scene.add(createAboutZone());
        scene.add(createExperienceZone());
        scene.add(createProjectsZone());
        
        const skillsZone = createSkillsZone();
        skillsZone.children.forEach(child => {
            scene.add(child);
        });
        
        scene.add(createEducationZone());
        scene.add(createContactZone());
        
        // Add signboards
        scene.add(createSignboards());
        
        particleSystem = createParticles();
        scene.add(particleSystem);
        
        console.log('Generating UI...');
        // Generate UI
        generateContentPanels();
        
        // Finish loading
        clearInterval(loadingInterval);
        loadingProgress.style.width = '100%';
        loadingPercent.textContent = '100%';
        
        console.log('Initialization complete!');
        
        setTimeout(() => {
            loadingScreen.classList.add('hidden');
            setTimeout(() => {
                const introScreen = document.getElementById('intro-screen');
                introScreen.classList.add('active');
            }, 500);
        }, 500);
        
        // Start button
        const startBtn = document.getElementById('start-btn');
        if (startBtn) {
            startBtn.addEventListener('click', () => {
                console.log('Start button clicked');
                const introScreen = document.getElementById('intro-screen');
                introScreen.classList.add('hidden');
                
                // Enable scrolling
                document.body.style.height = '500vh';
                window.addEventListener('scroll', updateScroll);
                updateScroll();
                animate();
            });
        } else {
            console.error('Start button not found');
        }
    } catch (error) {
        console.error('Initialization error:', error);
        alert('Error initializing 3D portfolio. Please check console for details.');
    }
}

// ===== EVENT LISTENERS SETUP =====
function setupEventListeners() {
    // Window resize
    window.addEventListener('resize', () => {
        if (camera && renderer && composer) {
            camera.aspect = window.innerWidth / window.innerHeight;
            camera.updateProjectionMatrix();
            renderer.setSize(window.innerWidth, window.innerHeight);
            composer.setSize(window.innerWidth, window.innerHeight);
        }
    });

    // Mouse drag rotation
    window.addEventListener('mousedown', (e) => {
        isDragging = true;
        previousMouseX = e.clientX;
    });

    window.addEventListener('mousemove', (e) => {
        if (isDragging && character) {
            const deltaX = e.clientX - previousMouseX;
            cameraAngle += deltaX * 0.005;
            previousMouseX = e.clientX;
        }
    });

    window.addEventListener('mouseup', () => {
        isDragging = false;
    });
}

// ===== UTILITY FUNCTIONS =====
function copyEmail() {
    const email = 'pavandimpu1234@gmail.com';
    navigator.clipboard.writeText(email).then(() => {
        // Create toast notification
        const toast = document.createElement('div');
        toast.textContent = '✓ Email copied to clipboard!';
        toast.style.cssText = `
            position: fixed;
            top: 20px;
            right: 20px;
            background: linear-gradient(135deg, #00ff88 0%, #00cc66 100%);
            color: white;
            padding: 15px 25px;
            border-radius: 8px;
            font-weight: bold;
            z-index: 10000;
            animation: slideIn 0.3s ease-out;
            box-shadow: 0 4px 20px rgba(0, 255, 136, 0.4);
        `;
        document.body.appendChild(toast);
        
        setTimeout(() => {
            toast.style.animation = 'slideOut 0.3s ease-out';
            setTimeout(() => toast.remove(), 300);
        }, 2500);
    }).catch(err => {
        console.error('Failed to copy email:', err);
        alert('Email: pavandimpu1234@gmail.com');
    });
}

// Make copyEmail available globally
window.copyEmail = copyEmail;