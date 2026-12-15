// Fee schedule. Rates are fractions (0.007 = 0.7 %).
// `vatRate` is applied on top of the three transaction commissions. Leave it at
// 0 when the rates above are already TTC (taxes included) on your schedule.
export const DEFAULT_FEES = Object.freeze({
  brokerageRate: 0.007,
  settlementRate: 0.002,
  stockExchangeTaxRate: 0.001,
  vatRate: 0,
  capitalGainTaxRate: 0.15,
  // Withholding tax on dividends: 15 % → 13.75 % (2023) → 12.5 % (2024)
  // → 11.25 % (2025-2026) → 10 % (2027), per the 2023 finance law.
  dividendTaxRate: 0.1125,
  custodyRate: 0.0015,
  custodyMinimumPerQuarter: 13.77,
})

const finiteOrZero = (value) => {
  const number = Number(value)
  return Number.isFinite(number) ? number : 0
}

const positiveOrZero = (value) => Math.max(0, finiteOrZero(value))

/** Total transaction fee rate applied on each side (buy and sell), VAT included. */
export function getTransactionRate(fees = DEFAULT_FEES) {
  const commissions = positiveOrZero(fees.brokerageRate)
    + positiveOrZero(fees.settlementRate)
    + positiveOrZero(fees.stockExchangeTaxRate)
  return commissions * (1 + positiveOrZero(fees.vatRate))
}

export function getVariationPercent(purchasePrice, salePrice) {
  const purchase = positiveOrZero(purchasePrice)
  if (purchase === 0) return 0
  return ((positiveOrZero(salePrice) / purchase) - 1) * 100
}

export function getSalePriceFromVariation(purchasePrice, variationPercent) {
  return Math.max(0, positiveOrZero(purchasePrice) * (1 + finiteOrZero(variationPercent) / 100))
}

/** Largest whole number of shares whose total cost (fees included) fits in the budget. */
export function maxQuantityForBudget(budget, price, fees = DEFAULT_FEES) {
  const unitCost = positiveOrZero(price) * (1 + getTransactionRate(fees))
  if (unitCost === 0) return 0
  // Small epsilon so that an exact budget (e.g. 1126.15 for 5 shares) is not lost to float error.
  return Math.max(0, Math.floor(positiveOrZero(budget) / unitCost + 1e-9))
}

function breakdown(gross, fees) {
  const vat = positiveOrZero(fees.vatRate)
  const brokerage = gross * positiveOrZero(fees.brokerageRate)
  const settlement = gross * positiveOrZero(fees.settlementRate)
  const exchangeTax = gross * positiveOrZero(fees.stockExchangeTaxRate)
  const vatAmount = (brokerage + settlement + exchangeTax) * vat
  return {
    brokerage,
    settlement,
    exchangeTax,
    vat: vatAmount,
    total: brokerage + settlement + exchangeTax + vatAmount,
  }
}

/**
 * input = {
 *   purchasePrice, quantity, salePrice,
 *   holdingMonths,                      // used by dividends (yield mode) and custody
 *   includeCustody,
 *   dividends: { enabled, mode: 'yield' | 'perShare', yieldPercent, perShare },
 * }
 */
export function calculateSimulation(input, fees = DEFAULT_FEES) {
  const purchasePrice = positiveOrZero(input.purchasePrice)
  const quantity = Math.floor(positiveOrZero(input.quantity))
  const salePrice = positiveOrZero(input.salePrice)
  const holdingMonths = positiveOrZero(input.holdingMonths)

  const transactionRate = getTransactionRate(fees)
  const capitalGainTaxRate = Math.min(0.999999, positiveOrZero(fees.capitalGainTaxRate))
  const dividendTaxRate = Math.min(1, positiveOrZero(fees.dividendTaxRate))

  const grossPurchase = purchasePrice * quantity
  const purchase = breakdown(grossPurchase, fees)
  const totalPurchaseCost = grossPurchase + purchase.total

  const grossSale = salePrice * quantity
  const sale = breakdown(grossSale, fees)
  const netSaleAmount = grossSale - sale.total

  const capitalGainBeforeTax = netSaleAmount - totalPurchaseCost
  const capitalGainTax = Math.max(0, capitalGainBeforeTax * capitalGainTaxRate)
  const saleProfitAfterTax = capitalGainBeforeTax - capitalGainTax

  const dividends = input.dividends ?? {}
  let grossDividends = 0
  if (dividends.enabled) {
    grossDividends = dividends.mode === 'perShare'
      ? positiveOrZero(dividends.perShare) * quantity
      : grossPurchase * (positiveOrZero(dividends.yieldPercent) / 100) * (holdingMonths / 12)
  }
  const dividendTax = grossDividends * dividendTaxRate
  const netDividends = grossDividends - dividendTax

  const custodyQuarters = input.includeCustody && holdingMonths > 0 ? Math.ceil(holdingMonths / 3) : 0
  const custodyFeePerQuarter = Math.max(
    grossPurchase * positiveOrZero(fees.custodyRate),
    positiveOrZero(fees.custodyMinimumPerQuarter),
  )
  const custodyFees = custodyFeePerQuarter * custodyQuarters

  const finalNetProfit = saleProfitAfterTax + netDividends - custodyFees
  const netRoi = totalPurchaseCost > 0 ? (finalNetProfit / totalPurchaseCost) * 100 : 0

  // Break-even includes dividends and custody. The capital-gain tax is piecewise:
  // it only applies when the net sale exceeds the total purchase cost.
  const amountToRecover = custodyFees - netDividends
  const breakEvenNetSale = amountToRecover <= 0
    ? Math.max(0, totalPurchaseCost + amountToRecover)
    : totalPurchaseCost + amountToRecover / (1 - capitalGainTaxRate)
  const saleRetentionRate = Math.max(0.000001, 1 - transactionRate)
  const breakEvenSalePrice = quantity > 0 ? breakEvenNetSale / (quantity * saleRetentionRate) : 0
  const requiredIncreasePercent = purchasePrice > 0 ? ((breakEvenSalePrice / purchasePrice) - 1) * 100 : 0

  return {
    purchasePrice,
    quantity,
    salePrice,
    transactionRate,
    grossPurchase,
    purchaseBrokerage: purchase.brokerage,
    purchaseSettlement: purchase.settlement,
    purchaseStockExchangeTax: purchase.exchangeTax,
    purchaseVat: purchase.vat,
    purchaseFees: purchase.total,
    totalPurchaseCost,
    grossSale,
    saleBrokerage: sale.brokerage,
    saleSettlement: sale.settlement,
    saleStockExchangeTax: sale.exchangeTax,
    saleVat: sale.vat,
    saleFees: sale.total,
    netSaleAmount,
    capitalGainBeforeTax,
    capitalGainTax,
    saleProfitAfterTax,
    grossDividends,
    dividendTax,
    netDividends,
    custodyQuarters,
    custodyFees,
    finalNetProfit,
    netRoi,
    breakEvenSalePrice,
    requiredIncreasePercent,
  }
}
