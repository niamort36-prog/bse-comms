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
    else if (typeof a === 'object' && 'direction' in a) segs.push(engine.direction(step, a.direction));
    else if (typeof a === 'object' && 'heure' in a) segs.push(engine.heure(step, ...a.heure));
    else if (typeof a === 'object' && 'libre' in a) segs.push(engine.free(step, a.libre));
    else {
      // URGENCE / CUSTOM : hors de l'étape 1 (bouton Urgence, bouton Saisie)
      const choice = step.choices.find((c) => c.bouton === a)
        ?? (step.etape === 'CATEGORIE' ? arbo.categories.find((c) => c.bouton === a) : null);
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

describe('arbo.json (arborescence v1.0, fichier Excel)', () => {
  it('passe la validation (≤ 8 choix, codes uniques, listes existantes, ≤ 10 touches)', () => {
    const { errors, maxTouches } = validateArbo(arbo);
    expect(errors).toEqual([]);
    expect(maxTouches).toBeLessThanOrEqual(10);
  });

  it('détecte une étape à plus de 8 choix et une liste inexistante', () => {
    const bad = structuredClone(arbo);
    bad.listes.OPT_111.choix.push(...[6, 7, 8, 9].map((code) => ({ code, bouton: `X${code}`, texte: 'x' })));
    bad.categories[0].sujets[0].suite.push('INEXISTANTE');
    const { errors } = validateArbo(bad);
    expect(errors.some((e) => e.includes('9 choix'))).toBe(true);
    expect(errors.some((e) => e.includes('INEXISTANTE'))).toBe(true);
  });

  it('étape 1 : les 4 catégories seulement (URGENCE = bouton Urgence, CUSTOM = bouton Saisie)', () => {
    expect(engine.step([]).choices.map((c) => c.bouton)).toEqual(['SITREP', 'RENS', 'ORDRE', 'REQUÊTE']);
  });

  it('les 4 catégories du fichier, puis URGENCE et CUSTOM', () => {
    expect(arbo.categories.map((c) => c.bouton)).toEqual(['SITREP', 'RENS', 'ORDRE', 'REQUÊTE', 'URGENCE', 'MARSHAL', 'CUSTOM']);
    expect(arbo.categories[0].sujets.map((s) => s.bouton)).toEqual(['POSITION / DETECTION', 'ACTION', 'MISSION', 'CAPACITÉ']);
  });
});

describe('phrases de la colonne REMARQUE', () => {
  it('SITREP en position sur la grille : code 1-1-1-2-GB3', () => {
    const r = engine.render(compose('SITREP', 'POSITION / DETECTION', 'EN POSITION', 'GRILLE', { grille: 'B3' }));
    expect(r).toMatchObject({ code: '1-1-1-2-GB3', text: 'Mon unité est statique sur la position B3.', done: true });
  });

  it('SITREP sans variable : fin automatique', () => {
    const segs = compose('SITREP', 'MISSION', 'ACCOMPLIE');
    expect(engine.step(segs)).toBeNull();
    expect(engine.render(segs).text).toBe('La mission de mon unité est accomplie.');
  });

  it('option ignorée : phrase du niveau au-dessus', () => {
    const segs = compose('SITREP', 'POSITION / DETECTION', 'EN APPROCHE', 'IGNORER');
    expect(engine.render(segs).text).toBe('Mon unité est en approche.');
  });

  it('pourcentage et nombre remplacent « X »', () => {
    expect(engine.render(compose('SITREP', 'CAPACITÉ', 'RÉDUITE', { n: 60 })).text)
      .toBe('Mon unité est partiellement opérationnelle à 60 %.');
    expect(engine.render(compose('SITREP', 'CAPACITÉ', 'PROBLÈME MATÉRIEL', 'REPLIQUE HORS DE COMBAT', { n: 2 })).text)
      .toBe('Mon unité compte 2 répliques hors de combat.');
  });

  it('RENS complet : nombre, grille, direction, distance (9 touches)', () => {
    const segs = compose('RENS', 'UNITÉS', 'HOSTILE', 'EN MOUVEMENT', { n: 3 }, { grille: 'C4' }, { direction: 2 });
    const st = engine.step(segs);
    expect(st.type).toBe('jauge');
    segs.push(engine.distance(st, 150));
    const r = engine.render(segs);
    expect(r.code).toBe('2-1-1-1-N3-GC4-H02-D150');
    expect(r.text).toBe('Je détecte une unité hostile en mouvement, nombre : 3, en C4, direction 2H, à 150 m.');
    expect(engine.touches(segs)).toBe(9);
    expect(engine.render(segs, {}, { oral: true }).text).toContain('direction 2 heures');
  });

  it('direction à la boussole du téléphone : azimut', () => {
    const segs = compose('ORDRE', 'COMBAT / APPUI', 'REPORTER LE FEU', { direction: { azimut: 50 } });
    expect(engine.render(segs)).toMatchObject({ code: '3-2-5-A050', text: 'Votre unité doit reporter le feu, direction 050° (ENE).' });
  });

  it('direction en point cardinal', () => {
    const segs = compose('ORDRE', 'COMBAT / APPUI', 'REPORTER LE FEU', { direction: 'NNE' });
    expect(engine.render(segs)).toMatchObject({ code: '3-2-5-CNNE', text: 'Votre unité doit reporter le feu, direction NNE.' });
  });

  it('ORDRE : POI (vocabulaire Custom) puis unité', () => {
    const segs = compose('ORDRE', 'OBJECTIF', 'TRANSPORTER / ESCORTER', 'POI OP', 'BOOZE BAR', 'BRAVO');
    expect(engine.render(segs)).toMatchObject({
      code: '3-1-5-3-L03-U2', text: 'Votre unité doit transporter / escorter vers la position le Booze Bar, unité Bravo.',
    });
  });

  it('heure précise et durée', () => {
    expect(engine.render(compose('ORDRE', 'COORDINATION', 'PASSER A L’ACTION', 'A UNE HEURE PRÉCISE', { heure: [14, 30] })))
      .toMatchObject({ code: '3-4-1-4-T1430', text: "Votre unité doit passer à l'action à 14h30." });
    expect(engine.render(compose('ORDRE', 'COORDINATION', 'ATTENDRE', { n: 15 })).text).toBe('Votre unité doit attendre 15 mn.');
  });

  it('REQUÊTE : unité X puis grille', () => {
    const r = engine.render(compose('REQUÊTE', 'COMBAT / APPUI', 'MORTIER', 'ALPHA', { grille: 'D5' }));
    expect(r.text).toBe("Je demande à l'unité Alpha d'employer un mortier, en D5.");
  });
});

describe('règles du moteur', () => {
  it('saisie libre à une étape de variable', () => {
    const segs = compose('REQUÊTE', 'INFORMATION', 'SITUATION UNITE', { libre: 'les éclaireurs' });
    expect(engine.render(segs)).toMatchObject({ code: '4-1-1-9', text: "Je demande des informations sur la situation de l'unité les éclaireurs." });
  });

  it('catégorie 9 CUSTOM : message entièrement libre', () => {
    const r = engine.render(compose('CUSTOM', { libre: 'rdv au parking à 16h' }));
    expect(r).toMatchObject({ category: 9, code: '9-9', text: 'Rdv au parking à 16h.', done: true });
  });

  it('URGENCE : choix direct puis lieu', () => {
    const r = engine.render(compose('URGENCE', 'BLESSÉ RÉEL', { grille: 'C4' }));
    expect(r).toMatchObject({ category: 5, code: '5-1-GC4', text: 'BLESSÉ RÉEL, C4.', done: true });
  });

  it('listes UNIT et POI : vocabulaire Custom de l’ORGA (escouades si aucune unité Custom)', () => {
    const lib = [...library, { type: 'unite', num: 1, label: 'SECTION ROUGE', text: 'Section Rouge', grid: null, branches: null }];
    const e2 = createEngine(arbo, { library: lib, squads });
    const segs = [];
    for (const b of ['REQUÊTE', 'COMBAT / APPUI', 'HALTE AU FEU']) {
      const st = e2.step(segs);
      segs.push(e2.choice(st, (st.choices.find((c) => c.bouton === b) ?? arbo.categories.find((c) => c.bouton === b))));
    }
    const st = e2.step(segs);
    expect(st.choices.map((c) => c.bouton)).toEqual(['SECTION ROUGE']);
    segs.push(e2.choice(st, st.choices[0]));
    expect(e2.render(segs)).toMatchObject({ code: '4-4-3-U01', text: "Je demande à l'unité Section Rouge de cesser le feu." });
    expect(engine.step(compose('ORDRE', 'OBJECTIF', 'AVANCER / PROGRESSER', 'POI OP')).choices.map((c) => c.bouton)).toEqual(['BOOZE BAR']);
  });

  it('MARSHAL : catégorie 7 cachée, sans priorité urgente', () => {
    const urg = arbo.categories.find((c) => c.urgence);
    expect(urg.choix.filter((c) => c.marshal).map((c) => c.code)).toEqual([5, 6]);
    expect(engine.step([]).choices.some((c) => c.code === 7)).toBe(false);
    const r = engine.render(compose('MARSHAL', "BESOIN D'UN MARSHAL", { grille: 'B2' }));
    expect(r).toMatchObject({ category: 7, code: '7-5-GB2', text: "Besoin d'un marshal, B2.", done: true });
  });

  it('grille ajoutée sur l\'écran de validation si aucune localisation', () => {
    const segs = compose('SITREP', 'ACTION', 'AU CONTACT');
    expect(engine.hasLocation(segs)).toBe(false);
    expect(engine.render(segs, { grid: 'D5' })).toMatchObject({ code: '1-2-1-GD5', text: 'Mon unité est au contact, D5.' });
  });

  it('points cardinaux', () => {
    expect([0, 44, 90, 180, 225, 315, 359].map(cardinal)).toEqual(['N', 'NE', 'E', 'S', 'SO', 'NO', 'N']);
  });

  it('sujet libre : le texte devient le message', () => {
    const r = engine.render(compose('SITREP', { libre: 'pneu crevé au parking' }));
    expect(r).toMatchObject({ code: '1-9', text: 'Pneu crevé au parking.', done: true });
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
    const segs = compose('RENS', 'TERRAIN / INSTALLATION', 'OBSTACLE', 'IGNORER', 'IGNORER');
    const st = engine.step(segs);
    expect(st?.etape).toBe('DISTANCE_M');
    segs.push(engine.distance(st, 150));
    expect(engine.render(segs).code).toMatch(/-D150/);
    expect(engine.render(segs).text).toContain('à 150 m');
    expect(engine.render(segs, {}, { oral: true }).text).toContain('150 mètres');
  });
});
