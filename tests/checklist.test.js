import { describe, it, expect } from 'vitest';
import { EQUIPEMENT, bilanBatterie, items, autonomie, PROFILS } from '../src/radio/checklist.js';
import { RADIOS } from '../src/radio/models/index.js';

describe('check-list radio', () => {
  it('chaque radio a ses données d\'équipement', () => {
    for (const r of RADIOS) expect(EQUIPEMENT[r.id]?.mah, r.id).toBeGreaterThan(0);
  });
  it('autonomie UV-5R plausible (≈ 5 à 10 h)', () => {
    const b = bilanBatterie('uv5r', 1800, 8);
    expect(b.pire).toBeLessThan(b.moyen);
    expect(b.moyen).toBeLessThan(b.mieux);
    expect(b.mieux).toBeGreaterThan(6);
    expect(b.mieux).toBeLessThan(14);
  });
  it('plus de batteries de rechange pour une op longue', () => {
    expect(bilanBatterie('uv5r', 1800, 48).rechanges).toBeGreaterThan(bilanBatterie('uv5r', 1800, 8).rechanges);
    expect(bilanBatterie('ar152', 12000, 4).rechanges).toBe(0);
  });
  it('trafic intense = moins d\'autonomie', () => {
    expect(autonomie(3, 2000, PROFILS.intense)).toBeLessThan(autonomie(3, 2000, PROFILS.calme));
  });
  it('items DMR seulement pour les radios numériques, ids uniques', () => {
    const ids = (r) => items(r, 8, 2000).flatMap((p) => p.items.map((i) => `${p.id}.${i.id}`));
    expect(ids('hd2')).toContain('avant.dmr');
    expect(ids('uv5r')).not.toContain('avant.dmr');
    expect(ids(null)).toContain('avant.dmr');
    for (const r of [null, ...RADIOS.map((x) => x.id)]) expect(new Set(ids(r)).size).toBe(ids(r).length);
  });
});
