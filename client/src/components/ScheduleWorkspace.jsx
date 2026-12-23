import { useMemo, useState } from 'react'
import Icon from './Icon.jsx'
import { loadCustomerData } from '../services/customerStorage.js'
import { getLocalBusinessDate, loadOrderData } from '../services/orderStorage.js'

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

function loadScheduleData(load, fallback) {
  try {
    return { ...load(), error: '' }
  } catch (error) {
    return { ...fallback, error: error.message }
  }
}

function dateKey(date) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function dateFromKey(value) {
  const [year, month, day] = value.split('-').map(Number)
  return new Date(year, month - 1, day, 12)
}

function getCalendarDates(month) {
  const firstDay = new Date(month.getFullYear(), month.getMonth(), 1, 12)
  const mondayOffset = (firstDay.getDay() + 6) % 7
  const start = new Date(month.getFullYear(), month.getMonth(), 1 - mondayOffset, 12)

  return Array.from({ length: 42 }, (_, index) => {
    const date = new Date(start)
    date.setDate(start.getDate() + index)
    return date
  })
}

function formatLongDate(value) {
  return new Intl.DateTimeFormat('en-PH', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  }).format(dateFromKey(value))
}

function getGarmentSummary(order) {
  const garments = (order.items ?? []).map((item) => {
    const name = item.category === 'Custom' ? item.customName || 'Custom' : item.category
    return `${name} × ${item.quantity}`
  })

  return garments.length > 0 ? garments.join(' · ') : 'Garment details not added'
}

function ScheduleWorkspace({ onOpenOrder }) {
  const [orderData] = useState(() =>
    loadScheduleData(loadOrderData, {
      orders: [],
      today: getLocalBusinessDate(),
    }),
  )
  const [customerData] = useState(() =>
    loadScheduleData(loadCustomerData, { customers: [] }),
  )
  const [viewMonth, setViewMonth] = useState(() => {
    const today = new Date()
    return new Date(today.getFullYear(), today.getMonth(), 1, 12)
  })
  const [selectedDate, setSelectedDate] = useState(() => getLocalBusinessDate())
  const today = orderData.today ?? getLocalBusinessDate()

  const activeOrders = useMemo(
    () => orderData.orders.filter((order) => !['Collected', 'Cancelled'].includes(order.status)),
    [orderData.orders],
  )
  const ordersByDate = useMemo(() => {
    const grouped = new Map()
    activeOrders.forEach((order) => {
      const current = grouped.get(order.requestedPickupDate) ?? []
      current.push(order)
      grouped.set(order.requestedPickupDate, current)
    })
    return grouped
  }, [activeOrders])
  const customerNames = useMemo(
    () => new Map(customerData.customers.map((customer) => [customer.customerId, customer.fullName])),
    [customerData.customers],
  )
  const calendarDates = useMemo(() => getCalendarDates(viewMonth), [viewMonth])
  const selectedOrders = (ordersByDate.get(selectedDate) ?? []).slice().sort((left, right) =>
    left.priority === right.priority
      ? left.orderId.localeCompare(right.orderId)
      : left.priority === 'Urgent' ? -1 : 1,
  )
  const monthKey = dateKey(viewMonth).slice(0, 7)
  const pickupsThisMonth = activeOrders.filter(
    (order) => order.requestedPickupDate.slice(0, 7) === monthKey,
  ).length
  const overduePickups = activeOrders.filter(
    (order) => order.requestedPickupDate < today,
  ).length
  const todayDate = dateFromKey(today)
  const weekEndDate = new Date(todayDate)
  weekEndDate.setDate(todayDate.getDate() + 7)
  const weekEndKey = dateKey(weekEndDate)
  const upcomingWeek = activeOrders
    .filter(
      (order) =>
        order.requestedPickupDate >= today &&
        order.requestedPickupDate <= weekEndKey,
    )
    .sort((left, right) => {
      if (left.requestedPickupDate !== right.requestedPickupDate) {
        return left.requestedPickupDate.localeCompare(right.requestedPickupDate)
      }
      return left.orderId.localeCompare(right.orderId)
    })
  const monthLabel = new Intl.DateTimeFormat('en-PH', {
    month: 'long',
    year: 'numeric',
  }).format(viewMonth)
  const hasDataError = Boolean(orderData.error || customerData.error)

  const changeMonth = (amount) => {
    setViewMonth((current) =>
      new Date(current.getFullYear(), current.getMonth() + amount, 1, 12),
    )
  }

  const selectDate = (date) => {
    setSelectedDate(dateKey(date))
    if (
      date.getMonth() !== viewMonth.getMonth() ||
      date.getFullYear() !== viewMonth.getFullYear()
    ) {
      setViewMonth(new Date(date.getFullYear(), date.getMonth(), 1, 12))
    }
  }

  const goToToday = () => {
    const todayDate = dateFromKey(today)
    setSelectedDate(today)
    setViewMonth(new Date(todayDate.getFullYear(), todayDate.getMonth(), 1, 12))
  }

  return (
    <section className="schedule-page" aria-labelledby="schedule-page-title">
      <header className="schedule-page-heading">
        <div>
          <p className="eyebrow">PICKUP PLANNER</p>
          <h1 id="schedule-page-title">Schedule</h1>
          <p>Plan upcoming pickups and keep every order moving on time.</p>
        </div>
        <div className="schedule-heading-actions">
          <button className="schedule-today-button" onClick={goToToday} type="button">
            <Icon name="calendar" size={15} />
            Today
          </button>
          <span className="schedule-header-mark" aria-hidden="true">
            <Icon name="calendar" size={21} />
          </span>
        </div>
      </header>

      {hasDataError && (
        <div className="customer-alert customer-alert--error" role="alert">
          <Icon name="alert" size={17} />
          <span>
            Schedule data could not be fully loaded.
            {orderData.error && ` ${orderData.error}`}
            {customerData.error && ` ${customerData.error}`}
          </span>
        </div>
      )}

      <div className="schedule-summary-strip">
        <article className="schedule-summary-item">
          <span className="schedule-summary-icon"><Icon name="calendar" size={16} /></span>
          <span>
            <small>Pickups this month</small>
            <strong>{orderData.error ? '—' : pickupsThisMonth}</strong>
          </span>
        </article>
        <article className="schedule-summary-item schedule-summary-item--overdue">
          <span className="schedule-summary-icon"><Icon name="clock" size={16} /></span>
          <span>
            <small>Overdue open orders</small>
            <strong>{orderData.error ? '—' : overduePickups}</strong>
          </span>
        </article>
        <p>Dates and order details are based on records saved on this device.</p>
      </div>

      <section aria-labelledby="schedule-upcoming-title" className="schedule-upcoming-strip">
        <div className="schedule-upcoming-heading">
          <div>
            <p className="schedule-calendar-eyebrow">NEXT 7 DAYS</p>
            <h2 id="schedule-upcoming-title">Upcoming pickups</h2>
          </div>
          <span>{upcomingWeek.length} {upcomingWeek.length === 1 ? 'order' : 'orders'} scheduled</span>
        </div>
        {upcomingWeek.length === 0 ? (
          <p className="schedule-upcoming-empty">No open pickups are scheduled for the next seven days.</p>
        ) : (
          <div className="schedule-upcoming-list">
            {upcomingWeek.slice(0, 5).map((order) => (
              <button
                className="schedule-upcoming-item"
                key={order.orderId}
                onClick={() => {
                  setSelectedDate(order.requestedPickupDate)
                  const selected = dateFromKey(order.requestedPickupDate)
                  setViewMonth(new Date(selected.getFullYear(), selected.getMonth(), 1, 12))
                }}
                type="button"
              >
                <span>{new Intl.DateTimeFormat('en-PH', { day: 'numeric', month: 'short' }).format(dateFromKey(order.requestedPickupDate))}</span>
                <strong>{customerNames.get(order.customerId) ?? 'Customer unavailable'}</strong>
                <small>{order.orderId} · {order.status}</small>
              </button>
            ))}
          </div>
        )}
      </section>

      <div className="schedule-layout">
        <section aria-label={`${monthLabel} pickup calendar`} className="schedule-calendar-card">
          <div className="schedule-calendar-heading">
            <div>
              <p className="schedule-calendar-eyebrow">MONTHLY OVERVIEW</p>
              <h2>{monthLabel}</h2>
            </div>
            <div className="schedule-calendar-actions">
              <button
                aria-label="Previous month"
                className="schedule-month-button"
                onClick={() => changeMonth(-1)}
                type="button"
              >
                <Icon name="chevronLeft" size={17} />
              </button>
              <button
                aria-label="Next month"
                className="schedule-month-button"
                onClick={() => changeMonth(1)}
                type="button"
              >
                <Icon name="chevronRight" size={17} />
              </button>
            </div>
          </div>

          <div aria-hidden="true" className="schedule-weekdays">
            {WEEKDAYS.map((day) => <span key={day}>{day}</span>)}
          </div>
          <div aria-label="Calendar days" className="schedule-calendar-grid" role="group">
            {calendarDates.map((date) => {
              const key = dateKey(date)
              const dayOrders = ordersByDate.get(key) ?? []
              const isSelected = key === selectedDate
              const isToday = key === today
              const isOutsideMonth =
                date.getMonth() !== viewMonth.getMonth() ||
                date.getFullYear() !== viewMonth.getFullYear()
              const dayLabel = formatLongDate(key)
              const pickupCount = dayOrders.length

              return (
                <button
                  aria-current={isToday ? 'date' : undefined}
                  aria-label={`${dayLabel}${pickupCount > 0 ? `, ${pickupCount} pickup${pickupCount === 1 ? '' : 's'}` : ''}`}
                  aria-pressed={isSelected}
                  className={[
                    'schedule-day',
                    isSelected ? 'schedule-day--selected' : '',
                    isToday ? 'schedule-day--today' : '',
                    isOutsideMonth ? 'schedule-day--outside' : '',
                    pickupCount > 0 ? 'schedule-day--has-orders' : '',
                  ].filter(Boolean).join(' ')}
                  key={key}
                  onClick={() => selectDate(date)}
                  type="button"
                >
                  <span>{date.getDate()}</span>
                  {pickupCount > 0 && (
                    <span aria-hidden="true" className="schedule-day-count">
                      {pickupCount > 9 ? '9+' : pickupCount}
                    </span>
                  )}
                  {isToday && <span className="visually-hidden">Today</span>}
                </button>
              )
            })}
          </div>

          <div className="schedule-calendar-legend">
            <span><i className="schedule-legend-dot schedule-legend-dot--pickup" /> Pickup scheduled</span>
            <span><i className="schedule-legend-dot schedule-legend-dot--today" /> Today</span>
          </div>
        </section>

        <section aria-labelledby="schedule-selected-title" className="schedule-selected-card">
          <header className="schedule-selected-heading">
            <div>
              <p className="schedule-calendar-eyebrow">SELECTED DAY</p>
              <h2 id="schedule-selected-title">{formatLongDate(selectedDate)}</h2>
            </div>
            <span className="schedule-selected-count">
              {selectedOrders.length} {selectedOrders.length === 1 ? 'order' : 'orders'}
            </span>
          </header>

          {orderData.error ? (
            <p className="schedule-empty-state">Order pickups are unavailable until saved order data can be read.</p>
          ) : selectedOrders.length === 0 ? (
            <div className="schedule-empty-state">
              <span className="schedule-empty-icon"><Icon name="calendar" size={19} /></span>
              <strong>No pickups on this date</strong>
              <p>Select another marked day to view its orders.</p>
            </div>
          ) : (
            <div className="schedule-order-list">
              {selectedOrders.map((order) => (
                <article className="schedule-order-card" key={order.orderId}>
                  <div className="schedule-order-card-top">
                    <span className="schedule-order-queue">{order.queueNumber}</span>
                    <span className={`schedule-order-status schedule-order-status--${order.status.toLowerCase().replaceAll(' ', '-')}`}>
                      {order.status === 'Ready' ? 'Ready for pickup' : order.status}
                    </span>
                  </div>
                  <strong className="schedule-order-customer">
                    {customerNames.get(order.customerId) ?? 'Customer unavailable'}
                  </strong>
                  <span className="schedule-order-id">{order.orderId}</span>
                  <span className="schedule-order-garments">{getGarmentSummary(order)}</span>
                  <button
                    className="schedule-order-open"
                    onClick={() => onOpenOrder(order.orderId)}
                    type="button"
                  >
                    View order <Icon name="arrowUpRight" size={14} />
                  </button>
                </article>
              ))}
            </div>
          )}
        </section>
      </div>
    </section>
  )
}

export default ScheduleWorkspace
