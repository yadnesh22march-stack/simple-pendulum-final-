import { spawn } from 'child_process';
import fs from 'fs';

const edgePath = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const port = 9225;

const edgeProcess = spawn(edgePath, [
  `--remote-debugging-port=${port}`,
  '--headless=new',
  '--ignore-certificate-errors',
  '--window-size=1920,1080',
  '--disable-gpu-sandbox',
  'about:blank'
]);

async function wait(ms) {
  return new Promise(r => setTimeout(r, ms));
}

async function getWsUrl() {
  for (let i = 0; i < 20; i++) {
    try {
      const res = await fetch(`http://127.0.0.1:${port}/json/new?https://localhost:5173/`, { method: 'PUT' });
      const data = await res.json();
      if (data && data.webSocketDebuggerUrl) return data.webSocketDebuggerUrl;
    } catch (e) {
      await wait(300);
    }
  }
  throw new Error('Could not get debug ws url');
}

async function run() {
  try {
    const wsUrl = await getWsUrl();
    const WS = globalThis.WebSocket;
    const ws = new WS(wsUrl);

    let id = 1;
    const callbacks = new Map();

    ws.onmessage = (event) => {
      const msg = JSON.parse(event.data);
      if (msg.id && callbacks.has(msg.id)) {
        callbacks.get(msg.id)(msg.result);
        callbacks.delete(msg.id);
      }
    };

    function send(method, params = {}) {
      return new Promise(resolve => {
        const msgId = id++;
        callbacks.set(msgId, resolve);
        ws.send(JSON.stringify({ id: msgId, method, params }));
      });
    }

    await new Promise(r => ws.onopen = r);
    await send('Runtime.enable');
    await send('Page.enable');

    console.log('Waiting for initial load...');
    await wait(4500);

    // 1. Teleport to Left Controls Kiosk
    await send('Runtime.evaluate', {
      expression: `window.app.navigation.teleportTo('leftKiosk');`
    });
    await wait(800);
    let shot = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync('test/view_left_kiosk.png', Buffer.from(shot.data, 'base64'));
    console.log('Saved test/view_left_kiosk.png');

    // 2. Teleport to Right Telemetry Kiosk
    await send('Runtime.evaluate', {
      expression: `window.app.navigation.teleportTo('rightKiosk');`
    });
    await wait(800);
    shot = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync('test/view_right_kiosk.png', Buffer.from(shot.data, 'base64'));
    console.log('Saved test/view_right_kiosk.png');

    // 3. Teleport to Overview
    await send('Runtime.evaluate', {
      expression: `window.app.navigation.teleportTo('overview');`
    });
    await wait(800);
    shot = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync('test/view_overview.png', Buffer.from(shot.data, 'base64'));
    console.log('Saved test/view_overview.png');

    ws.close();
  } catch (err) {
    console.error('Test run failed:', err);
  } finally {
    edgeProcess.kill();
  }
}

run();
