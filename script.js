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
// === CATALOG ===
// ============================================================
let catalog = {
  papers: [],
  sizes: [],
  finishes: [],
  printingOptions: [],
  dies: []
};

function loadCatalog() {
  catalog = {
    papers: loadJSON(STORAGE_KEYS.papers, []),
    sizes: loadJSON(STORAGE_KEYS.sizes, []),
    finishes: loadJSON(STORAGE_KEYS.finishes, []),
    printingOptions: loadJSON(STORAGE_KEYS.printingOptions, []),
    dies: loadJSON(STORAGE_KEYS.dies, [])
  };
}

function saveCatalogKey(key) {
  saveJSON(STORAGE_KEYS[key], catalog[key]);
}

function countQuoteUsage(field, id) {
  const quotes = loadJSON(STORAGE_KEYS.quotes, []);
  return quotes.filter(q => q.items.some(item => {
    if (field === 'finishId') return (item.finishIds || []).includes(id);
    return item[field] === id;
  })).length;
}

// --- Papéis ---
function renderPapers() {
  const host = document.getElementById('papersHost');
  host.innerHTML = `
    <section class="inline-form">
      <h3 style="margin-bottom:12px">Adicionar papel</h3>
      <form id="paperForm" class="form-grid">
        <div class="field span-2"><label>Nome</label><input id="paperName" required placeholder="Ex.: Kraft"></div>
        <div class="field"><label>Gramatura (g/m²)</label><input id="paperGsm" type="number" min="1" placeholder="80"></div>
        <div class="field"><label>Preço por folha (R$)</label><input id="paperPrice" type="number" step="0.01" min="0" placeholder="0.45"></div>
        <div class="form-actions span-2">
          <button class="btn btn-primary" type="submit">Adicionar</button>
        </div>
      </form>
    </section>
    <div class="catalog-list">
      ${catalog.papers.length === 0
        ? `<div class="empty-state"><h3>Sem papéis cadastrados</h3><p>Adicione no formulário acima.</p></div>`
        : catalog.papers.map(p => `
          <article class="catalog-row" data-id="${p.id}">
            <div>
              <strong>${escapeHtml(p.name)}</strong>
              <div class="grammage-list">
                ${p.grammages.map(g => `
                  <span class="grammage-chip">
                    ${g.gsm}g · ${formatMoney(g.pricePerSheet)}
                    <button data-paper-action="removeGsm" data-id="${p.id}" data-gsm="${g.gsm}" type="button" aria-label="remover">×</button>
                  </span>
                `).join('')}
              </div>
              <form class="add-gsm-form" data-paper-id="${p.id}" style="display:flex;gap:6px;margin-top:8px;flex-wrap:wrap">
                <input type="number" min="1" placeholder="gsm" required style="max-width:100px;height:32px">
                <input type="number" step="0.01" min="0" placeholder="R$/folha" required style="max-width:120px;height:32px">
                <button class="btn btn-ghost btn-sm" type="submit">+ Gramatura</button>
              </form>
            </div>
            <div class="row-actions">
              <button class="btn btn-danger btn-sm" data-paper-action="delete" data-id="${p.id}" type="button">Excluir</button>
            </div>
          </article>
        `).join('')}
    </div>
  `;
}

function bindPapers() {
  const host = document.getElementById('papersHost');
  host.addEventListener('submit', e => {
    if (e.target.id === 'paperForm') {
      e.preventDefault();
      const name = document.getElementById('paperName').value.trim();
      const gsm = Number(document.getElementById('paperGsm').value);
      const price = Number(document.getElementById('paperPrice').value);
      if (!name) return;
      const grammages = (gsm && price >= 0) ? [{ gsm, pricePerSheet: price }] : [];
      catalog.papers.push({ id: createId(), name, grammages });
      saveCatalogKey('papers');
      renderPapers();
    }
    if (e.target.classList.contains('add-gsm-form')) {
      e.preventDefault();
      const paperId = e.target.dataset.paperId;
      const [gsmInput, priceInput] = e.target.querySelectorAll('input');
      const gsm = Number(gsmInput.value);
      const price = Number(priceInput.value);
      const paper = catalog.papers.find(p => p.id === paperId);
      if (paper && gsm > 0) {
        paper.grammages = paper.grammages.filter(g => g.gsm !== gsm);
        paper.grammages.push({ gsm, pricePerSheet: price });
        paper.grammages.sort((a, b) => a.gsm - b.gsm);
        saveCatalogKey('papers');
        renderPapers();
      }
    }
  });
  host.addEventListener('click', e => {
    const btn = e.target.closest('button[data-paper-action]');
    if (!btn) return;
    const id = btn.dataset.id;
    const action = btn.dataset.paperAction;
    if (action === 'delete') {
      const usage = countQuoteUsage('paperId', id);
      if (usage > 0 && !confirm(`${usage} orçamento(s) usam este papel. Continuar? (Snapshots históricos preservados.)`)) return;
      catalog.papers = catalog.papers.filter(p => p.id !== id);
      saveCatalogKey('papers');
      renderPapers();
      renderQuoteEditor();
    }
    if (action === 'removeGsm') {
      const gsm = Number(btn.dataset.gsm);
      const paper = catalog.papers.find(p => p.id === id);
      if (paper) {
        paper.grammages = paper.grammages.filter(g => g.gsm !== gsm);
        saveCatalogKey('papers');
        renderPapers();
      }
    }
  });
}

// --- Tamanhos ---
function renderSizes() {
  const host = document.getElementById('sizesHost');
  host.innerHTML = `
    <section class="inline-form">
      <h3 style="margin-bottom:12px">Adicionar tamanho</h3>
      <form id="sizeForm" class="form-grid">
        <div class="field span-2"><label>Nome</label><input id="sizeName" required placeholder="Média 24×31"></div>
        <div class="field"><label>Largura (cm)</label><input id="sizeW" type="number" min="1" required></div>
        <div class="field"><label>Altura (cm)</label><input id="sizeH" type="number" min="1" required></div>
        <div class="field"><label>Sanfona (cm)</label><input id="sizeG" type="number" min="0" value="0"></div>
        <div class="field"><label>Folhas por sacola</label><input id="sizeSheets" type="number" min="1" value="1"></div>
        <div class="form-actions span-2"><button class="btn btn-primary" type="submit">Adicionar</button></div>
      </form>
    </section>
    <div class="catalog-list">
      ${catalog.sizes.length === 0
        ? `<div class="empty-state"><h3>Sem tamanhos cadastrados</h3></div>`
        : catalog.sizes.map(s => `
          <article class="catalog-row" data-id="${s.id}">
            <div>
              <strong>${escapeHtml(s.name)}</strong>
              <div class="muted" style="font-size:0.85rem;margin-top:4px">
                ${s.width}×${s.height} cm · sanfona ${s.gusset}cm · ${s.sheetsPerBag} folha(s)/sacola
              </div>
            </div>
            <div class="row-actions">
              <button class="btn btn-danger btn-sm" data-size-action="delete" data-id="${s.id}" type="button">Excluir</button>
            </div>
          </article>
        `).join('')}
    </div>
  `;
}

function bindSizes() {
  const host = document.getElementById('sizesHost');
  host.addEventListener('submit', e => {
    if (e.target.id !== 'sizeForm') return;
    e.preventDefault();
    catalog.sizes.push({
      id: createId(),
      name: document.getElementById('sizeName').value.trim(),
      width: Number(document.getElementById('sizeW').value),
      height: Number(document.getElementById('sizeH').value),
      gusset: Number(document.getElementById('sizeG').value) || 0,
      sheetsPerBag: Number(document.getElementById('sizeSheets').value) || 1
    });
    saveCatalogKey('sizes');
    renderSizes();
  });
  host.addEventListener('click', e => {
    const btn = e.target.closest('button[data-size-action="delete"]');
    if (!btn) return;
    const id = btn.dataset.id;
    const usage = countQuoteUsage('sizeId', id);
    if (usage > 0 && !confirm(`${usage} orçamento(s) usam este tamanho. Continuar?`)) return;
    catalog.sizes = catalog.sizes.filter(s => s.id !== id);
    saveCatalogKey('sizes');
    renderSizes();
    renderQuoteEditor();
  });
}

// --- Acabamentos ---
function renderFinishes() {
  const host = document.getElementById('finishesHost');
  host.innerHTML = `
    <section class="inline-form">
      <h3 style="margin-bottom:12px">Adicionar acabamento</h3>
      <form id="finishForm" class="form-grid">
        <div class="field span-2"><label>Nome</label><input id="finishName" required placeholder="Laminação fosca"></div>
        <div class="field"><label>Modo de cobrança</label>
          <select id="finishMode">
            <option value="perBag">Por sacola</option>
            <option value="perM2">Por m²</option>
          </select>
        </div>
        <div class="field"><label>Preço (R$)</label><input id="finishPrice" type="number" step="0.01" min="0" required></div>
        <div class="form-actions span-2"><button class="btn btn-primary" type="submit">Adicionar</button></div>
      </form>
    </section>
    <div class="catalog-list">
      ${catalog.finishes.length === 0
        ? `<div class="empty-state"><h3>Sem acabamentos cadastrados</h3></div>`
        : catalog.finishes.map(f => `
          <article class="catalog-row" data-id="${f.id}">
            <div>
              <strong>${escapeHtml(f.name)}</strong>
              <div class="muted" style="font-size:0.85rem;margin-top:4px">
                ${formatMoney(f.price)} ${f.priceMode === 'perM2' ? '/ m²' : '/ sacola'}
              </div>
            </div>
            <div class="row-actions">
              <button class="btn btn-danger btn-sm" data-finish-action="delete" data-id="${f.id}" type="button">Excluir</button>
            </div>
          </article>
        `).join('')}
    </div>
  `;
}

function bindFinishes() {
  const host = document.getElementById('finishesHost');
  host.addEventListener('submit', e => {
    if (e.target.id !== 'finishForm') return;
    e.preventDefault();
    catalog.finishes.push({
      id: createId(),
      name: document.getElementById('finishName').value.trim(),
      priceMode: document.getElementById('finishMode').value,
      price: Number(document.getElementById('finishPrice').value) || 0
    });
    saveCatalogKey('finishes');
    renderFinishes();
  });
  host.addEventListener('click', e => {
    const btn = e.target.closest('button[data-finish-action="delete"]');
    if (!btn) return;
    const id = btn.dataset.id;
    const usage = countQuoteUsage('finishId', id);
    if (usage > 0 && !confirm(`${usage} orçamento(s) usam este acabamento. Continuar?`)) return;
    catalog.finishes = catalog.finishes.filter(f => f.id !== id);
    saveCatalogKey('finishes');
    renderFinishes();
    renderQuoteEditor();
  });
}

// --- Impressão ---
function renderPrintingOptions() {
  const host = document.getElementById('printingHost');
  host.innerHTML = `
    <section class="inline-form">
      <h3 style="margin-bottom:12px">Adicionar opção</h3>
      <form id="printingForm" class="form-grid">
        <div class="field"><label>Nome</label><input id="printingName" required placeholder="2 cores"></div>
        <div class="field"><label>Preço por sacola (R$)</label><input id="printingPrice" type="number" step="0.01" min="0" required></div>
        <div class="form-actions span-2"><button class="btn btn-primary" type="submit">Adicionar</button></div>
      </form>
    </section>
    <div class="catalog-list">
      ${catalog.printingOptions.length === 0
        ? `<div class="empty-state"><h3>Sem opções cadastradas</h3></div>`
        : catalog.printingOptions.map(p => `
          <article class="catalog-row" data-id="${p.id}">
            <div>
              <strong>${escapeHtml(p.name)}</strong>
              <div class="muted" style="font-size:0.85rem;margin-top:4px">${formatMoney(p.pricePerBag)} / sacola</div>
            </div>
            <div class="row-actions">
              <button class="btn btn-danger btn-sm" data-printing-action="delete" data-id="${p.id}" type="button">Excluir</button>
            </div>
          </article>
        `).join('')}
    </div>
  `;
}

function bindPrintingOptions() {
  const host = document.getElementById('printingHost');
  host.addEventListener('submit', e => {
    if (e.target.id !== 'printingForm') return;
    e.preventDefault();
    catalog.printingOptions.push({
      id: createId(),
      name: document.getElementById('printingName').value.trim(),
      pricePerBag: Number(document.getElementById('printingPrice').value) || 0
    });
    saveCatalogKey('printingOptions');
    renderPrintingOptions();
  });
  host.addEventListener('click', e => {
    const btn = e.target.closest('button[data-printing-action="delete"]');
    if (!btn) return;
    const id = btn.dataset.id;
    const usage = countQuoteUsage('printingOptionId', id);
    if (usage > 0 && !confirm(`${usage} orçamento(s) usam esta opção. Continuar?`)) return;
    catalog.printingOptions = catalog.printingOptions.filter(p => p.id !== id);
    saveCatalogKey('printingOptions');
    renderPrintingOptions();
    renderQuoteEditor();
  });
}

// --- Facas ---
function dieProgressClass(die) {
  const pct = die.usefulLife > 0 ? (die.batidasUsed / die.usefulLife) : 0;
  if (pct > 0.85) return 'danger';
  if (pct > 0.70) return 'warning';
  return '';
}
function dieOwnershipPill(die) {
  if (die.ownership === 'company') return '<span class="pill pill-company">Gráfica</span>';
  if (die.ownership === 'new') return '<span class="pill pill-new">Nova</span>';
  if (die.ownership === 'client') {
    const lead = leads.find(l => l.id === die.clientLeadId);
    return `<span class="pill pill-client">Cliente: ${escapeHtml(lead?.storeName || '—')}</span>`;
  }
  return '';
}

function renderDies() {
  const host = document.getElementById('diesHost');
  const sizesOptions = catalog.sizes.map(s => `<option value="${s.id}">${escapeHtml(s.name)}</option>`).join('');
  const leadsOptions = leads.map(l => `<option value="${l.id}">${escapeHtml(l.storeName)}</option>`).join('');
  host.innerHTML = `
    <section class="inline-form">
      <h3 style="margin-bottom:12px">Adicionar faca</h3>
      <form id="dieForm" class="form-grid">
        <div class="field span-2"><label>Nome</label><input id="dieName" required placeholder="Faca sacola média Bella Moda"></div>
        <div class="field"><label>Tamanho de sacola</label>
          <select id="dieSize" required>
            <option value="">Selecione…</option>
            ${sizesOptions}
          </select>
        </div>
        <div class="field"><label>Custo de fabricação (R$)</label><input id="dieCost" type="number" step="0.01" min="0" required></div>
        <div class="field"><label>Vida útil (batidas)</label><input id="dieLife" type="number" min="1" required value="10000"></div>
        <div class="field"><label>Batidas já usadas</label><input id="dieUsed" type="number" min="0" value="0"></div>
        <div class="field"><label>Ownership</label>
          <select id="dieOwnership">
            <option value="company">Gráfica</option>
            <option value="client">Cliente (existente)</option>
            <option value="new">Nova (cliente paga agora)</option>
          </select>
        </div>
        <div class="field span-2" id="dieClientField" hidden><label>Cliente</label>
          <select id="dieClient"><option value="">Selecione…</option>${leadsOptions}</select>
        </div>
        <div class="form-actions span-2"><button class="btn btn-primary" type="submit">Adicionar</button></div>
      </form>
    </section>
    <div class="catalog-list">
      ${catalog.dies.length === 0
        ? `<div class="empty-state"><h3>Sem facas cadastradas</h3><p>Cadastre conforme novos pedidos exigirem.</p></div>`
        : catalog.dies.map(d => {
          const size = catalog.sizes.find(s => s.id === d.sizeId);
          const pct = d.usefulLife ? Math.min(100, (d.batidasUsed / d.usefulLife) * 100) : 0;
          return `
          <article class="catalog-row" data-id="${d.id}">
            <div style="flex:1">
              <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
                <strong>${escapeHtml(d.name)}</strong>
                ${dieOwnershipPill(d)}
              </div>
              <div class="muted" style="font-size:0.85rem;margin-top:4px">
                ${escapeHtml(size?.name || '—')} · ${formatMoney(d.manufactureCost)} · ${d.batidasUsed.toLocaleString('pt-BR')} / ${d.usefulLife.toLocaleString('pt-BR')} batidas (${Math.round(pct)}%)
              </div>
              <div class="progress ${dieProgressClass(d)}"><div class="progress-fill" style="width:${pct}%"></div></div>
            </div>
            <div class="row-actions">
              <button class="btn btn-danger btn-sm" data-die-action="delete" data-id="${d.id}" type="button">Excluir</button>
            </div>
          </article>`;
        }).join('')}
    </div>
  `;
  document.getElementById('dieOwnership').addEventListener('change', e => {
    document.getElementById('dieClientField').hidden = e.target.value !== 'client';
  });
}

function bindDies() {
  const host = document.getElementById('diesHost');
  host.addEventListener('submit', e => {
    if (e.target.id !== 'dieForm') return;
    e.preventDefault();
    const ownership = document.getElementById('dieOwnership').value;
    const clientLeadId = ownership === 'client' ? document.getElementById('dieClient').value || null : null;
    if (ownership === 'client' && !clientLeadId) {
      showToast('Selecione o cliente da faca');
      return;
    }
    catalog.dies.push({
      id: createId(),
      name: document.getElementById('dieName').value.trim(),
      sizeId: document.getElementById('dieSize').value,
      manufactureCost: Number(document.getElementById('dieCost').value) || 0,
      usefulLife: Number(document.getElementById('dieLife').value) || 10000,
      batidasUsed: Number(document.getElementById('dieUsed').value) || 0,
      ownership,
      clientLeadId
    });
    saveCatalogKey('dies');
    renderDies();
    renderQuoteEditor();
  });
  host.addEventListener('click', e => {
    const btn = e.target.closest('button[data-die-action="delete"]');
    if (!btn) return;
    const id = btn.dataset.id;
    const usage = countQuoteUsage('dieId', id);
    if (usage > 0 && !confirm(`${usage} orçamento(s) usam esta faca. Continuar?`)) return;
    catalog.dies = catalog.dies.filter(d => d.id !== id);
    saveCatalogKey('dies');
    renderDies();
    renderQuoteEditor();
  });
}

// ============================================================
// === QUOTES ===
// ============================================================
let quotes = [];
let currentQuoteId = null;

function loadQuotes() { quotes = loadJSON(STORAGE_KEYS.quotes, []); }
function saveQuotes() { saveJSON(STORAGE_KEYS.quotes, quotes); }

function emptyQuote(leadId = null) {
  return {
    id: createId(),
    createdAt: new Date().toISOString(),
    leadId,
    client: leadId ? (leads.find(l => l.id === leadId)?.storeName || '') : '',
    items: [{
      paperId: catalog.papers[0]?.id || null,
      gsm: catalog.papers[0]?.grammages[0]?.gsm || 80,
      sizeId: catalog.sizes[0]?.id || null,
      dieId: null,
      printingOptionId: catalog.printingOptions[0]?.id || null,
      finishIds: [],
      quantity: 500
    }],
    setupFee: 120,
    marginPct: 60,
    manualAdjustment: { type: 'none', value: 0 },
    grandTotal: 0,
    status: 'draft'
  };
}

function renderQuotes() {
  const host = document.getElementById('quoteList');
  if (!host) return;
  const search = (document.getElementById('quoteSearch')?.value || '').trim().toLowerCase();
  const filtered = quotes.filter(q => {
    if (!search) return true;
    return [q.client, q.status].join(' ').toLowerCase().includes(search);
  });
  if (!filtered.length) {
    host.innerHTML = `<div class="empty-state"><h3>Nenhum orçamento</h3><p>Crie um novo no botão acima.</p></div>`;
    return;
  }
  host.innerHTML = filtered.map(q => `
    <article class="quote-list-card ${q.id === currentQuoteId ? 'selected' : ''}" data-id="${q.id}">
      <div class="row">
        <strong>${escapeHtml(q.client || 'Sem cliente')}</strong>
        <span class="pill ${q.status === 'sent' ? 'pill-sent' : 'pill-draft'}">${q.status === 'sent' ? 'Enviado' : 'Rascunho'}</span>
      </div>
      <div class="row muted" style="font-size:0.82rem">
        <span>${new Date(q.createdAt).toLocaleDateString('pt-BR')}</span>
        <span class="total">${formatMoney(q.grandTotal)}</span>
      </div>
    </article>
  `).join('');
}

function newQuoteForLead(leadId) {
  const q = emptyQuote(leadId);
  quotes.unshift(q);
  saveQuotes();
  currentQuoteId = q.id;
  renderQuotes();
  renderQuoteEditor();
  document.getElementById('quoteSidePanel').hidden = false;
}

function selectQuote(id) {
  currentQuoteId = id;
  renderQuotes();
  renderQuoteEditor();
  document.getElementById('quoteSidePanel').hidden = !id;
}

function renderQuoteEditor() {
  const host = document.getElementById('quoteEditor');
  if (!host) return;

  const catalogReady = catalog.papers.length && catalog.sizes.length
    && catalog.printingOptions.length;
  if (!catalogReady) {
    host.innerHTML = `<div class="empty-state">
      <h3>Cadastre seu catálogo primeiro</h3>
      <p>Antes de orçar, registre pelo menos 1 papel, 1 tamanho e 1 opção de impressão.</p>
      <button class="btn btn-primary" type="button" onclick="switchView('catalogView')">Ir para Catálogo</button>
    </div>`;
    document.getElementById('quoteSidePanel').hidden = true;
    return;
  }

  const quote = quotes.find(q => q.id === currentQuoteId);
  if (!quote) {
    host.innerHTML = `<div class="empty-state">
      <h3>Selecione ou crie um orçamento</h3>
      <p>Use a lista ao lado ou clique em "+ Novo orçamento".</p>
    </div>`;
    document.getElementById('quoteSidePanel').hidden = true;
    return;
  }
  document.getElementById('quoteSidePanel').hidden = false;

  const item = quote.items[0];
  const paper = catalog.papers.find(p => p.id === item.paperId);

  const leadOptions = leads.map(l =>
    `<option value="${l.id}" ${l.id === quote.leadId ? 'selected' : ''}>${escapeHtml(l.storeName)}</option>`
  ).join('');

  const paperOptions = catalog.papers.map(p =>
    `<option value="${p.id}" ${p.id === item.paperId ? 'selected' : ''}>${escapeHtml(p.name)}</option>`
  ).join('');

  const gsmOptions = (paper?.grammages || []).map(g =>
    `<option value="${g.gsm}" ${g.gsm === item.gsm ? 'selected' : ''}>${g.gsm}g — ${formatMoney(g.pricePerSheet)}/folha</option>`
  ).join('');

  const sizeOptions = catalog.sizes.map(s =>
    `<option value="${s.id}" ${s.id === item.sizeId ? 'selected' : ''}>${escapeHtml(s.name)} (${s.width}×${s.height})</option>`
  ).join('');

  const compatibleDies = catalog.dies.filter(d =>
    d.sizeId === item.sizeId &&
    !(d.ownership === 'client' && d.clientLeadId !== quote.leadId)
  );
  const dieOptions = compatibleDies.map(d =>
    `<option value="${d.id}" ${d.id === item.dieId ? 'selected' : ''}>${escapeHtml(d.name)} (${d.ownership})</option>`
  ).join('');

  const printingOptions = catalog.printingOptions.map(po =>
    `<option value="${po.id}" ${po.id === item.printingOptionId ? 'selected' : ''}>${escapeHtml(po.name)}</option>`
  ).join('');

  const finishCheckboxes = catalog.finishes.map(f => `
    <label style="display:flex;align-items:center;gap:8px;padding:6px 0;font-size:0.9rem">
      <input type="checkbox" data-finish-id="${f.id}" ${item.finishIds.includes(f.id) ? 'checked' : ''}>
      ${escapeHtml(f.name)} <span class="muted">(${formatMoney(f.price)} ${f.priceMode === 'perM2' ? '/m²' : '/sacola'})</span>
    </label>
  `).join('');

  host.innerHTML = `
    <div class="panel-heading">
      <h2>Editor</h2>
      <p class="muted" style="font-size:0.88rem">Criado em ${new Date(quote.createdAt).toLocaleString('pt-BR')}</p>
    </div>

    <form id="quoteEditorForm" class="form-grid">
      <div class="field span-2">
        <label>Lead vinculado</label>
        <select id="qLead">
          <option value="">— Avulso (digitar nome) —</option>
          ${leadOptions}
        </select>
      </div>
      <div class="field span-2" id="qClientWrap" ${quote.leadId ? 'hidden' : ''}>
        <label>Nome do cliente</label>
        <input id="qClient" type="text" value="${escapeHtml(quote.client)}" placeholder="Loja/empresa">
      </div>

      <div class="field"><label>Papel</label><select id="qPaper">${paperOptions}</select></div>
      <div class="field"><label>Gramatura</label><select id="qGsm">${gsmOptions}</select></div>

      <div class="field"><label>Tamanho</label><select id="qSize">${sizeOptions}</select></div>
      <div class="field"><label>Faca</label>
        <select id="qDie">
          <option value="">— Sem faca selecionada —</option>
          ${dieOptions}
        </select>
      </div>

      <div class="field"><label>Impressão</label><select id="qPrinting">${printingOptions}</select></div>
      <div class="field"><label>Quantidade</label><input id="qQty" type="number" min="1" value="${item.quantity}"></div>

      <div class="field span-2">
        <label>Acabamentos</label>
        ${finishCheckboxes || '<span class="muted">Sem acabamentos cadastrados</span>'}
      </div>

      <div class="field"><label>Margem (%)</label><input id="qMargin" type="number" min="-100" step="1" value="${quote.marginPct}"></div>
      <div class="field"><label>Setup/arte (R$)</label><input id="qSetup" type="number" min="0" step="1" value="${quote.setupFee}"></div>

      <div class="field"><label>Ajuste manual</label>
        <select id="qAdjType">
          <option value="none" ${quote.manualAdjustment.type === 'none' ? 'selected' : ''}>Nenhum</option>
          <option value="round" ${quote.manualAdjustment.type === 'round' ? 'selected' : ''}>Arredondar para múltiplo de</option>
          <option value="absolute" ${quote.manualAdjustment.type === 'absolute' ? 'selected' : ''}>Substituir por valor</option>
          <option value="percent" ${quote.manualAdjustment.type === 'percent' ? 'selected' : ''}>+/- percentual</option>
        </select>
      </div>
      <div class="field"><label>Valor do ajuste</label><input id="qAdjValue" type="number" step="0.01" value="${quote.manualAdjustment.value}"></div>

      <div class="form-actions span-2">
        <button class="btn btn-danger" type="button" id="qDelete">Excluir</button>
        <span style="flex:1"></span>
        <button class="btn btn-secondary" type="button" id="qPreview">Preview</button>
        <button class="btn btn-secondary" type="button" id="qCopy">Copiar resumo</button>
        <button class="btn btn-secondary" type="button" id="qToggleStatus">${quote.status === 'sent' ? 'Voltar para rascunho' : 'Marcar como enviado'}</button>
        <button class="btn btn-primary" type="button" id="qSave">Salvar rascunho</button>
      </div>
    </form>
  `;

  bindQuoteEditor();
  recalcQuote();
}

function bindQuoteEditor() {
  const form = document.getElementById('quoteEditorForm');
  if (!form) return;
  form.addEventListener('input', recalcQuote);
  form.addEventListener('change', e => {
    const target = e.target;
    if (target.id === 'qPaper' || target.id === 'qSize' || target.id === 'qLead') {
      readQuoteFromForm(true);
      renderQuoteEditor();
      return;
    }
    recalcQuote();
  });

  document.getElementById('qSave').addEventListener('click', () => {
    readQuoteFromForm(true);
    saveQuotes();
    renderQuotes();
    renderLeads();
    showToast('Rascunho salvo');
  });
  document.getElementById('qDelete').addEventListener('click', () => {
    if (!confirm('Excluir este orçamento?')) return;
    quotes = quotes.filter(q => q.id !== currentQuoteId);
    currentQuoteId = null;
    saveQuotes();
    renderQuotes();
    renderQuoteEditor();
  });
  document.getElementById('qPreview').addEventListener('click', openQuotePreview);
  document.getElementById('qCopy').addEventListener('click', copyCurrentQuote);
  document.getElementById('qToggleStatus').addEventListener('click', toggleCurrentQuoteStatus);
}

function readQuoteFromForm(persist) {
  const quote = quotes.find(q => q.id === currentQuoteId);
  if (!quote) return null;
  const leadId = document.getElementById('qLead').value || null;
  const clientWrap = document.getElementById('qClientWrap');
  if (clientWrap) clientWrap.hidden = !!leadId;
  const client = leadId
    ? (leads.find(l => l.id === leadId)?.storeName || '')
    : (document.getElementById('qClient')?.value.trim() || '');
  quote.leadId = leadId;
  quote.client = client;
  const item = quote.items[0];
  item.paperId = document.getElementById('qPaper').value;
  item.gsm = Number(document.getElementById('qGsm').value);
  item.sizeId = document.getElementById('qSize').value;
  item.dieId = document.getElementById('qDie').value || null;
  item.printingOptionId = document.getElementById('qPrinting').value;
  item.quantity = Math.max(1, Number(document.getElementById('qQty').value) || 1);
  item.finishIds = Array.from(document.querySelectorAll('[data-finish-id]:checked')).map(el => el.dataset.finishId);
  quote.marginPct = Number(document.getElementById('qMargin').value) || 0;
  quote.setupFee = Number(document.getElementById('qSetup').value) || 0;
  quote.manualAdjustment = {
    type: document.getElementById('qAdjType').value,
    value: Number(document.getElementById('qAdjValue').value) || 0
  };
  if (persist) saveQuotes();
  return quote;
}

function recalcQuote() {
  const quote = readQuoteFromForm(false);
  if (!quote) return;
  const result = calculateQuote(quote, catalog);
  quote.grandTotal = result.grandTotal;

  const item = result.items[0];
  const b = item.breakdown;

  document.getElementById('quoteGrandTotal').textContent = formatMoney(b.sellPriceTotal);
  document.getElementById('quoteUnitDisplay').textContent =
    `${item.quantity} × ${formatMoney(b.sellPriceUnit)} = ${formatMoney(b.sellPriceTotal)}`;

  document.getElementById('quoteBreakdown').innerHTML = `
    <div class="breakdown-row"><span>Papel</span><span>${formatMoney(b.paper)}</span></div>
    <div class="breakdown-row"><span>Impressão</span><span>${formatMoney(b.printing)}</span></div>
    <div class="breakdown-row"><span>Acabamentos</span><span>${formatMoney(b.finishes)}</span></div>
    <div class="breakdown-row"><span>Faca rateada</span><span>${formatMoney(b.dieAmortized)}</span></div>
    <div class="breakdown-row"><span>Setup/arte</span><span>${formatMoney(b.setup)}</span></div>
    <div class="breakdown-row total"><span>Custo total</span><span>${formatMoney(b.costTotal + b.setup)}</span></div>
    <div class="breakdown-row"><span>Margem (${b.marginPct}%)</span><span>${formatMoney(b.sellPriceTotal - b.costTotal - b.setup)}</span></div>
    <div class="breakdown-row total"><span>Venda total</span><span>${formatMoney(b.sellPriceTotal)}</span></div>
  `;

  const alerts = [];
  if (b.error) alerts.push(`<div class="inline-alert danger">${b.error}</div>`);
  if (b.additionalDiesNeeded > 0) {
    alerts.push(`<div class="inline-alert">Vida útil insuficiente — pedido consome ${b.additionalDiesNeeded} faca(s) extra (custo já incluso).</div>`);
  }
  const costPerBag = (b.costTotal + b.setup) / item.quantity;
  if (b.sellPriceUnit < costPerBag) {
    alerts.push(`<div class="inline-alert danger">Preço unitário abaixo do custo (${formatMoney(b.sellPriceUnit)} vs ${formatMoney(costPerBag)}).</div>`);
  }
  if (item.quantity <= 0) alerts.push(`<div class="inline-alert danger">Quantidade inválida.</div>`);
  document.getElementById('quoteAlerts').innerHTML = alerts.join('');
}
function toggleCurrentQuoteStatus() {
  const quote = readQuoteFromForm(true);
  if (!quote) return;
  if (quote.status === 'draft') {
    quote.status = 'sent';
    applyQuoteSentSideEffects(quote, +1);
    showToast('Orçamento marcado como enviado');
  } else {
    quote.status = 'draft';
    applyQuoteSentSideEffects(quote, -1);
    showToast('Voltou para rascunho');
  }
  const recomputed = calculateQuote(quote, catalog);
  quote.items = recomputed.items;
  quote.grandTotal = recomputed.grandTotal;
  saveQuotes();
  renderQuotes();
  renderQuoteEditor();
  renderDies();
  renderLeads();
}

function applyQuoteSentSideEffects(quote, sign) {
  for (const item of quote.items) {
    if (!item.dieId) continue;
    const die = catalog.dies.find(d => d.id === item.dieId);
    if (!die) continue;
    die.batidasUsed = Math.max(0, die.batidasUsed + sign * item.quantity);
  }
  saveCatalogKey('dies');

  if (sign > 0 && quote.leadId) {
    const lead = leads.find(l => l.id === quote.leadId);
    if (lead && ['novo', 'contatado', 'respondeu'].includes(lead.status)) {
      lead.status = 'orcamento enviado';
      saveLeads();
    }
  }
}

function buildQuoteSummary(quote) {
  const item = quote.items[0];
  const b = item.breakdown || {};
  const paper = catalog.papers.find(p => p.id === item.paperId);
  const size = catalog.sizes.find(s => s.id === item.sizeId);
  const printing = catalog.printingOptions.find(po => po.id === item.printingOptionId);
  const finishes = item.finishIds.map(fid => catalog.finishes.find(f => f.id === fid)?.name).filter(Boolean);
  const cliente = quote.client || 'cliente';
  return [
    `*Orçamento Gráfica Fênix*`,
    `Cliente: ${cliente}`,
    `Data: ${new Date(quote.createdAt).toLocaleDateString('pt-BR')}`,
    ``,
    `Produto: Sacola ${size?.name || ''} em ${paper?.name || ''} ${item.gsm}g`,
    `Impressão: ${printing?.name || ''}`,
    finishes.length ? `Acabamentos: ${finishes.join(', ')}` : null,
    ``,
    `Quantidade: ${item.quantity} sacolas`,
    `Valor unitário: ${formatMoney(b.sellPriceUnit || 0)}`,
    `Total: ${formatMoney(b.sellPriceTotal || quote.grandTotal)}`,
    ``,
    `Validade: 7 dias.`
  ].filter(Boolean).join('\n');
}

async function copyCurrentQuote() {
  const quote = readQuoteFromForm(true);
  if (!quote) return;
  const recomputed = calculateQuote(quote, catalog);
  quote.items = recomputed.items;
  quote.grandTotal = recomputed.grandTotal;
  saveQuotes();
  await copyText(buildQuoteSummary(quote));
  showToast('Resumo copiado');

  if (quote.leadId) {
    const lead = leads.find(l => l.id === quote.leadId);
    if (lead && ['novo', 'contatado', 'respondeu'].includes(lead.status)) {
      lead.status = 'orcamento enviado';
      saveLeads();
      renderLeads();
    }
  }
}

function openQuotePreview() {
  const quote = readQuoteFromForm(true);
  if (!quote) return;
  const recomputed = calculateQuote(quote, catalog);
  quote.items = recomputed.items;
  quote.grandTotal = recomputed.grandTotal;
  saveQuotes();

  const item = quote.items[0];
  const b = item.breakdown;
  const paper = catalog.papers.find(p => p.id === item.paperId);
  const size = catalog.sizes.find(s => s.id === item.sizeId);
  const printing = catalog.printingOptions.find(po => po.id === item.printingOptionId);
  const finishes = item.finishIds.map(fid => catalog.finishes.find(f => f.id === fid)?.name).filter(Boolean);

  document.getElementById('quotePreviewBody').innerHTML = `
    <div class="panel-heading">
      <p class="eyebrow">Gráfica Fênix</p>
      <h2>Orçamento</h2>
      <p class="muted">${escapeHtml(quote.client || '—')} · ${new Date(quote.createdAt).toLocaleDateString('pt-BR')}</p>
    </div>
    <table style="width:100%;border-collapse:collapse;font-size:0.92rem;margin:14px 0">
      <thead>
        <tr style="text-align:left;border-bottom:1px solid var(--border)">
          <th style="padding:8px 0">Produto</th>
          <th>Qtd</th>
          <th style="text-align:right">Unit.</th>
          <th style="text-align:right">Subtotal</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td style="padding:8px 0">
            Sacola ${escapeHtml(size?.name || '')} em ${escapeHtml(paper?.name || '')} ${item.gsm}g<br>
            <span class="muted" style="font-size:0.82rem">
              ${escapeHtml(printing?.name || '')}${finishes.length ? ' · ' + escapeHtml(finishes.join(', ')) : ''}
            </span>
          </td>
          <td>${item.quantity}</td>
          <td style="text-align:right" class="tabular-nums">${formatMoney(b.sellPriceUnit)}</td>
          <td style="text-align:right" class="tabular-nums">${formatMoney(b.sellPriceTotal)}</td>
        </tr>
      </tbody>
      <tfoot>
        <tr style="border-top:1px solid var(--border);font-weight:700">
          <td colspan="3" style="padding-top:10px;text-align:right">Total</td>
          <td style="padding-top:10px;text-align:right" class="tabular-nums">${formatMoney(quote.grandTotal)}</td>
        </tr>
      </tfoot>
    </table>
    <p class="muted" style="font-size:0.85rem">Validade: 7 dias a partir da data acima.</p>
    <div class="form-actions">
      <button class="btn btn-secondary" type="button" id="previewClose">Fechar</button>
      <button class="btn btn-secondary" type="button" id="previewPrint">Imprimir</button>
      <button class="btn btn-primary" type="button" id="previewCopy">Copiar texto</button>
    </div>
  `;
  const dialog = document.getElementById('quotePreviewDialog');
  dialog.showModal();
  document.getElementById('previewClose').addEventListener('click', () => dialog.close());
  document.getElementById('previewPrint').addEventListener('click', () => window.print());
  document.getElementById('previewCopy').addEventListener('click', async () => {
    await copyText(buildQuoteSummary(quote));
    showToast('Resumo copiado');
  });
}

function bindQuotes() {
  loadQuotes();
  document.getElementById('newQuoteBtn').addEventListener('click', () => newQuoteForLead(null));
  document.getElementById('quoteSearch').addEventListener('input', renderQuotes);
  document.getElementById('quoteList').addEventListener('click', e => {
    const card = e.target.closest('.quote-list-card');
    if (card) selectQuote(card.dataset.id);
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
  if (!document.getElementById('leadForm')) return;
  seedIfEmpty();
  loadCatalog();
  bindNavigation();
  bindLeads();
  bindPapers(); bindSizes(); bindFinishes(); bindPrintingOptions(); bindDies();
  bindQuotes();
  renderLeads();
  renderPapers(); renderSizes(); renderFinishes(); renderPrintingOptions(); renderDies();
  renderQuotes();
  renderQuoteEditor();
});
