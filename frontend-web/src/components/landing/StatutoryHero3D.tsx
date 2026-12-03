import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { ShieldCheck, Sparkles } from 'lucide-react';
import { usePrefersReducedMotion } from '../../hooks/useMotionHooks';
import styles from './StatutoryHero3D.module.css';

interface StageInfo {
  id: number;
  tag: string;
  label: string;
  detail: string;
  metric: string;
  targetX: number;
  targetY: number;
}

const STAGES: StageInfo[] = [
  {
    id: 0,
    tag: '01 · STATUTES',
    label: 'Official CBIC Corpus',
    detail: 'CGST Act, Rules, Notifications & 1,954 HSN/SAC Tariff Entries indexed with effective dates.',
    metric: '1,954+ Tariff Nodes',
    targetX: -2.2,
    targetY: 0.3,
  },
  {
    id: 1,
    tag: '02 · RETRIEVAL',
    label: 'Hybrid RRF + Rerank',
    detail: 'Dense vector semantics merged with exact statutory BM25 & 1.25x recency weighting.',
    metric: '0.6 Vec · 0.4 BM25',
    targetX: -0.7,
    targetY: 0.15,
  },
  {
    id: 2,
    tag: '03 · GATE',
    label: 'Statutory Refusal Gate',
    detail: 'Every retrieved passage must clear the >= 0.25 confidence floor before generation.',
    metric: 'Floor >= 0.25',
    targetX: 0.7,
    targetY: -0.1,
  },
  {
    id: 3,
    tag: '04 · VERIFIED',
    label: 'Citation-Grounded Output',
    detail: 'Inline section badges, CBIC circular dates & strict verification check before rendering.',
    metric: 'Zero Hallucination',
    targetX: 2.1,
    targetY: 0.2,
  },
];

const DOC_PLATES = [
  { title: 'CGST ACT 2017', subtitle: 'Sec 16(2)(aa) · ITC Match', x: -2.4, y: 0.8, z: -0.4 },
  { title: 'CBIC NOTIF. 09/2025', subtitle: '56th Council Slabs · 22 Sep', x: -1.7, y: -0.65, z: 0.55 },
  { title: 'CGST RULE 42', subtitle: 'Exempt Reversal Engine', x: 0.1, y: 1.05, z: -0.7 },
  { title: 'SAC 998314 · 18%', subtitle: 'IT Consulting & Software', x: 1.85, y: -0.55, z: 0.4 },
  { title: 'VERIFIED CITATION', subtitle: 'Grounded Statute Lock', x: 2.35, y: 0.75, z: -0.25 },
];

function createDocumentTexture(title: string, subtitle: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 300;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    // Translucent Midnight Indigo archival plate
    const grad = ctx.createLinearGradient(0, 0, 512, 300);
    grad.addColorStop(0, 'rgba(37, 36, 58, 0.94)');
    grad.addColorStop(1, 'rgba(23, 22, 38, 0.96)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 300);

    // Subtle Soft Lavender rule border
    ctx.strokeStyle = 'rgba(197, 180, 216, 0.48)';
    ctx.lineWidth = 4;
    ctx.strokeRect(10, 10, 492, 280);

    // Top Golden Amber verification badge
    ctx.fillStyle = 'rgba(233, 187, 84, 0.2)';
    ctx.fillRect(28, 28, 178, 32);
    ctx.fillStyle = '#e9bb54';
    ctx.font = '600 17px monospace';
    ctx.fillText('VERIFIED STATUTE', 40, 50);

    // Main title (Warm Ivory)
    ctx.fillStyle = '#f4ede2';
    ctx.font = '700 32px Georgia, serif';
    ctx.fillText(title, 28, 124);

    // Subtitle (Soft Lavender)
    ctx.fillStyle = 'rgba(197, 180, 216, 0.88)';
    ctx.font = '500 22px sans-serif';
    ctx.fillText(subtitle, 28, 170);

    // Simulated statutory text lines (Periwinkle Blue)
    ctx.fillStyle = 'rgba(132, 150, 216, 0.34)';
    ctx.fillRect(28, 210, 440, 8);
    ctx.fillRect(28, 232, 360, 8);
    ctx.fillRect(28, 254, 240, 8);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.needsUpdate = true;
  return texture;
}

const VERTEX_SHADER = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const FRAGMENT_SHADER = `
  uniform float uTime;
  uniform vec2 uPointer;
  varying vec2 vUv;

  void main() {
    vec2 uv = vUv;
    float wave1 = sin(uv.x * 7.0 + uTime * 0.45 + uPointer.x * 1.4) * 0.5 + 0.5;
    float wave2 = cos(uv.y * 5.5 - uTime * 0.35 + uPointer.y * 1.2) * 0.5 + 0.5;
    float radial = smoothstep(0.95, 0.08, distance(uv, vec2(0.5 + uPointer.x * 0.08, 0.48 + uPointer.y * 0.08)));

    vec3 deepIndigo = vec3(0.09, 0.088, 0.155);
    vec3 midnightIndigo = vec3(0.145, 0.141, 0.227);
    vec3 periwinkle = vec3(0.518, 0.588, 0.847);
    vec3 coralAura = vec3(0.902, 0.420, 0.306);

    vec3 color = mix(deepIndigo, midnightIndigo, radial * 0.65);
    color += periwinkle * pow(wave1 * wave2, 3.6) * 0.22;
    color += coralAura * radial * wave1 * 0.08;

    // Fine coordinate lines
    float gx = step(0.988, fract(uv.x * 18.0));
    float gy = step(0.988, fract(uv.y * 10.0));
    color += periwinkle * max(gx, gy) * 0.08;

    gl_FragColor = vec4(color, 1.0);
  }
`;

export function StatutoryHero3D() {
  const mountRef = useRef<HTMLDivElement>(null);
  const reducedMotion = usePrefersReducedMotion();
  const [activeStage, setActiveStage] = useState<number>(0);
  const [webglFailed, setWebglFailed] = useState<boolean>(false);
  const stageRef = useRef<number>(0);

  useEffect(() => {
    stageRef.current = activeStage;
  }, [activeStage]);

  // Auto-cycle stage gently while user has not overridden recently
  useEffect(() => {
    if (reducedMotion) return;
    const timer = window.setInterval(() => {
      setActiveStage((prev) => (prev + 1) % STAGES.length);
    }, 5200);
    return () => window.clearInterval(timer);
  }, [reducedMotion]);

  useEffect(() => {
    if (reducedMotion) return;
    const container = mountRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglFailed(true);
      return;
    }

    const width = container.clientWidth || 640;
    const height = container.clientHeight || 520;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100);
    camera.position.set(0, 0.25, 6.1);

    // Track disposable resources cleanly
    const disposables: Array<{ dispose: () => void }> = [];

    // 1. Custom GLSL Ambient Background Plane
    const bgGeo = new THREE.PlaneGeometry(16, 10);
    const shaderUniforms = {
      uTime: { value: 0 },
      uPointer: { value: new THREE.Vector2(0, 0) },
    };
    const bgMat = new THREE.ShaderMaterial({
      uniforms: shaderUniforms,
      vertexShader: VERTEX_SHADER,
      fragmentShader: FRAGMENT_SHADER,
      depthWrite: false,
    });
    const bgMesh = new THREE.Mesh(bgGeo, bgMat);
    bgMesh.position.set(0, 0, -3.5);
    scene.add(bgMesh);
    disposables.push(bgGeo, bgMat);

    // 2. Central Statutory Verification Gate Core
    const coreGroup = new THREE.Group();
    const icoGeo = new THREE.IcosahedronGeometry(0.78, 1);
    const wireMat = new THREE.MeshBasicMaterial({
      color: 0x8496d8,
      wireframe: true,
      transparent: true,
      opacity: 0.48,
    });
    const coreMesh = new THREE.Mesh(icoGeo, wireMat);
    coreGroup.add(coreMesh);

    const innerGeo = new THREE.OctahedronGeometry(0.42, 0);
    const innerMat = new THREE.MeshBasicMaterial({
      color: 0xf4ede2,
      wireframe: true,
      transparent: true,
      opacity: 0.68,
    });
    const innerMesh = new THREE.Mesh(innerGeo, innerMat);
    coreGroup.add(innerMesh);

    const ringGeo = new THREE.TorusGeometry(1.18, 0.015, 16, 90);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xe66b4e,
      transparent: true,
      opacity: 0.68,
    });
    const ringMesh = new THREE.Mesh(ringGeo, ringMat);
    ringMesh.rotation.x = Math.PI * 0.36;
    coreGroup.add(ringMesh);

    scene.add(coreGroup);
    disposables.push(icoGeo, wireMat, innerGeo, innerMat, ringGeo, ringMat);

    // 3. Floating Statutory Document Planes + Glowing Citation Links
    const docMeshes: Array<{ mesh: THREE.Mesh; basePos: THREE.Vector3; phase: number }> = [];
    const plateGeo = new THREE.PlaneGeometry(1.52, 0.89);
    disposables.push(plateGeo);

    const lineMat = new THREE.LineBasicMaterial({
      color: 0xc5b4d8,
      transparent: true,
      opacity: 0.34,
    });
    disposables.push(lineMat);

    DOC_PLATES.forEach((doc, idx) => {
      const tex = createDocumentTexture(doc.title, doc.subtitle);
      const mat = new THREE.MeshBasicMaterial({
        map: tex,
        transparent: true,
        opacity: 0.94,
        side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(plateGeo, mat);
      mesh.position.set(doc.x, doc.y, doc.z);
      mesh.rotation.y = doc.x < 0 ? 0.16 : doc.x > 0 ? -0.16 : 0;
      scene.add(mesh);
      docMeshes.push({ mesh, basePos: new THREE.Vector3(doc.x, doc.y, doc.z), phase: idx * 1.15 });
      disposables.push(tex, mat);

      // Bezier citation arc to core
      const curve = new THREE.QuadraticBezierCurve3(
        new THREE.Vector3(doc.x, doc.y, doc.z),
        new THREE.Vector3(doc.x * 0.45, doc.y * 0.9 + 0.35, 0.65),
        new THREE.Vector3(0, 0, 0),
      );
      const pts = curve.getPoints(24);
      const lineGeo = new THREE.BufferGeometry().setFromPoints(pts);
      const line = new THREE.Line(lineGeo, lineMat);
      scene.add(line);
      disposables.push(lineGeo);
    });

    // 4. Streaming Verification Particle Field
    const particleCount = 120;
    const pPositions = new Float32Array(particleCount * 3);
    const pOffsets = new Float32Array(particleCount);
    for (let i = 0; i < particleCount; i++) {
      pPositions[i * 3] = (Math.random() - 0.5) * 6.5;
      pPositions[i * 3 + 1] = (Math.random() - 0.5) * 3.8;
      pPositions[i * 3 + 2] = (Math.random() - 0.5) * 2.2;
      pOffsets[i] = Math.random() * Math.PI * 2;
    }
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.BufferAttribute(pPositions, 3));
    const pMat = new THREE.PointsMaterial({
      color: 0xe9bb54,
      size: 0.048,
      transparent: true,
      opacity: 0.78,
    });
    const particles = new THREE.Points(pGeo, pMat);
    scene.add(particles);
    disposables.push(pGeo, pMat);

    // Interactive pointer parallax
    const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
    const onPointerMove = (e: PointerEvent) => {
      const rect = container.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      pointer.tx = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
      pointer.ty = -(((e.clientY - rect.top) / rect.height - 0.5) * 2);
    };
    const onPointerLeave = () => {
      pointer.tx = 0;
      pointer.ty = 0;
    };
    container.addEventListener('pointermove', onPointerMove);
    container.addEventListener('pointerleave', onPointerLeave);

    // ResizeObserver for crisp layout adaptation
    const resizeObserver = new ResizeObserver((entries) => {
      const rect = entries[0]?.contentRect;
      if (!rect || !rect.width || !rect.height) return;
      camera.aspect = rect.width / rect.height;
      camera.updateProjectionMatrix();
      renderer.setSize(rect.width, rect.height);
    });
    resizeObserver.observe(container);

    let rafId = 0;
    const clock = new THREE.Clock();

    const animate = () => {
      rafId = requestAnimationFrame(animate);
      const elapsed = clock.getElapsedTime();

      pointer.x += (pointer.tx - pointer.x) * 0.06;
      pointer.y += (pointer.ty - pointer.y) * 0.06;

      shaderUniforms.uTime.value = elapsed;
      shaderUniforms.uPointer.value.set(pointer.x, pointer.y);

      const st = STAGES[stageRef.current] ?? STAGES[0];
      const camTargetX = pointer.x * 0.42 + st.targetX * 0.14;
      const camTargetY = 0.22 + pointer.y * 0.25 + st.targetY * 0.15;
      camera.position.x += (camTargetX - camera.position.x) * 0.05;
      camera.position.y += (camTargetY - camera.position.y) * 0.05;
      camera.lookAt(st.targetX * 0.1, st.targetY * 0.1, 0);

      coreGroup.rotation.y = elapsed * 0.32 + pointer.x * 0.3;
      coreGroup.rotation.x = Math.sin(elapsed * 0.4) * 0.16 + pointer.y * 0.15;
      ringMesh.rotation.z = elapsed * 0.5;
      innerMesh.rotation.y = -elapsed * 0.55;

      docMeshes.forEach((item) => {
        item.mesh.position.y = item.basePos.y + Math.sin(elapsed * 1.15 + item.phase) * 0.09;
        item.mesh.rotation.x = pointer.y * 0.07;
      });

      const posAttr = pGeo.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < particleCount; i++) {
        let px = posAttr.getX(i) + 0.008;
        if (px > 3.25) px = -3.25;
        const py = posAttr.getY(i) + Math.sin(elapsed * 1.4 + pOffsets[i]) * 0.0025;
        posAttr.setXY(i, px, py);
      }
      posAttr.needsUpdate = true;

      renderer.render(scene, camera);
    };

    animate();

    return () => {
      cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      container.removeEventListener('pointermove', onPointerMove);
      container.removeEventListener('pointerleave', onPointerLeave);
      disposables.forEach((d) => d.dispose());
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [reducedMotion]);

  const currentStage = STAGES[activeStage] ?? STAGES[0];

  return (
    <div className={styles.hero3dShell} aria-label="Interactive 3D CBIC Statutory Pipeline Visualization">
      {!reducedMotion && !webglFailed ? (
        <div ref={mountRef} className={styles.canvasMount} />
      ) : (
        <div className={styles.fallbackScene}>
          <div className={styles.fallbackNodes}>
            {STAGES.map((st) => (
              <div key={st.id} className={styles.fallbackNodeCard}>
                <strong>{st.tag}</strong>
                <div>{st.label}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className={styles.hudTop}>
        <div className={styles.hudPill}>
          <span className={styles.liveBeacon} />
          <span>CBIC STATUTORY ENGINE · LIVE TOPOLOGY</span>
        </div>
        <div className={`${styles.hudPill} ${styles.hudPillMetricHide}`}>
          <ShieldCheck size={14} color="#E9BB54" />
          <span>ZERO GUESSWORK GATE · &gt;= 0.25</span>
        </div>
      </div>

      <div className={styles.hudBottom}>
        <div className={styles.stageTabs} role="tablist" aria-label="Architecture pipeline stage">
          {STAGES.map((st) => (
            <button
              key={st.id}
              type="button"
              role="tab"
              aria-selected={activeStage === st.id}
              className={`${styles.stageBtn} ${activeStage === st.id ? styles.stageBtnActive : ''}`}
              onClick={() => setActiveStage(st.id)}
            >
              <span className={styles.stageIndex}>{st.tag}</span>
              <span className={styles.stageLabel}>{st.label}</span>
            </button>
          ))}
        </div>

        <div className={styles.telemetryBar}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
            <Sparkles size={15} color="#E9BB54" />
            <span>{currentStage.detail}</span>
          </span>
          <span className={styles.telemetryMetric}>{currentStage.metric}</span>
        </div>
      </div>
    </div>
  );
}
export default StatutoryHero3D;
