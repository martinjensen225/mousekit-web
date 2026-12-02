// Phase 0: is WebHID usable in this browser, and which HID channels does it show for each confirmed device?
// Sends nothing to any device: no open(), no reports. Only requestDevice()/getDevices() and the collection list.
import { FILTERS, findDevice, hex4 } from './core/devices.js';

const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
const results = new Map();   // "VID:PID" -> text lines for "Copy results"
const browserLines = [];

// ---- Browser -------------------------------------------------------------------------------------------------

function browserInfo() {
  const rows = [];
  const brands = navigator.userAgentData
    ? navigator.userAgentData.brands.filter(b => !/Not.?A.?Brand/i.test(b.brand)).map(b => `${b.brand} ${b.version}`).join(', ')
    : navigator.userAgent;
  rows.push(['Browser', esc(brands)]);
  rows.push(['Secure page (https)', window.isSecureContext ? '<span class="ok">yes</span>' : '<span class="bad">no</span>']);

  const hasHid = 'hid' in navigator;
  rows.push(['WebHID in this browser', hasHid ? '<span class="ok">yes</span>'
    : '<span class="bad">no</span> (needs Chrome or Edge 89+ on an https page)']);

  let policy = 'unknown';
  try {
    if (document.permissionsPolicy) policy = document.permissionsPolicy.allowsFeature('hid') ? 'allowed' : 'blocked';
    else if (document.featurePolicy) policy = document.featurePolicy.allowsFeature('hid') ? 'allowed' : 'blocked';
  } catch { /* not supported */ }
  rows.push(['Page policy for HID', policy === 'blocked' ? '<span class="bad">blocked</span>' : esc(policy)]);
  rows.push(['IT policy', 'shown when you pick a device (an error there usually means WebHID is turned off by IT)']);

  $('browser').innerHTML = rows.map(([k, v]) => `<tr><td>${k}</td><td>${v}</td></tr>`).join('');
  rows.forEach(([k, v]) => browserLines.push(`${k}: ${v.replace(/<[^>]+>/g, '')}`));
  return hasHid;
}

// ---- Collections ---------------------------------------------------------------------------------------------

function reportBytes(report) {
  let bits = 0;
  for (const item of report.items || []) bits += (item.reportSize || 0) * (item.reportCount || 0);
  return Math.ceil(bits / 8);
}

// Flattens nested collections; each entry lists its report lengths in bytes (without the report id).
function flatten(collections, depth = 0, out = []) {
  for (const c of collections || []) {
    const map = list => (list || []).map(reportBytes);
    const ids = [...(c.inputReports || []), ...(c.outputReports || []), ...(c.featureReports || [])].map(r => r.reportId);
    out.push({
      depth, usagePage: c.usagePage, usage: c.usage,
      inputBytes: map(c.inputReports), outputBytes: map(c.outputReports), featureBytes: map(c.featureReports),
      reportIds: [...new Set(ids)],
    });
    flatten(c.children, depth + 1, out);
  }
  return out;
}

const list = a => a.length ? a.join(', ') : '–';

// One USB device can show up as several HIDDevice objects (one per HID interface), so they're grouped by VID:PID
// and the channel check looks at all of them.
const groups = new Map();   // "VID:PID" -> Set<HIDDevice>

function showDevice(dev) {
  const key = `${hex4(dev.vendorId)}:${hex4(dev.productId)}`;
  if (!groups.has(key)) groups.set(key, new Set());
  groups.get(key).add(dev);
  const devs = [...groups.get(key)];
  const known = findDevice(dev.vendorId, dev.productId);
  const title = known ? known.name : dev.productName;
  const lines = [`${title} (${key}), browser name "${dev.productName}", ${devs.length} HID interface(s) shown`];
  const all = [];

  let html = `<div class="device"><h3>${esc(title)} <span class="muted">${key}</span></h3>`;
  devs.forEach((d, i) => {
    const cols = flatten(d.collections);
    all.push(...cols);
    html += `<p class="muted">Interface ${i + 1} of ${devs.length} shown by the browser</p>`;
    lines.push(`  interface ${i + 1}:`);
    if (!cols.length) {
      html += '<p class="warn">No usable HID channel (only mouse/keyboard channels, which browsers block).</p>';
      lines.push('    no usable channels');
      return;
    }
    html += '<table><tr><th>Usage page:usage</th><th>Report ids</th><th>Input bytes</th><th>Output bytes</th><th>Feature bytes</th></tr>';
    for (const c of cols) {
      const u = `${'&nbsp;&nbsp;'.repeat(c.depth)}${hex4(c.usagePage)}:${hex4(c.usage)}`;
      html += `<tr><td><code>${u}</code></td><td>${list(c.reportIds)}</td><td>${list(c.inputBytes)}</td>` +
        `<td>${list(c.outputBytes)}</td><td>${list(c.featureBytes)}</td></tr>`;
      lines.push(`    ${hex4(c.usagePage)}:${hex4(c.usage)} ids ${list(c.reportIds)} in ${list(c.inputBytes)} ` +
        `out ${list(c.outputBytes)} feat ${list(c.featureBytes)}`);
    }
    html += '</table>';
  });

  if (known) {
    html += '<table>';
    for (const ch of known.channels) {
      const ok = all.some(ch.match);
      const verdict = ok ? '<span class="ok">reachable</span>'
        : ch.optional ? '<span class="muted">not seen (optional)</span>' : '<span class="bad">not reachable</span>';
      html += `<tr><td>${esc(ch.name)}</td><td>${verdict} <span class="muted">· app uses ${esc(ch.windows)}</span></td></tr>`;
      lines.push(`  ${ch.name}: ${ok ? 'reachable' : ch.optional ? 'not seen (optional)' : 'NOT reachable'}`);
    }
    html += '</table>';
    if (known.channels.some(ch => !ch.optional && !all.some(ch.match))) {
      html += '<p class="warn">The browser didn\'t hand over this channel. Open <code>chrome://device-log</code> in a new ' +
        'tab and copy the lines that mention this device: they show what the browser saw.</p>';
    }
  }
  html += '</div>';
  results.set(key, { html, lines });
  render();
}

function render() {
  $('devices').innerHTML = [...results.values()].map(r => r.html).join('');
}

// ---- Buttons -------------------------------------------------------------------------------------------------

async function pick() {
  $('status').textContent = '';
  try {
    const picked = await navigator.hid.requestDevice({ filters: FILTERS });
    if (!picked.length) { $('status').textContent = 'Nothing picked.'; return; }
    picked.forEach(showDevice);
  } catch (e) {
    $('status').innerHTML = `<span class="bad">${esc(e.name)}: ${esc(e.message)}</span> ` +
      (e.name === 'SecurityError' || e.name === 'NotAllowedError'
        ? '· WebHID is probably turned off by policy on this PC.' : '');
    browserLines.push(`Pick devices: ${e.name}: ${e.message}`);
  }
}

async function copy() {
  const text = ['Mousekit Web phase 0', ...browserLines, '', ...[...results.values()].flatMap(r => r.lines)].join('\n');
  try {
    await navigator.clipboard.writeText(text);
    $('status').textContent = 'Results copied.';
  } catch {
    $('status').textContent = 'Copy failed; select the text on the page instead.';
  }
}

async function forget() {
  const devs = await navigator.hid.getDevices();
  for (const d of devs) if (d.forget) await d.forget();
  results.clear();
  groups.clear();
  render();
  $('status').textContent = `Forgot ${devs.length} device(s).`;
}

if (browserInfo()) {
  $('pick').onclick = pick;
  $('copy').onclick = copy;
  $('forget').onclick = forget;
  // Devices allowed earlier come back without the dialog.
  navigator.hid.getDevices().then(devs => devs.filter(d => findDevice(d.vendorId, d.productId)).forEach(showDevice));
} else {
  for (const id of ['pick', 'forget']) $(id).disabled = true;
  $('copy').onclick = copy;
}
