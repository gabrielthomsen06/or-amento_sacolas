const STORAGE_KEY = 'fenix-crm-leads';

const statusLabels = {
  novo: 'Novo',
  contatado: 'Contatado',
  respondeu: 'Respondeu',
  'orcamento enviado': 'Orçamento enviado',
  'reuniao marcada': 'Reunião marcada',
  fechado: 'Fechado',
  perdido: 'Perdido'
};

let leads = loadLeads();

const leadForm = document.querySelector('#leadForm');
const leadList = document.querySelector('#leadList');
const searchInput = document.querySelector('#searchInput');
const messageDialog = document.querySelector('#messageDialog');
const generatedMessage = document.querySelector('#generatedMessage');

const fields = {
  id: document.querySelector('#leadId'),
  storeName: document.querySelector('#storeName'),
  segment: document.querySelector('#segment'),
  city: document.querySelector('#city'),
  instagram: document.querySelector('#instagram'),
  whatsapp: document.querySelector('#whatsapp'),
  responsible: document.querySelector('#responsible'),
  status: document.querySelector('#status'),
  nextAction: document.querySelector('#nextAction'),
  notes: document.querySelector('#notes')
};

document.querySelectorAll('.tab-button').forEach((button) => {
  button.addEventListener('click', () => switchView(button.dataset.view));
});

leadForm.addEventListener('submit', (event) => {
  event.preventDefault();
  const lead = getFormLead();

  if (lead.id) {
    leads = leads.map((item) => item.id === lead.id ? lead : item);
  } else {
    lead.id = createId();
    lead.createdAt = new Date().toISOString();
    leads.unshift(lead);
  }

  saveLeads();
  clearForm();
  renderLeads();
});

document.querySelector('#clearFormButton').addEventListener('click', clearForm);
searchInput.addEventListener('input', renderLeads);

leadList.addEventListener('click', (event) => {
  const button = event.target.closest('button[data-action]');
  if (!button) return;

  const lead = leads.find((item) => item.id === button.dataset.id);
  if (!lead) return;

  if (button.dataset.action === 'edit') {
    fillForm(lead);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  if (button.dataset.action === 'message') {
    openMessage(lead);
  }

  if (button.dataset.action === 'delete') {
    leads = leads.filter((item) => item.id !== lead.id);
    saveLeads();
    renderLeads();
  }
});

document.querySelector('#copyMessageButton').addEventListener('click', async () => {
  await copyText(generatedMessage.value);
});

const quoteInputs = ['quoteClient', 'quantity', 'bagSize', 'printing', 'finish', 'setupFee']
  .map((id) => document.querySelector(`#${id}`));

quoteInputs.forEach((input) => input.addEventListener('input', calculateQuote));

document.querySelector('#copyQuoteButton').addEventListener('click', async () => {
  const client = document.querySelector('#quoteClient').value.trim() || 'cliente';
  const total = document.querySelector('#quoteTotal').textContent;
  const unit = document.querySelector('#unitPrice').textContent;
  const quantity = document.querySelector('#quantity').value;
  const summary = `Orçamento Fênix para ${client}: ${quantity} sacolas personalizadas, valor unitário de ${unit}, total estimado de ${total}.`;

  await copyText(summary);
  document.querySelector('#copyFeedback').textContent = 'Resumo copiado.';
});

function loadLeads() {
  const saved = localStorage.getItem(STORAGE_KEY);
  return saved ? JSON.parse(saved) : [];
}

function saveLeads() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(leads));
}

function getFormLead() {
  return {
    id: fields.id.value,
    storeName: fields.storeName.value.trim(),
    segment: fields.segment.value.trim(),
    city: fields.city.value.trim(),
    instagram: fields.instagram.value.trim(),
    whatsapp: fields.whatsapp.value.trim(),
    responsible: fields.responsible.value.trim(),
    status: fields.status.value,
    nextAction: fields.nextAction.value.trim(),
    notes: fields.notes.value.trim(),
    createdAt: leads.find((lead) => lead.id === fields.id.value)?.createdAt || new Date().toISOString()
  };
}

function fillForm(lead) {
  fields.id.value = lead.id;
  fields.storeName.value = lead.storeName;
  fields.segment.value = lead.segment;
  fields.city.value = lead.city;
  fields.instagram.value = lead.instagram;
  fields.whatsapp.value = lead.whatsapp;
  fields.responsible.value = lead.responsible;
  fields.status.value = lead.status;
  fields.nextAction.value = lead.nextAction;
  fields.notes.value = lead.notes;
}

function clearForm() {
  leadForm.reset();
  fields.id.value = '';
  fields.status.value = 'novo';
}

function renderLeads() {
  const query = searchInput.value.trim().toLowerCase();
  const visibleLeads = leads.filter((lead) => {
    const content = [
      lead.storeName,
      lead.segment,
      lead.city,
      lead.instagram,
      lead.whatsapp,
      lead.responsible,
      lead.status,
      lead.nextAction,
      lead.notes
    ].join(' ').toLowerCase();

    return content.includes(query);
  });

  updateSummary();

  if (!visibleLeads.length) {
    leadList.innerHTML = '<div class="empty-state">Nenhum lead encontrado por enquanto.</div>';
    return;
  }

  leadList.innerHTML = visibleLeads.map((lead) => `
    <article class="lead-card" data-status="${escapeHtml(lead.status)}">
      <div class="lead-title-row">
        <h3>${escapeHtml(lead.storeName)}</h3>
        <span class="status-pill">${escapeHtml(statusLabels[lead.status] || lead.status)}</span>
      </div>
      <div class="lead-meta">
        <span><strong>Segmento:</strong> ${escapeHtml(lead.segment || '-')}</span>
        <span><strong>Cidade:</strong> ${escapeHtml(lead.city || '-')}</span>
        <span><strong>Instagram:</strong> ${escapeHtml(lead.instagram || '-')}</span>
        <span><strong>WhatsApp:</strong> ${escapeHtml(lead.whatsapp || '-')}</span>
        <span><strong>Responsável:</strong> ${escapeHtml(lead.responsible || '-')}</span>
        <span><strong>Próxima ação:</strong> ${escapeHtml(lead.nextAction || '-')}</span>
      </div>
      ${lead.notes ? `<p class="lead-notes">${escapeHtml(lead.notes)}</p>` : ''}
      <div class="lead-actions">
        <button class="ghost-button" data-action="message" data-id="${lead.id}" type="button">Gerar mensagem</button>
        <button class="ghost-button" data-action="edit" data-id="${lead.id}" type="button">Editar</button>
        <button class="ghost-button" data-action="delete" data-id="${lead.id}" type="button">Excluir</button>
      </div>
    </article>
  `).join('');
}

function updateSummary() {
  const activeStatuses = ['contatado', 'respondeu', 'orcamento enviado', 'reuniao marcada'];

  document.querySelector('#totalLeads').textContent = leads.length;
  document.querySelector('#activeLeads').textContent = leads.filter((lead) => activeStatuses.includes(lead.status)).length;
  document.querySelector('#wonLeads').textContent = leads.filter((lead) => lead.status === 'fechado').length;
}

function openMessage(lead) {
  const name = lead.responsible || 'tudo bem';
  const segment = lead.segment ? ` para sua loja de ${lead.segment}` : ' para sua loja';
  const city = lead.city ? ` em ${lead.city}` : '';
  const nextAction = lead.nextAction ? ` Posso ${lead.nextAction.toLowerCase()}?` : ' Posso te enviar algumas opções e valores?';

  generatedMessage.value = `Olá, ${name}! Aqui é o Dyego, da Gráfica Fênix. Vi que a ${lead.storeName} pode usar sacolas de papel personalizadas${segment}${city}. Elas ajudam a valorizar a entrega e deixar a marca mais presente no dia a dia dos clientes.${nextAction}`;
  messageDialog.showModal();
}

function calculateQuote() {
  const quantity = Number(document.querySelector('#quantity').value) || 0;
  const bagSize = Number(document.querySelector('#bagSize').value);
  const printing = Number(document.querySelector('#printing').value);
  const finish = Number(document.querySelector('#finish').value);
  const setupFee = Number(document.querySelector('#setupFee').value) || 0;
  const volumeDiscount = quantity >= 1000 ? 0.9 : quantity >= 500 ? 0.95 : 1;
  const unit = (bagSize + printing + finish) * volumeDiscount;
  const production = unit * quantity;
  const total = production + setupFee;

  document.querySelector('#unitPrice').textContent = formatMoney(unit);
  document.querySelector('#productionPrice').textContent = formatMoney(production);
  document.querySelector('#setupPrice').textContent = formatMoney(setupFee);
  document.querySelector('#quoteTotal').textContent = formatMoney(total);
}

function switchView(viewId) {
  document.querySelectorAll('.tab-button').forEach((button) => {
    button.classList.toggle('active', button.dataset.view === viewId);
  });

  document.querySelectorAll('.view').forEach((view) => {
    view.classList.toggle('active', view.id === viewId);
  });
}

function formatMoney(value) {
  return value.toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL'
  });
}

async function copyText(text) {
  if (navigator.clipboard) {
    await navigator.clipboard.writeText(text);
  } else {
    const helper = document.createElement('textarea');
    helper.value = text;
    helper.style.position = 'fixed';
    helper.style.opacity = '0';
    document.body.appendChild(helper);
    helper.select();
    document.execCommand('copy');
    helper.remove();
  }
}

function escapeHtml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');
}

function createId() {
  if (crypto.randomUUID) {
    return crypto.randomUUID();
  }

  return `lead-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

renderLeads();
calculateQuote();
