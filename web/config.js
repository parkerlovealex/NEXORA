/* Set apiBase to the deployed API origin when the frontend is hosted separately.
   Leave empty when FastAPI serves the website and API from the same origin. */
window.NEXORA_CONFIG = window.NEXORA_CONFIG || { apiBase: "" };

/* Generation fixture extension. Set false to roll back to the pinned 59-fixture baseline. */
window.NEXORA_CONFIG.generationFixtureOverlayEnabled ??= true;

/* D4.1 isolated staging switch. */
window.NEXORA_CONFIG.researchCatalogEnabled ??= true;

/* Gate 8: candidate previews are staging-only; production activation remains OFF. */
window.NEXORA_CONFIG.researchActivationEnabled ??= false;
window.NEXORA_CONFIG.researchCandidatePreviewEnabled ??= true;

/* Collect382 is an isolated research-only overlay; candidate preview still obeys the staging gate. */
window.NEXORA_CONFIG.collect382ResearchEnabled ??= true;
