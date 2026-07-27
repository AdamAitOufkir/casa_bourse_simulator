import test from 'node:test'
import assert from 'node:assert/strict'
import { calculateSimulation, DEFAULT_FEES, getVariationPercent } from '../src/lib/calculations.js'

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
  closeTo(result.purchaseFees, 11.15)
  closeTo(result.totalPurchaseCost, 1126.15)
  closeTo(result.grossSale, 1338)
  closeTo(result.saleFees, 13.38)
  closeTo(result.netSaleAmount, 1324.62)
  closeTo(result.capitalGainBeforeTax, 198.47)
  closeTo(result.capitalGainTax, 29.7705)
  closeTo(result.finalNetProfit, 168.6995)
  closeTo(result.breakEvenSalePrice, 227.50505050505052)
  closeTo(result.requiredIncreasePercent, 2.020202020202033)
})

test('ne prélève aucun impôt sur une moins-value', () => {
  const result = calculateSimulation({ ...demo, variationPercent: -10 })
  assert.ok(result.capitalGainBeforeTax < 0)
  assert.equal(result.capitalGainTax, 0)
})

test('derives the percentage variation from the unit sale price', () => {
  closeTo(getVariationPercent(223, 267.6), 20)
  closeTo(getVariationPercent(200, 150), -25)
  assert.equal(getVariationPercent(0, 150), 0)
})

test('ajoute les dividendes nets au bénéfice final', () => {
  const result = calculateSimulation({
    ...demo,
    dividends: { ...demo.dividends, enabled: true, yieldPercent: 6 },
  })
  closeTo(result.grossDividends, 66.9)
  closeTo(result.netDividends, 56.865)
  closeTo(result.finalNetProfit, 225.5645)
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
  closeTo(result.finalNetProfit, 113.6195)
})
