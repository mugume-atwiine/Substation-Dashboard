import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts'
import { TrendingUp } from 'lucide-react'

function PowerChart({ data }) {
  const formatTime = (timestamp) => {
    const date = new Date(timestamp)
    return date.toLocaleTimeString('en-GB', { 
      hour: '2-digit', 
      minute: '2-digit'
    })
  }

  const formattedData = data.map(point => ({
    time: formatTime(point.timestamp),
    voltage: point.voltage,
    current: point.current,
    power: point.power,
    temperature: point.temperature
  }))

  const CustomTooltip = ({ active, payload }) => {
    if (active && payload && payload.length) {
      return (
        <div className="custom-tooltip">
          <p className="tooltip-time">{payload[0].payload.time}</p>
          {payload.map((entry, index) => (
            <p key={index} style={{ color: entry.color }}>
              {entry.name}: {entry.value.toFixed(2)} {entry.unit}
            </p>
          ))}
        </div>
      )
    }
    return null
  }

  return (
    <div className="power-chart">
      <div className="chart-header">
        <div className="chart-title-section">
          <TrendingUp size={20} />
          <h3>Historical Trends</h3>
        </div>
        <div className="chart-legend-custom">
          <span className="legend-item">
            <span className="legend-dot voltage"></span>
            Voltage (V)
          </span>
          <span className="legend-item">
            <span className="legend-dot current"></span>
            Current (A)
          </span>
          <span className="legend-item">
            <span className="legend-dot power"></span>
            Power (W)
          </span>
          <span className="legend-item">
            <span className="legend-dot temperature"></span>
            Temperature (°C)
          </span>
        </div>
      </div>

      <div className="chart-container">
        {formattedData.length > 0 ? (
          <ResponsiveContainer width="100%" height={320}>
            <LineChart data={formattedData} margin={{ top: 10, right: 20, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="4 4" stroke="rgba(0,0,0,0.07)" />
              <XAxis
                dataKey="time"
                stroke="#6B6B6B"
                tick={{ fill: '#3D3D3D', fontSize: 11, fontFamily: 'JetBrains Mono', fontWeight: 700 }}
                axisLine={{ stroke: '#DEDEDE' }}
                tickLine={{ stroke: '#DEDEDE' }}
              />
              <YAxis
                stroke="#6B6B6B"
                tick={{ fill: '#3D3D3D', fontSize: 11, fontFamily: 'JetBrains Mono', fontWeight: 700 }}
                axisLine={{ stroke: '#DEDEDE' }}
                tickLine={{ stroke: '#DEDEDE' }}
              />
              <Tooltip content={<CustomTooltip />} />
              <Line
                type="monotone"
                dataKey="voltage"
                stroke="#F41100"
                strokeWidth={2.5}
                dot={false}
                activeDot={{ r: 5, fill: '#F41100', stroke: '#fff', strokeWidth: 2 }}
                name="Voltage"
                unit="V"
              />
              <Line
                type="monotone"
                dataKey="current"
                stroke="#007601"
                strokeWidth={2.5}
                dot={false}
                activeDot={{ r: 5, fill: '#007601', stroke: '#fff', strokeWidth: 2 }}
                name="Current"
                unit="A"
              />
              <Line
                type="monotone"
                dataKey="power"
                stroke="#007566"
                strokeWidth={2.5}
                dot={false}
                activeDot={{ r: 5, fill: '#007566', stroke: '#fff', strokeWidth: 2 }}
                name="Power"
                unit="W"
              />
              <Line
                type="monotone"
                dataKey="temperature"
                stroke="#D4600A"
                strokeWidth={2.5}
                dot={false}
                activeDot={{ r: 5, fill: '#D4600A', stroke: '#fff', strokeWidth: 2 }}
                name="Temperature"
                unit="°C"
              />
            </LineChart>
          </ResponsiveContainer>
        ) : (
          <div className="chart-placeholder">
            <TrendingUp size={48} strokeWidth={1.5} />
            <p>Collecting data — start the simulator to see trends</p>
          </div>
        )}
      </div>

      <div className="chart-footer">
        <span className="chart-info">Last 100 readings | ~{(data.length * 2).toFixed(0)}s window</span>
      </div>
    </div>
  )
}

export default PowerChart
