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

// ============================================================
// === SEED ===
// ============================================================
function buildSeedData() {
  return {
    papers: [
      { id: createId(), name: 'Kraft', grammages: [
        { gsm: 80, pricePerSheet: 0.45 },
        { gsm: 120, pricePerSheet: 0.65 }
      ]},
      { id: createId(), name: 'Couché', grammages: [
        { gsm: 150, pricePerSheet: 0.85 }
      ]}
    ],
    sizes: [
      { id: createId(), name: 'Pequena 18×22', width: 18, height: 22, gusset: 8, sheetsPerBag: 1 },
      { id: createId(), name: 'Média 24×31', width: 24, height: 31, gusset: 10, sheetsPerBag: 1 },
      { id: createId(), name: 'Grande 32×40', width: 32, height: 40, gusset: 12, sheetsPerBag: 1 }
    ],
    finishes: [
      { id: createId(), name: 'Sem acabamento', priceMode: 'perBag', price: 0 },
      { id: createId(), name: 'Laminação fosca', priceMode: 'perM2', price: 8.0 },
      { id: createId(), name: 'Alça de fita', priceMode: 'perBag', price: 0.40 }
    ],
    printingOptions: [
      { id: createId(), name: '1 cor', pricePerBag: 0.45 },
      { id: createId(), name: '2 cores', pricePerBag: 0.85 },
      { id: createId(), name: '4 cores', pricePerBag: 1.35 },
      { id: createId(), name: 'Colorida digital', pricePerBag: 1.80 }
    ],
    dies: []
  };
}

function seedIfEmpty() {
  const seedKeys = ['papers', 'sizes', 'finishes', 'printingOptions', 'dies'];
  const allEmpty = seedKeys.every(k => {
    const v = loadJSON(STORAGE_KEYS[k], null);
    return v === null;
  });
  if (!allEmpty) return false;

  const seed = buildSeedData();
  saveJSON(STORAGE_KEYS.papers, seed.papers);
  saveJSON(STORAGE_KEYS.sizes, seed.sizes);
  saveJSON(STORAGE_KEYS.finishes, seed.finishes);
  saveJSON(STORAGE_KEYS.printingOptions, seed.printingOptions);
  saveJSON(STORAGE_KEYS.dies, seed.dies);
  return true;
}

// ============================================================
// === PRICING ===
// ============================================================
function calcPaperCost(paper, gsm, size, quantity) {
  const grammage = paper.grammages.find(g => g.gsm === gsm);
  if (!grammage) {
    throw new Error(`Gramatura ${gsm}g não encontrada em ${paper.name}`);
  }
  return grammage.pricePerSheet * size.sheetsPerBag * quantity;
}

function calcPrintingCost(printingOption, quantity) {
  return printingOption.pricePerBag * quantity;
}

function calcFinishCost(finish, size, quantity) {
  if (finish.priceMode === 'perBag') {
    return finish.price * quantity;
  }
  if (finish.priceMode === 'perM2') {
    const m2 = (size.width * size.height) / 10000;
    return finish.price * m2 * quantity;
  }
  return 0;
}

function calcDieCost(die, leadId, quantity) {
  let cost = 0;
  let additionalDiesNeeded = 0;

  if (die.ownership === 'new') {
    cost += die.manufactureCost;
  }

  const remaining = Math.max(0, die.usefulLife - die.batidasUsed);
  if (quantity > remaining) {
    additionalDiesNeeded = Math.ceil((quantity - remaining) / die.usefulLife);
    cost += additionalDiesNeeded * die.manufactureCost;
  }

  return { cost, additionalDiesNeeded };
}

function applyManualAdjustment(price, adjustment) {
  if (!adjustment || adjustment.type === 'none') return price;
  if (adjustment.type === 'round') {
    return Math.round(price / adjustment.value) * adjustment.value;
  }
  if (adjustment.type === 'absolute') {
    return adjustment.value;
  }
  if (adjustment.type === 'percent') {
    return price * (1 + adjustment.value / 100);
  }
  return price;
}

function calculateQuote(quote, catalog) {
  const items = quote.items.map(item => {
    const paper = catalog.papers.find(p => p.id === item.paperId);
    const size = catalog.sizes.find(s => s.id === item.sizeId);
    const printing = catalog.printingOptions.find(po => po.id === item.printingOptionId);
    const die = catalog.dies.find(d => d.id === item.dieId);

    if (!paper || !size || !printing || !die) {
      return {
        ...item,
        breakdown: {
          paper: 0, printing: 0, finishes: 0, dieAmortized: 0,
          additionalDiesNeeded: 0, setup: 0, costTotal: 0,
          marginPct: quote.marginPct, sellPriceUnit: 0, sellPriceTotal: 0,
          error: 'Catálogo incompleto: item sem referência válida'
        }
      };
    }

    const paperCost = calcPaperCost(paper, item.gsm, size, item.quantity);
    const printingCost = calcPrintingCost(printing, item.quantity);
    const finishesCost = (item.finishIds || []).reduce((sum, fid) => {
      const f = catalog.finishes.find(x => x.id === fid);
      return f ? sum + calcFinishCost(f, size, item.quantity) : sum;
    }, 0);
    const dieResult = calcDieCost(die, quote.leadId, item.quantity);

    const costTotal = paperCost + printingCost + finishesCost + dieResult.cost;
    const setupShare = (quote.setupFee || 0);
    const costPerBag = costTotal / item.quantity;
    const costPerBagWithSetup = costPerBag + (setupShare / item.quantity);
    let sellPriceUnit = costPerBagWithSetup * (1 + (quote.marginPct || 0) / 100);
    sellPriceUnit = applyManualAdjustment(sellPriceUnit, quote.manualAdjustment);
    const sellPriceTotal = sellPriceUnit * item.quantity;

    return {
      ...item,
      breakdown: {
        paper: paperCost,
        printing: printingCost,
        finishes: finishesCost,
        dieAmortized: dieResult.cost,
        additionalDiesNeeded: dieResult.additionalDiesNeeded,
        setup: setupShare,
        costTotal,
        marginPct: quote.marginPct || 0,
        sellPriceUnit,
        sellPriceTotal
      }
    };
  });

  const grandTotal = items.reduce((s, i) => s + i.breakdown.sellPriceTotal, 0);
  return { items, grandTotal };
}

// ============================================================
// === UI / NAVIGATION ===
// ============================================================
function switchView(viewId) {
  document.querySelectorAll('.nav-item').forEach(b => b.classList.toggle('active', b.dataset.view === viewId));
  document.querySelectorAll('.view').forEach(v => v.classList.toggle('active', v.id === viewId));
}

function switchSubtab(subtabId) {
  document.querySelectorAll('.subtab').forEach(b => b.classList.toggle('active', b.dataset.subtab === subtabId));
  document.querySelectorAll('.subview').forEach(v => v.classList.toggle('active', v.id === subtabId));
}

function bindNavigation() {
  document.querySelectorAll('.nav-item').forEach(btn => {
    btn.addEventListener('click', () => switchView(btn.dataset.view));
  });
  document.querySelectorAll('.subtab').forEach(btn => {
    btn.addEventListener('click', () => switchSubtab(btn.dataset.subtab));
  });
}

// ============================================================
// === UTILS ===
// ============================================================
function createId() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return `id-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function formatMoney(value) {
  return Number(value || 0).toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL'
  });
}

function escapeHtml(value) {
  if (value == null) return '';
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');
}

async function copyText(text) {
  if (navigator.clipboard) {
    await navigator.clipboard.writeText(text);
    return;
  }
  const helper = document.createElement('textarea');
  helper.value = text;
  helper.style.position = 'fixed';
  helper.style.opacity = '0';
  document.body.appendChild(helper);
  helper.select();
  document.execCommand('copy');
  helper.remove();
}

function showToast(message) {
  let host = document.getElementById('toastHost');
  if (!host) {
    host = document.createElement('div');
    host.id = 'toastHost';
    host.className = 'toast-host';
    document.body.appendChild(host);
  }
  const t = document.createElement('div');
  t.className = 'toast';
  t.textContent = message;
  host.appendChild(t);
  setTimeout(() => t.remove(), 3000);
}

// ============================================================
// === BOOTSTRAP ===
// ============================================================
document.addEventListener('DOMContentLoaded', () => {
  seedIfEmpty();
  bindNavigation();
  // demais binds entram conforme tasks 16-27
});
