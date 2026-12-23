import { useRef } from 'react'
import Icon from './Icon.jsx'
import { formatPhp } from '../services/garmentItems.js'
import useDialogFocus from '../hooks/useDialogFocus.js'

const formatDateTime = (value) =>
  new Intl.DateTimeFormat('en-PH', {
    dateStyle: 'long',
    timeStyle: 'short',
  }).format(new Date(value))

const formatMoney = (cents) => formatPhp(cents / 100)

function PaymentReceipt({ payment, onClose }) {
  const receipt = payment.receiptSnapshot
  const dialogRef = useRef(null)
  useDialogFocus(dialogRef, onClose, payment.receiptNumber)

  return (
    <div className="payment-receipt-backdrop">
      <section
        ref={dialogRef}
        aria-labelledby="payment-receipt-title"
        aria-modal="true"
        className="payment-receipt-dialog"
        role="dialog"
      >
        <div className="payment-receipt-actions">
          <button
            className="customer-button customer-button--secondary"
            onClick={onClose}
            type="button"
          >
            Close receipt
          </button>
          <button
            className="customer-button customer-button--primary"
            onClick={() => window.print()}
            type="button"
          >
            <Icon name="creditCard" size={16} />
            Print receipt
          </button>
        </div>

        <article
          aria-label={`Receipt ${receipt.receiptNumber}`}
          className="payment-receipt-print"
        >
          <header className="payment-receipt-header">
            <p className="customer-eyebrow">PAYMENT RECEIPT</p>
            <h2 id="payment-receipt-title">{receipt.businessName}</h2>
            <strong>{receipt.receiptNumber}</strong>
            <time dateTime={receipt.paymentDateTime}>
              {formatDateTime(receipt.paymentDateTime)}
            </time>
          </header>

          <section className="payment-receipt-parties">
            <div>
              <h3>Received from</h3>
              <strong>{receipt.customer.fullName}</strong>
              <span>{receipt.customer.customerId}</span>
              {receipt.customer.contactNumber && (
                <span>{receipt.customer.contactNumber}</span>
              )}
              {receipt.customer.address && <span>{receipt.customer.address}</span>}
            </div>
            <div>
              <h3>Order</h3>
              <strong>{receipt.order.orderId}</strong>
              <span>{receipt.order.queueNumber}</span>
            </div>
          </section>

          <section className="payment-receipt-items">
            <h3>Garment items at time of payment</h3>
            {receipt.order.items.length === 0 ? (
              <p>No garment item details were recorded for this order.</p>
            ) : (
              <div className="payment-receipt-table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th scope="col">Garment</th>
                      <th scope="col">Description</th>
                      <th scope="col">Qty</th>
                      <th scope="col">Subtotal</th>
                    </tr>
                  </thead>
                  <tbody>
                    {receipt.order.items.map((item, index) => (
                      <tr key={`${item.name}-${index}`}>
                        <td>
                          <strong>{item.name}</strong>
                          {(item.fabric || item.color) && (
                            <span>
                              {[item.fabric, item.color].filter(Boolean).join(' · ')}
                            </span>
                          )}
                        </td>
                        <td>{item.description || '—'}</td>
                        <td>{item.quantity}</td>
                        <td>{formatMoney(item.subtotalCents)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <dl className="payment-receipt-totals">
            <div>
              <dt>Order total</dt>
              <dd>{formatMoney(receipt.order.totalCents)}</dd>
            </div>
            <div>
              <dt>Previously paid</dt>
              <dd>{formatMoney(receipt.previousAmountPaidCents)}</dd>
            </div>
            <div className="payment-receipt-current-payment">
              <dt>Payment received</dt>
              <dd>{formatMoney(receipt.paymentAmountCents)}</dd>
            </div>
            <div>
              <dt>Total paid after transaction</dt>
              <dd>{formatMoney(receipt.totalPaidCents)}</dd>
            </div>
            <div>
              <dt>Remaining balance after transaction</dt>
              <dd>{formatMoney(receipt.remainingBalanceCents)}</dd>
            </div>
          </dl>

          <dl className="payment-receipt-payment-details">
            <div><dt>Payment method</dt><dd>{receipt.paymentMethod}</dd></div>
            <div><dt>Payment type</dt><dd>{receipt.paymentType}</dd></div>
            <div><dt>Recorded by</dt><dd>{receipt.recordedBy}</dd></div>
            {receipt.recordedByStaffId && (
              <div>
                <dt>Staff attribution</dt>
                <dd>
                  {receipt.recordedByStaffId}
                  {receipt.recordedByStaffName ? ` · ${receipt.recordedByStaffName}` : ''}
                  {receipt.recordedByRole ? ` · ${receipt.recordedByRole}` : ''}
                </dd>
              </div>
            )}
          </dl>
          {receipt.remarks && (
            <section className="payment-receipt-remarks">
              <h3>Remarks</h3>
              <p>{receipt.remarks}</p>
            </section>
          )}

          <footer className="payment-receipt-footer">
            Thank you for choosing Bayotas Tailoring.
          </footer>
        </article>
      </section>
    </div>
  )
}

export default PaymentReceipt
