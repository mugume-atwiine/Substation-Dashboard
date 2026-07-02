import { useState } from 'react'
import { Zap, Eye, EyeOff, Lock } from 'lucide-react'

function LoginScreen({ onLogin }) {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [showPw,   setShowPw]   = useState(false)
  const [error,    setError]    = useState('')
  const [loading,  setLoading]  = useState(false)

  const handleLogin = async () => {
    setError('')
    if (!username.trim() || !password.trim()) { setError('Please enter username and password'); return }
    setLoading(true)
    try {
      const res  = await fetch('http://localhost:3001/login', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password })
      })
      const data = await res.json()
      if (data.success) {
        sessionStorage.setItem('auth_token', data.token)
        sessionStorage.setItem('username',   data.username)
        sessionStorage.setItem('role',       data.role)
        onLogin({ token: data.token, username: data.username, role: data.role })
      } else { setError(data.message || 'Invalid credentials') }
    } catch { setError('Cannot connect to server. Is thermal_bridge.js running?') }
    setLoading(false)
  }

  return (
    <div style={{ minHeight:'100vh', background:'linear-gradient(160deg,#EEF0F5 0%,#E4E8EF 100%)',
      display:'flex', alignItems:'center', justifyContent:'center',
      fontFamily:"'Inter', system-ui, sans-serif" }}>

      <div style={{ width:420, background:'white', borderRadius:16,
        border:'1px solid rgba(0,0,0,0.08)', boxShadow:'0 8px 40px rgba(0,0,0,0.10)', overflow:'hidden' }}>

        {/* Header bar */}
        <div style={{ background:'linear-gradient(135deg,#F41100 0%,#C00E00 50%,#8B0A00 100%)',
          borderBottom:'3px solid #007566', padding:'28px 32px', textAlign:'center' }}>
          <div style={{ width:56,height:56,background:'rgba(255,255,255,0.15)',borderRadius:14,
            display:'flex',alignItems:'center',justifyContent:'center',margin:'0 auto 12px',
            border:'2px solid rgba(255,255,255,0.3)' }}>
            <Zap size={28} color="white"/>
          </div>
          <div style={{ color:'white',fontSize:20,fontWeight:800,letterSpacing:-0.3 }}>Digital Twin Monitor</div>
          <div style={{ color:'rgba(255,255,255,0.75)',fontSize:12,marginTop:4,letterSpacing:1,textTransform:'uppercase' }}>
            Mini MV-LV Substation · Makerere University
          </div>
        </div>

        {/* Form */}
        <div style={{ padding:'32px' }}>
          <div style={{ display:'flex',alignItems:'center',gap:6,marginBottom:24,
            color:'#3D3D3D',fontSize:13,background:'#F5F7FA',padding:'8px 12px',borderRadius:6 }}>
            <Lock size={14} color="#007566"/>
            <span>Authorised access only</span>
          </div>

          {/* Username */}
          <div style={{ marginBottom:16 }}>
            <label style={{ display:'block',color:'#555',fontSize:12,fontWeight:700,
              marginBottom:6,textTransform:'uppercase',letterSpacing:'0.6px' }}>Username</label>
            <input type="text" value={username}
              onChange={e=>setUsername(e.target.value)} onKeyDown={e=>e.key==='Enter'&&handleLogin()}
              placeholder="Enter username" autoFocus
              style={{ width:'100%',padding:'11px 14px',background:'#F5F7FA',
                border:'1px solid #D0D5DD',borderRadius:8,color:'#0D0D0D',
                fontSize:14,boxSizing:'border-box',outline:'none' }}/>
          </div>

          {/* Password */}
          <div style={{ marginBottom:24 }}>
            <label style={{ display:'block',color:'#555',fontSize:12,fontWeight:700,
              marginBottom:6,textTransform:'uppercase',letterSpacing:'0.6px' }}>Password</label>
            <div style={{ position:'relative' }}>
              <input type={showPw?'text':'password'} value={password}
                onChange={e=>setPassword(e.target.value)} onKeyDown={e=>e.key==='Enter'&&handleLogin()}
                placeholder="Enter password"
                style={{ width:'100%',padding:'11px 44px 11px 14px',background:'#F5F7FA',
                  border:'1px solid #D0D5DD',borderRadius:8,color:'#0D0D0D',
                  fontSize:14,boxSizing:'border-box',outline:'none' }}/>
              <button onClick={()=>setShowPw(!showPw)} style={{ position:'absolute',right:12,
                top:'50%',transform:'translateY(-50%)',background:'none',border:'none',
                cursor:'pointer',color:'#6B6B6B',padding:0 }}>
                {showPw?<EyeOff size={16}/>:<Eye size={16}/>}
              </button>
            </div>
          </div>

          {error && (
            <div style={{ background:'rgba(244,17,0,0.07)',border:'1px solid rgba(244,17,0,0.25)',
              borderRadius:8,padding:'10px 14px',color:'#B50D00',fontSize:13,marginBottom:16 }}>
              {error}
            </div>
          )}

          <button onClick={handleLogin} disabled={loading}
            style={{ width:'100%',padding:13,background:loading?'#ccc':'#007566',
              color:'white',border:'none',borderRadius:8,fontSize:15,fontWeight:700,
              cursor:loading?'not-allowed':'pointer',transition:'background 0.2s',
              boxShadow: loading ? 'none' : '0 4px 16px rgba(0,117,102,0.3)' }}>
            {loading ? 'Signing in...' : 'Sign In'}
          </button>

          <p style={{ color:'#9A9A9A',fontSize:11,textAlign:'center',marginTop:16,marginBottom:0 }}>
            Default: admin / substation2024
          </p>
        </div>
      </div>
    </div>
  )
}
export default LoginScreen