import { defineConfig } from 'vitest/config';

export default defineConfig({
  // Relative asset paths, so the build works from any subpath (e.g. GitHub Pages /elf-and-crab/).
  base: './',
  // (Some tests walk whole levels: on a busy computer that takes longer than the usual 5 s.)
  test: { testTimeout: 60_000 },
  server: {
    // In dev the multiplayer server runs separately (npm run dev starts both); proxy its socket.
    proxy: { '/ws': { target: 'ws://localhost:8787', ws: true } },
  },
});
