import {
  Scene, Fog, Color, HemisphereLight, DirectionalLight, Mesh, PlaneGeometry, Group,
} from 'three';
import { CONFIG } from '../config.js';
import { PALETTE, mat, matNoFog } from '../kit/Materials.js';
import { sphere, cone, cylinder, box, ico } from '../kit/Primitives.js';

// Scene, fog, lights, ground, snowbanks, side trees/rocks/cabins and layered mountains.
const SIDE_SPACING = 14, SIDE_COUNT = 22;

export class Scenery {
  constructor() {
    const F = CONFIG.fog, L = CONFIG.light, S = CONFIG.slope;
    this.scene = new Scene();
    this.scene.background = new Color(PALETTE.iceLight);
    this.fogObj = new Fog(PALETTE.iceLight, F.near, F.far);
    this.scene.fog = this.fogObj;

    this.scene.add(new HemisphereLight(PALETTE.snowWhite, PALETTE.iceBlue, L.hemiIntensity));
    const sun = new DirectionalLight(PALETTE.snowWhite, L.dirIntensity);
    sun.position.set(L.dirPosition.x, L.dirPosition.y, L.dirPosition.z);
    this.scene.add(sun);

    this.ground = new Mesh(new PlaneGeometry(S.groundWidth, S.groundLength), mat('snowWhite'));
    this.ground.rotation.x = -Math.PI / 2;
    this.scene.add(this.ground);

    // Snowbanks, recycled by wrapping.
    const B = CONFIG.banks;
    this.bankSpan = B.spacing * B.count;
    this.banks = [];
    for (const side of [-1, 1]) for (let i = 0; i < B.count; i++) {
      const bank = sphere('snowShadow', 1, [side * B.offsetX, 0, 0], [1.2 + (i % 3) * 0.2, 0.7, 2.2]);
      bank.userData.baseZ = -i * B.spacing;
      this.scene.add(bank); this.banks.push(bank);
    }

    // Side scenery: tree clusters, rocks, cabins, wrapped like the banks (deterministic layout).
    this.side = [];
    this.sideSpan = SIDE_SPACING * SIDE_COUNT;
    for (const side of [-1, 1]) for (let i = 0; i < SIDE_COUNT; i++) {
      const h = Math.sin(i * 12.9898 + side * 78.233) * 43758.5453; const r = h - Math.floor(h);
      const g = new Group();
      const kind = r < 0.62 ? 'trees' : r < 0.85 ? 'rocks' : 'cabin';
      if (kind === 'trees') {
        for (let k = 0; k < 3; k++) g.add(this.miniTree(k * 2.2 - 2.2, (r * 5 + k) % 2 * 2, 0.8 + ((k + i) % 3) * 0.3));
      } else if (kind === 'rocks') {
        g.add(ico('rockBlueGrey', 0.7, [0, 0.35, 0], [1.4, 0.9, 1.1]));
        g.add(ico('snowWhite', 0.4, [0, 0.7, 0], [1.2, 0.5, 1]));
      } else {
        g.add(box('woodBrown', 2.6, 1.6, 2.2, [0, 0.8, 0]));
        g.add(cone('snowWhite', 2.2, 1.2, [0, 2.1, 0]));
        g.children[g.children.length - 1].rotation.y = Math.PI / 4;
        g.add(box('beltGold', 0.5, 0.5, 0.1, [0.5, 0.9, 1.12]));
      }
      g.position.set(side * (11 + r * 20), 0, 0);
      g.userData.baseZ = -i * SIDE_SPACING;
      this.scene.add(g); this.side.push(g);
    }

    // Distant mountains: layered cones/pyramids in lighter and lighter blues, fog-free so they show.
    this.mountains = new Group();
    const layers = [['iceBlue', 230, 1.0], ['iceLight', 300, 1.15], ['snowShadow', 360, 1.3]];
    layers.forEach(([col, dist, k], li) => {
      for (let i = 0; i < 9; i++) {
        const x = (i - 4) * 90 + (li % 2) * 40;
        const h = (50 + ((i * 37 + li * 11) % 5) * 12) * k;
        const m = cone(col, h * 0.6, h, [x, h / 2 - 5, -dist]);
        m.material = matNoFog(col);
        m.scale.set(1, 1, 1);
        const cap = cone('snowWhite', h * 0.2, h * 0.34, [x, h * 0.84 - 5, -dist]);
        cap.material = matNoFog('snowWhite');
        this.mountains.add(m, cap);
      }
    });
    this.scene.add(this.mountains);
  }

  miniTree(x, z, s) {
    const g = new Group();
    g.add(cylinder('woodBrown', 0.2, 0.7, [0, 0.35, 0]));
    g.add(cone('pineTeal', 1.0, 1.5, [0, 1.4, 0]));
    g.add(cone('pineTeal', 0.72, 1.2, [0, 2.2, 0]));
    g.add(cone('snowWhite', 0.5, 0.7, [0, 2.65, 0]));
    g.position.set(x, 0, z); g.scale.setScalar(s);
    return g;
  }

  update(playerZ, frostT = 0) {
    this.ground.position.z = playerZ - CONFIG.slope.groundLength * 0.25;
    const wrap = (obj, span, behind) => {
      const rel = obj.userData.baseZ - (playerZ + behind);
      obj.position.z = playerZ + behind + (((rel % span) + span) % span - span);
    };
    for (const b of this.banks) wrap(b, this.bankSpan, 20);
    for (const s of this.side) wrap(s, this.sideSpan, 20);
    // Mountains stay at a fixed distance ahead of the player.
    this.mountains.position.z = playerZ;
    // Sky gets paler with frost level.
    this.fogObj.far = CONFIG.fog.far - frostT * 12;
  }
}
