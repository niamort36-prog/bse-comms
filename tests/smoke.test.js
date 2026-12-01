// Test de fumée de la phase 0 : vérifie que la chaîne de tests fonctionne.
// Les vrais tests du moteur de messages arrivent en phase 4.
import { describe, it, expect } from 'vitest';
import { icons } from '../src/lib/icons.js';

describe('phase 0', () => {
  it('fournit les icônes de la barre latérale joueur', () => {
    for (const k of ['canaux', 'reglages', 'docu', 'urgence']) {
      expect(icons[k]).toContain('<svg');
    }
  });
});
