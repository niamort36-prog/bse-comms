// Configuration Vite : site multi-pages (joueur + admin) publié sur GitHub Pages.
import { defineConfig } from 'vite';
import { resolve } from 'node:path';

export default defineConfig({
  // Sur GitHub Pages le site est servi sous /<nom-du-depot>/.
  // VITE_BASE est fourni par la GitHub Action ; en local on sert à la racine.
  base: process.env.VITE_BASE || '/',
  build: {
    rollupOptions: {
      input: {
        joueur: resolve(import.meta.dirname, 'index.html'),
        admin: resolve(import.meta.dirname, 'admin.html'),
      },
    },
  },
  test: {
    include: ['tests/**/*.test.js'],
  },
});
