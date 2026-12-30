// Takes the README's screenshots of the Magnolia Proxy panel, from dev/simulator.html
// and its mock data, with Home Assistant's dark theme, into docs/screenshots/.
// Run from the repository root: node scripts/readme_screenshots.mjs   (needs Playwright with Chromium)
// OUT=<dir> saves elsewhere; ONLY=<name>,<name> takes only those (names in SHOTS below).
import { createServer } from "node:http";
import { readFile, mkdir } from "node:fs/promises";
import { createRequire } from "node:module";
import { extname, join, normalize } from "node:path";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const ROOT = new URL("..", import.meta.url).pathname;
const OUT = process.env.OUT || join(ROOT, "docs/screenshots");
const ONLY = process.env.ONLY ? process.env.ONLY.split(",") : null;
const want = name => !ONLY || ONLY.includes(name);
await mkdir(OUT, { recursive:true });

// A small static server for the repository, so the simulator can load the panel.
const TYPES = { ".html":"text/html", ".js":"text/javascript", ".css":"text/css", ".json":"application/json" };
const server = createServer(async (req, res) => {
  const path = normalize(join(ROOT, decodeURIComponent(new URL(req.url, "http://x").pathname)));
  if (!path.startsWith(ROOT)) { res.writeHead(403).end(); return; }
  try { const body = await readFile(path); res.writeHead(200, { "content-type":TYPES[extname(path)] || "application/octet-stream" }).end(body); }
  catch { res.writeHead(404).end(); }
});
await new Promise(r => server.listen(0, "127.0.0.1", r));
const BASE = `http://127.0.0.1:${server.address().port}/dev/simulator.html`;

const browser = await chromium.launch();

// A fresh panel with the mock data, the simulator's bar hidden.
async function panel(width = 1280, height = 800) {
  const p = await browser.newPage({ viewport:{ width, height }, deviceScaleFactor:2, colorScheme:"dark" });
  await p.goto(BASE);
  await p.addStyleTag({ content:"#sim-bar{display:none!important}" });
  await p.locator("magnolia-proxy-panel .dev").first().waitFor();
  await p.waitForTimeout(300);
  return p;
}
const act = (p, a, id) => p.locator(`magnolia-proxy-panel [data-act="${a}"]${id ? `[data-id="${id}"]` : ""}`).first().click();
const device = (p, name) => p.locator("magnolia-proxy-panel .dev", { hasText:name }).first().click();
const settle = p => p.waitForTimeout(450);

async function save(p, name) {
  await settle(p);
  await p.screenshot({ path:`${OUT}/${name}.png`, animations:"disabled" });
  console.log("saved", name);
}
// An element with a margin around it.
async function around(p, loc, name, pad = 12) {
  await settle(p);
  const b = await loc.boundingBox();
  const vp = p.viewportSize();
  const x = Math.max(0, b.x - pad), y = Math.max(0, b.y - pad);
  await p.screenshot({ path:`${OUT}/${name}.png`, animations:"disabled",
    clip:{ x, y, width:Math.min(vp.width - x, b.width + 2 * pad), height:Math.min(vp.height - y, b.height + 2 * pad) } });
  console.log("saved", name);
}
const sheet = (p, name) => around(p, p.locator("magnolia-proxy-panel .sheet"), name, 0);
// Type into an entity field and take the first suggestion.
async function pickEntity(p, sel, value) {
  const inp = p.locator(`magnolia-proxy-panel ${sel}`);
  await inp.click(); await inp.fill(value); await p.waitForTimeout(150); await inp.press("Enter");
  await p.waitForTimeout(250);
}
const check = (p, bind, value) => p.locator(`magnolia-proxy-panel input[data-bind="${bind}"]${value != null ? `[value="${value}"]` : ""}`).first().check({ force:true });

const SHOTS = [
  ["panel", async () => { const p = await panel(); await device(p, "Desk Plug"); await save(p, "panel"); }],
  ["proxy-details", async () => {
    const p = await panel(1280, 900); await device(p, "Desk Plug");
    await act(p, "toggle", "prx_444444444444");
    await save(p, "proxy-details");
  }],
  ["manual-order", async () => {
    const p = await panel(); await device(p, "Desk Plug"); await act(p, "view", "manual");
    await save(p, "manual-order");
  }],
  ["unassigned", async () => { const p = await panel(); await device(p, "Unassigned proxies"); await save(p, "unassigned"); }],
  ["new-device", async () => {
    const p = await panel(); await act(p, "new-device");
    await p.locator("magnolia-proxy-panel #nd-name").fill("Garage Meter");
    await p.locator("magnolia-proxy-panel select[data-bind=\"nd.area\"]").selectOption("garage").catch(() => {});
    await sheet(p, "new-device");
  }],
  ["proxy-existing-device", async () => {
    const p = await panel(1280, 1000); await act(p, "new-device");
    await check(p, "nd.mode", "copy"); await p.waitForTimeout(250);
    await check(p, "nd.target", "realdev0004"); await act(p, "nd-next");
    await check(p, "nd.takeName"); await check(p, "nd.takeIds");
    await sheet(p, "proxy-existing-device");
  }],
  ["new-proxy", async () => {
    const p = await panel(1280, 1900); await device(p, "Desk Plug"); await act(p, "comp-open");
    await p.locator("magnolia-proxy-panel #cp-name").fill("Desk Energy");
    await pickEntity(p, "#cp-src", "sensor.desk_energy");
    await check(p, "comp.mode", "history"); await p.waitForTimeout(500);
    await check(p, "comp.hist", "sensor.old_desk_meter_energy");
    await around(p, p.locator("magnolia-proxy-panel .composer"), "new-proxy");
  }],
  ["new-proxy-takeover", async () => {
    const p = await panel(1280, 1400); await device(p, "Veioza Birou"); await act(p, "comp-open");
    await p.locator("magnolia-proxy-panel #cp-name").fill("Ceiling");
    await pickEntity(p, "#cp-src", "light.kitchen_ceiling");
    await check(p, "comp.takeover");
    await around(p, p.locator("magnolia-proxy-panel .composer"), "new-proxy-takeover");
  }],
  ["new-calculation", async () => {
    const p = await panel(1280, 1700); await device(p, "Bedroom Climate"); await act(p, "calc-open");
    for (const id of ["prx_c00000000003", "prx_c00000000004"]) await check(p, "calc.input", id);
    await around(p, p.locator("magnolia-proxy-panel .composer"), "new-calculation");
  }],
  ["move-proxy", async () => {
    const p = await panel(); await device(p, "Desk Plug"); await act(p, "toggle", "prx_222222222222");
    await act(p, "move-open", "prx_222222222222"); await check(p, "mv.dest", "vdev_a1b2c3d4e5f6");
    await sheet(p, "move-proxy");
  }],
  ["delete-device", async () => { const p = await panel(); await device(p, "Desk Plug"); await act(p, "del-device"); await sheet(p, "delete-device"); }],
  ["replace-source", async () => {
    const p = await panel(); await device(p, "Bedroom Climate"); await act(p, "replace");
    await check(p, "rp.source", "realdev0007"); await sheet(p, "replace-source");
  }],
  ["replace", async () => {
    const p = await panel(1280, 900); await device(p, "Desk Plug"); await act(p, "replace");
    await check(p, "rp.target", "realdev0002"); await sheet(p, "replace-pick");
    await act(p, "rp-plan"); await p.waitForTimeout(500);
    await sheet(p, "replace-device");
    for (const pid of ["prx_222222222222", "prx_333333333333"]) {
      await p.locator(`magnolia-proxy-panel input[data-bind="rp.choose"][data-id="${pid}"]`).first().check({ force:true });
    }
    await act(p, "rp-apply"); await p.waitForTimeout(3200); // until the toast is gone
    await sheet(p, "replace-done");
  }],
  ["backup", async () => { const p = await panel(); await act(p, "bk-open"); await sheet(p, "backup"); }],
];

try { for (const [name, fn] of SHOTS) if (want(name)) await fn(); }
finally { await browser.close(); server.close(); }
