# Fênix CRM — Sistema de Orçamento de Sacolas

**Data:** 2026-05-07
**Status:** Aprovado para implementação
**Stack:** HTML/CSS/JS estático (sem build), localStorage, deploy na Vercel

## Contexto

A Gráfica Fênix faz sacolas de papel personalizadas. O CRM atual (`index.html`, `script.js`, `styles.css`) tem leads e uma calculadora de orçamento simplista — apenas tamanho, número de cores e acabamento, com valores fixos no código.

A precificação real envolve mais variáveis:
- Tipos de papel × gramaturas (Kraft 80/120g, Couché 150g, etc.)
- Tamanhos de sacola com área específica
- Acabamentos diversos (laminação fosca, brilho, hot stamping, alça de fita)
- **Faca (die-cut)**: ferramenta de corte com custo de fabricação alto, vida útil em "batidas", pode ser propriedade da gráfica, do cliente, ou nova; rateia o custo na quantidade pedida — quanto maior o pedido, menor o impacto unitário.

O método de precificação ainda não está totalmente definido pela gráfica, então **o sistema precisa ser flexível**: tudo configurável via UI, sem mexer no código.

## Objetivos

1. Substituir a calculadora descartável por um sistema com catálogos editáveis e orçamentos persistentes
2. Vincular orçamentos a leads do CRM (fechar o ciclo lead → orçamento → fechamento)
3. Modelar facas com seus 4 cenários reais (nova / cliente / gráfica / vida útil esgotada)
4. Modernizar a interface para uso diário (Direção visual B — Modern operational SaaS)
5. Manter deploy estático trivial (Vercel sem configuração)

## Não-objetivos (escopo fora desta entrega)

- Múltiplos itens diferentes no mesmo orçamento (estrutura preparada, UI fica em v2)
- Margens diferentes por categoria (apenas markup % global)
- Geração de PDF (apenas resumo de texto pra copiar)
- Backend / sincronização entre dispositivos (continua localStorage)
- Dark mode e atalhos de teclado (deixados pra v2)
- Autenticação / multi-usuário

---

## 1. Modelo de dados (localStorage)

Cinco "tabelas" de catálogo + tabela de orçamentos. Mantém a tabela `leads` existente.

### `catalog.papers`

```js
{
  id: string,
  name: string,                              // "Kraft", "Couché", "Reciclato"
  grammages: [
    { gsm: number, pricePerSheet: number }   // gramatura em g/m², preço por folha em R$
  ]
}
```

Justificativa: um papel = um nome + N gramaturas. Permite agrupar no dropdown ("Kraft 80g / Kraft 120g") sem duplicar cadastro.

### `catalog.sizes`

```js
{
  id: string,
  name: string,                  // "Média 24x31"
  width: number,                 // cm
  height: number,                // cm
  gusset: number,                // sanfona, em cm (informativo)
  sheetsPerBag: number           // padrão 1; 2+ para tamanhos grandes/caixas
}
```

Usado para: cálculo da área de impressão (m² para acabamentos `perM2`) e cálculo do custo de papel (`pricePerSheet × sheetsPerBag`).

### `catalog.finishes`

```js
{
  id: string,
  name: string,                                    // "Laminação fosca"
  priceMode: "perBag" | "perM2",
  price: number                                    // R$ por unidade ou por m²
}
```

Dois modos de cobrança refletem realidade: laminação cobra-se por área impressa, alça/cordão por unidade.

### `catalog.printingOptions`

```js
{
  id: string,
  name: string,                  // "1 cor", "2 cores", "4 cores", "Colorida digital"
  pricePerBag: number            // R$ por sacola
}
```

Mantido editável (em vez de hardcoded) para a gráfica ajustar tabela de cores conforme o método de precificação que vier a definir.

### `catalog.dies` (facas)

```js
{
  id: string,
  name: string,                                    // "Faca sacola média Bella Moda"
  sizeId: string,                                  // referência a catalog.sizes
  manufactureCost: number,                         // R$ para fabricar a faca
  usefulLife: number,                              // batidas que aguenta
  batidasUsed: number,                             // contador acumulado (incrementa quando orçamento marcado como "enviado/produzido")
  ownership: "company" | "client" | "new",
  clientLeadId: string | null                      // se ownership === "client"
}
```

Cobre os 4 cenários:
- **`ownership: "new"`**: cliente está bancando uma faca nova. Custo total entra rateado no orçamento atual. Após fechar, vira `client` (vinculada ao lead) ou `company` (gráfica reutiliza).
- **`ownership: "client"` + `clientLeadId === leadAtual`**: cliente recorrente já tem a faca paga. Custo da faca neste orçamento = 0.
- **`ownership: "company"`**: faca padrão da gráfica. Custo = 0 (futuro: pequeno valor de desgaste configurável).
- **Vida útil**: se `batidasUsed + quantidadeNova > usefulLife`, alerta na UI quantas facas adicionais o pedido vai consumir e soma esse custo.

Filtro no dropdown de seleção: facas com `ownership === "client"` e `clientLeadId !== leadAtual` ficam ocultas.

### `quotes`

```js
{
  id: string,
  createdAt: ISOstring,
  leadId: string | null,                           // null = orçamento avulso
  client: string,                                  // snapshot do nome (caso lead seja deletado)
  items: [{
    paperId: string,
    gsm: number,
    sizeId: string,
    dieId: string,
    printingOptionId: string,
    finishIds: string[],
    quantity: number,
    breakdown: {                                   // resultado do cálculo, persistido pra histórico fiel
      paper: number,
      printing: number,
      finishes: number,
      dieAmortized: number,
      setup: number,
      costTotal: number,
      marginPct: number,
      sellPriceUnit: number,
      sellPriceTotal: number
    }
  }],
  setupFee: number,                                // arte/setup, aplicado 1× no orçamento (não por item)
  marginPct: number,                               // markup global aplicado ao custo
  manualAdjustment: {
    type: "none" | "round" | "absolute" | "percent",
    value: number
  },
  grandTotal: number,
  status: "draft" | "sent"
}
```

`items` é array com 1 elemento na v1, mas a estrutura está pronta para múltiplos itens em v2 sem migração.

`breakdown` é persistido (não recalculado) porque preços do catálogo podem mudar; o orçamento histórico precisa refletir o que foi enviado ao cliente.

### Seed inicial (primeiro acesso)

Detecta `localStorage` vazio e popula:
- 2 papéis: Kraft (80g, 120g), Couché (150g)
- 3 tamanhos: Pequena 18×22, Média 24×31, Grande 32×40
- 3 acabamentos: Sem acabamento, Laminação fosca (perM2), Alça de fita (perBag)
- 4 opções de impressão: 1 cor, 2 cores, 4 cores, Colorida digital
- 0 facas (cadastra-se conforme uso)

Tudo editável/excluível.

### Migração

Não há dados de orçamento prévios pra migrar (a calculadora atual é descartável). Leads existentes ficam intactos — mesma chave `fenix-crm-leads`. Novas chaves: `fenix-catalog-papers`, `fenix-catalog-sizes`, `fenix-catalog-finishes`, `fenix-catalog-printing`, `fenix-catalog-dies`, `fenix-quotes`.

---

## 2. Estrutura de telas

### Navegação principal

Sidebar lateral fixa à esquerda (substitui as abas no topo):

```
┌──────────┬───────────────────────────────────┐
│  FÊNIX   │                                   │
│          │                                   │
│ ▸ Leads  │         conteúdo da aba           │
│ ▸ Orçam. │                                   │
│ ▸ Catál. │                                   │
│          │                                   │
└──────────┴───────────────────────────────────┘
```

### Aba 1 — Leads (existente, ajustes)

Mantém form e lista. Ajustes:
- Cada lead-card mostra contador "X orçamentos"
- Cada lead-card ganha botão **+ Novo orçamento** que navega pra aba Orçamentos com lead pré-selecionado
- Ao copiar resumo de orçamento ou marcar orçamento como "enviado", status do lead atualiza pra "orçamento enviado" automaticamente

### Aba 2 — Orçamentos (nova)

Layout em duas colunas:

**Coluna esquerda — lista de orçamentos:**
- Botão "+ Novo orçamento" no topo
- Cards: cliente, data, total, badge de status (rascunho/enviado)
- Busca por cliente ou status
- Clique abre o orçamento na coluna direita

**Coluna direita — editor:**
- **Lead vinculado**: dropdown dos leads + opção "Avulso (digitar nome)"
- **Configuração do produto** (em accordion ou seções):
  - Papel (dropdown agrupado por nome+gramatura)
  - Tamanho
  - Faca (dropdown filtrado por sizeId + ownership compatível com lead) ou **+ Nova faca** (abre form inline rápido com nome, custo, vida útil)
  - Impressão
  - Acabamentos (multi-select)
  - Quantidade
- **Painel de cálculo (sticky à direita ou abaixo no mobile):**
  - Modo Cliente (default): "500 sacolas × R$ 6,00 = R$ 3.000,00"
  - Modo Detalhado (accordion): breakdown completo
  - Campo Margem %
  - Campo Setup R$
  - Ajuste manual (toggle entre "arredondar" / "valor absoluto" / "percentual")
- **Ações:** Salvar rascunho · Marcar como enviado · Copiar resumo · Excluir

**Empty state:** se não há papéis/tamanhos/facas cadastrados, mostra: "Antes de criar o primeiro orçamento, cadastre seu catálogo." + botão direto pra aba Catálogo.

### Aba 3 — Catálogo (nova)

Sub-abas internas: **Papéis | Tamanhos | Acabamentos | Impressão | Facas**

Cada sub-aba:
- Lista do que está cadastrado (cards/linhas com botão editar/excluir)
- Form inline no topo para adicionar novo

Sub-aba Facas:
- Cada faca mostra **barra de progresso de vida útil** ("3.200 / 10.000 batidas — 32% usado")
- Cor da barra: verde <70%, amarelo 70-85%, vermelho >85%
- Indicador de ownership (badge: Gráfica / Cliente: Bella Moda / Nova)

### Modal — Preview do orçamento

Ao clicar "Marcar como enviado" ou "Copiar resumo", abre modal com:
- Cabeçalho: Gráfica Fênix · cliente · data
- Detalhamento dos itens (papel, tamanho, quantidade, preço unitário, subtotal)
- Total
- Validade (configurável, default 7 dias)
- Botões: Copiar texto formatado · Imprimir · Fechar

---

## 3. Lógica de cálculo

### Sequência por item

```
1. paperCost     = paper.grammages[gsm].pricePerSheet × size.sheetsPerBag × quantity
2. printingCost  = printingOption.pricePerBag × quantity
3. finishesCost  = soma para cada finish:
                     if finish.priceMode === "perBag":  finish.price × quantity
                     if finish.priceMode === "perM2":   finish.price × (size.width × size.height / 10000) × quantity

4. dieCost (decisão):
     if die.ownership === "company":           dieCost = 0
     if die.ownership === "client" && die.clientLeadId === leadId:  dieCost = 0
     if die.ownership === "new":               dieCost = die.manufactureCost
     // Validação de vida útil:
     batidasNecessarias = quantity
     vidaRestante = die.usefulLife - die.batidasUsed
     if batidasNecessarias > vidaRestante:
       facasAdicionais = ceil((batidasNecessarias - vidaRestante) / die.usefulLife)
       dieCost += facasAdicionais × die.manufactureCost
       // UI mostra alerta amarelo

5. costTotal     = paperCost + printingCost + finishesCost + dieCost
6. costPerBag    = costTotal / quantity
7. costPerBagWithSetup = costPerBag + (setupFee / quantity)
```

### Margem e ajuste

```
8. sellPriceUnit = costPerBagWithSetup × (1 + marginPct / 100)

9. Aplica manualAdjustment:
     type "none":     sellPriceUnit inalterado
     type "round":    sellPriceUnit = arredonda pra múltiplo de value (ex.: 0.10, 0.50, 1.00)
     type "absolute": sellPriceUnit = value (substitui)
     type "percent":  sellPriceUnit = sellPriceUnit × (1 + value / 100)  // value pode ser negativo

10. sellPriceTotal = sellPriceUnit × quantity
11. grandTotal     = soma de items.sellPriceTotal  // v1: 1 item, mas estrutura suporta N
```

### Recálculo

Qualquer mudança em input do orçamento ou no catálogo dispara `calculateQuote()` instantaneamente (debounce não necessário pra cálculo local trivial).

### Persistência do breakdown

Quando o orçamento é salvo (rascunho ou enviado), o `breakdown` calculado é congelado no objeto `quotes`. Edições posteriores recalculam e sobrescrevem o breakdown.

### Edge cases

| Caso | Comportamento |
|---|---|
| Quantidade ≤ 0 | Desabilita botões de salvar/copiar; mostra "Quantidade inválida" |
| Margem negativa | Permite (descontão) mas sellPriceUnit fica em vermelho |
| sellPriceUnit < custoUnitário | Banner: "Atenção: preço abaixo do custo" |
| Faca selecionada com sizeId ≠ tamanho atual | Faca some do dropdown (filtro por compatibilidade) |
| Faca de outro cliente | Não aparece no dropdown |
| Catálogo vazio | Empty state na aba Orçamentos com link pra Catálogo |
| Lead com 0 orçamentos | Card mostra "0 orçamentos" |
| Excluir papel/tamanho/faca usado em orçamento | Confirma "X orçamentos usam este item, continuar?". Se sim, remove do catálogo mas não do breakdown histórico (snapshot preserva nome). |

### Incremento de `batidasUsed`

Ao mudar status de um orçamento de `draft` para `sent`, o sistema soma `quantity` em `dies.batidasUsed`. Se voltar pra `draft`, subtrai. (Decisão: incrementa em "enviado", não em "rascunho", pra não inflar contador com simulações.)

---

## 4. Direção visual — Modern Operational SaaS

### Paleta

| Token | Valor | Uso |
|---|---|---|
| `--bg` | `#fafaf9` | Fundo da app |
| `--surface` | `#ffffff` | Cards, painéis |
| `--surface-2` | `#f4f4f3` | Hover, fundos secundários |
| `--border` | `#e7e5e4` | Linhas, bordas sutis |
| `--text` | `#1c1917` | Texto primário |
| `--text-muted` | `#78716c` | Texto secundário, labels |
| `--brand` | `#c5372f` | Acento único (botão primário, status ativo, foco) |
| `--brand-hover` | `#9f2c25` | Hover do brand |
| `--success` | `#15803d` | Status fechado, validações ok |
| `--warning` | `#b45309` | Vida útil alta, alertas |
| `--danger` | `#b91c1c` | Erros, preço abaixo do custo |

Branco e neutros dominantes. Vermelho Fênix como **único acento ativo** (botões primários, links, foco, badge "novo"). Cor não vira decoração.

### Tipografia

- **Inter** (já presente). Pesos: 400 (corpo), 500 (labels), 600 (subtítulos), 700 (títulos), 800 (números grandes em métricas).
- Hierarquia clara: `h1` 1.75rem, `h2` 1.25rem, `h3` 1rem, body 0.95rem, label 0.8rem uppercase tracking-wide.
- Números (preços, totais) em **tabular-nums** pra alinhar verticalmente em listas.

### Componentes-chave

- **Sidebar**: 220px, fundo `--surface`, borda direita sutil. Item ativo: fundo `--surface-2` + barrinha vermelha à esquerda 3px.
- **Cards**: borda 1px `--border`, raio 8px, sombra zero (clean), hover sutil `box-shadow: 0 1px 3px rgba(0,0,0,0.05)`.
- **Inputs**: altura 40px, raio 6px, borda `--border`, foco com ring `--brand` 2px + halo 4px de cor com 12% opacidade.
- **Botões primários**: fundo `--brand`, texto branco, hover `--brand-hover`. Sem gradientes nem sombras chamativas.
- **Botões secundários**: fundo transparente, borda `--border`, texto `--text`.
- **Status pills**: pequeno (texto 0.7rem, padding 4px 8px), cor sólida sutil de fundo + texto contrastante. Cores: novo (azul-cinza), ativo (amarelo), fechado (verde), perdido (cinza), enviado (azul).
- **Empty states**: ícone outline 48px + título + descrição + CTA. Centralizado, padding 48px.
- **Toasts**: aparecem no canto inferior-direito, slide up + fade, auto-dismiss em 3s.

### Layout

- Largura máxima do conteúdo: 1280px
- Sidebar fixa, conteúdo scrollável independente
- Aba Orçamentos: split 380px (lista) / 1fr (editor) / 320px (painel sticky)
- Mobile (<860px): sidebar vira hamburger, painéis empilham

### Responsividade

Breakpoints existentes (860px, 560px) mantidos. Sidebar colapsa em hamburger no mobile. Aba Orçamentos vira stack vertical: lista → editor → painel.

---

## 5. Estrutura de arquivos

```
orçamento_sacolas/
├── index.html              # estrutura HTML expandida (3 abas + sub-abas)
├── styles.css              # nova paleta, sidebar, componentes
├── script.js               # lógica organizada em seções comentadas
├── docs/
│   └── superpowers/
│       └── specs/
│           └── 2026-05-07-orcamento-sacolas-design.md
└── (vercel detecta auto, sem vercel.json necessário)
```

`script.js` organizado em seções com comentários de cabeçalho:
1. `// === STORAGE ===` — load/save genérico, chaves de localStorage
2. `// === SEED ===` — popula catálogo na primeira execução
3. `// === LEADS (CRM) ===` — código existente refatorado
4. `// === CATALOG ===` — CRUD das 5 tabelas
5. `// === QUOTES ===` — CRUD de orçamentos
6. `// === PRICING ===` — função `calculateQuote()`, lógica da Seção 3
7. `// === UI / NAVIGATION ===` — switch de abas, modais, toasts
8. `// === RENDER ===` — funções de renderização por aba
9. `// === UTILS ===` — formatMoney, escapeHtml, copyText, createId

Cada seção idealmente <150 linhas. Total estimado: ~700-900 linhas (vs. 280 atuais).

---

## 6. Considerações de teste

Como é JS puro sem framework de teste, validação será manual. Casos críticos a validar:

1. **Catálogo vazio**: app não quebra, mostra empty states
2. **Seed**: primeira execução popula corretamente, segunda não duplica
3. **Cálculo determinístico**: mesmos inputs sempre dão mesmo output
4. **Ratio da faca**: nova R$ 800 / 500 unidades = R$ 1,60/un
5. **Vida útil**: faca com 9.500/10.000 + pedido 1.000 → soma 1× R$ manufactureCost
6. **Filtro de faca por cliente**: faca da Loja A não aparece pra Loja B
7. **Status do lead**: copiar resumo muda lead pra "orçamento enviado"
8. **Persistência**: F5 mantém todos os dados
9. **Exclusão de catálogo usado**: confirma e preserva snapshot histórico
10. **Margem negativa**: permite e mostra alerta visual

---

## 7. Critérios de aceitação

- [ ] Três abas funcionais: Leads, Orçamentos, Catálogo
- [ ] CRUD completo das 5 tabelas de catálogo
- [ ] Orçamento com cálculo correto de papel + impressão + acabamento + faca rateada + setup + margem + ajuste manual
- [ ] Faca cobre os 4 cenários (nova / cliente / gráfica / vida útil)
- [ ] Orçamentos salvos no localStorage, listáveis, editáveis, excluíveis
- [ ] Vínculo lead ↔ orçamento (lead mostra contador, orçamento sabe seu lead)
- [ ] Status do lead atualiza ao marcar orçamento como enviado
- [ ] Direção visual B implementada (sidebar, paleta, tipografia)
- [ ] Empty states em catálogo vazio e listas vazias
- [ ] Barra de vida útil da faca colorida por threshold
- [ ] Deploy na Vercel sem configuração adicional (estático)
- [ ] Mobile responsivo (sidebar colapsa, painéis empilham)

---

## 8. Riscos e mitigações

| Risco | Mitigação |
|---|---|
| `script.js` ficar grande demais (>1000 linhas) e difícil de manter | Organizar em seções comentadas; se passar 1000 linhas, refatorar pra ES modules em v2 |
| localStorage limitado (~5MB) — orçamentos com breakdown podem encher | Improvável em uso real (centenas de orçamentos); v2 considera IndexedDB ou backend |
| Usuário deletar catálogo com orçamentos vinculados | Snapshot do `breakdown` preserva valores históricos; nome do item desaparece mas total fica |
| Cálculo de impressão muito simplificado (preço fixo por sacola, ignora cobertura) | Aceito na v1; método de precificação ainda em definição pelo cliente |
| Margem default arbitrária | Configurável; primeiro acesso usa 60%, ajustável em settings (v2) ou direto no orçamento |
