import * as THREE from 'three';

/**
 * By Us, For Us (BUFU) — 5-Scene Continuous Heritage Blueprint WebGL Experience
 * Unified light, airy Off-White (#F8FAFC) / Soft Sky (#E0F2FE) / Deep Petrol (#0F766E)
 * architectural blueprint & mist aesthetic across all 5 scenes.
 */
export class Experience {
  constructor(canvas, { reducedMotion = false } = {}) {
    this.canvas = canvas;
    this.reducedMotion = reducedMotion;
    this.progress = 0; // 0..4 continuous
    this.targetMouse = new THREE.Vector2(0, 0);
    this.mouse = new THREE.Vector2(0, 0);
    this.clock = new THREE.Clock();
    this.isDisposed = false;

    this.initRenderer();
    this.initScene();
    this.createBackdrop();
    this.createHeritageTerrain();
    this.createBridgeScene();
    this.createGlobalGlobe();
    this.createCourtyardGrove();
    this.bindEvents();
    this.animate();
  }

  initRenderer() {
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance'
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
  }

  initScene() {
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(
      45,
      window.innerWidth / window.innerHeight,
      0.1,
      120
    );
    this.camera.position.set(0, 0, 10);

    this.ambientLight = new THREE.AmbientLight(0xffffff, 1.15);
    this.scene.add(this.ambientLight);

    this.keyLight = new THREE.DirectionalLight(0xe0f2fe, 1.35);
    this.keyLight.position.set(5, 6, 8);
    this.scene.add(this.keyLight);
  }

  /**
   * Unified Heritage Blueprint & Airy Mist Backdrop across all 5 scenes
   */
  createBackdrop() {
    this.backdropUniforms = {
      uTime: { value: 0 },
      uProgress: { value: 0 },
      uMouse: { value: new THREE.Vector2(0, 0) },
      uResolution: { value: new THREE.Vector2(window.innerWidth, window.innerHeight) }
    };

    const mat = new THREE.ShaderMaterial({
      depthWrite: false,
      depthTest: false,
      uniforms: this.backdropUniforms,
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = vec4(position.xy, 0.9999, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        precision highp float;
        varying vec2 vUv;
        uniform float uTime;
        uniform float uProgress;
        uniform vec2 uMouse;

        float hash(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
        }

        float noise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
            mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
            f.y
          );
        }

        float fbm(vec2 p) {
          float v = 0.0;
          float a = 0.5;
          for (int i = 0; i < 4; i++) {
            v += a * noise(p);
            p = p * 2.02 + vec2(13.1, 7.7);
            a *= 0.5;
          }
          return v;
        }

        void main() {
          vec2 uv = vUv;
          vec2 drift = vec2(uTime * 0.018, uTime * 0.005);
          float cloud = fbm(uv * vec2(3.0, 2.2) + drift + uMouse * 0.05);
          float finePaper = noise(uv * 170.0) * 0.022;

          // Subtle architectural blueprint coordinate grid (very faint)
          float gX = 1.0 - smoothstep(0.0, 0.018, abs(fract(uv.x * 14.0) - 0.5));
          float gY = 1.0 - smoothstep(0.0, 0.018, abs(fract(uv.y * 8.0) - 0.5));
          float archGrid = max(gX, gY) * 0.045;

          vec3 paperWhite = vec3(0.973, 0.980, 0.988); // #F8FAFC
          vec3 softSky    = vec3(0.878, 0.949, 0.996); // #E0F2FE
          vec3 freshMint  = vec3(0.820, 0.980, 0.898); // #D1FAE5
          vec3 petrolTint = vec3(0.059, 0.463, 0.431); // #0F766E

          // Scene 1: Heritage Paper & Dawn Sky Wash
          vec3 col1 = mix(softSky, paperWhite, smoothstep(0.12, 0.88, uv.y)) - finePaper;
          float dawnGlow = exp(-pow((uv.y - 0.32) * 3.2, 2.0));
          col1 = mix(col1, freshMint, dawnGlow * 0.28 + cloud * 0.14);
          col1 = mix(col1, petrolTint, archGrid * 0.65);

          // Scene 2: Pure Architectural Paper & Soft Mist
          vec3 col2 = mix(softSky, paperWhite, smoothstep(0.05, 0.82, uv.y)) - finePaper;
          col2 = mix(col2, vec3(1.0), smoothstep(0.42, 0.82, cloud) * 0.42);
          col2 = mix(col2, petrolTint, archGrid * 1.15);

          // Scene 3: Airy Sky Blue & Translucent Volumetric Clouds
          vec3 col3 = mix(freshMint * 0.5 + paperWhite * 0.5, softSky, uv.y);
          float vol = fbm(uv * vec2(2.6, 3.4) - vec2(uTime * 0.032, 0.0) + uMouse * 0.06);
          col3 = mix(col3, vec3(1.0), smoothstep(0.36, 0.75, vol) * 0.68);
          col3 = mix(col3, petrolTint, smoothstep(0.62, 0.95, cloud) * 0.07);

          // Scene 4: Cartographic Heritage Canvas + Soft Petrol Halo behind Globe
          vec3 col4 = mix(softSky * 0.95, paperWhite, smoothstep(0.1, 0.9, uv.y)) - finePaper;
          float globeHalo = exp(-length((uv - vec2(0.64, 0.50)) * vec2(1.35, 1.0)) * 2.1);
          col4 = mix(col4, mix(softSky, freshMint, 0.45), globeHalo * 0.62);
          col4 = mix(col4, petrolTint, archGrid * 0.95);

          // Scene 5: Sunlit Misty Mint & Paper Courtyard Grove
          vec3 col5 = mix(freshMint * 0.65 + softSky * 0.35, paperWhite, smoothstep(0.15, 0.95, uv.y)) - finePaper;
          float sunGlow = exp(-length((uv - vec2(0.24, 0.86)) * vec2(1.1, 1.3)) * 1.8);
          col5 = mix(col5, vec3(1.0, 0.99, 0.94), sunGlow * (0.55 + cloud * 0.15));
          col5 = mix(col5, petrolTint, smoothstep(0.32, 0.0, uv.y) * 0.14);

          // Smooth cross-dissolve interpolation across progress 0..4
          vec3 col = col1;
          col = mix(col, col2, smoothstep(0.25, 1.0, uProgress));
          col = mix(col, col3, smoothstep(1.35, 2.05, uProgress));
          col = mix(col, col4, smoothstep(2.35, 3.0, uProgress));

          // Soft misty white-mint breath between Scene 4 and Scene 5
          float dip = exp(-pow((uProgress - 3.48) * 5.0, 2.0));
          col = mix(col, col5, smoothstep(3.38, 3.92, uProgress));
          col = mix(col, paperWhite, dip * 0.45);

          // Very soft airy edge vignette (no harsh dark borders)
          float vig = smoothstep(1.25, 0.4, length(uv - 0.5));
          col = mix(col * 0.95, col, vig);

          gl_FragColor = vec4(col, 1.0);
        }
      `
    });

    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
    quad.frustumCulled = false;
    quad.renderOrder = -10;
    this.scene.add(quad);
  }

  /**
   * Scene 1 & Scene 2: Architectural Heritage Ridge & Colonnade Blueprint
   * Rendered in delicate Deep Petrol (#0F766E) & Heritage Navy (#0F172A) ink contours on light canvas
   */
  createHeritageTerrain() {
    this.heritageGroup = new THREE.Group();

    const geo = new THREE.PlaneGeometry(24, 9, 140, 48);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const nx = x * 0.28;
      const ridge =
        Math.sin(nx * 1.1) * 1.15 +
        Math.cos(nx * 2.3 + 0.8) * 0.58 +
        Math.sin(nx * 4.7) * 0.22;
      const archWave = Math.abs(Math.cos(x * 0.85)) * 0.34;
      const falloff = Math.exp(-Math.pow((y + 1.2) * 0.38, 2.0));
      const z = (ridge + archWave) * falloff;
      pos.setZ(i, z);
    }
    geo.computeVertexNormals();

    this.heritageUniforms = {
      uTime: { value: 0 },
      uSketchMix: { value: 0 },
      uDissolve: { value: 0 },
      uOpacity: { value: 1 }
    };

    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: this.heritageUniforms,
      vertexShader: /* glsl */ `
        varying vec3 vNormal;
        varying vec3 vPos;
        varying vec2 vUv;
        void main() {
          vUv = uv;
          vPos = position;
          vNormal = normalize(normalMatrix * normal);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        precision highp float;
        varying vec3 vNormal;
        varying vec3 vPos;
        varying vec2 vUv;

        uniform float uTime;
        uniform float uSketchMix;
        uniform float uDissolve;
        uniform float uOpacity;

        float hash(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
        }

        float noise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
            mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
            f.y
          );
        }

        void main() {
          vec3 viewDir = vec3(0.0, 0.0, 1.0);
          float rim = pow(1.0 - max(dot(normalize(vNormal), viewDir), 0.0), 2.0);
          float topMask = smoothstep(-1.4, 2.1, vPos.y + vPos.z * 0.65);

          // Architectural contour & pencil/blueprint hatching
          float contour = abs(fract((vPos.z * 3.8 + vPos.y * 0.45)) - 0.5);
          float contourLine = 1.0 - smoothstep(0.0, 0.07, contour);

          float hatch = abs(fract((vUv.x * 92.0 + vUv.y * 36.0)) - 0.5);
          float hatchLine = (1.0 - smoothstep(0.0, 0.12, hatch)) * (1.0 - topMask) * 0.36;

          float gridX = 1.0 - smoothstep(0.0, 0.025, abs(fract(vUv.x * 16.0) - 0.5));
          float gridY = 1.0 - smoothstep(0.0, 0.025, abs(fract(vUv.y * 8.0) - 0.5));
          float blueprintGrid = max(gridX, gridY) * 0.18;

          vec3 paperTint   = vec3(0.960, 0.980, 0.992);
          vec3 petrolInk   = vec3(0.059, 0.463, 0.431); // #0F766E
          vec3 navyInk     = vec3(0.058, 0.090, 0.165); // #0F172A
          vec3 skyWash     = vec3(0.220, 0.741, 0.973); // #38BDF8

          // Scene 1: Soft translucent architectural watercolor-blueprint wash
          float inkMask = clamp(contourLine * 0.85 + hatchLine + blueprintGrid, 0.0, 1.0);
          vec3 heroColor = mix(mix(paperTint, skyWash, 0.18), mix(navyInk, petrolInk, 0.65), clamp(inkMask + rim * 0.35, 0.0, 1.0));

          // Scene 2: Pure crisp architectural graphite & petrol blueprint lines
          vec3 sketchColor = mix(paperTint, mix(navyInk, petrolInk, 0.55), inkMask);

          vec3 finalColor = mix(heroColor, sketchColor, uSketchMix);

          // Dissolve into drifting mist
          float mistNoise = noise(vUv * 6.5 + vec2(uTime * 0.08, -uTime * 0.04));
          float dissolveMask = smoothstep(uDissolve - 0.25, uDissolve + 0.15, mistNoise);

          float edgeFade = smoothstep(0.0, 0.16, vUv.x) * smoothstep(1.0, 0.84, vUv.x);
          float bottomFade = smoothstep(0.0, 0.14, vUv.y);
          float baseAlpha = mix(0.24 + inkMask * 0.72, 0.14 + inkMask * 0.84, uSketchMix);

          float alpha = baseAlpha * edgeFade * bottomFade * dissolveMask * uOpacity;
          if (alpha < 0.005) discard;

          gl_FragColor = vec4(finalColor, alpha);
        }
      `
    });

    this.heritageMesh = new THREE.Mesh(geo, mat);
    this.heritageMesh.position.set(0, -1.65, 0);
    this.heritageMesh.rotation.x = -0.34;
    this.heritageGroup.add(this.heritageMesh);

    // Subtle floating petrol/sky blueprint motes
    const pCount = 85;
    const pPos = new Float32Array(pCount * 3);
    for (let i = 0; i < pCount; i++) {
      pPos[i * 3] = (Math.random() - 0.5) * 18;
      pPos[i * 3 + 1] = (Math.random() - 0.5) * 9;
      pPos[i * 3 + 2] = (Math.random() - 0.5) * 5;
    }
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
    this.dawnDustMat = new THREE.PointsMaterial({
      color: 0x0f766e,
      size: 0.055,
      transparent: true,
      opacity: 0.32,
      depthWrite: false
    });
    this.dawnDust = new THREE.Points(pGeo, this.dawnDustMat);
    this.heritageGroup.add(this.dawnDust);

    this.scene.add(this.heritageGroup);
  }

  /**
   * Scene 3: Bridge of Generations — Luminous Mentorship Arcs & Diamond Nodes
   */
  createBridgeScene() {
    this.bridgeGroup = new THREE.Group();
    this.bridgeMaterials = [];

    const arcConfigs = [
      { y: -1.6, peak: 1.5, z: -1.2, color: 0x0f766e, opacity: 0.58 },
      { y: -1.1, peak: 2.1, z: -2.0, color: 0x0284c7, opacity: 0.42 },
      { y: -2.0, peak: 0.9, z: -0.5, color: 0x10b981, opacity: 0.52 }
    ];

    this.bridgeNodes = [];

    arcConfigs.forEach((cfg) => {
      const curve = new THREE.QuadraticBezierCurve3(
        new THREE.Vector3(-9.5, cfg.y, cfg.z),
        new THREE.Vector3(0, cfg.peak, cfg.z + 0.8),
        new THREE.Vector3(9.5, cfg.y + 0.4, cfg.z)
      );

      const points = curve.getPoints(72);
      const lineGeo = new THREE.BufferGeometry().setFromPoints(points);
      const lineMat = new THREE.LineBasicMaterial({
        color: cfg.color,
        transparent: true,
        opacity: 0
      });
      lineMat.userData.baseOpacity = cfg.opacity;
      this.bridgeMaterials.push(lineMat);

      this.bridgeGroup.add(new THREE.Line(lineGeo, lineMat));

      for (let k = 0; k < 5; k++) {
        const nodeGeo = new THREE.OctahedronGeometry(0.085, 0);
        const nodeMat = new THREE.MeshBasicMaterial({
          color: cfg.color,
          transparent: true,
          opacity: 0
        });
        nodeMat.userData.baseOpacity = 0.82;
        this.bridgeMaterials.push(nodeMat);

        const node = new THREE.Mesh(nodeGeo, nodeMat);
        node.userData = {
          curve,
          offset: k / 5,
          speed: 0.032 + Math.random() * 0.015
        };
        this.bridgeNodes.push(node);
        this.bridgeGroup.add(node);
      }
    });

    this.bridgeGroup.visible = false;
    this.scene.add(this.bridgeGroup);
  }

  /**
   * Scene 4: Heritage Cartographic 3D Alumni Globe on Light Canvas
   */
  createGlobalGlobe() {
    this.globeGroup = new THREE.Group();
    this.globeGroup.position.set(2.05, 0.05, -0.8);

    const texCanvas = document.createElement('canvas');
    texCanvas.width = 1024;
    texCanvas.height = 512;
    const ctx = texCanvas.getContext('2d');

    // Light Heritage Sky-Canvas Ocean
    ctx.fillStyle = '#E0F2FE';
    ctx.fillRect(0, 0, 1024, 512);

    // Fine architectural graticule in Deep Petrol
    ctx.strokeStyle = 'rgba(15, 118, 110, 0.24)';
    ctx.lineWidth = 1;
    for (let x = 0; x < 1024; x += 48) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, 512);
      ctx.stroke();
    }
    for (let y = 0; y < 512; y += 48) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(1024, y);
      ctx.stroke();
    }

    // Stylized continents in Deep Petrol & Mint highlights
    const landClusters = [
      [180, 165, 115, 68], [245, 290, 72, 95],
      [485, 155, 88, 52],  [515, 265, 85, 92],
      [675, 175, 145, 78], [785, 345, 68, 46]
    ];
    landClusters.forEach(([cx, cy, rx, ry]) => {
      const grad = ctx.createRadialGradient(cx, cy, 8, cx, cy, Math.max(rx, ry));
      grad.addColorStop(0, '#0F766E');
      grad.addColorStop(0.72, '#14B8A6');
      grad.addColorStop(1, 'rgba(15, 118, 110, 0.0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, 0.18, 0, Math.PI * 2);
      ctx.fill();

      for (let d = 0; d < 9; d++) {
        const angle = (d / 9) * Math.PI * 2 + cx;
        const dist = 0.2 + (d % 3) * 0.22;
        const px = cx + Math.cos(angle) * rx * dist;
        const py = cy + Math.sin(angle) * ry * dist;
        ctx.fillStyle = d % 2 === 0 ? '#0F172A' : '#FFFFFF';
        ctx.beginPath();
        ctx.arc(px, py, 2.6, 0, Math.PI * 2);
        ctx.fill();
      }
    });

    const earthTex = new THREE.CanvasTexture(texCanvas);
    earthTex.colorSpace = THREE.SRGBColorSpace;

    const radius = 2.42;
    const sphereGeo = new THREE.SphereGeometry(radius, 64, 64);
    this.globeMat = new THREE.MeshStandardMaterial({
      map: earthTex,
      roughness: 0.65,
      metalness: 0.08,
      transparent: true,
      opacity: 0
    });
    this.globeMesh = new THREE.Mesh(sphereGeo, this.globeMat);
    this.globeGroup.add(this.globeMesh);

    // Subtle crisp petrol architectural halo ring
    this.haloUniforms = { uOpacity: { value: 0 } };
    const haloMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.BackSide,
      uniforms: this.haloUniforms,
      vertexShader: /* glsl */ `
        varying vec3 vNormal;
        void main() {
          vNormal = normalize(normalMatrix * normal);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        precision highp float;
        varying vec3 vNormal;
        uniform float uOpacity;
        void main() {
          float intensity = pow(0.68 - dot(vNormal, vec3(0.0, 0.0, 1.0)), 2.5);
          vec3 col = mix(vec3(0.059, 0.463, 0.431), vec3(0.220, 0.741, 0.973), 0.55);
          gl_FragColor = vec4(col, clamp(intensity, 0.0, 1.0) * uOpacity * 0.55);
        }
      `
    });
    this.globeGroup.add(new THREE.Mesh(new THREE.SphereGeometry(radius * 1.12, 48, 48), haloMat));

    this.globeArcMaterials = [];
    const latLngToVec3 = (lat, lng, r) => {
      const phi = (90 - lat) * (Math.PI / 180);
      const theta = (lng + 180) * (Math.PI / 180);
      return new THREE.Vector3(
        -r * Math.sin(phi) * Math.cos(theta),
        r * Math.cos(phi),
        r * Math.sin(phi) * Math.sin(theta)
      );
    };

    const routes = [
      [[41.0, 29.0], [51.5, -0.1]],
      [[41.0, 29.0], [40.7, -74.0]],
      [[41.0, 29.0], [52.5, 13.4]],
      [[41.0, 29.0], [35.7, 139.7]],
      [[51.5, -0.1], [37.7, -122.4]],
      [[41.0, 29.0], [1.35, 103.8]]
    ];

    routes.forEach(([start, end], idx) => {
      const vStart = latLngToVec3(start[0], start[1], radius);
      const vEnd = latLngToVec3(end[0], end[1], radius);
      const mid = vStart.clone().add(vEnd).multiplyScalar(0.5).normalize().multiplyScalar(radius * 1.3);
      const curve = new THREE.QuadraticBezierCurve3(vStart, mid, vEnd);
      const arcGeo = new THREE.BufferGeometry().setFromPoints(curve.getPoints(48));
      const arcMat = new THREE.LineBasicMaterial({
        color: idx % 2 === 0 ? 0x0f766e : 0x0f172a,
        transparent: true,
        opacity: 0
      });
      this.globeArcMaterials.push(arcMat);
      this.globeMesh.add(new THREE.Line(arcGeo, arcMat));
    });

    this.globeGroup.visible = false;
    this.scene.add(this.globeGroup);
  }

  /**
   * Scene 5: Airy Sunlit Heritage Courtyard Grove — Soft Petrol Silhouettes, Light Rays & Particles
   */
  createCourtyardGrove() {
    this.groveGroup = new THREE.Group();
    this.groveMaterials = [];

    const treeCount = 20;
    for (let i = 0; i < treeCount; i++) {
      const x = (i / (treeCount - 1) - 0.5) * 19 + (Math.random() - 0.5) * 0.6;
      const z = -1.6 - Math.random() * 5.2;
      const height = 6.5 + Math.random() * 4.5;
      const width = 0.22 + Math.random() * 0.24;

      const trunkGeo = new THREE.CylinderGeometry(width * 0.26, width * 0.62, height, 7);
      const shade = z < -4 ? 0x99f6e4 : 0x0f766e;
      const trunkMat = new THREE.MeshBasicMaterial({
        color: shade,
        transparent: true,
        opacity: 0
      });
      trunkMat.userData.baseOpacity = z < -4 ? 0.22 : 0.16;
      this.groveMaterials.push(trunkMat);

      const trunk = new THREE.Mesh(trunkGeo, trunkMat);
      trunk.position.set(x, -1.8 + height * 0.25, z);
      this.groveGroup.add(trunk);
    }

    // Soft sunlit diagonal rays
    this.rayUniforms = {
      uTime: { value: 0 },
      uOpacity: { value: 0 }
    };
    const rayMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: this.rayUniforms,
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        precision highp float;
        varying vec2 vUv;
        uniform float uTime;
        uniform float uOpacity;
        void main() {
          float beam1 = pow(max(0.0, sin((vUv.x * 5.0 + vUv.y * 1.4) * 3.14159 + uTime * 0.16)), 6.0);
          float beam2 = pow(max(0.0, sin((vUv.x * 3.1 + vUv.y * 1.1) * 3.14159 - uTime * 0.12 + 1.2)), 5.0);
          float rays = (beam1 * 0.55 + beam2 * 0.5) * smoothstep(0.0, 0.85, vUv.y) * smoothstep(1.0, 0.2, vUv.x);
          vec3 col = mix(vec3(1.0, 1.0, 1.0), vec3(0.655, 0.953, 0.816), 0.45);
          gl_FragColor = vec4(col, rays * uOpacity * 0.55);
        }
      `
    });
    const rayPlane = new THREE.Mesh(new THREE.PlaneGeometry(22, 13), rayMat);
    rayPlane.position.set(-1.0, 0.4, -0.6);
    this.groveGroup.add(rayPlane);

    // Drifting sunlit mint/petrol particles
    const count = 150;
    const positions = new Float32Array(count * 3);
    const speeds = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 18;
      positions[i * 3 + 1] = (Math.random() - 0.5) * 11;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 6;
      speeds[i] = 0.16 + Math.random() * 0.36;
    }
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    this.groveParticleSpeeds = speeds;

    this.groveParticleMat = new THREE.PointsMaterial({
      color: 0x0f766e,
      size: 0.07,
      transparent: true,
      opacity: 0,
      depthWrite: false
    });
    this.groveParticles = new THREE.Points(pGeo, this.groveParticleMat);
    this.groveGroup.add(this.groveParticles);

    this.groveGroup.visible = false;
    this.scene.add(this.groveGroup);
  }

  setProgress(value) {
    this.progress = THREE.MathUtils.clamp(value, 0, 4);
  }

  setMouse(nx, ny) {
    this.targetMouse.set(nx, ny);
  }

  bindEvents() {
    this.onResize = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h);
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      this.backdropUniforms.uResolution.value.set(w, h);
    };
    window.addEventListener('resize', this.onResize);
  }

  animate() {
    if (this.isDisposed) return;
    requestAnimationFrame(() => this.animate());

    const delta = Math.min(this.clock.getDelta(), 0.05);
    const elapsed = this.reducedMotion ? 0 : this.clock.elapsedTime;
    const p = this.progress;

    const parallaxStrength = this.reducedMotion ? 0 : 1;
    this.mouse.lerp(this.targetMouse, 0.06);

    const camZ = 10.0 - Math.sin(p * 0.85) * 0.85;
    this.camera.position.x = this.mouse.x * 0.45 * parallaxStrength;
    this.camera.position.y = this.mouse.y * 0.28 * parallaxStrength;
    this.camera.position.z = camZ;
    this.camera.lookAt(0, 0, 0);

    this.backdropUniforms.uTime.value = elapsed;
    this.backdropUniforms.uProgress.value = p;
    this.backdropUniforms.uMouse.value.copy(this.mouse);

    // Scene 1 & 2
    const heritageVis = 1.0 - THREE.MathUtils.smoothstep(p, 1.35, 2.05);
    this.heritageGroup.visible = heritageVis > 0.005;
    if (this.heritageGroup.visible) {
      this.heritageUniforms.uTime.value = elapsed;
      this.heritageUniforms.uSketchMix.value = THREE.MathUtils.smoothstep(p, 0.22, 0.98);
      this.heritageUniforms.uDissolve.value = THREE.MathUtils.smoothstep(p, 1.05, 1.95);
      this.heritageUniforms.uOpacity.value = heritageVis;
      this.heritageMesh.position.y = -1.65 + p * 0.35 + Math.sin(elapsed * 0.35) * 0.05;
      this.dawnDustMat.opacity = Math.max(0, 1 - p * 0.95) * 0.34;
      this.dawnDust.rotation.y = elapsed * 0.025;
    }

    // Scene 3
    const bridgeIn = THREE.MathUtils.smoothstep(p, 1.45, 2.0);
    const bridgeOut = 1.0 - THREE.MathUtils.smoothstep(p, 2.45, 3.0);
    const bridgeVis = bridgeIn * bridgeOut;
    this.bridgeGroup.visible = bridgeVis > 0.005;
    if (this.bridgeGroup.visible) {
      this.bridgeMaterials.forEach((m) => {
        m.opacity = m.userData.baseOpacity * bridgeVis;
      });
      this.bridgeNodes.forEach((node) => {
        const t = (node.userData.offset + elapsed * node.userData.speed) % 1;
        node.position.copy(node.userData.curve.getPointAt(t));
        node.rotation.y = elapsed * 0.9;
      });
    }

    // Scene 4
    const globeIn = THREE.MathUtils.smoothstep(p, 2.45, 3.05);
    const globeOut = 1.0 - THREE.MathUtils.smoothstep(p, 3.35, 3.72);
    const globeVis = globeIn * globeOut;
    this.globeGroup.visible = globeVis > 0.005;
    if (this.globeGroup.visible) {
      this.globeMat.opacity = globeVis;
      this.haloUniforms.uOpacity.value = globeVis;
      this.globeArcMaterials.forEach((m) => {
        m.opacity = globeVis * 0.68;
      });
      const scale = 0.86 + globeIn * 0.16;
      this.globeGroup.scale.setScalar(scale);
      this.globeMesh.rotation.y = 0.8 + elapsed * 0.08 + p * 0.35;
      this.globeMesh.rotation.x = 0.22 + this.mouse.y * 0.08 * parallaxStrength;
    }

    // Scene 5
    const groveVis = THREE.MathUtils.smoothstep(p, 3.45, 3.96);
    this.groveGroup.visible = groveVis > 0.005;
    if (this.groveGroup.visible) {
      this.groveMaterials.forEach((m) => {
        m.opacity = m.userData.baseOpacity * groveVis;
      });
      this.rayUniforms.uTime.value = elapsed;
      this.rayUniforms.uOpacity.value = groveVis;
      this.groveParticleMat.opacity = groveVis * 0.42;

      if (!this.reducedMotion) {
        const posAttr = this.groveParticles.geometry.attributes.position;
        for (let i = 0; i < posAttr.count; i++) {
          let y = posAttr.getY(i) - this.groveParticleSpeeds[i] * delta * 0.55;
          if (y < -5.5) y = 5.5;
          posAttr.setY(i, y);
        }
        posAttr.needsUpdate = true;
      }
    }

    this.renderer.render(this.scene, this.camera);
  }

  dispose() {
    this.isDisposed = true;
    window.removeEventListener('resize', this.onResize);
    this.renderer.dispose();
  }
}
