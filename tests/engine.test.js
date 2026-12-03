// Tests du moteur de composition : les 4 exemples de la spec (§8.4) + règles.
import { describe, it, expect } from 'vitest';
import arbo from '../src/data/arbo.json';
import { createEngine, cardinal } from '../src/engine/composer.js';
import { validateArbo } from '../src/engine/validate.js';
import { messageLine } from '../src/lib/format.js';

const library = [
  { type: 'lieu', num: 3, label: 'BOOZE BAR', text: 'le Booze Bar', grid: null, branches: null },
  { type: 'vip', num: 1, label: 'COLONEL', text: 'le Colonel', grid: null, branches: null },
  { type: 'objet', num: 1, label: 'VALISE', text: 'la valise nucléaire', grid: null, branches: null },
];
const squads = [{ id: 's1', name: 'Alpha', sort: 1 }, { id: 's2', name: 'Bravo', sort: 2 }];
const engine = createEngine(arbo, { library, squads });

/** Simule les touches : chaque action est un libellé de bouton ou une saisie spéciale. */
function compose(...actions) {
  const segs = [];
  for (const a of actions) {
    const step = engine.step(segs);
    if (!step) throw new Error(`Message déjà terminé avant « ${JSON.stringify(a)} »`);
    if (a === 'IGNORER') segs.push(engine.skip(step));
    else if (typeof a === 'object' && 'n' in a) segs.push(engine.number(step, a.n));
    else if (typeof a === 'object' && 'azimut' in a) segs.push(engine.azimut(step, a.azimut));
    else if (typeof a === 'object' && 'grille' in a) segs.push(engine.grid(step, a.grille[0], a.grille[1]));
    else if (typeof a === 'object' && 'libre' in a) segs.push(engine.free(step, a.libre));
    else {
      const choice = step.choices.find((c) => c.bouton === a);
      if (!choice) throw new Error(`Bouton « ${a} » absent de l'étape ${step.titre} : ${step.choices.map((c) => c.bouton)}`);
      segs.push(engine.choice(step, choice));
    }
  }
  return segs;
}

const line = (segs, extras, dest, from) => {
  const r = engine.render(segs, extras);
  return messageLine(
    { created_at: new Date(2026, 11, 20, 14, 12).toISOString(), channel_id: 'c', sender_callsign: from, category: r.category, code: r.code, text: r.text },
    { channelsById: { c: { type: 'squad', name: dest } } },
  );
};

describe('arbo.json', () => {
  it('passe la validation (≤ 8 choix, codes uniques, listes existantes, ≤ 8 touches)', () => {
    const { errors, maxTouches } = validateArbo(arbo);
    expect(errors).toEqual([]);
    expect(maxTouches).toBeLessThanOrEqual(8);
  });

  it('détecte une étape à plus de 8 choix et une liste inexistante', () => {
    const bad = structuredClone(arbo);
    bad.listes.ETA.choix.push({ code: 9, bouton: 'X', texte: 'x' });
    bad.categories[0].sujets[0].suite.push('INEXISTANTE');
    const { errors } = validateArbo(bad);
    expect(errors.some((e) => e.includes('9 choix'))).toBe(true);
    expect(errors.some((e) => e.includes('INEXISTANTE'))).toBe(true);
  });
});

describe('exemples §8.4', () => {
  it('1. SITREP mouvement : 6 touches', () => {
    const segs = compose('SITREP', 'MOUVEMENT', 'EN MOUVEMENT', 'OBJECTIF', '10 MN', 'OPÉRATIONNELLE 100 %');
    const r = engine.render(segs);
    expect(engine.touches(segs)).toBe(6);
    expect(r.done).toBe(true);
    expect(r.code).toBe('1-2-1-1-4-1');
    expect(r.text).toBe('En mouvement vers Objectif, ETA 10 mn, unité opérationnelle 100 %.');
    expect(line(segs, {}, 'Alpha', 'ZULU-2'))
      .toBe('> 14h12 / ALPHA de ZULU-2 [1-2-1-1-4-1] — SITREP : En mouvement vers Objectif, ETA 10 mn, unité opérationnelle 100 %.');
  });

  it('1 bis. avec un lieu Custom : code L03', () => {
    const segs = compose('SITREP', 'MOUVEMENT', 'EN MOUVEMENT', 'BOOZE BAR', '10 MN', 'OPÉRATIONNELLE 100 %');
    const r = engine.render(segs);
    expect(r.code).toBe('1-2-1-L03-4-1');
    expect(r.text).toBe('En mouvement vers le Booze Bar, ETA 10 mn, unité opérationnelle 100 %.');
  });

  it('2. ORDRE accélérer, étapes ignorées', () => {
    const segs = compose('ORDRE', 'DÉPLACEMENT', 'ACCÉLÉRER', 'IGNORER', 'IGNORER', 'IGNORER', 'AU CONTACT ADVERSE');
    const r = engine.render(segs);
    expect(engine.touches(segs)).toBe(7);
    expect(r.done).toBe(true);
    expect(r.code).toBe('3-1-3-0-0-0-2');
    expect(r.text).toBe('Accélérer mouvement, prochaine communication au contact adverse.');
    expect(line(segs, {}, 'ZULU-2', 'ALPHA'))
      .toBe('> 14h12 / ZULU-2 de ALPHA [3-1-3-0-0-0-2] — ORDRE : Accélérer mouvement, prochaine communication au contact adverse.');
  });

  it('2 bis. Valider tôt : le message est utilisable sans les étapes restantes', () => {
    const segs = compose('ORDRE', 'DÉPLACEMENT', 'ACCÉLÉRER');
    const r = engine.render(segs);
    expect(r.done).toBe(false);
    expect(r.text).toBe('Accélérer mouvement.');
    expect(r.code).toBe('3-1-3');
  });

  it('3. SITREP contact RAS : 3 touches, fin automatique', () => {
    const segs = compose('SITREP', 'CONTACT', 'RAS');
    const r = engine.render(segs);
    expect(engine.touches(segs)).toBe(3);
    expect(r.done).toBe(true);
    expect(r.code).toBe('1-1-1');
    expect(r.text).toBe('Contact RAS.');
  });

  it('4. RENS : molette (7), grille B3, boussole 45°', () => {
    const segs = compose('RENS', 'PERSONNES / UNITÉ', 'ADVERSAIRE', { n: 7 }, 'EN DÉPLACEMENT', { grille: 'B3' }, { azimut: 45 });
    const r = engine.render(segs);
    expect(r.done).toBe(true);
    expect(r.code).toBe('2-1-1-N7-1-GB3-A045');
    expect(r.text).toBe('7 adversaires en déplacement, B3, azimut 045° (NE).');
    expect(engine.touches(segs)).toBe(8);
  });
});

describe('règles du moteur', () => {
  it('singulier / nombre inconnu à la molette', () => {
    expect(engine.render(compose('RENS', 'PERSONNES / UNITÉ', 'ADVERSAIRE', { n: 1 })).text).toBe('1 adversaire.');
    expect(engine.render(compose('RENS', 'PERSONNES / UNITÉ', 'ADVERSAIRE', { n: null })).text)
      .toBe('Adversaires en nombre inconnu.');
  });

  it('saisie libre « 9 » à une étape', () => {
    const segs = compose('SITREP', 'MOUVEMENT', 'EN MOUVEMENT', { libre: 'la ferme' });
    expect(engine.render(segs).text).toBe('En mouvement vers la ferme.');
    expect(engine.render(segs).code).toBe('1-2-1-9');
  });

  it('catégorie 9 CUSTOM : message entièrement libre', () => {
    const segs = compose('CUSTOM', { libre: 'rdv au parking à 16h' });
    const r = engine.render(segs);
    expect(r).toMatchObject({ category: 9, code: '9-9', text: 'Rdv au parking à 16h.', done: true });
  });

  it('URGENCE : choix direct puis lieu', () => {
    const r = engine.render(compose('URGENCE', 'BLESSÉ RÉEL', { grille: 'C4' }));
    expect(r).toMatchObject({ category: 5, code: '5-1-GC4', text: 'BLESSÉ RÉEL, C4.', done: true });
  });

  it('choix dynamiques : VIP, objets, escouades', () => {
    expect(engine.step(compose('RENS', 'VIP / PERSONNAGE')).choices.map((c) => c.code)).toEqual(['V01']);
    expect(engine.step(compose('RENS', 'VÉHICULE / MATÉRIEL')).choices[0]).toMatchObject({ code: 'O01', bouton: 'VALISE' });
    const r = engine.render(compose('SITREP', 'LIAISON', 'LIAISON PERDUE', 'BRAVO'));
    expect(r).toMatchObject({ code: '1-5-1-U2', text: 'Liaison perdue avec Bravo.' });
  });

  it('branchement conditionnel dans une liste (Par l\'itinéraire → LIEU)', () => {
    const segs = compose('ORDRE', 'DÉPLACEMENT', 'AVANCER', 'OBJECTIF', "PAR L'ITINÉRAIRE…", 'BOOZE BAR');
    expect(engine.render(segs).text).toBe("Avancer vers Objectif, par l'itinéraire le Booze Bar.");
    // « remplace » : la suite du choix remplace les étapes restantes (budget de 8 touches)
    expect(engine.step(segs)).toBeNull();
  });

  it('grille ajoutée sur l\'écran de validation si aucune localisation', () => {
    const segs = compose('RENS', 'BRUIT / INDICE', 'TIRS');
    expect(engine.hasLocation(segs)).toBe(false);
    expect(engine.render(segs, { grid: 'D5' })).toMatchObject({ code: '2-5-4-GD5', text: 'Tirs, D5.' });
  });

  it('points cardinaux', () => {
    expect([0, 44, 90, 180, 225, 315, 359].map(cardinal)).toEqual(['N', 'NE', 'E', 'S', 'SO', 'NO', 'N']);
  });
});

describe('saisie libre à chaque étape', () => {
  it('sujet libre : le texte devient le message', () => {
    const r = engine.render(compose('SITREP', { libre: 'pneu crevé au parking' }));
    expect(r).toMatchObject({ code: '1-9', text: 'Pneu crevé au parking.', done: true });
  });
  it('molette libre : texte à la place du nombre', () => {
    const r = engine.render(compose('RENS', 'PERSONNES / UNITÉ', 'ADVERSAIRE', { libre: 'une dizaine' }));
    expect(r).toMatchObject({ code: '2-1-1-9', text: 'Adversaire, une dizaine.' });
  });
});

import { jaugeValues } from '../src/player/widgets/jauge.js';

describe('Distance à la jauge', () => {
  it('crans progressifs de 0 à 1000 m', () => {
    const v = jaugeValues(0, 1000);
    expect(v.slice(0, 3)).toEqual([0, 5, 10]);
    expect(v).toContain(150);
    expect(v).toContain(325);
    expect(v.at(-1)).toBe(1000);
  });

  it('segment D150 : « à 150 m », oral « 150 mètres »', () => {
    const segs = compose('SITREP', 'CONTACT', 'FORCES HOSTILES', { n: 3 }, 'IGNORER');
    const st = engine.step(segs);
    expect(st?.etape).toBe('DISTANCE');
    segs.push(engine.distance(st, 150));
    expect(engine.render(segs).code).toMatch(/-D150/);
    expect(engine.render(segs).text).toContain('à 150 m');
    expect(engine.render(segs, {}, { oral: true }).text).toContain('150 mètres');
  });
});
