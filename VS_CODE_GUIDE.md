# 🚀 Quick Start Guide for VS Code

## Step-by-Step Setup (5 minutes)

### 1. Open the Project in VS Code

```bash
cd digital-twin-dashboard
code .
```

### 2. Open Integrated Terminal

Press **`Ctrl+`** (backtick) to open the terminal inside VS Code

### 3. Install Dependencies

In the terminal, run:
```bash
npm install
```

Wait for installation to complete (~1-2 minutes)

### 4. Configure Your MQTT Broker

**Option A: Using Raspberry Pi**

1. Find your Raspberry Pi's IP address (on RPi, run: `hostname -I`)
2. Open `src/App.jsx` in VS Code
3. Go to line 13, change:
   ```javascript
   const MQTT_BROKER = 'ws://192.168.1.100:9001'  // Your RPi IP here
   ```

**Option B: Testing Locally (without hardware)**

1. Keep the default: `const MQTT_BROKER = 'ws://localhost:9001'`
2. Install Mosquitto on your laptop:
   - **Windows**: Download from [mosquitto.org](https://mosquitto.org/download/)
   - **Mac**: `brew install mosquitto`
   - **Linux**: `sudo apt install mosquitto`

### 5. Start the Dashboard

In the terminal, run:
```bash
npm run dev
```

You should see:
```
  ➜  Local:   http://localhost:3000/
```

Press **`Ctrl+Click`** on the URL to open in browser

### 6. Test with Simulated Data (Optional)

**Terminal 1** (already running): Dashboard
**Terminal 2** (click the + icon in terminal): Test simulator

```bash
node test-simulator.js
```

You should see simulated sensor data publishing!

## 🎯 VS Code Tips

### Recommended Extensions

Install these for better experience:

1. **ES7+ React/Redux/React-Native snippets** - React shortcuts
2. **ESLint** - Code quality
3. **Prettier** - Code formatting
4. **Error Lens** - Inline error display

Install via: `Ctrl+Shift+X` → Search → Install

### Useful Shortcuts

| Action | Shortcut |
|--------|----------|
| Open terminal | `Ctrl+`` |
| New terminal | `Ctrl+Shift+`` |
| Command palette | `Ctrl+Shift+P` |
| Find file | `Ctrl+P` |
| Format document | `Shift+Alt+F` |
| Save all | `Ctrl+K S` |
| Split editor | `Ctrl+\` |

### Multi-Terminal Setup

1. **Terminal 1**: Dashboard server (`npm run dev`)
2. **Terminal 2**: Test simulator (`node test-simulator.js`)
3. **Terminal 3**: MQTT monitor (`mosquitto_sub -t "substation/#" -v`)

Switch between terminals: Click their names in the terminal panel

## 🔥 Common Issues

### Port 3000 already in use

```bash
# Kill the process using port 3000
npx kill-port 3000

# Or use a different port
npm run dev -- --port 3001
```

### Module not found errors

```bash
# Clear cache and reinstall
rm -rf node_modules package-lock.json
npm install
```

### Dashboard won't connect to MQTT

1. Check Mosquitto is running:
   ```bash
   # On RPi or local machine
   sudo systemctl status mosquitto
   ```

2. Test WebSocket port:
   - Open browser console (F12)
   - Check for WebSocket errors
   - Verify port 9001 is open on firewall

3. Check IP address is correct in `src/App.jsx`

## 📱 Development Workflow

### Making Changes

1. Edit any file in `src/`
2. Save (`Ctrl+S`)
3. Dashboard auto-reloads in browser ✨

### View Live Data

1. Keep dashboard open in browser
2. Publish MQTT messages (from ESP32 or simulator)
3. Watch real-time updates

### Debug Issues

1. Open browser DevTools (`F12`)
2. Check Console tab for errors
3. Check Network tab for WebSocket connection

## 🎨 Customize the Dashboard

### Change Colors

Open `src/styles/App.css`, edit CSS variables:

```css
:root {
  --color-voltage: #00d4ff;      /* Change voltage color */
  --color-current: #ff00ff;      /* Change current color */
  --color-temperature: #ffaa00;  /* Change temp color */
}
```

### Adjust Thresholds

Open `src/App.jsx`, find sensor cards, edit:

```javascript
<SensorCard
  threshold={{ warning: 240, critical: 250 }}  // Your values
  nominal={220}  // Your nominal value
/>
```

### Change Update Rate

In `src/App.jsx`:
- Line 87: MQTT message frequency (controlled by ESP32)
- Line 117: Historical data interval

## 🚀 Production Build

When ready to deploy:

```bash
npm run build
```

Creates optimized files in `dist/` folder.

Deploy to:
- GitHub Pages
- Netlify
- Vercel
- Any static hosting

## 📊 Monitoring During Development

### VS Code Built-in Tools

1. **Problems Panel**: `Ctrl+Shift+M` - Shows errors/warnings
2. **Output Panel**: `Ctrl+Shift+U` - Build logs
3. **Debug Console**: `Ctrl+Shift+Y` - Runtime logs

### Browser DevTools

- **Console**: JavaScript errors and logs
- **Network**: MQTT WebSocket connection status
- **Application → Storage**: Check local storage (if used)

## 💡 Pro Tips

1. **Hot Reload**: Dashboard updates automatically when you save
2. **Component Isolation**: Edit one component at a time to see changes
3. **Console Logging**: Add `console.log()` to debug data flow
4. **MQTT Explorer**: Download MQTT Explorer app to monitor all messages
5. **Browser Extensions**: React DevTools for component inspection

## 🆘 Getting Help

If stuck:

1. Check terminal for error messages
2. Check browser console (F12)
3. Verify MQTT connection status in dashboard header
4. Review README.md troubleshooting section
5. Test with simulator to isolate hardware issues

---

**Happy Coding! 🎓**

Your dashboard should now be running at http://localhost:3000
