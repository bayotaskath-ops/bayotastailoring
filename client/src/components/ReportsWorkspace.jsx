import { useMemo, useState } from 'react'
import Icon from './Icon.jsx'
import { formatPhp } from '../services/garmentItems.js'
import {
  calculateReportData,
  REPORT_PERIODS,
  reportDataToCsv,
} from '../services/reportService.js'

function ReportsWorkspace() {
  const [period, setPeriod] = useState('This month')
  const [customStart, setCustomStart] = useState('')
  const [customEnd, setCustomEnd] = useState('')
  const report = useMemo(
    () => calculateReportData(period, customStart, customEnd),
    [period, customStart, customEnd],
  )

  const downloadCsv = () => {
    const csv = `\uFEFF${reportDataToCsv(report)}`
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    const periodSlug = report.period.toLowerCase().replaceAll(' ', '-')
    const start = report.range.start || 'all-dates'
    const end = report.range.end || 'all-dates'
    link.download = `bayotas-report-${periodSlug}-${start}-to-${end}.csv`
    document.body.appendChild(link)
    link.click()
    window.setTimeout(() => {
      link.remove()
      URL.revokeObjectURL(url)
    }, 1000)
  }

  const periodLabel =
    report.range.start && report.range.end
      ? `${report.range.start} to ${report.range.end}`
      : 'All available dates'
  const statusEntries = Object.entries(report.orders.statusCounts)
  const maxStatusCount = Math.max(...statusEntries.map(([, count]) => count), 0)
  const statusChartLabel = statusEntries
    .map(([status, count]) => `${status}: ${count} ${count === 1 ? 'order' : 'orders'}`)
    .join('; ')

  return (
    <div className="workspace-page reports-workspace">
      <header className="workspace-page-heading">
        <div>
          <p className="eyebrow">BAYOTAS TAILORING</p>
          <h1>Reports</h1>
          <p>Clear insights. Better decisions. Stronger business.</p>
        </div>
        <div className="workspace-header-actions">
          {report.orders.total > 0 || report.payments.history.length > 0 ? (
            <button className="customer-button customer-button--secondary" onClick={downloadCsv} type="button">
              <Icon name="reports" size={16} /> Download CSV
            </button>
          ) : null}
          <button className="customer-button customer-button--primary" onClick={() => window.print()} type="button">
            <Icon name="orders" size={16} /> Print report
          </button>
        </div>
      </header>

      <section className="workspace-filter-card">
        <label className="customer-field">
          <span>Reporting period</span>
          <select onChange={(event) => setPeriod(event.target.value)} value={period}>
            {REPORT_PERIODS.map((option) => <option key={option}>{option}</option>)}
          </select>
        </label>
        {period === 'Custom range' && (
          <>
            <label className="customer-field">
              <span>Start date</span>
              <input type="date" value={customStart} onChange={(event) => setCustomStart(event.target.value)} />
            </label>
            <label className="customer-field">
              <span>End date</span>
              <input type="date" value={customEnd} onChange={(event) => setCustomEnd(event.target.value)} />
            </label>
          </>
        )}
        <div className="workspace-period-label">
          <span>Selected period</span>
          <strong>{periodLabel}</strong>
        </div>
      </section>

      {report.errors.length > 0 && (
        <div className="customer-alert customer-alert--error" role="alert">
          <Icon name="alert" size={17} />
          <span>Some report data could not be loaded: {report.errors.join(' ')}</span>
        </div>
      )}

      <section className="workspace-metrics-grid" aria-label="Report summary">
        <article><span>Total customers</span><strong>{report.customers.total}</strong></article>
        <article><span>New customers</span><strong>{report.customers.new}</strong></article>
        <article><span>Total orders</span><strong>{report.orders.total}</strong></article>
        <article><span>Payments received</span><strong>{formatPhp(report.payments.totalCents / 100)}</strong></article>
        <article><span>Outstanding balance</span><strong>{formatPhp(report.payments.outstandingCents / 100)}</strong></article>
        <article><span>Cancelled orders</span><strong>{report.orders.statusCounts.Cancelled}</strong></article>
      </section>

      <section aria-labelledby="report-status-chart-title" className="workspace-card workspace-status-chart-card">
        <div className="workspace-card-heading">
          <div>
            <p>ORDER OVERVIEW</p>
            <h2 id="report-status-chart-title">Orders by status</h2>
          </div>
          <span className="workspace-chart-total">{report.orders.total} total</span>
        </div>
        {report.orders.total === 0 ? (
          <p className="workspace-chart-empty">No orders in the selected period.</p>
        ) : (
          <div
            aria-label={`Orders by status for ${periodLabel}: ${statusChartLabel}`}
            className="workspace-status-bars"
            role="img"
          >
            {statusEntries.map(([status, count]) => (
              <div className="workspace-status-bar-row" key={status}>
                <div className="workspace-status-bar-label">
                  <span>{status}</span>
                  <strong>{count}</strong>
                </div>
                <div aria-hidden="true" className="workspace-status-bar-track">
                  <span
                    className="workspace-status-bar-fill"
                    style={{ width: `${(count / maxStatusCount) * 100}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        )}
        <p className="workspace-chart-caption">
          Orders created during {periodLabel.toLowerCase()}, grouped by current status.
        </p>
      </section>

      <div className="workspace-report-grid">
        <section className="workspace-card">
          <div className="workspace-card-heading"><div><p>ORDERS</p><h2>Production status</h2></div></div>
          <div className="workspace-breakdown">
            {Object.entries(report.orders.statusCounts).map(([label, value]) => (
              <div key={label}><span>{label}</span><strong>{value}</strong></div>
            ))}
            <div><span>Ready but uncollected</span><strong>{report.orders.readyButUncollected.length}</strong></div>
            <div><span>Overdue</span><strong>{report.orders.overdue.length}</strong></div>
          </div>
        </section>

        <section className="workspace-card">
          <div className="workspace-card-heading"><div><p>PAYMENTS</p><h2>Payment methods</h2></div></div>
          <div className="workspace-breakdown">
            {Object.entries(report.payments.methods).map(([label, cents]) => (
              <div key={label}><span>{label}</span><strong>{formatPhp(cents / 100)}</strong></div>
            ))}
            {Object.entries(report.payments.types).map(([label, cents]) => (
              <div key={label}><span>{label} type</span><strong>{formatPhp(cents / 100)}</strong></div>
            ))}
          </div>
        </section>

        <section className="workspace-card">
          <div className="workspace-card-heading"><div><p>PAYMENTS</p><h2>Payment summaries</h2></div></div>
          <div className="workspace-breakdown">
            {Object.entries(report.payments.daily).map(([label, cents]) => (
              <div key={`day-${label}`}><span>Day · {label}</span><strong>{formatPhp(cents / 100)}</strong></div>
            ))}
            {Object.entries(report.payments.weekly).map(([label, cents]) => (
              <div key={`week-${label}`}><span>Week · {label}</span><strong>{formatPhp(cents / 100)}</strong></div>
            ))}
            {Object.entries(report.payments.monthly).map(([label, cents]) => (
              <div key={`month-${label}`}><span>Month · {label}</span><strong>{formatPhp(cents / 100)}</strong></div>
            ))}
          </div>
        </section>

        <section className="workspace-card">
          <div className="workspace-card-heading"><div><p>ORDERS</p><h2>Priority and garments</h2></div></div>
          <div className="workspace-breakdown">
            {Object.entries(report.orders.priorityCounts).map(([label, value]) => (
              <div key={label}><span>{label} priority</span><strong>{value}</strong></div>
            ))}
            {Object.entries(report.orders.garmentCategories).map(([label, value]) => (
              <div key={label}><span>{label}</span><strong>{value}</strong></div>
            ))}
          </div>
        </section>

        <section className="workspace-card">
          <div className="workspace-card-heading"><div><p>CUSTOMERS</p><h2>Top customers</h2></div></div>
          {report.customers.top.length === 0 ? (
            <p className="workspace-empty">No customer order history in this period.</p>
          ) : (
            <div className="workspace-breakdown">
              {report.customers.top.map(({ customer, orderCount }) => (
                <div key={customer.customerId}>
                  <span>{customer.fullName}</span><strong>{orderCount} orders</strong>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      <section className="workspace-card workspace-payment-history">
        <div className="workspace-card-heading"><div><p>PAYMENTS</p><h2>Payment history</h2></div></div>
        {report.payments.history.length === 0 ? (
          <p className="workspace-empty">No payments in the selected period.</p>
        ) : (
          <div className="workspace-table-wrap">
            <table>
              <thead><tr><th>Receipt</th><th>Order</th><th>Date</th><th>Method</th><th>Amount</th></tr></thead>
              <tbody>
                {report.payments.history.map((payment) => (
                  <tr key={payment.receiptNumber}>
                    <td>{payment.receiptNumber}</td>
                    <td>{payment.orderId}</td>
                    <td>{new Date(payment.paymentDateTime).toLocaleString()}</td>
                    <td>{payment.paymentMethod}</td>
                    <td>{formatPhp(payment.amountCents / 100)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  )
}

export default ReportsWorkspace
