import { formatPhp } from '../services/garmentItems.js'

function PaymentOverviewCards({ overview }) {
  const cards = [
    {
      label: 'Total payments received',
      value: formatPhp(overview.totalReceivedCents / 100),
      tone: 'sage',
    },
    {
      label: 'Total outstanding balances',
      value: formatPhp(overview.totalOutstandingCents / 100),
      tone: 'rose',
    },
    { label: 'Unpaid orders', value: overview.unpaidOrders, tone: 'sand' },
    {
      label: 'Partially paid orders',
      value: overview.partiallyPaidOrders,
      tone: 'blue',
    },
    {
      label: 'Fully paid orders',
      value: overview.fullyPaidOrders,
      tone: 'slate',
    },
  ]

  return (
    <section aria-label="Actual payment overview" className="payment-overview-grid">
      {cards.map((card) => (
        <article
          className={`payment-overview-stat payment-overview-stat--${card.tone}`}
          key={card.label}
        >
          <span>{card.label}</span>
          <strong>{card.value}</strong>
        </article>
      ))}
    </section>
  )
}

export default PaymentOverviewCards
