/**
 * Device Simulator Server — Phase 3.6 enhanced
 * 6 groups × 3 devices = 18 ports with seq tracking, video-frame, sensor-data
 * Usage: node server.js
 * History: /opt/wg-demo/history/{group}-{device}.jsonl
 */
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

// ---- Seq tracking per device ----
const seqMap = {}; // key: "group-port-device" -> number
function nextSeq(group, device) { const k = `${group}-${device}`; if (!seqMap[k]) seqMap[k] = 0; seqMap[k]++; return seqMap[k]; }
function getSeq(group, device) { const k = `${group}-${device}`; return seqMap[k] || 0; }

// ---- History logging ----
const historyDir = process.env.HISTORY_DIR || path.join(__dirname, 'history');
if (!fs.existsSync(historyDir)) fs.mkdirSync(historyDir, { recursive: true });
function logHistory(group, device, entry) {
  const file = path.join(historyDir, `${group}-${device}.jsonl`);
  fs.appendFileSync(file, JSON.stringify(entry) + '\n', 'utf-8');
}
function readHistoryAfter(group, device, afterSeq) {
  const file = path.join(historyDir, `${group}-${device}.jsonl`);
  if (!fs.existsSync(file)) return [];
  const lines = fs.readFileSync(file, 'utf-8').trim().split('\n').filter(Boolean);
  return lines.map(l => { try { return JSON.parse(l); } catch (_) { return null; } }).filter(e => e && e.seq > afterSeq);
}
function historySummary(group, device) {
  const file = path.join(historyDir, `${group}-${device}.jsonl`);
  if (!fs.existsSync(file)) return { group, device, latestSeq: 0, totalRecords: 0, firstSeq: 0, lastSeq: 0 };
  const lines = fs.readFileSync(file, 'utf-8').trim().split('\n').filter(Boolean);
  const records = lines.map(l => { try { return JSON.parse(l); } catch (_) { return null; } }).filter(Boolean);
  return { group, device, latestSeq: getSeq(group,device), totalRecords: records.length, firstSeq: records[0]?.seq||0, lastSeq: records[records.length-1]?.seq||0 };
}

// ---- Response helpers ----
const JSON_HEADER = { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' };
function json(res, code, data) { res.writeHead(code, JSON_HEADER); res.end(JSON.stringify(data)); }
function respond404(res) { json(res, 404, { error: 'not found' }); }

// ---- Base device factory ----
function baseInfo(group, device, type, extra) {
  const seq = nextSeq(group, device);
  const ts = new Date().toISOString();
  const payload = JSON.stringify({ group, device, type, seq, ts, ...extra });
  const entry = { success: true, group, device, type, seq, timestamp: ts, payloadHash: crypto.createHash('md5').update(payload).digest('hex'), ...extra };
  logHistory(group, device, entry);
  return entry;
}

// ---- Camera handler ----
function makeCameraHandler(group) {
  const gid = `group-${group}`; const dev = 'camera';
  const basePort = 18000 + (group - 1) * 1000;
  return function handle(req, res) {
    const url = new URL(req.url, 'http://localhost');
    const p = url.pathname;
    try {
      if (p === '/status' || p === '/') {
        json(res, 200, { success: true, group: gid, device: dev, status: 'online', stream: 'ok', seq: getSeq(gid,dev), mode: 'wireguard-real', timestamp: new Date().toISOString() });
      } else if (p === '/video-frame') {
        const seq = nextSeq(gid, dev);
        json(res, 200, baseInfo(gid, dev, 'camera', { stream: 'ok', frameId: `${gid}-camera-${seq}`, bytes: 1024 + Math.floor(Math.random() * 3072), codec: 'mock-h264' }));
      } else if (p === '/stream') {
        json(res, 200, baseInfo(gid, dev, 'camera', { stream: 'ok', bitrate: '2048kbps', codec: 'h264', quality: 'high' }));
      } else if (p === '/transfer') {
        const seq = nextSeq(gid, dev);
        json(res, 200, baseInfo(gid, dev, 'camera', { transfer: 'ok', bytes: 512 + Math.floor(Math.random() * 1024), frameId: `${gid}-camera-${seq}` }));
      } else if (p === '/latest') {
        json(res, 200, { success: true, group: gid, device: dev, latestSeq: getSeq(gid, dev) });
      } else if (p === '/sync') {
        const after = parseInt(url.searchParams.get('afterSeq') || '0');
        json(res, 200, { success: true, group: gid, device: dev, afterSeq: after, records: readHistoryAfter(gid, dev, after), count: readHistoryAfter(gid, dev, after).length });
      } else if (p === '/history-summary') {
        json(res, 200, historySummary(gid, dev));
      } else { respond404(res); }
    } catch (e) { json(res, 500, { error: e.message }); }
  };
}

// ---- Sensor handler ----
function makeSensorHandler(group) {
  const gid = `group-${group}`; const dev = 'sensor';
  return function handle(req, res) {
    const url = new URL(req.url, 'http://localhost');
    const p = url.pathname;
    try {
      if (p === '/status' || p === '/') {
        json(res, 200, { success: true, group: gid, device: dev, status: 'online', temperature: 24 + Math.random() * 8, humidity: 40 + Math.random() * 30, seq: getSeq(gid,dev), mode: 'wireguard-real', timestamp: new Date().toISOString() });
      } else if (p === '/sensor-data') {
        const temp = +(24 + Math.random() * 8).toFixed(1);
        const hum = Math.floor(40 + Math.random() * 30);
        json(res, 200, baseInfo(gid, dev, 'sensor', { temperature: temp, humidity: hum, value: { temp, humidity: hum, pressure: 1013 + Math.floor(Math.random() * 10) } }));
      } else if (p === '/data') {
        json(res, 200, baseInfo(gid, dev, 'sensor', { data: 'ok', samples: Math.floor(Math.random() * 100) }));
      } else if (p === '/collect') {
        json(res, 200, baseInfo(gid, dev, 'sensor', { collect: 'ok', interval: '5s' }));
      } else if (p === '/transfer') {
        json(res, 200, baseInfo(gid, dev, 'sensor', { transfer: 'ok', bytes: 256 + Math.floor(Math.random() * 512) }));
      } else if (p === '/latest') {
        json(res, 200, { success: true, group: gid, device: dev, latestSeq: getSeq(gid, dev) });
      } else if (p === '/sync') {
        const after = parseInt(url.searchParams.get('afterSeq') || '0');
        json(res, 200, { success: true, group: gid, device: dev, afterSeq: after, records: readHistoryAfter(gid, dev, after), count: readHistoryAfter(gid, dev, after).length });
      } else if (p === '/history-summary') {
        json(res, 200, historySummary(gid, dev));
      } else { respond404(res); }
    } catch (e) { json(res, 500, { error: e.message }); }
  };
}

// ---- Controller handler ----
function makeControllerHandler(group) {
  const gid = `group-${group}`; const dev = 'controller';
  return function handle(req, res) {
    const url = new URL(req.url, 'http://localhost');
    const p = url.pathname;
    try {
      if (p === '/status' || p === '/') {
        json(res, 200, { success: true, group: gid, device: dev, status: 'online', uptime: Math.floor(Math.random()*10000), cpu: Math.floor(Math.random()*40)+'%', mem: Math.floor(Math.random()*50+20)+'%', seq: getSeq(gid,dev), mode: 'wireguard-real', timestamp: new Date().toISOString() });
      } else if (p === '/control') {
        const cmd = url.searchParams.get('cmd') || 'query_status';
        nextSeq(gid, dev);
        const responses = {
          query_status: { success: true, executed: true, command: cmd, group: gid, device: dev, status: 'online', cpu: '12%', mem: '45%' },
          start_camera: { success: true, executed: true, command: cmd, group: gid, device: dev, action: 'start_camera', result: 'started', timestamp: new Date().toISOString() },
          stop_camera: { success: true, executed: true, command: cmd, group: gid, device: dev, action: 'stop_camera', result: 'stopped', timestamp: new Date().toISOString() }
        };
        json(res, 200, responses[cmd] || { success: true, executed: true, command: cmd, result: 'ok', timestamp: new Date().toISOString() });
      } else if (p === '/transfer') {
        json(res, 200, baseInfo(gid, dev, 'controller', { transfer: 'ok', bytes: 128 + Math.floor(Math.random() * 256) }));
      } else if (p === '/latest') {
        json(res, 200, { success: true, group: gid, device: dev, latestSeq: getSeq(gid, dev) });
      } else if (p === '/sync') {
        const after = parseInt(url.searchParams.get('afterSeq') || '0');
        json(res, 200, { success: true, group: gid, device: dev, afterSeq: after, records: readHistoryAfter(gid, dev, after), count: readHistoryAfter(gid, dev, after).length });
      } else if (p === '/history-summary') {
        json(res, 200, historySummary(gid, dev));
      } else { respond404(res); }
    } catch (e) { json(res, 500, { error: e.message }); }
  };
}

// ---- Build all 18 servers ----
const servers = [];
for (let g = 1; g <= 6; g++) {
  servers.push({ port: 18000 + (g-1)*1000 + 81, name: `group${g}-camera`, group: `group-${g}`, handle: makeCameraHandler(g) });
  servers.push({ port: 18000 + (g-1)*1000 + 82, name: `group${g}-sensor`, group: `group-${g}`, handle: makeSensorHandler(g) });
  servers.push({ port: 18000 + (g-1)*1000 + 83, name: `group${g}-controller`, group: `group-${g}`, handle: makeControllerHandler(g) });
}

const allPorts = servers.map(s => s.port);

// ---- PID file ----
const pidDir = process.env.PID_DIR || path.join(__dirname, '..', '..', '..', '..', '02-demo-data', 'outputs', 'network');
if (!fs.existsSync(pidDir)) fs.mkdirSync(pidDir, { recursive: true });
const pidFile = path.join(pidDir, 'device-sim-pids.json');
fs.writeFileSync(pidFile, JSON.stringify({ pids: [], ports: allPorts, startedAt: new Date().toISOString() }, null, 2), 'utf-8');

// ---- Start ----
let started = 0, failed = 0;
servers.forEach((s) => {
  const server = http.createServer((req, res) => s.handle(req, res));
  server.on('error', (e) => {
    if (e.code === 'EADDRINUSE') { console.error('Port ' + s.port + ' already in use'); failed++; }
    else { console.error(s.name + ' error: ' + e.message); failed++; }
  });
  server.listen(s.port, '0.0.0.0', () => {
    console.log(s.name + ' listening on 0.0.0.0:' + s.port);
    started++;
    try {
      const data = JSON.parse(fs.readFileSync(pidFile, 'utf-8'));
      data.pids.push({ port: s.port, name: s.name, pid: process.pid });
      fs.writeFileSync(pidFile, JSON.stringify(data, null, 2), 'utf-8');
    } catch (_) {}
    if (started + failed === servers.length) {
      console.log(started + ' simulators running, ' + failed + ' failed. PID file: ' + pidFile);
    }
  });
});

process.on('SIGINT', () => { try { fs.unlinkSync(pidFile); } catch (_) {} process.exit(0); });
