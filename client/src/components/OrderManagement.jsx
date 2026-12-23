import { useMemo, useRef, useState } from 'react'
import Icon from './Icon.jsx'
import OrderDetails from './OrderDetails.jsx'
import OrderDirectory from './OrderDirectory.jsx'
import OrderForm from './OrderForm.jsx'
import { recordOrderRelease } from '../services/releaseStorage.js'
import {
  calculateOrderTotalCents,
  getOrderPaymentSummary,
  loadPaymentData,
} from '../services/paymentStorage.js'
import {
  createOrder,
  deleteOrder,
  getLocalBusinessDate,
  loadOrderData,
  updateOrder,
} from '../services/orderStorage.js'
import { loadCustomerData } from '../services/customerStorage.js'
import { calculateProductionProgress } from '../services/productionTracking.js'
import { hasPermission, STAFF_PERMISSIONS } from '../services/staffPermissions.js'
import { recordActivity } from '../services/activityLogStorage.js'
import useDialogFocus from '../hooks/useDialogFocus.js'

const initialFilters = {
  search: '',
  status: 'All statuses',
  priority: 'All priorities',
  pickup: 'Any pickup date',
  pickupDate: '',
  sort: 'Newest first',
}

function getInitialOrders() {
  try {
    return { ...loadOrderData(), storageError: '' }
  } catch (error) {
    return {
      orders: [],
      nextOrderNumber: '',
      nextQueueNumber: '',
      today: getLocalBusinessDate(),
      storageError: error.message,
    }
  }
}

function getInitialCustomers() {
  try {
    return { customers: loadCustomerData().customers, storageError: '' }
  } catch (error) {
    return { customers: [], storageError: error.message }
  }
}

function getInitialPayments() {
  try {
    return { ...loadPaymentData(), storageError: '' }
  } catch (error) {
    return {
      payments: [],
      nextReceiptNumber: '',
      storageError: error.message,
    }
  }
}

function OrderManagement({
  activeStaff,
  initialOrderId = '',
  onNavigateCustomers,
  onOpenCustomer,
  onOrdersChanged,
}) {
  const can = (permission) => hasPermission(activeStaff, permission)
  const [orderData, setOrderData] = useState(getInitialOrders)
  const [customerData] = useState(getInitialCustomers)
  const [paymentData, setPaymentData] = useState(getInitialPayments)
  const [view, setView] = useState(initialOrderId ? 'details' : 'directory')
  const [selectedOrderId, setSelectedOrderId] = useState(initialOrderId)
  const [editingOrder, setEditingOrder] = useState(null)
  const [newOrderDate, setNewOrderDate] = useState('')
  const [filters, setFilters] = useState(initialFilters)
  const [feedback, setFeedback] = useState('')
  const [operationError, setOperationError] = useState('')
  const [orderToDelete, setOrderToDelete] = useState(null)
  const deleteDialogRef = useRef(null)
  useDialogFocus(
    deleteDialogRef,
    () => setOrderToDelete(null),
    orderToDelete?.orderId ?? '',
  )

  const customerById = useMemo(
    () => new Map(customerData.customers.map((customer) => [customer.customerId, customer])),
    [customerData.customers],
  )
  const selectedOrder = orderData.orders.find(
    (order) => order.orderId === selectedOrderId,
  )
  const selectedCustomer = selectedOrder
    ? customerById.get(selectedOrder.customerId) ?? null
    : null
  const paymentSummaries = useMemo(() => {
    if (paymentData.storageError) {
      return new Map()
    }

    return new Map(
      orderData.orders.map((order) => [
        order.orderId,
        getOrderPaymentSummary(
          paymentData.payments,
          order.orderId,
          calculateOrderTotalCents(order.items ?? []),
        ),
      ]),
    )
  }, [orderData.orders, paymentData])

  const refreshOrders = () => {
    const updatedData = loadOrderData()
    setOrderData({ ...updatedData, storageError: '' })
    return updatedData
  }

  const refreshPaymentData = () => {
    try {
      const updatedData = {
        ...loadPaymentData(),
        storageError: '',
      }
      setPaymentData(updatedData)
      return updatedData
    } catch (error) {
      const updatedData = {
        payments: [],
        nextReceiptNumber: '',
        storageError: error.message,
      }
      setPaymentData(updatedData)
      return updatedData
    }
  }

  const openNewOrderForm = () => {
    if (orderData.storageError || customerData.storageError || customerData.customers.length === 0) {
      return
    }
    setEditingOrder(null)
    setNewOrderDate(getLocalBusinessDate())
    setFeedback('')
    setOperationError('')
    setView('form')
  }

  const openEditOrderForm = (order) => {
    setEditingOrder(order)
    setFeedback('')
    setOperationError('')
    setView('form')
  }

  const handleSaveOrder = (orderFields) => {
    if (
      editingOrder
        ? !can(STAFF_PERMISSIONS.ORDERS_EDIT)
        : !can(STAFF_PERMISSIONS.ORDERS_CREATE)
    ) {
      throw new Error('You do not have permission to save order records.')
    }
    const remainingGarmentTaskCount =
      editingOrder?.productionTasks?.filter(
        (task) =>
          task.scope === 'garment' &&
          !orderFields.items.some((item) => item.itemId === task.itemId),
      ).length ?? 0
    const savedOrder = editingOrder
      ? updateOrder(editingOrder.orderId, orderFields)
      : createOrder(orderFields)
    refreshOrders()
    recordActivity(activeStaff, {
      actionType: editingOrder ? 'Order updated' : 'Order created',
      description: `${savedOrder.orderId} was ${editingOrder ? 'updated' : 'created'}.`,
      relatedId: savedOrder.orderId,
    })
    setSelectedOrderId(savedOrder.orderId)
    setFeedback(
      `${savedOrder.orderId} ${editingOrder ? 'was updated' : 'was created'} successfully.${remainingGarmentTaskCount > 0 ? ` ${remainingGarmentTaskCount} garment-specific ${remainingGarmentTaskCount === 1 ? 'task was' : 'tasks were'} kept in the order-wide checklist because its garment was removed.` : ''}`,
    )
    setView('details')
    onOrdersChanged()
    return savedOrder
  }

  const handleStatusChange = (orderId, status) => {
    if (!can(STAFF_PERMISSIONS.PRODUCTION_UPDATE)) {
      throw new Error('You do not have permission to update order production status.')
    }
    const currentOrder = orderData.orders.find((order) => order.orderId === orderId)
    if (!currentOrder) {
      throw new Error('This order is no longer available. Return to the directory and refresh.')
    }

    const updatedOrder = updateOrder(
      orderId,
      { ...currentOrder, status },
      {
        allowEmptyItems: true,
        statusActor: activeStaff
          ? {
              staffId: activeStaff.staffId,
              staffName: activeStaff.fullName,
              role: activeStaff.role,
              changedAt: new Date().toISOString(),
            }
          : null,
      },
    )
    refreshOrders()
    recordActivity(activeStaff, {
      actionType: 'Order status changed',
      description: `${orderId} status changed to ${status}.`,
      relatedId: orderId,
    })
    setFeedback('')
    onOrdersChanged()
    return updatedOrder
  }

  const handleOrderRelease = (orderId, releaseFields) => {
    if (!can(STAFF_PERMISSIONS.RELEASES_CREATE)) {
      throw new Error('You do not have permission to record order releases.')
    }
    const release = recordOrderRelease(orderId, {
      ...releaseFields,
      releasedByStaffId: activeStaff?.staffId ?? null,
      releasedByStaffName: activeStaff?.fullName ?? releaseFields.releasedBy,
      releasedByRole: activeStaff?.role ?? null,
    })
    refreshOrders()
    recordActivity(activeStaff, {
      actionType: 'Order released',
      description: `${release.orderId} was handed over and marked Collected.`,
      relatedId: release.orderId,
    })
    setFeedback(`${release.orderId} was released and marked Collected.`)
    setOperationError('')
    onOrdersChanged()
    return release
  }

  const handleProductionTasksChange = (orderId, productionTasks) => {
    const currentOrder = orderData.orders.find((order) => order.orderId === orderId)
    if (!currentOrder) {
      throw new Error('This order is no longer available. Return to the directory and refresh.')
    }

    const progress = calculateProductionProgress(productionTasks)
    let status = currentOrder.status
    if (
      status === 'Received' &&
      progress.completed > 0
    ) {
      status = 'In Progress'
    } else if (status === 'Ready' && progress.remaining > 0) {
      status = 'In Progress'
    }

    const updatedOrder = updateOrder(
      orderId,
      { ...currentOrder, productionTasks, status },
      { allowEmptyItems: true },
    )
    refreshOrders()
    onOrdersChanged()
    return updatedOrder
  }

  const handleDeleteOrder = () => {
    if (!orderToDelete) {
      return
    }
    if (!can(STAFF_PERMISSIONS.ORDERS_DELETE)) {
      setOperationError('You do not have permission to delete order records.')
      setOrderToDelete(null)
      return
    }

    if (paymentData.storageError) {
      setOperationError(
        'Payment history could not be verified, so this order cannot be deleted. Resolve the payment storage issue first.',
      )
      setOrderToDelete(null)
      return
    }
    if (
      paymentData.payments.some(
        (payment) => payment.orderId === orderToDelete.orderId,
      )
    ) {
      setOperationError(
        'Orders with recorded payments cannot be deleted. Keep the order and change its status to Cancelled if needed.',
      )
      setOrderToDelete(null)
      return
    }
    if ((orderToDelete.releaseHistory ?? []).length > 0) {
      setOperationError(
        'Orders with release history cannot be deleted. Keep the order to preserve its handover record.',
      )
      setOrderToDelete(null)
      return
    }

    try {
      deleteOrder(orderToDelete.orderId)
      refreshOrders()
      recordActivity(activeStaff, {
        actionType: 'Order deleted',
        description: `${orderToDelete.orderId} was deleted.`,
        relatedId: orderToDelete.orderId,
      })
      setOrderToDelete(null)
      setSelectedOrderId('')
      setView('directory')
      setFeedback(`${orderToDelete.orderId} was deleted. Its number will not be reused.`)
      setOperationError('')
      onOrdersChanged()
    } catch (error) {
      setOperationError(error.message)
      setOrderToDelete(null)
    }
  }

  const selectOrder = (order) => {
    setSelectedOrderId(order.orderId)
    setFeedback('')
    setOperationError('')
    setView('details')
  }

  const updateFilter = (field, value) => {
    setFilters((current) => ({ ...current, [field]: value }))
  }

  const clearFilters = () => setFilters({ ...initialFilters })

  const openCustomer = (customerId) => {
    if (customerById.has(customerId)) {
      onOpenCustomer(customerId)
    }
  }

  const orderQuickViews = [
    {
      id: 'all',
      label: 'All orders',
      detail: 'Every order status',
      count: orderData.orders.length,
      icon: 'orders',
      filters: {},
    },
    {
      id: 'in-progress',
      label: 'In production',
      detail: 'Currently being worked on',
      count: orderData.orders.filter((order) => order.status === 'In Progress').length,
      icon: 'clock',
      filters: { status: 'In Progress' },
    },
    {
      id: 'ready',
      label: 'Ready for pickup',
      detail: 'Waiting for collection',
      count: orderData.orders.filter((order) => order.status === 'Ready').length,
      icon: 'checkCircle',
      filters: { status: 'Ready' },
    },
    {
      id: 'overdue',
      label: 'Overdue pickups',
      detail: 'Past requested pickup date',
      count: orderData.orders.filter(
        (order) =>
          order.requestedPickupDate < orderData.today &&
          !['Collected', 'Cancelled'].includes(order.status),
      ).length,
      icon: 'alert',
      filters: { pickup: 'Overdue' },
    },
  ]
  const quickViewHasNoExtraFilters =
    !filters.search &&
    filters.priority === 'All priorities' &&
    !filters.pickupDate &&
    filters.sort === 'Newest first'
  const activeOrderQuickView = quickViewHasNoExtraFilters
    ? orderQuickViews.find((quickView) => {
        const status = quickView.filters.status ?? 'All statuses'
        const pickup = quickView.filters.pickup ?? 'Any pickup date'
        return filters.status === status && filters.pickup === pickup
      })?.id ?? ''
    : ''

  return (
    <section className="order-module">
      {view === 'directory' && (
        <>
          <header className="customer-page-header order-page-header">
            <div>
              <p className="customer-eyebrow">ORDER MANAGEMENT</p>
              <h1 id="orders-page-title">Orders</h1>
              <p>Manage production, fittings, and pickups from one place.</p>
            </div>
            <button
              className="customer-button customer-button--primary"
              disabled={
                Boolean(orderData.storageError) ||
                Boolean(customerData.storageError) ||
                customerData.customers.length === 0
              }
              onClick={openNewOrderForm}
              type="button"
            >
              <Icon name="plus" size={17} />
              Add order
            </button>
          </header>

          <div className="customer-local-notice">
            <span className="customer-local-indicator" />
            <div>
              <strong>Saved on this device only</strong>
              <span>Orders use this browser’s local storage and are not synced to other devices.</span>
            </div>
          </div>

          {!orderData.storageError && (
            <section aria-label="Order quick filters" className="order-overview-grid">
              {orderQuickViews.map((quickView) => (
                <button
                  aria-pressed={activeOrderQuickView === quickView.id}
                  className={`order-overview-card${activeOrderQuickView === quickView.id ? ' order-overview-card--active' : ''}`}
                  key={quickView.id}
                  onClick={() => setFilters({ ...initialFilters, ...quickView.filters })}
                  type="button"
                >
                  <span className="order-overview-icon">
                    <Icon name={quickView.icon} size={17} />
                  </span>
                  <span className="order-overview-copy">
                    <strong>{quickView.count}</strong>
                    <span>{quickView.label}</span>
                    <small>{quickView.detail}</small>
                  </span>
                  <Icon className="order-overview-arrow" name="chevronRight" size={15} />
                </button>
              ))}
            </section>
          )}

          {customerData.storageError && (
            <div className="customer-alert customer-alert--error" role="alert">
              <Icon name="alert" size={17} />
              <span>Customer records could not be read, so orders cannot be created or edited. {customerData.storageError}</span>
            </div>
          )}
          {operationError && (
            <div className="customer-alert customer-alert--error" role="alert">
              <Icon name="alert" size={17} />
              <span>{operationError}</span>
            </div>
          )}
          {feedback && (
            <div className="customer-alert customer-alert--success" role="status">
              <Icon name="checkCircle" size={17} />
              <span>{feedback}</span>
            </div>
          )}

          {orderData.storageError ? (
            <div className="customer-card customer-empty-state order-data-error" role="alert">
              <span aria-hidden="true" className="customer-empty-icon customer-empty-icon--error">
                <Icon name="alert" size={23} />
              </span>
              <h2>Order data unavailable</h2>
              <p>{orderData.storageError}</p>
              <p>Saved order data was not overwritten.</p>
            </div>
          ) : (
            <OrderDirectory
              customers={customerData.customers}
              disableCreate={
                Boolean(customerData.storageError) || customerData.customers.length === 0
              }
              filters={filters}
              onAddOrder={openNewOrderForm}
              onClearFilters={clearFilters}
              onDeleteOrder={setOrderToDelete}
              onEditOrder={openEditOrderForm}
              onFilterChange={updateFilter}
              onOpenOrder={selectOrder}
              orders={orderData.orders}
              paymentDataError={paymentData.storageError}
              paymentSummaries={paymentSummaries}
              today={orderData.today}
            />
          )}

          {customerData.customers.length === 0 && !customerData.storageError && (
            <div className="customer-alert customer-alert--info" role="status">
              <Icon name="customers" size={17} />
              <span>Register a customer before creating an order.</span>
              <button className="customer-text-button" onClick={onNavigateCustomers} type="button">
                Go to customers
              </button>
            </div>
          )}
        </>
      )}

      {view !== 'directory' && customerData.storageError && (
        <div className="customer-alert customer-alert--error" role="alert">
          <Icon name="alert" size={17} />
          <span>{customerData.storageError}</span>
        </div>
      )}

      {view === 'form' && (
        <OrderForm
          customers={customerData.customers}
          key={editingOrder?.orderId ?? 'new-order'}
          newOrderDate={newOrderDate}
          nextOrderNumber={orderData.nextOrderNumber}
          nextQueueNumber={orderData.nextQueueNumber}
          onCancel={() => {
            setView(editingOrder ? 'details' : 'directory')
            setOperationError('')
          }}
          onOpenCustomer={openCustomer}
          onSave={handleSaveOrder}
          order={editingOrder}
        />
      )}

      {view === 'details' && selectedOrder && (
        <OrderDetails
          activeStaff={activeStaff}
          customer={selectedCustomer}
          deleteDisabled={
            Boolean(paymentData.storageError) ||
            (paymentSummaries.get(selectedOrder.orderId)?.paymentCount ?? 0) > 0 ||
            (selectedOrder.releaseHistory ?? []).length > 0
          }
          message={feedback}
          onBack={() => {
            setView('directory')
            setFeedback('')
          }}
          onDelete={() => setOrderToDelete(selectedOrder)}
          onEdit={() => openEditOrderForm(selectedOrder)}
          onOpenCustomer={openCustomer}
          onOrderRelease={handleOrderRelease}
          onPaymentsChanged={refreshPaymentData}
          onProductionTasksChange={handleProductionTasksChange}
          onStatusChange={handleStatusChange}
          order={selectedOrder}
          paymentSummary={paymentSummaries.get(selectedOrder.orderId)}
          payments={paymentData.payments}
          paymentsError={paymentData.storageError}
        />
      )}

      {view === 'details' && !selectedOrder && (
        <div className="customer-alert customer-alert--error" role="alert">
          This order is no longer available. Return to the order directory.
          <button className="customer-text-button" onClick={() => setView('directory')} type="button">
            Back to orders
          </button>
        </div>
      )}

      {orderToDelete && (
        <div className="customer-dialog-backdrop">
          <section
            ref={deleteDialogRef}
            aria-describedby="delete-order-description"
            aria-labelledby="delete-order-title"
            aria-modal="true"
            className="customer-delete-dialog"
            role="alertdialog"
          >
            <span aria-hidden="true" className="customer-delete-icon">
              <Icon name="trash" size={20} />
            </span>
            <h2 id="delete-order-title">Delete this order?</h2>
            <p id="delete-order-description">
              <strong>{orderToDelete.orderId}</strong> for{' '}
              {customerById.get(orderToDelete.customerId)?.fullName ?? 'an unavailable customer'}{' '}
              will be removed from this device. The order number and queue number will not be reused.
            </p>
            {operationError && <p className="customer-field-error" role="alert">{operationError}</p>}
            <div className="customer-dialog-actions">
              <button
                className="customer-button customer-button--secondary"
                onClick={() => setOrderToDelete(null)}
                type="button"
              >
                Keep order
              </button>
              <button
                className="customer-button customer-button--danger"
                onClick={handleDeleteOrder}
                type="button"
              >
                Delete order
              </button>
            </div>
          </section>
        </div>
      )}
    </section>
  )
}

export default OrderManagement
