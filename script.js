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
// === LEADS ===
// ============================================================
// Stubs temporários — substituídos nas tasks 22-23 (REMOVER ao implementar QUOTES)
function renderQuotes() {}
function renderQuoteEditor() {}
function newQuoteForLead(_leadId) {}

const STATUS_LABELS = {
  novo: 'Novo',
  contatado: 'Contatado',
  respondeu: 'Respondeu',
  'orcamento enviado': 'Orçamento enviado',
  'reuniao marcada': 'Reunião marcada',
  fechado: 'Fechado',
  perdido: 'Perdido'
};
const STATUS_PILL_CLASS = {
  novo: 'pill-novo',
  contatado: 'pill-contatado',
  respondeu: 'pill-respondeu',
  'orcamento enviado': 'pill-orcamento',
  'reuniao marcada': 'pill-reuniao',
  fechado: 'pill-fechado',
  perdido: 'pill-perdido'
};

let leads = [];

function loadLeads() { leads = loadJSON(STORAGE_KEYS.leads, []); }
function saveLeads() { saveJSON(STORAGE_KEYS.leads, leads); }

function readLeadForm() {
  const get = id => document.getElementById(id).value.trim();
  return {
    id: get('leadId') || createId(),
    storeName: get('storeName'),
    segment: get('segment'),
    city: get('city'),
    instagram: get('instagram'),
    whatsapp: get('whatsapp'),
    responsible: get('responsible'),
    status: document.getElementById('status').value,
    nextAction: get('nextAction'),
    notes: get('notes'),
    createdAt: leads.find(l => l.id === get('leadId'))?.createdAt || new Date().toISOString()
  };
}

function fillLeadForm(lead) {
  document.getElementById('leadId').value = lead.id;
  ['storeName','segment','city','instagram','whatsapp','responsible','nextAction','notes']
    .forEach(k => { document.getElementById(k).value = lead[k] || ''; });
  document.getElementById('status').value = lead.status;
}

function clearLeadForm() {
  document.getElementById('leadForm').reset();
  document.getElementById('leadId').value = '';
  document.getElementById('status').value = 'novo';
}

function deleteLead(id) {
  if (!confirm('Excluir este lead? Orçamentos vinculados ficam órfãos (nome preservado).')) return;
  leads = leads.filter(l => l.id !== id);
  saveLeads();
  renderLeads();
  renderQuotes();
}

function quoteCountForLead(leadId) {
  return loadJSON(STORAGE_KEYS.quotes, []).filter(q => q.leadId === leadId).length;
}

function renderLeads() {
  const search = (document.getElementById('leadSearch')?.value || '').trim().toLowerCase();
  const filtered = leads.filter(l => {
    if (!search) return true;
    return [l.storeName, l.segment, l.city, l.instagram, l.whatsapp,
            l.responsible, l.status, l.nextAction, l.notes].join(' ').toLowerCase().includes(search);
  });
  const active = ['contatado','respondeu','orcamento enviado','reuniao marcada'];
  document.getElementById('totalLeads').textContent = leads.length;
  document.getElementById('activeLeads').textContent = leads.filter(l => active.includes(l.status)).length;
  document.getElementById('wonLeads').textContent = leads.filter(l => l.status === 'fechado').length;

  const host = document.getElementById('leadList');
  if (!filtered.length) {
    host.innerHTML = `<div class="empty-state"><h3>Nenhum lead por aqui</h3><p>Cadastre um lead no formulário ao lado.</p></div>`;
    return;
  }
  host.innerHTML = filtered.map(l => `
    <article class="lead-card">
      <div class="card-header">
        <div>
          <h3>${escapeHtml(l.storeName)}</h3>
          <span class="lead-quote-count">${quoteCountForLead(l.id)} orçamento(s)</span>
        </div>
        <span class="pill ${STATUS_PILL_CLASS[l.status] || ''}">${escapeHtml(STATUS_LABELS[l.status] || l.status)}</span>
      </div>
      <div class="card-meta">
        <span><strong>Segmento:</strong> ${escapeHtml(l.segment || '—')}</span>
        <span><strong>Cidade:</strong> ${escapeHtml(l.city || '—')}</span>
        <span><strong>Instagram:</strong> ${escapeHtml(l.instagram || '—')}</span>
        <span><strong>WhatsApp:</strong> ${escapeHtml(l.whatsapp || '—')}</span>
        <span><strong>Responsável:</strong> ${escapeHtml(l.responsible || '—')}</span>
        <span><strong>Próxima ação:</strong> ${escapeHtml(l.nextAction || '—')}</span>
      </div>
      ${l.notes ? `<p class="muted" style="margin-top:8px">${escapeHtml(l.notes)}</p>` : ''}
      <div class="lead-actions">
        <button class="btn btn-ghost" data-lead-action="message" data-id="${l.id}" type="button">Mensagem</button>
        <button class="btn btn-ghost" data-lead-action="newQuote" data-id="${l.id}" type="button">+ Orçamento</button>
        <button class="btn btn-ghost" data-lead-action="edit" data-id="${l.id}" type="button">Editar</button>
        <button class="btn btn-danger btn-sm" data-lead-action="delete" data-id="${l.id}" type="button">Excluir</button>
      </div>
    </article>
  `).join('');
}

function openLeadMessage(lead) {
  const name = lead.responsible || 'tudo bem';
  const segment = lead.segment ? ` para sua loja de ${lead.segment}` : ' para sua loja';
  const city = lead.city ? ` em ${lead.city}` : '';
  const next = lead.nextAction ? ` Posso ${lead.nextAction.toLowerCase()}?` : ' Posso te enviar algumas opções e valores?';
  document.getElementById('generatedMessage').value =
    `Olá, ${name}! Aqui é o Dyego, da Gráfica Fênix. Vi que a ${lead.storeName} pode usar sacolas de papel personalizadas${segment}${city}. Elas ajudam a valorizar a entrega e deixar a marca mais presente no dia a dia dos clientes.${next}`;
  document.getElementById('messageDialog').showModal();
}

function bindLeads() {
  loadLeads();
  document.getElementById('leadForm').addEventListener('submit', e => {
    e.preventDefault();
    const lead = readLeadForm();
    const idx = leads.findIndex(l => l.id === lead.id);
    if (idx >= 0) leads[idx] = lead; else leads.unshift(lead);
    saveLeads();
    clearLeadForm();
    renderLeads();
    renderQuoteEditor();
  });
  document.getElementById('clearLeadForm').addEventListener('click', clearLeadForm);
  document.getElementById('leadSearch').addEventListener('input', renderLeads);
  document.getElementById('leadList').addEventListener('click', e => {
    const btn = e.target.closest('button[data-lead-action]');
    if (!btn) return;
    const lead = leads.find(l => l.id === btn.dataset.id);
    if (!lead) return;
    const action = btn.dataset.leadAction;
    if (action === 'edit') { fillLeadForm(lead); window.scrollTo({ top: 0, behavior: 'smooth' }); }
    if (action === 'message') openLeadMessage(lead);
    if (action === 'delete') deleteLead(lead.id);
    if (action === 'newQuote') {
      switchView('quotesView');
      newQuoteForLead(lead.id);
    }
  });
  document.getElementById('copyMessageBtn').addEventListener('click', async () => {
    await copyText(document.getElementById('generatedMessage').value);
    showToast('Mensagem copiada');
  });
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
  bindLeads();
  renderLeads();
});
