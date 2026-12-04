import { describe, it, expect } from 'vitest';
import { computeLoss, budget, knifeEdge, watts, SPECS } from '../src/radio/portee.js';
import { RADIOS } from '../src/radio/models/index.js';

const at = (r, a, d) => r.loss[a * r.n + Math.round(d / r.pas) - 1];

describe('portée théorique', () => {
  it('chaque radio du Docu a ses caractéristiques', () => {
    for (const r of RADIOS) expect(SPECS[r.id], r.id).toBeTruthy();
    expect(watts('hd1', 'High', 446)).toBe(8);
    expect(watts('hd1', 'High', 145)).toBe(10);
  });

  it('terrain plat : sol plan à 2 rayons, portée de quelques km pour 4 W', () => {
    const r = computeLoss({ elev: () => 100, mhz: 446, rayon: 10000, az: 4 });
    const [fiable, limite] = budget(4, 446, -121);
    expect(at(r, 0, 1000)).toBeLessThan(fiable);
    expect(at(r, 0, 10000)).toBeGreaterThan(limite);
    expect(at(r, 0, 2000) - at(r, 0, 1000)).toBeCloseTo(12.5, 0); // 40 log 2 + un peu de courbure terrestre
  });

  it('une colline coupe la liaison derrière elle, pas devant', () => {
    // Crête de 80 m à 1 km au nord
    const elev = (x, y) => (Math.abs(y - 1000) < 100 ? 180 : 100);
    const r = computeLoss({ elev, mhz: 446, rayon: 4000, az: 4 });
    expect(at(r, 0, 2000) - at(r, 2, 2000)).toBeGreaterThan(15); // nord masqué vs sud dégagé
  });

  it('la forêt traversée ajoute un affaiblissement plafonné', () => {
    const r0 = computeLoss({ elev: () => 0, mhz: 446, rayon: 3000, az: 4 });
    const r1 = computeLoss({ elev: () => 0, clutter: () => 1, mhz: 446, rayon: 3000, az: 4 });
    const delta = at(r1, 0, 3000) - at(r0, 0, 3000);
    expect(delta).toBeGreaterThan(20);
    expect(delta).toBeLessThanOrEqual(25.01);
  });

  it('J(ν) : 6 dB en rasant, 0 bien dégagé', () => {
    expect(knifeEdge(0)).toBeCloseTo(6, 0);
    expect(knifeEdge(-1)).toBe(0);
  });
});
