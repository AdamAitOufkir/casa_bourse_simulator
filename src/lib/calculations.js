export const DEFAULT_FEES = Object.freeze({
  brokerageRate: 0.007,
  settlementRate: 0.002,
  stockExchangeTaxRate: 0.001,
  capitalGainTaxRate: 0.15,
  dividendTaxRate: 0.15,
  custodyRate: 0.0015,
  custodyMinimumPerQuarter: 13.77,
})

const finiteOrZero = (value) => {
  const number = Number(value)
  return Number.isFinite(number) ? number : 0
}

const positiveOrZero = (value) => Math.max(0, finiteOrZero(value))

export function getSalePrice(purchasePrice, saleMode, salePrice, variationPercent) {
  const purchase = positiveOrZero(purchasePrice)
  if (saleMode === 'variation') {
    return Math.max(0, purchase * (1 + finiteOrZero(variationPercent) / 100))
  }
  return positiveOrZero(salePrice)
}

export function getVariationPercent(purchasePrice, salePrice) {
  const purchase = positiveOrZero(purchasePrice)
  if (purchase === 0) return 0
  return ((positiveOrZero(salePrice) / purchase) - 1) * 100
}

export function getHoldingMonths(value, unit) {
  const duration = positiveOrZero(value)
  return unit === 'years' ? duration * 12 : duration
}

export function estimateGrossDividends({
  enabled,
  mode,
  purchasePrice,
  quantity,
  yieldPercent,
  holdingMonths,
  dividendPerShare,
  totalGrossDividends,
  directMode,
}) {
  if (!enabled) return 0

  if (mode === 'yield') {
    const invested = positiveOrZero(purchasePrice) * positiveOrZero(quantity)
    return invested * (positiveOrZero(yieldPercent) / 100) * (positiveOrZero(holdingMonths) / 12)
  }

  if (directMode === 'total') return positiveOrZero(totalGrossDividends)
  return positiveOrZero(dividendPerShare) * positiveOrZero(quantity)
}

export function calculateSimulation(input, fees = DEFAULT_FEES) {
  const purchasePrice = positiveOrZero(input.purchasePrice)
  const quantity = Math.max(0, Math.floor(positiveOrZero(input.quantity)))
  const salePrice = getSalePrice(
    purchasePrice,
    input.saleMode,
    input.salePrice,
    input.variationPercent,
  )

  const brokerageRate = positiveOrZero(fees.brokerageRate)
  const settlementRate = positiveOrZero(fees.settlementRate)
  const stockExchangeTaxRate = positiveOrZero(fees.stockExchangeTaxRate)
  const transactionRate = brokerageRate + settlementRate + stockExchangeTaxRate
  const capitalGainTaxRate = Math.min(0.999999, positiveOrZero(fees.capitalGainTaxRate))
  const dividendTaxRate = Math.min(1, positiveOrZero(fees.dividendTaxRate))

  const grossPurchase = purchasePrice * quantity
  const purchaseBrokerage = grossPurchase * brokerageRate
  const purchaseSettlement = grossPurchase * settlementRate
  const purchaseStockExchangeTax = grossPurchase * stockExchangeTaxRate
  const purchaseFees = grossPurchase * transactionRate
  const totalPurchaseCost = grossPurchase + purchaseFees

  const grossSale = salePrice * quantity
  const saleBrokerage = grossSale * brokerageRate
  const saleSettlement = grossSale * settlementRate
  const saleStockExchangeTax = grossSale * stockExchangeTaxRate
  const saleFees = grossSale * transactionRate
  const netSaleAmount = grossSale - saleFees

  const capitalGainBeforeTax = netSaleAmount - totalPurchaseCost
  const capitalGainTax = Math.max(0, capitalGainBeforeTax * capitalGainTaxRate)
  const saleProfitAfterTax = capitalGainBeforeTax - capitalGainTax

  const grossDividends = estimateGrossDividends({
    ...input.dividends,
    purchasePrice,
    quantity,
  })
  const dividendTax = grossDividends * dividendTaxRate
  const netDividends = grossDividends - dividendTax

  const custodyHoldingMonths = input.dividends?.enabled
    ? positiveOrZero(input.dividends.holdingMonths)
    : positiveOrZero(input.custodyHoldingMonths)
  const custodyQuarters = input.includeCustody && custodyHoldingMonths > 0
    ? Math.ceil(custodyHoldingMonths / 3)
    : 0
  const custodyFeePerQuarter = Math.max(
    grossPurchase * positiveOrZero(fees.custodyRate),
    positiveOrZero(fees.custodyMinimumPerQuarter),
  )
  const custodyFees = input.includeCustody ? custodyFeePerQuarter * custodyQuarters : 0

  const finalNetProfit = saleProfitAfterTax + netDividends - custodyFees
  const netRoi = totalPurchaseCost > 0 ? (finalNetProfit / totalPurchaseCost) * 100 : 0

  // Break-even includes dividends and custody. The capital-gain tax is piecewise:
  // it only applies when the net sale exceeds the total purchase cost.
  const amountToRecoverAfterIncome = custodyFees - netDividends
  const breakEvenNetSale = amountToRecoverAfterIncome <= 0
    ? Math.max(0, totalPurchaseCost + amountToRecoverAfterIncome)
    : totalPurchaseCost + amountToRecoverAfterIncome / (1 - capitalGainTaxRate)
  const saleRetentionRate = Math.max(0.000001, 1 - transactionRate)
  const breakEvenSalePrice = quantity > 0
    ? breakEvenNetSale / (quantity * saleRetentionRate)
    : 0
  const requiredIncreasePercent = purchasePrice > 0
    ? ((breakEvenSalePrice / purchasePrice) - 1) * 100
    : 0

  return {
    purchasePrice,
    quantity,
    salePrice,
    transactionRate,
    grossPurchase,
    purchaseBrokerage,
    purchaseSettlement,
    purchaseStockExchangeTax,
    purchaseFees,
    totalPurchaseCost,
    grossSale,
    saleBrokerage,
    saleSettlement,
    saleStockExchangeTax,
    saleFees,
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
