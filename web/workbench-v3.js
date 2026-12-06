/* NEXORA P13.3 — phone navigation.
   Reuses the existing mode, generation, saved-set and theme handlers. */
(() => {
  const start = () => {
    const root = document.getElementById('uaGenerator');
    if (!root || document.querySelector('.workbench-phone-nav')) return;

    const nav = document.createElement('nav');
    nav.className = 'workbench-phone-nav';
    nav.setAttribute('aria-label', 'Phone workbench navigation');
    nav.innerHTML = `
      <button class="phone-nav-item" type="button" data-phone-mode="browser" aria-label="Browser">
        <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="14" rx="2" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M8 21h8M12 18v3" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>
        <span>Browser</span>
      </button>
      <button class="phone-nav-item" type="button" data-phone-mode="social" aria-label="Social Media">
        <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="2.5" width="14" height="19" rx="3" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M10 18.5h4" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>
        <span>Social</span>
      </button>
      <button class="phone-nav-generate" type="button" data-phone-generate aria-label="Generate User-Agent batch">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v16M4 12h16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>
        <span>Generate</span>
      </button>
      <a class="phone-nav-item" href="#savedSetsPanel" data-phone-saved aria-label="Saved sets">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 3h11l3 3v15H5z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><path d="M8 3v6h8V3M8 21v-7h8v7" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/></svg>
        <span>Saved</span>
      </a>
      <div class="phone-nav-theme" data-phone-theme-slot aria-label="Theme"></div>
    `;
    document.body.appendChild(nav);

    const themeToggle = document.getElementById('themeToggle');
    const themeHome = themeToggle ? document.createComment('NEXORA theme toggle home') : null;
    if (themeToggle && themeHome) {
      themeToggle.after(themeHome);
      const themeLabel = document.createElement('span');
      themeLabel.className = 'phone-theme-label';
      themeLabel.textContent = 'Theme';
      themeToggle.appendChild(themeLabel);
      nav.querySelector('[data-phone-theme-slot]').appendChild(themeToggle);
      themeToggle.classList.add('phone-nav-theme-button');
    }

    const phoneQuery = window.matchMedia('(max-width: 767px)');
    const placeThemeToggle = () => {
      if (!themeToggle || !themeHome?.parentNode) return;
      if (phoneQuery.matches) nav.querySelector('[data-phone-theme-slot]').appendChild(themeToggle);
      else themeHome.parentNode.insertBefore(themeToggle, themeHome);
    };
    placeThemeToggle();
    phoneQuery.addEventListener?.('change', placeThemeToggle);

    const syncMode = () => {
      const current = root.classList.contains('mode-social') ? 'social' :
        (document.querySelector('[data-gen-mode].active')?.dataset.genMode || 'browser');
      nav.querySelectorAll('[data-phone-mode]').forEach(button => {
        const selected = button.dataset.phoneMode === current;
        button.classList.toggle('active', selected);
        if (selected) button.setAttribute('aria-current', 'page');
        else button.removeAttribute('aria-current');
      });
    };
    nav.querySelectorAll('[data-phone-mode]').forEach(button => {
      button.addEventListener('click', () => {
        // Delegate to the existing sidebar control: no second mode handler and
        // no generation side effect.
        document.querySelector(`[data-gen-mode="${button.dataset.phoneMode}"]`)?.click();
        syncMode();
      });
    });
    nav.querySelector('[data-phone-saved]').addEventListener('click', event => {
      const panel = document.getElementById('savedSetsPanel');
      if (!panel) return;
      event.preventDefault();
      panel.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
      history.replaceState(null, '', '#savedSetsPanel');
    });

    const generate = nav.querySelector('[data-phone-generate]');
    generate.addEventListener('click', () => document.getElementById('generateButton')?.click());

    const floatingCopy = document.createElement('button');
    floatingCopy.type = 'button';
    floatingCopy.className = 'phone-copy-float';
    floatingCopy.setAttribute('aria-label', 'Copy all generated User-Agent strings');
    floatingCopy.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="8" y="8" width="12" height="12" rx="2" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg><span>Copy all</span>';
    document.body.appendChild(floatingCopy);
    floatingCopy.addEventListener('click', () => document.getElementById('copyDataset')?.click());

    const sourceCopy = document.getElementById('copyDataset');
    const batchActions = document.getElementById('resultsBatchActions');
    const heading = document.getElementById('uaResultsHeading');
    const sync = () => {
      syncMode();
      const sourceGenerate = document.getElementById('generateButton');
      if (sourceGenerate) {
        generate.disabled = sourceGenerate.disabled || sourceGenerate.classList.contains('is-loading');
        generate.classList.toggle('is-loading', sourceGenerate.classList.contains('is-loading'));
        generate.setAttribute('aria-label', sourceGenerate.classList.contains('is-loading') ? 'Generating User-Agent batch' : 'Generate User-Agent batch');
      }
      const hasResults = Boolean(sourceCopy && batchActions &&
        !batchActions.classList.contains('hidden') && !sourceCopy.disabled);
      if (sourceCopy) floatingCopy.querySelector('span').textContent = sourceCopy.textContent || 'Copy all';
      const headingTop = heading ? heading.getBoundingClientRect().top + window.scrollY : Infinity;
      const passedHeading = Boolean(heading && window.scrollY > headingTop + heading.offsetHeight - 24);
      floatingCopy.hidden = !hasResults || !passedHeading || !phoneQuery.matches;
    };

    const observer = new MutationObserver(sync);
    [root, sourceCopy, batchActions, document.getElementById('generateButton')].filter(Boolean)
      .forEach(node => observer.observe(node, { attributes: true, childList: true, subtree: true, characterData: true }));
    window.addEventListener('scroll', sync, { passive: true });
    window.addEventListener('resize', sync, { passive: true });
    sync();
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true });
  else start();
})();
