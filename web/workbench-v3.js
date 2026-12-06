/* NEXORA P8.5 mobile actions: mirror current batch actions; avoid competing Generate. */
(() => {
  const start = () => {
    const root = document.getElementById('uaGenerator');
    if (!root || document.querySelector('.workbench-mobile-actions')) return;
    const bar = document.createElement('div');
    bar.className = 'workbench-mobile-actions';
    bar.innerHTML = '<button class="button button-primary" type="button" data-wb-generate>Generate</button><button class="button button-secondary" type="button" data-wb-copy disabled>Copy all (0)</button>';
    document.body.appendChild(bar);
    const gen = bar.querySelector('[data-wb-generate]'), copy = bar.querySelector('[data-wb-copy]');
    let resultsHeaderVisible = false;
    gen.addEventListener('click', () => document.getElementById('generateButton')?.click());
    copy.addEventListener('click', () => document.getElementById('copyDataset')?.click());
    const sync = () => {
      const sourceCopy = document.getElementById('copyDataset');
      const sourceGen = document.getElementById('generateButton');
      const actions = document.getElementById('exportActions');
      if (sourceCopy) { copy.textContent = sourceCopy.textContent; copy.disabled = sourceCopy.disabled; }
      copy.hidden = resultsHeaderVisible || !actions || actions.classList.contains('hidden') || !sourceCopy || sourceCopy.disabled;
      if (sourceGen) {
        gen.disabled = sourceGen.disabled;
        gen.textContent = sourceGen.classList.contains('is-loading') ? 'Generating…' : `Generate ${document.getElementById('generateButtonCount')?.textContent || ''}`.trim();
        gen.setAttribute('aria-label', gen.textContent);
        const status = document.getElementById('generateActionStatus');
        if (status?.textContent) gen.title = status.textContent;
        gen.dataset.state = sourceGen.classList.contains('is-loading') ? 'generating' : sourceGen.classList.contains('is-blocked') ? 'blocked' : sourceGen.classList.contains('is-complete') ? 'complete' : 'idle';
      }
      if (root.dataset.currentStep === 'results') gen.hidden = true;
    };
    const observer = new MutationObserver(sync);
    [document.getElementById('copyDataset'), document.getElementById('generateButton'), document.getElementById('exportActions'), root].filter(Boolean).forEach(node => observer.observe(node, {attributes:true,childList:true,subtree:true,characterData:true}));
    sync();
    const sourceGen = document.getElementById('generateButton');
    if ('IntersectionObserver' in window && sourceGen) {
      const visibility = new IntersectionObserver(entries => {
        gen.hidden = Boolean(entries[0]?.isIntersecting) || root.dataset.currentStep === 'results';
      }, {threshold:0.15});
      visibility.observe(sourceGen);
    }
    const resultsHeading = document.getElementById('uaResultsHeading');
    if ('IntersectionObserver' in window && resultsHeading) {
      const copyVisibility = new IntersectionObserver(entries => {
        resultsHeaderVisible = Boolean(entries[0]?.isIntersecting);
        sync();
      }, {threshold:0.12});
      copyVisibility.observe(resultsHeading);
    }
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, {once:true}); else start();
})();
