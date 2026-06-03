import { useState } from 'react'
import { Power, AlertTriangle, Lock, Unlock, RotateCcw, CheckCircle } from 'lucide-react'

function ControlPanel({ breakerStates, onBreakerControl, tapPosition, onTapChange, authorized }) {
  const [confirmDialog, setConfirmDialog] = useState(null)
  const [isAuthorized, setIsAuthorized] = useState(authorized || false)
  const [commandLog, setCommandLog] = useState([])

  const addToLog = (command, result) => {
    const entry = {
      id: Date.now(),
      timestamp: new Date().toLocaleTimeString('en-GB'),
      command,
      result
    }
    setCommandLog(prev => [entry, ...prev].slice(0, 20))
  }

  const handleBreakerAction = (breakerId, action) => {
    if (!isAuthorized) {
      addToLog(`${action.toUpperCase()} ${breakerId}`, 'BLOCKED: Not authorized')
      return
    }
    setConfirmDialog({ breakerId, action })
  }

  const confirmAction = () => {
    const { breakerId, action } = confirmDialog
    if (onBreakerControl) {
      onBreakerControl(breakerId, action)
    }
    addToLog(`${action.toUpperCase()} ${breakerId.toUpperCase()}`, 'SUCCESS')
    setConfirmDialog(null)
  }

  const cancelAction = () => {
    setConfirmDialog(null)
  }

  const handleTapChange = (direction) => {
    if (!isAuthorized) {
      addToLog(`TAP ${direction}`, 'BLOCKED: Not authorized')
      return
    }
    const newPos = direction === 'up' ? Math.min(tapPosition + 1, 5) : Math.max(tapPosition - 1, 1)
    if (onTapChange) {
      onTapChange(newPos)
    }
    addToLog(`TAP ${direction.toUpperCase()}`, `Position: ${newPos}`)
  }

  const breakers = [
    {
      id: 'cb1',
      name: 'CB1 - Main Breaker',
      rating: '32A',
      type: 'Type C',
      icn: '6kA',
      standard: 'IEC 60898-1',
      description: 'Primary circuit protection',
      curve: 'C (5-10x In)',
      poles: '1P+N'
    },
    {
      id: 'cb2',
      name: 'CB2 - Branch 1',
      rating: '16A',
      type: 'Type B',
      icn: '6kA',
      standard: 'IEC 60898-1',
      description: 'Resistive load protection',
      curve: 'B (3-5x In)',
      poles: '1P+N'
    },
    {
      id: 'cb3',
      name: 'CB3 - Branch 2',
      rating: '16A',
      type: 'Type B',
      icn: '6kA',
      standard: 'IEC 60898-1',
      description: 'Inductive load protection',
      curve: 'B (3-5x In)',
      poles: '1P+N'
    }
  ]

  const getStateColor = (state) => {
    if (state === 'tripped') return 'state-tripped'
    if (state === 'open') return 'state-open'
    return 'state-closed'
  }

  return (
    <div className="control-panel-view">
      {/* Authorization Banner */}
      <div className={`auth-banner ${isAuthorized ? 'authorized' : 'unauthorized'}`}>
        <div className="auth-info">
          {isAuthorized ? <Unlock size={20} /> : <Lock size={20} />}
          <div>
            <strong>{isAuthorized ? 'OPERATOR MODE' : 'VIEW ONLY MODE'}</strong>
            <p>{isAuthorized ? 'Remote control commands enabled — use with caution' : 'Authentication required to send control commands'}</p>
          </div>
        </div>
        <button 
          className="auth-toggle-btn"
          onClick={() => {
            setIsAuthorized(!isAuthorized)
            addToLog('AUTH', isAuthorized ? 'Logged out' : 'Logged in as Operator')
          }}
        >
          {isAuthorized ? 'LOG OUT' : 'AUTHENTICATE'}
        </button>
      </div>

      <div className="control-grid">
        {/* Breaker Controls */}
        <section className="breakers-section">
          <h2 className="section-title">
            <Power size={20} />
            Circuit Breaker Control
          </h2>
          <p className="section-subtitle">IEC 60898-1 Miniature Circuit Breakers · Remote Operation</p>

          <div className="breakers-grid">
            {breakers.map(breaker => {
              const state = breakerStates?.[breaker.id] || 'closed'
              return (
                <div key={breaker.id} className={`breaker-card ${getStateColor(state)}`}>
                  <div className="breaker-header">
                    <div>
                      <h3>{breaker.name}</h3>
                      <p className="breaker-desc">{breaker.description}</p>
                    </div>
                    <div className={`state-indicator ${getStateColor(state)}`}>
                      {state.toUpperCase()}
                    </div>
                  </div>

                  <div className="breaker-nameplate">
                    <div className="nameplate-row">
                      <span className="nameplate-label">Rating (In)</span>
                      <span className="nameplate-value">{breaker.rating}</span>
                    </div>
                    <div className="nameplate-row">
                      <span className="nameplate-label">Type</span>
                      <span className="nameplate-value">{breaker.type}</span>
                    </div>
                    <div className="nameplate-row">
                      <span className="nameplate-label">Curve</span>
                      <span className="nameplate-value">{breaker.curve}</span>
                    </div>
                    <div className="nameplate-row">
                      <span className="nameplate-label">Icn</span>
                      <span className="nameplate-value">{breaker.icn}</span>
                    </div>
                    <div className="nameplate-row">
                      <span className="nameplate-label">Poles</span>
                      <span className="nameplate-value">{breaker.poles}</span>
                    </div>
                    <div className="nameplate-row">
                      <span className="nameplate-label">Standard</span>
                      <span className="nameplate-value">{breaker.standard}</span>
                    </div>
                  </div>

                  <div className="breaker-controls">
                    <button
                      className="ctrl-btn ctrl-close"
                      disabled={!isAuthorized || state === 'closed'}
                      onClick={() => handleBreakerAction(breaker.id, 'close')}
                    >
                      CLOSE
                    </button>
                    <button
                      className="ctrl-btn ctrl-open"
                      disabled={!isAuthorized || state === 'open'}
                      onClick={() => handleBreakerAction(breaker.id, 'open')}
                    >
                      OPEN
                    </button>
                    <button
                      className="ctrl-btn ctrl-trip"
                      disabled={!isAuthorized || state === 'tripped'}
                      onClick={() => handleBreakerAction(breaker.id, 'trip')}
                    >
                      <AlertTriangle size={14} /> TRIP
                    </button>
                    {state === 'tripped' && (
                      <button
                        className="ctrl-btn ctrl-reset"
                        disabled={!isAuthorized}
                        onClick={() => handleBreakerAction(breaker.id, 'reset')}
                      >
                        <RotateCcw size={14} /> RESET
                      </button>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        </section>

        {/* Transformer Tap Changer */}
        <section className="tap-changer-section">
          <h2 className="section-title">Transformer Tap Changer</h2>
          <p className="section-subtitle">T1 Voltage Regulation · Manual Off-Load Control</p>

          <div className="tap-changer">
            <div className="tap-display">
              <div className="tap-current-position">
                <span className="tap-label">Current Position</span>
                <span className="tap-value">{tapPosition || 3}</span>
                <span className="tap-of">of 5</span>
              </div>
              <div className="tap-voltage">
                <span className="tap-label">Output Voltage</span>
                <span className="tap-voltage-value">
                  {(24 + ((tapPosition || 3) - 3) * 0.6).toFixed(1)}V
                </span>
              </div>
            </div>

            <div className="tap-positions">
              {[1, 2, 3, 4, 5].map(pos => (
                <div
                  key={pos}
                  className={`tap-pos ${(tapPosition || 3) === pos ? 'active' : ''}`}
                >
                  <div className="tap-pos-marker"></div>
                  <span>{pos}</span>
                  <span className="tap-pos-voltage">{(24 + (pos - 3) * 0.6).toFixed(1)}V</span>
                </div>
              ))}
            </div>

            <div className="tap-controls">
              <button
                className="tap-btn"
                disabled={!isAuthorized || (tapPosition || 3) <= 1}
                onClick={() => handleTapChange('down')}
              >
                ▼ LOWER
              </button>
              <button
                className="tap-btn"
                disabled={!isAuthorized || (tapPosition || 3) >= 5}
                onClick={() => handleTapChange('up')}
              >
                ▲ RAISE
              </button>
            </div>
          </div>
        </section>

        {/* Command Log */}
        <section className="command-log-section">
          <h2 className="section-title">Command Log</h2>
          <p className="section-subtitle">NCC Control Actions · Last 20 Commands</p>

          <div className="command-log">
            {commandLog.length === 0 ? (
              <div className="no-commands">
                <CheckCircle size={32} strokeWidth={1.5} />
                <p>No commands issued yet</p>
              </div>
            ) : (
              commandLog.map(entry => (
                <div key={entry.id} className={`log-entry ${entry.result.includes('SUCCESS') ? 'log-success' : entry.result.includes('BLOCKED') ? 'log-blocked' : 'log-info'}`}>
                  <span className="log-time">{entry.timestamp}</span>
                  <span className="log-command">{entry.command}</span>
                  <span className="log-result">{entry.result}</span>
                </div>
              ))
            )}
          </div>
        </section>
      </div>

      {/* Confirmation Dialog */}
      {confirmDialog && (
        <div className="modal-overlay" onClick={cancelAction}>
          <div className="modal-dialog" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <AlertTriangle size={24} />
              <h3>Confirm Action</h3>
            </div>
            <div className="modal-body">
              <p>You are about to <strong>{confirmDialog.action.toUpperCase()}</strong> breaker <strong>{confirmDialog.breakerId.toUpperCase()}</strong>.</p>
              <p className="modal-warning">This command will be transmitted to the substation via MQTT and may affect power delivery.</p>
            </div>
            <div className="modal-footer">
              <button className="modal-btn modal-cancel" onClick={cancelAction}>Cancel</button>
              <button className="modal-btn modal-confirm" onClick={confirmAction}>Confirm {confirmDialog.action.toUpperCase()}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default ControlPanel
