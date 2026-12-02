import { defineConfig } from 'vite';

export default defineConfig({
  // The worker imports the algorithm modules, so emit it as an ES module.
  worker: { format: 'es' },
  build: { target: 'es2022' },
});
