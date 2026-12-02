// Tests phase 5 : lecture vocale (texte radio) et réponses rapides.
import { describe, it, expect } from 'vitest';
import arbo from '../src/data/arbo.json';
import { createEngine } from '../src/engine/composer.js';
import { repliesFor, buildReply } from '../src/engine/replies.js';
import { oralMessage, oralCallsign, expandAbbreviations } from '../src/lib/oral.js';

const engine = createEngine(arbo, {});
const pick = (segs, bouton) => {
  const step = engine.step(segs);
  return [...segs, engine.choice(step, step.choices.find((c) => c.bouton === bouton))];
};

describe('lecture vocale', () => {
  it('format radio de la spec (§5 ter), code jamais lu', () => {
    let segs = [];
    for (const b of ['SITREP', 'MOUVEMENT', 'EN MOUVEMENT', 'OBJECTIF', '10 MN', 'OPÉRATIONNELLE 100 %']) segs = pick(segs, b);
    const text = engine.render(segs, {}, { oral: true }).text;
    expect(text).toBe('En mouvement vers Objectif, E.T.A. 10 minutes, unité opérationnelle cent pour cent.');
    const phrase = oralMessage({ dest: 'ALPHA', from: 'ZULU-2', category: 'SITREP', text });
    expect(phrase).toBe('Alpha de Zulu 2. Sitrep. En mouvement vers Objectif. E.T.A. 10 minutes. unité opérationnelle cent pour cent.');
    expect(phrase).not.toContain('1-2-1');
  });

  it('abréviations développées sans les champs « oral »', () => {
    expect(expandAbbreviations('7 adversaires en déplacement, B3, azimut 045° (NE).'))
      .toBe('7 adversaires en déplacement. B 3. azimut 045 degrés nord-est.');
    expect(expandAbbreviations('ETA 5 mn, à 50-100 m, 75 %')).toBe('E.T.A. 5 minutes. à 50 à 100 mètres. 75 pour cent');
    expect(oralCallsign('X-RAY-12')).toBe('X Ray 12');
  });
});

describe('réponses rapides', () => {
  it('jeu de réponses selon la catégorie du message reçu', () => {
    expect(repliesFor(arbo, 1).map((c) => c.bouton)).toEqual(['REÇU', 'PRÉCISEZ', 'CONFIRMEZ']);
    expect(repliesFor(arbo, 3).map((c) => c.bouton)).toContain("COMPRIS, J'EXÉCUTE");
    expect(repliesFor(arbo, 4).map((c) => c.bouton)).toContain('PARTIELLEMENT ACCORDÉE');
  });

  it('message court, indépendant, lié à l\'original', () => {
    const original = { id: 'abc', category: 3 };
    const r = buildReply(arbo, original, repliesFor(arbo, 3)[0]);
    expect(r).toMatchObject({ category: 6, code: '6-3-1', text: "Compris, j'exécute.", replyTo: 'abc' });
  });
});
