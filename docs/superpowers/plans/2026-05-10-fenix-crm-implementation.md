# Fênix CRM Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Substituir a calculadora descartável por um sistema completo de orçamentos com catálogos editáveis, vínculo a leads, modelo de facas com 4 cenários e direção visual B (Modern Operational SaaS).

**Architecture:** HTML/CSS/JS estático sem build step. Estado em `localStorage` com seis chaves (`fenix-crm-leads` existente + 5 catálogos + quotes). `script.js` em 9 seções comentadas. Funções de pricing puras (recebem catálogo como argumento) para permitir testes automatizados em `tests.html`. Render imperativo (`innerHTML` + delegação de eventos), sem framework.

**Tech Stack:** HTML5, CSS custom properties, JavaScript ES2020 (sem módulos para manter deploy estático trivial na Vercel). Inter font via Google Fonts. Sem dependências de runtime.

**Spec referenciado:** `docs/superpowers/specs/2026-05-07-orcamento-sacolas-design.md`

---

## Decisões reconfirmadas (do spec)

| Item | Valor default | Onde fica configurável |
|---|---|---|
| Margem default no primeiro orçamento | 60% | Campo no editor de orçamento |
| Validade do orçamento | 7 dias | Campo no preview/modal |
| `batidasUsed` incrementa em | status `sent` (decrementa se voltar a `draft`) | Automático em `setQuoteStatus()` |
| Excluir item de catálogo usado | Confirma e preserva snapshot histórico | `confirm()` antes de deletar |
| Dark mode + atalhos de teclado | Fora do escopo v1 | — |

---

## File Structure

```
orçamento_sacolas/
├── index.html                  # Reescrito: sidebar + 3 views
├── styles.css                  # Reescrito: paleta neutra, componentes
├── script.js                   # Reescrito: 9 seções comentadas
├── tests.html                  # Novo: harness de testes
├── tests.js                    # Novo: casos de teste
├── .gitignore                  # Novo
└── docs/superpowers/
    ├── specs/2026-05-07-orcamento-sacolas-design.md  # Existente
    └── plans/2026-05-10-fenix-crm-implementation.md  # Este plano
```

**Convenções de código em `script.js`:**

- Funções puras de pricing recebem objetos do catálogo (não buscam por id internamente). O integrador `calculateQuote()` faz lookup e delega.
- IDs de catálogo gerados via `createId()` (UUID v4 ou fallback timestamp).
- Render imperativo: cada view tem uma função `renderXxx()` que substitui `innerHTML` da seção.
- Eventos via delegação no container, lendo `data-action` e `data-id`.
- Sem `async/await` exceto em `copyText()`.
- Snapshot do `breakdown` no quote é congelado a cada save para preservar histórico se catálogo mudar.

---

## Task 1: Inicializar repositório e harness de testes

**Files:**
- Create: `.gitignore`
- Create: `tests.html`
- Create: `tests.js`

- [ ] **Step 1: Inicializar git e fazer commit do estado atual**

```bash
cd "/c/Users/gabri/orçamento_sacolas"
git init
git add index.html script.js styles.css docs/
git commit -m "chore: snapshot inicial antes da reescrita"
```

Expected: dois commits no `git log` ou um único com os arquivos atuais.

- [ ] **Step 2: Criar `.gitignore`**

```
.DS_Store
Thumbs.db
.vscode/
.idea/
node_modules/
```

- [ ] **Step 3: Criar `tests.html`**

```html
<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8">
  <title>Fênix CRM — Testes</title>
  <style>
    body { font-family: ui-monospace, monospace; padding: 24px; max-width: 900px; margin: 0 auto; color: #1c1917; }
    h1 { font-family: Inter, sans-serif; }
    .result { padding: 6px 10px; border-bottom: 1px solid #eee; }
    .pass { color: #15803d; }
    .fail { color: #b91c1c; font-weight: 600; }
    .summary { margin-top: 20px; padding: 14px; border-radius: 8px; font-size: 1.1em; }
    .summary.pass { background: #dcfce7; color: #14532d; }
    .summary.fail { background: #fee2e2; color: #7f1d1d; }
    .error-detail { font-size: 0.85em; color: #7c2d12; margin-left: 24px; }
  </style>
</head>
<body>
  <h1>Fênix CRM — Testes automatizados</h1>
  <p>Lógica pura de pricing, storage e utils. Para validação visual/UX, abrir <a href="index.html">index.html</a>.</p>
  <div id="results"></div>
  <div id="summary" class="summary"></div>
  <script src="script.js"></script>
  <script src="tests.js"></script>
</body>
</html>
```

- [ ] **Step 4: Criar `tests.js` com framework mínimo**

```js
(function () {
  const results = [];

  function test(name, fn) {
    try {
      fn();
      results.push({ name, pass: true });
    } catch (e) {
      results.push({ name, pass: false, error: e.message });
      console.error(`[FAIL] ${name}`, e);
    }
  }

  function assertEq(actual, expected, msg) {
    if (JSON.stringify(actual) !== JSON.stringify(expected)) {
      throw new Error(msg || `Expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
    }
  }

  function assertClose(actual, expected, tolerance) {
    tolerance = tolerance == null ? 0.01 : tolerance;
    if (Math.abs(actual - expected) > tolerance) {
      throw new Error(`Expected ${expected} (±${tolerance}), got ${actual}`);
    }
  }

  function assertTrue(cond, msg) {
    if (!cond) throw new Error(msg || 'Expected truthy');
  }

  function render() {
    const container = document.getElementById('results');
    container.innerHTML = results.map(r =>
      `<div class="result ${r.pass ? 'pass' : 'fail'}">
        ${r.pass ? '✓' : '✗'} ${r.name}
        ${r.error ? `<div class="error-detail">${r.error}</div>` : ''}
      </div>`
    ).join('');
    const passed = results.filter(r => r.pass).length;
    const total = results.length;
    const summary = document.getElementById('summary');
    summary.className = 'summary ' + (passed === total ? 'pass' : 'fail');
    summary.textContent = `${passed} / ${total} testes passaram`;
  }

  // Sentinel: tests added after this point
  window.__test = test;
  window.__assertEq = assertEq;
  window.__assertClose = assertClose;
  window.__assertTrue = assertTrue;

  // Smoke test do próprio framework
  test('framework: assertEq passa quando valores são iguais', () => {
    assertEq(1, 1);
    assertEq([1, 2], [1, 2]);
  });

  test('framework: assertClose tolera diferença pequena', () => {
    assertClose(0.1 + 0.2, 0.3);
  });

  // Render no fim do tick
  setTimeout(render, 0);
})();
```

- [ ] **Step 5: Abrir `tests.html` no browser e verificar**

Abrir `tests.html` no browser. Esperado: barra verde "2 / 2 testes passaram".

- [ ] **Step 6: Commit**

```bash
git add .gitignore tests.html tests.js
git commit -m "chore: setup de harness de testes inline"
```

---

## Task 2: Camada de Storage

**Files:**
- Modify: `script.js` (substitui o conteúdo, mantendo apenas a estrutura inicial)
- Modify: `tests.js`

- [ ] **Step 1: Reescrever cabeçalho de `script.js` com seção STORAGE**

Substituir todo o conteúdo de `script.js` por (versão inicial — funções serão adicionadas nas próximas tasks):

```js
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
```

- [ ] **Step 2: Adicionar testes em `tests.js`** (antes do `setTimeout(render, 0)`)

```js
  // === STORAGE ===
  test('storage: loadJSON retorna fallback quando chave não existe', () => {
    localStorage.removeItem('test-key-xyz');
    assertEq(loadJSON('test-key-xyz', []), []);
    assertEq(loadJSON('test-key-xyz', { a: 1 }), { a: 1 });
  });

  test('storage: saveJSON + loadJSON faz round-trip', () => {
    const data = { id: 'abc', items: [1, 2, 3] };
    saveJSON('test-key-xyz', data);
    assertEq(loadJSON('test-key-xyz', null), data);
    localStorage.removeItem('test-key-xyz');
  });

  test('storage: loadJSON retorna fallback quando JSON é inválido', () => {
    localStorage.setItem('test-key-xyz', '{lixo invalido');
    assertEq(loadJSON('test-key-xyz', 'fb'), 'fb');
    localStorage.removeItem('test-key-xyz');
  });
```

- [ ] **Step 3: Recarregar `tests.html`**

Esperado: 5 / 5 passam.

- [ ] **Step 4: Commit**

```bash
git add script.js tests.js
git commit -m "feat(storage): chaves de localStorage e helpers tipados"
```

---

## Task 3: Utilitários

**Files:**
- Modify: `script.js` (adicionar seção UTILS no fim)
- Modify: `tests.js`

- [ ] **Step 1: Adicionar seção UTILS no fim de `script.js`**

```js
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
```

- [ ] **Step 2: Adicionar testes em `tests.js`** (antes do render)

```js
  // === UTILS ===
  test('utils: createId retorna string única', () => {
    const a = createId();
    const b = createId();
    assertTrue(typeof a === 'string' && a.length > 5);
    assertTrue(a !== b);
  });

  test('utils: formatMoney formata em BRL', () => {
    const result = formatMoney(1234.5);
    assertTrue(result.includes('1.234,50'));
    assertTrue(result.includes('R$'));
  });

  test('utils: formatMoney trata zero e null', () => {
    assertTrue(formatMoney(0).includes('0,00'));
    assertTrue(formatMoney(null).includes('0,00'));
  });

  test('utils: escapeHtml escapa caracteres perigosos', () => {
    assertEq(escapeHtml('<script>'), '&lt;script&gt;');
    assertEq(escapeHtml('a & b'), 'a &amp; b');
    assertEq(escapeHtml(null), '');
  });
```

- [ ] **Step 3: Recarregar `tests.html`**

Esperado: 9 / 9 passam.

- [ ] **Step 4: Commit**

```bash
git add script.js tests.js
git commit -m "feat(utils): id, money, escape, copy, toast"
```

---

## Task 4: Seed inicial do catálogo

**Files:**
- Modify: `script.js` (adicionar seção SEED após STORAGE)
- Modify: `tests.js`

- [ ] **Step 1: Adicionar seção SEED em `script.js`**

```js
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
```

- [ ] **Step 2: Adicionar testes**

```js
  // === SEED ===
  test('seed: buildSeedData retorna 5 categorias com itens', () => {
    const seed = buildSeedData();
    assertTrue(seed.papers.length >= 2);
    assertTrue(seed.sizes.length === 3);
    assertTrue(seed.finishes.length === 3);
    assertTrue(seed.printingOptions.length === 4);
    assertEq(seed.dies, []);
  });

  test('seed: cada item tem id único', () => {
    const seed = buildSeedData();
    const allIds = [...seed.papers, ...seed.sizes, ...seed.finishes, ...seed.printingOptions]
      .map(x => x.id);
    assertEq(allIds.length, new Set(allIds).size);
  });

  test('seed: papers têm grammages com gsm e pricePerSheet', () => {
    const seed = buildSeedData();
    const kraft = seed.papers.find(p => p.name === 'Kraft');
    assertTrue(kraft.grammages.length === 2);
    assertEq(kraft.grammages[0].gsm, 80);
    assertTrue(kraft.grammages[0].pricePerSheet > 0);
  });
```

- [ ] **Step 3: Recarregar `tests.html`**

Esperado: 12 / 12 passam.

- [ ] **Step 4: Commit**

```bash
git add script.js tests.js
git commit -m "feat(seed): catálogo inicial com 2 papéis, 3 tamanhos, 3 acabamentos, 4 impressões"
```

---

## Task 5: Pricing — paperCost (TDD)

**Files:**
- Modify: `script.js` (adicionar seção PRICING após SEED)
- Modify: `tests.js`

- [ ] **Step 1: Escrever teste falhando primeiro**

Adicionar em `tests.js` antes do render:

```js
  // === PRICING ===
  test('pricing: calcPaperCost = pricePerSheet × sheetsPerBag × quantity', () => {
    const paper = { grammages: [{ gsm: 80, pricePerSheet: 0.50 }] };
    const size = { sheetsPerBag: 1 };
    assertClose(calcPaperCost(paper, 80, size, 100), 50.00);
  });

  test('pricing: calcPaperCost respeita sheetsPerBag > 1', () => {
    const paper = { grammages: [{ gsm: 120, pricePerSheet: 0.80 }] };
    const size = { sheetsPerBag: 2 };
    assertClose(calcPaperCost(paper, 120, size, 500), 800.00);
  });

  test('pricing: calcPaperCost lança quando gramatura não existe', () => {
    const paper = { grammages: [{ gsm: 80, pricePerSheet: 0.50 }] };
    let threw = false;
    try { calcPaperCost(paper, 999, { sheetsPerBag: 1 }, 1); } catch (e) { threw = true; }
    assertTrue(threw, 'esperava erro para gramatura inexistente');
  });
```

- [ ] **Step 2: Recarregar `tests.html` e confirmar 3 falhas**

Esperado: 3 testes vermelhos com erro "calcPaperCost is not defined".

- [ ] **Step 3: Implementar `calcPaperCost`**

Adicionar em `script.js`:

```js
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
```

- [ ] **Step 4: Recarregar `tests.html`**

Esperado: 15 / 15 passam.

- [ ] **Step 5: Commit**

```bash
git add script.js tests.js
git commit -m "feat(pricing): calcPaperCost"
```

---

## Task 6: Pricing — printingCost (TDD)

**Files:**
- Modify: `script.js`
- Modify: `tests.js`

- [ ] **Step 1: Escrever teste falhando**

```js
  test('pricing: calcPrintingCost = pricePerBag × quantity', () => {
    const printing = { pricePerBag: 0.85 };
    assertClose(calcPrintingCost(printing, 500), 425.00);
  });

  test('pricing: calcPrintingCost com zero quantity = 0', () => {
    assertClose(calcPrintingCost({ pricePerBag: 1 }, 0), 0);
  });
```

- [ ] **Step 2: Recarregar e confirmar falha**

Esperado: "calcPrintingCost is not defined".

- [ ] **Step 3: Implementar**

```js
function calcPrintingCost(printingOption, quantity) {
  return printingOption.pricePerBag * quantity;
}
```

- [ ] **Step 4: Recarregar — todos passam**

Esperado: 17 / 17.

- [ ] **Step 5: Commit**

```bash
git add script.js tests.js
git commit -m "feat(pricing): calcPrintingCost"
```

---

## Task 7: Pricing — finishCost com perBag e perM2 (TDD)

**Files:**
- Modify: `script.js`
- Modify: `tests.js`

- [ ] **Step 1: Escrever testes falhando**

```js
  test('pricing: calcFinishCost perBag = price × quantity', () => {
    const finish = { priceMode: 'perBag', price: 0.40 };
    assertClose(calcFinishCost(finish, { width: 24, height: 31 }, 500), 200.00);
  });

  test('pricing: calcFinishCost perM2 = price × área m² × quantity', () => {
    // 24cm × 31cm = 744cm² = 0.0744 m²
    const finish = { priceMode: 'perM2', price: 8.00 };
    const size = { width: 24, height: 31 };
    // 8 × 0.0744 × 500 = 297.60
    assertClose(calcFinishCost(finish, size, 500), 297.60);
  });

  test('pricing: calcFinishCost com price 0 = 0', () => {
    const finish = { priceMode: 'perBag', price: 0 };
    assertClose(calcFinishCost(finish, { width: 1, height: 1 }, 100), 0);
  });
```

- [ ] **Step 2: Recarregar — confirmar falha**

- [ ] **Step 3: Implementar**

```js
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
```

- [ ] **Step 4: Recarregar — 20 / 20**

- [ ] **Step 5: Commit**

```bash
git add script.js tests.js
git commit -m "feat(pricing): calcFinishCost (perBag e perM2)"
```

---

## Task 8: Pricing — dieCost com 4 cenários e vida útil (TDD)

**Files:**
- Modify: `script.js`
- Modify: `tests.js`

- [ ] **Step 1: Escrever testes falhando para todos os cenários**

```js
  test('pricing: dieCost ownership=company → custo 0', () => {
    const die = { ownership: 'company', manufactureCost: 800, usefulLife: 10000, batidasUsed: 0 };
    const r = calcDieCost(die, 'lead-1', 500);
    assertClose(r.cost, 0);
    assertEq(r.additionalDiesNeeded, 0);
  });

  test('pricing: dieCost ownership=client e leadId casa → custo 0', () => {
    const die = { ownership: 'client', clientLeadId: 'lead-1', manufactureCost: 800, usefulLife: 10000, batidasUsed: 0 };
    const r = calcDieCost(die, 'lead-1', 500);
    assertClose(r.cost, 0);
  });

  test('pricing: dieCost ownership=new → custo total da faca', () => {
    const die = { ownership: 'new', manufactureCost: 800, usefulLife: 10000, batidasUsed: 0 };
    const r = calcDieCost(die, 'lead-1', 500);
    assertClose(r.cost, 800);
    assertEq(r.additionalDiesNeeded, 0);
  });

  test('pricing: dieCost vida útil suficiente → sem faca extra', () => {
    const die = { ownership: 'company', manufactureCost: 800, usefulLife: 10000, batidasUsed: 5000 };
    const r = calcDieCost(die, 'lead-1', 4000);
    assertClose(r.cost, 0);
    assertEq(r.additionalDiesNeeded, 0);
  });

  test('pricing: dieCost vida útil esgotada → soma faca adicional', () => {
    // restam 500, pedido 1500 → faltam 1000 → 1 faca extra de 800
    const die = { ownership: 'company', manufactureCost: 800, usefulLife: 10000, batidasUsed: 9500 };
    const r = calcDieCost(die, 'lead-1', 1500);
    assertClose(r.cost, 800);
    assertEq(r.additionalDiesNeeded, 1);
  });

  test('pricing: dieCost faca nova com vida estourada soma a manufatura + extras', () => {
    // ownership=new (cobra a primeira) + pedido excede usefulLife → cobra mais 1
    const die = { ownership: 'new', manufactureCost: 800, usefulLife: 10000, batidasUsed: 0 };
    const r = calcDieCost(die, 'lead-1', 15000);
    // batidasNecessarias 15000 vs vidaRestante 10000 → faltam 5000 → 1 faca adicional
    assertClose(r.cost, 1600);
    assertEq(r.additionalDiesNeeded, 1);
  });
```

- [ ] **Step 2: Recarregar — 6 falhas**

- [ ] **Step 3: Implementar**

```js
function calcDieCost(die, leadId, quantity) {
  let cost = 0;
  let additionalDiesNeeded = 0;

  // Custo base da faca
  if (die.ownership === 'new') {
    cost += die.manufactureCost;
  }
  // company → 0 (já é da gráfica)
  // client matching → 0 (cliente já pagou em pedido anterior)
  // client não matching: filtrado no dropdown, defensivamente 0

  // Vida útil
  const remaining = Math.max(0, die.usefulLife - die.batidasUsed);
  if (quantity > remaining) {
    additionalDiesNeeded = Math.ceil((quantity - remaining) / die.usefulLife);
    cost += additionalDiesNeeded * die.manufactureCost;
  }

  return { cost, additionalDiesNeeded };
}
```

- [ ] **Step 4: Recarregar — 26 / 26**

- [ ] **Step 5: Commit**

```bash
git add script.js tests.js
git commit -m "feat(pricing): calcDieCost com 4 cenários e vida útil"
```

---

## Task 9: Pricing — manualAdjustment (TDD)

**Files:**
- Modify: `script.js`
- Modify: `tests.js`

- [ ] **Step 1: Escrever testes**

```js
  test('pricing: manualAdjustment none é no-op', () => {
    assertClose(applyManualAdjustment(6.37, { type: 'none', value: 0 }), 6.37);
  });

  test('pricing: manualAdjustment round arredonda pra múltiplo do value', () => {
    assertClose(applyManualAdjustment(6.37, { type: 'round', value: 0.10 }), 6.40);
    assertClose(applyManualAdjustment(6.37, { type: 'round', value: 0.50 }), 6.50);
    assertClose(applyManualAdjustment(6.37, { type: 'round', value: 1.00 }), 6.00);
  });

  test('pricing: manualAdjustment absolute substitui valor', () => {
    assertClose(applyManualAdjustment(6.37, { type: 'absolute', value: 5.00 }), 5.00);
  });

  test('pricing: manualAdjustment percent aplica markup adicional', () => {
    assertClose(applyManualAdjustment(10, { type: 'percent', value: 15 }), 11.50);
    assertClose(applyManualAdjustment(10, { type: 'percent', value: -10 }), 9.00);
  });

  test('pricing: manualAdjustment null/undefined é no-op', () => {
    assertClose(applyManualAdjustment(7.50, null), 7.50);
    assertClose(applyManualAdjustment(7.50, undefined), 7.50);
  });
```

- [ ] **Step 2: Recarregar — 5 falhas**

- [ ] **Step 3: Implementar**

```js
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
```

- [ ] **Step 4: Recarregar — 31 / 31**

- [ ] **Step 5: Commit**

```bash
git add script.js tests.js
git commit -m "feat(pricing): applyManualAdjustment (none/round/absolute/percent)"
```

---

## Task 10: Pricing — calculateQuote integrador (TDD)

**Files:**
- Modify: `script.js`
- Modify: `tests.js`

- [ ] **Step 1: Escrever testes do integrador**

```js
  test('pricing: calculateQuote agrega tudo num cenário simples', () => {
    const catalog = {
      papers: [{ id: 'p1', name: 'Kraft', grammages: [{ gsm: 80, pricePerSheet: 0.50 }] }],
      sizes: [{ id: 's1', name: 'Média 24×31', width: 24, height: 31, sheetsPerBag: 1 }],
      finishes: [{ id: 'f1', name: 'Laminação', priceMode: 'perM2', price: 8.00 }],
      printingOptions: [{ id: 'pr1', name: '2 cores', pricePerBag: 0.85 }],
      dies: [{ id: 'd1', name: 'Faca', ownership: 'company', manufactureCost: 800,
              usefulLife: 10000, batidasUsed: 0 }]
    };
    const quote = {
      leadId: 'lead-1',
      items: [{
        paperId: 'p1', gsm: 80, sizeId: 's1', dieId: 'd1',
        printingOptionId: 'pr1', finishIds: ['f1'], quantity: 500
      }],
      setupFee: 120,
      marginPct: 60,
      manualAdjustment: { type: 'none', value: 0 }
    };
    const result = calculateQuote(quote, catalog);
    // paper: 0.50 × 1 × 500 = 250
    // printing: 0.85 × 500 = 425
    // finish: 8 × 0.0744 × 500 = 297.60
    // die: 0 (company)
    // costTotal item: 972.60
    // costPerBag: 1.9452 + setup/qty 0.24 = 2.1852
    // sellPriceUnit: 2.1852 × 1.6 = 3.49632
    // sellPriceTotal: 3.49632 × 500 = 1748.16
    assertClose(result.items[0].breakdown.paper, 250);
    assertClose(result.items[0].breakdown.printing, 425);
    assertClose(result.items[0].breakdown.finishes, 297.60);
    assertClose(result.items[0].breakdown.dieAmortized, 0);
    assertClose(result.items[0].breakdown.costTotal, 972.60);
    assertClose(result.items[0].breakdown.sellPriceUnit, 3.4963, 0.001);
    assertClose(result.grandTotal, 1748.16, 0.05);
  });

  test('pricing: calculateQuote aplica round no ajuste manual', () => {
    const catalog = {
      papers: [{ id: 'p1', grammages: [{ gsm: 80, pricePerSheet: 1 }] }],
      sizes: [{ id: 's1', width: 10, height: 10, sheetsPerBag: 1 }],
      finishes: [],
      printingOptions: [{ id: 'pr1', pricePerBag: 1 }],
      dies: [{ id: 'd1', ownership: 'company', manufactureCost: 0, usefulLife: 10000, batidasUsed: 0 }]
    };
    const quote = {
      leadId: null,
      items: [{ paperId: 'p1', gsm: 80, sizeId: 's1', dieId: 'd1',
                printingOptionId: 'pr1', finishIds: [], quantity: 100 }],
      setupFee: 0, marginPct: 0,
      manualAdjustment: { type: 'round', value: 0.50 }
    };
    const result = calculateQuote(quote, catalog);
    // costTotal item = 100 + 100 = 200; costPerBag = 2.00; arredonda pra 2.00
    assertClose(result.items[0].breakdown.sellPriceUnit, 2.00);
  });

  test('pricing: calculateQuote com faca nova rateia no preço unitário', () => {
    const catalog = {
      papers: [{ id: 'p1', grammages: [{ gsm: 80, pricePerSheet: 0 }] }],
      sizes: [{ id: 's1', width: 10, height: 10, sheetsPerBag: 1 }],
      finishes: [],
      printingOptions: [{ id: 'pr1', pricePerBag: 0 }],
      dies: [{ id: 'd1', ownership: 'new', manufactureCost: 800, usefulLife: 10000, batidasUsed: 0 }]
    };
    const quote = {
      leadId: 'lead-1',
      items: [{ paperId: 'p1', gsm: 80, sizeId: 's1', dieId: 'd1',
                printingOptionId: 'pr1', finishIds: [], quantity: 500 }],
      setupFee: 0, marginPct: 0,
      manualAdjustment: { type: 'none', value: 0 }
    };
    const result = calculateQuote(quote, catalog);
    // 800 / 500 = 1.60 por sacola
    assertClose(result.items[0].breakdown.sellPriceUnit, 1.60);
  });
```

- [ ] **Step 2: Recarregar — 3 falhas**

- [ ] **Step 3: Implementar `calculateQuote`**

```js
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
    const setupShare = (quote.setupFee || 0);  // v1: 1 item, setup todo aqui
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
```

- [ ] **Step 4: Recarregar — 34 / 34**

- [ ] **Step 5: Commit**

```bash
git add script.js tests.js
git commit -m "feat(pricing): calculateQuote integrador com setup, margem e ajuste"
```

---

## Task 11: CSS — paleta, tipografia, reset

**Files:**
- Modify: `styles.css` (substituir conteúdo inteiro)

- [ ] **Step 1: Substituir `styles.css` pelo bloco base**

```css
:root {
  --bg: #fafaf9;
  --surface: #ffffff;
  --surface-2: #f4f4f3;
  --border: #e7e5e4;
  --text: #1c1917;
  --text-muted: #78716c;
  --brand: #c5372f;
  --brand-hover: #9f2c25;
  --brand-soft: rgba(197, 55, 47, 0.12);
  --success: #15803d;
  --warning: #b45309;
  --danger: #b91c1c;
  --radius-sm: 6px;
  --radius-md: 8px;
  --radius-lg: 12px;
  --shadow-card-hover: 0 1px 3px rgba(0, 0, 0, 0.05);
  --font-sans: 'Inter', system-ui, -apple-system, Segoe UI, sans-serif;
}

* { box-sizing: border-box; }

html, body {
  margin: 0;
  padding: 0;
  background: var(--bg);
  color: var(--text);
  font-family: var(--font-sans);
  font-size: 15px;
  line-height: 1.5;
}

body {
  font-feature-settings: 'cv11', 'ss01';
}

button, input, select, textarea {
  font: inherit;
  color: inherit;
}

button { cursor: pointer; }

a { color: var(--brand); text-decoration: none; }
a:hover { color: var(--brand-hover); }

h1, h2, h3, h4 {
  margin: 0;
  font-weight: 700;
  letter-spacing: -0.01em;
}
h1 { font-size: 1.75rem; }
h2 { font-size: 1.25rem; }
h3 { font-size: 1rem; font-weight: 600; }

.eyebrow {
  font-size: 0.75rem;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: var(--text-muted);
  font-weight: 500;
  margin: 0 0 4px 0;
}

.muted { color: var(--text-muted); }

.tabular-nums { font-variant-numeric: tabular-nums; }

/* === LAYOUT === */
.app-shell {
  display: grid;
  grid-template-columns: 220px 1fr;
  min-height: 100vh;
}

.sidebar {
  background: var(--surface);
  border-right: 1px solid var(--border);
  padding: 24px 16px;
  position: sticky;
  top: 0;
  height: 100vh;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.sidebar-brand {
  font-size: 1.1rem;
  font-weight: 800;
  color: var(--brand);
  padding: 0 12px 24px 12px;
  letter-spacing: -0.02em;
}

.nav-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 12px;
  border-radius: var(--radius-sm);
  color: var(--text);
  background: transparent;
  border: none;
  text-align: left;
  font-size: 0.92rem;
  font-weight: 500;
  position: relative;
  width: 100%;
}
.nav-item:hover { background: var(--surface-2); }
.nav-item.active {
  background: var(--surface-2);
  font-weight: 600;
}
.nav-item.active::before {
  content: "";
  position: absolute;
  left: 0; top: 8px; bottom: 8px;
  width: 3px; border-radius: 0 3px 3px 0;
  background: var(--brand);
}

.main {
  padding: 32px 40px;
  max-width: 1280px;
  width: 100%;
}

.view { display: none; }
.view.active { display: block; }

/* === RESPONSIVE === */
@media (max-width: 860px) {
  .app-shell { grid-template-columns: 1fr; }
  .sidebar {
    flex-direction: row;
    height: auto;
    position: relative;
    padding: 12px;
    overflow-x: auto;
  }
  .sidebar-brand { padding: 0 12px; flex-shrink: 0; }
  .nav-item.active::before { display: none; }
  .nav-item.active { box-shadow: inset 0 -2px 0 var(--brand); }
  .main { padding: 20px; }
}
```

- [ ] **Step 2: Validação manual**

Abrir `index.html` no browser. Esperado: layout quebrado/sem estilo (HTML ainda na versão antiga). Pular validação visual até task 14.

- [ ] **Step 3: Commit**

```bash
git add styles.css
git commit -m "style: paleta, tipografia, sidebar e layout base"
```

---

## Task 12: CSS — componentes (botões, inputs, cards, pills)

**Files:**
- Modify: `styles.css` (acrescentar ao final)

- [ ] **Step 1: Acrescentar componentes em `styles.css`**

```css
/* === COMPONENTS === */

/* Botões */
.btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  height: 38px;
  padding: 0 16px;
  border-radius: var(--radius-sm);
  border: 1px solid transparent;
  font-weight: 500;
  font-size: 0.9rem;
  transition: background 0.12s, border-color 0.12s;
}
.btn:disabled { opacity: 0.5; cursor: not-allowed; }

.btn-primary {
  background: var(--brand);
  color: white;
  border-color: var(--brand);
}
.btn-primary:hover:not(:disabled) { background: var(--brand-hover); border-color: var(--brand-hover); }

.btn-secondary {
  background: transparent;
  color: var(--text);
  border-color: var(--border);
}
.btn-secondary:hover:not(:disabled) { background: var(--surface-2); }

.btn-ghost {
  background: transparent;
  color: var(--text-muted);
  border-color: transparent;
  height: 32px;
  padding: 0 10px;
  font-size: 0.85rem;
}
.btn-ghost:hover { background: var(--surface-2); color: var(--text); }

.btn-danger {
  background: transparent;
  color: var(--danger);
  border-color: transparent;
}
.btn-danger:hover:not(:disabled) { background: rgba(185, 28, 28, 0.08); }

.btn-sm { height: 30px; padding: 0 10px; font-size: 0.85rem; }

.btn-block { width: 100%; }

/* Inputs */
.field {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.field label, .field-label {
  font-size: 0.78rem;
  font-weight: 500;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  color: var(--text-muted);
}

input[type="text"], input[type="number"], input[type="search"], input[type="tel"],
input[type="email"], select, textarea {
  height: 38px;
  padding: 0 12px;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius-sm);
  color: var(--text);
  outline: none;
  transition: border-color 0.12s, box-shadow 0.12s;
}
textarea {
  height: auto;
  padding: 10px 12px;
  resize: vertical;
}

input:focus, select:focus, textarea:focus {
  border-color: var(--brand);
  box-shadow: 0 0 0 4px var(--brand-soft);
}

select { appearance: none; padding-right: 32px;
  background-image: url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 12 12'><path d='M3 5l3 3 3-3' stroke='%2378716c' fill='none' stroke-width='1.5' stroke-linecap='round' stroke-linejoin='round'/></svg>");
  background-repeat: no-repeat;
  background-position: right 10px center;
}

input[type="checkbox"] { width: 16px; height: 16px; accent-color: var(--brand); }

/* Cards */
.card {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius-md);
  padding: 20px;
  transition: box-shadow 0.12s;
}
.card.interactive { cursor: pointer; }
.card.interactive:hover { box-shadow: var(--shadow-card-hover); }
.card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  margin-bottom: 12px;
}
.card-meta {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(160px, 1fr));
  gap: 6px 14px;
  font-size: 0.85rem;
  color: var(--text-muted);
}
.card-meta strong { color: var(--text); font-weight: 500; }

/* Pills */
.pill {
  display: inline-flex;
  align-items: center;
  padding: 3px 10px;
  border-radius: 999px;
  font-size: 0.7rem;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.04em;
}
.pill-novo      { background: #eff6ff; color: #1e40af; }
.pill-contatado { background: #fef9c3; color: #854d0e; }
.pill-respondeu { background: #fef9c3; color: #854d0e; }
.pill-orcamento { background: #dbeafe; color: #1e3a8a; }
.pill-reuniao   { background: #fef3c7; color: #92400e; }
.pill-fechado   { background: #dcfce7; color: var(--success); }
.pill-perdido   { background: var(--surface-2); color: var(--text-muted); }
.pill-draft     { background: var(--surface-2); color: var(--text-muted); }
.pill-sent      { background: #dbeafe; color: #1e3a8a; }
.pill-company   { background: var(--surface-2); color: var(--text); }
.pill-client    { background: #dbeafe; color: #1e3a8a; }
.pill-new       { background: #fef3c7; color: #92400e; }

/* Forms / Grids */
.form-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px;
}
.form-grid .span-2 { grid-column: span 2; }
.form-actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  margin-top: 8px;
}
@media (max-width: 560px) {
  .form-grid { grid-template-columns: 1fr; }
  .form-grid .span-2 { grid-column: span 1; }
}

/* Panels */
.panel {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius-md);
  padding: 24px;
}
.panel-heading { margin-bottom: 18px; }
.panel-heading h2 { margin-bottom: 4px; }
.panel-heading .muted { font-size: 0.9rem; }

.section-divider { height: 1px; background: var(--border); margin: 18px 0; }

/* Empty state */
.empty-state {
  text-align: center;
  padding: 48px 20px;
  color: var(--text-muted);
}
.empty-state .empty-icon {
  font-size: 2.5rem;
  margin-bottom: 8px;
  opacity: 0.6;
}
.empty-state h3 { margin-bottom: 6px; color: var(--text); }
.empty-state p { margin: 0 0 16px 0; font-size: 0.9rem; }

/* Toast */
.toast-host {
  position: fixed;
  bottom: 20px;
  right: 20px;
  display: flex;
  flex-direction: column;
  gap: 8px;
  z-index: 100;
}
.toast {
  background: var(--text);
  color: white;
  padding: 10px 16px;
  border-radius: var(--radius-sm);
  font-size: 0.88rem;
  animation: toast-in 0.2s ease-out;
}
@keyframes toast-in {
  from { transform: translateY(8px); opacity: 0; }
  to { transform: translateY(0); opacity: 1; }
}

/* Modal */
dialog {
  border: 1px solid var(--border);
  border-radius: var(--radius-lg);
  padding: 0;
  max-width: 600px;
  width: 90%;
  background: var(--surface);
  color: var(--text);
}
dialog::backdrop { background: rgba(28, 25, 23, 0.4); }
.modal-body { padding: 24px; }

/* Progress bar (faca) */
.progress {
  height: 6px;
  background: var(--surface-2);
  border-radius: 999px;
  overflow: hidden;
  margin: 6px 0;
}
.progress-fill { height: 100%; background: var(--success); transition: width 0.2s; }
.progress.warning .progress-fill { background: var(--warning); }
.progress.danger .progress-fill { background: var(--danger); }

/* Alerta inline */
.inline-alert {
  background: #fef3c7;
  color: #78350f;
  border-left: 3px solid var(--warning);
  padding: 10px 14px;
  border-radius: var(--radius-sm);
  font-size: 0.88rem;
  margin: 12px 0;
}
.inline-alert.danger { background: #fee2e2; color: #7f1d1d; border-left-color: var(--danger); }
```

- [ ] **Step 2: Commit**

```bash
git add styles.css
git commit -m "style: componentes (botões, inputs, cards, pills, modal, toast)"
```

---

## Task 13: CSS — layouts específicos das views

**Files:**
- Modify: `styles.css` (acrescentar ao final)

- [ ] **Step 1: Acrescentar layouts específicos**

```css
/* === LEADS VIEW === */
.summary-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 14px;
  margin-bottom: 24px;
}
.summary-tile {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius-md);
  padding: 16px 18px;
}
.summary-tile span { font-size: 0.78rem; color: var(--text-muted); text-transform: uppercase; letter-spacing: 0.04em; }
.summary-tile strong { display: block; font-size: 2rem; font-weight: 800; margin-top: 4px; }

.workspace-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 20px;
  align-items: start;
}
@media (max-width: 1080px) {
  .workspace-grid { grid-template-columns: 1fr; }
}

.lead-list { display: flex; flex-direction: column; gap: 12px; }
.lead-card { background: var(--surface); border: 1px solid var(--border); border-radius: var(--radius-md); padding: 16px 18px; }
.lead-card h3 { margin-bottom: 4px; }
.lead-quote-count { font-size: 0.8rem; color: var(--text-muted); }
.lead-actions { display: flex; gap: 6px; flex-wrap: wrap; margin-top: 12px; }

.search-box { display: flex; align-items: center; gap: 8px; }
.search-box input { flex: 1; min-width: 220px; }

/* === QUOTES VIEW === */
.quotes-layout {
  display: grid;
  grid-template-columns: 360px 1fr 300px;
  gap: 18px;
  align-items: start;
}
@media (max-width: 1280px) {
  .quotes-layout { grid-template-columns: 320px 1fr; }
  .quotes-side { grid-column: span 2; }
}
@media (max-width: 860px) {
  .quotes-layout { grid-template-columns: 1fr; }
  .quotes-side { grid-column: auto; }
}

.quote-list { display: flex; flex-direction: column; gap: 10px; max-height: 70vh; overflow-y: auto; }
.quote-list-card {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius-md);
  padding: 12px 14px;
  cursor: pointer;
  transition: border-color 0.12s, box-shadow 0.12s;
}
.quote-list-card:hover { box-shadow: var(--shadow-card-hover); }
.quote-list-card.selected { border-color: var(--brand); box-shadow: 0 0 0 3px var(--brand-soft); }
.quote-list-card .row { display: flex; justify-content: space-between; align-items: center; gap: 8px; }
.quote-list-card .total { font-weight: 700; font-variant-numeric: tabular-nums; }

.quotes-side {
  position: sticky;
  top: 24px;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius-md);
  padding: 20px;
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.quotes-side .total-display {
  font-size: 2rem;
  font-weight: 800;
  font-variant-numeric: tabular-nums;
}
.quotes-side .breakdown-row {
  display: flex;
  justify-content: space-between;
  font-size: 0.88rem;
  font-variant-numeric: tabular-nums;
}
.quotes-side .breakdown-row.total {
  font-weight: 700;
  font-size: 1rem;
  border-top: 1px solid var(--border);
  padding-top: 8px;
  margin-top: 4px;
}
details.breakdown { font-size: 0.88rem; }
details.breakdown summary { cursor: pointer; padding: 6px 0; color: var(--text-muted); user-select: none; }

/* === CATALOG VIEW === */
.subtabs {
  display: flex;
  gap: 4px;
  border-bottom: 1px solid var(--border);
  margin-bottom: 20px;
}
.subtab {
  background: transparent;
  border: none;
  padding: 10px 14px;
  font-weight: 500;
  color: var(--text-muted);
  border-bottom: 2px solid transparent;
  margin-bottom: -1px;
}
.subtab.active { color: var(--brand); border-bottom-color: var(--brand); font-weight: 600; }

.catalog-list { display: flex; flex-direction: column; gap: 10px; margin-top: 16px; }
.catalog-row {
  display: flex; justify-content: space-between; align-items: center; gap: 12px;
  background: var(--surface); border: 1px solid var(--border);
  border-radius: var(--radius-md); padding: 12px 16px;
}
.catalog-row .row-actions { display: flex; gap: 4px; }
.grammage-list {
  display: flex; flex-wrap: wrap; gap: 6px; margin-top: 6px;
}
.grammage-chip {
  display: inline-flex; align-items: center; gap: 4px;
  background: var(--surface-2); border-radius: 999px; padding: 3px 10px;
  font-size: 0.78rem; color: var(--text);
}
.grammage-chip button { background: none; border: none; color: var(--text-muted); padding: 0; cursor: pointer; }

/* Form inline pra novo item de catálogo */
.inline-form {
  background: var(--surface-2);
  border-radius: var(--radius-md);
  padding: 16px;
  border: 1px solid var(--border);
}
```

- [ ] **Step 2: Commit**

```bash
git add styles.css
git commit -m "style: layouts específicos (leads, quotes, catalog)"
```

---

## Task 14: HTML — substituir index.html pela nova estrutura

**Files:**
- Modify: `index.html` (substituir conteúdo inteiro)

- [ ] **Step 1: Substituir `index.html`**

```html
<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Fênix CRM</title>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap" rel="stylesheet">
  <link rel="stylesheet" href="styles.css">
</head>
<body>
  <div class="app-shell">
    <aside class="sidebar" aria-label="Navegação principal">
      <div class="sidebar-brand">FÊNIX</div>
      <button class="nav-item active" data-view="leadsView" type="button">Leads</button>
      <button class="nav-item" data-view="quotesView" type="button">Orçamentos</button>
      <button class="nav-item" data-view="catalogView" type="button">Catálogo</button>
    </aside>

    <main class="main">

      <!-- ========================================================== -->
      <!-- LEADS VIEW                                                  -->
      <!-- ========================================================== -->
      <section id="leadsView" class="view active">
        <header class="panel-heading">
          <p class="eyebrow">Gráfica Fênix</p>
          <h1>Leads</h1>
        </header>

        <section class="summary-grid" aria-label="Resumo dos leads">
          <article class="summary-tile"><span>Total</span><strong id="totalLeads" class="tabular-nums">0</strong></article>
          <article class="summary-tile"><span>Em conversa</span><strong id="activeLeads" class="tabular-nums">0</strong></article>
          <article class="summary-tile"><span>Fechados</span><strong id="wonLeads" class="tabular-nums">0</strong></article>
        </section>

        <div class="workspace-grid">
          <section class="panel">
            <div class="panel-heading">
              <h2>Novo lead</h2>
              <p class="muted">Cadastre lojas interessadas em sacolas de papel.</p>
            </div>
            <form id="leadForm" class="form-grid">
              <input type="hidden" id="leadId">
              <div class="field"><label>Nome da loja</label><input id="storeName" type="text" placeholder="Ex.: Bella Moda" required></div>
              <div class="field"><label>Segmento</label><input id="segment" type="text" placeholder="moda feminina"></div>
              <div class="field"><label>Cidade</label><input id="city" type="text"></div>
              <div class="field"><label>Instagram</label><input id="instagram" type="text" placeholder="@loja"></div>
              <div class="field"><label>WhatsApp</label><input id="whatsapp" type="tel"></div>
              <div class="field"><label>Responsável</label><input id="responsible" type="text"></div>
              <div class="field"><label>Status</label>
                <select id="status">
                  <option value="novo">Novo</option>
                  <option value="contatado">Contatado</option>
                  <option value="respondeu">Respondeu</option>
                  <option value="orcamento enviado">Orçamento enviado</option>
                  <option value="reuniao marcada">Reunião marcada</option>
                  <option value="fechado">Fechado</option>
                  <option value="perdido">Perdido</option>
                </select>
              </div>
              <div class="field"><label>Próxima ação</label><input id="nextAction" type="text"></div>
              <div class="field span-2"><label>Observações</label><textarea id="notes" rows="3"></textarea></div>
              <div class="form-actions span-2">
                <button class="btn btn-secondary" id="clearLeadForm" type="button">Limpar</button>
                <button class="btn btn-primary" type="submit">Salvar lead</button>
              </div>
            </form>
          </section>

          <section class="panel">
            <div class="panel-heading" style="display:flex;justify-content:space-between;align-items:flex-end;gap:14px">
              <div><h2>Pipeline</h2><p class="muted">Acompanhe seus contatos e próximos passos.</p></div>
              <label class="search-box"><span class="muted" style="font-size:0.85rem">Buscar</span>
                <input id="leadSearch" type="search" placeholder="Loja, cidade ou status">
              </label>
            </div>
            <div id="leadList" class="lead-list"></div>
          </section>
        </div>
      </section>

      <!-- ========================================================== -->
      <!-- QUOTES VIEW                                                 -->
      <!-- ========================================================== -->
      <section id="quotesView" class="view">
        <header class="panel-heading" style="display:flex;justify-content:space-between;align-items:flex-end">
          <div><p class="eyebrow">Gráfica Fênix</p><h1>Orçamentos</h1></div>
          <button class="btn btn-primary" id="newQuoteBtn" type="button">+ Novo orçamento</button>
        </header>

        <div class="quotes-layout">
          <section class="panel">
            <div class="panel-heading">
              <h2>Lista</h2>
              <label class="search-box"><input id="quoteSearch" type="search" placeholder="Cliente ou status"></label>
            </div>
            <div id="quoteList" class="quote-list"></div>
          </section>

          <section class="panel" id="quoteEditorPanel">
            <div id="quoteEditor"></div>
          </section>

          <aside class="quotes-side" id="quoteSidePanel" hidden>
            <div>
              <p class="eyebrow">Total</p>
              <div class="total-display tabular-nums" id="quoteGrandTotal">R$ 0,00</div>
              <p class="muted" id="quoteUnitDisplay" style="margin:0">—</p>
            </div>
            <details class="breakdown" open>
              <summary>Detalhamento</summary>
              <div id="quoteBreakdown"></div>
            </details>
            <div id="quoteAlerts"></div>
          </aside>
        </div>
      </section>

      <!-- ========================================================== -->
      <!-- CATALOG VIEW                                                -->
      <!-- ========================================================== -->
      <section id="catalogView" class="view">
        <header class="panel-heading">
          <p class="eyebrow">Gráfica Fênix</p>
          <h1>Catálogo</h1>
          <p class="muted">Tudo que entra no cálculo de um orçamento — papéis, tamanhos, acabamentos, opções de impressão e facas.</p>
        </header>

        <nav class="subtabs" role="tablist">
          <button class="subtab active" data-subtab="catPapers" type="button">Papéis</button>
          <button class="subtab" data-subtab="catSizes" type="button">Tamanhos</button>
          <button class="subtab" data-subtab="catFinishes" type="button">Acabamentos</button>
          <button class="subtab" data-subtab="catPrinting" type="button">Impressão</button>
          <button class="subtab" data-subtab="catDies" type="button">Facas</button>
        </nav>

        <section id="catPapers" class="subview active"><div id="papersHost"></div></section>
        <section id="catSizes" class="subview"><div id="sizesHost"></div></section>
        <section id="catFinishes" class="subview"><div id="finishesHost"></div></section>
        <section id="catPrinting" class="subview"><div id="printingHost"></div></section>
        <section id="catDies" class="subview"><div id="diesHost"></div></section>
      </section>

    </main>
  </div>

  <!-- Modal: mensagem comercial -->
  <dialog id="messageDialog">
    <form method="dialog" class="modal-body">
      <div class="panel-heading">
        <h2>Mensagem comercial</h2>
        <p class="muted">Texto curto, humanizado e pronto para WhatsApp.</p>
      </div>
      <textarea id="generatedMessage" rows="7" readonly></textarea>
      <div class="form-actions">
        <button class="btn btn-secondary" value="cancel">Fechar</button>
        <button class="btn btn-primary" id="copyMessageBtn" value="default" type="button">Copiar mensagem</button>
      </div>
    </form>
  </dialog>

  <!-- Modal: preview do orçamento -->
  <dialog id="quotePreviewDialog">
    <form method="dialog" class="modal-body" id="quotePreviewBody">
      <!-- preenchido via JS -->
    </form>
  </dialog>

  <script src="script.js"></script>
</body>
</html>
```

- [ ] **Step 2: Acrescentar CSS para subview** (em `styles.css`)

```css
.subview { display: none; }
.subview.active { display: block; }
```

- [ ] **Step 3: Validação manual**

Abrir `index.html`. Esperado: sidebar à esquerda com 3 itens, view "Leads" visível mas sem dados (script.js ainda não tem renderLeads). As outras views ficam ocultas. Sem erros de console.

- [ ] **Step 4: Commit**

```bash
git add index.html styles.css
git commit -m "feat(html): app shell com sidebar e 3 views"
```

---

## Task 15: Navegação entre views e sub-tabs do catálogo

**Files:**
- Modify: `script.js` (adicionar seção UI / NAVIGATION antes de UTILS)

- [ ] **Step 1: Adicionar seção UI**

```js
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
```

- [ ] **Step 2: Adicionar no fim de `script.js` o bootstrap inicial**

```js
// ============================================================
// === BOOTSTRAP ===
// ============================================================
document.addEventListener('DOMContentLoaded', () => {
  seedIfEmpty();
  bindNavigation();
  // demais binds entram conforme tasks 16-27
});
```

- [ ] **Step 3: Validação manual**

Abrir `index.html`. Clicar nos 3 itens da sidebar — view alterna. Em "Catálogo", clicar nas sub-tabs — sub-views alternam.

- [ ] **Step 4: Commit**

```bash
git add script.js
git commit -m "feat(ui): navegação entre views e subtabs"
```

---

## Task 16: Refatorar Leads (CRUD existente para a nova UI)

**Files:**
- Modify: `script.js` (adicionar seção LEADS antes de PRICING)

- [ ] **Step 1: Adicionar seção LEADS**

```js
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
    renderQuoteEditor(); // dropdown de leads no editor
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
```

- [ ] **Step 2: Stubs temporários para evitar erros**

Adicionar **logo abaixo da abertura da seção LEADS** (antes de `STATUS_LABELS`):

```js
// Stubs temporários — substituídos nas tasks 22-23 (REMOVER ao implementar QUOTES)
function renderQuotes() {}
function renderQuoteEditor() {}
function newQuoteForLead(_leadId) {}
```

> **Nota crítica:** function declarations sofrem hoisting; se você só adicionar a versão real depois, a última declaração no arquivo vence. Tasks 22 e 23 começam removendo estes stubs.

- [ ] **Step 3: Atualizar bootstrap**

Substituir o handler `DOMContentLoaded` por:

```js
document.addEventListener('DOMContentLoaded', () => {
  seedIfEmpty();
  bindNavigation();
  bindLeads();
  renderLeads();
});
```

- [ ] **Step 4: Validação manual**

Abrir `index.html`. Cadastrar um lead. Validar:
- Lead aparece na lista com 0 orçamento(s)
- Editar funciona, exclusão pede confirmação
- Botão "Mensagem" abre modal com texto, botão "Copiar mensagem" copia
- "+ Orçamento" leva pra view Orçamentos (sem editor preenchido ainda — esperado)
- Recarregar mantém o lead

- [ ] **Step 5: Commit**

```bash
git add script.js
git commit -m "feat(leads): refatora CRUD pro novo layout, adiciona contador de orçamentos"
```

---

## Task 17: Catálogo — Papéis CRUD

**Files:**
- Modify: `script.js` (adicionar seção CATALOG entre LEADS e PRICING; iniciar com Papers)

- [ ] **Step 1: Adicionar abertura da seção CATALOG**

Antes da seção PRICING:

```js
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

function countQuoteUsage(field, id) {
  const quotes = loadJSON(STORAGE_KEYS.quotes, []);
  return quotes.filter(q => q.items.some(item => {
    if (field === 'finishId') return (item.finishIds || []).includes(id);
    return item[field] === id;
  })).length;
}
```

- [ ] **Step 2: Atualizar bootstrap**

Substituir handler `DOMContentLoaded`:

```js
document.addEventListener('DOMContentLoaded', () => {
  seedIfEmpty();
  loadCatalog();
  bindNavigation();
  bindLeads();
  bindPapers();
  renderLeads();
  renderPapers();
});
```

- [ ] **Step 3: Validação manual**

Abrir `index.html` → Catálogo → Papéis. Esperado:
- Vê 2 papéis seed (Kraft com 2 gramaturas, Couché com 1)
- Adicionar novo papel funciona
- Adicionar gramatura extra a um papel funciona
- Remover gramatura (×) funciona
- Excluir papel funciona

- [ ] **Step 4: Commit**

```bash
git add script.js
git commit -m "feat(catalog): CRUD de papéis com gramaturas"
```

---

## Task 18: Catálogo — Tamanhos CRUD

**Files:**
- Modify: `script.js`

- [ ] **Step 1: Adicionar funções para tamanhos** (depois das funções de papers)

```js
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
```

- [ ] **Step 2: Atualizar bootstrap**

```js
document.addEventListener('DOMContentLoaded', () => {
  seedIfEmpty();
  loadCatalog();
  bindNavigation();
  bindLeads();
  bindPapers(); bindSizes();
  renderLeads();
  renderPapers(); renderSizes();
});
```

- [ ] **Step 3: Validação manual**

Catálogo → Tamanhos. Vê 3 tamanhos seed; adicionar/excluir funciona.

- [ ] **Step 4: Commit**

```bash
git add script.js
git commit -m "feat(catalog): CRUD de tamanhos"
```

---

## Task 19: Catálogo — Acabamentos CRUD

**Files:**
- Modify: `script.js`

- [ ] **Step 1: Adicionar funções**

```js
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
```

- [ ] **Step 2: Atualizar bootstrap**

Acrescentar `bindFinishes(); renderFinishes();` na lista.

- [ ] **Step 3: Validação manual**

Vê 3 acabamentos seed (Sem acabamento, Laminação fosca perM2, Alça de fita perBag). Adicionar/excluir funciona.

- [ ] **Step 4: Commit**

```bash
git add script.js
git commit -m "feat(catalog): CRUD de acabamentos com modo perBag/perM2"
```

---

## Task 20: Catálogo — Opções de impressão CRUD

**Files:**
- Modify: `script.js`

- [ ] **Step 1: Adicionar funções**

```js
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
```

- [ ] **Step 2: Atualizar bootstrap** com `bindPrintingOptions(); renderPrintingOptions();`

- [ ] **Step 3: Validação manual**

Vê 4 opções seed. Adicionar/excluir funciona.

- [ ] **Step 4: Commit**

```bash
git add script.js
git commit -m "feat(catalog): CRUD de opções de impressão"
```

---

## Task 21: Catálogo — Facas com vida útil e ownership

**Files:**
- Modify: `script.js`

- [ ] **Step 1: Adicionar funções de facas**

```js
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
```

- [ ] **Step 2: Atualizar bootstrap** com `bindDies(); renderDies();`

- [ ] **Step 3: Validação manual**

Catálogo → Facas. Esperado:
- Lista vazia (seed não traz facas)
- Cadastrar faca "company" funciona
- Cadastrar com ownership "client" mostra dropdown de cliente
- Barra de progresso aparece com cor verde por padrão
- Setar batidas próximas do limite — barra fica amarela/vermelha

- [ ] **Step 4: Commit**

```bash
git add script.js
git commit -m "feat(catalog): CRUD de facas com ownership e barra de vida útil"
```

---

## Task 22: Quotes — lista lateral + estado vazio

**Files:**
- Modify: `script.js` (adicionar seção QUOTES antes de UI)

- [ ] **Step 1: Remover os stubs `renderQuotes` e `newQuoteForLead`**

Procurar no `script.js` o bloco adicionado na Task 16 Step 2 e **deletar apenas estas duas linhas** (manter `renderQuoteEditor` por enquanto — será removido na Task 23):

```js
function renderQuotes() {}
function newQuoteForLead(_leadId) {}
```

- [ ] **Step 2: Adicionar seção QUOTES**

Inserir entre as seções LEADS e PRICING:

```js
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

function bindQuotes() {
  loadQuotes();
  document.getElementById('newQuoteBtn').addEventListener('click', () => newQuoteForLead(null));
  document.getElementById('quoteSearch').addEventListener('input', renderQuotes);
  document.getElementById('quoteList').addEventListener('click', e => {
    const card = e.target.closest('.quote-list-card');
    if (card) selectQuote(card.dataset.id);
  });
}
```

- [ ] **Step 3: Atualizar bootstrap**

```js
document.addEventListener('DOMContentLoaded', () => {
  seedIfEmpty();
  loadCatalog();
  bindNavigation();
  bindLeads();
  bindPapers(); bindSizes(); bindFinishes(); bindPrintingOptions(); bindDies();
  bindQuotes();
  renderLeads();
  renderPapers(); renderSizes(); renderFinishes(); renderPrintingOptions(); renderDies();
  renderQuotes();
});
```

- [ ] **Step 4: Validação manual**

Vista Orçamentos. Lista vazia com empty state. "+ Novo orçamento" cria item na lista (editor ainda não preenche — task 23).

- [ ] **Step 5: Commit**

```bash
git add script.js
git commit -m "feat(quotes): lista lateral com seleção e novo orçamento"
```

---

## Task 23: Quotes — editor (form completo do produto)

**Files:**
- Modify: `script.js`

- [ ] **Step 1: Remover o stub `renderQuoteEditor`**

Procurar e deletar a linha do stub que sobrou da Task 16:

```js
function renderQuoteEditor() {}
```

- [ ] **Step 2: Adicionar `renderQuoteEditor` real após `selectQuote` na seção QUOTES**

```js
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
    // Atualização especial: trocar paper repõe gramaturas; trocar size filtra facas; trocar lead reabre filtro
    const target = e.target;
    if (target.id === 'qPaper' || target.id === 'qSize' || target.id === 'qLead') {
      // Persiste mudança e re-renderiza editor pra atualizar dropdowns dependentes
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

// Stubs preenchidos nas próximas tasks
function recalcQuote() {}
function copyCurrentQuote() {}
function toggleCurrentQuoteStatus() {}
```

- [ ] **Step 3: Validação manual**

- "+ Novo orçamento" → editor preenche com seed e default 500 sacolas
- Trocar papel → gramaturas atualizam
- Trocar tamanho → faca dropdown filtra
- Vincular lead → campo "Cliente" some
- Salvar rascunho → toast aparece, persiste após F5

> **Atenção:** os stubs `function recalcQuote() {}`, `function copyCurrentQuote() {}` e `function toggleCurrentQuoteStatus() {}` adicionados nesta task **devem ser removidos** nas tasks 24-25 antes de adicionar a versão real (function declarations sofrem hoisting).

- [ ] **Step 4: Commit**

```bash
git add script.js
git commit -m "feat(quotes): editor completo com lead, produto, margem e ajuste"
```

---

## Task 24: Quotes — recálculo ao vivo + painel de detalhamento

**Files:**
- Modify: `script.js`

- [ ] **Step 1: Remover o stub `recalcQuote() {}`** adicionado na Task 23 e adicionar a versão real no mesmo lugar

```js
function recalcQuote() {
  const quote = readQuoteFromForm(false);
  if (!quote) return;
  const result = calculateQuote(quote, catalog);
  quote.grandTotal = result.grandTotal;
  // não persistimos no save aqui — só ao "Salvar rascunho"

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
```

- [ ] **Step 2: Validação manual**

- Editor com orçamento seed (500 sacolas, Kraft 80g, 24×31, 2 cores) → painel direito mostra total e detalhamento
- Mudar quantidade pra 1000 → total recalcula instantaneamente
- Margem 0% e setup 0 → custo == venda
- Margem -100% → preço fica vermelho com alerta
- Trocar tamanho pra 32×40 → laminação fosca custa mais

- [ ] **Step 3: Commit**

```bash
git add script.js
git commit -m "feat(quotes): recálculo ao vivo com breakdown e alertas"
```

---

## Task 25: Quotes — marcar como enviado + atualizar batidasUsed + lead status

**Files:**
- Modify: `script.js`

- [ ] **Step 1: Remover os stubs `function copyCurrentQuote() {}` e `function toggleCurrentQuoteStatus() {}`** adicionados na Task 23 e adicionar as versões reais no mesmo lugar

```js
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
  // congela breakdown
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
  // Atualiza batidasUsed em facas usadas
  for (const item of quote.items) {
    if (!item.dieId) continue;
    const die = catalog.dies.find(d => d.id === item.dieId);
    if (!die) continue;
    die.batidasUsed = Math.max(0, die.batidasUsed + sign * item.quantity);
  }
  saveCatalogKey('dies');

  // Atualiza status do lead pra "orcamento enviado" (apenas ao enviar; não reverte)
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

  // Atualiza status do lead também ao copiar (igual ao spec)
  if (quote.leadId) {
    const lead = leads.find(l => l.id === quote.leadId);
    if (lead && ['novo', 'contatado', 'respondeu'].includes(lead.status)) {
      lead.status = 'orcamento enviado';
      saveLeads();
      renderLeads();
    }
  }
}
```

- [ ] **Step 2: Validação manual**

- Cadastrar uma faca "company" com 0 batidas usadas (vida útil 10000)
- Criar orçamento de 500 sacolas usando essa faca
- Marcar como enviado → catálogo de facas mostra 500/10000 (5%)
- Voltar pra rascunho → volta a 0/10000
- Lead vinculado vai pra "orçamento enviado"
- Copiar resumo cola texto formatado no clipboard

- [ ] **Step 3: Commit**

```bash
git add script.js
git commit -m "feat(quotes): toggle status com efeitos colaterais (batidas, lead status)"
```

---

## Task 26: Quotes — preview modal de envio

**Files:**
- Modify: `script.js`

- [ ] **Step 1: Acrescentar botão "Preview" e implementar modal**

Substituir a linha do botão `qCopy` no `renderQuoteEditor` por:

```html
        <button class="btn btn-secondary" type="button" id="qPreview">Preview</button>
        <button class="btn btn-secondary" type="button" id="qCopy">Copiar resumo</button>
```

E em `bindQuoteEditor`, acrescentar bind:

```js
  document.getElementById('qPreview').addEventListener('click', openQuotePreview);
```

Adicionar a função `openQuotePreview` no fim da seção QUOTES:

```js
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
```

- [ ] **Step 2: Validação manual**

Editor → Preview abre modal com tabela formatada, validade 7 dias. Imprimir abre dialog de impressão. Copiar texto cola resumo.

- [ ] **Step 3: Commit**

```bash
git add script.js
git commit -m "feat(quotes): preview modal com layout de envio + imprimir"
```

---

## Task 27: Empty states e revisão de integração

**Files:**
- Modify: `script.js`
- Modify: `styles.css`

- [ ] **Step 1: Garantir que renderQuoteEditor é chamado no bootstrap**

No bootstrap, atualizar para:

```js
document.addEventListener('DOMContentLoaded', () => {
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
```

- [ ] **Step 2: Acrescentar print stylesheet em `styles.css`**

```css
@media print {
  .sidebar, .nav-item, .form-actions, .btn { display: none !important; }
  .app-shell { display: block; }
  .main { padding: 0; }
  dialog { border: none; max-width: 100%; }
  dialog::backdrop { display: none; }
}
```

- [ ] **Step 3: Validação manual de fluxo end-to-end**

1. Limpar localStorage (DevTools → Application → Clear site data)
2. Recarregar → seed roda, leads vazio, catálogo populado
3. Cadastrar 1 lead "Bella Moda"
4. Cadastrar 1 faca "Faca Bella Moda" tamanho Média 24×31, custo 800, vida 10000, ownership = client (Bella Moda)
5. Em Leads: clicar "+ Orçamento" no card da Bella Moda
6. Editor abre, lead pré-selecionado, faca aparece no dropdown
7. Marcar como enviado → faca em catálogo agora 500/10000, status do lead "Orçamento enviado"
8. Cadastrar 2º lead "Outra Loja"
9. Criar orçamento avulso (sem lead) → faca da Bella Moda NÃO aparece no dropdown (filtro)
10. Voltar ao orçamento da Bella Moda → marcar como rascunho → faca volta a 0/10000

- [ ] **Step 4: Commit**

```bash
git add script.js styles.css
git commit -m "feat: revisão de integração e print styles"
```

---

## Task 28: Validação manual completa (checklist do spec)

**Files:** Nenhum.

- [ ] **Step 1: Rodar testes automatizados**

Abrir `tests.html`. Esperado: barra verde "34 / 34 testes passaram".

- [ ] **Step 2: Percorrer critérios de aceitação do spec**

Validar cada item da Seção 7 do spec:
- [ ] Três abas funcionais
- [ ] CRUD completo das 5 tabelas
- [ ] Cálculo correto (papel + impressão + acabamento + faca + setup + margem + ajuste)
- [ ] Faca cobre 4 cenários
- [ ] Orçamentos persistentes
- [ ] Vínculo lead ↔ orçamento
- [ ] Status do lead atualiza
- [ ] Direção visual B (sidebar, paleta, tipografia)
- [ ] Empty states em catálogo vazio
- [ ] Barra de vida útil colorida por threshold
- [ ] Mobile responsivo (testar em viewport 375px)

- [ ] **Step 3: Casos da Seção 6 do spec**

- [ ] Catálogo vazio: limpar localStorage, app abre sem quebrar (mas seeda)
- [ ] Cálculo determinístico: mesma config repetida dá mesmo total
- [ ] Faca nova R$ 800 / 500 unidades = R$ 1,60/un
- [ ] Vida útil 9.500/10.000 + 1.000 → soma 1× R$ manufactureCost
- [ ] Faca da Loja A não aparece pra Loja B
- [ ] Status do lead muda ao copiar
- [ ] F5 mantém todos os dados
- [ ] Excluir item de catálogo usado pede confirmação e preserva snapshot
- [ ] Margem negativa permitida com alerta visual

- [ ] **Step 4: Commit final + tag**

```bash
git add -A
git commit -m "docs: validação manual completa concluída" --allow-empty
git tag v1.0.0
```

---

## Decisões pendentes (não bloqueiam v1)

Caso alguma valide falhe ou apareça desejo de mudança durante uso real, registrar como issue/spec novo:

- Cobertura de impressão (ignorada na v1, preço é fixo por sacola)
- Settings global pra margem default (atualmente 60% hardcoded em `emptyQuote`)
- Histórico de mudança de status de orçamento
- Múltiplos itens no mesmo orçamento (estrutura preparada)
- Dark mode + atalhos de teclado
