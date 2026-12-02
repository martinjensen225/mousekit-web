// Mousekit's confirmed devices (IDriver.Confirmed in the Windows app) and the HID channel each driver uses there.
// The browser's device picker only offers these exact VID:PIDs, so nothing else (e.g. the Epomaker TH87,
// 05AC:0250) is ever offered. Keep in sync with the app's drivers.
//
// Report lengths here are WITHOUT the report id byte (Windows' HIDP_CAPS lengths include it, hence 91 → 90).

const razerControl = {
  name: 'Razer control',
  windows: 'feature report 91 bytes (FeatureReportByteLength, incl. report id)',
  match: c => c.featureBytes.some(n => n === 90),
};
const razerEvents = {
  name: 'Razer events (DPI changes)',
  windows: 'usage 0001:0000, input report 16 bytes (incl. report id)',
  optional: true,
  match: c => c.usagePage === 0x0001 && c.usage === 0x0000 && c.inputBytes.some(n => n === 15),
};

export const DEVICES = [
  { vid: 0x1532, pid: 0x008F, name: 'Razer Naga Pro (cable)', channels: [razerControl, razerEvents] },
  { vid: 0x1532, pid: 0x0090, name: 'Razer Naga Pro (dongle)', channels: [razerControl, razerEvents] },
  { vid: 0x1532, pid: 0x00A7, name: 'Razer Naga V2 Pro (cable)', channels: [razerControl, razerEvents] },
  { vid: 0x1532, pid: 0x00A8, name: 'Razer Naga V2 Pro (dongle)', channels: [razerControl, razerEvents] },
  { vid: 0x1532, pid: 0x0096, name: 'Razer Naga X', channels: [razerControl, razerEvents] },
  { vid: 0x1532, pid: 0x00E8, name: 'Razer Naga V3 Pro (dongle)', channels: [razerControl, razerEvents] },
  { vid: 0x1532, pid: 0x007E, name: 'Razer Mouse Dock Chroma', channels: [razerControl] },
  {
    vid: 0x1532, pid: 0x0555, name: 'Razer BlackShark V2 Pro (dongle)', channels: [{
      name: 'Headset control', windows: 'usage FF00:0001 on interface 3',
      match: c => c.usagePage === 0xFF00 && c.usage === 0x0001,
    }],
  },
  ...[[0x1876, 'cable'], [0x1874, '2.4 GHz']].map(([pid, how]) => ({
    vid: 0x1038, pid, name: `SteelSeries Aerox 9 WOW (${how})`, channels: [{
      name: 'Mouse control', windows: 'interface 3, has an output report (usage page not recorded)',
      match: c => c.outputBytes.length > 0,
    }],
  })),
  ...[[0x0723, '1K receiver'], [0x072D, 'cable']].map(([pid, how]) => ({
    vid: 0x1915, pid, name: `Darmoshark M3 Pro (${how})`, channels: [{
      name: 'Mouse control', windows: 'usage page FF0A, output report ≥ 65 bytes (incl. report id)',
      match: c => c.usagePage === 0xFF0A && c.outputBytes.some(n => n >= 64),
    }],
  })),
  {
    vid: 0x046D, pid: 0x0B1C, name: 'Logitech ASTRO A50 (base station)', channels: [{
      name: 'Headset control', windows: 'usage FF32:0074',
      match: c => c.usagePage === 0xFF32 && c.usage === 0x0074,
    }],
  },
];

export const FILTERS = DEVICES.map(d => ({ vendorId: d.vid, productId: d.pid }));

export function findDevice(vid, pid) {
  return DEVICES.find(d => d.vid === vid && d.pid === pid) || null;
}

export const hex4 = n => n.toString(16).toUpperCase().padStart(4, '0');
