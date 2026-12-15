import { useEffect, useMemo, useRef, useState } from 'react'
import { CaretDown, Desktop, GearSix, Moon, Sun, X } from '@phosphor-icons/react'
import {
  calculateSimulation,
  DEFAULT_FEES,
  getSalePriceFromVariation,
  getTransactionRate,
  getVariationPercent,
  maxQuantityForBudget,
} from './lib/calculations.js'

/* ---------- number helpers ---------- */

// Inputs hold raw strings so a field can be empty and "200" never becomes "0200".
const parse = (text) => {
  const number = Number.parseFloat(String(text ?? '').replace(',', '.'))
  return Number.isFinite(number) ? number : 0
}
const toInput = (number) => (Number.isFinite(number) ? String(Number(number.toFixed(2))).replace('.', ',') : '')

const decimal = new Intl.NumberFormat('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const fmt = (value) => decimal.format(Number.isFinite(value) ? value : 0)
const fmtSigned = (value) => `${value > 0.004 ? '+' : value < -0.004 ? '−' : ''}${fmt(Math.abs(value))}`
const fmtRate = (rate) => `${String(Number((rate * 100).toFixed(3))).replace('.', ',')} %`

/* ---------- state ---------- */

const STORAGE_KEY = 'casasim:v2'

const DEFAULT_FORM = {
  price: '223',
  quantity: '5',
  quantityMode: 'shares',
  budget: '',
  salePrice: '',
  variation: '20',
  saleAnchor: 'variation',
  dividendsOn: false,
  dividendMode: 'yield',
  dividendYield: '4',
  dividendPerShare: '',
  custodyOn: false,
  holdingMonths: '12',
}

const DEFAULT_FEE_INPUTS = {
  brokerageRate: toInput(DEFAULT_FEES.brokerageRate * 100),
  settlementRate: toInput(DEFAULT_FEES.settlementRate * 100),
  stockExchangeTaxRate: toInput(DEFAULT_FEES.stockExchangeTaxRate * 100),
  vatRate: toInput(DEFAULT_FEES.vatRate * 100),
  capitalGainTaxRate: toInput(DEFAULT_FEES.capitalGainTaxRate * 100),
  dividendTaxRate: toInput(DEFAULT_FEES.dividendTaxRate * 100),
  custodyRate: toInput(DEFAULT_FEES.custodyRate * 100),
  custodyMinimumPerQuarter: toInput(DEFAULT_FEES.custodyMinimumPerQuarter),
}

function loadSaved() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}')
    return {
      form: { ...DEFAULT_FORM, ...saved.form },
      fees: { ...DEFAULT_FEE_INPUTS, ...saved.fees },
    }
  } catch {
    return { form: DEFAULT_FORM, fees: DEFAULT_FEE_INPUTS }
  }
}

/* ---------- small components ---------- */

function NumberInput({ id, value, onChange, suffix, allowNegative = false, placeholder = '0', ...rest }) {
  const pattern = allowNegative ? /^-?\d*[.,]?\d*$/ : /^\d*[.,]?\d*$/
  return (
    <div className="input">
      <input
        id={id}
        type="text"
        inputMode="decimal"
        autoComplete="off"
        spellCheck="false"
        placeholder={placeholder}
        value={value}
        onChange={(event) => {
          const next = event.target.value.replace(/\s/g, '')
          if (pattern.test(next)) onChange(next)
        }}
        onFocus={(event) => event.target.select()}
        {...rest}
      />
      {suffix && <span className="input-suffix">{suffix}</span>}
    </div>
  )
}

function Field({ label, htmlFor, action, hint, children }) {
  return (
    <div className="field">
      <div className="field-label">
        <label htmlFor={htmlFor}>{label}</label>
        {action}
      </div>
      {children}
      {hint && <p className="field-hint">{hint}</p>}
    </div>
  )
}

function Switch({ id, checked, onChange, label, description }) {
  return (
    <label className="switch-row" htmlFor={id}>
      <span className="switch-text">
        <span>{label}</span>
        {description && <small>{description}</small>}
      </span>
      <input id={id} type="checkbox" role="switch" checked={checked} onChange={(event) => onChange(event.target.checked)} />
      <span className="switch" aria-hidden="true" />
    </label>
  )
}

function Segmented({ value, options, onChange, label }) {
  return (
    <div className="segmented" role="radiogroup" aria-label={label}>
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          role="radio"
          aria-checked={value === option.value}
          className={value === option.value ? 'active' : ''}
          onClick={() => onChange(option.value)}
        >
          {option.label}
        </button>
      ))}
    </div>
  )
}

function Money({ value, signed = false }) {
  return (
    <span className="num">
      {signed ? fmtSigned(value) : fmt(value)}
      <span className="unit">MAD</span>
    </span>
  )
}

function Row({ label, children, tone, strong = false }) {
  return (
    <div className={`row${strong ? ' strong' : ''}`}>
      <span>{label}</span>
      <span className={tone ? `tone-${tone}` : undefined}>{children}</span>
    </div>
  )
}

/* ---------- settings sheet ---------- */

const FEE_FIELDS = [
  { group: 'Frais de transaction (achat et vente)' },
  { key: 'brokerageRate', label: 'Courtage', suffix: '%' },
  { key: 'settlementRate', label: 'Règlement-livraison', suffix: '%' },
  { key: 'stockExchangeTaxRate', label: 'Commission Bourse', suffix: '%' },
  { key: 'vatRate', label: 'TVA sur commissions', suffix: '%', hint: 'Laissez 0 si les taux ci-dessus sont déjà TTC.' },
  { group: 'Impôts' },
  { key: 'capitalGainTaxRate', label: 'Plus-value', suffix: '%' },
  { key: 'dividendTaxRate', label: 'Dividendes', suffix: '%' },
  { group: 'Droits de garde' },
  { key: 'custodyRate', label: 'Taux par trimestre', suffix: '%' },
  { key: 'custodyMinimumPerQuarter', label: 'Minimum par trimestre', suffix: 'MAD' },
]

function SettingsSheet({ open, onClose, values, onChange, onReset, transactionRate }) {
  const ref = useRef(null)

  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    if (open && !dialog.open) dialog.showModal()
    if (!open && dialog.open) dialog.close()
  }, [open])

  return (
    <dialog
      ref={ref}
      className="sheet"
      onClose={onClose}
      onClick={(event) => { if (event.target === ref.current) onClose() }}
      aria-labelledby="settings-title"
    >
      <div className="sheet-inner">
        <header className="sheet-header">
          <h2 id="settings-title">Barème</h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Fermer"><X /></button>
        </header>

        <div className="sheet-body">
          {FEE_FIELDS.map((field) => field.group ? (
            <h3 key={field.group} className="sheet-group">{field.group}</h3>
          ) : (
            <div className="sheet-field" key={field.key}>
              <label htmlFor={`fee-${field.key}`}>
                {field.label}
                {field.hint && <small>{field.hint}</small>}
              </label>
              <NumberInput
                id={`fee-${field.key}`}
                value={values[field.key]}
                onChange={(value) => onChange(field.key, value)}
                suffix={field.suffix}
              />
            </div>
          ))}
          <p className="sheet-note">
            Total par opération : <strong>{fmtRate(transactionRate)}</strong> à l'achat et à la vente.
            Comparez avec un avis d'opéré réel pour valider le barème.
          </p>
        </div>

        <footer className="sheet-footer">
          <button type="button" className="btn-ghost" onClick={onReset}>Valeurs par défaut</button>
          <button type="button" className="btn-primary" onClick={onClose}>Terminé</button>
        </footer>
      </div>
    </dialog>
  )
}

/* ---------- app ---------- */

const THEMES = ['auto', 'light', 'dark']
const THEME_LABEL = { auto: 'Thème : système', light: 'Thème : clair', dark: 'Thème : sombre' }

export default function App() {
  const [initial] = useState(loadSaved)
  const [form, setForm] = useState(initial.form)
  const [feeInputs, setFeeInputs] = useState(initial.fees)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [theme, setTheme] = useState(() => localStorage.getItem('casasim-theme') || 'auto')

  const set = (key) => (value) => setForm((current) => ({ ...current, [key]: value }))

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ form, fees: feeInputs }))
  }, [form, feeInputs])

  useEffect(() => {
    const root = document.documentElement
    if (theme === 'auto') root.removeAttribute('data-theme')
    else root.setAttribute('data-theme', theme)
    localStorage.setItem('casasim-theme', theme)
  }, [theme])

  const fees = useMemo(() => {
    const percent = (key) => Math.max(0, parse(feeInputs[key])) / 100
    return {
      brokerageRate: percent('brokerageRate'),
      settlementRate: percent('settlementRate'),
      stockExchangeTaxRate: percent('stockExchangeTaxRate'),
      vatRate: percent('vatRate'),
      capitalGainTaxRate: percent('capitalGainTaxRate'),
      dividendTaxRate: percent('dividendTaxRate'),
      custodyRate: percent('custodyRate'),
      custodyMinimumPerQuarter: Math.max(0, parse(feeInputs.custodyMinimumPerQuarter)),
    }
  }, [feeInputs])
  const transactionRate = getTransactionRate(fees)

  // Derived inputs
  const price = parse(form.price)
  const budget = parse(form.budget)
  const quantity = form.quantityMode === 'budget'
    ? maxQuantityForBudget(budget, price, fees)
    : Math.floor(parse(form.quantity))

  // Sale price and variation are linked: whichever was typed last drives the other.
  const salePrice = form.saleAnchor === 'price'
    ? parse(form.salePrice)
    : getSalePriceFromVariation(price, parse(form.variation))
  const variation = form.saleAnchor === 'price'
    ? getVariationPercent(price, salePrice)
    : parse(form.variation)
  const salePriceInput = form.saleAnchor === 'price' ? form.salePrice : (price > 0 ? toInput(salePrice) : '')
  const variationInput = form.saleAnchor === 'variation' ? form.variation : (price > 0 && form.salePrice !== '' ? toInput(variation) : '')

  const needsDuration = form.custodyOn || (form.dividendsOn && form.dividendMode === 'yield')

  const result = useMemo(() => calculateSimulation({
    purchasePrice: price,
    quantity,
    salePrice,
    holdingMonths: parse(form.holdingMonths),
    includeCustody: form.custodyOn,
    dividends: {
      enabled: form.dividendsOn,
      mode: form.dividendMode,
      yieldPercent: parse(form.dividendYield),
      perShare: parse(form.dividendPerShare),
    },
  }, fees), [price, quantity, salePrice, form, fees])

  const hasPosition = price > 0 && quantity > 0
  const hasSale = hasPosition && (form.saleAnchor === 'variation' || form.salePrice !== '')
  const isGain = result.finalNetProfit >= 0
  const leftover = form.quantityMode === 'budget' ? Math.max(0, budget - result.totalPurchaseCost) : 0

  const toggleQuantityMode = () => setForm((current) => {
    if (current.quantityMode === 'shares') {
      return { ...current, quantityMode: 'budget', budget: current.budget || (hasPosition ? toInput(result.totalPurchaseCost) : '') }
    }
    return { ...current, quantityMode: 'shares', quantity: quantity > 0 ? String(quantity) : current.quantity }
  })

  const resetFees = () => setFeeInputs(DEFAULT_FEE_INPUTS)
  const cycleTheme = () => setTheme((current) => THEMES[(THEMES.indexOf(current) + 1) % THEMES.length])
  const ThemeIcon = theme === 'dark' ? Moon : theme === 'light' ? Sun : Desktop

  return (
    <div className="app">
      <header className="bar">
        <div className="brand">
          <span className="logo" aria-hidden="true" />
          CasaSim
        </div>
        <div className="bar-actions">
          <button type="button" className="icon-btn" onClick={cycleTheme} aria-label={THEME_LABEL[theme]} title={THEME_LABEL[theme]}>
            <ThemeIcon />
          </button>
          <button type="button" className="icon-btn" onClick={() => setSettingsOpen(true)} aria-label="Barème des frais" title="Barème des frais">
            <GearSix />
          </button>
        </div>
      </header>

      <main className="layout">
        <section className="panel" aria-label="Simulation">
          {/* Achat */}
          <div className="group">
            <h2 className="group-title">Achat</h2>
            <div className="fields">
              <Field label="Prix par action" htmlFor="price">
                <NumberInput id="price" value={form.price} onChange={set('price')} suffix="MAD" autoFocus />
              </Field>

              {form.quantityMode === 'shares' ? (
                <Field
                  label="Quantité"
                  htmlFor="quantity"
                  action={<button type="button" className="link-btn" onClick={toggleQuantityMode}>Par budget</button>}
                >
                  <NumberInput
                    id="quantity"
                    value={form.quantity}
                    onChange={(value) => set('quantity')(value.replace(/[.,].*$/, ''))}
                    suffix="actions"
                  />
                </Field>
              ) : (
                <Field
                  label="Budget"
                  htmlFor="budget"
                  action={<button type="button" className="link-btn" onClick={toggleQuantityMode}>Par quantité</button>}
                  hint={price > 0 && budget > 0
                    ? <><strong>{quantity}</strong> action{quantity > 1 ? 's' : ''} · reste {fmt(leftover)} MAD</>
                    : 'Frais inclus'}
                >
                  <NumberInput id="budget" value={form.budget} onChange={set('budget')} suffix="MAD" />
                </Field>
              )}
            </div>

            <div className={`cost${hasPosition ? '' : ' is-empty'}`}>
              <div className="cost-main">
                <span>Total à payer</span>
                <strong className="num">{hasPosition ? fmt(result.totalPurchaseCost) : '—'}<span className="unit">MAD</span></strong>
              </div>
              <p className="cost-sub">
                {hasPosition
                  ? <>{fmt(result.grossPurchase)} + {fmt(result.purchaseFees)} de frais ({fmtRate(transactionRate)})</>
                  : 'Saisissez un prix et une quantité'}
              </p>
            </div>
          </div>

          {/* Vente */}
          <div className="group">
            <h2 className="group-title">Vente</h2>
            <div className="fields">
              <Field label="Prix de vente" htmlFor="sale-price">
                <NumberInput
                  id="sale-price"
                  value={salePriceInput}
                  onChange={(value) => setForm((current) => ({ ...current, salePrice: value, saleAnchor: 'price' }))}
                  suffix="MAD"
                />
              </Field>
              <Field label="Variation" htmlFor="variation">
                <NumberInput
                  id="variation"
                  value={variationInput}
                  onChange={(value) => setForm((current) => ({ ...current, variation: value, saleAnchor: 'variation' }))}
                  suffix="%"
                  allowNegative
                />
              </Field>
            </div>
          </div>

          {/* Options */}
          <div className="group">
            <h2 className="group-title">Options</h2>
            <div className="options">
              <Switch id="dividends" label="Dividendes" checked={form.dividendsOn} onChange={set('dividendsOn')} />
              {form.dividendsOn && (
                <div className="option-body">
                  <Segmented
                    label="Mode de saisie des dividendes"
                    value={form.dividendMode}
                    onChange={set('dividendMode')}
                    options={[{ value: 'yield', label: 'Rendement annuel' }, { value: 'perShare', label: 'Par action' }]}
                  />
                  {form.dividendMode === 'yield' ? (
                    <Field label="Rendement annuel brut" htmlFor="dividend-yield">
                      <NumberInput id="dividend-yield" value={form.dividendYield} onChange={set('dividendYield')} suffix="%" />
                    </Field>
                  ) : (
                    <Field label="Total brut par action sur la période" htmlFor="dividend-per-share">
                      <NumberInput id="dividend-per-share" value={form.dividendPerShare} onChange={set('dividendPerShare')} suffix="MAD" />
                    </Field>
                  )}
                </div>
              )}

              <Switch id="custody" label="Droits de garde" checked={form.custodyOn} onChange={set('custodyOn')} />

              {needsDuration && (
                <div className="option-body">
                  <Field label="Durée de détention" htmlFor="holding">
                    <NumberInput id="holding" value={form.holdingMonths} onChange={(value) => set('holdingMonths')(value.replace(/[.,].*$/, ''))} suffix="mois" />
                  </Field>
                </div>
              )}
            </div>
          </div>
        </section>

        <aside className="summary" aria-live="polite" aria-label="Résultat">
          {!hasSale ? (
            <div className="summary-empty">
              <span className="summary-label">Bénéfice net</span>
              <strong className="hero num">—</strong>
              <p>{hasPosition ? 'Saisissez un prix de vente ou une variation.' : 'Saisissez un prix et une quantité.'}</p>
            </div>
          ) : (
            <>
              <span className="summary-label">Bénéfice net</span>
              <strong className={`hero num tone-${isGain ? 'pos' : 'neg'}`}>
                {fmtSigned(result.finalNetProfit)}<span className="unit">MAD</span>
              </strong>
              <p className="hero-sub">
                <span className={`pill tone-${isGain ? 'pos' : 'neg'}`}>{fmtSigned(result.netRoi)} %</span>
                après frais et impôts
              </p>

              <div className="rows">
                <Row label="Vous payez"><Money value={result.totalPurchaseCost} /></Row>
                <Row label="Vous recevez"><Money value={result.netSaleAmount} /></Row>
                {result.capitalGainTax > 0 && (
                  <Row label={`Impôt plus-value (${fmtRate(fees.capitalGainTaxRate)})`}><Money value={-result.capitalGainTax} signed /></Row>
                )}
                {form.dividendsOn && <Row label="Dividendes nets"><Money value={result.netDividends} signed /></Row>}
                {form.custodyOn && <Row label="Droits de garde"><Money value={-result.custodyFees} signed /></Row>}
              </div>

              <div className="breakeven">
                <span>Seuil de rentabilité</span>
                <span className="num">
                  {fmt(result.breakEvenSalePrice)}<span className="unit">MAD</span>
                  <small>{fmtSigned(result.requiredIncreasePercent)} %</small>
                </span>
              </div>

              <details className="details">
                <summary>Détail des frais <CaretDown /></summary>
                <div className="details-body">
                  <div>
                    <h3>Achat · {result.quantity} × {fmt(result.purchasePrice)}</h3>
                    <Row label="Montant brut"><Money value={result.grossPurchase} /></Row>
                    <Row label={`Courtage ${fmtRate(fees.brokerageRate)}`}><Money value={result.purchaseBrokerage} /></Row>
                    <Row label={`Règlement-livraison ${fmtRate(fees.settlementRate)}`}><Money value={result.purchaseSettlement} /></Row>
                    <Row label={`Commission Bourse ${fmtRate(fees.stockExchangeTaxRate)}`}><Money value={result.purchaseStockExchangeTax} /></Row>
                    {fees.vatRate > 0 && <Row label={`TVA ${fmtRate(fees.vatRate)}`}><Money value={result.purchaseVat} /></Row>}
                    <Row label="Total débité" strong><Money value={result.totalPurchaseCost} /></Row>
                  </div>
                  <div>
                    <h3>Vente · {result.quantity} × {fmt(result.salePrice)}</h3>
                    <Row label="Montant brut"><Money value={result.grossSale} /></Row>
                    <Row label={`Courtage ${fmtRate(fees.brokerageRate)}`}><Money value={result.saleBrokerage} /></Row>
                    <Row label={`Règlement-livraison ${fmtRate(fees.settlementRate)}`}><Money value={result.saleSettlement} /></Row>
                    <Row label={`Commission Bourse ${fmtRate(fees.stockExchangeTaxRate)}`}><Money value={result.saleStockExchangeTax} /></Row>
                    {fees.vatRate > 0 && <Row label={`TVA ${fmtRate(fees.vatRate)}`}><Money value={result.saleVat} /></Row>}
                    <Row label="Total crédité" strong><Money value={result.netSaleAmount} /></Row>
                  </div>
                  <div>
                    <h3>Résultat</h3>
                    <Row label="Plus-value avant impôt"><Money value={result.capitalGainBeforeTax} signed /></Row>
                    <Row label="Impôt plus-value"><Money value={-result.capitalGainTax} signed /></Row>
                    {form.dividendsOn && (
                      <>
                        <Row label="Dividendes bruts"><Money value={result.grossDividends} signed /></Row>
                        <Row label={`Impôt dividendes ${fmtRate(fees.dividendTaxRate)}`}><Money value={-result.dividendTax} signed /></Row>
                      </>
                    )}
                    {form.custodyOn && (
                      <Row label={`Droits de garde · ${result.custodyQuarters} trim.`}><Money value={-result.custodyFees} signed /></Row>
                    )}
                    <Row label="Bénéfice net" strong><Money value={result.finalNetProfit} signed /></Row>
                  </div>
                </div>
              </details>
            </>
          )}
        </aside>
      </main>

      <SettingsSheet
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        values={feeInputs}
        onChange={(key, value) => setFeeInputs((current) => ({ ...current, [key]: value }))}
        onReset={resetFees}
        transactionRate={transactionRate}
      />
    </div>
  )
}
