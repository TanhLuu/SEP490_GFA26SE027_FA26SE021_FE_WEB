import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, normalize, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test } from 'vitest';

// Layering of src/: app → layouts → features → shared/core. Features reach each other only through
// their public index.ts and never in a cycle; the app router may also import feature route modules.

const ROOT = normalize(join(dirname(fileURLToPath(import.meta.url)), '../../src'));
const SPECIFIER =
  /(?:import|export)\s[^'"]*?from\s*['"]([^'"]+)['"]|import\(\s*['"]([^'"]+)['"]\s*\)|^import\s+['"]([^'"]+)['"]/gm;
const EXTENSIONS = ['', '.ts', '.tsx', '/index.ts', '/index.tsx'];

interface Edge {
  from: string;
  to: string;
}

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sourceFiles(path);
    return /\.tsx?$/.test(name) ? [path] : [];
  });
}

function resolveImport(file: string, specifier: string): string | null {
  let base: string;
  if (specifier.startsWith('@/')) base = join(ROOT, specifier.slice(2));
  else if (specifier.startsWith('.')) base = join(dirname(file), specifier);
  else return null;
  for (const extension of EXTENSIONS) {
    const candidate = base + extension;
    if (existsSync(candidate) && statSync(candidate).isFile()) return candidate;
  }
  return null;
}

const rel = (path: string) => relative(ROOT, path).split(sep).join('/');
const featureOf = (path: string) => /^features\/([^/]+)\//.exec(rel(path))?.[1] ?? null;
const layerOf = (path: string) => (featureOf(path) ? 'features' : (rel(path).split('/')[0] ?? ''));

const edges: Edge[] = sourceFiles(ROOT).flatMap((file) => {
  const text = readFileSync(file, 'utf8');
  return [...text.matchAll(SPECIFIER)].flatMap((match) => {
    const target = resolveImport(file, match[1] ?? match[2] ?? match[3] ?? '');
    return target ? [{ from: file, to: target }] : [];
  });
});

test('ARCH-001 a feature is imported by others only through its index.ts', () => {
  const violations = edges
    .filter(({ from, to }) => featureOf(to) && featureOf(to) !== featureOf(from))
    .filter(({ from, to }) => {
      const target = rel(to);
      if (target === `features/${featureOf(to)}/index.ts`) return false;
      // The app router composes the areas from each feature's route modules.
      return !(
        layerOf(from) === 'app' && /^features\/[^/]+\/(routes|eventRoutes)\.tsx$/.test(target)
      );
    })
    .map(({ from, to }) => `${rel(from)} -> ${rel(to)}`);
  expect(violations).toEqual([]);
});

test('ARCH-002 feature dependencies form no cycle', () => {
  const graph = new Map<string, Set<string>>();
  for (const { from, to } of edges) {
    const source = featureOf(from);
    const target = featureOf(to);
    if (!source || !target || source === target) continue;
    graph.set(source, (graph.get(source) ?? new Set()).add(target));
  }
  const cycles: string[] = [];
  const state = new Map<string, 'open' | 'done'>();
  const visit = (node: string, path: string[]) => {
    if (state.get(node) === 'done') return;
    if (state.get(node) === 'open') {
      cycles.push([...path.slice(path.indexOf(node)), node].join(' -> '));
      return;
    }
    state.set(node, 'open');
    for (const next of graph.get(node) ?? []) visit(next, [...path, node]);
    state.set(node, 'done');
  };
  for (const node of graph.keys()) visit(node, []);
  expect(cycles).toEqual([]);
});

test('ARCH-003 lower layers never import upper layers', () => {
  // styles/ and assets/ hold static resources any layer may use.
  const rank: Record<string, number> = {
    styles: 0,
    assets: 0,
    core: 1,
    shared: 2,
    features: 3,
    layouts: 4,
    app: 5,
  };
  const violations = edges
    .filter(({ from, to }) => (rank[layerOf(from)] ?? 9) < (rank[layerOf(to)] ?? 9))
    .map(({ from, to }) => `${rel(from)} -> ${rel(to)}`);
  expect(violations).toEqual([]);
});

test('ARCH-004 a feature never imports its own index.ts', () => {
  const violations = edges
    .filter(({ from, to }) => featureOf(from) && rel(to) === `features/${featureOf(from)}/index.ts`)
    .map(({ from }) => rel(from));
  expect(violations).toEqual([]);
});

test('ARCH-005 modules have no runtime import cycle', () => {
  // `import type` is erased at build time and cannot form a runtime cycle.
  const runtime = /^(?:import|export)\s(?!type\b)[^'"]*?from\s*['"]([^'"]+)['"]/gm;
  const graph = new Map<string, string[]>();
  for (const file of sourceFiles(ROOT)) {
    const text = readFileSync(file, 'utf8');
    graph.set(
      file,
      [...text.matchAll(runtime)].flatMap((m) => resolveImport(file, m[1] ?? '') ?? []),
    );
  }
  const cycles: string[] = [];
  const state = new Map<string, 'open' | 'done'>();
  const visit = (node: string, path: string[]) => {
    if (state.get(node) === 'done') return;
    if (state.get(node) === 'open') {
      cycles.push([...path.slice(path.indexOf(node)), node].map(rel).join(' -> '));
      return;
    }
    state.set(node, 'open');
    for (const next of graph.get(node) ?? []) visit(next, [...path, node]);
    state.set(node, 'done');
  };
  for (const node of graph.keys()) visit(node, []);
  expect(cycles).toEqual([]);
});
