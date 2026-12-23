const STANDARD_TASKS = [
  { key: 'confirm-measurements', name: 'Confirm customer measurements' },
  { key: 'confirm-fabric-design', name: 'Confirm fabric and design' },
  { key: 'prepare-fabric', name: 'Prepare and inspect fabric' },
  { key: 'cut-fabric', name: 'Cut fabric' },
  { key: 'sew-garment', name: 'Sew garment' },
  { key: 'initial-fitting', name: 'Initial fitting' },
  { key: 'make-adjustments', name: 'Make requested adjustments' },
  { key: 'final-inspection', name: 'Final inspection' },
  { key: 'prepare-for-pickup', name: 'Prepare garment for pickup' },
]

const STANDARD_TASK_KEYS = new Set(STANDARD_TASKS.map((task) => task.key))

export function createDefaultProductionTasks(orderId) {
  return STANDARD_TASKS.map((task) => ({
    taskId: `${orderId}:standard:${task.key}`,
    templateKey: task.key,
    kind: 'standard',
    scope: 'order',
    itemId: null,
    name: task.name,
    isComplete: false,
    completedAt: null,
    completedBy: '',
    responsibleName: 'Local user',
    remarks: '',
  }))
}

export function createProductionTaskId() {
  if (globalThis.crypto?.randomUUID) {
    return globalThis.crypto.randomUUID()
  }
  return `task-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`
}

export function isStandardProductionTaskKey(key) {
  return STANDARD_TASK_KEYS.has(key)
}

export function calculateProductionProgress(tasks = []) {
  const total = tasks.length
  const completed = tasks.filter((task) => task.isComplete).length
  const remaining = total - completed

  return {
    total,
    completed,
    remaining,
    percent: total === 0 ? 0 : Math.round((completed / total) * 100),
  }
}

export function isAwaitingFinalInspection(tasks = []) {
  const finalInspectionIndex = tasks.findIndex(
    (task) => task.templateKey === 'final-inspection',
  )

  if (
    finalInspectionIndex === -1 ||
    tasks[finalInspectionIndex].isComplete ||
    !tasks.slice(0, finalInspectionIndex).every((task) => task.isComplete)
  ) {
    return false
  }

  return tasks.every(
    (task) => task.kind === 'standard' || task.isComplete,
  )
}

export function getProductionGroup(order) {
  if (order.status === 'Ready') {
    return 'Ready for Pickup'
  }
  if (isAwaitingFinalInspection(order.productionTasks ?? [])) {
    return 'Awaiting Final Inspection'
  }
  if (
    order.status === 'In Progress' ||
    calculateProductionProgress(order.productionTasks ?? []).completed > 0
  ) {
    return 'In Progress'
  }
  return 'Not Started'
}
