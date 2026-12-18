import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { compile } from 'svelte/compiler';
import { render } from 'svelte/server';

test('invitation compiles without warnings and preserves its SSR contract', async (t) => {
  assert.ok(process.env.TMPDIR, 'Set TMPDIR to a unique disk-backed test run directory');
  const root = await mkdtemp(path.join(process.env.TMPDIR, 'inv-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const source = await readFile(
    new URL('../src/lib/components/Invitation.svelte', import.meta.url), 'utf8'
  );
  const compileModule = async (source: string, filename: string) => {
    const { js, warnings } = compile(source, { filename, generate: 'server' });
    assert.deepEqual(warnings, []);
    const code = js.code.replace(/(['"])(svelte(?:\/[^'"]+)?)\1/g, (_, _quote, specifier) =>
      JSON.stringify(import.meta.resolve(specifier))
    );
    const target = path.join(root, filename + '.mjs');
    await writeFile(target, code);
    return pathToFileURL(target).href;
  };
  assert.deepEqual(compile(source, { filename: 'Invitation.svelte', generate: 'client' }).warnings, []);
  const component = await compileModule(source, 'Invitation.svelte');
  const wrapper = await compileModule(`<script>
    import Invitation from ${JSON.stringify(component)};
    let { props } = $props();
  </script><Invitation {...props}><em>lore?</em></Invitation>`, 'Wrapper.svelte');
  const { default: Wrapper } = await import(wrapper);
  const html = (props: object) => render(Wrapper, { props: { props } }).body;

  const link = html({
    href: '/lore/example?from=projects&mode=story',
    prompt: '<script>alert("story")</script>',
    ariaLabel: 'Read the lore behind Example',
    controls: 'not-for-links', expanded: true
  });
  assert.match(link, /<a\s/);
  assert.doesNotMatch(link, /<button\s|aria-controls=|aria-expanded=/);
  assert.match(link, /href="\/lore\/example\?from=projects&amp;mode=story"/);
  assert.match(link, /aria-label="Read the lore behind Example"/);
  assert.match(link, /<em>lore\?<\/em>/);
  assert.match(link, /&lt;script>alert\("story"\)&lt;\/script>/);
  assert.doesNotMatch(link, /<script>/);
  const description = link.match(/aria-describedby="([^"]+)"/)?.[1];
  assert.ok(description);
  assert.ok(link.includes(`id="${description}"`));
  assert.match(link, /role="tooltip" popover="manual"/);
  // Invitations live inside sentences: all root markup must be phrasing content.
  assert.doesNotMatch(link, /<div\b/);
  assert.match(link, /<span\s/);

  for (const expanded of [false, true]) {
    const button = html({
      id: 'music-invitation', controls: 'music-aside', expanded,
      prompt: 'What are you listening to?'
    });
    assert.match(button, /<button\s/);
    assert.doesNotMatch(button, /<a\s|href=/);
    assert.match(button, /type="button"/);
    assert.match(button, /id="music-invitation"/);
    assert.match(button, /aria-controls="music-aside"/);
    assert.ok(button.includes(`aria-expanded="${expanded}"`));
  }
  const minimal = html({ prompt: 'More?' });
  assert.doesNotMatch(minimal, /aria-controls=|aria-expanded=|aria-label=/);
  assert.match(html({ href: '', prompt: 'Here?' }), /<a\s[^>]*href=""/);

  const pair = await compileModule(`<script>
    import Invitation from ${JSON.stringify(component)};
  </script><Invitation prompt="One?">one</Invitation><Invitation prompt="Two?">two</Invitation>`, 'Pair.svelte');
  const { default: Pair } = await import(pair);
  const ids = [...render(Pair).body.matchAll(/aria-describedby="([^"]+)"/g)].map((m) => m[1]);
  assert.equal(ids.length, 2);
  assert.equal(new Set(ids).size, 2);

  const sentence = await compileModule(`<script>
    import Invitation from ${JSON.stringify(component)};
  </script><p>Before <Invitation prompt="More?">music</Invitation>, after.</p>`, 'Sentence.svelte');
  const { default: Sentence } = await import(sentence);
  const visibleText = render(Sentence).body
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<span\b[^>]*role="tooltip"[^>]*>[\s\S]*?<\/span>/g, '')
    .replace(/<[^>]+>/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  assert.equal(visibleText, 'Before music, after.');
});
