import test from 'node:test'
import assert from 'node:assert/strict'
import {
  calculateSimulation,
  DEFAULT_FEES,
  getSalePriceFromVariation,
  getTransactionRate,
  getVariationPercent,
  maxQuantityForBudget,
} from '../src/lib/calculations.js'

const closeTo = (actual, expected) => assert.ok(
  Math.abs(actual - expected) < 1e-9,
  `Valeur attendue ${expected}, valeur obtenue ${actual}`,
)

const demo = {
  purchasePrice: 223,
  quantity: 5,
  salePrice: 267.6,
  holdingMonths: 12,
  includeCustody: false,
  dividends: { enabled: false, mode: 'yield', yieldPercent: 4, perShare: 0 },
}

test('calcule le scénario de démonstration avec le barème par défaut', () => {
  const result = calculateSimulation(demo)

  closeTo(result.transactionRate, 0.01)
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
  const result = calculateSimulation({ ...demo, salePrice: 200 })
  assert.ok(result.capitalGainBeforeTax < 0)
  assert.equal(result.capitalGainTax, 0)
})

test('convertit prix de vente et variation dans les deux sens', () => {
  closeTo(getVariationPercent(223, 267.6), 20)
  closeTo(getVariationPercent(200, 150), -25)
  assert.equal(getVariationPercent(0, 150), 0)
  closeTo(getSalePriceFromVariation(223, 20), 267.6)
  assert.equal(getSalePriceFromVariation(100, -150), 0)
})

test('applique la TVA sur les commissions lorsqu’elle est renseignée', () => {
  const fees = { ...DEFAULT_FEES, vatRate: 0.1 }
  closeTo(getTransactionRate(fees), 0.011)
  const result = calculateSimulation(demo, fees)
  closeTo(result.purchaseVat, 1.115)
  closeTo(result.purchaseFees, 12.265)
  closeTo(result.totalPurchaseCost, 1127.265)
})

test('calcule la quantité maximale pour un budget, frais inclus', () => {
  assert.equal(maxQuantityForBudget(1126.15, 223), 5)
  assert.equal(maxQuantityForBudget(1126.14, 223), 4)
  assert.equal(maxQuantityForBudget(1000, 0), 0)
})

test('ajoute les dividendes nets (rendement annuel) au bénéfice final', () => {
  const result = calculateSimulation({
    ...demo,
    dividends: { ...demo.dividends, enabled: true, yieldPercent: 6 },
  })
  closeTo(result.grossDividends, 66.9)
  closeTo(result.dividendTax, 7.52625)
  closeTo(result.netDividends, 59.37375)
  closeTo(result.finalNetProfit, 228.07325)
})

test('calcule les dividendes saisis par action', () => {
  const result = calculateSimulation({
    ...demo,
    dividends: { ...demo.dividends, enabled: true, mode: 'perShare', perShare: 10 },
  })
  assert.equal(result.grossDividends, 50)
  closeTo(result.dividendTax, 5.625)
  closeTo(result.netDividends, 44.375)
})

test('applique le minimum trimestriel des droits de garde', () => {
  const result = calculateSimulation({ ...demo, includeCustody: true })
  assert.equal(result.custodyQuarters, 4)
  assert.equal(result.custodyFees, 55.08)
  closeTo(result.finalNetProfit, 113.6195)
})
