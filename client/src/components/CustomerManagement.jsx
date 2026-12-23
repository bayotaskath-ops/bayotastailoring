import { useMemo, useRef, useState } from 'react'
import CustomerForm from './CustomerForm.jsx'
import CustomerProfile from './CustomerProfile.jsx'
import Icon from './Icon.jsx'
import {
  createCustomer,
  deleteCustomer,
  loadCustomerData,
  updateCustomer,
} from '../services/customerStorage.js'
import { loadOrderData } from '../services/orderStorage.js'
import {
  calculateOrderTotalCents,
  getOrderPaymentSummary,
  loadPaymentData,
} from '../services/paymentStorage.js'
import { hasPermission, STAFF_PERMISSIONS } from '../services/staffPermissions.js'
import { recordActivity } from '../services/activityLogStorage.js'
import useDialogFocus from '../hooks/useDialogFocus.js'

function getInitialData() {
  try {
    return { ...loadCustomerData(), storageError: '' }
  } catch (error) {
    return {
      customers: [],
      nextCustomerNumber: '',
      storageError: error.message,
    }
  }
}

function getInitialOrderHistory() {
  try {
    return { orders: loadOrderData().orders, storageError: '' }
  } catch (error) {
    return { orders: [], storageError: error.message }
  }
}

function getInitialPaymentHistory() {
  try {
    return { payments: loadPaymentData().payments, storageError: '' }
  } catch (error) {
    return { payments: [], storageError: error.message }
  }
}

const formatDate = (value) =>
  new Intl.DateTimeFormat('en-PH', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(new Date(value))

function CustomerManagement({ activeStaff, openCustomerId = '' }) {
  const can = (permission) => hasPermission(activeStaff, permission)
  const [data, setData] = useState(getInitialData)
  const [orderHistoryData] = useState(getInitialOrderHistory)
  const [paymentHistoryData] = useState(getInitialPaymentHistory)
  const [view, setView] = useState(openCustomerId ? 'profile' : 'directory')
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedCustomerId, setSelectedCustomerId] = useState(openCustomerId)
  const [editingCustomer, setEditingCustomer] = useState(null)
  const [newCustomerRegisteredAt, setNewCustomerRegisteredAt] = useState('')
  const [feedback, setFeedback] = useState('')
  const [operationError, setOperationError] = useState('')
  const [customerToDelete, setCustomerToDelete] = useState(null)
  const deleteDialogRef = useRef(null)
  useDialogFocus(
    deleteDialogRef,
    () => setCustomerToDelete(null),
    customerToDelete?.customerId ?? '',
  )

  const customerById = data.customers.find(
    (customer) => customer.customerId === selectedCustomerId,
  )
  const paymentSummaries = useMemo(() => {
    if (orderHistoryData.storageError || paymentHistoryData.storageError) {
      return new Map()
    }

    return new Map(
      orderHistoryData.orders.map((order) => [
        order.orderId,
        getOrderPaymentSummary(
          paymentHistoryData.payments,
          order.orderId,
          calculateOrderTotalCents(order.items ?? []),
        ),
      ]),
    )
  }, [orderHistoryData, paymentHistoryData])
  const filteredCustomers = useMemo(() => {
    const query = searchQuery.trim().toLowerCase()
    if (!query) {
      return data.customers
    }

    return data.customers.filter((customer) =>
      `${customer.customerId} ${customer.fullName} ${customer.contactNumber}`
        .toLowerCase()
        .includes(query),
    )
  }, [data.customers, searchQuery])

  const refreshCustomers = () => {
    try {
      const updatedData = loadCustomerData()
      setData({ ...updatedData, storageError: '' })
      return updatedData
    } catch (error) {
      setOperationError(error.message)
      return null
    }
  }

  const openNewCustomerForm = () => {
    if (!can(STAFF_PERMISSIONS.CUSTOMERS_CREATE)) {
      setOperationError('You do not have permission to create customer records.')
      return
    }
    setEditingCustomer(null)
    setNewCustomerRegisteredAt(new Date().toISOString())
    setFeedback('')
    setOperationError('')
    setView('form')
  }

  const openEditForm = (customer) => {
    if (!can(STAFF_PERMISSIONS.CUSTOMERS_EDIT)) {
      setOperationError('You do not have permission to edit customer records.')
      return
    }
    setEditingCustomer(customer)
    setFeedback('')
    setOperationError('')
    setView('form')
  }

  const handleSaveCustomer = (customerFields) => {
    if (
      editingCustomer
        ? !can(STAFF_PERMISSIONS.CUSTOMERS_EDIT)
        : !can(STAFF_PERMISSIONS.CUSTOMERS_CREATE)
    ) {
      throw new Error('You do not have permission to save customer records.')
    }
    const savedCustomer = editingCustomer
      ? updateCustomer(editingCustomer.customerId, customerFields)
      : createCustomer(customerFields)
    const updatedData = refreshCustomers()
    recordActivity(activeStaff, {
      actionType: editingCustomer ? 'Customer updated' : 'Customer created',
      description: `${savedCustomer.fullName} ${editingCustomer ? 'was updated' : 'was created'}.`,
      relatedId: savedCustomer.customerId,
    })

    setSelectedCustomerId(savedCustomer.customerId)
    setFeedback(
      `${savedCustomer.fullName} ${editingCustomer ? 'was updated' : 'was added'} successfully.`,
    )
    setView('profile')

    if (!updatedData) {
      setOperationError('The customer was saved, but the updated directory could not be reloaded.')
    }
    return savedCustomer
  }

  const handleDeleteCustomer = () => {
    if (!customerToDelete) {
      return
    }
    if (!can(STAFF_PERMISSIONS.CUSTOMERS_DELETE)) {
      setOperationError('You do not have permission to delete customer records.')
      setCustomerToDelete(null)
      return
    }

    try {
      deleteCustomer(customerToDelete.customerId)
      const updatedData = loadCustomerData()
      setData({ ...updatedData, storageError: '' })
      recordActivity(activeStaff, {
        actionType: 'Customer deleted',
        description: `${customerToDelete.fullName} was deleted.`,
        relatedId: customerToDelete.customerId,
      })
      setCustomerToDelete(null)
      setSelectedCustomerId('')
      setView('directory')
      setFeedback(`${customerToDelete.fullName} was deleted.`)
      setOperationError('')
    } catch (error) {
      setOperationError(error.message)
      setCustomerToDelete(null)
    }
  }

  const requestDelete = (customer) => {
    if (!can(STAFF_PERMISSIONS.CUSTOMERS_DELETE)) {
      setOperationError('You do not have permission to delete customer records.')
      return
    }
    setOperationError('')
    setCustomerToDelete(customer)
  }

  const selectCustomer = (customer) => {
    setSelectedCustomerId(customer.customerId)
    setFeedback('')
    setOperationError('')
    setView('profile')
  }

  return (
    <section className="customer-module">
      {view === 'directory' && (
        <>
          <header className="customer-page-header customers-page-header">
            <div>
              <p className="customer-eyebrow">CUSTOMER MANAGEMENT</p>
              <h1 id="customers-page-title">Customers</h1>
              <p>Organize customer profiles and their fitting records in one place.</p>
            </div>
            <button
              className="customer-button customer-button--primary"
              disabled={Boolean(data.storageError)}
              onClick={openNewCustomerForm}
              type="button"
            >
              <Icon name="plus" size={17} />
              Add customer
            </button>
          </header>

          <div className="customer-local-notice">
            <span className="customer-local-indicator" />
            <div>
              <strong>Saved on this device only</strong>
              <span>Customer records use this browser’s local storage. They are not synced to Supabase or other devices.</span>
            </div>
          </div>

          <section aria-label="Customer overview" className="customer-overview-grid">
            <article>
              <span><Icon name="customers" size={18} /></span>
              <div><strong>{data.customers.length}</strong><small>Total customers</small></div>
            </article>
            <article>
              <span><Icon name="search" size={18} /></span>
              <div><strong>{filteredCustomers.length}</strong><small>Shown in directory</small></div>
            </article>
            <article>
              <span><Icon name="calendar" size={18} /></span>
              <div>
                <strong>{data.customers.filter((customer) => Boolean(customer.contactNumber?.trim())).length}</strong>
                <small>With contact numbers</small>
              </div>
            </article>
            <article>
              <span><Icon name="orders" size={18} /></span>
              <div>
                <strong>{new Set(orderHistoryData.orders.map((order) => order.customerId)).size}</strong>
                <small>Customers with orders</small>
              </div>
            </article>
          </section>

          {data.storageError && (
            <div className="customer-alert customer-alert--error" role="alert">
              <Icon name="alert" size={17} />
              <span>{data.storageError}</span>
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

          <section aria-labelledby="customer-directory-title" className="customer-card customer-directory-card">
            <div className="customer-directory-heading">
              <div>
                <h2 id="customer-directory-title">Customer directory</h2>
                <p>Search by customer ID, name, or contact number.</p>
              </div>
              <span className="customer-count-pill">
                {filteredCustomers.length} of {data.customers.length} shown
              </span>
            </div>

            <div className="customer-search-row">
              <label className="customer-search-field">
                <Icon name="search" size={18} />
                <span className="visually-hidden">Search customers</span>
                <input
                  onChange={(event) => setSearchQuery(event.target.value)}
                  placeholder="Search ID, name, or contact number"
                  type="search"
                  value={searchQuery}
                />
              </label>
              {searchQuery && (
                <button
                  aria-label="Clear customer search"
                  className="customer-clear-search"
                  onClick={() => setSearchQuery('')}
                  type="button"
                >
                  <Icon name="x" size={16} />
                  Clear
                </button>
              )}
            </div>

            {data.storageError ? (
              <div className="customer-empty-state">
                <span aria-hidden="true" className="customer-empty-icon customer-empty-icon--error">
                  <Icon name="alert" size={23} />
                </span>
                <h3>Customer data unavailable</h3>
                <p>Saved data was not overwritten. Resolve the storage issue before making changes.</p>
              </div>
            ) : data.customers.length === 0 ? (
              <div className="customer-empty-state">
                <span aria-hidden="true" className="customer-empty-icon">
                  <Icon name="customers" size={23} />
                </span>
                <h3>No customers yet</h3>
                <p>Add your first customer to start building the directory.</p>
                {!data.storageError && (
                  <button
                    className="customer-button customer-button--primary"
                    onClick={openNewCustomerForm}
                    type="button"
                  >
                    <Icon name="plus" size={16} />
                    Register a customer
                  </button>
                )}
              </div>
            ) : filteredCustomers.length === 0 ? (
              <div className="customer-empty-state customer-empty-state--search">
                <span aria-hidden="true" className="customer-empty-icon">
                  <Icon name="search" size={22} />
                </span>
                <h3>No matching customers</h3>
                <p>Try a different ID, name, or contact number.</p>
                <button
                  className="customer-text-button"
                  onClick={() => setSearchQuery('')}
                  type="button"
                >
                  Clear search
                </button>
              </div>
            ) : (
              <>
                <p aria-live="polite" className="customer-results-count">
                  Showing {filteredCustomers.length} of {data.customers.length} customers
                </p>
                <div className="customer-table-wrap">
                  <table className="customer-table">
                    <thead>
                      <tr>
                        <th scope="col">Customer ID</th>
                        <th scope="col">Full name</th>
                        <th scope="col">Contact number</th>
                        <th scope="col">Address</th>
                        <th scope="col">Date registered</th>
                        <th scope="col">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredCustomers.map((customer) => (
                        <tr key={customer.customerId}>
                          <td><span className="customer-id-pill">{customer.customerId}</span></td>
                          <td className="customer-table-name">{customer.fullName}</td>
                          <td>{customer.contactNumber}</td>
                          <td className="customer-table-address">{customer.address}</td>
                          <td>{formatDate(customer.registeredAt)}</td>
                          <td>
                            <div className="customer-row-actions">
                              <button
                                aria-label={`View ${customer.fullName} profile`}
                                onClick={() => selectCustomer(customer)}
                                type="button"
                              >
                                View
                              </button>
                              <button
                                aria-label={`Edit ${customer.fullName}`}
                                onClick={() => openEditForm(customer)}
                                type="button"
                              >
                                Edit
                              </button>
                              {can(STAFF_PERMISSIONS.CUSTOMERS_DELETE) && (
                                <button
                                  aria-label={`Delete ${customer.fullName}`}
                                  className="customer-row-delete"
                                  onClick={() => requestDelete(customer)}
                                  type="button"
                                >
                                  Delete
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="customer-mobile-list">
                  {filteredCustomers.map((customer) => (
                    <article className="customer-mobile-card" key={customer.customerId}>
                      <div className="customer-mobile-card-heading">
                        <div>
                          <span className="customer-id-pill">{customer.customerId}</span>
                          <h3>{customer.fullName}</h3>
                        </div>
                        <button
                          aria-label={`View ${customer.fullName} profile`}
                          className="customer-mobile-view"
                          onClick={() => selectCustomer(customer)}
                          type="button"
                        >
                          <Icon name="chevronRight" size={18} />
                        </button>
                      </div>
                      <dl>
                        <div><dt>Contact</dt><dd>{customer.contactNumber}</dd></div>
                        <div><dt>Address</dt><dd>{customer.address}</dd></div>
                        <div><dt>Registered</dt><dd>{formatDate(customer.registeredAt)}</dd></div>
                      </dl>
                      <div className="customer-mobile-actions">
                        <button onClick={() => openEditForm(customer)} type="button">Edit</button>
                        {can(STAFF_PERMISSIONS.CUSTOMERS_DELETE) && (
                          <button
                            className="customer-row-delete"
                            onClick={() => requestDelete(customer)}
                            type="button"
                          >
                            Delete
                          </button>
                        )}
                      </div>
                    </article>
                  ))}
                </div>
              </>
            )}
          </section>
        </>
      )}

      {view === 'form' && (
        <CustomerForm
          customer={editingCustomer}
          key={editingCustomer?.customerId ?? 'new-customer'}
          newCustomerRegisteredAt={newCustomerRegisteredAt}
          nextCustomerNumber={data.nextCustomerNumber}
          onCancel={() => {
            setView(editingCustomer ? 'profile' : 'directory')
            setOperationError('')
          }}
          onSave={handleSaveCustomer}
        />
      )}

      {view !== 'directory' && operationError && (
        <div className="customer-alert customer-alert--error" role="alert">
          <Icon name="alert" size={17} />
          <span>{operationError}</span>
        </div>
      )}

      {view === 'profile' && customerById && (
        <CustomerProfile
          customer={customerById}
          message={feedback}
          onBack={() => {
            setView('directory')
            setFeedback('')
          }}
          onDelete={() => requestDelete(customerById)}
          canDelete={can(STAFF_PERMISSIONS.CUSTOMERS_DELETE)}
          onEdit={() => openEditForm(customerById)}
          orders={orderHistoryData.orders}
          ordersError={orderHistoryData.storageError}
          paymentSummaries={paymentSummaries}
          paymentsError={paymentHistoryData.storageError}
        />
      )}

      {view === 'profile' && !customerById && (
        <div className="customer-alert customer-alert--error" role="alert">
          This customer is no longer available. Return to the directory and refresh your search.
          <button
            className="customer-text-button"
            onClick={() => setView('directory')}
            type="button"
          >
            Back to customers
          </button>
        </div>
      )}

      {customerToDelete && (
        <div className="customer-dialog-backdrop">
          <section
            ref={deleteDialogRef}
            aria-describedby="delete-customer-description"
            aria-labelledby="delete-customer-title"
            aria-modal="true"
            className="customer-delete-dialog"
            role="alertdialog"
          >
            <span aria-hidden="true" className="customer-delete-icon">
              <Icon name="trash" size={20} />
            </span>
            <h2 id="delete-customer-title">Delete this customer?</h2>
            <p id="delete-customer-description">
              <strong>{customerToDelete.fullName}</strong> ({customerToDelete.customerId}) will be removed from this device. This cannot be undone.
            </p>
            {operationError && <p className="customer-field-error" role="alert">{operationError}</p>}
            <div className="customer-dialog-actions">
              <button
                className="customer-button customer-button--secondary"
                onClick={() => setCustomerToDelete(null)}
                type="button"
              >
                Keep customer
              </button>
              <button
                className="customer-button customer-button--danger"
                onClick={handleDeleteCustomer}
                type="button"
              >
                Delete customer
              </button>
            </div>
          </section>
        </div>
      )}
    </section>
  )
}

export default CustomerManagement
