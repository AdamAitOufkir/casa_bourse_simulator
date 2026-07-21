import test from 'node:test'
import assert from 'node:assert/strict'
import { calculateSimulation, DEFAULT_FEES } from '../src/lib/calculations.js'

const closeTo = (actual, expected) => assert.ok(
  Math.abs(actual - expected) < 1e-9,
  `Valeur attendue ${expected}, valeur obtenue ${actual}`,
)

const demo = {
  purchasePrice: 223,
  quantity: 5,
  saleMode: 'variation',
  variationPercent: 20,
  salePrice: 0,
  includeCustody: false,
  custodyHoldingMonths: 12,
  dividends: {
    enabled: false,
    mode: 'yield',
    yieldPercent: 4,
    holdingMonths: 12,
    dividendPerShare: 0,
    totalGrossDividends: 0,
    directMode: 'perShare',
  },
}

test('calcule le scénario de démonstration avec le barème par défaut', () => {
  const result = calculateSimulation(demo)

  closeTo(result.salePrice, 267.6)
  assert.equal(result.grossPurchase, 1115)
  closeTo(result.purchaseFees, 10.035)
  closeTo(result.totalPurchaseCost, 1125.035)
  closeTo(result.grossSale, 1338)
  closeTo(result.saleFees, 12.042)
  closeTo(result.netSaleAmount, 1325.958)
  closeTo(result.capitalGainBeforeTax, 200.923)
  closeTo(result.capitalGainTax, 30.13845)
  closeTo(result.finalNetProfit, 170.78455)
  closeTo(result.breakEvenSalePrice, 227.05045408678102)
  closeTo(result.requiredIncreasePercent, 1.8163471241170481)
})

test('ne prélève aucun impôt sur une moins-value', () => {
  const result = calculateSimulation({ ...demo, variationPercent: -10 })
  assert.ok(result.capitalGainBeforeTax < 0)
  assert.equal(result.capitalGainTax, 0)
})

test('ajoute les dividendes nets au bénéfice final', () => {
  const result = calculateSimulation({
    ...demo,
    dividends: { ...demo.dividends, enabled: true, yieldPercent: 6 },
  })
  closeTo(result.grossDividends, 66.9)
  closeTo(result.netDividends, 56.865)
  closeTo(result.finalNetProfit, 227.64955)
})

test('calcule les dividendes saisis directement lorsqu’ils sont activés', () => {
  const result = calculateSimulation({
    ...demo,
    dividends: {
      ...demo.dividends,
      enabled: true,
      mode: 'direct',
      directMode: 'perShare',
      dividendPerShare: 10,
    },
  })

  assert.equal(result.grossDividends, 50)
  assert.equal(result.dividendTax, 7.5)
  assert.equal(result.netDividends, 42.5)
})

test('applique le minimum trimestriel des droits de garde', () => {
  const result = calculateSimulation({
    ...demo,
    includeCustody: true,
    custodyHoldingMonths: 12,
  }, DEFAULT_FEES)
  assert.equal(result.custodyQuarters, 4)
  assert.equal(result.custodyFees, 55.08)
  closeTo(result.finalNetProfit, 115.70455)
})
