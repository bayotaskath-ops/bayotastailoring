import { loadCustomerData } from './customerStorage.js'
import { loadOrderData, getLocalBusinessDate } from './orderStorage.js'
import { loadPaymentData, getOrderPaymentSummary, calculateOrderTotalCents } from './paymentStorage.js'

export const REPORT_PERIODS = ['Today', 'This week', 'This month', 'This year', 'Custom range']

function localDateOnly(value) {
  if (!value) return ''
  if (/^\d{4}-\d{2}-\d{2}/.test(value)) return value.slice(0, 10)
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '' : getLocalBusinessDate(date)
}

export function getPeriodRange(period, customStart = '', customEnd = '') {
  const now = new Date()
  const today = getLocalBusinessDate(now)
  if (period === 'Today') return { start: today, end: today }
  if (period === 'This week') {
    const startDate = new Date(now)
    const weekday = (now.getDay() + 6) % 7
    startDate.setDate(now.getDate() - weekday)
    const endDate = new Date(startDate)
    endDate.setDate(startDate.getDate() + 6)
    return { start: getLocalBusinessDate(startDate), end: getLocalBusinessDate(endDate) }
  }
  if (period === 'This month') {
    const start = new Date(now.getFullYear(), now.getMonth(), 1)
    const end = new Date(now.getFullYear(), now.getMonth() + 1, 0)
    return { start: getLocalBusinessDate(start), end: getLocalBusinessDate(end) }
  }
  if (period === 'This year') {
    return {
      start: `${now.getFullYear()}-01-01`,
      end: `${now.getFullYear()}-12-31`,
    }
  }
  return { start: customStart, end: customEnd }
}

function inRange(dateValue, start, end) {
  if (!start || !end) return true
  const date = localDateOnly(dateValue)
  return Boolean(date) && date >= start && date <= end
}

export function calculateReportData(period = 'This month', customStart = '', customEnd = '') {
  const range = getPeriodRange(period, customStart, customEnd)
  let customers = []
  let orders = []
  let payments = []
  let errors = []

  try { customers = loadCustomerData().customers } catch (error) { errors.push(error.message) }
  try { orders = loadOrderData().orders } catch (error) { errors.push(error.message) }
  try { payments = loadPaymentData().payments } catch (error) { errors.push(error.message) }

  const filteredCustomers = customers.filter((customer) =>
    inRange(customer.registeredAt, range.start, range.end),
  )
  const filteredOrders = orders.filter((order) =>
    inRange(order.createdAt, range.start, range.end),
  )
  const filteredPayments = payments.filter((payment) =>
    inRange(payment.paymentDateTime, range.start, range.end),
  )

  const statusCounts = {
    Received: filteredOrders.filter((order) => order.status === 'Received').length,
    'In Progress': filteredOrders.filter((order) => order.status === 'In Progress').length,
    Ready: filteredOrders.filter((order) => order.status === 'Ready').length,
    Collected: filteredOrders.filter((order) => order.status === 'Collected').length,
    Cancelled: filteredOrders.filter((order) => order.status === 'Cancelled').length,
  }
  const priorityCounts = {
    Normal: filteredOrders.filter((order) => order.priority === 'Normal').length,
    Urgent: filteredOrders.filter((order) => order.priority === 'Urgent').length,
  }
  const garmentCategories = {}
  filteredOrders.forEach((order) => {
    (order.items ?? []).forEach((item) => {
      const name = item.category === 'Custom' ? item.customName || 'Custom' : item.category
      garmentCategories[name] = (garmentCategories[name] ?? 0) + (item.quantity ?? 0)
    })
  })

  const paymentMethods = { Cash: 0, GCash: 0, 'Bank Transfer': 0, Other: 0 }
  const paymentTypes = {}
  let totalPaymentsCents = 0
  filteredPayments.forEach((payment) => {
    totalPaymentsCents += payment.amountCents
    paymentMethods[payment.paymentMethod] =
      (paymentMethods[payment.paymentMethod] ?? 0) + payment.amountCents
    paymentTypes[payment.paymentType] =
      (paymentTypes[payment.paymentType] ?? 0) + payment.amountCents
  })

  const paymentStatusCounts = { Unpaid: 0, 'Partially Paid': 0, 'Fully Paid': 0 }
  let outstandingCents = 0
  const customerOrderCounts = {}
  orders.forEach((order) => {
    customerOrderCounts[order.customerId] = (customerOrderCounts[order.customerId] ?? 0) + 1
  })
  filteredOrders.forEach((order) => {
    try {
      const summary = getOrderPaymentSummary(
        payments,
        order.orderId,
        calculateOrderTotalCents(order.items ?? []),
      )
      paymentStatusCounts[summary.paymentStatus] =
        (paymentStatusCounts[summary.paymentStatus] ?? 0) + 1
      outstandingCents += Math.max(0, summary.remainingBalanceCents)
    } catch (error) {
      errors.push(error.message)
    }
  })

  const today = getLocalBusinessDate()
  const overdueOrders = filteredOrders.filter((order) =>
    order.requestedPickupDate < today &&
    !['Collected', 'Cancelled'].includes(order.status),
  )
  const readyButUncollected = filteredOrders.filter((order) => order.status === 'Ready')
  const collectedOrders = filteredOrders.filter((order) => order.status === 'Collected')

  const dailyPayments = {}
  const weeklyPayments = {}
  const monthlyPayments = {}
  filteredPayments.forEach((payment) => {
    const date = localDateOnly(payment.paymentDateTime)
    if (!date) return
    dailyPayments[date] = (dailyPayments[date] ?? 0) + payment.amountCents
    const parsed = new Date(`${date}T12:00:00`)
    const weekStart = new Date(parsed)
    const weekday = (parsed.getDay() + 6) % 7
    weekStart.setDate(parsed.getDate() - weekday)
    const weekKey = getLocalBusinessDate(weekStart)
    weeklyPayments[weekKey] = (weeklyPayments[weekKey] ?? 0) + payment.amountCents
    const monthKey = date.slice(0, 7)
    monthlyPayments[monthKey] = (monthlyPayments[monthKey] ?? 0) + payment.amountCents
  })

  const topCustomers = customers
    .map((customer) => ({
      customer,
      orderCount: customerOrderCounts[customer.customerId] ?? 0,
    }))
    .filter((entry) => entry.orderCount > 0)
    .sort((a, b) => b.orderCount - a.orderCount)
    .slice(0, 10)

  return {
    range,
    period,
    errors: [...new Set(errors)],
    customers: {
      total: customers.length,
      new: filteredCustomers.length,
      top: topCustomers,
    },
    orders: {
      total: filteredOrders.length,
      statusCounts,
      priorityCounts,
      garmentCategories,
      overdue: overdueOrders,
      readyButUncollected,
      collected: collectedOrders,
    },
    payments: {
      totalCents: totalPaymentsCents,
      methods: paymentMethods,
      types: paymentTypes,
      statusCounts: paymentStatusCounts,
      outstandingCents,
      history: filteredPayments,
      daily: dailyPayments,
      weekly: weeklyPayments,
      monthly: monthlyPayments,
    },
  }
}

export function reportDataToCsv(report) {
  const php = (cents) =>
    `₱${(Number(cents) / 100).toLocaleString('en-PH', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`
  const rows = [
    ['Section', 'Label', 'Value'],
    ['Period', `${report.range.start} to ${report.range.end}`, ''],
    ['Period type', report.period, ''],
    ['Customers', 'Total customers', report.customers.total],
    ['Customers', 'New customers', report.customers.new],
    ['Orders', 'Total orders', report.orders.total],
    ...Object.entries(report.orders.statusCounts).map(([label, value]) => ['Orders', label, value]),
    ['Orders', 'Ready but uncollected', report.orders.readyButUncollected.length],
    ['Orders', 'Overdue', report.orders.overdue.length],
    ['Orders', 'Collected', report.orders.collected.length],
    ...Object.entries(report.orders.priorityCounts).map(([label, value]) => ['Orders', `${label} priority`, value]),
    ...Object.entries(report.orders.garmentCategories).map(([label, value]) => ['Garments', label, value]),
    ['Payments', 'Total payments received', php(report.payments.totalCents)],
    ['Payments', 'Outstanding balance', php(report.payments.outstandingCents)],
    ...Object.entries(report.payments.methods).map(([label, cents]) => ['Payment method', label, php(cents)]),
    ...Object.entries(report.payments.types).map(([label, cents]) => ['Payment type', label, php(cents)]),
    ...Object.entries(report.payments.daily).map(([label, cents]) => ['Daily payment summary', label, php(cents)]),
    ...Object.entries(report.payments.weekly).map(([label, cents]) => ['Weekly payment summary', label, php(cents)]),
    ...Object.entries(report.payments.monthly).map(([label, cents]) => ['Monthly payment summary', label, php(cents)]),
    ['Payment history', 'Receipt', 'Order', 'Date', 'Method', 'Amount'],
    ...report.payments.history.map((payment) => [
      'Payment history',
      payment.receiptNumber,
      payment.orderId,
      new Date(payment.paymentDateTime).toISOString(),
      payment.paymentMethod,
      php(payment.amountCents),
    ]),
  ]
  return rows.map((row) =>
    row.map((value) => `"${String(value ?? '').replaceAll('"', '""').replace(/\r?\n/g, ' ')}"`).join(','),
  ).join('\r\n')
}
