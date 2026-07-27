import { useEffect, useMemo, useState } from 'react'
import {
  ArrowCounterClockwise,
  Calculator,
  CaretDown,
  Check,
  Info,
  Moon,
  Percent,
  ShieldCheck,
  Sun,
  TrendDown,
  TrendUp,
} from '@phosphor-icons/react'
import { calculateSimulation, DEFAULT_FEES, getHoldingMonths, getVariationPercent } from './lib/calculations.js'

const DEMO_VALUES = Object.freeze({
  purchasePrice: 223,
  quantity: 5,
  saleMode: 'variation',
  salePrice: 267.6,
  variationPercent: 20,
  dividendsEnabled: false,
  dividendsExpanded: false,
  dividendMode: 'yield',
  dividendYield: 4,
  holdingDuration: 12,
  holdingUnit: 'months',
  directDividendMode: 'perShare',
  dividendPerShare: 0,
  totalGrossDividends: 0,
  includeCustody: false,
  custodyHoldingMonths: 12,
})

const moneyFormatter = new Intl.NumberFormat('fr-MA', {
  style: 'currency',
  currency: 'MAD',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

const percentFormatter = new Intl.NumberFormat('fr-MA', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

const formatMoney = (value) => moneyFormatter.format(Number.isFinite(value) ? value : 0)
const formatPercent = (value) => `${percentFormatter.format(Number.isFinite(value) ? value : 0)} %`
const asNumber = (event) => event.target.value === '' ? 0 : Number(event.target.value)

function NumberField({ id, label, value, onChange, suffix, min, step = 'any', helper }) {
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <div className="input-shell">
        <input
          id={id}
          type="number"
          inputMode="decimal"
          value={value}
          onChange={onChange}
          min={min}
          step={step}
          aria-describedby={helper ? `${id}-helper` : undefined}
        />
        {suffix && <span className="input-suffix" aria-hidden="true">{suffix}</span>}
      </div>
      {helper && <span className="field-helper" id={`${id}-helper`}>{helper}</span>}
    </div>
  )
}

function Segment({ label, value, options, onChange }) {
  return (
    <fieldset className="segment-fieldset">
      <legend>{label}</legend>
      <div className="segment-control">
        {options.map((option) => (
          <button
            key={option.value}
            type="button"
            className={value === option.value ? 'segment active' : 'segment'}
            onClick={() => onChange(option.value)}
            aria-pressed={value === option.value}
          >
            {option.label}
          </button>
        ))}
      </div>
    </fieldset>
  )
}

function Toggle({ id, checked, onChange, label, description }) {
  return (
    <label className="toggle-row" htmlFor={id}>
      <span>
        <strong>{label}</strong>
        {description && <small>{description}</small>}
      </span>
      <span className="switch">
        <input id={id} type="checkbox" checked={checked} onChange={onChange} />
        <span className="switch-track" aria-hidden="true">
          <span className="switch-thumb"><Check weight="bold" /></span>
        </span>
      </span>
    </label>
  )
}

function Metric({ label, value, tone = 'default', prominent = false }) {
  return (
    <div className={`metric ${prominent ? 'prominent' : ''}`}>
      <span>{label}</span>
      <strong className={`number tone-${tone}`}>{value}</strong>
    </div>
  )
}

function BreakdownRow({ label, value, emphasis = false, muted = false }) {
  return (
    <div className={`breakdown-row ${emphasis ? 'emphasis' : ''} ${muted ? 'muted' : ''}`}>
      <span>{label}</span>
      <strong className="number">{value}</strong>
    </div>
  )
}

function App() {
  const [values, setValues] = useState(DEMO_VALUES)
  const [fees, setFees] = useState({ ...DEFAULT_FEES })
  const [theme, setTheme] = useState(() => localStorage.getItem('casasim-theme') || 'auto')

  const setValue = (key, value) => setValues((current) => ({ ...current, [key]: value }))
  const updateSalePrice = (event) => {
    const salePrice = asNumber(event)
    setValues((current) => ({
      ...current,
      salePrice,
      variationPercent: getVariationPercent(current.purchasePrice, salePrice),
    }))
  }
  const holdingMonths = getHoldingMonths(values.holdingDuration, values.holdingUnit)

  const result = useMemo(() => calculateSimulation({
    purchasePrice: values.purchasePrice,
    quantity: values.quantity,
    saleMode: values.saleMode,
    salePrice: values.salePrice,
    variationPercent: values.variationPercent,
    includeCustody: values.includeCustody,
    custodyHoldingMonths: values.custodyHoldingMonths,
    dividends: {
      enabled: values.dividendsEnabled,
      mode: values.dividendMode,
      yieldPercent: values.dividendYield,
      holdingMonths,
      dividendPerShare: values.dividendPerShare,
      totalGrossDividends: values.totalGrossDividends,
      directMode: values.directDividendMode,
    },
  }, fees), [values, fees, holdingMonths])

  useEffect(() => {
    const root = document.documentElement
    if (theme === 'auto') root.removeAttribute('data-theme')
    else root.setAttribute('data-theme', theme)
    localStorage.setItem('casasim-theme', theme)
  }, [theme])

  const cycleTheme = () => {
    setTheme((current) => current === 'auto' ? 'light' : current === 'light' ? 'dark' : 'auto')
  }

  const resetDemo = () => {
    setValues(DEMO_VALUES)
    setFees({ ...DEFAULT_FEES })
  }

  const updateFeePercent = (key, event) => {
    setFees((current) => ({ ...current, [key]: Math.max(0, asNumber(event) / 100) }))
  }

  const isGain = result.finalNetProfit >= 0
  const hasValidPosition = result.purchasePrice > 0 && result.quantity > 0
  const themeLabel = theme === 'auto' ? 'Thème automatique' : theme === 'light' ? 'Thème clair' : 'Thème sombre'

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="topbar-inner">
          <a className="brand" href="#main" aria-label="CasaSim, revenir au simulateur">
            <span className="brand-mark" aria-hidden="true">CS</span>
            <span className="brand-copy">
              <strong>CasaSim</strong>
              <small>Bourse de Casablanca</small>
            </span>
          </a>

          <div className="header-actions">
            <span className="rate-badge"><ShieldCheck weight="fill" /> Barème Wafa Bourse</span>
            <button className="icon-button" type="button" onClick={cycleTheme} aria-label={themeLabel} title={themeLabel}>
              {theme === 'dark' ? <Moon /> : theme === 'light' ? <Sun /> : <Sun weight="duotone" />}
            </button>
          </div>
        </div>
      </header>

      <main id="main" className="workspace">
        <section className="intro" aria-labelledby="page-title">
          <div>
            <p className="eyebrow">Simulateur pédagogique</p>
            <h1 id="page-title">Calculez ce que votre investissement rapporte vraiment.</h1>
          </div>
          <button className="reset-button" type="button" onClick={resetDemo}>
            <ArrowCounterClockwise /> Recharger l'exemple
          </button>
        </section>

        <div className="workspace-grid">
          <section className="input-panel" aria-label="Paramètres de la simulation">
            <div className="panel-heading">
              <span className="step-index">1</span>
              <div>
                <h2>Achat</h2>
                <p>Renseignez votre position initiale.</p>
              </div>
            </div>

            <div className="field-grid two-cols">
              <NumberField
                id="purchase-price"
                label="Prix unitaire"
                value={values.purchasePrice}
                onChange={(event) => setValue('purchasePrice', asNumber(event))}
                suffix="MAD"
                min="0"
                step="0.01"
              />
              <NumberField
                id="quantity"
                label="Quantité"
                value={values.quantity}
                onChange={(event) => setValue('quantity', Math.max(0, Math.floor(asNumber(event))))}
                suffix="actions"
                min="0"
                step="1"
              />
            </div>

            <div className="section-divider" />

            <div className="panel-heading">
              <span className="step-index">2</span>
              <div>
                <h2>Vente</h2>
                <p>Choisissez la méthode qui vous paraît la plus simple.</p>
              </div>
            </div>

            <Segment
              label="Méthode de calcul"
              value={values.saleMode}
              onChange={(value) => setValue('saleMode', value)}
              options={[
                { value: 'variation', label: 'Variation en %' },
                { value: 'price', label: 'Prix de vente' },
              ]}
            />

            {values.saleMode === 'variation' ? (
              <div className="field-with-preview">
                <NumberField
                  id="variation"
                  label="Hausse ou baisse prévue"
                  value={values.variationPercent}
                  onChange={(event) => setValue('variationPercent', asNumber(event))}
                  suffix="%"
                  step="0.1"
                  helper="Utilisez une valeur négative pour simuler une baisse."
                />
                <div className="computed-preview">
                  <span>Nouveau prix</span>
                  <strong className="number">{formatMoney(result.salePrice)}</strong>
                </div>
              </div>
            ) : (
              <NumberField
                id="sale-price"
                label="Prix de vente unitaire"
                value={values.salePrice}
                onChange={updateSalePrice}
                suffix="MAD"
                min="0"
                step="0.01"
              />
            )}

            <div className="section-divider" />

            <div className="optional-heading">
              <button
                type="button"
                className="disclosure-button"
                onClick={() => setValue('dividendsExpanded', !values.dividendsExpanded)}
                aria-expanded={values.dividendsExpanded}
                aria-controls="dividend-settings"
              >
                <span>
                  <strong>Dividendes</strong>
                  <small>Optionnel, désactivé par défaut</small>
                </span>
                <CaretDown className={values.dividendsExpanded ? 'rotate' : ''} />
              </button>
              <label className="switch compact" htmlFor="dividends-enabled">
                <input
                  id="dividends-enabled"
                  type="checkbox"
                  checked={values.dividendsEnabled}
                  onChange={(event) => setValues((current) => ({
                    ...current,
                    dividendsEnabled: event.target.checked,
                    // Opening the settings when enabled makes the values that
                    // feed the calculation immediately visible to the user.
                    dividendsExpanded: event.target.checked ? true : current.dividendsExpanded,
                  }))}
                  aria-label="Inclure les dividendes"
                />
                <span className="switch-track" aria-hidden="true"><span className="switch-thumb"><Check weight="bold" /></span></span>
              </label>
            </div>

            {values.dividendsExpanded && (
              <div id="dividend-settings" className="optional-body">
                <Segment
                  label="Mode de saisie"
                  value={values.dividendMode}
                  onChange={(value) => setValue('dividendMode', value)}
                  options={[
                    { value: 'yield', label: 'Rendement annuel' },
                    { value: 'direct', label: 'Montant brut' },
                  ]}
                />

                {values.dividendMode === 'yield' ? (
                  <div className="field-grid dividend-grid">
                    <NumberField
                      id="dividend-yield"
                      label="Rendement annuel"
                      value={values.dividendYield}
                      onChange={(event) => setValue('dividendYield', asNumber(event))}
                      suffix="%"
                      min="0"
                      step="0.1"
                    />
                    <div className="duration-field">
                      <NumberField
                        id="holding-duration"
                        label="Durée de détention"
                        value={values.holdingDuration}
                        onChange={(event) => setValue('holdingDuration', asNumber(event))}
                        min="0"
                        step="1"
                      />
                      <select
                        aria-label="Unité de la durée"
                        value={values.holdingUnit}
                        onChange={(event) => setValue('holdingUnit', event.target.value)}
                      >
                        <option value="months">Mois</option>
                        <option value="years">Années</option>
                      </select>
                    </div>
                  </div>
                ) : (
                  <>
                    <Segment
                      label="Type de montant"
                      value={values.directDividendMode}
                      onChange={(value) => setValue('directDividendMode', value)}
                      options={[
                        { value: 'perShare', label: 'Par action' },
                        { value: 'total', label: 'Total brut' },
                      ]}
                    />
                    {values.directDividendMode === 'perShare' ? (
                      <NumberField
                        id="dividend-per-share"
                        label="Dividende brut par action"
                        value={values.dividendPerShare}
                        onChange={(event) => setValue('dividendPerShare', asNumber(event))}
                        suffix="MAD"
                        min="0"
                        step="0.01"
                      />
                    ) : (
                      <NumberField
                        id="total-dividends"
                        label="Montant total brut"
                        value={values.totalGrossDividends}
                        onChange={(event) => setValue('totalGrossDividends', asNumber(event))}
                        suffix="MAD"
                        min="0"
                        step="0.01"
                      />
                    )}
                  </>
                )}
              </div>
            )}

            <details className="advanced-settings">
              <summary>
                <span>Paramètres avancés</span>
                <span>Barème prérempli</span>
              </summary>
              <div className="advanced-body">
                <div className="advanced-note"><Info /> Ces valeurs sont déjà configurées. Ne les modifiez que si votre convention tarifaire est différente.</div>

                <div className="field-grid two-cols compact-fields">
                  <NumberField id="brokerage-rate" label="Courtage" value={fees.brokerageRate * 100} onChange={(event) => updateFeePercent('brokerageRate', event)} suffix="%" min="0" step="0.01" />
                  <NumberField id="settlement-rate" label="Règlement-livraison" value={fees.settlementRate * 100} onChange={(event) => updateFeePercent('settlementRate', event)} suffix="%" min="0" step="0.01" />
                  <NumberField id="exchange-rate" label="Taxe de Bourse" value={fees.stockExchangeTaxRate * 100} onChange={(event) => updateFeePercent('stockExchangeTaxRate', event)} suffix="%" min="0" step="0.01" />
                  <NumberField id="capital-tax" label="Impôt sur plus-value" value={fees.capitalGainTaxRate * 100} onChange={(event) => updateFeePercent('capitalGainTaxRate', event)} suffix="%" min="0" step="0.1" />
                  <NumberField id="dividend-tax" label="Impôt sur dividendes" value={fees.dividendTaxRate * 100} onChange={(event) => updateFeePercent('dividendTaxRate', event)} suffix="%" min="0" step="0.1" />
                  <NumberField id="custody-rate" label="Droits de garde" value={fees.custodyRate * 100} onChange={(event) => updateFeePercent('custodyRate', event)} suffix="% / trimestre" min="0" step="0.01" />
                  <NumberField id="custody-minimum" label="Minimum par trimestre" value={fees.custodyMinimumPerQuarter} onChange={(event) => setFees((current) => ({ ...current, custodyMinimumPerQuarter: Math.max(0, asNumber(event)) }))} suffix="MAD" min="0" step="0.01" />
                </div>

                <Toggle
                  id="include-custody"
                  checked={values.includeCustody}
                  onChange={(event) => setValue('includeCustody', event.target.checked)}
                  label="Inclure les droits de garde"
                  description="Désactivés pour les simulations à court terme."
                />
                {values.includeCustody && !values.dividendsEnabled && (
                  <NumberField
                    id="custody-duration"
                    label="Durée de détention pour les droits de garde"
                    value={values.custodyHoldingMonths}
                    onChange={(event) => setValue('custodyHoldingMonths', asNumber(event))}
                    suffix="mois"
                    min="0"
                    step="1"
                  />
                )}
              </div>
            </details>
          </section>

          <section className="results-panel" aria-labelledby="results-title" aria-live="polite">
            {!hasValidPosition ? (
              <div className="empty-state">
                <Calculator />
                <h2 id="results-title">Simulation en attente</h2>
                <p>Ajoutez un prix d'achat et une quantité pour obtenir le résultat.</p>
              </div>
            ) : (
              <>
                <div className="result-hero">
                  <div className="result-title-row">
                    <div>
                      <span className="result-label" id="results-title">Bénéfice total estimé</span>
                      <strong className={`result-amount number ${isGain ? 'positive' : 'negative'}`}>
                        {isGain ? '+' : ''}{formatMoney(result.finalNetProfit)}
                      </strong>
                    </div>
                    <span className={`result-status ${isGain ? 'gain' : 'loss'}`}>
                      {isGain ? <TrendUp weight="bold" /> : <TrendDown weight="bold" />}
                      {isGain ? 'Gain net' : 'Perte nette'}
                    </span>
                  </div>
                  <div className="roi-line">
                    <Percent weight="bold" /> Rendement total <strong className="number">{formatPercent(result.netRoi)}</strong>
                  </div>
                </div>

                <div className="key-metrics">
                  <Metric label="Coût total d'achat" value={formatMoney(result.totalPurchaseCost)} />
                  <Metric label="Montant net de vente" value={formatMoney(result.netSaleAmount)} />
                  <Metric label="Prix minimum rentable" value={formatMoney(result.breakEvenSalePrice)} prominent />
                  <Metric label="Hausse nécessaire" value={formatPercent(result.requiredIncreasePercent)} prominent />
                </div>

                <div className="outcome-sections">
                  <section className="outcome-block">
                    <h3>Résultat de la vente</h3>
                    <div className="outcome-value">
                      <span>Plus-value ou moins-value après impôt</span>
                      <strong className={`number ${result.saleProfitAfterTax >= 0 ? 'positive' : 'negative'}`}>
                        {result.saleProfitAfterTax >= 0 ? '+' : ''}{formatMoney(result.saleProfitAfterTax)}
                      </strong>
                    </div>
                  </section>

                  <section className={`outcome-block dividend-outcome ${values.dividendsEnabled ? '' : 'disabled'}`}>
                    <div className="outcome-heading">
                      <h3>Dividendes</h3>
                      {!values.dividendsEnabled && <span>Non inclus</span>}
                    </div>
                    <div className="dividend-metrics">
                      <Metric label="Dividendes bruts" value={formatMoney(result.grossDividends)} />
                      <Metric label="Impôt" value={formatMoney(result.dividendTax)} />
                      <Metric label="Dividendes nets" value={formatMoney(result.netDividends)} tone={values.dividendsEnabled ? 'positive' : 'default'} />
                    </div>
                  </section>
                </div>

                <details className="calculation-details">
                  <summary>
                    <span>Voir le détail des frais et calculs</span>
                    <CaretDown />
                  </summary>
                  <div className="breakdown-columns">
                    <div className="breakdown-group">
                      <h3>Achat</h3>
                      <BreakdownRow label="Montant brut" value={formatMoney(result.grossPurchase)} />
                      <BreakdownRow label={`Courtage (${formatPercent(fees.brokerageRate * 100)})`} value={formatMoney(result.purchaseBrokerage)} muted />
                      <BreakdownRow label={`Règlement-livraison (${formatPercent(fees.settlementRate * 100)})`} value={formatMoney(result.purchaseSettlement)} muted />
                      <BreakdownRow label={`Taxe de Bourse (${formatPercent(fees.stockExchangeTaxRate * 100)})`} value={formatMoney(result.purchaseStockExchangeTax)} muted />
                      <BreakdownRow label="TVA additionnelle (non prévue au barème)" value={formatMoney(0)} muted />
                      <BreakdownRow label="Total des frais d'achat" value={formatMoney(result.purchaseFees)} />
                      <BreakdownRow label="Coût total débité" value={formatMoney(result.totalPurchaseCost)} emphasis />
                    </div>

                    <div className="breakdown-group">
                      <h3>Vente</h3>
                      <BreakdownRow label="Nouveau prix unitaire" value={formatMoney(result.salePrice)} />
                      <BreakdownRow label="Montant brut" value={formatMoney(result.grossSale)} />
                      <BreakdownRow label={`Courtage (${formatPercent(fees.brokerageRate * 100)})`} value={formatMoney(result.saleBrokerage)} muted />
                      <BreakdownRow label={`Règlement-livraison (${formatPercent(fees.settlementRate * 100)})`} value={formatMoney(result.saleSettlement)} muted />
                      <BreakdownRow label={`Taxe de Bourse (${formatPercent(fees.stockExchangeTaxRate * 100)})`} value={formatMoney(result.saleStockExchangeTax)} muted />
                      <BreakdownRow label="TVA additionnelle (non prévue au barème)" value={formatMoney(0)} muted />
                      <BreakdownRow label="Total des frais de vente" value={formatMoney(result.saleFees)} />
                      <BreakdownRow label="Montant net reçu" value={formatMoney(result.netSaleAmount)} emphasis />
                    </div>

                    <div className="breakdown-group full-width">
                      <h3>Fiscalité et résultat</h3>
                      <div className="summary-breakdown-grid">
                        <BreakdownRow label="Plus-value avant impôt" value={formatMoney(result.capitalGainBeforeTax)} />
                        <BreakdownRow label={`Impôt sur la plus-value (${formatPercent(fees.capitalGainTaxRate * 100)})`} value={formatMoney(result.capitalGainTax)} />
                        <BreakdownRow label="Dividendes bruts" value={formatMoney(result.grossDividends)} />
                        <BreakdownRow label={`Impôt sur les dividendes (${formatPercent(fees.dividendTaxRate * 100)})`} value={formatMoney(result.dividendTax)} />
                        <BreakdownRow label="Dividendes nets" value={formatMoney(result.netDividends)} />
                        <BreakdownRow label={`Droits de garde (${result.custodyQuarters} trimestre${result.custodyQuarters > 1 ? 's' : ''})`} value={formatMoney(result.custodyFees)} />
                        <BreakdownRow label="Bénéfice final net" value={formatMoney(result.finalNetProfit)} emphasis />
                        <BreakdownRow label="Rendement net" value={formatPercent(result.netRoi)} emphasis />
                      </div>
                    </div>
                  </div>
                </details>
              </>
            )}
          </section>
        </div>

        <aside className="legal-note">
          <Info weight="fill" />
          <p><strong>Simulation indicative uniquement.</strong> Aucun ordre n'est transmis. Les tarifs et règles fiscales peuvent varier selon votre convention et votre situation. Vérifiez-les auprès d'Attijariwafa bank ou de Wafa Bourse avant toute décision.</p>
        </aside>
      </main>

      <footer>
        <span>CasaSim</span>
        <span>Barème de transaction actif : 1 % à l'achat et à la vente</span>
      </footer>
    </div>
  )
}

export default App
