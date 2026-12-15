import { cp, rm } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const root = fileURLToPath(new URL('..', import.meta.url));
const entries = {
  hosted: 'src/ui/entry-hosted.js',
  preview: 'src/ui/entry-preview.js',
};

const requested = process.argv[2];
if (requested && !Object.hasOwn(entries, requested)) {
  throw new Error(`Unknown build "${requested}". Use hosted or preview, or omit it for both.`);
}

for (const name of requested ? [requested] : Object.keys(entries)) {
  const outdir = `${root}build/${name}`;
  await rm(outdir, { recursive: true, force: true });
  await cp(`${root}web`, outdir, { recursive: true });
  await build({
    absWorkingDir: root,
    entryPoints: [entries[name]],
    outfile: `${outdir}/app.js`,
    bundle: true,
    format: 'iife',
    platform: 'browser',
    target: 'es2023',
    minify: true,
    define: { 'process.env.NODE_ENV': '"production"' },
  });
  console.log(`Built build/${name}`);
}
