import { calculateProductionProgress } from '../services/productionTracking.js'

function ProductionProgress({ tasks = [], compact = false }) {
  const progress = calculateProductionProgress(tasks)

  return (
    <div className={`production-progress${compact ? ' production-progress--compact' : ''}`}>
      <div className="production-progress-heading">
        <span>
          {progress.completed} of {progress.total} tasks complete
        </span>
        <strong>{progress.percent}%</strong>
      </div>
      <div
        aria-label={`${progress.percent}% of production tasks complete`}
        aria-valuemax={100}
        aria-valuemin={0}
        aria-valuenow={progress.percent}
        aria-valuetext={`${progress.completed} of ${progress.total} tasks complete`}
        className="production-progress-track"
        role="progressbar"
      >
        <span style={{ width: `${progress.percent}%` }} />
      </div>
      {!compact && (
        <span className="production-progress-remaining">
          {progress.remaining} {progress.remaining === 1 ? 'task' : 'tasks'} remaining
        </span>
      )}
    </div>
  )
}

export default ProductionProgress
