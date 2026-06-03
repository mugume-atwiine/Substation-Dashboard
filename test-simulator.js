#!/usr/bin/env node
/**
 * Test Data Simulator for Digital Twin Dashboard v2.0
 * 
 * Simulates MQTT messages including:
 * - Sensor data (voltage, current, temperature)
 * - Anomaly alerts
 * - Breaker states
 * - Tap changer position
 * - Listens for remote control commands from dashboard
 * 
 * Usage:
 *   npm install mqtt
 *   node test-simulator.js
 */

const mqtt = require('mqtt');

const BROKER_URL = 'mqtt://localhost:1883';

const TOPICS = {
  // Publish topics
  voltage: 'substation/voltage',
  current: 'substation/current',
  temperature: 'substation/temperature',
  thermal: 'substation/thermal',
  anomaly: 'substation/anomaly',
  status: 'substation/status',
  breakerStatus: 'substation/breaker/status',
  tapStatus: 'substation/tap/status',
  
  // Subscribe topics (control commands from dashboard)
  breakerCmd: 'substation/control/breaker/+',
  tapCmd: 'substation/control/tap'
};

// Simulated substation state
const substationState = {
  voltage: 220,
  current: 5,
  temperature: 45,
  uptime: 0,
  breakers: {
    cb1: 'closed',
    cb2: 'closed',
    cb3: 'closed'
  },
  tapPosition: 3
};

let anomalyCounter = 0;

console.log('🚀 Digital Twin Test Simulator v2.0');
console.log(`📡 Connecting to MQTT broker: ${BROKER_URL}\n`);

const client = mqtt.connect(BROKER_URL);

client.on('connect', () => {
  console.log('✅ Connected to MQTT broker\n');
  
  // Subscribe to control command topics
  client.subscribe(TOPICS.breakerCmd, (err) => {
    if (!err) console.log('👂 Listening for breaker control commands');
  });
  
  client.subscribe(TOPICS.tapCmd, (err) => {
    if (!err) console.log('👂 Listening for tap changer commands\n');
  });
  
  console.log('📊 Starting data simulation...\n');
  
  startSensorSimulation();
  startAnomalySimulation();
  startStatusUpdates();
  startBreakerStatusUpdates();
});

client.on('error', (err) => {
  console.error('❌ MQTT Error:', err.message);
  process.exit(1);
});

// Handle incoming control commands from dashboard
client.on('message', (topic, message) => {
  try {
    const data = JSON.parse(message.toString());
    
    // Breaker control command: substation/control/breaker/cb1
    if (topic.startsWith('substation/control/breaker/')) {
      const breakerId = topic.split('/').pop();
      const action = data.action;
      
      console.log(`\n🎛️  RECEIVED: ${action.toUpperCase()} ${breakerId.toUpperCase()}`);
      
      // Update state based on command
      if (action === 'open') {
        substationState.breakers[breakerId] = 'open';
      } else if (action === 'close') {
        substationState.breakers[breakerId] = 'closed';
      } else if (action === 'trip') {
        substationState.breakers[breakerId] = 'tripped';
      } else if (action === 'reset') {
        substationState.breakers[breakerId] = 'closed';
      }
      
      console.log(`   New state: ${substationState.breakers[breakerId]}`);
      
      // Publish updated breaker status back to confirm
      setTimeout(() => {
        client.publish(TOPICS.breakerStatus, JSON.stringify(substationState.breakers));
        console.log(`   ✓ Confirmed via status topic\n`);
      }, 500);
    }
    
    // Tap changer command
    if (topic === TOPICS.tapCmd) {
      console.log(`\n🎛️  RECEIVED: Tap position change to ${data.position}`);
      substationState.tapPosition = data.position;
      
      setTimeout(() => {
        client.publish(TOPICS.tapStatus, JSON.stringify({ position: data.position }));
        console.log(`   ✓ Tap confirmed at position ${data.position}\n`);
      }, 500);
    }
  } catch (err) {
    console.error('Error processing control message:', err);
  }
});

// Simulate realistic sensor readings
function simulateSensorData() {
  const hour = new Date().getHours();
  const loadFactor = 0.5 + 0.5 * Math.sin((hour - 6) * Math.PI / 12);
  
  // Adjust readings based on breaker states
  let activeBreakers = Object.values(substationState.breakers).filter(s => s === 'closed').length;
  const breakerFactor = activeBreakers / 3;
  
  substationState.voltage = 220 + (Math.random() - 0.5) * 5;
  substationState.current = (5 * loadFactor * breakerFactor) + (Math.random() - 0.5) * 0.5;
  substationState.temperature = 45 + (loadFactor * 15 * breakerFactor) + (Math.random() - 0.5) * 2;
  
  // Adjust voltage based on tap position
  substationState.voltage *= (1 + (substationState.tapPosition - 3) * 0.025);
}

function startSensorSimulation() {
  setInterval(() => {
    simulateSensorData();
    
    client.publish(TOPICS.voltage, JSON.stringify({
      value: substationState.voltage,
      timestamp: Date.now()
    }));
    
    client.publish(TOPICS.current, JSON.stringify({
      value: substationState.current,
      timestamp: Date.now()
    }));
    
    client.publish(TOPICS.temperature, JSON.stringify({
      value: substationState.temperature,
      timestamp: Date.now()
    }));
    
    console.log(`📈 V: ${substationState.voltage.toFixed(2)}V | I: ${substationState.current.toFixed(2)}A | T: ${substationState.temperature.toFixed(1)}°C | Tap: ${substationState.tapPosition}`);
  }, 2000);
}

function startAnomalySimulation() {
  setInterval(() => {
    if (Math.random() < 0.15) {
      anomalyCounter++;
      
      const anomalyTypes = [
        {
          severity: 'warning',
          message: 'Temperature rising abnormally',
          temperature: 72 + Math.random() * 5,
          location: 'Transformer T1'
        },
        {
          severity: 'critical',
          message: 'Hotspot detected',
          temperature: 85 + Math.random() * 5,
          location: 'Circuit Breaker CB1'
        },
        {
          severity: 'warning',
          message: 'Current harmonic distortion',
          temperature: 68 + Math.random() * 3,
          location: 'Load Terminal'
        },
        {
          severity: 'critical',
          message: 'Thermal signature anomaly',
          temperature: 82 + Math.random() * 4,
          location: 'Inductive Load L2'
        }
      ];
      
      const anomaly = anomalyTypes[Math.floor(Math.random() * anomalyTypes.length)];
      
      client.publish(TOPICS.anomaly, JSON.stringify({
        detected: true,
        ...anomaly,
        timestamp: Date.now()
      }));
      
      console.log(`⚠️  ANOMALY #${anomalyCounter}: ${anomaly.message} @ ${anomaly.location}`);
    }
  }, 8000);
}

function startStatusUpdates() {
  setInterval(() => {
    substationState.uptime += 5;
    
    client.publish(TOPICS.status, JSON.stringify({
      uptime: substationState.uptime,
      esp32: 'online',
      rpi4: 'online',
      timestamp: Date.now()
    }));
  }, 5000);
}

function startBreakerStatusUpdates() {
  // Publish current breaker states every 10 seconds
  setInterval(() => {
    client.publish(TOPICS.breakerStatus, JSON.stringify(substationState.breakers));
    client.publish(TOPICS.tapStatus, JSON.stringify({ position: substationState.tapPosition }));
  }, 10000);
  
  // Initial publish
  setTimeout(() => {
    client.publish(TOPICS.breakerStatus, JSON.stringify(substationState.breakers));
    client.publish(TOPICS.tapStatus, JSON.stringify({ position: substationState.tapPosition }));
  }, 1000);
}

process.on('SIGINT', () => {
  console.log('\n🛑 Stopping simulator...');
  client.end();
  process.exit(0);
});

console.log('💡 Press Ctrl+C to stop the simulator');
console.log('💡 Use the Dashboard Control Panel to send commands\n');
