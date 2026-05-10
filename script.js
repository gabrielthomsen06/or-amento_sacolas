// ============================================================
// === STORAGE ===
// ============================================================
const STORAGE_KEYS = {
  leads: 'fenix-crm-leads',
  papers: 'fenix-catalog-papers',
  sizes: 'fenix-catalog-sizes',
  finishes: 'fenix-catalog-finishes',
  printingOptions: 'fenix-catalog-printing',
  dies: 'fenix-catalog-dies',
  quotes: 'fenix-quotes'
};

function loadJSON(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch (e) {
    console.warn(`Storage corrupto em ${key}, usando fallback`, e);
    return fallback;
  }
}

function saveJSON(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}
