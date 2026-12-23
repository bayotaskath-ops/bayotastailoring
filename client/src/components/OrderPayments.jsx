import { useRef, useState } from 'react'
import Icon from './Icon.jsx'
import PaymentReceipt from './PaymentReceipt.jsx'
import { formatPhp } from '../services/garmentItems.js'
import { createLocalId } from '../services/garmentItems.js'
import {
  calculateOrderTotalCents,
  getOrderPaymentSummary,
  PAYMENT_METHODS,
  PAYMENT_TYPES,
  recordPayment,
} from '../services/paymentStorage.js'
import { hasPermission, STAFF_PERMISSIONS } from '../services/staffPermissions.js'
import { recordActivity } from '../services/activityLogStorage.js'

function localDateTimeValue() {
  const now = new Date()
  now.setMinutes(now.getMinutes() - now.getTimezoneOffset())
  return now.toISOString().slice(0, 16)
}

function createEmptyDraft(activeStaff) {
  return {
    amount: '',
    paymentDateTime: localDateTimeValue(),
    paymentMethod: 'Cash',
    paymentType: 'Partial Payment',
    remarks: '',
    recordedBy: activeStaff?.fullName || 'Local user',
  }
}

const formatMoney = (cents) => formatPhp(cents / 100)
const formatBalance = (cents) =>
  cents < 0
    ? `Credit ${formatMoney(Math.abs(cents))}`
    : formatMoney(cents)

const statusClass = (status) =>
  `payment-status payment-status--${status.toLowerCase().replaceAll(' ', '-')}`

const formatDateTime = (value) =>
  new Intl.DateTimeFormat('en-PH', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(value))

function OrderPayments({
  activeStaff,
  order,
  onPaymentsChanged,
  payments,
  paymentsError,
}) {
  const canRecord = hasPermission(activeStaff, STAFF_PERMISSIONS.PAYMENTS_RECORD)
  const [isFormOpen, setIsFormOpen] = useState(false)
  const [draft, setDraft] = useState(() => createEmptyDraft(activeStaff))
  const [requestId, setRequestId] = useState(() => createLocalId('payment-attempt'))
  const [isSaving, setIsSaving] = useState(false)
  const [saveError, setSaveError] = useState('')
  const [feedback, setFeedback] = useState('')
  const [selectedPayment, setSelectedPayment] = useState(null)
  const submitLock = useRef(false)
  const orderTotalCents = calculateOrderTotalCents(order.items ?? [])
  const summary = paymentsError
    ? null
    : getOrderPaymentSummary(payments, order.orderId, orderTotalCents)
  const orderPayments = payments
    .filter((payment) => payment.orderId === order.orderId)
    .sort(
      (left, right) =>
        left.paymentDateTime.localeCompare(right.paymentDateTime) ||
        left.createdAt.localeCompare(right.createdAt),
    )

  const updateDraft = (field, value) => {
    setDraft((current) => ({ ...current, [field]: value }))
    setSaveError('')
  }

  const openForm = () => {
    if (!canRecord) {
      setSaveError('You do not have permission to record payments.')
      return
    }
    setDraft(createEmptyDraft(activeStaff))
    setRequestId(createLocalId('payment-attempt'))
    setSaveError('')
    setFeedback('')
    setIsFormOpen(true)
  }

  const closeForm = () => {
    setDraft(createEmptyDraft(activeStaff))
    setSaveError('')
    setIsFormOpen(false)
  }

  const submitPayment = (event) => {
    event.preventDefault()
    if (!canRecord) {
      setSaveError('You do not have permission to record payments.')
      return
    }
    if (submitLock.current || isSaving || !summary) {
      return
    }

    submitLock.current = true
    setIsSaving(true)
    setSaveError('')
    try {
      const payment = recordPayment(order.orderId, {
        ...draft,
        requestId,
        recordedByStaffId: activeStaff?.staffId ?? null,
        recordedByStaffName: activeStaff?.fullName ?? draft.recordedBy,
        recordedByRole: activeStaff?.role ?? null,
      })
      onPaymentsChanged()
      recordActivity(activeStaff, {
        actionType: 'Payment recorded',
        description: `${payment.receiptNumber} was recorded for ${order.orderId}.`,
        relatedId: payment.receiptNumber,
      })
      recordActivity(activeStaff, {
        actionType: 'Receipt generated',
        description: `${payment.receiptNumber} was generated.`,
        relatedId: payment.receiptNumber,
      })
      setFeedback(`${payment.receiptNumber} was recorded successfully.`)
      setIsFormOpen(false)
    } catch (error) {
      setSaveError(error.message || 'The payment could not be recorded.')
    } finally {
      submitLock.current = false
      setIsSaving(false)
    }
  }

  return (
    <section aria-labelledby="order-payments-title" className="customer-card order-payments-card">
      <div className="customer-section-heading">
        <div>
          <p className="customer-eyebrow">PAYMENT MANAGEMENT</p>
          <h2 id="order-payments-title">Payments and balance</h2>
          <p>Payment history is stored locally and does not change order production status.</p>
        </div>
        {!paymentsError && canRecord && summary?.remainingBalanceCents > 0 && !isFormOpen && (
          <button
            className="customer-button customer-button--primary"
            onClick={openForm}
            type="button"
          >
            <Icon name="plus" size={16} />
            Record a payment
          </button>
        )}
      </div>

      {paymentsError ? (
        <div className="customer-alert customer-alert--error" role="alert">
          <Icon name="alert" size={17} />
          <span>{paymentsError} Saved payment history was not changed.</span>
        </div>
      ) : (
        <>
          <dl className="order-payment-summary">
            <div>
              <dt>Order total</dt>
              <dd>{formatMoney(summary.orderTotalCents)}</dd>
            </div>
            <div>
              <dt>Total paid</dt>
              <dd>{formatMoney(summary.totalPaidCents)}</dd>
            </div>
            <div>
              <dt>Remaining balance</dt>
              <dd>{formatBalance(summary.remainingBalanceCents)}</dd>
            </div>
            <div>
              <dt>Payment status</dt>
              <dd><span className={statusClass(summary.paymentStatus)}>{summary.paymentStatus}</span></dd>
            </div>
          </dl>
          {summary.remainingBalanceCents <= 0 && (
            <p className="payment-balance-note">
              No additional payment can be recorded while this order has no remaining balance.
              Historical payments stay unchanged if the order total is edited.
            </p>
          )}
        </>
      )}

      {feedback && (
        <div className="customer-alert customer-alert--success" role="status">
          <Icon name="checkCircle" size={17} />
          {feedback}
        </div>
      )}

      {isFormOpen && summary && (
        <form className="payment-entry-form" onSubmit={submitPayment}>
          <div className="payment-entry-heading">
            <h3>Record payment</h3>
            <p>Balance before payment: <strong>{formatBalance(summary.remainingBalanceCents)}</strong></p>
          </div>
          <div className="payment-entry-grid">
            <label className="customer-field">
              <span>Amount received (PHP) *</span>
              <input
                autoFocus
                max={(summary.remainingBalanceCents / 100).toFixed(2)}
                min="0.01"
                onChange={(event) => updateDraft('amount', event.target.value)}
                required
                step="0.01"
                type="number"
                value={draft.amount}
              />
            </label>
            <label className="customer-field">
              <span>Payment date and time *</span>
              <input
                onChange={(event) => updateDraft('paymentDateTime', event.target.value)}
                required
                type="datetime-local"
                value={draft.paymentDateTime}
              />
            </label>
            <label className="customer-field">
              <span>Payment method *</span>
              <select
                onChange={(event) => updateDraft('paymentMethod', event.target.value)}
                required
                value={draft.paymentMethod}
              >
                {PAYMENT_METHODS.map((method) => <option key={method}>{method}</option>)}
              </select>
            </label>
            <label className="customer-field">
              <span>Payment type *</span>
              <select
                onChange={(event) => updateDraft('paymentType', event.target.value)}
                required
                value={draft.paymentType}
              >
                {PAYMENT_TYPES.map((type) => <option key={type}>{type}</option>)}
              </select>
            </label>
            <label className="customer-field">
              <span>Recorded by *</span>
              <input
                maxLength={80}
                readOnly
                required
                value={draft.recordedBy}
              />
            </label>
            <label className="customer-field payment-entry-remarks">
              <span>Remarks (optional)</span>
              <textarea
                maxLength={1000}
                onChange={(event) => updateDraft('remarks', event.target.value)}
                rows={3}
                value={draft.remarks}
              />
            </label>
          </div>
          {saveError && (
            <div className="customer-alert customer-alert--error" role="alert">
              <Icon name="alert" size={17} />
              {saveError}
            </div>
          )}
          <div className="customer-form-actions">
            <button
              className="customer-button customer-button--secondary"
              disabled={isSaving}
              onClick={closeForm}
              type="button"
            >
              Cancel
            </button>
            <button
              className="customer-button customer-button--primary"
              disabled={isSaving}
              type="submit"
            >
              {isSaving ? 'Saving…' : 'Save payment'}
            </button>
          </div>
        </form>
      )}

      <section aria-labelledby="payment-history-title" className="payment-history-section">
        <div className="payment-history-heading">
          <h3 id="payment-history-title">Payment history</h3>
          <span>{orderPayments.length} {orderPayments.length === 1 ? 'payment' : 'payments'}</span>
        </div>
        {paymentsError ? null : orderPayments.length === 0 ? (
          <div className="payment-history-empty">
            <strong>No payments recorded</strong>
            <p>Payments added to this order will appear here with their receipts.</p>
          </div>
        ) : (
          <ol className="payment-history-list">
            {orderPayments.map((payment) => (
              <li key={payment.receiptNumber}>
                <div className="payment-history-main">
                  <strong>{payment.receiptNumber}</strong>
                  <time dateTime={payment.paymentDateTime}>
                    {formatDateTime(payment.paymentDateTime)}
                  </time>
                  <span>{payment.paymentMethod} · {payment.paymentType}</span>
                  <span>Recorded by {payment.recordedBy}</span>
                  {payment.recordedByStaffId && (
                    <span>
                      Staff {payment.recordedByStaffId}
                      {payment.recordedByStaffName ? ` · ${payment.recordedByStaffName}` : ''}
                      {payment.recordedByRole ? ` · ${payment.recordedByRole}` : ''}
                    </span>
                  )}
                  {payment.remarks && <p>{payment.remarks}</p>}
                </div>
                <div className="payment-history-amount">
                  <strong>{formatMoney(payment.amountCents)}</strong>
                  <button
                    className="customer-text-button"
                    onClick={() => setSelectedPayment(payment)}
                    type="button"
                  >
                    Open receipt
                  </button>
                </div>
              </li>
            ))}
          </ol>
        )}
      </section>

      {selectedPayment && (
        <PaymentReceipt
          onClose={() => setSelectedPayment(null)}
          payment={selectedPayment}
        />
      )}
    </section>
  )
}

export default OrderPayments
