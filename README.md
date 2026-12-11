# Magnolia Proxy (`magnolia_proxy`)

**Magnolia Proxy** is a custom Home Assistant integration that lets you manage virtual proxy devices from a dedicated **Sidebar Panel**, while integrating natively into **Settings → Devices & services** just like Shelly or ESPHome:

![Magnolia Proxy sidebar panel showing a virtual device and its proxies](docs/screenshots/panel.png)

1. **Sidebar Setup & Manager Panel (`Magnolia Proxy`):**
   - Create **Virtual Devices** (`POST /api/magnolia_proxy/devices`).
   - Create domain-locked **Proxy Entities** (`switch`, `light`, `fan`, `cover`, `lock`, `siren`, `valve`, `notify` (a notify entity for `notify.send_message`, plus its own `notify.<proxy>` action taking `message`, `title`, `target` and `data` like `notify.mobile_app_<phone>`; the source can be a notify entity or an old-style notifier action such as `notify.mobile_app_<phone>`, and only the latter receives `target` and `data`), `device_tracker` (zone and GPS location, read-only), `binary_sensor` (on/off and device class, read-only), and `sensor` mirroring any source sensor, with delta-accumulating energy) attached to any Virtual Device (`POST /api/magnolia_proxy/proxies`).
   - When the source is an energy sensor, choose where the new counter starts: **from 0**, **at the source's current reading**, or **continuing an old entity's recorded history** (`energy_start`). Continuing history starts at the old entity's last recorded value; if that entity ID is free and its recent statistics still exist (within the recorder's keep period, 10 days by default), the proxy takes over the entity ID so its Energy dashboard statistics continue without a gap.
   - **Icon:** a new proxy copies the source's current icon (a custom icon on the source, if it has one) when it is created. It is a one-time copy, so you can change the proxy's icon afterwards in Home Assistant.
   - **Take over the source's name and ID:** when creating a proxy, the panel can give it the source's name and entity ID (`entity_id`) while the source is renamed with a suffix such as `_source` (`rename_source`). Both IDs are filled in automatically and stay editable. Dashboards and automations that used the old ID then follow the proxy. The source must be in the entity registry (have a unique ID) to be renamed.
   - **Source renames are followed:** if you change a source's entity ID in Home Assistant (e.g. **Settings → Entities**), every proxy using it switches to the new ID right away, and the change is kept after a restart. Energy proxies keep their totals.
   - **Give the source the deleted proxy's ID:** when deleting a proxy, the panel offers to rename the source entity to the proxy's entity ID (`DELETE /api/magnolia_proxy/proxies/{id}?rename_source=1`), so dashboards and automations that used the proxy follow the source instead of breaking. This undoes a takeover; the option is pre-selected when the source's ID is the proxy's ID plus `_source`. The source must be in the entity registry to be renamed.
   - **Proxy an existing device:** when adding a virtual device, choose **Proxy an existing device** to create a proxy for each of a real device's supported entities in one go (`POST /api/magnolia_proxy/devices` with `copy_from`). Options: take over the device's name (the real device is renamed "<name> Source"), take over the entities' names and IDs (sources are renamed with `_source`), and for energy sensors continue at the source's reading or start from 0. The new device is added to Home Assistant right away.
   - **Move proxies between devices:** add unassigned proxies to a device from its page (**Add unassigned proxies**), drag a proxy onto a device in the sidebar, or use **Move to…** on a proxy (`PATCH /api/magnolia_proxy/proxies/{id}` with `virtual_device_id`, `null` to unassign). The proxy keeps its entity ID, history and energy total; only its Home Assistant device changes.
   - **Delete a device but keep its entities:** deleting a virtual device offers **Keep entities**, which moves its proxies to Unassigned (keeping entity IDs, history and totals) and deletes only the device (`DELETE /api/magnolia_proxy/devices/{id}?keep_proxies=1`). **Delete** removes the device and its proxies.
   - **Area:** choose a Home Assistant area when adding a virtual device (`area_id`); with **Proxy an existing device** it defaults to the real device's area. Afterwards, change it on the device's page in Home Assistant. The sidebar groups virtual devices by area; tap an area's heading to collapse it (the panel remembers it in that browser, shows the selected device's name on a collapsed heading, and opens every area while you search), and the Unassigned page groups its proxies by the area set on each entity. A virtual device's page groups its proxies by the real device their source entity belongs to; each group collapses, and the panel remembers collapsed groups in that browser.
   - **Collapsible device list:** on a wide screen, hide the panel's device list with the button next to the title (or press `[`) to give the device page the full width; the button at the top left of the device page (or `[` again) brings it back. The panel remembers the choice in that browser.
   - **Order proxies and pick the main entity:** a toggle at the top of a virtual device's proxy list switches between **Grouped** (by source device, as above) and **Manual**. In **Manual**, reorder the proxies with the arrow buttons or by dragging them up and down; the top proxy is the device's **main entity** and is highlighted. The order is saved on the device (`PATCH /api/magnolia_proxy/devices/{id}` with `proxy_order`, every proxy of the device once), and `main_proxy_id` in the device data names the main entity. Proxies added to the device later go to the end. The panel remembers the chosen view in that browser.
   - **Rename a virtual device** from its page in the panel (`PATCH /api/magnolia_proxy/devices/{id}`). This also updates its Home Assistant device page and config entry title. Proxy entity IDs stay the same.
   - **Backup & restore:** the button next to **New device** opens **Backup & restore**. **Download backup** saves a JSON file with every virtual device (name, model, area, proxy order) and proxy (name, source, device, entity ID, icon), plus the energy proxies' totals (`GET /api/magnolia_proxy/export`). **Choose backup file…** shows what the file would change before anything is imported (`POST /api/magnolia_proxy/import` with `backup`, `mode` and `dry_run`). **Add what's missing** (`merge`) adds the backup's devices and proxies that aren't there, matched by their IDs, and changes nothing else. **Replace everything** (`replace`) makes Magnolia Proxy match the backup: it updates the devices and proxies in both, adds the missing ones and deletes those not in the backup. Added proxies take back their entity IDs (if free) and energy totals; existing energy proxies keep their current totals. Proxies whose source doesn't exist yet are imported anyway and stay unavailable until it appears. Home Assistant's own backups (**Settings → System → Backups**) also include Magnolia Proxy.
   - Run **Replace Device** directly from the sidebar with automatic matching and a conflict-resolution modal (`POST /api/magnolia_proxy/replace_device`).
   - **Keep on/off states:** a replace reloads the device, so a switch, light or fan proxy comes back with the new source's state without an on→off change that automations could react to. When the old and new states differ, the replace offers to turn the new source on/off to match (`match_state`); when the old device no longer reports a state, it offers to turn the new source on.
   - **Remove proxies the new device can't serve:** when a proxy has no match on the new device (e.g. the switch of a smart plug replaced by one that only meters power and energy), the replace offers to delete that proxy and rename its old source out of the way (`remove` in `POST /api/magnolia_proxy/replace_apply`, proxy ID → the source's new ID), so the old entity no longer shows on dashboards. The new ID defaults to the source's ID with `_old` (a taken-over `…_source` becomes `…_old`) and stays editable; empty deletes the proxy without renaming. The report lists the automations and scripts that used the removed IDs.
   - **After a replace**, the panel shows each changed proxy's state before and after, the automations and scripts that use it, and those that still refer to the old device or its entities directly (a replace doesn't redirect those), with links to their editors.
   - When the new device only has a switch (relays, smart plugs), a `light`, `fan`, `cover`, `lock`, `siren` or `valve` proxy can take it: the switch is wrapped in a Home Assistant "Show as" (`switch_as_x`) helper of the proxy's type, which becomes the source.
2. **Native Home Assistant Discovery (`async_step_integration_discovery`):**
   - Whenever you create a new Virtual Device in the sidebar panel, Magnolia Proxy triggers a native Home Assistant discovery flow (`SOURCE_INTEGRATION_DISCOVERY`).
   - The new Virtual Device immediately appears under **Settings → Devices & services → Discovered** (and on the **Magnolia Proxy** integration card) with a **Configure / Add** button so you can add it as a standard integration config entry—just like discovering a new Shelly device.
3. **Standard Integration & Device View:**
   - Each added Virtual Device has its own config entry under **Magnolia Proxy** in **Settings → Devices & services**, showing its device page and proxy entities. Virtual devices are managed, and replaced, from the sidebar panel; there is no **Configure** dialog.

## Screenshots

| New proxy | Proxy an existing device | Replace device |
| :---: | :---: | :---: |
| <img src="docs/screenshots/new-proxy.png" alt="New proxy form with energy counter start options" width="300"> | <img src="docs/screenshots/proxy-existing-device.png" alt="Proxy an existing device with name, ID and energy options" width="300"> | <img src="docs/screenshots/replace-device.png" alt="Replace device matching proxies to the new device's entities" width="300"> |
| Mirror any entity; energy sensors choose where the counter starts. | Proxy every entity of a real device in one go, taking over its name and IDs. | Each proxy is matched to the new device; pick one where there are several. |

## Requirements
- Home Assistant 2025.8.0 or newer.
- The sidebar panel, REST API, and services are restricted to administrators.

## Installation

### HACS (Custom Repository)
1. Open **HACS → Integrations → ⋮ → Custom repositories**.
2. Add `https://github.com/tavi747/magnolia-proxy` as **Integration**.
3. Install **Magnolia Proxy** and restart Home Assistant.

### Manual Installation
1. Copy `custom_components/magnolia_proxy` into your Home Assistant `config/custom_components/` directory.
2. Restart Home Assistant.
3. Go to **Settings → Devices & services → Add integration** and search for **Magnolia Proxy** to initialize the Magnolia Proxy Manager & Sidebar Panel.

## Development

Integration tests run against a real Home Assistant core (via `pytest-homeassistant-custom-component`, Python 3.13):

```bash
python3 -m venv .venv && . .venv/bin/activate
pip install -r requirements_test.txt
pytest
```

They also run on every pull request (`.github/workflows/tests.yml`). The panel can be tried without Home Assistant in `dev/simulator.html` (serve the repository root over HTTP).
