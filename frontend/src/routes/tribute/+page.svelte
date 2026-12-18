<script lang="ts">
  import { familyTributes, weddingCrew } from '$lib/data/tributes';
</script>

<svelte:head>
  <title>Thank you | Jamal</title>
  <meta name="description" content="A few thank-yous to the people who have helped me along the way." />
</svelte:head>

<main class="tribute-page main-content">
  <header class="tribute-header">
    <h1>Thank you.</h1>
    <p>
      I haven’t gotten here on my own. These are some of the people who have helped me along the way.
    </p>
  </header>

  <section class="family" aria-labelledby="family-heading">
    <h2 id="family-heading" class="section-heading">My family.</h2>
    <dl class="tributes">
      {#each familyTributes as tribute (tribute.name)}
        <div class="tribute">
          <dt>
            <span class="tribute-name">{tribute.name}</span>
            {#if tribute.relationship}
              <span class="tribute-relationship">{tribute.relationship}</span>
            {/if}
          </dt>
          <dd>{tribute.message}</dd>
        </div>
      {/each}
    </dl>
  </section>

  <section class="wedding-crew" aria-labelledby="wedding-heading">
    <header class="crew-header">
      <h2 id="wedding-heading" class="section-heading">My wonderful wedding crew.</h2>
      <p>Friends I know I can count on being there for me on my biggest day.</p>
    </header>
    <ul class="crew-names" role="list">
      {#each weddingCrew as name (name)}
        <li>{name}</li>
      {/each}
    </ul>
  </section>

  <p class="tribute-note">This is a start. There are more thank-yous to come.</p>
</main>

<style>
  .tribute-page {
    container-type: inline-size;
    display: flex;
    flex-direction: column;
    gap: clamp(3rem, 7vw, 5rem);
    padding-inline: clamp(0.5rem, 3vw, 2rem);
  }

  .tribute-header,
  .crew-header {
    display: flex;
    flex-direction: column;
    gap: var(--space-md);
    max-width: 60ch;
  }

  .tribute-header h1 {
    margin: 0;
    font-size: clamp(3rem, 7vw, 5rem);
    letter-spacing: -0.05em;
  }

  .tribute-header p,
  .crew-header p {
    margin: 0;
    color: var(--text-muted);
    line-height: var(--lh-relaxed);
  }

  .section-heading {
    margin: 0;
    color: var(--text-main);
    font-size: clamp(1.5rem, 3vw, 2rem);
    line-height: var(--lh-heading);
    letter-spacing: -0.025em;
    text-shadow: none;
  }

  .tributes {
    margin: var(--space-lg) 0 0;
  }

  .tribute {
    display: grid;
    grid-template-columns: minmax(0, 0.9fr) minmax(0, 1.5fr);
    gap: var(--space-lg);
    align-items: baseline;
    padding-block: var(--space-lg);
    border-top: 1px solid var(--border-dim);
  }

  .tribute dt {
    display: flex;
    flex-direction: column;
    gap: var(--space-xs);
    min-width: 0;
  }

  .tribute-name {
    color: var(--text-main);
    font-size: clamp(1.25rem, 2.5vw, 1.75rem);
    font-weight: 600;
    line-height: var(--lh-heading);
  }

  .tribute-relationship {
    color: var(--text-muted);
    font-size: var(--fs-body-small);
  }

  .tribute dd {
    margin: 0;
    min-width: 0;
    color: var(--text-muted);
    line-height: var(--lh-relaxed);
  }

  .crew-names {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 7rem), 1fr));
    gap: var(--space-md) var(--space-lg);
    margin: var(--space-lg) 0 0;
    padding: var(--space-lg) 0;
    border-block: 1px solid var(--border-dim);
    list-style: none;
  }

  .crew-names li {
    min-width: 0;
    color: var(--text-main);
    font-size: clamp(1rem, 2vw, 1.25rem);
    line-height: var(--lh-body);
  }

  .tribute-note {
    margin: 0;
    max-width: 60ch;
    color: var(--text-muted);
    font-size: var(--fs-body-small);
    line-height: var(--lh-relaxed);
  }

  @container (max-width: 30rem) {
    .tribute {
      grid-template-columns: minmax(0, 1fr);
      gap: var(--space-sm);
      padding-block: var(--space-md);
    }
  }
</style>
