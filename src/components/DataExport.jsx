import { useState, useEffect } from 'react'
import { Download, Filter, Database, Calendar, RefreshCw, AlertTriangle } from 'lucide-react'

const API = 'http://localhost:3001'

function DataExport({ authToken }) {
  const [hours,    setHours]    = useState(24)
  const [readings, setReadings] = useState([])
  const [alerts,   setAlerts]   = useState([])
  const [summary,  setSummary]  = useState(null)
  const [loading,  setLoading]  = useState(true)
  const [error,    setError]    = useState('')
  const [page,     setPage]     = useState(0)
  const ROWS = 20

  useEffect(() => { fetchAll() }, [hours])

  async function fetchAll() {
    setLoading(true)
    setPage(0)
    setError('')
    try {
      // Test connection first
      const test = await fetch(`${API}/api/summary?hours=${hours}`)
      if (!test.ok) {
        setError(`API returned ${test.status} — check thermal_bridge.js is running`)
        setLoading(false)
        return
      }

      const [rR, rA, rS] = await Promise.all([
        fetch(`${API}/api/readings?hours=${hours}&limit=1000`),
        fetch(`${API}/api/alerts?hours=${hours}&limit=200`),
        fetch(`${API}/api/summary?hours=${hours}`)
      ])

      const dR = await rR.json()
      const dA = await rA.json()
      const dS = await rS.json()

      const rows = dR.readings || []
      setReadings(rows)
      setAlerts(dA.alerts || [])
      setSummary(dS)

      if (rows.length === 0) {
        setError(`No readings in the last ${hours} hour(s). ` +
          'Either the bridge just started or sensor data is not being stored. ' +
          'Check your terminal for [DB] messages.')
      }

    } catch (e) {
      if (e.message.includes('fetch') || e.message.includes('refused')) {
        setError(
          'Cannot reach thermal_bridge.js at ' + API + '. ' +
          'Make sure it is running: node thermal_bridge.js'
        )
      } else {
        setError('Error: ' + e.message)
      }
      setReadings([])
      setAlerts([])
      setSummary(null)
    }
    setLoading(false)
  }

  const fmt = ts => new Date(ts).toLocaleString('sv-SE').slice(0,19)
  const totalPages = Math.ceil(readings.length / ROWS)
  const pageData   = readings.slice(page * ROWS, (page + 1) * ROWS)

  const exportCSV = (rows, headers, filename) => {
    const csv = [
      `# Digital Twin Substation Monitor — ${filename}`,
      `# Generated: ${new Date().toISOString()}`,
      `# Records: ${rows.length}`,
      '',
      headers.join(','),
      ...rows.map(r => r.join(','))
    ].join('\n')
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }))
    a.download = `${filename}_${Date.now()}.csv`
    a.click()
  }

  const exportReadings = () => exportCSV(
    readings.map(d => [
      fmt(d.recorded_at),
      d.v_pri ?? '', d.i_pri ?? '', d.p_pri ?? '',
      d.v_sec ?? '', d.i_sec ?? '', d.p_sec ?? '',
      d.temperature ?? ''
    ]),
    ['Timestamp', 'V_pri(V)', 'I_pri(A)', 'P_pri(W)',
     'V_sec(V)', 'I_sec(A)', 'P_sec(W)', 'Temp(°C)'],
    'sensor_readings'
  )

  const exportAlerts = () => exportCSV(
    alerts.map(a => [
      fmt(a.recorded_at),
      a.max_temp ?? '', a.min_temp ?? '',
      a.hotspot_count ?? '', a.p_pri_at_alert ?? '',
      a.regression_predicted_temp ?? '',
      a.email_sent ? 'YES' : 'NO'
    ]),
    ['Timestamp', 'Max Temp(°C)', 'Min Temp(°C)',
     'Regions', 'P_pri at Alert(W)', 'Regression Predicted(°C)', 'Email Sent'],
    'thermal_alerts'
  )

  return (
    <div className="data-export-view">

      {/* Header */}
      <div className="export-header">
        <div>
          <h2>Data Logging &amp; Export</h2>
          <p className="export-subtitle">
            PostgreSQL · 30-second averages · {readings.length} records loaded
          </p>
        </div>
        <button className="export-btn" onClick={fetchAll} disabled={loading}>
          <RefreshCw size={16} /> {loading ? 'Loading...' : 'Refresh'}
        </button>
      </div>

      {/* Error banner */}
      {error && (
        <div style={{
          background:   'rgba(244,17,0,0.07)',
          border:       '1.5px solid rgba(244,17,0,0.25)',
          borderRadius: 10,
          padding:      '16px 20px',
          display:      'flex',
          gap:          14,
          alignItems:   'flex-start',
        }}>
          <AlertTriangle size={20} color="#F41100" style={{ flexShrink: 0, marginTop: 2 }} />
          <div>
            <div style={{ fontWeight: 700, color: '#B50D00', marginBottom: 6 }}>
              Data not available
            </div>
            <div style={{ fontSize: 13, color: '#555' }}>{error}</div>
            <div style={{
              marginTop:    10,
              background:   '#1a1a1a',
              color:        '#00ff88',
              padding:      '10px 14px',
              borderRadius: 6,
              fontFamily:   'monospace',
              fontSize:     12,
            }}>
              # Diagnose in pgAdmin:<br />
              SELECT COUNT(*), MAX(recorded_at) FROM sensor_readings;<br /><br />
              # Check API directly in browser:<br />
              http://localhost:3001/api/readings?hours=24&amp;limit=5
            </div>
          </div>
        </div>
      )}

      {/* Summary cards */}
      {summary && !error && (
        <div className="stats-grid">
          {[
            ['Total Readings',  summary.total_readings],
            ['Avg Temperature', summary.avg_temperature != null ? summary.avg_temperature + '°C' : '—'],
            ['Max Temperature', summary.max_temperature != null ? summary.max_temperature + '°C' : '—'],
            ['Avg V_pri',       summary.avg_v_pri != null ? summary.avg_v_pri + ' V' : '—'],
            ['Avg P_pri',       summary.avg_p_pri != null ? summary.avg_p_pri + ' W' : '—'],
            ['Total Alerts',    summary.total_alerts],
          ].map(([lbl, val]) => (
            <div className="stat-card" key={lbl}>
              <div className="stat-card-label">{lbl}</div>
              <div className="stat-card-value">{val}</div>
            </div>
          ))}
        </div>
      )}

      {/* Controls */}
      <div className="export-controls">
        <div className="filter-group">
          <label><Calendar size={16} /> Time Range:</label>
          <select value={hours} onChange={e => setHours(Number(e.target.value))}>
            <option value={1}>Last 1 Hour</option>
            <option value={6}>Last 6 Hours</option>
            <option value={24}>Last 24 Hours</option>
            <option value={168}>Last 7 Days</option>
          </select>
        </div>
        <div className="export-buttons">
          <button className="export-btn export-csv"
            onClick={exportReadings} disabled={!readings.length}>
            <Download size={16} /> Sensor Data (CSV)
          </button>
          <button className="export-btn export-alerts"
            onClick={exportAlerts} disabled={!alerts.length}>
            <Download size={16} /> Thermal Alerts (CSV)
          </button>
        </div>
      </div>

      {/* Readings table */}
      <div className="data-table-container">
        <div className="table-header">
          <div className="table-title">
            <Database size={18} />
            <span>Sensor Readings — PostgreSQL</span>
          </div>
          <div className="table-info">
            {loading ? 'Loading...' : `${readings.length} records`}
          </div>
        </div>
        <div className="data-table-wrapper">
          <table className="data-table">
            <thead>
              <tr>
                <th>#</th>
                <th>Timestamp</th>
                <th>V_pri (V)</th>
                <th>I_pri (A)</th>
                <th>P_pri (W)</th>
                <th>V_sec (V)</th>
                <th>I_sec (A)</th>
                <th>P_sec (W)</th>
                <th>Temp (°C)</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan="9" className="no-data">Loading from database...</td></tr>
              ) : pageData.length === 0 ? (
                <tr>
                  <td colSpan="9" className="no-data">
                    No readings found — check the error banner above for next steps
                  </td>
                </tr>
              ) : (
                pageData.map((d, i) => (
                  <tr key={d.id}>
                    <td className="row-num">{page * ROWS + i + 1}</td>
                    <td className="col-time">{fmt(d.recorded_at)}</td>
                    <td>{d.v_pri ?? '—'}</td>
                    <td>{d.i_pri ?? '—'}</td>
                    <td className="col-power">{d.p_pri ?? '—'}</td>
                    <td>{d.v_sec ?? '—'}</td>
                    <td>{d.i_sec ?? '—'}</td>
                    <td className="col-power">{d.p_sec ?? '—'}</td>
                    <td className={
                      d.temperature > 50 ? 'temp-critical' :
                      d.temperature > 40 ? 'temp-warning'  : ''
                    }>
                      {d.temperature ?? '—'}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {totalPages > 1 && (
          <div className="pagination">
            <button className="page-btn" disabled={page === 0}
              onClick={() => setPage(0)}>⇤ First</button>
            <button className="page-btn" disabled={page === 0}
              onClick={() => setPage(p => p - 1)}>← Prev</button>
            <span className="page-info">Page {page + 1} of {totalPages}</span>
            <button className="page-btn" disabled={page >= totalPages - 1}
              onClick={() => setPage(p => p + 1)}>Next →</button>
            <button className="page-btn" disabled={page >= totalPages - 1}
              onClick={() => setPage(totalPages - 1)}>Last ⇥</button>
          </div>
        )}
      </div>

      {/* Thermal alerts log */}
      <div className="alerts-log-section">
        <div className="table-header">
          <div className="table-title">
            <Filter size={18} />
            <span>Thermal Alerts ({alerts.length})</span>
          </div>
        </div>
        <div className="alerts-log">
          {alerts.length === 0 ? (
            <div className="no-alerts-log">
              No thermal alerts in selected range
            </div>
          ) : (
            alerts.slice(0, 30).map(a => (
              <div key={a.id} className="alert-log-entry severity-critical">
                <span className="log-timestamp">{fmt(a.recorded_at)}</span>
                <span className="log-severity severity-critical">HOTSPOT</span>
                <span className="log-message">
                  Max {a.max_temp?.toFixed(1)}°C
                  &nbsp;·&nbsp;
                  {a.hotspot_count} region(s)
                  &nbsp;·&nbsp;
                  P_pri = {a.p_pri_at_alert?.toFixed(1)}W
                </span>
                {a.email_sent && (
                  <span style={{ color: '#007566', fontSize: 11, fontWeight: 700 }}>
                    ✉ Sent
                  </span>
                )}
              </div>
            ))
          )}
        </div>
      </div>

    </div>
  )
}

export default DataExport