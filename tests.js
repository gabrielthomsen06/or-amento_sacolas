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

  // Render no fim do tick
  setTimeout(render, 0);
})();
