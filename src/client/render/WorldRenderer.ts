import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { FXAAShader } from 'three/examples/jsm/shaders/FXAAShader.js';
import { SMAAPass } from 'three/examples/jsm/postprocessing/SMAAPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { BASE_MODULES, DISTRICTS } from '../../shared/techTree';
import { hasLineOfSight } from '../../shared/sim';
import type {
  BaseModuleId,
  CustomizationState,
  EquipmentLoadout,
  GraphicsSettings,
  RaidSnapshot,
  WorldMapData,
} from '../../shared/types';
import { OperatorRig } from './CharacterMesh';
import { TextureLibrary } from './ProceduralTextures';
import { buildWeaponMesh } from './WeaponMeshes';

interface TracerVisual {
  mesh: THREE.Mesh;
  expiresAt: number;
}

interface CasingParticle {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  life: number;
}

export class WorldRenderer {
  public readonly renderer: THREE.WebGLRenderer;
  public readonly scene = new THREE.Scene();
  public readonly camera = new THREE.PerspectiveCamera(44, 16 / 9, 0.4, 240);

  private composer: EffectComposer | null = null;
  private renderPass: RenderPass | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private fxaaPass: ShaderPass | null = null;
  private smaaPass: SMAAPass | null = null;
  private outputPass: OutputPass | null = null;

  private texLib = new TextureLibrary();
  private worldGroup = new THREE.Group();
  private stationGroup = new THREE.Group();
  private dynamicGroup = new THREE.Group();
  private rainPoints: THREE.Points | null = null;

  private playerRigs = new Map<string, OperatorRig>();
  private enemyRigs = new Map<string, OperatorRig>();
  private containerMeshes = new Map<string, THREE.Group>();
  private extractionRings = new Map<string, THREE.Mesh>();
  private alarmLights: THREE.PointLight[] = [];
  private tracers: TracerVisual[] = [];
  private casings: CasingParticle[] = [];
  private seenProjectiles = new Set<string>();

  private hemiLight: THREE.HemisphereLight;
  private dirLight: THREE.DirectionalLight;

  private currentSettings: GraphicsSettings;
  private camPos = new THREE.Vector3(0, 17, 13);
  private camLook = new THREE.Vector3(0, 0.8, 0);
  private shakeMag = 0;
  private currentMap: WorldMapData | null = null;
  private mode: 'menu' | 'base' | 'raid' = 'menu';

  private sharedCasingGeom = new THREE.CylinderGeometry(0.02, 0.02, 0.06, 6);
  private sharedCasingMat = new THREE.MeshStandardMaterial({ color: '#d4a64a', metalness: 0.9, roughness: 0.25 });
  private sharedTracerGeom = new THREE.BoxGeometry(0.05, 0.05, 1);

  constructor(private container: HTMLElement, initialSettings: GraphicsSettings) {
    this.currentSettings = initialSettings;

    this.renderer = new THREE.WebGLRenderer({
      antialias: false,
      powerPreference: 'high-performance',
    });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.display = 'block';
    this.container.appendChild(this.renderer.domElement);

    this.scene.background = new THREE.Color('#090c10');
    this.scene.fog = new THREE.FogExp2('#090c10', 0.018);

    this.hemiLight = new THREE.HemisphereLight('#6882a6', '#161a1f', 0.85);
    this.scene.add(this.hemiLight);

    this.dirLight = new THREE.DirectionalLight('#ffd7a8', 1.55);
    this.dirLight.position.set(16, 28, 14);
    this.dirLight.shadow.camera.near = 2;
    this.dirLight.shadow.camera.far = 90;
    this.dirLight.shadow.camera.left = -28;
    this.dirLight.shadow.camera.right = 28;
    this.dirLight.shadow.camera.top = 28;
    this.dirLight.shadow.camera.bottom = -28;
    this.dirLight.shadow.bias = -0.0025;
    this.dirLight.shadow.normalBias = 0.05;
    this.scene.add(this.dirLight);
    this.scene.add(this.dirLight.target);

    this.scene.add(this.worldGroup);
    this.scene.add(this.stationGroup);
    this.scene.add(this.dynamicGroup);

    this.applyGraphicsSettings(initialSettings);
    this.resize();
  }

  public addShake(amount: number): void {
    this.shakeMag = Math.min(0.65, this.shakeMag + amount);
  }

  public resize(): void {
    const w = Math.max(320, this.container.clientWidth || window.innerWidth);
    const h = Math.max(240, this.container.clientHeight || window.innerHeight);
    const dpr = Math.min(2, window.devicePixelRatio || 1) * this.currentSettings.renderScale;

    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(w, h, false);

    if (this.composer) {
      this.composer.setPixelRatio(dpr);
      this.composer.setSize(w, h);
    }
    if (this.fxaaPass) {
      this.fxaaPass.uniforms['resolution'].value.set(1 / (w * dpr), 1 / (h * dpr));
    }
    if (this.bloomPass) {
      this.bloomPass.setSize(w * dpr, h * dpr);
    }
  }

  public applyGraphicsSettings(gs: GraphicsSettings): void {
    this.currentSettings = gs;

    // Shadows
    const shadowSizes: Record<GraphicsSettings['shadows'], number> = {
      off: 0,
      low: 512,
      medium: 1024,
      high: 2048,
    };
    const sz = shadowSizes[gs.shadows];
    this.renderer.shadowMap.enabled = sz > 0;
    this.renderer.shadowMap.type = gs.shadows === 'high' ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap;
    this.dirLight.castShadow = sz > 0;
    if (sz > 0 && this.dirLight.shadow.mapSize.width !== sz) {
      this.dirLight.shadow.mapSize.set(sz, sz);
      if (this.dirLight.shadow.map) {
        this.dirLight.shadow.map.dispose();
        this.dirLight.shadow.map = null;
      }
    }

    // Rebuild Post-Processing safely with fallback
    this.rebuildComposer();
    if (this.currentMap) {
      this.buildWorld(this.currentMap, this.mode);
    }
    this.resize();
  }

  private rebuildComposer(): void {
    if (this.composer) {
      this.composer.dispose();
      this.composer = null;
    }

    const useComposer = this.currentSettings.bloom || this.currentSettings.antiAliasing !== 'off';
    if (!useComposer) return;

    try {
      const w = Math.max(320, this.container.clientWidth || window.innerWidth);
      const h = Math.max(240, this.container.clientHeight || window.innerHeight);
      const composer = new EffectComposer(this.renderer);
      this.renderPass = new RenderPass(this.scene, this.camera);
      composer.addPass(this.renderPass);

      if (this.currentSettings.bloom) {
        this.bloomPass = new UnrealBloomPass(new THREE.Vector2(w, h), 0.36, 0.5, 0.85);
        composer.addPass(this.bloomPass);
      } else {
        this.bloomPass = null;
      }

      this.fxaaPass = null;
      this.smaaPass = null;
      if (this.currentSettings.antiAliasing === 'smaa') {
        this.smaaPass = new SMAAPass(w, h);
        composer.addPass(this.smaaPass);
      } else if (this.currentSettings.antiAliasing === 'fxaa') {
        this.fxaaPass = new ShaderPass(FXAAShader);
        composer.addPass(this.fxaaPass);
      }

      this.outputPass = new OutputPass();
      composer.addPass(this.outputPass);
      this.composer = composer;
    } catch {
      this.composer = null;
    }
  }

  private disposeGroupChildren(group: THREE.Group): void {
    while (group.children.length > 0) {
      const child = group.children[0];
      group.remove(child);
      child.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          if (obj.geometry !== this.sharedCasingGeom && obj.geometry !== this.sharedTracerGeom) {
            obj.geometry?.dispose();
          }
        }
      });
    }
  }

  public buildWorld(map: WorldMapData, mode: 'menu' | 'base' | 'raid'): void {
    this.currentMap = map;
    this.mode = mode;

    this.disposeGroupChildren(this.worldGroup);
    this.disposeGroupChildren(this.dynamicGroup);
    this.playerRigs.clear();
    this.enemyRigs.clear();
    this.containerMeshes.clear();
    this.extractionRings.clear();
    this.alarmLights = [];
    this.tracers = [];
    this.casings = [];
    this.seenProjectiles.clear();
    if (this.rainPoints) {
      this.rainPoints.geometry.dispose();
      this.rainPoints = null;
    }

    const district = DISTRICTS.find((d) => d.id === map.districtId);
    const fogHex = mode === 'raid' && district ? district.fogHex : '#0c1117';
    this.scene.background = new THREE.Color(fogHex);
    this.scene.fog = new THREE.FogExp2(fogHex, mode === 'raid' ? (district?.weather === 'fog' ? 0.017 : 0.011) : 0.011);
    this.hemiLight.intensity = mode === 'raid' ? 1.15 : 1.25;
    this.dirLight.color.set(mode === 'raid' ? '#b7d0eb' : '#ffe0b8');
    this.dirLight.intensity = mode === 'raid' ? 1.65 : 1.55;

    const mats = this.texLib.getBundle(this.currentSettings.textureDetail, this.currentSettings.reflections);

    // Floors (elevated cleanly by layer to avoid z-fighting)
    map.floors.forEach((f, idx) => {
      const mat =
        f.material === 'asphalt' ? mats.asphalt :
        f.material === 'tile' ? mats.tile :
        f.material === 'steel' ? mats.steel :
        f.material === 'carpet' ? mats.carpet : mats.concrete;
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(f.w, f.d), mat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.set(f.x, (f.indoor ? 0.05 : 0) + idx * 0.004, f.z);
      mesh.receiveShadow = true;
      this.worldGroup.add(mesh);
    });

    // Boxes (walls, buildings, multi-part armored vans, corrugated containers, desks)
    const darkSteel = new THREE.MeshStandardMaterial({ color: '#1b2028', metalness: 0.85, roughness: 0.35 });
    const tireMat = new THREE.MeshStandardMaterial({ color: '#121417', roughness: 0.9, metalness: 0.05 });
    const roofTrimMat = new THREE.MeshStandardMaterial({ color: '#262d36', roughness: 0.65, metalness: 0.35 });

    for (const b of map.boxes) {
      if (mode === 'menu' && b.kind === 'pillar') continue;

      if (b.kind === 'van') {
        const van = new THREE.Group();
        van.position.set(b.x, 0, b.z);
        const bodyMat = mats.van;
        const hull = new THREE.Mesh(new THREE.BoxGeometry(b.w * 0.94, 1.25, b.d * 0.92), bodyMat);
        hull.position.y = 0.82;
        hull.castShadow = true;
        hull.receiveShadow = true;
        const roof = new THREE.Mesh(new THREE.BoxGeometry(b.w * 0.72, 0.42, b.d * 0.86), bodyMat);
        roof.position.set(-b.w * 0.06, 1.62, 0);
        roof.castShadow = true;
        const glass = new THREE.Mesh(
          new THREE.BoxGeometry(0.1, 0.36, b.d * 0.78),
          new THREE.MeshStandardMaterial({ color: '#2b4254', roughness: 0.12, metalness: 0.88 })
        );
        glass.position.set(b.w * 0.31, 1.55, 0);
        const bumper = new THREE.Mesh(new THREE.BoxGeometry(b.w * 0.98, 0.22, b.d * 0.96), darkSteel);
        bumper.position.y = 0.34;
        van.add(hull, roof, glass, bumper);

        // 4 Wheels
        for (const wx of [-b.w * 0.3, b.w * 0.3]) {
          for (const wz of [-b.d * 0.44, b.d * 0.44]) {
            const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.24, 14), tireMat);
            wheel.rotation.x = Math.PI / 2;
            wheel.position.set(wx, 0.34, wz);
            van.add(wheel);
          }
        }
        // Headlights & Taillights
        for (const lz of [-b.d * 0.32, b.d * 0.32]) {
          const hl = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.15, 0.22), new THREE.MeshBasicMaterial({ color: '#ffd98a' }));
          hl.position.set(b.w * 0.47, 0.75, lz);
          const tl = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.14, 0.2), new THREE.MeshBasicMaterial({ color: '#d93838' }));
          tl.position.set(-b.w * 0.47, 0.75, lz);
          van.add(hl, tl);
        }
        this.worldGroup.add(van);
        continue;
      }

      let mat: THREE.Material = mats.wall;
      if (b.kind === 'crate' || b.kind === 'desk') mat = mats.crate;
      else if (b.kind === 'container') {
        mat = mats.steel.clone();
        if (b.tint) (mat as THREE.MeshStandardMaterial).color.set(b.tint);
      } else if (b.tint) {
        mat = mats.concrete.clone();
        (mat as THREE.MeshStandardMaterial).color.set(b.tint);
      }

      const geom = new THREE.BoxGeometry(b.w, b.h, b.d);
      const mesh = new THREE.Mesh(geom, mat);
      mesh.position.set(b.x, b.h / 2, b.z);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.worldGroup.add(mesh);

      if (b.kind === 'building_wall') {
        const trim = new THREE.Mesh(new THREE.BoxGeometry(b.w + 0.08, 0.14, b.d + 0.08), roofTrimMat);
        trim.position.set(b.x, b.h + 0.04, b.z);
        this.worldGroup.add(trim);
      } else if (b.kind === 'container') {
        // Corrugated steel ribs
        const alongX = b.w >= b.d;
        const span = alongX ? b.w : b.d;
        const ribCount = Math.max(3, Math.floor(span / 0.75));
        for (let r = 1; r < ribCount; r++) {
          const t = -span / 2 + (r * span) / ribCount;
          const rib = new THREE.Mesh(
            new THREE.BoxGeometry(alongX ? 0.1 : b.w + 0.08, b.h * 0.92, alongX ? b.d + 0.08 : 0.1),
            darkSteel
          );
          rib.position.set(alongX ? b.x + t : b.x, b.h / 2, alongX ? b.z : b.z + t);
          this.worldGroup.add(rib);
        }
      }
    }

    // Static Lights + Streetlamp Poles
    for (const lp of map.lights) {
      const light = new THREE.PointLight(lp.color, lp.intensity, lp.distance, 1.45);
      light.position.set(lp.x, lp.y, lp.z);
      this.worldGroup.add(light);

      const bulb = new THREE.Mesh(
        new THREE.BoxGeometry(0.45, 0.09, 0.45),
        new THREE.MeshBasicMaterial({ color: lp.color })
      );
      bulb.position.set(lp.x, lp.y + 0.12, lp.z);
      this.worldGroup.add(bulb);

      if (mode === 'raid' && lp.y >= 6) {
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, lp.y, 8), darkSteel);
        pole.position.set(lp.x, lp.y / 2, lp.z);
        pole.castShadow = true;
        this.worldGroup.add(pole);
      }
    }

    // Raid Alarm Beacons
    if (mode === 'raid') {
      for (const c of map.containers) {
        this.createContainerVisual(c);
        if (c.alarmed) {
          const al = new THREE.PointLight('#e62e2e', 0, 14, 1.6);
          al.position.set(c.x, 3.2, c.z);
          this.worldGroup.add(al);
          this.alarmLights.push(al);
        }
      }

      for (const ext of map.extractions) {
        const ring = new THREE.Mesh(
          new THREE.RingGeometry(ext.radius - 0.22, ext.radius, 36),
          new THREE.MeshBasicMaterial({ color: '#45b872', side: THREE.DoubleSide, transparent: true, opacity: 0.75 })
        );
        ring.rotation.x = -Math.PI / 2;
        ring.position.set(ext.x, 0.05, ext.z);
        this.worldGroup.add(ring);
        this.extractionRings.set(ext.id, ring);

        const flare = new THREE.Mesh(
          new THREE.CylinderGeometry(0.08, 0.12, 0.45, 8),
          new THREE.MeshStandardMaterial({ color: '#45b872', emissive: '#38a863', emissiveIntensity: 1.8 })
        );
        flare.position.set(ext.x, 0.22, ext.z);
        this.worldGroup.add(flare);
      }

      // Weather Rain Particles
      if (this.currentSettings.weatherEffects && (district?.weather === 'drizzle' || district?.weather === 'storm')) {
        const count = this.currentSettings.particles === 'high' ? 1400 : this.currentSettings.particles === 'medium' ? 750 : 350;
        const pos = new Float32Array(count * 3);
        for (let i = 0; i < count; i++) {
          pos[i * 3] = (Math.random() - 0.5) * map.width;
          pos[i * 3 + 1] = Math.random() * 14;
          pos[i * 3 + 2] = (Math.random() - 0.5) * map.depth;
        }
        const geom = new THREE.BufferGeometry();
        geom.setAttribute('position', new THREE.BufferAttribute(pos, 3));
        const mat = new THREE.PointsMaterial({ color: '#8ea8bd', size: 0.09, transparent: true, opacity: 0.55 });
        this.rainPoints = new THREE.Points(geom, mat);
        this.worldGroup.add(this.rainPoints);
      }
    }
  }

  private createContainerVisual(c: WorldMapData['containers'][number]): void {
    const g = new THREE.Group();
    g.position.set(c.x, 0, c.z);
    g.rotation.y = c.rotY;

    const isVault = c.kind === 'vault_t4';
    const isSafe = c.kind.startsWith('safe_');
    const w = isVault ? 1.5 : isSafe ? 0.95 : 1.1;
    const h = isVault ? 1.65 : isSafe ? 1.05 : 0.72;
    const d = isVault ? 1.2 : isSafe ? 0.85 : 0.75;

    const color =
      isVault ? '#262b33' :
      c.kind === 'safe_t3' ? '#364352' :
      c.kind === 'safe_t2' ? '#47433c' :
      c.kind === 'safe_t1' ? '#525861' : '#5e4b34';

    const body = new THREE.Mesh(
      new THREE.BoxGeometry(w, h, d),
      new THREE.MeshStandardMaterial({ color, metalness: isSafe || isVault ? 0.82 : 0.2, roughness: isSafe || isVault ? 0.35 : 0.78 })
    );
    body.position.y = h / 2;
    body.castShadow = true;
    body.receiveShadow = true;
    g.add(body);

    if (isSafe || isVault) {
      const wheel = new THREE.Mesh(
        new THREE.CylinderGeometry(isVault ? 0.32 : 0.18, isVault ? 0.32 : 0.18, 0.08, 12),
        new THREE.MeshStandardMaterial({ color: '#9ca8b5', metalness: 0.9, roughness: 0.2 })
      );
      wheel.rotation.x = Math.PI / 2;
      wheel.position.set(0, h * 0.52, d / 2 + 0.04);
      g.add(wheel);

      const led = new THREE.Mesh(
        new THREE.BoxGeometry(0.14, 0.08, 0.04),
        new THREE.MeshBasicMaterial({ color: c.breached ? '#45b872' : '#e58e26' })
      );
      led.name = 'status_led';
      led.position.set(w * 0.28, h * 0.78, d / 2 + 0.03);
      g.add(led);
    }

    this.worldGroup.add(g);
    this.containerMeshes.set(c.id, g);
  }

  /**
   * Builds visually recognizable, multi-part 3D workbenches, server racks, vaults, and medical stations inside the Hideout.
   */
  public syncBaseModulesVisuals(levels: Record<BaseModuleId, number>): void {
    this.disposeGroupChildren(this.stationGroup);
    if (this.mode === 'raid') return;

    const steelMat = new THREE.MeshStandardMaterial({ color: '#3b4654', metalness: 0.78, roughness: 0.35 });
    const darkSteel = new THREE.MeshStandardMaterial({ color: '#1b2027', metalness: 0.85, roughness: 0.35 });
    const woodMat = new THREE.MeshStandardMaterial({ color: '#5c4632', metalness: 0.1, roughness: 0.78 });
    const amberMat = new THREE.MeshStandardMaterial({ color: '#e58e26', metalness: 0.5, roughness: 0.4 });
    const cyanLed = new THREE.MeshBasicMaterial({ color: '#52c4db' });
    const greenLed = new THREE.MeshBasicMaterial({ color: '#45b872' });

    for (const mod of Object.values(BASE_MODULES)) {
      const lv = levels[mod.id] ?? 1;
      const g = new THREE.Group();
      g.position.set(mod.position.x, 0.22, mod.position.z);

      // Floor indicator pad
      const pad = new THREE.Mesh(
        new THREE.RingGeometry(1.35, 1.48, 28),
        new THREE.MeshBasicMaterial({ color: '#e58e26', side: THREE.DoubleSide, transparent: true, opacity: 0.48 })
      );
      pad.rotation.x = -Math.PI / 2;
      pad.position.y = -0.17;
      g.add(pad);

      if (mod.id === 'stash') {
        // Steel Vault Safe + Storage Rack
        const safeBody = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.45, 0.95), steelMat);
        safeBody.position.set(-0.4, 0.72, 0);
        const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.08, 12), amberMat);
        wheel.rotation.x = Math.PI / 2;
        wheel.position.set(-0.4, 0.82, 0.5);
        const rack = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.1 + lv * 0.15, 0.7), darkSteel);
        rack.position.set(0.75, 0.55, 0);
        g.add(safeBody, wheel, rack);
      } else if (mod.id === 'armory') {
        // Gunsmith Workbench + Pegboard displaying real 3D weapons!
        const table = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.12, 1.05), woodMat);
        table.position.set(0, 0.78, 0.1);
        for (const lx of [-1.1, 1.1]) {
          for (const lz of [-0.35, 0.48]) {
            const leg = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.78, 0.1), darkSteel);
            leg.position.set(lx, 0.39, lz);
            g.add(leg);
          }
        }
        const pegboard = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.1, 0.08), darkSteel);
        pegboard.position.set(0, 1.35, -0.4);
        g.add(table, pegboard);

        const gunIds = ['wpn_ak105', 'wpn_m870', 'wpn_svch'];
        gunIds.slice(0, Math.min(3, lv + 1)).forEach((wid, idx) => {
          const wm = buildWeaponMesh(wid, idx === 0 ? 'skin_amber_line' : 'skin_factory');
          wm.rotation.y = Math.PI / 2;
          wm.position.set(-0.7 + idx * 0.7, 1.35, -0.28);
          g.add(wm);
        });
      } else if (mod.id === 'decryption_lab') {
        // Server Rack + Dual Monitors + Decoder Console
        const desk = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.1, 0.95), darkSteel);
        desk.position.set(0, 0.76, 0.15);
        const rack = new THREE.Mesh(new THREE.BoxGeometry(0.75, 1.75, 0.75), steelMat);
        rack.position.set(0.7, 0.88, -0.35);
        const ledStrip = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.4, 0.04), cyanLed);
        ledStrip.position.set(0.7, 0.9, 0.04);
        const mon1 = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.42, 0.05), darkSteel);
        mon1.position.set(-0.35, 1.06, 0.02);
        const screen1 = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.36, 0.02), cyanLed);
        screen1.position.set(-0.35, 1.06, 0.05);
        const decoderBox = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.12, 0.25), amberMat);
        decoderBox.position.set(0.2, 0.86, 0.3);
        g.add(desk, rack, ledStrip, mon1, screen1, decoderBox);
      } else if (mod.id === 'atelier') {
        // Armor Stand + Kevlar Fabric Rolls
        const table = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.8, 2.0), woodMat);
        table.position.set(-0.1, 0.4, 0);
        const standPole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.45, 8), darkSteel);
        standPole.position.set(0.1, 1.1, 0.55);
        const vest = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.48, 0.3), new THREE.MeshStandardMaterial({ color: '#4d5c46', roughness: 0.6 }));
        vest.position.set(0.1, 1.32, 0.55);
        const roll = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.75, 12), steelMat);
        roll.rotation.x = Math.PI / 2;
        roll.position.set(-0.15, 0.96, -0.45);
        g.add(table, standPole, vest, roll);
      } else if (mod.id === 'medbay') {
        // Medical Cot + Med Cabinet with Cross + Vitals Monitor
        const bed = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.45, 1.95), new THREE.MeshStandardMaterial({ color: '#5c6a75', roughness: 0.7 }));
        bed.position.set(0, 0.28, 0.1);
        const pillow = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.14, 0.38), new THREE.MeshStandardMaterial({ color: '#c8d0d8', roughness: 0.8 }));
        pillow.position.set(0, 0.55, -0.6);
        const cab = new THREE.Mesh(new THREE.BoxGeometry(0.75, 1.5, 0.55), new THREE.MeshStandardMaterial({ color: '#9ca8b5', roughness: 0.4 }));
        cab.position.set(0.35, 0.75, -0.85);
        const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.28, 0.03), new THREE.MeshBasicMaterial({ color: '#c94040' }));
        crossV.position.set(0.35, 1.1, -0.56);
        const crossH = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.08, 0.03), new THREE.MeshBasicMaterial({ color: '#c94040' }));
        crossH.position.set(0.35, 1.1, -0.56);
        const vitals = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.32, 0.04), greenLed);
        vitals.position.set(-0.2, 1.15, -0.75);
        g.add(bed, pillow, cab, crossV, crossH, vitals);
      } else {
        // Command & Raid Briefing Table with 3D Amber District Hologram
        const table = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.78, 1.25), darkSteel);
        table.position.set(0, 0.39, 0);
        const holoMat = new THREE.MeshBasicMaterial({ color: '#e58e26', transparent: true, opacity: 0.72 });
        for (let b = 0; b < 5; b++) {
          const block = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.18 + ((b * 7) % 4) * 0.08, 0.24), holoMat);
          block.position.set(-0.6 + b * 0.3, 0.88 + ((b * 7) % 3) * 0.05, (b % 2 === 0 ? -0.18 : 0.18));
          g.add(block);
        }
        g.add(table);
      }

      // Level pips on station front
      for (let i = 0; i < lv; i++) {
        const pip = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.08, 0.08), amberMat);
        pip.position.set(-0.35 + i * 0.24, 0.08, 0.9);
        g.add(pip);
      }

      g.traverse((o) => {
        if (o instanceof THREE.Mesh) {
          o.castShadow = true;
          o.receiveShadow = true;
        }
      });
      this.stationGroup.add(g);
    }
  }

  public syncSnapshot(snap: RaidSnapshot, localPlayerId: string, showLaser: boolean): void {
    const now = performance.now();
    const localPlayer = snap.players.find((p) => p.id === localPlayerId);

    // Sync Players
    const activePlayerIds = new Set<string>();
    for (const p of snap.players) {
      if (p.dead || p.extracted) continue;
      activePlayerIds.add(p.id);
      let rig = this.playerRigs.get(p.id);
      if (!rig) {
        rig = new OperatorRig(true);
        this.dynamicGroup.add(rig.root);
        this.playerRigs.set(p.id, rig);
      }
      rig.syncEquipment(p.equipment, p.customization, p.activeSlot);
      rig.setLaserVisible(showLaser && p.id === localPlayerId && !p.downed);
      rig.setFlashlight(p.flashlightOn && !p.downed, this.currentSettings.shadows !== 'off' && p.id === localPlayerId);
      rig.root.position.set(p.x, 0, p.z);
    }
    for (const [id, rig] of this.playerRigs.entries()) {
      if (!activePlayerIds.has(id)) {
        this.dynamicGroup.remove(rig.root);
        this.playerRigs.delete(id);
      }
    }

    // Sync Enemies + Tactical Fog-of-War Line-of-Sight Culling
    const activeEnemyIds = new Set<string>();
    for (const en of snap.enemies) {
      if (!en.alive) continue;
      activeEnemyIds.add(en.id);
      let rig = this.enemyRigs.get(en.id);
      if (!rig) {
        rig = new OperatorRig(false);
        this.dynamicGroup.add(rig.root);
        this.enemyRigs.set(en.id, rig);
      }
      const isBoss = en.archetype === 'boss';
      const isSec = en.archetype === 'security';
      const fakeEquip: EquipmentLoadout = {
        primaryWeapon: { uid: 'e', itemId: en.weaponId, qty: 1 },
        secondaryWeapon: null,
        head: isBoss || isSec ? { uid: 'h', itemId: 'head_tac_helmet', qty: 1 } : null,
        torso: { uid: 't', itemId: isBoss ? 'torso_syndicate' : 'torso_jacket', qty: 1 },
        armor: isBoss ? { uid: 'a', itemId: 'armor_juggernaut', qty: 1 } : isSec ? { uid: 'a', itemId: 'armor_plate4', qty: 1 } : null,
        legs: { uid: 'l', itemId: 'legs_cargo', qty: 1 },
        boots: { uid: 'b', itemId: 'boots_combat', qty: 1 },
        backpack: null,
        breacher: null,
      };
      const fakeCustom: CustomizationState = {
        skinTone: '#c99b7d',
        tattooId: 'none',
        outfitAccent: isBoss ? '#c93838' : isSec ? '#4a7091' : '#73654e',
        headgearStyle: isBoss ? 'skullmask' : 'balaclava',
        weaponSkinId: 'skin_factory',
      };
      rig.syncEquipment(fakeEquip, fakeCustom, 1);
      rig.setLaserVisible(en.alertState === 'combat');
      rig.root.scale.setScalar(isBoss ? 1.24 : 1.0);
      rig.root.position.set(en.x, 0, en.z);

      // Hide enemies behind sight-blocking walls if not in local player's line of sight
      if (localPlayer && this.currentMap && snap.mode === 'raid') {
        const visible =
          Math.hypot(en.x - localPlayer.x, en.z - localPlayer.z) < 4.5 ||
          hasLineOfSight(localPlayer.x, localPlayer.z, en.x, en.z, this.currentMap.boxes, true);
        rig.root.visible = visible;
      } else {
        rig.root.visible = true;
      }
    }
    for (const [id, rig] of this.enemyRigs.entries()) {
      if (!activeEnemyIds.has(id)) {
        this.dynamicGroup.remove(rig.root);
        this.enemyRigs.delete(id);
      }
    }

    // Update container LED states
    for (const c of snap.containers) {
      const grp = this.containerMeshes.get(c.id);
      const led = grp?.getObjectByName('status_led');
      if (led instanceof THREE.Mesh && led.material instanceof THREE.MeshBasicMaterial) {
        led.material.color.set(c.breached ? '#45b872' : '#e58e26');
      }
    }

    // Spawn bullet tracers & 3D bouncing shell casings
    for (const pr of snap.projectiles) {
      if (this.seenProjectiles.has(pr.id)) continue;
      this.seenProjectiles.add(pr.id);
      if (this.seenProjectiles.size > 400) {
        const first = this.seenProjectiles.values().next().value;
        if (first) this.seenProjectiles.delete(first);
      }

      const start = new THREE.Vector3(pr.fromX, pr.fromY, pr.fromZ);
      const end = new THREE.Vector3(pr.toX, pr.toY, pr.toZ);
      const dist = start.distanceTo(end);
      if (dist > 0.2) {
        const tracer = new THREE.Mesh(
          this.sharedTracerGeom,
          new THREE.MeshBasicMaterial({ color: pr.color })
        );
        tracer.scale.set(1, 1, dist);
        tracer.position.copy(start).lerp(end, 0.5);
        tracer.lookAt(end);
        this.dynamicGroup.add(tracer);
        this.tracers.push({ mesh: tracer, expiresAt: now + 90 });
      }

      const rig = this.playerRigs.get(pr.shooterId) ?? this.enemyRigs.get(pr.shooterId);
      rig?.triggerRecoil();

      if (pr.shooterId === localPlayerId) {
        this.addShake(0.06);
      }

      if (this.currentSettings.particles !== 'low' && this.casings.length < 60) {
        const casing = new THREE.Mesh(this.sharedCasingGeom, this.sharedCasingMat);
        casing.position.set(pr.fromX, pr.fromY, pr.fromZ);
        casing.rotation.set(Math.random() * 3, Math.random() * 3, 0);
        this.dynamicGroup.add(casing);
        this.casings.push({
          mesh: casing,
          vx: (Math.random() - 0.5) * 2.8,
          vy: 2.2 + Math.random() * 1.4,
          vz: (Math.random() - 0.5) * 2.8,
          life: 2.4,
        });
      }
    }
  }

  public renderFrame(
    dt: number,
    timeSec: number,
    snap: RaidSnapshot | null,
    localPlayerId: string,
    mode: 'menu' | 'base' | 'raid',
    aimOffset: { x: number; z: number }
  ): void {
    const now = performance.now();

    // Animate Poses
    if (snap) {
      for (const p of snap.players) {
        const rig = this.playerRigs.get(p.id);
        if (rig) {
          rig.updatePose(dt, timeSec, Math.hypot(p.vx, p.vz), p.crouching, p.downed, p.yaw);
        }
      }
      for (const en of snap.enemies) {
        const rig = this.enemyRigs.get(en.id);
        if (rig) {
          rig.updatePose(dt, timeSec, en.alertState === 'patrol' ? 2.1 : 3.8, false, false, en.yaw);
        }
      }

      // Alarm Lights spin/pulse
      for (const al of this.alarmLights) {
        al.intensity = snap.alarmActive ? 14 + Math.sin(timeSec * 14) * 12 : 0;
      }

      // Extraction ring pulse
      for (const ext of snap.extractions) {
        const ring = this.extractionRings.get(ext.id);
        if (ring) {
          const s = 1 + Math.sin(timeSec * 3.5) * 0.04;
          ring.scale.set(s, s, 1);
        }
      }
    }

    // Update tracers & shell casings
    for (let i = this.tracers.length - 1; i >= 0; i--) {
      if (now >= this.tracers[i].expiresAt) {
        this.dynamicGroup.remove(this.tracers[i].mesh);
        (this.tracers[i].mesh.material as THREE.Material).dispose();
        this.tracers.splice(i, 1);
      }
    }
    for (let i = this.casings.length - 1; i >= 0; i--) {
      const c = this.casings[i];
      c.life -= dt;
      if (c.life <= 0) {
        this.dynamicGroup.remove(c.mesh);
        this.casings.splice(i, 1);
        continue;
      }
      if (c.mesh.position.y > 0.04 || c.vy > 0) {
        c.vy -= 9.8 * dt;
        c.mesh.position.x += c.vx * dt;
        c.mesh.position.y = Math.max(0.03, c.mesh.position.y + c.vy * dt);
        c.mesh.position.z += c.vz * dt;
        c.mesh.rotation.x += dt * 8;
        if (c.mesh.position.y <= 0.04 && c.vy < 0) {
          c.vy = -c.vy * 0.35;
          c.vx *= 0.5;
          c.vz *= 0.5;
        }
      }
    }

    // Rain animation
    if (this.rainPoints && this.currentMap) {
      const attr = this.rainPoints.geometry.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < attr.count; i++) {
        let y = attr.getY(i) - 18 * dt;
        if (y < 0) y = 14;
        attr.setY(i, y);
      }
      attr.needsUpdate = true;
    }

    // Camera Tracking
    this.shakeMag = Math.max(0, this.shakeMag - dt * 1.8);
    const sx = (Math.random() - 0.5) * this.shakeMag;
    const sz = (Math.random() - 0.5) * this.shakeMag;

    if (mode === 'menu') {
      // Frame operator cleanly on the right side of the Main Menu inside the central bunker bay (no pillar occlusion)
      const sway = Math.sin(timeSec * 0.35) * 0.16;
      this.camPos.set(0.15 + sway, 1.58, 3.25);
      this.camLook.set(0.25, 1.04, 0.25);
    } else if (snap) {
      const lp = snap.players.find((p) => p.id === localPlayerId) ?? snap.players[0];
      if (lp) {
        const targetX = lp.x + aimOffset.x * (mode === 'raid' ? 2.6 : 1.0);
        const targetZ = lp.z + aimOffset.z * (mode === 'raid' ? 2.6 : 1.0);
        const height = mode === 'base' ? 12.5 : 16.5;
        const backZ = mode === 'base' ? 10.5 : 12.5;
        this.camLook.lerp(new THREE.Vector3(targetX, 0.9, targetZ), Math.min(1, dt * 8));
        this.camPos.lerp(new THREE.Vector3(targetX, height, targetZ + backZ), Math.min(1, dt * 7));

        this.dirLight.position.set(this.camLook.x + 16, 26, this.camLook.z + 14);
        this.dirLight.target.position.copy(this.camLook);
      }
    }

    this.camera.position.set(this.camPos.x + sx, this.camPos.y, this.camPos.z + sz);
    this.camera.lookAt(this.camLook);

    if (this.composer) {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }
  }

  public dispose(): void {
    this.texLib.dispose();
    this.composer?.dispose();
    this.renderer.dispose();
  }
}

/**
 * Dedicated 3D Operator Turntable renderer embedded inside Tab Inventory & Wardrobe customization modals.
 */
export class CharacterTurntable {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(34, 0.75, 0.1, 30);
  private rig = new OperatorRig(false);
  private yaw = 0.35;
  private dragging = false;
  private lastX = 0;

  constructor(private container: HTMLElement) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.container.appendChild(this.renderer.domElement);

    this.scene.add(new THREE.HemisphereLight('#c4d6eb', '#2a323d', 1.8));
    const key = new THREE.DirectionalLight('#ffe4c4', 2.4);
    key.position.set(2.5, 4, 3.5);
    const rim = new THREE.DirectionalLight('#6ea8dc', 1.6);
    rim.position.set(-3, 3, -2);
    this.scene.add(key, rim);

    const floor = new THREE.Mesh(
      new THREE.CylinderGeometry(0.95, 1.05, 0.08, 28),
      new THREE.MeshStandardMaterial({ color: '#1b2129', metalness: 0.75, roughness: 0.35 })
    );
    floor.position.y = -0.04;
    this.scene.add(floor);

    this.rig.setLaserVisible(false);
    this.scene.add(this.rig.root);

    this.camera.position.set(0, 1.35, 3.3);
    this.camera.lookAt(0, 0.96, 0);

    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', (e) => {
      this.dragging = true;
      this.lastX = e.clientX;
    });
    window.addEventListener('pointerup', () => {
      this.dragging = false;
    });
    window.addEventListener('pointermove', (e) => {
      if (!this.dragging) return;
      this.yaw += (e.clientX - this.lastX) * 0.012;
      this.lastX = e.clientX;
    });

    this.resize();
  }

  public resize(): void {
    const w = Math.max(180, this.container.clientWidth || 260);
    const h = Math.max(240, this.container.clientHeight || 360);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    this.renderer.setSize(w, h, false);
  }

  public update(equipment: EquipmentLoadout, custom: CustomizationState, dt: number, timeSec: number): void {
    this.rig.syncEquipment(equipment, custom, 1);
    if (!this.dragging) this.yaw += dt * 0.28;
    this.rig.updatePose(dt, timeSec, 0, false, false, this.yaw);
    this.renderer.render(this.scene, this.camera);
  }

  public dispose(): void {
    this.renderer.dispose();
  }
}
