import { configDefaults, defineConfig } from 'vitest/config';

// The slow tests, in groups (`npm run test:world` and so on). Any other test is in the quick group, a new one too:
// one that takes more than about 10 s belongs here.
const SLOW = {
  world: ['annexes', 'bridge', 'hills', 'levelgen', 'logs', 'merchant', 'outposts*', 'plots', 'storey'].map((f) => `src/world/${f}.test.ts`),
  quests: ['src/quests/**/*.test.ts', 'src/game/quests.test.ts'],
  game: ['src/game/saves.test.ts', 'src/game/tour.test.ts'],
};

export default defineConfig({
  // Relative asset paths, so the build works from any subpath (e.g. GitHub Pages /elf-and-crab/).
  base: './',
  // (Some tests walk whole levels: on a busy computer one can take over a minute.)
  test: {
    testTimeout: 300_000,
    projects: [
      { extends: true, test: { name: 'quick', exclude: [...configDefaults.exclude, ...Object.values(SLOW).flat()] } },
      ...Object.entries(SLOW).map(([name, include]) => ({ extends: true as const, test: { name, include } })),
    ],
  },
  server: {
    // In dev the multiplayer server runs separately (npm run dev starts both); proxy its socket.
    proxy: { '/ws': { target: 'ws://localhost:8787', ws: true } },
  },
});
