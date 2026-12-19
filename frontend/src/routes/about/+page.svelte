<script lang="ts">
  import SocialLinks from '$lib/components/SocialLinks.svelte';
  import PhotoPlaceholder from '$lib/components/PhotoPlaceholder.svelte';
  import { photoSlots } from '$lib/photo-slots';
  import { lists } from '$lib/data/listsData';
  import Invitation from '$lib/components/Invitation.svelte';

  const musicList = lists.find((list) => list.slug === 'best-artists-a-z');
  const comedyList = lists.find((list) => list.slug === 'top-5-comedy-shows');
  const musicOpinion = musicList?.justification?.trim();

  type Aside = 'music' | 'arcana';
  type InvitationHandle = { focusWithoutPreview: () => void };
  let activeAside = $state<Aside | null>(null);
  let musicInvitation = $state<InvitationHandle>();
  let arcanaInvitation = $state<InvitationHandle>();

  function toggleAside(aside: Aside) {
    activeAside = activeAside === aside ? null : aside;
  }

  function closeAside(aside: Aside) {
    activeAside = null;
    const invitation = aside === 'music' ? musicInvitation : arcanaInvitation;
    invitation?.focusWithoutPreview();
  }

  function handleEscape(event: KeyboardEvent) {
    if (event.key !== 'Escape' || !activeAside) return;
    const panel = document.getElementById(`${activeAside}-aside`);
    const trigger = document.getElementById(`${activeAside}-invitation`);
    if (panel?.contains(document.activeElement) || document.activeElement === trigger) {
      event.preventDefault();
      closeAside(activeAside);
    }
  }
</script>

<svelte:window onkeydown={handleEscape} />

<main class="about-page main-content">
  <section class="about-intro" aria-labelledby="about-heading">
    <figure class="about-portrait">
      <PhotoPlaceholder
        number={photoSlots.about.portrait}
        label="About · portrait"
        aspectRatio="4 / 5"
      />
    </figure>
    <div class="about-introduction">
      <header class="about-header">
        <h1 id="about-heading" class="about-heading">Nice to meet you.</h1>
        <p class="conversation-heading">I’m Jamal.</p>
      </header>
      <div class="about-prose">
        <p>
          I’m a <a href="/projects">software developer</a>. Before I wrote code for a living, I mixed
          drinks, waited tables, taught, tutored, and started a nonprofit.
        </p>
      </div>
    </div>
  </section>

  <section class="about-everyday" aria-label="Outside of work">
    <div class="about-prose">
        <p class="conversation-heading">Life is Sweet.</p>
      <p>
        Outside of work, I read. I'm trying to get to 24 books per year.
        {#if musicList && musicOpinion}
          <Invitation
            bind:this={musicInvitation}
            id="music-invitation"
            prompt="We might disagree on a few things."
            controls="music-aside"
            expanded={activeAside === 'music'}
            onclick={() => toggleAside('music')}
          >I'm big into music</Invitation>{:else} I'm big into music {/if}, and I even play a little bit. If I'm really fortunate I try to spend 
        my time with my wife, family, or friends. I’m always down for meeting someone new.
      </p>

      {#if musicList && musicOpinion}
        <aside
          id="music-aside"
          class="conversation-aside"
          aria-labelledby="opinions-heading"
          hidden={activeAside !== 'music'}
        >
          <header class="aside-header">
            <h2 id="opinions-heading" class="aside-heading">We might disagree on a few things.</h2>
            <button class="aside-close" type="button" aria-label="Close the music aside" onclick={() => closeAside('music')}>Close</button>
          </header>
          <blockquote class="music-opinion">
            <p>{musicOpinion}</p>
          </blockquote>
          <p class="conversation-prompt">Who would you put on the list?</p>
          <nav class="conversation-links" aria-label="Explore my opinions">
            <a href={`/lists/${musicList.slug}`}>My music A–Z <span aria-hidden="true">→</span></a>
            {#if comedyList}
              <a href={`/lists/${comedyList.slug}`}>Or compare comedy picks <span aria-hidden="true">→</span></a>
            {/if}
          </nav>
        </aside>
      {/if}

      <p>
        It's a struggle, but I manage to sneak in some exercise, Finally, because I'm a tinkerer, I love working on a few of the
        <Invitation
          bind:this={arcanaInvitation}
          id="arcana-invitation"
          prompt="We live in a time where it's easy to build custom tools"
          controls="arcana-aside"
          expanded={activeAside === 'arcana'}
          onclick={() => toggleAside('arcana')}
        >ideas I’ve been thinking about</Invitation>.
      </p>

      <aside
        id="arcana-aside"
        class="conversation-aside"
        aria-labelledby="arcana-heading"
        hidden={activeAside !== 'arcana'}
      >
        <header class="aside-header">
          <h2 id="arcana-heading" class="aside-heading">Why do I keep building my own tools?</h2>
          <button class="aside-close" type="button" aria-label="Close the tools aside" onclick={() => closeAside('arcana')}>Close</button>
        </header>
        <div class="aside-story">
          <p>
            Keybindings are my biggest pet peeve with most apps. First I have to discover someone
            else’s defaults, then change them to my liking. I’d rather start with the way I want
            things to work.
          </p>
          <p>
            Moving from tmux to Herdr was eye-opening. It simplified the multiplexer experience and
            brought Ai monitoring into it, but some submenus and the sidebar didn’t fit how I wanted
            to work. I also wanted agent and worktree management to be extensions rather than part of
            the core.
          </p>
          <p>
            That led to <a href="/projects?project=kitsune">Kitsune</a>, my fork of Herdr. I separated
            agent management into <a href="/projects?project=coven">Coven</a> and worktree management
            into <a href="/projects?project=yggdrasil">Yggdrasil</a>. That’s the idea behind
            <a href="/projects?project=jamal-arcana">Jamal Arcana</a>: tooling specific to me and my
            needs.
          </p>
        </div>
      </aside>

          <p>
            I refer to these activities as <strong>CARAMEL</strong> (Coding, Amusement, Reading, Action, Music, Exercise, and Love)
            This acronym helps keep me focused on things that matter most to me.
          </p>
    </div>
    <figure class="about-snapshot">
      <PhotoPlaceholder
        number={photoSlots.about.everyday}
        label="About · everyday life"
        aspectRatio="3 / 4"
      />
    </figure>
  </section>

  <section class="about-next-chapter" aria-labelledby="next-chapter-heading">
    <figure class="about-snapshot">
      <PhotoPlaceholder
        number={photoSlots.about.nextChapter}
        label="About · next chapter"
        aspectRatio="3 / 4"
      />
    </figure>
    <div class="about-closing about-prose">
      <h2 id="next-chapter-heading" class="conversation-heading">Still figuring it out.</h2>
      <p>
        My nieces and nephew are growing up. Family and friendships look different than they did a
        few years ago. I’m changing too, physically and otherwise. There’s always something new to
        get used to.
      </p>
      <p>
        You can only prepare for so much. The rest is figuring out what to do with what happens,
        good or bad. I don’t always do that gracefully, but I’m learning. Sometimes after the fact.
      </p>
    </div>
  </section>

  <section class="about-social" aria-labelledby="your-turn-heading">
    <h2 id="your-turn-heading" class="conversation-heading">Your turn.</h2>
    <p class="conversation-prompt">
      Show me something you’re building, recommend a book or some music, or tell me what’s missing from my lists.
    </p>
    <SocialLinks />
  </section>
</main>

<style>
  .about-page {
    container-type: inline-size;
    display: flex;
    flex-direction: column;
    gap: clamp(3rem, 7vw, 5rem);
    padding-inline: clamp(0.5rem, 3vw, 2rem);
  }

  .about-intro {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    justify-items: center;
    gap: clamp(1.5rem, 4vw, 2.5rem);
  }

  .about-introduction {
    display: flex;
    flex-direction: column;
    gap: var(--space-lg);
    min-width: 0;
    width: 100%;
    max-width: 60ch;
  }

  .about-header {
    display: flex;
    flex-direction: column;
    gap: var(--space-stack-md);
  }

  .about-heading {
    margin: 0;
    font-size: clamp(2rem, 4vw, 3.25rem);
    letter-spacing: -0.04em;
    line-height: var(--lh-heading);
  }

  .about-portrait,
  .about-snapshot {
    min-width: 0;
    width: 100%;
    margin: 0;
  }

  .about-portrait {
    max-width: 48rem;
  }

  .about-portrait :global(.photo-placeholder) {
    border-radius: 45% 45% var(--radius-md) var(--radius-md);
  }

  .about-portrait :global(.edit-photo) {
    top: auto;
    bottom: 0.75rem;
    left: 0.75rem;
  }

  .about-everyday,
  .about-next-chapter {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 1.2fr);
    align-items: center;
    gap: clamp(1.5rem, 4vw, 2.5rem);
  }

  .about-everyday {
    grid-template-columns: minmax(0, 1.2fr) minmax(0, 1fr);
  }

  .about-prose {
    display: flex;
    flex-direction: column;
    gap: var(--space-md);
    color: var(--text-muted);
    font-size: var(--fs-body);
    line-height: var(--lh-relaxed);
    min-width: 0;
    max-width: 60ch;
  }

  .about-prose p {
    margin: 0;
  }

  .about-prose strong {
    color: var(--text-main);
  }

  .about-prose a {
    text-decoration: underline;
    text-underline-offset: 0.2em;
  }

  .conversation-heading {
    margin: 0;
    color: var(--text-main);
    font-size: clamp(1.35rem, 2.5vw, 1.75rem);
    font-weight: 500;
    line-height: var(--lh-heading);
    letter-spacing: -0.025em;
    text-shadow: none;
  }

  .conversation-aside {
    margin-block: var(--space-sm);
    padding-left: var(--space-md);
    border-left: 2px solid var(--border-dim);
    min-width: 0;
  }

  .conversation-aside[hidden] {
    display: none;
  }

  .conversation-aside > * + * {
    margin-top: var(--space-md);
  }

  .aside-header {
    display: flex;
    align-items: start;
    justify-content: space-between;
    gap: var(--space-sm);
  }

  .aside-heading {
    margin: 0;
    font-size: var(--fs-h3);
    color: var(--text-main);
    line-height: var(--lh-heading);
    text-shadow: none;
  }

  .aside-close {
    flex-shrink: 0;
    min-height: 2.75rem;
    padding: var(--space-xs) var(--space-sm);
    border: 0;
    background: none;
    color: var(--secondary);
    font: inherit;
    font-size: var(--fs-body-small);
    text-decoration: underline;
    text-underline-offset: 0.2em;
    cursor: pointer;
  }

  .aside-story {
    display: flex;
    flex-direction: column;
    gap: var(--space-md);
  }

  .music-opinion {
    margin: var(--space-sm) 0;
    padding-left: clamp(1rem, 3vw, 1.5rem);
    border-left: 2px solid var(--secondary);
    color: var(--text-main);
    font-size: clamp(1.25rem, 2.5vw, 1.75rem);
    line-height: 1.5;
  }

  .music-opinion p {
    margin: 0;
  }

  .conversation-prompt {
    margin: 0;
    max-width: 60ch;
    color: var(--text-muted);
    line-height: var(--lh-relaxed);
  }

  .conversation-links {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-md) var(--space-lg);
  }

  .conversation-links a {
    display: inline-flex;
    align-items: center;
    gap: var(--space-sm);
    min-height: 2.75rem;
    padding-block: var(--space-sm);
    text-decoration: underline;
    text-underline-offset: 0.2em;
  }

  .about-closing {
    width: 100%;
    max-width: 52ch;
  }

  .about-closing::before {
    content: '';
    display: block;
    width: 3rem;
    height: 2px;
    margin-bottom: var(--space-sm);
    background: var(--border-hot);
  }

  .about-social {
    display: flex;
    flex-direction: column;
    gap: var(--space-stack-sm);
  }

  @container (max-width: 38rem) {
    .about-everyday,
    .about-next-chapter {
      grid-template-columns: minmax(0, 1fr);
    }

    .about-snapshot {
      max-width: 30rem;
      justify-self: center;
    }
  }
</style>
