import { describe, it, expect } from 'vitest';
import { computeLoss, budget, knifeEdge, watts, SPECS, ANTENNES, antenne, budgetLiaison, facteurVegetation, saisonDuJour, clutterLoss } from '../src/radio/portee.js';
import { RADIOS } from '../src/radio/models/index.js';

const at = (r, a, d) => r.loss[a * r.n + Math.round(d / r.pas) - 1];

describe('portée théorique', () => {
  it('chaque radio du Docu a ses caractéristiques', () => {
    for (const r of RADIOS) expect(SPECS[r.id], r.id).toBeTruthy();
    expect(watts('uv5r', 'High', 446)).toBe(3);
    expect(watts('uv5r', 'High', 145)).toBe(4.3);
  });

  it('terrain plat : sol plan à 2 rayons, portée de quelques km pour 3 W', () => {
    const r = computeLoss({ elev: () => 100, mhz: 446, rayon: 10000, az: 4 });
    const [fiable, limite] = budget(3, 446, -118);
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
    expect(delta).toBeLessThanOrEqual(32.01);
  });

  it('UV-5R High en UHF sur le gilet : ~2-4 km en terrain plat dégagé, < 1,2 km en forêt', () => {
    const portee = (clutter) => {
      const r = computeLoss({ elev: () => 0, clutter, mhz: 446, rayon: 6000, az: 1 });
      const [, limite] = budget(watts('uv5r', 'High', 446), 446, SPECS.uv5r.sens);
      let j = 0;
      while (j < r.n && r.loss[j] <= limite) j++;
      return j * r.pas;
    };
    expect(portee(() => 0)).toBeGreaterThan(1500);
    expect(portee(() => 0)).toBeLessThan(4000);
    expect(portee(() => 1)).toBeGreaterThan(300);
    expect(portee(() => 1)).toBeLessThan(1200);
    expect(portee(() => 2)).toBeLessThan(1200);
  });

  it('antennes : origine par radio, une antenne longue et le contrepoids augmentent la marge', () => {
    expect(ANTENNES[0].id).toBe('origine');
    expect(antenne('ar152').cm).toBe(48);
    const [, base] = budget(3, 446, -118, antenne('uv5r'));
    const [, longue] = budget(3, 446, -118, antenne('uv5r', 'abbree108'));
    expect(longue - base).toBeGreaterThan(10);
    const [, v0] = budget(4, 145, -118, antenne('uv5r'));
    const [, v1] = budget(4, 145, -118, antenne('uv5r'), true);
    expect(v1 - v0).toBeCloseTo(6, 3);
  });

  it('J(ν) : 6 dB en rasant, 0 bien dégagé', () => {
    expect(knifeEdge(0)).toBeCloseTo(6, 0);
    expect(knifeEdge(-1)).toBe(0);
  });
});

import { kv, classeLigne, BROUILLAGE } from '../src/radio/portee.js';

describe('brouillage : lignes HT et antennes relais', () => {
  it('tension OSM → classe de ligne', () => {
    expect(kv({ voltage: '400000;225000' })).toBe(400);
    expect(classeLigne(kv({ voltage: '225000' }))).toBe('ht');
    expect(classeLigne(kv({ voltage: '20000' }))).toBe(null);
    expect(BROUILLAGE.mat.at(-1)).toEqual([100, 12]);
  });
  it('le brouillage local s’ajoute, celui de l’émetteur s’applique partout', () => {
    const base = computeLoss({ elev: () => 0, mhz: 446, rayon: 2000, az: 4 });
    // antenne relais 12 dB autour de (0, 1000) dans un rayon de 100 m
    const pen = (x, y) => (Math.hypot(x, y - 1000) < 100 ? 12 : 0);
    const r = computeLoss({ elev: () => 0, penalty: pen, mhz: 446, rayon: 2000, az: 4 });
    expect(at(r, 0, 1000) - at(base, 0, 1000)).toBeCloseTo(12, 3);
    expect(at(r, 2, 1000) - at(base, 2, 1000)).toBeCloseTo(0, 3);
    const r0 = computeLoss({ elev: () => 0, penalty: (x, y) => (Math.hypot(x, y) < 100 ? 6 : 0), mhz: 446, rayon: 2000, az: 4 });
    expect(at(r0, 2, 1500) - at(base, 2, 1500)).toBeCloseTo(6, 3);
  });
});

describe('saison / humidité du feuillage', () => {
  it('hiver < été sec < été mouillé en forêt', () => {
    const l = (s, h) => clutterLoss(300, 0, 446, facteurVegetation(s, h, 446));
    expect(l('hiver', 'sec')).toBeLessThan(l('ete', 'sec'));
    expect(l('ete', 'sec')).toBeLessThan(l('ete', 'mouille'));
    expect(l('ete', 'sec')).toBeCloseTo(clutterLoss(300, 0, 446), 6);
  });
  it('l\'humidité pèse plus en UHF qu\'en VHF', () => {
    expect(facteurVegetation('ete', 'mouille', 446).g).toBeGreaterThan(facteurVegetation('ete', 'mouille', 145).g);
  });
  it('sans forêt, la saison ne change rien', () => {
    const a = computeLoss({ elev: () => 0, mhz: 446, rayon: 2000, az: 2, veg: facteurVegetation('hiver', 'sec', 446) });
    const b = computeLoss({ elev: () => 0, mhz: 446, rayon: 2000, az: 2 });
    expect(Array.from(a.loss)).toEqual(Array.from(b.loss));
    const c = computeLoss({ elev: () => 0, clutter: () => 1, mhz: 446, rayon: 2000, az: 2, veg: facteurVegetation('ete', 'mouille', 446) });
    const d = computeLoss({ elev: () => 0, clutter: () => 1, mhz: 446, rayon: 2000, az: 2 });
    expect(c.loss[5]).toBeGreaterThan(d.loss[5]);
  });
  it('saison d\'après le mois', () => {
    expect(saisonDuJour(new Date(2026, 11, 9))).toBe('hiver');
    expect(saisonDuJour(new Date(2026, 6, 1))).toBe('ete');
  });
});

describe('liaison entre deux postes différents', () => {
  const poste = (id, ant = 'origine') => ({ ant: antenne(id, ant), sens: SPECS[id].sens });
  it('deux postes identiques = budget symétrique', () => {
    expect(budgetLiaison(3, 446, poste('uv5r'), poste('uv5r'))).toEqual(budget(3, 446, -118, antenne('uv5r')));
  });
  it('une meilleure antenne / sensibilité en réception allonge la portée', () => {
    const [, a] = budgetLiaison(3, 446, poste('uv5r'), poste('uv5r'));
    expect(budgetLiaison(3, 446, poste('uv5r'), poste('uv5r', 'abbree108'))[1]).toBeGreaterThan(a);
    expect(budgetLiaison(3, 446, poste('uv5r'), poste('hd2', 'rhd701'))[1]).toBeGreaterThan(a);
  });
});

import { hauteurSol, SOLS, bruitAmbiant, combineObstacles, POSITIONS, MARGE } from '../src/radio/portee.js';

describe('affinages : sol, bruit, position, obstacles réels', () => {
  it('onde de sol : h0 ≈ 1,3 m en VHF, < 0,5 m en UHF, plus forte sur sol humide', () => {
    expect(hauteurSol(146)).toBeGreaterThan(1.1);
    expect(hauteurSol(146)).toBeLessThan(1.5);
    expect(hauteurSol(446)).toBeLessThan(0.5);
    expect(hauteurSol(146, SOLS.humide)).toBeGreaterThan(hauteurSol(146));
  });
  it('bruit ambiant (P.372) : surtout en VHF, plus fort en ville', () => {
    expect(bruitAmbiant(146, -118, 'rural')).toBeGreaterThan(2);
    expect(bruitAmbiant(146, -118, 'residentiel')).toBeGreaterThan(bruitAmbiant(146, -118, 'rural'));
    expect(bruitAmbiant(446, -118, 'rural')).toBeLessThan(0.5);
  });
  it('seuil fiable TSB-88 : 16 dB au-dessus de 12 dB SINAD', () => expect(MARGE).toBe(16));
  it('un joueur couché porte moins loin que debout', () => {
    const debout = computeLoss({ elev: () => 0, mhz: 446, rayon: 2000, az: 1 });
    const couche = computeLoss({ elev: () => 0, mhz: 446, rayon: 2000, az: 1, hr: POSITIONS.couche.h });
    expect(at(couche, 0, 1000) - at(debout, 0, 1000)).toBeGreaterThan(8);
  });
  it('bois au milieu : traversé s\'il est mince, survolé (plafonné) s\'il est épais', () => {
    const base = computeLoss({ elev: () => 0, mhz: 446, rayon: 3000, az: 1 });
    const bois = (l) => computeLoss({ elev: () => 0, clutter: (x, y) => (y > 1000 && y <= 1000 + l ? 1 : 0), mhz: 446, rayon: 3000, az: 1 });
    const mince = at(bois(80), 0, 2500) - at(base, 0, 2500);
    const epais = at(bois(1200), 0, 2500) - at(base, 0, 2500);
    expect(mince).toBeGreaterThan(5);
    expect(mince).toBeLessThanOrEqual(0.12 * 80 + 0.01);
    expect(epais).toBeLessThan(0.12 * 1200);
    expect(epais).toBeGreaterThan(mince);
  });
  it('LiDAR : une clairière (< 3 m) dans une forêt OSM est dégagée, une haie hors forêt compte', () => {
    const o = combineObstacles(() => 1, (x) => (x < 0 ? 1 : 12));
    expect(o.clutter(-5, 0)).toBe(0);
    expect(o.clutter(5, 0)).toBe(1);
    const h = combineObstacles(() => 0, () => 8);
    expect(h.clutter(0, 0)).toBe(1);
    expect(combineObstacles(() => 2, null).clutter(0, 0)).toBe(2);
  });
});
