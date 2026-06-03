import { useEffect, useState } from 'react'

function SensorCard({ title, value, unit, icon, threshold, nominal, color, subvalue }) {
  const [status, setStatus] = useState('normal')
  const [trend, setTrend] = useState(0)
  const [prevValue, setPrevValue] = useState(value)

  useEffect(() => {
    // ── Handle non-numeric values (null, undefined) ──
    if (typeof value !== 'number') {
      setStatus('normal')
      setTrend(0)
      setPrevValue(value)
      return
    }

    // ── Status check ──
    if (threshold) {
      if (value >= threshold.critical) {
        setStatus('critical')
      } else if (value >= threshold.warning) {
        setStatus('warning')
      } else {
        setStatus('normal')
      }
    }

    // ── Trend calculation (only if both are valid numbers) ──
    if (typeof prevValue === 'number') {
      const diff = value - prevValue
      setTrend(diff)
    } else {
      setTrend(0)
    }

    setPrevValue(value)

  }, [value, threshold, prevValue])

  const getStatusClass = () => {
    switch (status) {
      case 'critical': return 'status-critical'
      case 'warning': return 'status-warning'
      default: return 'status-normal'
    }
  }

  const getTrendIndicator = () => {
    if (typeof trend !== 'number' || Math.abs(trend) < 0.1) return '→'
    return trend > 0 ? '↗' : '↘'
  }

  // ── Safe display values ──
  const displayValue =
    typeof value === 'number' ? value.toFixed(2) : '---'

  const displayTrend =
    typeof trend === 'number' ? Math.abs(trend).toFixed(2) : '--'

  return (
    <div className={`sensor-card ${getStatusClass()} color-${color}`}>
      <div className="sensor-header">
        <div className="sensor-icon">
          {icon}
        </div>
        <div className="sensor-title-section">
          <h3 className="sensor-title">{title}</h3>
          {nominal && (
            <span className="sensor-nominal">
              Nominal: {nominal}{unit}
            </span>
          )}
        </div>
      </div>

      <div className="sensor-body">
        <div className="sensor-value-container">
          <span className="sensor-value">{displayValue}</span>
          <span className="sensor-unit">{unit}</span>
        </div>

        <div className="sensor-trend">
          <span className="trend-indicator">{getTrendIndicator()}</span>
          <span className="trend-value">{displayTrend}</span>
        </div>
      </div>

      {subvalue && (
        <div className="sensor-subvalue">{subvalue}</div>
      )}

      <div className={`sensor-status-bar ${getStatusClass()}`}></div>
    </div>
  )
}

export default SensorCard