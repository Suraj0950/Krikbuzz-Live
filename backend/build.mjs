import { build } from 'esbuild';

// Bundles the workspace source (including @krikbuzz/shared); npm packages stay external.
await build({
  entryPoints: { server: 'src/server.ts', seed: '../scripts/seed.ts' },
  outdir: 'dist',
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node22',
  sourcemap: true,
  plugins: [
    {
      name: 'external-packages',
      setup({ onResolve }) {
        onResolve({ filter: /^[^./]/ }, ({ path, kind }) =>
          kind === 'entry-point' || path.startsWith('@krikbuzz/') || /^[a-zA-Z]:/.test(path)
            ? undefined
            : { path, external: true },
        );
      },
    },
  ],
});
