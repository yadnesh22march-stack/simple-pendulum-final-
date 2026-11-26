import { spawn } from 'child_process';
import http from 'http';
import fs from 'fs';

// Launch msedge headless with remote debugging port
const edgePath = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const port = 9223;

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
      if (data && data.webSocketDebuggerUrl) {
        return data.webSocketDebuggerUrl;
      }
    } catch (e) {
      await wait(300);
    }
  }
  throw new Error('Could not get debug ws url');
}

async function run() {
  try {
    const wsUrl = await getWsUrl();
    const WebSocketModule = await import('ws').catch(() => null);
    
    // If ws is not available, we can use built-in WebSocket in Node 22
    const WS = globalThis.WebSocket || WebSocketModule.default;
    const ws = new WS(wsUrl);

    let id = 1;
    const callbacks = new Map();
    const consoleLogs = [];

    ws.onmessage = (event) => {
      const msg = JSON.parse(event.data);
      if (msg.method === 'Runtime.consoleAPICalled') {
        const text = msg.params.args.map(a => a.value || JSON.stringify(a)).join(' ');
        consoleLogs.push(`[${msg.params.type}] ${text}`);
      } else if (msg.method === 'Runtime.exceptionThrown') {
        consoleLogs.push(`[EXCEPTION] ${JSON.stringify(msg.params.exceptionDetails)}`);
      }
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

    console.log('Navigated to page, waiting for 3D load...');
    await wait(4500);

    // Evaluate in page: check window.app and errors
    const evalRes = await send('Runtime.evaluate', {
      expression: `({
        hasApp: !!window.app,
        sceneChildren: window.app ? window.app.sceneManager.scene.children.length : 0,
        meshCount: window.app ? window.app.sceneManager.scene.children.filter(c => c.isMesh || c.isGroup).length : 0,
        timerWatchFound: !!(window.app && window.app.ui3d && window.app.ui3d.timerReadoutMesh),
        timerButtonsCount: window.app && window.app.ui3d && window.app.ui3d.timerButtons ? window.app.ui3d.timerButtons.length : 0
      })`,
      returnByValue: true
    });
    console.log('Page Evaluation Result:', evalRes.result?.value);

    // Capture screenshot
    const shot = await send('Page.captureScreenshot', { format: 'png' });
    if (shot && shot.data) {
      fs.writeFileSync('test/render_check_v2.png', Buffer.from(shot.data, 'base64'));
      console.log('Saved screenshot to test/render_check_v2.png');
    }

    console.log('Console Logs count:', consoleLogs.length);
    consoleLogs.slice(-15).forEach(l => console.log('  ', l));

    ws.close();
  } catch (err) {
    console.error('Test run failed:', err);
  } finally {
    edgeProcess.kill();
  }
}

run();
