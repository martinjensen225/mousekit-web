// Phase 0b: can Web Bluetooth reach Razer's vendor GATT service (RazerBleMouse in the Windows app)?
// Connects and lists services and characteristics. Sends no command: no writes, no notifications started.
const RAZER_SERVICE = '52401523-f97c-7f90-0e7f-6c6f4e36db1c';
const RAZER_WRITE = '52401524-f97c-7f90-0e7f-6c6f4e36db1c';
const RAZER_NOTIFY = '52401525-f97c-7f90-0e7f-6c6f4e36db1c';

const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
const lines = ['Mousekit Web phase 0b (Bluetooth)'];
const say = (html, text) => { $('out').insertAdjacentHTML('beforeend', `<p>${html}</p>`); lines.push(text ?? html.replace(/<[^>]+>/g, '')); };
const yes = b => b ? '<span class="ok">yes</span>' : '<span class="bad">no</span>';

function browser() {
  const brands = navigator.userAgentData
    ? navigator.userAgentData.brands.filter(b => !/Not.?A.?Brand/i.test(b.brand)).map(b => `${b.brand} ${b.version}`).join(', ')
    : navigator.userAgent;
  const has = 'bluetooth' in navigator;
  const rows = [['Browser', esc(brands)], ['Web Bluetooth in this browser', yes(has)]];
  $('browser').innerHTML = rows.map(([k, v]) => `<tr><td>${k}</td><td>${v}</td></tr>`).join('');
  rows.forEach(([k, v]) => lines.push(`${k}: ${v.replace(/<[^>]+>/g, '')}`));
  return has;
}

async function availability() {
  try {
    const ok = await navigator.bluetooth.getAvailability();
    say(`Bluetooth adapter available: ${yes(ok)}`);
  } catch (e) { say(`Bluetooth adapter: ${esc(e.name)}: ${esc(e.message)}`); }
}

async function pick() {
  $('status').textContent = '';
  let device;
  try {
    // Razer mice may not advertise the vendor service, so the dialog lists all devices; the service is asked for
    // as optional so Chrome lets the page see it after the pick.
    device = await navigator.bluetooth.requestDevice({ acceptAllDevices: true, optionalServices: [RAZER_SERVICE] });
  } catch (e) {
    say(`<span class="bad">Pick: ${esc(e.name)}: ${esc(e.message)}</span>` +
      (e.name === 'SecurityError' || e.name === 'NotAllowedError' ? ' · probably turned off by policy on this PC.' : ''));
    return;
  }
  say(`Picked: <b>${esc(device.name || '(no name)')}</b>`);
  try {
    const server = await device.gatt.connect();
    say(`Connected: ${yes(server.connected)}`);
    let service;
    try {
      service = await server.getPrimaryService(RAZER_SERVICE);
      say(`Razer vendor service reachable: ${yes(true)}`);
    } catch (e) {
      say(`Razer vendor service reachable: ${yes(false)} (${esc(e.name)}: ${esc(e.message)})`);
    }
    if (service) {
      const chars = await service.getCharacteristics();
      for (const c of chars) {
        const p = c.properties;
        const props = ['read', 'write', 'writeWithoutResponse', 'notify', 'indicate'].filter(k => p[k]).join(', ');
        const role = c.uuid === RAZER_WRITE ? ' (requests)' : c.uuid === RAZER_NOTIFY ? ' (answers)' : '';
        say(`Characteristic <code>${c.uuid}</code>${role}: ${props || 'none'}`);
      }
      const has = u => chars.some(c => c.uuid === u);
      say(`Request and answer characteristics both present: ${yes(has(RAZER_WRITE) && has(RAZER_NOTIFY))}`);
    }
  } catch (e) {
    say(`<span class="bad">Connect: ${esc(e.name)}: ${esc(e.message)}</span>`);
  } finally {
    if (device.gatt.connected) device.gatt.disconnect();
  }
}

async function copy() {
  try { await navigator.clipboard.writeText(lines.join('\n')); $('status').textContent = 'Results copied.'; }
  catch { $('status').textContent = 'Copy failed; select the text on the page instead.'; }
}

$('copy').onclick = copy;
if (browser()) { $('pick').onclick = pick; availability(); } else $('pick').disabled = true;
