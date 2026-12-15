/* Set apiBase to the deployed API origin when the frontend is hosted separately.
   Leave empty when FastAPI serves the website and API from the same origin. */
window.NEXORA_CONFIG = window.NEXORA_CONFIG || { apiBase: "" };

/* D4.1 isolated staging switch. Set false to roll back to the pinned 59 fixtures. */
window.NEXORA_CONFIG.researchCatalogEnabled ??= true;
