import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import {
  getKnownLoreSlugs,
  getLoreSource,
  getProjectLoreSlug,
  isKnownLoreSlug,
  loreFileExists,
  loreRepository,
  type LoreProject
} from '../src/lib/data/loreSources.ts';

const projects: LoreProject[] = JSON.parse(
  await readFile(new URL('../src/lib/data/projects.json', import.meta.url), 'utf8')
);

test('ecosystem and Homebrew project identities remain distinct', () => {
  assert.equal(loreRepository, 'Noswad123/arcana');
  const ecosystem = projects.find((project) => project.loreSlug === 'jamal-arcana');
  const homebrew = projects.find(
    (project) => project.githubUrl === 'https://github.com/Noswad123/homebrew-arcana'
  );

  assert.ok(ecosystem);
  assert.ok(homebrew);
  assert.notEqual(ecosystem, homebrew);
  assert.equal(ecosystem.githubUrl, `https://github.com/${loreRepository}`);
  // Repository renaming must not change the existing project query/lore route.
  assert.equal(getProjectLoreSlug(ecosystem), 'jamal-arcana');
  assert.equal(getProjectLoreSlug(homebrew), 'homebrew-arcana');
});

test('existing canon route and filename use the renamed ecosystem repository', () => {
  assert.ok(isKnownLoreSlug('jamal-arcana'));
  assert.ok(getKnownLoreSlugs().includes('jamal-arcana'));
  assert.deepEqual(getLoreSource('jamal-arcana'), {
    slug: 'jamal-arcana',
    title: 'Jamal Arcana',
    sourcePath: 'docs/lore/canon/jamal-arcana.md',
    sourceMarkdownUrl:
      'https://raw.githubusercontent.com/Noswad123/arcana/HEAD/docs/lore/canon/jamal-arcana.md',
    sourceWebUrl:
      'https://github.com/Noswad123/arcana/blob/main/docs/lore/canon/jamal-arcana.md',
    sourceWebRootUrl: 'https://github.com/Noswad123/arcana/blob/main/',
    sourceRawRootUrl: 'https://raw.githubusercontent.com/Noswad123/arcana/HEAD/'
  });
});

test('all known lore pages and relative asset roots use the ecosystem, not the tap repository', () => {
  for (const slug of getKnownLoreSlugs()) {
    const source = getLoreSource(slug);
    assert.equal(source.slug, slug);
    assert.equal(
      source.sourcePath,
      slug === 'jamal-arcana' ? 'docs/lore/canon/jamal-arcana.md' : `docs/lore/${slug}.md`
    );
    assert.equal(
      source.sourceMarkdownUrl,
      `https://raw.githubusercontent.com/Noswad123/arcana/HEAD/${source.sourcePath}`
    );
    assert.equal(
      source.sourceWebUrl,
      `https://github.com/Noswad123/arcana/blob/main/${source.sourcePath}`
    );
    assert.equal(
      new URL('img/mind-weaver.png', source.sourceRawRootUrl).href,
      'https://raw.githubusercontent.com/Noswad123/arcana/HEAD/img/mind-weaver.png'
    );
  }
});

test('lore probing requests the renamed source and preserves the HEAD-to-GET fallback', async (t) => {
  const requests: Array<{ url: string; method: string }> = [];
  t.mock.method(globalThis, 'fetch', async (url: string, init?: RequestInit) => {
    requests.push({ url, method: init?.method ?? 'GET' });
    return new Response(null, { status: init?.method === 'HEAD' ? 405 : 200 });
  });

  assert.equal(await loreFileExists('wisp'), true);
  const url = 'https://raw.githubusercontent.com/Noswad123/arcana/HEAD/docs/lore/wisp.md';
  assert.deepEqual(requests, [{ url, method: 'HEAD' }, { url, method: 'GET' }]);
});

test('missing lore remains unavailable instead of falling back to another repository', async (t) => {
  const fetch = t.mock.method(globalThis, 'fetch', async () => new Response(null, { status: 404 }));

  assert.equal(await loreFileExists('missing'), false);
  assert.equal(fetch.mock.callCount(), 1);
});
