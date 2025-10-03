import * as THREE from 'three';

// 1. Inicializace scény, kamery a rendereru
const scene = new THREE.Scene();

// Použití OrthographicCamera pro 2D mapování bez perspektivy
const aspect = window.innerWidth / window.innerHeight;
const frustumSize = 5;
const camera = new THREE.OrthographicCamera(frustumSize * aspect / -2, frustumSize * aspect / 2, frustumSize / 2, frustumSize / -2, 0.1, 1000);
const renderer = new THREE.WebGLRenderer();

// Nastavení velikosti rendereru a připojení do DOMu
renderer.setSize(window.innerWidth, window.innerHeight);
document.body.appendChild(renderer.domElement);

camera.position.z = 5;

// 2. Vytvoření animační smyčky
function animate() {
    requestAnimationFrame(animate);
    renderer.render(scene, camera);
}

const raycaster = new THREE.Raycaster();
const mouse = new THREE.Vector2();
let cornerHandles = [];
let draggedHandle = null;
let currentLayer = null;

// Funkce pro vytvoření nové mapovací vrstvy
function createMediaLayer(file) {
    // Odstranění předchozí vrstvy a jejích handle, pokud existují
    if (currentLayer) {
        scene.remove(currentLayer);
        currentLayer.geometry.dispose();
        if (currentLayer.material.map) {
            currentLayer.material.map.dispose();
        }
        currentLayer.material.dispose();
    }
    cornerHandles.forEach(handle => scene.remove(handle));
    cornerHandles = [];

    const url = URL.createObjectURL(file);
    let texture;

    if (file.type.startsWith('video/')) {
        const video = document.createElement('video');
        video.src = url;
        video.autoplay = true;
        video.loop = true;
        video.muted = true; // Nutné pro autoplay ve většině prohlížečů
        video.play();
        texture = new THREE.VideoTexture(video);
    } else if (file.type.startsWith('image/')) {
        texture = new THREE.TextureLoader().load(url);
    } else {
        console.error("Unsupported file type");
        return;
    }

    // Nastavení, aby se textura neopakovala
    texture.wrapS = THREE.ClampToEdgeWrapping;
    texture.wrapT = THREE.ClampToEdgeWrapping;
    texture.minFilter = THREE.LinearFilter;

    const geometry = new THREE.PlaneGeometry(4, 2.25); // Poměr stran 16:9
    const material = new THREE.MeshBasicMaterial({ map: texture, transparent: true });

    currentLayer = new THREE.Mesh(geometry, material);
    scene.add(currentLayer);

    // Vytvoření bodů pro ovládání rohů
    const handleGeometry = new THREE.SphereGeometry(0.075, 16, 16); // Zmenšené body
    const handleMaterial = new THREE.MeshBasicMaterial({ color: 0xff0000 });
    const activeHandleMaterial = new THREE.MeshBasicMaterial({ color: 0x00ff00 }); // Zelená pro aktivní bod

    const positions = geometry.attributes.position;
    for (let i = 0; i < positions.count; i++) {
        // Klonujeme materiál, aby každý bod měl unikátní instanci
        const handle = new THREE.Mesh(handleGeometry, handleMaterial.clone());
        handle.position.fromBufferAttribute(positions, i);
        handle.userData.vertexIndex = i;
        cornerHandles.push(handle);
        scene.add(handle);
    }
}

function onMouseDown(event) {
    const mouse = new THREE.Vector2(
        (event.clientX / window.innerWidth) * 2 - 1,
        - (event.clientY / window.innerHeight) * 2 + 1
    );
    raycaster.setFromCamera(mouse, camera);
    const intersects = raycaster.intersectObjects(cornerHandles);

    if (intersects.length > 0) {
        draggedHandle = intersects[0].object;
        draggedHandle.material = activeHandleMaterial; // Vizuální zpětná vazba
    }
}

function onMouseMove(event) {
    if (draggedHandle) {
        // S Orthographic kamerou je převod souřadnic jednodušší
        const vec = new THREE.Vector3();
        vec.set(
            (event.clientX / window.innerWidth) * 2 - 1,
            - (event.clientY / window.innerHeight) * 2 + 1,
            0.5
        );
        vec.unproject(camera);

        draggedHandle.position.copy(vec);

        const positions = currentLayer.geometry.attributes.position;
        const index = draggedHandle.userData.vertexIndex;
        positions.setXYZ(index, vec.x, vec.y, vec.z);
        positions.needsUpdate = true;
    }
}

function onMouseUp() {
    if (draggedHandle) {
        draggedHandle.material = handleMaterial; // Vrácení původního materiálu
    }
    draggedHandle = null;
}

// Event Listeners pro interakci
renderer.domElement.addEventListener('mousedown', onMouseDown);
renderer.domElement.addEventListener('mousemove', onMouseMove);
renderer.domElement.addEventListener('mouseup', onMouseUp);

// Logika pro nahrávání souborů
const fileInput = document.getElementById('file-input');
fileInput.addEventListener('change', (event) => {
    const file = event.target.files[0];
    if (file) {
        createMediaLayer(file);
    }
});

// Logika pro Fullscreen
const fullscreenBtn = document.getElementById('fullscreen-btn');
fullscreenBtn.addEventListener('click', () => {
    const canvas = renderer.domElement;
    if (canvas.requestFullscreen) {
        canvas.requestFullscreen();
    } else if (canvas.mozRequestFullScreen) {
        canvas.mozRequestFullScreen();
    } else if (canvas.webkitRequestFullscreen) {
        canvas.webkitRequestFullscreen();
    } else if (canvas.msRequestFullscreen) {
        canvas.msRequestFullscreen();
    }
});

// Zajištění responzivity canvasu při změně velikosti okna
window.addEventListener('resize', () => {
    const aspect = window.innerWidth / window.innerHeight;
    camera.left = frustumSize * aspect / -2;
    camera.right = frustumSize * aspect / 2;
    camera.top = frustumSize / 2;
    camera.bottom = frustumSize / -2;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
});

// Spuštění animace
animate();

console.log("Three.js scene initialized.");