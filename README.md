# Digital Twin Substation Monitoring Dashboard

A real-time monitoring dashboard for your mini-substation digital twin capstone project. Features live sensor data visualization, thermal imaging, and ML-powered anomaly detection.

## 🎯 Features

- **Real-time Monitoring**: Live voltage, current, temperature, and power readings
- **Thermal Imaging**: Visual hotspot detection display
- **Anomaly Detection**: Integration with Isolation Forest ML model
- **Historical Trends**: Interactive charts showing power system behavior
- **System Status**: Monitor ESP32, Raspberry Pi 4, and MQTT broker health
- **IEC 61850-Aligned**: MQTT-based communication following substation automation standards

## 🚀 Quick Start

### Prerequisites

- Node.js (v16 or higher) - [Download](https://nodejs.org/)
- npm or yarn package manager
- Raspberry Pi 4 running Mosquitto MQTT broker
- VS Code (recommended)

### Installation

1. **Open the project in VS Code**
   ```bash
   cd digital-twin-dashboard
   code .
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Configure MQTT connection**
   
   Open `src/App.jsx` and update the MQTT broker address (line 13):
   ```javascript
   const MQTT_BROKER = 'ws://192.168.1.100:9001'  // Replace with your RPi IP
   ```

4. **Start the development server**
   ```bash
   npm run dev
   ```

5. **Open in browser**
   
   The dashboard will be available at: `http://localhost:3000`

## ⚙️ Configuration

### MQTT Topics

The dashboard subscribes to these topics (configured in `src/App.jsx`):

```javascript
const MQTT_TOPICS = {
  voltage: 'substation/voltage',         // Voltage readings
  current: 'substation/current',         // Current readings
  temperature: 'substation/temperature', // Temperature data
  thermal: 'substation/thermal',         // Thermal camera images
  anomaly: 'substation/anomaly',         // Anomaly alerts
  status: 'substation/status'            // System status
}
```

### Message Formats

#### Voltage Message
```json
{
  "value": 220.5,
  "timestamp": 1234567890
}
```

#### Current Message
```json
{
  "value": 5.2,
  "timestamp": 1234567890
}
```

#### Temperature Message
```json
{
  "value": 45.3,
  "timestamp": 1234567890
}
```

#### Thermal Image Message
```json
{
  "image": "base64_encoded_jpeg_string",
  "timestamp": 1234567890
}
```

#### Anomaly Message
```json
{
  "detected": true,
  "severity": "warning",  // or "critical"
  "message": "Temperature anomaly detected",
  "temperature": 75.5,
  "location": "Transformer T1",
  "timestamp": 1234567890
}
```

#### Status Message
```json
{
  "uptime": 3600,  // seconds
  "esp32": "online",  // or "warning", "offline"
  "rpi4": "online",
  "timestamp": 1234567890
}
```

## 🔧 Raspberry Pi Configuration

### Install Mosquitto with WebSocket Support

```bash
sudo apt update
sudo apt install mosquitto mosquitto-clients

# Enable WebSocket listener
sudo nano /etc/mosquitto/mosquitto.conf
```

Add to `mosquitto.conf`:
```
listener 1883
protocol mqtt

listener 9001
protocol websockets

allow_anonymous true
```

Restart Mosquitto:
```bash
sudo systemctl restart mosquitto
sudo systemctl enable mosquitto
```

### Firewall Configuration

```bash
sudo ufw allow 1883
sudo ufw allow 9001
```

## 📊 Testing the Dashboard

### Test with mosquitto_pub

From your Raspberry Pi or any MQTT client:

```bash
# Publish voltage
mosquitto_pub -h localhost -t "substation/voltage" -m '{"value": 220.5}'

# Publish current
mosquitto_pub -h localhost -t "substation/current" -m '{"value": 5.2}'

# Publish temperature
mosquitto_pub -h localhost -t "substation/temperature" -m '{"value": 45.3}'

# Publish anomaly
mosquitto_pub -h localhost -t "substation/anomaly" -m '{"detected": true, "severity": "warning", "message": "High temperature", "temperature": 75.5, "location": "Transformer T1"}'

# Publish status
mosquitto_pub -h localhost -t "substation/status" -m '{"uptime": 3600, "esp32": "online", "rpi4": "online"}'
```

## 🎨 Customization

### Thresholds

Edit sensor thresholds in `src/App.jsx`:

```javascript
<SensorCard
  title="Voltage"
  threshold={{ warning: 240, critical: 250 }}
  nominal={220}
/>
```

### Colors and Styling

The dashboard uses CSS variables in `src/styles/App.css`:

```css
:root {
  --color-voltage: #00d4ff;      /* Cyan for voltage */
  --color-current: #ff00ff;      /* Magenta for current */
  --color-temperature: #ffaa00;  /* Amber for temperature */
  --color-power: #00ff88;        /* Green for power */
}
```

### Chart History

Adjust the number of data points in `src/App.jsx`:

```javascript
const MAX_HISTORY = 100;  // Number of points to display
```

## 📱 Running in VS Code

### Recommended Extensions

1. **ES7+ React/Redux/React-Native snippets**
2. **ESLint**
3. **Prettier - Code formatter**

### Keyboard Shortcuts

- `Ctrl+Shift+P` → "npm: run dev" to start the server
- `Ctrl+C` in terminal to stop the server
- `Ctrl+Shift+B` to run build tasks

### Integrated Terminal

Open terminal in VS Code: `Ctrl+`` (backtick)

## 🏗️ Project Structure

```
digital-twin-dashboard/
├── src/
│   ├── components/
│   │   ├── SensorCard.jsx       # Individual sensor displays
│   │   ├── ThermalView.jsx      # Thermal camera viewer
│   │   ├── AlertPanel.jsx       # Anomaly alerts
│   │   ├── SystemStatus.jsx     # System health
│   │   └── PowerChart.jsx       # Historical charts
│   ├── styles/
│   │   └── App.css              # Main styling
│   ├── App.jsx                  # Main application
│   └── main.jsx                 # Entry point
├── index.html                   # HTML template
├── package.json                 # Dependencies
├── vite.config.js              # Build config
└── README.md                    # This file
```

## 🔍 Troubleshooting

### Dashboard shows "Disconnected"

1. Check MQTT broker IP address in `src/App.jsx`
2. Verify Mosquitto is running: `sudo systemctl status mosquitto`
3. Check WebSocket port 9001 is accessible
4. Verify firewall allows port 9001

### No data appearing

1. Check MQTT topic names match your ESP32 code
2. Test with `mosquitto_sub`: 
   ```bash
   mosquitto_sub -h localhost -t "substation/#" -v
   ```
3. Verify JSON message format matches expected structure

### Thermal image not displaying

1. Ensure image is base64-encoded JPEG
2. Check image size (keep under 1MB for smooth performance)
3. Verify thermal camera is publishing to correct topic

### Charts not updating

1. Check browser console for errors (F12)
2. Verify data format includes numeric values
3. Ensure timestamps are present in messages

## 📦 Building for Production

```bash
npm run build
```

Output will be in `dist/` folder. Deploy to any static hosting service.

## 🎓 Project Context

**Institution**: Makerere University, Uganda  
**Student ID**: 21/U/0392  
**Project**: Digital Twin-Based Hotspot Detection for Substation Operations and Maintenance  
**Supervisors**: Dr. Mujjuni, Dr. Mukasa  
**Deadline**: April 25, 2026  

### Technical Specifications

- **Voltage Sensor**: ZMPT101B
- **Current Sensor**: ACS712
- **Temperature Sensors**: DS18B20
- **Thermal Camera**: Resolution 32x24, ±2.5°C accuracy
- **Controller**: ESP32
- **Gateway**: Raspberry Pi 4
- **Protocol**: MQTT over WiFi
- **ML Model**: Isolation Forest (≥90% precision, ≤5% FPR)

## 📄 License

This project is part of academic coursework at Makerere University.

## 🤝 Support

For issues or questions:
1. Check the troubleshooting section above
2. Review MQTT message formats
3. Verify hardware connections
4. Check browser console for errors

---

**Note**: Make sure your ESP32 and Raspberry Pi are properly configured to publish data to the correct MQTT topics before expecting data in the dashboard.
