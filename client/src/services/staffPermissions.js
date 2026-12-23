export const STAFF_PERMISSIONS = Object.freeze({
  DASHBOARD_VIEW: 'dashboard.view',
  CUSTOMERS_VIEW: 'customers.view',
  CUSTOMERS_CREATE: 'customers.create',
  CUSTOMERS_EDIT: 'customers.edit',
  CUSTOMERS_DELETE: 'customers.delete',
  ORDERS_VIEW: 'orders.view',
  ORDERS_CREATE: 'orders.create',
  ORDERS_EDIT: 'orders.edit',
  ORDERS_DELETE: 'orders.delete',
  PRODUCTION_VIEW: 'production.view',
  PRODUCTION_UPDATE: 'production.update',
  PAYMENTS_VIEW: 'payments.view',
  PAYMENTS_RECORD: 'payments.record',
  PAYMENTS_MANAGE: 'payments.manage',
  RECEIPTS_VIEW: 'receipts.view',
  RECEIPTS_PRINT: 'receipts.print',
  RELEASES_VIEW: 'releases.view',
  RELEASES_CREATE: 'releases.create',
  STAFF_VIEW: 'staff.view',
  STAFF_CREATE: 'staff.create',
  STAFF_EDIT: 'staff.edit',
  STAFF_DELETE: 'staff.delete',
  STAFF_MANAGE_ROLES: 'staff.manage_roles',
  ACTIVITY_VIEW: 'activity.view',
  REPORTS_VIEW: 'reports.view',
  NOTIFICATIONS_VIEW: 'notifications.view',
  NOTIFICATIONS_MANAGE: 'notifications.manage',
})

const OWNER_PERMISSIONS = new Set(Object.values(STAFF_PERMISSIONS))

const STAFF_ROLE_PERMISSIONS = new Set([
  STAFF_PERMISSIONS.DASHBOARD_VIEW,
  STAFF_PERMISSIONS.CUSTOMERS_VIEW,
  STAFF_PERMISSIONS.CUSTOMERS_CREATE,
  STAFF_PERMISSIONS.CUSTOMERS_EDIT,
  STAFF_PERMISSIONS.ORDERS_VIEW,
  STAFF_PERMISSIONS.ORDERS_CREATE,
  STAFF_PERMISSIONS.ORDERS_EDIT,
  STAFF_PERMISSIONS.PRODUCTION_VIEW,
  STAFF_PERMISSIONS.PRODUCTION_UPDATE,
  STAFF_PERMISSIONS.PAYMENTS_VIEW,
  STAFF_PERMISSIONS.RECEIPTS_VIEW,
  STAFF_PERMISSIONS.RECEIPTS_PRINT,
  STAFF_PERMISSIONS.RELEASES_VIEW,
  STAFF_PERMISSIONS.RELEASES_CREATE,
  STAFF_PERMISSIONS.REPORTS_VIEW,
  STAFF_PERMISSIONS.NOTIFICATIONS_VIEW,
  STAFF_PERMISSIONS.NOTIFICATIONS_MANAGE,
])

export function hasPermission(activeStaff, permission) {
  if (!activeStaff || activeStaff.accountStatus !== 'Active') {
    return false
  }
  if (activeStaff.role === 'Owner') {
    return OWNER_PERMISSIONS.has(permission)
  }
  return activeStaff.role === 'Staff' && STAFF_ROLE_PERMISSIONS.has(permission)
}
