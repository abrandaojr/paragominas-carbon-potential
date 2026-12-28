// Runs the real browser worker in Node on a list of polygon sets, then on the municipal boundary.
const fs = require('fs'), path = require('path'), vm = require('vm'), zlib = require('zlib');
const dist = path.join(__dirname, '../outputs/site/dist'), out = [];
const meta = JSON.parse(fs.readFileSync(dist + '/data/pilot.json')), cases = JSON.parse(fs.readFileSync(process.argv[2]));
const g = { console, Uint8Array, Array, Math, Infinity, Set, Promise, Error, Object, postMessage: x => out.push(x), fetch: async u => { const b = zlib.gunzipSync(fs.readFileSync(dist + '/' + u)); return { ok: true, arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.length) }; } };
g.self = g; g.globalThis = g; g.importScripts = f => vm.runInContext(fs.readFileSync(dist + '/' + f, 'utf8'), g);
vm.createContext(g); vm.runInContext(fs.readFileSync(dist + '/worker.js', 'utf8'), g);
(async () => {
  const b = meta.boundary.geometry; await g.onmessage({ data: { type: 'init', meta } });
  for (const polygons of [...cases, b.type === 'Polygon' ? [b.coordinates] : b.coordinates]) await g.onmessage({ data: { type: 'analyze', request: 1, polygons, cellSize: 167 } });
  const bad = out.find(x => x.type === 'error'); if (bad) throw Error(bad.message);
  process.stdout.write(JSON.stringify(out.filter(x => x.type === 'analysis').map(x => x.stats)));
})().catch(e => { console.error(e); process.exit(1); });
