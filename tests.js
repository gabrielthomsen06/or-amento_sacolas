(function () {
  const results = [];

  function test(name, fn) {
    try {
      fn();
      results.push({ name, pass: true });
    } catch (e) {
      results.push({ name, pass: false, error: (e && e.message) || String(e) });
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

  test('pricing: calcPrintingCost = pricePerBag × quantity', () => {
    const printing = { pricePerBag: 0.85 };
    assertClose(calcPrintingCost(printing, 500), 425.00);
  });

  test('pricing: calcPrintingCost com zero quantity = 0', () => {
    assertClose(calcPrintingCost({ pricePerBag: 1 }, 0), 0);
  });

  test('pricing: calcFinishCost perBag = price × quantity', () => {
    const finish = { priceMode: 'perBag', price: 0.40 };
    assertClose(calcFinishCost(finish, { width: 24, height: 31 }, 500), 200.00);
  });

  test('pricing: calcFinishCost perM2 = price × área m² × quantity', () => {
    const finish = { priceMode: 'perM2', price: 8.00 };
    const size = { width: 24, height: 31 };
    assertClose(calcFinishCost(finish, size, 500), 297.60);
  });

  test('pricing: calcFinishCost com price 0 = 0', () => {
    const finish = { priceMode: 'perBag', price: 0 };
    assertClose(calcFinishCost(finish, { width: 1, height: 1 }, 100), 0);
  });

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
    const die = { ownership: 'company', manufactureCost: 800, usefulLife: 10000, batidasUsed: 9500 };
    const r = calcDieCost(die, 'lead-1', 1500);
    assertClose(r.cost, 800);
    assertEq(r.additionalDiesNeeded, 1);
  });

  test('pricing: dieCost faca nova com vida estourada soma a manufatura + extras', () => {
    const die = { ownership: 'new', manufactureCost: 800, usefulLife: 10000, batidasUsed: 0 };
    const r = calcDieCost(die, 'lead-1', 15000);
    assertClose(r.cost, 1600);
    assertEq(r.additionalDiesNeeded, 1);
  });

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
    assertClose(result.items[0].breakdown.sellPriceUnit, 1.60);
  });

  // Render no fim do tick
  setTimeout(render, 0);
})();
