import { defineConfig } from 'vitest/config';

// Bouw voor je eigen website (ook shared hosting): losse bestanden met relatieve paden, zodat het in elke map werkt.
// De code is in vaste stukken verdeeld. Een browser bewaart elk stuk apart, dus na een update hoeft alleen
// het veranderde stuk opnieuw te laden.
export default defineConfig({
  base: './',
  // (ruime tijd: een paar testen spelen een stuk van een echt spel na)
  test: { include: ['tests/**/*.test.ts'], testTimeout: 30_000, hookTimeout: 30_000 },
  // Bij het ontwikkelen draait de server voor samen spelen ernaast (npm run server)
  server: { proxy: { '/ws': { target: 'ws://localhost:8080', ws: true }, '/api': 'http://localhost:8080' } },
  build: {
    target: 'es2020',
    chunkSizeWarningLimit: 900,
    // Lettertypes en plaatjes altijd als los bestand, nooit in de code geplakt
    assetsInlineLimit: 0,
    rollupOptions: {
      output: {
        manualChunks(id: string) {
          // De 3D-motor (three.js): verandert bijna nooit
          if (id.includes('node_modules/three')) return 'three';
          // Speldata (gebouwen, tijdperken, volken, ...) met de kleine hulpjes waar die op leunt.
          // Deze bestanden gebruiken geen spelcode, dus het blijft een los stuk zonder kringverwijzingen.
          if (/\/src\/(data|util)\/|\/src\/config\.ts$/.test(id)) return 'speldata';
          return undefined;
        },
        // Duidelijke mappen: code in js/, stijl in css/, lettertypes in fonts/
        entryFileNames: 'js/[name]-[hash].js',
        chunkFileNames: 'js/[name]-[hash].js',
        assetFileNames: info => {
          const name = info.names?.[0] ?? '';
          if (name.endsWith('.css')) return 'css/[name]-[hash][extname]';
          if (/\.(woff2?|ttf|otf)$/.test(name)) return 'fonts/[name]-[hash][extname]';
          return 'assets/[name]-[hash][extname]';
        },
      },
    },
  },
});
