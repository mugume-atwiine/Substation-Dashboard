import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts'
import { TrendingUp } from 'lucide-react'

function PowerChart({ data }) {
  const fmt = ts => new Date(ts).toLocaleTimeString('en-GB', { hour:'2-digit', minute:'2-digit', second:'2-digit' })

  const chartData = data.map(pt => ({
    time:  fmt(pt.timestamp),
    p_pri: pt.p_pri,
    p_sec: pt.p_sec,
  }))

  const Tip = ({ active, payload }) => {
    if (!active || !payload?.length) return null
    return (
      <div className="custom-tooltip">
        <p className="tooltip-time">{payload[0].payload.time}</p>
        {payload.map((e,i) => (
          <p key={i} style={{ color: e.color }}>
            {e.name}: {e.value?.toFixed(2)} {e.unit}
          </p>
        ))}
      </div>
    )
  }

  return (
    <div className="power-chart">
      <div className="chart-header">
        <div className="chart-title-section">
          <TrendingUp size={20}/>
          <h3>Power vs Time</h3>
        </div>
        <div className="chart-legend-custom">
          {[['P_pri (W)','#007566'],['P_sec (W)','#D4600A']].map(([lbl,col])=>(
            <span className="legend-item" key={lbl}>
              <span style={{ width:10,height:10,borderRadius:'50%',background:col,display:'inline-block',marginRight:5,boxShadow:`0 0 6px ${col}` }}/>
              {lbl}
            </span>
          ))}
        </div>
      </div>

      <div className="chart-container">
        {chartData.length > 0 ? (
          <ResponsiveContainer width="100%" height={300}>
            <LineChart data={chartData} margin={{ top:8, right:16, left:0, bottom:0 }}>
              <CartesianGrid strokeDasharray="4 4" stroke="rgba(0,0,0,0.06)"/>
              <XAxis dataKey="time" stroke="#9A9A9A" tick={{ fill:'#6B6B6B', fontSize:10 }}/>
              <YAxis stroke="#9A9A9A" tick={{ fill:'#6B6B6B', fontSize:10 }}/>
              <Tooltip content={<Tip/>}/>
              <Line type="monotone" dataKey="p_pri" stroke="#007566" strokeWidth={2.5} dot={false} activeDot={{ r:5 }} name="P_pri" unit="W"/>
              <Line type="monotone" dataKey="p_sec" stroke="#D4600A" strokeWidth={2.5} dot={false} activeDot={{ r:5 }} name="P_sec" unit="W"/>
            </LineChart>
          </ResponsiveContainer>
        ) : (
          <div className="chart-placeholder">
            <TrendingUp size={40} strokeWidth={1.5}/>
            <p>Collecting data — first point plots after 30 seconds</p>
          </div>
        )}
      </div>

      <div className="chart-footer">
        <span className="chart-info">30-second averages · {data.length} data point{data.length !== 1 ? 's' : ''} · Last {Math.round(data.length * 0.5)} min</span>
      </div>
    </div>
  )
}
export default PowerChart