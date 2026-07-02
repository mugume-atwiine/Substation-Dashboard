import { useState } from 'react'
import { Power, AlertTriangle, Lock, Unlock, RotateCcw,
         CheckCircle, Key, Eye, EyeOff } from 'lucide-react'

function ControlPanel({ breakerStates, onBreakerControl, authToken }) {
  const [confirmDialog,   setConfirmDialog]   = useState(null)
  const [isAuthorized,    setIsAuthorized]    = useState(false)
  const [commandLog,      setCommandLog]      = useState([])
  const [showAuthModal,   setShowAuthModal]   = useState(false)
  const [passwordInput,   setPasswordInput]   = useState('')
  const [authError,       setAuthError]       = useState('')
  const [authLoading,     setAuthLoading]     = useState(false)
  const [showAuthPw,      setShowAuthPw]      = useState(false)
  const [showChangePw,    setShowChangePw]    = useState(false)
  const [changePwType,    setChangePwType]    = useState('dashboard')
  const [currentPw,       setCurrentPw]       = useState('')
  const [newPw,           setNewPw]           = useState('')
  const [confirmPw,       setConfirmPw]       = useState('')
  const [changePwError,   setChangePwError]   = useState('')
  const [changePwSuccess, setChangePwSuccess] = useState('')
  const [changePwLoading, setChangePwLoading] = useState(false)
  const [showCurrentPw,   setShowCurrentPw]   = useState(false)
  const [showNewPw,       setShowNewPw]       = useState(false)

  const handleAuthenticate = async () => {
    if (!passwordInput.trim()) { setAuthError('Enter the operator password'); return }
    setAuthLoading(true); setAuthError('')
    try {
      const r = await fetch('http://localhost:3001/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${authToken}` },
        body: JSON.stringify({ password: passwordInput })
      })
      const d = await r.json()
      if (d.valid) {
        setIsAuthorized(true); setShowAuthModal(false); setPasswordInput('')
        addToLog('AUTH', 'Operator access granted')
      } else { setAuthError(d.message || 'Incorrect password') }
    } catch { setAuthError('Cannot connect to server') }
    setAuthLoading(false)
  }

  const handleChangePassword = async () => {
    setChangePwError(''); setChangePwSuccess('')
    if (!currentPw || !newPw || !confirmPw) { setChangePwError('All fields required'); return }
    if (newPw !== confirmPw) { setChangePwError('Passwords do not match'); return }
    if (newPw.length < 6)   { setChangePwError('Min 6 characters'); return }
    setChangePwLoading(true)
    const ep = changePwType === 'dashboard' ? '/change-password' : '/change-operator-password'
    try {
      const r = await fetch(`http://localhost:3001${ep}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${authToken}` },
        body: JSON.stringify({ currentPassword: currentPw, newPassword: newPw, confirmPassword: confirmPw })
      })
      const d = await r.json()
      if (d.success) {
        setChangePwSuccess(d.message)
        setCurrentPw(''); setNewPw(''); setConfirmPw('')
        addToLog('SETTINGS', `${changePwType} password changed`)
        setTimeout(() => { setShowChangePw(false); setChangePwSuccess('') }, 2000)
      } else { setChangePwError(d.message) }
    } catch { setChangePwError('Cannot connect to server') }
    setChangePwLoading(false)
  }

  const addToLog = (command, result) => {
    setCommandLog(prev => [{
      id: Date.now(), timestamp: new Date().toLocaleTimeString('en-GB'), command, result
    }, ...prev].slice(0, 30))
  }

  const handleBreakerAction = (breakerId, action) => {
    if (!isAuthorized) { addToLog(`${action.toUpperCase()} ${breakerId}`, 'BLOCKED: Not authorized'); return }
    setConfirmDialog({ breakerId, action })
  }

  const confirmAction = () => {
    const { breakerId, action } = confirmDialog
    if (onBreakerControl) onBreakerControl(breakerId, action)
    addToLog(`${action.toUpperCase()} ${breakerId.toUpperCase()}`, 'SUCCESS')
    setConfirmDialog(null)
  }

  const breakers = [
    { id: 'cb1', name: 'CB1 — Main Breaker',  rating: '32A', type: 'Type C', icn: '6kA', standard: 'IEC 60898-1', description: 'Primary circuit protection',  curve: 'C (5–10× In)', poles: '1P+N' },
    { id: 'cb2', name: 'CB2 — Branch 1',      rating: '16A', type: 'Type B', icn: '6kA', standard: 'IEC 60898-1', description: 'Resistive load protection',    curve: 'B (3–5× In)',  poles: '1P+N' },
    { id: 'cb3', name: 'CB3 — Branch 2',      rating: '16A', type: 'Type B', icn: '6kA', standard: 'IEC 60898-1', description: 'Inductive load protection',   curve: 'B (3–5× In)',  poles: '1P+N' },
  ]

  const stateColor = s => s === 'tripped' ? 'state-tripped' : s === 'open' ? 'state-open' : 'state-closed'

  // Light-theme modal styles (consistent with dashboard)
  const overlay  = { position:'fixed',top:0,left:0,width:'100vw',height:'100vh',background:'rgba(0,0,0,0.45)',display:'flex',alignItems:'center',justifyContent:'center',zIndex:1000 }
  const modal    = { background:'#fff',border:'1px solid #e0e0e0',borderRadius:12,padding:32,width:380,boxShadow:'0 20px 60px rgba(0,0,0,0.2)' }
  const inputSt  = { width:'100%',padding:'10px 12px',background:'#F5F7FA',border:'1px solid #D0D5DD',borderRadius:6,color:'#0D0D0D',fontSize:14,boxSizing:'border-box',marginTop:6,outline:'none' }
  const btnMain  = { width:'100%',padding:10,background:'#007566',color:'white',border:'none',borderRadius:6,cursor:'pointer',fontSize:14,fontWeight:600,marginTop:16 }
  const btnSec   = { width:'100%',padding:10,background:'transparent',color:'#555',border:'1px solid #ccc',borderRadius:6,cursor:'pointer',fontSize:14,marginTop:8 }
  const label    = { display:'block',color:'#555',fontSize:12,fontWeight:600,marginBottom:4,textTransform:'uppercase',letterSpacing:'0.5px' }

  return (
    <div className="control-panel-view">

      {/* Auth Banner */}
      <div className={`auth-banner ${isAuthorized ? 'authorized' : 'unauthorized'}`}>
        <div className="auth-info">
          {isAuthorized ? <Unlock size={20} /> : <Lock size={20} />}
          <div>
            <strong>{isAuthorized ? 'OPERATOR MODE' : 'VIEW ONLY MODE'}</strong>
            <p>{isAuthorized ? 'Remote control commands enabled' : 'Authenticate to send control commands'}</p>
          </div>
        </div>
        <div style={{ display:'flex', gap:8 }}>
          <button className="auth-toggle-btn" style={{ background:'transparent', border:'1px solid #555' }}
            onClick={() => { setShowChangePw(true); setCurrentPw(''); setNewPw(''); setConfirmPw(''); setChangePwError(''); setChangePwSuccess('') }}>
            <Key size={14} style={{ marginRight:4 }} /> Settings
          </button>
          <button className="auth-toggle-btn"
            onClick={() => {
              if (isAuthorized) { setIsAuthorized(false); addToLog('AUTH', 'Operator logged out') }
              else { setShowAuthModal(true); setPasswordInput(''); setAuthError('') }
            }}>
            {isAuthorized ? 'LOG OUT' : 'AUTHENTICATE'}
          </button>
        </div>
      </div>

      {/* Main grid */}
      <div className="control-grid">

        {/* Breakers */}
        <section className="breakers-section">
          <h2 className="section-title"><Power size={20} /> Circuit Breaker Control</h2>
          <p className="section-subtitle">IEC 60898-1 Miniature Circuit Breakers · Remote Operation</p>
          <div className="breakers-grid">
            {breakers.map(br => {
              const state = breakerStates?.[br.id] || 'open'
              return (
                <div key={br.id} className={`breaker-card ${stateColor(state)}`}>
                  <div className="breaker-header">
                    <div>
                      <h3>{br.name}</h3>
                      <p className="breaker-desc">{br.description}</p>
                    </div>
                    <div className={`state-indicator ${stateColor(state)}`}>{state.toUpperCase()}</div>
                  </div>
                  <div className="breaker-nameplate">
                    {[['Rating (In)',br.rating],['Type',br.type],['Curve',br.curve],['Icn',br.icn],['Poles',br.poles],['Standard',br.standard]].map(([l,v]) => (
                      <div className="nameplate-row" key={l}>
                        <span className="nameplate-label">{l}</span>
                        <span className="nameplate-value">{v}</span>
                      </div>
                    ))}
                  </div>
                  <div className="breaker-controls">
                    <button className="ctrl-btn ctrl-close" disabled={!isAuthorized || state==='closed'} onClick={() => handleBreakerAction(br.id,'close')}>CLOSE</button>
                    <button className="ctrl-btn ctrl-open"  disabled={!isAuthorized || state==='open'}   onClick={() => handleBreakerAction(br.id,'open')}>OPEN</button>
                    <button className="ctrl-btn ctrl-trip"  disabled={!isAuthorized || state==='tripped'} onClick={() => handleBreakerAction(br.id,'trip')}><AlertTriangle size={14}/> TRIP</button>
                    {state==='tripped' && (
                      <button className="ctrl-btn ctrl-reset" disabled={!isAuthorized} onClick={() => handleBreakerAction(br.id,'reset')}><RotateCcw size={14}/> RESET</button>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        </section>

        {/* Command Log */}
        <section className="command-log-section">
          <h2 className="section-title">CB Command Log</h2>
          <p className="section-subtitle">NCC Control Actions · Last 30 Commands</p>
          <div className="command-log">
            {commandLog.length === 0 ? (
              <div className="no-commands"><CheckCircle size={32} strokeWidth={1.5}/><p>No commands issued yet</p></div>
            ) : (
              commandLog.map(e => (
                <div key={e.id} className={`log-entry ${
                  e.result.includes('SUCCESS') ? 'log-success' :
                  e.result.includes('BLOCKED') ? 'log-blocked' : 'log-info'
                }`}>
                  <span className="log-time">{e.timestamp}</span>
                  <span className="log-command">{e.command}</span>
                  <span className="log-result">{e.result}</span>
                </div>
              ))
            )}
          </div>
        </section>
      </div>

      {/* Authenticate Modal — light theme */}
      {showAuthModal && (
        <div style={overlay} onClick={() => setShowAuthModal(false)}>
          <div style={modal} onClick={e => e.stopPropagation()}>
            <h3 style={{ color:'#0D0D0D', margin:'0 0 6px', display:'flex', alignItems:'center', gap:8 }}>
              <Lock size={18} color="#007566"/> Operator Authentication
            </h3>
            <p style={{ color:'#888', fontSize:13, margin:'0 0 20px' }}>Enter the operator password to enable relay control</p>
            <label style={label}>Operator Password</label>
            <div style={{ position:'relative' }}>
              <input type={showAuthPw?'text':'password'} value={passwordInput}
                onChange={e=>setPasswordInput(e.target.value)} onKeyDown={e=>e.key==='Enter'&&handleAuthenticate()}
                placeholder="Enter operator password" autoFocus style={{...inputSt,paddingRight:44}}/>
              <button onClick={()=>setShowAuthPw(!showAuthPw)} style={{ position:'absolute',right:12,top:'50%',transform:'translateY(-50%)',background:'none',border:'none',cursor:'pointer',color:'#888',padding:0 }}>
                {showAuthPw?<EyeOff size={16}/>:<Eye size={16}/>}
              </button>
            </div>
            {authError && <div style={{ background:'rgba(244,17,0,0.08)',border:'1px solid rgba(244,17,0,0.3)',borderRadius:6,padding:'8px 12px',color:'#c0392b',fontSize:13,marginTop:12 }}>{authError}</div>}
            <button onClick={handleAuthenticate} disabled={authLoading} style={btnMain}>{authLoading?'Verifying...':'Authenticate'}</button>
            <button onClick={()=>setShowAuthModal(false)} style={btnSec}>Cancel</button>
          </div>
        </div>
      )}

      {/* Change Password Modal — light theme */}
      {showChangePw && (
        <div style={overlay} onClick={()=>setShowChangePw(false)}>
          <div style={modal} onClick={e=>e.stopPropagation()}>
            <h3 style={{ color:'#0D0D0D', margin:'0 0 16px', display:'flex', alignItems:'center', gap:8 }}>
              <Key size={18} color="#007566"/> Change Password
            </h3>
            <div style={{ display:'flex', gap:8, marginBottom:16 }}>
              {['dashboard','operator'].map(type=>(
                <button key={type} onClick={()=>{setChangePwType(type);setCurrentPw('');setNewPw('');setConfirmPw('');setChangePwError('');setChangePwSuccess('')}}
                  style={{ flex:1,padding:8,background:changePwType===type?'#007566':'transparent',border:`1px solid ${changePwType===type?'#007566':'#ccc'}`,borderRadius:6,color:changePwType===type?'white':'#555',cursor:'pointer',fontSize:12,fontWeight:600 }}>
                  {type==='dashboard'?'🔐 Dashboard Login':'🔑 Operator Control'}
                </button>
              ))}
            </div>
            {[['Current Password',showCurrentPw,()=>setShowCurrentPw(!showCurrentPw),currentPw,e=>setCurrentPw(e.target.value),'Current password'],
              ['New Password',showNewPw,()=>setShowNewPw(!showNewPw),newPw,e=>setNewPw(e.target.value),'New password (min 6)']].map(([lbl,show,toggle,val,onChange,ph])=>(
              <div key={lbl} style={{marginBottom:12}}>
                <label style={label}>{lbl}</label>
                <div style={{position:'relative'}}>
                  <input type={show?'text':'password'} value={val} onChange={onChange} placeholder={ph} style={{...inputSt,paddingRight:44}}/>
                  <button onClick={toggle} style={{position:'absolute',right:12,top:'50%',transform:'translateY(-50%)',background:'none',border:'none',cursor:'pointer',color:'#888',padding:0}}>
                    {show?<EyeOff size={16}/>:<Eye size={16}/>}
                  </button>
                </div>
              </div>
            ))}
            <label style={label}>Confirm New Password</label>
            <input type="password" value={confirmPw} onChange={e=>setConfirmPw(e.target.value)}
              onKeyDown={e=>e.key==='Enter'&&handleChangePassword()} placeholder="Confirm new password" style={inputSt}/>
            {changePwError   && <div style={{background:'rgba(244,17,0,0.08)',border:'1px solid rgba(244,17,0,0.3)',borderRadius:6,padding:'8px 12px',color:'#c0392b',fontSize:13,marginTop:12}}>{changePwError}</div>}
            {changePwSuccess && <div style={{background:'rgba(0,117,102,0.08)',border:'1px solid rgba(0,117,102,0.3)',borderRadius:6,padding:'8px 12px',color:'#005549',fontSize:13,marginTop:12}}>{changePwSuccess}</div>}
            <button onClick={handleChangePassword} disabled={changePwLoading} style={btnMain}>{changePwLoading?'Changing...':'Change Password'}</button>
            <button onClick={()=>setShowChangePw(false)} style={btnSec}>Cancel</button>
          </div>
        </div>
      )}

      {/* Confirm Action Modal */}
      {confirmDialog && (
        <div className="modal-overlay" onClick={()=>setConfirmDialog(null)}>
          <div className="modal-dialog" onClick={e=>e.stopPropagation()}>
            <div className="modal-header"><AlertTriangle size={24}/><h3>Confirm Action</h3></div>
            <div className="modal-body">
              <p>You are about to <strong>{confirmDialog.action.toUpperCase()}</strong> breaker <strong>{confirmDialog.breakerId.toUpperCase()}</strong>.</p>
              <p className="modal-warning">This command will be sent to the substation via MQTT and may affect power delivery.</p>
            </div>
            <div className="modal-footer">
              <button className="modal-btn modal-cancel" onClick={()=>setConfirmDialog(null)}>Cancel</button>
              <button className="modal-btn modal-confirm" onClick={confirmAction}>Confirm {confirmDialog.action.toUpperCase()}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
export default ControlPanel