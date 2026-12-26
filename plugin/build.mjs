import esbuild from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';

fs.mkdirSync('dist', { recursive: true });

// UI bundle → inline into ui.html
const ui = await esbuild.build({
  entryPoints: ['src/app.js'], bundle: true, format: 'iife', minify: false,
  target: 'es2022', write: false,
});
const css = `
:root{color-scheme:dark}html[data-theme=light]{color-scheme:light}
body{margin:0;padding:14px;font:13px/1.55 "Segoe UI","Microsoft YaHei",sans-serif;background:#0f1115;color:#d8dce5}
html[data-theme=light] body{background:#f5f6f8;color:#22262e}
h2{font-size:12px;margin:0 0 8px;color:#8a93a6;font-weight:600}
html[data-theme=light] h2{color:#5b6472}
.sub{color:#8a93a6;font-size:12px}
.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px;margin-bottom:12px}
.card,.sec{background:#171a21;border:1px solid #252a35;border-radius:10px;padding:12px 14px;margin-bottom:12px}
html[data-theme=light] .card,html[data-theme=light] .sec{background:#fff;border-color:#e2e5ea}
.kpi{font-size:20px;font-weight:700}.kpi small{font-size:11px;color:#8a93a6;font-weight:400}
.tag{display:inline-block;padding:0 7px;border-radius:20px;font-size:10px;border:1px solid #252a35;color:#8a93a6}
.tag.ok{color:#3fb27f;border-color:#2a4a3a}
table{width:100%;border-collapse:collapse;font-size:12px}
th,td{padding:6px 8px;border-bottom:1px solid #252a35;text-align:left;white-space:nowrap;vertical-align:middle}
th{color:#8a93a6;font-weight:600;font-size:11px}
tr:last-child td{border-bottom:none}
button,select,input{background:#1d222c;color:#d8dce5;border:1px solid #252a35;border-radius:7px;padding:5px 10px;font-size:12px;cursor:pointer}
html[data-theme=light] button,html[data-theme=light] select,html[data-theme=light] input{background:#f2f3f6;color:#22262e;border-color:#d5d9e0}
button:hover{border-color:#4c8dff}
button.primary{background:#4c8dff;border-color:#4c8dff;color:#fff;font-weight:600}
.row{display:flex;gap:8px;align-items:center;flex-wrap:wrap}
.mono{font-family:Consolas,monospace}.dim{color:#8a93a6}
.sw{position:relative;width:34px;height:19px;display:inline-block}
.sw input{opacity:0;width:0;height:0}
.sl{position:absolute;inset:0;background:#333a48;border-radius:20px;transition:.15s;cursor:pointer}
.sl:before{content:"";position:absolute;width:13px;height:13px;left:3px;top:3px;background:#aab;border-radius:50%;transition:.15s}
input:checked+.sl{background:#3fb27f}input:checked+.sl:before{transform:translateX(15px);background:#fff}
#toast{position:fixed;bottom:14px;right:14px;background:#1d222c;border:1px solid #4c8dff;padding:8px 14px;border-radius:8px;display:none;font-size:12px}
`;
const html = `<!DOCTYPE html><html lang="zh-CN" data-theme="dark"><head><meta charset="utf-8"><style>${css}</style></head><body><div id="root"></div><div id="toast"></div><script>${ui.outputFiles[0].text}<\/script></body></html>`;
fs.writeFileSync('dist/ui.html', html);

// Server bundle (self-contained)
await esbuild.build({
  entryPoints: ['src/server.mjs'], bundle: true, format: 'esm', platform: 'node',
  target: 'node18', outfile: 'dist/server.mjs',
});
console.log('built:', fs.statSync('dist/ui.html').size, 'ui.html |', fs.statSync('dist/server.mjs').size, 'server.mjs');
