import { build } from 'esbuild';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url));

export type Assets = Map<string, { body: Buffer; type: string }>;

const page = (kind: 'tv' | 'phone') => `<!doctype html>
<html lang="en" class="${kind}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover${kind === 'phone' ? ', user-scalable=no' : ''}">
<meta name="theme-color" content="#f6a723">
<title>Couch Chaos</title>
<link rel="icon" href="data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'><rect width='32' height='32' rx='9' fill='%23f6a723'/><path d='M5 9q11 3 22 0q-3 7 0 14q-11-3-22 0q3-7 0-14z' fill='%23452047'/></svg>">
<link rel="stylesheet" href="/${kind}.css">
</head>
<body><div id="app"></div><script src="/${kind}.js"></script></body>
</html>`;

export async function bundleClient(): Promise<Assets> {
  const result = await build({
    absWorkingDir: root,
    entryPoints: { tv: 'src/client/tv.tsx', phone: 'src/client/phone.tsx' },
    bundle: true, minify: true, write: false, outdir: 'dist',
    target: ['es2019', 'safari13'], jsx: 'automatic', jsxImportSource: 'preact',
    loader: { '.woff2': 'file' }, assetNames: 'fonts/[name]-[hash]', publicPath: '/', logLevel: 'error',
  });
  const assets: Assets = new Map();
  for (const f of result.outputFiles) {
    const path = '/' + f.path.replace(/\\/g, '/').split('/dist/').pop()!;
    const type = path.endsWith('.js') ? 'text/javascript; charset=utf-8' : path.endsWith('.css') ? 'text/css; charset=utf-8' : 'font/woff2';
    assets.set(path, { body: Buffer.from(f.contents), type });
  }
  for (const kind of ['tv', 'phone'] as const) {
    assets.set(kind === 'tv' ? '/tv' : '/', { body: Buffer.from(page(kind)), type: 'text/html; charset=utf-8' });
  }
  return assets;
}

export const version = () => JSON.parse(readFileSync(root + 'package.json', 'utf8')).version as string;
