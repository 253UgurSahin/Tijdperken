import { defineConfig } from 'vite';

// Bouwt de server voor samen spelen: twee losse bestanden zonder node_modules, zodat hij overal zo te starten is.
export default defineConfig({
  publicDir: false,
  build: {
    ssr: true,
    outDir: 'dist-server',
    target: 'node22',
    minify: false,
    rollupOptions: {
      input: { main: 'server/main.ts', world: 'server/world.ts' },
      output: { entryFileNames: '[name].js', chunkFileNames: '[name].js' },
    },
  },
  // Alles meebundelen, behalve wat in Node zelf zit
  ssr: { noExternal: true },
  // Het pakket ws zoekt twee losse versnellers die we niet gebruiken: zeg dat hij dat niet hoeft te proberen
  define: { 'process.env.WS_NO_BUFFER_UTIL': '"1"', 'process.env.WS_NO_UTF_8_VALIDATE': '"1"' },
});
