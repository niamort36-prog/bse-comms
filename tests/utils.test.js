// Tests des utilitaires purs (sans DOM ni réseau).
import { describe, it, expect } from 'vitest';
import { nextNatoNames } from '../src/lib/nato.js';
import { libraryCode } from '../src/lib/library.js';
import { esc } from '../src/lib/dom.js';

describe('nextNatoNames', () => {
  it('commence à Alpha', () => {
    expect(nextNatoNames([], 3)).toEqual(['Alpha', 'Bravo', 'Charlie']);
  });
  it('saute les noms déjà pris (insensible à la casse)', () => {
    expect(nextNatoNames(['alpha', 'Charlie'], 2)).toEqual(['Bravo', 'Delta']);
  });
});

describe('libraryCode', () => {
  it('code les entrées Custom sur 2 chiffres', () => {
    expect(libraryCode({ type: 'lieu', num: 3 })).toBe('L03');
    expect(libraryCode({ type: 'objectif', num: 12 })).toBe('B12');
    expect(libraryCode({ type: 'vip', num: 1 })).toBe('V01');
    expect(libraryCode({ type: 'objet', num: 7 })).toBe('O07');
  });
});

describe('esc', () => {
  it('neutralise le HTML', () => {
    expect(esc('<b onclick="x">&\'')).toBe('&lt;b onclick=&quot;x&quot;&gt;&amp;&#39;');
  });
});

import { extractCode } from '../src/player/code.js';
describe('extractCode', () => {
  it("lit le code dans l'URL du QR", () => {
    expect(extractCode('https://x.github.io/bse-comms/#/join?code=ab12cd34')).toBe('AB12CD34');
  });
  it('accepte un code brut et refuse le reste', () => {
    expect(extractCode(' zrqghpzd ')).toBe('ZRQGHPZD');
    expect(extractCode('https://example.com')).toBeNull();
  });
});
