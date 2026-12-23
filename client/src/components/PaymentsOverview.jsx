import { useState } from 'react'
import Icon from './Icon.jsx'
import PaymentOverviewCards from './PaymentOverviewCards.jsx'
import PaymentReceipt from './PaymentReceipt.jsx'
import { formatPhp } from '../services/garmentItems.js'
import { loadOrderData } from '../services/orderStorage.js'
import {
  calculateOrderTotalCents,
  getOrderPaymentSummary,
  getPaymentOverview,
  loadPaymentData,
  PAYMENT_METHODS,
  PAYMENT_TYPES,
} from '../services/paymentStorage.js'
import { loadCustomerData } from '../services/customerStorage.js'

function getInitialData() {
  const data = {
    orders: [],
    payments: [],
    customers: [],
    orderError: '',
    paymentError: '',
    customerError: '',
  }

  try {
    data.orders = loadOrderData().orders
  } catch (error) {
    data.orderError = error.message
  }
  try {
    data.payments = loadPaymentData().payments
  } catch (error) {
    data.paymentError = error.message
  }
  try {
    data.customers = loadCustomerData().customers
  } catch (error) {
    data.customerError = error.message
  }

  return data
}

const formatMoney = (cents) => formatPhp(cents / 100)
const formatBalance = (cents) =>
  cents < 0
    ? `Credit ${formatMoney(Math.abs(cents))}`
    : formatMoney(cents)

const paymentStatusClass = (status) =>
  `payment-status payment-status--${status.toLowerCase().replaceAll(' ', '-')}`

const formatDateTime = (value) =>
  new Intl.DateTimeFormat('en-PH', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(value))

function PaymentsOverview({ onOpenOrder }) {
  const [data] = useState(getInitialData)
  const [selectedPayment, setSelectedPayment] = useState(null)
  const customerById = new Map(
    data.customers.map((customer) => [customer.customerId, customer]),
  )

  let overview = null
  let calculationError = ''
  if (!data.orderError && !data.paymentError) {
    try {
      overview = getPaymentOverview(data.orders, data.payments)
    } catch (error) {
      calculationError = error.message
    }
  }

  const errorMessage =
    data.orderError || data.paymentError || calculationError
  const balances = errorMessage
    ? []
    : data.orders
        .map((order) => ({
          order,
          summary: getOrderPaymentSummary(
            data.payments,
            order.orderId,
            calculateOrderTotalCents(order.items ?? []),
          ),
        }))
        .filter(({ summary }) => summary.remainingBalanceCents > 0)
        .sort(
          (left, right) =>
            right.summary.remainingBalanceCents -
            left.summary.remainingBalanceCents,
        )
  const paymentHistory = [...data.payments].sort(
    (left, right) =>
      right.paymentDateTime.localeCompare(left.paymentDateTime) ||
      right.createdAt.localeCompare(left.createdAt),
  )
  const paymentBreakdowns = [
    { title: 'Payment methods', field: 'paymentMethod', options: PAYMENT_METHODS },
    { title: 'Payment types', field: 'paymentType', options: PAYMENT_TYPES },
  ].map(({ title, field, options }) => ({
    title,
    items: options.map((label) => {
      const matchingPayments = data.payments.filter(
        (payment) => payment[field] === label,
      )
      const amountCents = matchingPayments.reduce(
        (total, payment) => total + payment.amountCents,
        0,
      )

      return {
        label,
        amountCents,
        count: matchingPayments.length,
        percentage:
          overview?.totalReceivedCents > 0
            ? (amountCents / overview.totalReceivedCents) * 100
            : 0,
      }
    }),
  }))

  return (
    <section className="payments-overview">
      <header className="customer-page-header payments-page-header">
        <div>
          <p className="customer-eyebrow">YOUR COLLECTIONS</p>
          <h1 id="payments-overview-title">Payments</h1>
          <p>Track every payment, see what is still due, and reopen receipts.</p>
        </div>
        <div className="payment-header-summary">
          <span className="payment-header-icon"><Icon name="wallet" size={19} /></span>
          <span>
            <small>Saved transactions</small>
            <strong>{paymentHistory.length}</strong>
          </span>
        </div>
      </header>

      <div className="customer-local-notice">
        <span className="customer-local-indicator" />
        <div>
          <strong>Actual payment records · this browser only</strong>
          <span>Payment figures come from saved order and payment histories. They are not synchronized across devices.</span>
        </div>
      </div>

      {data.customerError && (
        <div className="customer-alert customer-alert--error" role="alert">
          <Icon name="alert" size={17} />
          <span>Customer names could not be loaded. Existing receipt snapshots remain available. {data.customerError}</span>
        </div>
      )}

      {errorMessage ? (
        <div className="customer-alert customer-alert--error" role="alert">
          <Icon name="alert" size={17} />
          <span>{errorMessage} Payment totals are not displayed, and saved records were not changed.</span>
        </div>
      ) : (
        <>
          <PaymentOverviewCards overview={overview} />

          <section aria-label="Payment breakdown" className="payment-breakdown-section">
            <div className="payment-breakdown-heading">
              <div>
                <p className="customer-eyebrow">COLLECTION MIX</p>
                <h2>Where payments come from</h2>
                <p>Actual recorded amounts, grouped by method and payment type.</p>
              </div>
              <span>{formatMoney(overview.totalReceivedCents)} received</span>
            </div>
            {overview.totalReceivedCents === 0 ? (
              <div className="payment-breakdown-empty">
                <Icon name="creditCard" size={20} />
                <span>Breakdowns will appear after your first payment is recorded.</span>
              </div>
            ) : (
              <div className="payment-breakdown-grid">
                {paymentBreakdowns.map((group) => (
                  <article className="payment-breakdown-card" key={group.title}>
                    <h3>{group.title}</h3>
                    <ul>
                      {group.items.map((item) => (
                        <li key={item.label}>
                          <div className="payment-breakdown-label">
                            <strong>{item.label}</strong>
                            <span>
                              {item.count} {item.count === 1 ? 'transaction' : 'transactions'}
                            </span>
                          </div>
                          <div className="payment-breakdown-value">
                            <strong>{formatMoney(item.amountCents)}</strong>
                            <span>{item.percentage.toFixed(0)}%</span>
                          </div>
                          <div
                            aria-label={`${item.label}: ${item.percentage.toFixed(0)}% of payments`}
                            aria-valuemax="100"
                            aria-valuemin="0"
                            aria-valuenow={Math.round(item.percentage)}
                            className="payment-breakdown-track"
                            role="progressbar"
                          >
                            <span style={{ width: `${item.percentage}%` }} />
                          </div>
                        </li>
                      ))}
                    </ul>
                  </article>
                ))}
              </div>
            )}
          </section>

          <section aria-labelledby="outstanding-orders-title" className="customer-card payment-outstanding-card">
            <div className="customer-directory-heading">
              <div>
                <h2 id="outstanding-orders-title">Orders with a remaining balance</h2>
                <p>Payment status is independent of the order’s production status.</p>
              </div>
              <span className="customer-count-pill">
                {balances.length} {balances.length === 1 ? 'order' : 'orders'}
              </span>
            </div>
            {balances.length === 0 ? (
              <div className="payment-history-empty">
                <strong>No outstanding balances</strong>
                <p>Orders with a remaining balance will appear here.</p>
              </div>
            ) : (
              <ul className="payment-balance-list">
                {balances.map(({ order, summary }) => {
                  const customer = customerById.get(order.customerId)
                  return (
                    <li key={order.orderId}>
                      <div>
                        <button
                          className="order-link-button"
                          onClick={() => onOpenOrder(order.orderId)}
                          type="button"
                        >
                          {order.orderId}
                        </button>
                        <span>{customer?.fullName ?? order.customerId}</span>
                      </div>
                      <span className={paymentStatusClass(summary.paymentStatus)}>
                        {summary.paymentStatus}
                      </span>
                      <div className="payment-balance-values">
                        <span>Paid {formatMoney(summary.totalPaidCents)}</span>
                        <strong>Due {formatBalance(summary.remainingBalanceCents)}</strong>
                      </div>
                      <button
                        className="customer-button customer-button--secondary"
                        onClick={() => onOpenOrder(order.orderId)}
                        type="button"
                      >
                        Open order
                      </button>
                    </li>
                  )
                })}
              </ul>
            )}
          </section>

          <section aria-labelledby="all-payment-history-title" className="customer-card payment-overview-history-card">
            <div className="customer-directory-heading">
              <div>
                <h2 id="all-payment-history-title">Payment history</h2>
                <p>Reopen a saved receipt to review or print the original transaction snapshot.</p>
              </div>
              <span className="customer-count-pill">
                {paymentHistory.length} {paymentHistory.length === 1 ? 'payment' : 'payments'}
              </span>
            </div>
            {paymentHistory.length === 0 ? (
              <div className="payment-history-empty">
                <strong>No payments recorded yet</strong>
                <p>Payments recorded from an order’s details page will appear here.</p>
              </div>
            ) : (
              <ul className="payment-overview-history">
                {paymentHistory.map((payment) => (
                  <li key={payment.receiptNumber}>
                    <div>
                      <strong>{payment.receiptSnapshot.receiptNumber}</strong>
                      <span>
                        {payment.receiptSnapshot.customer.fullName} ·{' '}
                        {payment.receiptSnapshot.order.orderId}
                      </span>
                      <span className="payment-history-details">
                        <span>{payment.receiptSnapshot.paymentMethod}</span>
                        <span>{payment.receiptSnapshot.paymentType}</span>
                      </span>
                      <time dateTime={payment.receiptSnapshot.paymentDateTime}>
                        {formatDateTime(payment.receiptSnapshot.paymentDateTime)}
                      </time>
                    </div>
                    <strong>{formatMoney(payment.receiptSnapshot.paymentAmountCents)}</strong>
                    <button
                      className="customer-text-button"
                      onClick={() => setSelectedPayment(payment)}
                      type="button"
                    >
                      Open receipt
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}

      {selectedPayment && (
        <PaymentReceipt
          onClose={() => setSelectedPayment(null)}
          payment={selectedPayment}
        />
      )}
    </section>
  )
}

export default PaymentsOverview
