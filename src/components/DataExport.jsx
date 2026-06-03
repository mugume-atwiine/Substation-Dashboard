import { useState, useEffect } from 'react'
import { Download, Filter, Database, Calendar, RefreshCw, AlertTriangle, Wifi } from 'lucide-react'

// FastAPI server address — always localhost since server runs on same laptop
const API_URL = 'http://localhost:8000'

function DataExport({ alerts: liveAlerts }) {
  const [hours,    setHours]    = useState(24)
  const [readings, setReadings] = useState([])
  const [dbAlerts, setDbAlerts] = useState([])
  const [summary,  setSummary]  = useState(null)
  const [loading,  setLoading]  = useState(true)
  const [page,     setPage]     = useState(0)

  // NEW: track whether FastAPI server is reachable
  const [serverOnline, setServerOnline] = useState(true)
  const [errorMsg,     setErrorMsg]     = useState('')

  const ROWS_PER_PAGE = 20

  useEffect(() => {
    fetchAllData()
  }, [hours])

  // ── Main data fetcher ──────────────────────────────────────
  async function fetchAllData() {
    setLoading(true)
    setPage(0)
    setErrorMsg('')

    try {
      // Fetch all 3 endpoints at the same time (faster than one by one)
      const [readingsRes, alertsRes, summaryRes] = await Promise.all([
        fetch(`${API_URL}/api/readings?hours=${hours}&limit=1000`),
        fetch(`${API_URL}/api/alerts?hours=${hours}&limit=500`),
        fetch(`${API_URL}/api/summary?hours=${hours}`)
      ])

      // Parse JSON responses
      const readingsData = await readingsRes.json()
      const alertsData   = await alertsRes.json()
      const summaryData  = await summaryRes.json()

      setReadings(readingsData.readings || [])
      setDbAlerts(alertsData.alerts     || [])
      setSummary(summaryData)
      setServerOnline(true)   // Server is reachable ✅

    } catch (err) {
      // ── FastAPI is not running or unreachable ──────────────
      console.error('Failed to fetch from API:', err)
      setServerOnline(false)

      // Give the user a helpful message instead of silent failure
      if (err.message.includes('Failed to fetch') ||
          err.message.includes('ERR_CONNECTION_REFUSED')) {
        setErrorMsg(
          'Cannot reach FastAPI server at ' + API_URL + '. ' +
          'Please start it with: uvicorn main:app --host 0.0.0.0 --port 8000 --reload'
        )
      } else {
        setErrorMsg('Error: ' + err.message)
      }

    } finally {
      setLoading(false)
    }
  }

  // ── Helpers ────────────────────────────────────────────────
  const formatTimestamp = (ts) =>
    new Date(ts).toISOString().replace('T', ' ').slice(0, 19)

  const totalPages    = Math.ceil(readings.length / ROWS_PER_PAGE)
  const paginatedData = readings.slice(
    page * ROWS_PER_PAGE,
    (page + 1) * ROWS_PER_PAGE
  )

  // ── CSV Export — Sensor Data ───────────────────────────────
  const exportSensorDataCSV = () => {
    const headers = ['Timestamp', 'Voltage (V)', 'Current (A)', 'Power (W)', 'Temperature (°C)']
    const rows = readings.map(d => [
      formatTimestamp(d.recorded_at),
      d.voltage     ?? 'N/A',
      d.current_a   ?? 'N/A',
      d.power_w     ?? 'N/A',
      d.temperature ?? 'N/A'
    ])
    const csv = [
      '# Digital Twin Substation Monitor - Sensor Data Export',
      `# Generated: ${new Date().toISOString()}`,
      `# Records: ${rows.length}`,
      '# Student ID: 21/U/0392 | Makerere University',
      '',
      headers.join(','),
      ...rows.map(r => r.join(','))
    ].join('\n')

    const blob = new Blob([csv], { type: 'text/csv' })
    const link = document.createElement('a')
    link.href = URL.createObjectURL(blob)
    link.download = `substation_sensors_${Date.now()}.csv`
    link.click()
  }

  // ── CSV Export — Alerts ────────────────────────────────────
  const exportAlertsCSV = () => {
    const headers = ['Timestamp', 'Severity', 'Message', 'Temperature (°C)', 'Location']
    const rows = dbAlerts.map(a => [
      formatTimestamp(a.recorded_at),
      a.severity,
      `"${a.message}"`,
      a.temperature ?? 'N/A',
      a.location    ?? 'N/A'
    ])
    const csv = [
      '# Digital Twin Substation Monitor - Alerts Export',
      `# Generated: ${new Date().toISOString()}`,
      `# Total: ${rows.length}`,
      '',
      headers.join(','),
      ...rows.map(r => r.join(','))
    ].join('\n')

    const blob = new Blob([csv], { type: 'text/csv' })
    const link = document.createElement('a')
    link.href = URL.createObjectURL(blob)
    link.download = `substation_alerts_${Date.now()}.csv`
    link.click()
  }

  // ── RENDER ─────────────────────────────────────────────────
  return (
    <div className="data-export-view">

      {/* ── Header ── */}
      <div className="export-header">
        <div>
          <h2>Data Logging &amp; Export</h2>
          <p className="export-subtitle">Historical records from PostgreSQL database</p>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>

          {/* Server status indicator — NEW */}
          <div style={{
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
            padding: '6px 12px',
            borderRadius: '20px',
            fontSize: '13px',
            fontWeight: '600',
            background: serverOnline ? '#007566' : '#c0392b',
            color: 'white'
          }}>
            <Wifi size={14} />
            {serverOnline ? 'API Online' : 'API Offline'}
          </div>

          <button className="export-btn" onClick={fetchAllData}>
            <RefreshCw size={16} /> Refresh
          </button>
        </div>
      </div>

      {/* ── Server offline error banner — NEW ── */}
      {!serverOnline && (
        <div style={{
          background: '#fff5f5',
          border: '2px solid #c0392b',
          borderRadius: '10px',
          padding: '20px 24px',
          marginBottom: '20px',
          display: 'flex',
          gap: '16px',
          alignItems: 'flex-start'
        }}>
          <AlertTriangle size={24} color="#c0392b" style={{ flexShrink: 0, marginTop: '2px' }} />
          <div>
            <div style={{ fontWeight: '700', color: '#c0392b', fontSize: '16px', marginBottom: '8px' }}>
              FastAPI Server is not running
            </div>
            <div style={{ color: '#555', fontSize: '14px', marginBottom: '12px' }}>
              {errorMsg}
            </div>
            <div style={{ background: '#1a1a1a', color: '#00ff88', padding: '12px 16px', borderRadius: '6px', fontFamily: 'monospace', fontSize: '13px' }}>
              <div style={{ color: '#888', marginBottom: '4px' }}># Open Command Prompt and run:</div>
              <div>cd D:\Desktop\substation-api</div>
              <div>venv\Scripts\activate</div>
              <div>uvicorn main:app --host 0.0.0.0 --port 8000 --reload</div>
            </div>
            <div style={{ marginTop: '12px', fontSize: '13px', color: '#777' }}>
              Then click <strong>Refresh</strong> above — or use <strong>start-all.bat</strong> to start everything at once.
            </div>
          </div>
        </div>
      )}

      {/* ── Summary cards ── */}
      {summary && serverOnline && (
        <div className="stats-grid">
          <div className="stat-card">
            <div className="stat-card-label">Total Records</div>
            <div className="stat-card-value">{summary.total_readings}</div>
          </div>
          <div className="stat-card">
            <div className="stat-card-label">Avg Temperature</div>
            <div className="stat-card-value">
              {summary.avg_temperature != null ? summary.avg_temperature + '°C' : '—'}
            </div>
          </div>
          <div className="stat-card">
            <div className="stat-card-label">Max Temperature</div>
            <div className="stat-card-value highlight">
              {summary.max_temperature != null ? summary.max_temperature + '°C' : '—'}
            </div>
          </div>
          <div className="stat-card">
            <div className="stat-card-label">Avg Voltage</div>
            <div className="stat-card-value">
              {summary.avg_voltage != null ? summary.avg_voltage + ' V' : '—'}
            </div>
          </div>
          <div className="stat-card">
            <div className="stat-card-label">Avg Current</div>
            <div className="stat-card-value">
              {summary.avg_current != null ? summary.avg_current + ' A' : '—'}
            </div>
          </div>
          <div className="stat-card">
            <div className="stat-card-label">Total Alerts</div>
            <div className="stat-card-value">{summary.total_alerts}</div>
          </div>
        </div>
      )}

      {/* ── Controls ── */}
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
          <button
            className="export-btn export-csv"
            onClick={exportSensorDataCSV}
            disabled={readings.length === 0}
          >
            <Download size={16} /> Sensor Data (CSV)
          </button>
          <button
            className="export-btn export-alerts"
            onClick={exportAlertsCSV}
            disabled={dbAlerts.length === 0}
          >
            <Download size={16} /> Alerts (CSV)
          </button>
        </div>
      </div>

      {/* ── Data table ── */}
      <div className="data-table-container">
        <div className="table-header">
          <div className="table-title">
            <Database size={18} />
            <span>Sensor Log — from PostgreSQL database</span>
          </div>
          <div className="table-info">
            {loading
              ? 'Loading...'
              : serverOnline
                ? `${readings.length} records`
                : 'Server offline'}
          </div>
        </div>

        <div className="data-table-wrapper">
          <table className="data-table">
            <thead>
              <tr>
                <th>#</th>
                <th>Timestamp</th>
                <th>Voltage (V)</th>
                <th>Current (A)</th>
                <th>Power (W)</th>
                <th>Temperature (°C)</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan="6" className="no-data">Loading from database...</td>
                </tr>
              ) : !serverOnline ? (
                <tr>
                  <td colSpan="6" className="no-data" style={{ color: '#c0392b' }}>
                    ⚠ FastAPI server offline — start it and click Refresh
                  </td>
                </tr>
              ) : paginatedData.length === 0 ? (
                <tr>
                  <td colSpan="6" className="no-data">No data for selected time range</td>
                </tr>
              ) : (
                paginatedData.map((d, i) => (
                  <tr key={d.id}>
                    <td className="row-num">{page * ROWS_PER_PAGE + i + 1}</td>
                    <td className="col-time">{formatTimestamp(d.recorded_at)}</td>
                    <td className="col-voltage">{d.voltage     ?? '—'}</td>
                    <td className="col-current">{d.current_a   ?? '—'}</td>
                    <td className="col-power"  >{d.power_w     ?? '—'}</td>
                    <td className={`col-temp ${
                      d.temperature > 85 ? 'temp-critical' :
                      d.temperature > 70 ? 'temp-warning'  : ''
                    }`}>
                      {d.temperature ?? '—'}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="pagination">
            <button className="page-btn" disabled={page === 0}              onClick={() => setPage(0)}>⇤ First</button>
            <button className="page-btn" disabled={page === 0}              onClick={() => setPage(p => p - 1)}>← Prev</button>
            <span className="page-info">Page {page + 1} of {totalPages}</span>
            <button className="page-btn" disabled={page >= totalPages - 1}  onClick={() => setPage(p => p + 1)}>Next →</button>
            <button className="page-btn" disabled={page >= totalPages - 1}  onClick={() => setPage(totalPages - 1)}>Last ⇥</button>
          </div>
        )}
      </div>

      {/* ── Alerts log ── */}
      <div className="alerts-log-section">
        <div className="table-header">
          <div className="table-title">
            <Filter size={18} />
            <span>Alerts from database ({dbAlerts.length})</span>
          </div>
        </div>
        <div className="alerts-log">
          {dbAlerts.length === 0 ? (
            <div className="no-alerts-log">
              {serverOnline ? 'No alerts in selected range' : '⚠ Server offline'}
            </div>
          ) : (
            dbAlerts.slice(0, 10).map(alert => (
              <div key={alert.id} className={`alert-log-entry severity-${alert.severity}`}>
                <span className="log-timestamp">{formatTimestamp(alert.recorded_at)}</span>
                <span className={`log-severity severity-${alert.severity}`}>
                  {alert.severity?.toUpperCase()}
                </span>
                <span className="log-message">{alert.message}</span>
                {alert.temperature && <span className="log-temp">{alert.temperature}°C</span>}
                {alert.location    && <span className="log-location">{alert.location}</span>}
              </div>
            ))
          )}
        </div>
      </div>

    </div>
  )
}

export default DataExport
