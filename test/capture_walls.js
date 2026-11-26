import { spawn } from 'child_process';
import fs from 'fs';

const edgePath = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const port = 9224;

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

    // 1. Collapse 2D side panels to see full laboratory panorama
    await send('Runtime.evaluate', {
      expression: `
        document.getElementById('btn-toggle-left-panel').click();
        document.getElementById('btn-toggle-right-panel').click();
      `
    });
    await wait(500);
    let shot = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync('test/view_bench_wide.png', Buffer.from(shot.data, 'base64'));
    console.log('Saved test/view_bench_wide.png');

    // 2. Teleport to Right Wall (Guided Learning & Quiz Board)
    await send('Runtime.evaluate', {
      expression: `window.app.navigation.teleportTo('rightWall');`
    });
    await wait(800);
    shot = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync('test/view_right_wall.png', Buffer.from(shot.data, 'base64'));
    console.log('Saved test/view_right_wall.png');

    // 3. Teleport to Left Wall (Physics Insights & Report Board)
    await send('Runtime.evaluate', {
      expression: `window.app.navigation.teleportTo('leftWall');`
    });
    await wait(800);
    shot = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync('test/view_left_wall.png', Buffer.from(shot.data, 'base64'));
    console.log('Saved test/view_left_wall.png');

    ws.close();
  } catch (err) {
    console.error('Test run failed:', err);
  } finally {
    edgeProcess.kill();
  }
}

run();
