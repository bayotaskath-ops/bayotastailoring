import { useState } from 'react'
import Icon from './Icon.jsx'
import MetricCard from './MetricCard.jsx'
import PaymentOverviewCards from './PaymentOverviewCards.jsx'
import { loadCustomerData } from '../services/customerStorage.js'
import { getLocalBusinessDate, loadOrderData } from '../services/orderStorage.js'
import { formatPhp } from '../services/garmentItems.js'
import { getPaymentOverview, loadPaymentData } from '../services/paymentStorage.js'
import { loadActivityLogData } from '../services/activityLogStorage.js'

const ORDER_STATUSES = [
  { label: 'Received', className: 'received' },
  { label: 'In Progress', className: 'in-progress' },
  { label: 'Ready', className: 'ready' },
  { label: 'Collected', className: 'collected' },
  { label: 'Cancelled', className: 'cancelled' },
]

const formatDate = () =>
  new Intl.DateTimeFormat('en-PH', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  }).format(new Date())

function loadDashboardData(load, emptyData) {
  try {
    return { ...load(), error: '' }
  } catch (error) {
    return { ...emptyData, error: error.message }
  }
}

function getMonthKey(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
}

function getMonthlyPayments(payments) {
  const now = new Date()
  const months = Array.from({ length: 6 }, (_, index) => {
    const date = new Date(now.getFullYear(), now.getMonth() - 5 + index, 1)
    return {
      key: getMonthKey(date),
      label: new Intl.DateTimeFormat('en-PH', { month: 'short' }).format(date),
      accessibleLabel: new Intl.DateTimeFormat('en-PH', {
        month: 'long',
        year: 'numeric',
      }).format(date),
      totalCents: 0,
    }
  })
  const monthsByKey = new Map(months.map((month) => [month.key, month]))

  payments.forEach((payment) => {
    const month = monthsByKey.get(getMonthKey(new Date(payment.paymentDateTime)))
    if (month) {
      month.totalCents += payment.amountCents
    }
  })

  return months
}

function formatCompactPhp(cents) {
  const amount = new Intl.NumberFormat('en-PH', {
    notation: 'compact',
    maximumFractionDigits: 1,
  }).format(cents / 100)
  return `₱${amount}`
}

function formatPickupDate(date, today) {
  if (date < today) return 'Overdue'
  if (date === today) return 'Today'

  const pickupDate = new Date(`${date}T12:00:00`)
  const todayDate = new Date(`${today}T12:00:00`)
  const daysUntilPickup = Math.round((pickupDate - todayDate) / 86_400_000)
  if (daysUntilPickup === 1) return 'Tomorrow'

  return new Intl.DateTimeFormat('en-PH', {
    month: 'short',
    day: 'numeric',
  }).format(pickupDate)
}

function getGarmentSummary(order) {
  const garments = (order.items ?? []).slice(0, 2).map((item) => {
    const name = item.category === 'Custom' ? item.customName || 'Custom' : item.category
    return `${name} × ${item.quantity}`
  })

  return garments.length > 0 ? garments.join(' · ') : 'Garment details not added'
}

function getActivityIcon(actionType) {
  if (actionType.toLowerCase().includes('payment') || actionType.toLowerCase().includes('receipt')) {
    return 'creditCard'
  }
  if (actionType.toLowerCase().includes('order')) {
    return 'orders'
  }
  return 'clock'
}

function Dashboard({ searchQuery, onNavigate, onOpenOrder }) {
  const [customerData] = useState(() =>
    loadDashboardData(loadCustomerData, { customers: [] }),
  )
  const [orderData] = useState(() =>
    loadDashboardData(loadOrderData, {
      orders: [],
      today: getLocalBusinessDate(),
    }),
  )
  const [paymentData] = useState(() =>
    loadDashboardData(loadPaymentData, { payments: [] }),
  )
  const [activityData] = useState(() =>
    loadDashboardData(loadActivityLogData, { entries: [] }),
  )
  const today = orderData.today ?? getLocalBusinessDate()
  const query = searchQuery.trim().toLowerCase()
  const countStatus = (status) =>
    orderData.orders.filter((order) => order.status === status).length
  const overdueCount = orderData.orders.filter(
    (order) =>
      order.requestedPickupDate < today &&
      !['Collected', 'Cancelled'].includes(order.status),
  ).length
  const dashboardMetrics = [
    {
      label: 'Total customers',
      value: customerData.error ? '—' : String(customerData.customers.length),
      footnote: 'registered locally',
      icon: 'customers',
      accent: 'sage',
    },
    {
      label: 'Total orders',
      value: orderData.error ? '—' : String(orderData.orders.length),
      footnote: 'all order statuses',
      icon: 'orders',
      accent: 'sand',
    },
    {
      label: 'In production',
      value: orderData.error ? '—' : String(countStatus('In Progress')),
      footnote: 'currently being worked on',
      icon: 'clock',
      accent: 'blue',
    },
    {
      label: 'Overdue pickups',
      value: orderData.error ? '—' : String(overdueCount),
      footnote: 'past requested pickup date',
      icon: 'alert',
      accent: 'rose',
    },
  ]
  const statusCounts = ORDER_STATUSES.map((status) => ({
    ...status,
    count: orderData.orders.filter((order) => order.status === status.label).length,
  }))
  const monthlyPayments = getMonthlyPayments(paymentData.payments)
  const sixMonthPaymentTotal = monthlyPayments.reduce(
    (total, month) => total + month.totalCents,
    0,
  )
  const highestMonthlyPayment = Math.max(
    0,
    ...monthlyPayments.map((month) => month.totalCents),
  )
  let paymentOverview = null
  let paymentOverviewError = orderData.error || paymentData.error
  if (!paymentOverviewError) {
    try {
      paymentOverview = getPaymentOverview(orderData.orders, paymentData.payments)
    } catch (error) {
      paymentOverviewError = error.message
    }
  }

  const customerNames = new Map(
    customerData.customers.map((customer) => [customer.customerId, customer.fullName]),
  )
  const upcomingOrders = orderData.orders
    .filter((order) => !['Collected', 'Cancelled'].includes(order.status))
    .sort((left, right) =>
      left.requestedPickupDate.localeCompare(right.requestedPickupDate),
    )
    .slice(0, 5)
    .filter((order) =>
      `${order.orderId} ${order.queueNumber} ${customerNames.get(order.customerId) ?? ''} ${getGarmentSummary(order)}`
        .toLowerCase()
        .includes(query),
    )
  const recentActivities = activityData.entries
    .slice(0, 3)
    .map((entry) => ({
      activityId: entry.activityId,
      title: entry.actionType,
      detail: entry.description,
      createdAt: entry.createdAt,
      time: new Intl.DateTimeFormat('en-PH', {
        dateStyle: 'medium',
        timeStyle: 'short',
      }).format(new Date(entry.createdAt)),
      actor: `${entry.staffName} · ${entry.staffRole}`,
      icon: getActivityIcon(entry.actionType),
    }))
    .filter((entry) =>
      `${entry.title} ${entry.detail} ${entry.actor}`.toLowerCase().includes(query),
    )
  const dataErrors = [
    customerData.error,
    orderData.error,
    paymentData.error,
    activityData.error,
  ].filter(Boolean)

  return (
    <>
      <section className="welcome-row dashboard-hero">
        <div>
          <div className="welcome-eyebrow">
            <span className="live-dot" />
            YOUR SHOP AT A GLANCE
          </div>
          <h1>Good morning, tailor <span className="wave" aria-hidden="true">✳</span></h1>
          <p>Here’s how your shop is moving today.</p>
        </div>
        <div className="welcome-date">
          <span className="date-icon"><Icon name="calendar" size={17} /></span>
          <span>{formatDate()}</span>
        </div>
      </section>

      <div className="dashboard-data-note">
        <span className="dashboard-data-note-icon"><Icon name="checkCircle" size={16} /></span>
        <span>Live overview from your saved business records</span>
        <span className="dashboard-data-note-label">LOCAL DATA</span>
      </div>

      {dataErrors.length > 0 && (
        <div className="customer-alert customer-alert--error dashboard-data-error" role="alert">
          <Icon name="alert" size={17} />
          <span>Some dashboard data could not be loaded: {dataErrors.join(' ')}</span>
        </div>
      )}

      <section aria-label="Key shop statistics" className="metrics-grid">
        {dashboardMetrics.map((metric) => <MetricCard key={metric.label} {...metric} />)}
      </section>

      <section aria-label="Business insights" className="dashboard-insights-grid">
        <article className="panel dashboard-chart-card">
          <div className="dashboard-chart-heading">
            <div>
              <p className="dashboard-chart-eyebrow">CASH FLOW</p>
              <h2>Payments received</h2>
              <p>Recorded payments over the last six months</p>
            </div>
            <div className="dashboard-chart-total">
              <span>Six-month total</span>
              <strong>{paymentData.error ? '—' : formatPhp(sixMonthPaymentTotal / 100)}</strong>
            </div>
          </div>
          {paymentData.error ? (
            <p className="dashboard-chart-empty" role="status">
              Payment history is unavailable, so the chart is not shown.
            </p>
          ) : sixMonthPaymentTotal === 0 ? (
            <p className="dashboard-chart-empty" role="status">
              Payments will appear here after they are recorded.
            </p>
          ) : (
            <div aria-label="Monthly payments received" className="dashboard-revenue-chart" role="list">
              {monthlyPayments.map((month) => {
                const barHeight = highestMonthlyPayment > 0
                  ? (month.totalCents / highestMonthlyPayment) * 100
                  : 0

                return (
                  <div
                    aria-label={`${month.accessibleLabel}: ${formatPhp(month.totalCents / 100)}`}
                    className="dashboard-revenue-month"
                    key={month.key}
                    role="listitem"
                    title={`${month.accessibleLabel}: ${formatPhp(month.totalCents / 100)}`}
                  >
                    <span className="dashboard-revenue-amount">
                      {month.totalCents > 0 ? formatCompactPhp(month.totalCents) : '—'}
                    </span>
                    <div className="dashboard-revenue-track">
                      <span
                        className="dashboard-revenue-bar"
                        style={{ height: `${barHeight}%` }}
                      />
                    </div>
                    <span className="dashboard-revenue-label">{month.label}</span>
                  </div>
                )
              })}
            </div>
          )}
        </article>

        <article className="panel dashboard-chart-card">
          <div className="dashboard-chart-heading">
            <div>
              <p className="dashboard-chart-eyebrow">ORDER FLOW</p>
              <h2>Orders by status</h2>
              <p>Current status of saved orders</p>
            </div>
            <div className="dashboard-chart-total">
              <span>Total orders</span>
              <strong>{orderData.error ? '—' : orderData.orders.length}</strong>
            </div>
          </div>
          {orderData.error ? (
            <p className="dashboard-chart-empty" role="status">
              Order data is unavailable, so the chart is not shown.
            </p>
          ) : (
            <div aria-label="Orders by status" className="dashboard-status-chart" role="list">
              {statusCounts.map((status) => {
                const barWidth = orderData.orders.length > 0
                  ? (status.count / orderData.orders.length) * 100
                  : 0

                return (
                  <div className="dashboard-status-row" key={status.label} role="listitem">
                    <div className="dashboard-status-label">
                      <span>{status.label}</span>
                      <strong>{status.count}</strong>
                    </div>
                    <div className="dashboard-status-track">
                      <span
                        className={`dashboard-status-bar dashboard-status-bar--${status.className}`}
                        style={{ width: `${barWidth}%` }}
                      />
                    </div>
                  </div>
                )
              })}
              {orderData.orders.length === 0 && (
                <p className="dashboard-chart-empty">
                  Your order stages will appear here as orders are added.
                </p>
              )}
            </div>
          )}
        </article>
      </section>

      <section aria-label="Payments and outstanding balances" className="dashboard-payment-section">
        <div className="dashboard-payment-heading">
          <div>
            <p className="customer-eyebrow">LOCAL PAYMENT RECORDS</p>
            <h2>Payments &amp; balances</h2>
          </div>
          <span>Actual data · this browser</span>
        </div>
        {paymentOverviewError ? (
          <div className="customer-alert customer-alert--error" role="alert">
            <Icon name="alert" size={17} />
            <span>{paymentOverviewError} Payment figures are not displayed.</span>
          </div>
        ) : (
          <PaymentOverviewCards overview={paymentOverview} />
        )}
      </section>

      <div className="dashboard-lower-grid">
        <section aria-labelledby="upcoming-pickups-title" className="panel dashboard-list-panel">
          <div className="panel-heading">
            <div>
              <div className="panel-title-row">
                <h2 id="upcoming-pickups-title">Upcoming pickups</h2>
                <span className="deadline-count">{upcomingOrders.length}</span>
              </div>
              <p>Open orders sorted by requested pickup date</p>
            </div>
            <button
              aria-label="View all orders"
              className="panel-action"
              onClick={() => onNavigate?.('Orders')}
              type="button"
            >
              <Icon name="arrowUpRight" size={18} />
            </button>
          </div>
          <div className="dashboard-order-list">
            {upcomingOrders.map((order) => {
              const pickupLabel = formatPickupDate(order.requestedPickupDate, today)
              const statusClassName = order.status.toLowerCase().replaceAll(' ', '-')

              return (
                <article className="dashboard-order-item" key={order.orderId}>
                  <button
                    aria-label={`Open order ${order.orderId}`}
                    className="dashboard-order-main"
                    onClick={() => onOpenOrder?.(order.orderId)}
                    type="button"
                  >
                    <span className="dashboard-order-mark"><Icon name="orders" size={16} /></span>
                    <span className="dashboard-order-copy">
                      <strong>{order.orderId} <span>· {customerNames.get(order.customerId) ?? 'Customer unavailable'}</span></strong>
                      <span>{getGarmentSummary(order)}</span>
                    </span>
                    <span className="dashboard-order-date">
                      <span className={pickupLabel === 'Overdue' ? 'dashboard-pickup-overdue' : ''}>
                        {pickupLabel}
                      </span>
                      <span>{order.queueNumber}</span>
                    </span>
                    <span className={`dashboard-order-status dashboard-order-status--${statusClassName}`}>
                      {order.status}
                    </span>
                  </button>
                </article>
              )
            })}
            {upcomingOrders.length === 0 && (
              <p className="dashboard-list-empty">
                {orderData.error
                  ? 'Order list is unavailable.'
                  : query
                    ? 'No open orders match your search.'
                    : 'No open pickups are scheduled yet.'}
              </p>
            )}
          </div>
          <div className="panel-footer panel-footer--link">
            <span>{orderData.error ? 'Order data unavailable' : `${overdueCount} overdue pickup${overdueCount === 1 ? '' : 's'}`}</span>
            <button className="dashboard-inline-link" onClick={() => onNavigate?.('Orders')} type="button">
              View orders <Icon name="arrowUpRight" size={14} />
            </button>
          </div>
        </section>

        <section aria-labelledby="activity-title" className="panel dashboard-activity-panel">
          <div className="panel-heading">
            <div>
              <h2 id="activity-title">Recent activity</h2>
              <p>Latest updates recorded in this workspace</p>
            </div>
            <button
              className="dashboard-inline-link"
              onClick={() => onNavigate?.('Activity Logs')}
              type="button"
            >
              View all <Icon name="arrowUpRight" size={14} />
            </button>
          </div>
          <div className="dashboard-activity-list">
            {recentActivities.map((entry) => (
              <article className="activity-item" key={entry.activityId}>
                <span className="activity-icon activity-icon--blue">
                  <Icon name={entry.icon} size={17} />
                </span>
                <div className="activity-copy">
                  <strong>{entry.title}</strong>
                  <span>{entry.detail}</span>
                  <span className="dashboard-activity-actor">{entry.actor}</span>
                </div>
                <time className="activity-time" dateTime={entry.createdAt}>
                  {entry.time}
                </time>
              </article>
            ))}
            {recentActivities.length === 0 && (
              <p className="dashboard-list-empty">
                {activityData.error
                  ? 'Activity history is unavailable.'
                  : query
                    ? 'No activity matches your search.'
                    : 'Activity will appear here as your team updates records.'}
              </p>
            )}
          </div>
        </section>
      </div>
    </>
  )
}

export default Dashboard
