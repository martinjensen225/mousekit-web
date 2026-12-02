# Mousekit Web

Mousekit in Edge or Chrome through WebHID: nothing to install. Work in progress; the Windows app
([private repo](https://github.com/martinjensen225/mousekit)) is the reference.

## Status

**Phase 0: WebHID check** (`index.html`). Checks whether this browser can use WebHID and which HID channels it shows
for each of Mousekit's confirmed devices. It sends nothing to a device: it never opens one.

Use it: open the GitHub Pages address in Edge or Chrome, click **Pick devices…**, choose a device, repeat for each,
then **Copy results** and paste them where asked.

## Rules carried over from the app

- Only Mousekit's confirmed devices (exact VID:PID, `core/devices.js`) are offered by the browser's picker.
- Only commands with a source (a USB capture of the vendor's software, or proven in the app) are sent.
- Product pictures: drawings only; no vendor photos.

## Layout

Plain JavaScript modules, no build step. `core/` holds what all drivers share; drivers and UI follow in later phases.
