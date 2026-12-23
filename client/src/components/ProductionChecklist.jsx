import { useRef, useState } from 'react'
import Icon from './Icon.jsx'
import ProductionProgress from './ProductionProgress.jsx'
import { createProductionTaskId } from '../services/productionTracking.js'
import { hasPermission, STAFF_PERMISSIONS } from '../services/staffPermissions.js'
import { recordActivity } from '../services/activityLogStorage.js'
import useDialogFocus from '../hooks/useDialogFocus.js'

const formatTimestamp = (value) =>
  new Intl.DateTimeFormat('en-PH', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(value))

const getGarmentName = (item) =>
  item.category === 'Custom' ? item.customName || 'Custom garment' : item.category

function ProductionChecklist({ activeStaff, items, onSave, orderStatus, tasks }) {
  const canUpdate = hasPermission(activeStaff, STAFF_PERMISSIONS.PRODUCTION_UPDATE)
  const [newTaskName, setNewTaskName] = useState('')
  const [newTaskScope, setNewTaskScope] = useState('order')
  const [newTaskItemId, setNewTaskItemId] = useState('')
  const [editingTaskId, setEditingTaskId] = useState('')
  const [editDraft, setEditDraft] = useState(null)
  const [taskToRemove, setTaskToRemove] = useState(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const taskDialogRef = useRef(null)
  useDialogFocus(
    taskDialogRef,
    () => setTaskToRemove(null),
    taskToRemove?.taskId ?? '',
  )

  const saveTasks = (updatedTasks, successMessage) => {
    if (!canUpdate) {
      setError('You do not have permission to update production checklists.')
      setNotice('')
      return false
    }
    try {
      const updatedOrder = onSave(updatedTasks)
      setError('')
      setNotice(
        updatedOrder.status !== orderStatus
          ? `Checklist saved. Order status changed to ${updatedOrder.status}.`
          : successMessage,
      )
      return true
    } catch (saveError) {
      setError(saveError.message || 'The production checklist could not be saved.')
      setNotice('')
      return false
    }
  }

  const updateTask = (taskId, changes, message) => {
    const updatedTasks = tasks.map((task) =>
      task.taskId === taskId ? { ...task, ...changes } : task,
    )
    return saveTasks(updatedTasks, message)
  }

  const toggleTask = (task) => {
    const isComplete = !task.isComplete
    const actorFields = activeStaff
      ? {
          staffId: activeStaff.staffId,
          staffName: activeStaff.fullName,
          role: activeStaff.role,
          actionAt: new Date().toISOString(),
        }
      : null
    const saved = updateTask(
      task.taskId,
      {
        isComplete,
        completedAt: isComplete ? new Date().toISOString() : null,
        completedBy: isComplete
          ? activeStaff?.fullName || task.responsibleName.trim() || 'Local user'
          : '',
        completedByStaffId: isComplete ? activeStaff?.staffId ?? null : null,
        completedByRole: isComplete ? activeStaff?.role ?? null : null,
        reopenedAt: !isComplete ? actorFields?.actionAt ?? null : null,
        reopenedByStaffId: !isComplete ? actorFields?.staffId ?? null : null,
        reopenedByStaffName: !isComplete ? actorFields?.staffName ?? null : null,
        reopenedByRole: !isComplete ? actorFields?.role ?? null : null,
        responsibleName: activeStaff?.fullName || task.responsibleName.trim() || 'Local user',
      },
      isComplete ? 'Task marked complete.' : 'Task reopened.',
    )
    if (saved) {
      recordActivity(activeStaff, {
        actionType: isComplete ? 'Production task completed' : 'Production task reopened',
        description: `${task.name} was ${isComplete ? 'completed' : 'reopened'}.`,
        relatedId: task.taskId,
      })
    }
  }

  const openTaskEditor = (task) => {
    setEditingTaskId(task.taskId)
    setEditDraft({
      name: task.name,
      responsibleName: task.responsibleName,
      remarks: task.remarks,
    })
    setError('')
    setNotice('')
  }

  const saveTaskDetails = (task) => {
    if (!editDraft.name.trim()) {
      setError('Enter a task name.')
      return
    }
    if (editDraft.name.trim().length > 120 || editDraft.responsibleName.length > 80) {
      setError('Task names must be at most 120 characters and staff names at most 80.')
      return
    }
    if (editDraft.remarks.length > 1000) {
      setError('Task remarks must be 1000 characters or fewer.')
      return
    }

    const saved = updateTask(
      task.taskId,
      {
        name: editDraft.name.trim(),
        responsibleName: editDraft.responsibleName.trim(),
        remarks: editDraft.remarks.trim(),
      },
      'Task details saved.',
    )
    if (saved) {
      setEditingTaskId('')
      setEditDraft(null)
    }
  }

  const addTask = (event) => {
    event.preventDefault()
    const name = newTaskName.trim()
    if (!name) {
      setError('Enter a task name.')
      return
    }
    if (name.length > 120) {
      setError('Task names must be 120 characters or fewer.')
      return
    }
    if (tasks.length >= 100) {
      setError('An order can have up to 100 production tasks.')
      return
    }
    if (
      newTaskScope === 'garment' &&
      !items.some((item) => item.itemId === newTaskItemId)
    ) {
      setError('Choose a garment for this task, or set it to order-wide.')
      return
    }

    const task = {
      taskId: createProductionTaskId(),
      templateKey: null,
      kind: 'custom',
      scope: newTaskScope,
      itemId: newTaskScope === 'garment' ? newTaskItemId : null,
      name,
      isComplete: false,
      completedAt: null,
      completedBy: '',
      responsibleName: 'Local user',
      remarks: '',
    }
    if (saveTasks([...tasks, task], 'Custom production task added.')) {
      setNewTaskName('')
      setNewTaskScope('order')
      setNewTaskItemId('')
    }
  }

  const removeTask = () => {
    if (!taskToRemove) {
      return
    }
    if (
      saveTasks(
        tasks.filter((task) => task.taskId !== taskToRemove.taskId),
        'Production task removed.',
      )
    ) {
      setTaskToRemove(null)
    }
  }

  const renderTask = (task) => (
    <article
      className={`production-task${task.isComplete ? ' production-task--complete' : ''}`}
      key={task.taskId}
    >
      <div className="production-task-row">
        <button
          aria-label={task.isComplete ? `Reopen ${task.name}` : `Complete ${task.name}`}
          aria-pressed={task.isComplete}
          className="production-task-toggle"
          onClick={() => toggleTask(task)}
          type="button"
        >
          <Icon name={task.isComplete ? 'checkCircle' : 'check'} size={17} />
          <span>{task.isComplete ? 'Reopen' : 'Mark complete'}</span>
        </button>
        <div className="production-task-copy">
          <div className="production-task-title">
            <span className={`production-task-kind production-task-kind--${task.kind}`}>
              {task.kind === 'standard' ? 'Standard' : 'Custom'}
            </span>
            <strong>{task.name}</strong>
          </div>
          {task.isComplete ? (
            <span className="production-task-meta">
              Completed {formatTimestamp(task.completedAt)} by {task.completedBy}
            </span>
          ) : (
            <span className="production-task-meta">
              Pending · Responsible: {task.responsibleName || 'Not assigned'}
            </span>
          )}
          {task.remarks && <span className="production-task-remarks">{task.remarks}</span>}
        </div>
        <div className="production-task-actions">
          <button
            aria-label={`Edit ${task.name} details`}
            className="customer-button customer-button--secondary"
            onClick={() => openTaskEditor(task)}
            type="button"
          >
            <Icon name="edit" size={14} />
            Edit
          </button>
          <button
            aria-label={`Remove ${task.name}`}
            className="production-task-remove"
            onClick={() => setTaskToRemove(task)}
            type="button"
          >
            <Icon name="trash" size={14} />
            Remove
          </button>
        </div>
      </div>

      {editingTaskId === task.taskId && editDraft && (
        <div className="production-task-edit">
          <div className="production-task-edit-grid">
            <label className="customer-field">
              <span>Task name</span>
              <input
                maxLength={120}
                onChange={(event) =>
                  setEditDraft((current) => ({ ...current, name: event.target.value }))
                }
                value={editDraft.name}
              />
            </label>
            <label className="customer-field">
              <span>Responsible staff name</span>
              <input
                maxLength={80}
                onChange={(event) =>
                  setEditDraft((current) => ({
                    ...current,
                    responsibleName: event.target.value,
                  }))
                }
                placeholder="Local user"
                value={editDraft.responsibleName}
              />
            </label>
            <label className="customer-field production-task-remarks-field">
              <span>Remarks (optional)</span>
              <textarea
                maxLength={1000}
                onChange={(event) =>
                  setEditDraft((current) => ({ ...current, remarks: event.target.value }))
                }
                rows={2}
                value={editDraft.remarks}
              />
            </label>
          </div>
          <div className="production-task-edit-actions">
            <button
              className="customer-button customer-button--secondary"
              onClick={() => {
                setEditingTaskId('')
                setEditDraft(null)
                setError('')
              }}
              type="button"
            >
              Cancel
            </button>
            <button
              className="customer-button customer-button--primary"
              onClick={() => saveTaskDetails(task)}
              type="button"
            >
              Save task details
            </button>
          </div>
        </div>
      )}
    </article>
  )

  const orderTasks = tasks.filter((task) => task.scope === 'order')

  return (
    <section aria-labelledby="production-checklist-title" className="customer-card production-checklist-card">
      <div className="production-checklist-heading">
        <div>
          <p className="customer-eyebrow">PRODUCTION TRACKING</p>
          <h3 id="production-checklist-title">Production checklist</h3>
          <p>Track order-wide work separately from tasks for individual garments.</p>
        </div>
        <span className="production-local-badge">Local staff entry</span>
      </div>

      <ProductionProgress tasks={tasks} />

      {error && (
        <div className="customer-alert customer-alert--error" role="alert">
          <Icon name="alert" size={16} />
          <span>{error}</span>
        </div>
      )}
      {notice && (
        <div className="customer-alert customer-alert--success" role="status">
          <Icon name="checkCircle" size={16} />
          <span>{notice}</span>
        </div>
      )}

      <section aria-labelledby="order-wide-tasks-title" className="production-task-group">
        <div className="production-task-group-heading">
          <h4 id="order-wide-tasks-title">Order-wide tasks</h4>
          <span>{orderTasks.length} {orderTasks.length === 1 ? 'task' : 'tasks'}</span>
        </div>
        {orderTasks.length > 0 ? (
          <div className="production-task-list">{orderTasks.map(renderTask)}</div>
        ) : (
          <p className="production-empty-note">No order-wide tasks. Add one below.</p>
        )}
      </section>

      {items.map((item, index) => {
        const garmentTasks = tasks.filter(
          (task) => task.scope === 'garment' && task.itemId === item.itemId,
        )
        return (
          <section
            aria-labelledby={`garment-production-title-${item.itemId}`}
            className="production-task-group production-task-group--garment"
            key={item.itemId}
          >
            <div className="production-task-group-heading">
              <div>
                <span className="garment-details-index">GARMENT {index + 1}</span>
                <h4 id={`garment-production-title-${item.itemId}`}>
                  {getGarmentName(item)}
                </h4>
              </div>
              <span>{garmentTasks.length} {garmentTasks.length === 1 ? 'task' : 'tasks'}</span>
            </div>
            {garmentTasks.length > 0 ? (
              <div className="production-task-list">{garmentTasks.map(renderTask)}</div>
            ) : (
              <p className="production-empty-note">
                No garment-specific tasks. Add one and assign it to this garment below.
              </p>
            )}
          </section>
        )
      })}

      <form className="production-add-form" onSubmit={addTask}>
        <div className="production-task-group-heading">
          <div>
            <h4>Add a custom task</h4>
            <p>Create order-wide work or assign a task to one garment.</p>
          </div>
        </div>
        <div className="production-add-fields">
          <label className="customer-field production-add-name">
            <span>Task name</span>
            <input
              maxLength={120}
              onChange={(event) => setNewTaskName(event.target.value)}
              placeholder="e.g. Add decorative buttons"
              value={newTaskName}
            />
          </label>
          <label className="customer-field">
            <span>Task applies to</span>
            <select
              onChange={(event) => {
                const itemId = event.target.value
                setNewTaskScope(itemId === 'order' ? 'order' : 'garment')
                setNewTaskItemId(itemId === 'order' ? '' : itemId)
              }}
              value={newTaskScope === 'order' ? 'order' : newTaskItemId}
            >
              <option value="order">Entire order</option>
              {items.map((item, index) => (
                <option key={item.itemId} value={item.itemId}>
                  {getGarmentName(item)} · Garment {index + 1}
                </option>
              ))}
            </select>
          </label>
          <button className="customer-button customer-button--primary" type="submit">
            <Icon name="plus" size={16} />
            Add task
          </button>
        </div>
      </form>

      {taskToRemove && (
        <div className="customer-dialog-backdrop">
          <section
            ref={taskDialogRef}
            aria-describedby="remove-production-task-description"
            aria-labelledby="remove-production-task-title"
            aria-modal="true"
            className="customer-delete-dialog"
            role="alertdialog"
          >
            <span aria-hidden="true" className="customer-delete-icon">
              <Icon name="trash" size={20} />
            </span>
            <h2 id="remove-production-task-title">Remove this production task?</h2>
            <p id="remove-production-task-description">
              <strong>{taskToRemove.name}</strong> will be removed from this order’s checklist.
              {taskToRemove.isComplete &&
                ' Its completion date and staff record will also be removed.'}
            </p>
            {error && <p className="customer-field-error" role="alert">{error}</p>}
            <div className="customer-dialog-actions">
              <button
                className="customer-button customer-button--secondary"
                onClick={() => setTaskToRemove(null)}
                type="button"
              >
                Keep task
              </button>
              <button
                className="customer-button customer-button--danger"
                onClick={removeTask}
                type="button"
              >
                Remove task
              </button>
            </div>
          </section>
        </div>
      )}
    </section>
  )
}

export default ProductionChecklist
