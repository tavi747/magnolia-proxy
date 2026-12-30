# Magnolia Proxy

A Home Assistant custom integration that puts a **stand-in entity** (a *proxy*) in front of your real devices, so you can swap the hardware later without breaking your dashboards, automations or energy history.

Each proxy mirrors one real entity (its *source*): it shows the source's state, and commands you send to the proxy go to the source. Proxies are grouped into **virtual devices**, which show up in **Settings → Devices & services** like any other device. Everything is managed from the **Magnolia Proxy** page in the sidebar.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/overview-dark.png">
  <img src="docs/overview-light.png" alt="Dashboards, automations and energy use the Desk Plug virtual device, which stays the same when the old Shelly plug behind it is replaced by a TP-Link. Door, window, temperature and presence sensors work too.">
</picture>

<img src="docs/screenshots/panel.png" alt="The Magnolia Proxy page: the virtual devices on the left, the Desk Plug's three proxies on the right">

## Why use it?

Say your desk lamp is plugged into a Shelly plug, and your dashboards and automations use `switch.desk_plug`. One day the plug dies and you replace it with a TP-Link. The new plug has new entity IDs, so every card and automation that used the old one breaks, and the Energy dashboard starts a new counter from zero.

With Magnolia Proxy, your dashboards and automations use the **proxy** instead. When the hardware changes, you select **Replace device**, pick the new plug, and the proxy now follows it:

- the proxy's **entity ID stays the same**, so nothing needs editing
- its **history** carries on
- an **energy counter keeps its running total**, so the Energy dashboard has no gap

You can also combine a device's proxies into a [calculated entity](#calculated-entities), such as the average of two temperature sensors in one room.

## Contents

- [Installation](#installation)
- [Setup](#setup)
- [Virtual devices](#virtual-devices)
- [Proxies](#proxies)
- [Energy counters](#energy-counters)
- [Calculated entities](#calculated-entities)
- [Replacing a device](#replacing-a-device)
- [Organizing devices and proxies](#organizing-devices-and-proxies)
- [Backup & restore](#backup--restore)
- [Settings](#settings)
- [Supported entity types](#supported-entity-types)
- [Services and REST API](#services-and-rest-api)
- [Development](#development)

## Installation

Requires Home Assistant 2025.8.0 or newer.

### HACS

[![Open your Home Assistant instance and open this repository in HACS.](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/hacs_repository/?owner=tavi747&repository=magnolia-proxy&category=integration)

1. Select the button above. If it doesn't work for you, open **HACS**, go to the **⋮** menu and choose **Custom repositories**. Add `https://github.com/tavi747/magnolia-proxy` with the type **Integration**.
2. Search for **Magnolia Proxy** in HACS and select **Download**.
3. Restart Home Assistant.

HACS tells you when a new release is available.

### Manual

Copy `custom_components/magnolia_proxy` into your Home Assistant `config/custom_components/` folder, then restart Home Assistant.

## Setup

1. Go to **Settings → Devices & services → Add integration** and search for **Magnolia Proxy**.
2. Select **Submit**. This adds the **Magnolia Proxy** page to the sidebar.
3. Open the page and create your first virtual device (see below).

The page, the REST API and the services are available to administrators only.

## Virtual devices

A virtual device is a container for proxies, like a real device holds its entities. Select the **New device** button at the bottom left of the device list (hover over a button to see its name). You can start in one of two ways.

### Start with an empty device

Give it a name and, if you like, an area. You then add proxies to it one at a time (see [Proxies](#proxies)).

<img src="docs/screenshots/new-device.png" alt="The New virtual device form: Empty device, with the name Garage Meter and the area Garage" width="460">

### Proxy an existing device

This is the quickest way to get started: pick a real device, and Magnolia Proxy creates a proxy for each of its supported entities in one go. The area defaults to the real device's area. Devices that are part of another one, such as the sockets of a power strip, are listed separately, marked *Part of* and the main device's name.

<img src="docs/screenshots/proxy-existing-device.png" alt="Proxying the Desk Meter: take over the device name, take over the entities' names and IDs, energy totals and the entities to proxy" width="460">

The options on this screen:

- **Take over the device name.** The virtual device gets the real device's name, and the real device is renamed with *Source* at the end (here *Desk Meter Source*). Untick it to leave the real device's name alone and name the virtual device yourself: a free name such as *Desk Meter Proxy* is filled in, and you can change it to anything but the real device's name.
- **Take over the entities' names and IDs.** Each proxy gets its source's name and entity ID, and the source is renamed with `_source` at the end. For example, the proxy becomes `sensor.desk_energy` and the real sensor becomes `sensor.desk_energy_source`. Your existing dashboards and automations then use the proxies **without any editing**. Untick it to leave the sources' IDs alone: each ticked entity then shows its proxy's new entity ID, which you can edit. The domain (such as `sensor.`) is fixed; clear the rest to go back to the suggested ID.
- **Energy totals.** For energy sensors, choose whether the proxy's counter continues at the source's current reading, or starts from 0.
- **Entities to proxy.** Untick any entity you don't need.

### Added to Home Assistant automatically

A new virtual device is added to Home Assistant right away, with its own entry under **Magnolia Proxy** in **Settings → Devices & services**. There you find its device page and its proxy entities, and you can put it in an area like any other device. If it ever isn't added, the device's page in the panel shows **Notify discovery**, which offers it again under **Settings → Devices & services → Discovered**.

Virtual devices are managed, and replaced, from the sidebar page; the integration entry has no **Configure** dialog.

## Proxies

### Add a proxy

On a virtual device's page, select **Add proxy**, or use the **New proxy** button at the bottom of the device list. That button adds the proxy to the device open next to the list; on a phone, it adds it to [Unassigned](#organizing-devices-and-proxies). Give the proxy a name and choose the entity it mirrors under **Mirror this entity**. The proxy's type is locked to the source's type: a light proxy can only ever follow lights.

<img src="docs/screenshots/new-proxy-takeover.png" alt="The New proxy form for a light, with Take over the source's name and ID ticked" width="560">

- **Take over the source's name and ID.** Tick this to give the proxy the source's name and entity ID, while the source is renamed with a suffix such as `_source`. Both IDs are filled in for you and you can change them. Dashboards and automations that used the old ID then follow the proxy. The source must have a unique ID (be in the entity registry) to be renamed.
- **Entity ID.** Without the takeover, the proxy's entity ID is suggested from the [entity ID format](#settings) (by default its name and device), and you can type your own.
- **Hide the source entity.** Ticked by default: once the proxy exists, the source is hidden in Home Assistant, so dashboards and entity pickers offer only the proxy. The proxy keeps mirroring it. Deleting the last proxy of a source, or pointing that proxy at another source, shows the source again (unless you or its own integration hid it). **Proxy an existing device** has the same option for all its entities.
- **Icon.** A new proxy copies the source's current icon (its custom icon, if it has one). This is a one-time copy, so you can change the proxy's icon afterwards in Home Assistant.

The **Preview** at the bottom tells you exactly what will happen before you select **Create proxy**.

### Change, move or delete a proxy

Select a proxy to open it. You can rename it, change or copy its entity ID, point it at another source of the same type (and the same or a [convertible unit](#replacing-a-device)), move it to another device, or delete it.

<img src="docs/screenshots/proxy-details.png" alt="The Energy proxy opened, with its entity ID, name, source entity, and Save changes, Move to… and Delete">

**Changing the entity ID.** Edit the **Entity ID** field and select **Save changes**. The revert button next to it fills in the proxy's default ID, following the [entity ID format](#settings) in Settings; if that ID is taken, `_2`, `_3`, … is added. Nothing changes until you save. Dashboards and automations that use the old ID need updating.

**Source renames are followed.** If you change a source's entity ID in Home Assistant (for example in **Settings → Entities**), every proxy that uses it switches to the new ID right away, and keeps it after a restart. Energy proxies keep their totals.

**Deleting a proxy** offers **Give the source this proxy's entity ID**: the source is renamed to the proxy's ID, so dashboards and automations that used the proxy follow the source instead of breaking. This undoes a takeover. It is ticked for you when the source's ID is the proxy's ID plus `_source`. The source must be in the entity registry to be renamed.

## Energy counters

When a proxy mirrors an energy sensor (such as a plug's *kWh* reading), the proxy is its own counter: it adds up what the source consumes. That is what lets the total carry on across a hardware swap, even though the new device's own meter starts from 0.

When you add an energy proxy, choose **where the counter starts**:

- **From zero**: count only what the source consumes from now on.
- **At the source's current reading**: start where the source is now.
- **Continue a recorded history**: pick an old meter that Home Assistant's recorder still knows, even one whose device is long gone, and carry its total over. The counter starts at that meter's last recorded value.

<img src="docs/screenshots/new-proxy.png" alt="Where does the counter start: Continue a recorded history, with sensor.old_desk_meter_energy chosen, which takes over its entity ID" width="560">

If the old meter's entity ID is free and its recent statistics still exist (within the recorder's keep period, 10 days by default), the list marks it **Takes over entity ID**: the proxy takes that ID, so the Energy dashboard's statistics continue **without a gap**. Otherwise only the total is copied.

## Calculated entities

A calculated entity is a sensor with the **average** (arithmetic mean) or the **sum** of a virtual device's proxies, such as the average of two temperature sensors in one room. On the device's page, select **Add calculation**, choose the operation and tick two or more entities. The preview shows the result before you create it.

<img src="docs/screenshots/new-calculation.png" alt="The New calculation form: the average of Humidity 1 and Humidity 2, with the other kinds greyed out and a preview of 55.1 %" width="560">

- **Same kind only.** Entities can be combined when they have the same device class and the same (or a convertible) unit. Battery and humidity are both in %, but can't be mixed.
- **Proxies, not sources.** The inputs are the device's proxies, so a calculation keeps working when you [replace the device](#replacing-a-device), or rename or move a proxy.
- **Unavailable entities are left out.** They add nothing to a sum, and an average is divided by the entities that remain. The result is unavailable only when all of them are.
- **Energy counters** (kWh) keep counting with their last total while unavailable or after their proxy is deleted, so the result doesn't drop and record false consumption. The operation and entities of an energy calculation can't be changed afterwards; add a new one instead. Restarting an input's total at 0 does lower the result.
- **Not offered:** text sensors, sensors without a device class, wind direction, and counters other than energy, such as water and gas.

Calculations are listed under **Calculated** on the device's page. Select one to change or delete it. Backups include them.

## Replacing a device

This is where Magnolia Proxy earns its keep. On a virtual device's page, select **Replace device**.

If the proxies follow more than one real device (for example two climate sensors in one room), first pick the source device you want to replace. Only its proxies are matched; the others keep their sources.

<img src="docs/screenshots/replace-source.png" alt="Replace device: choosing which of the two climate sensors behind Bedroom Climate to replace" width="460">

**1. Pick the new device.** Devices are grouped by area, and you can search by device, area or entity.

<img src="docs/screenshots/replace-pick.png" alt="Replace device: picking the Shelly Pro 4PM from the devices grouped by area" width="460">

**2. Check the matches.** Each proxy is matched to an equivalent entity on the new device, by type and unit. The unit can differ if it converts, such as Wh and kWh, W and kW, or mA and A: the proxy keeps its own unit and converts the new readings, so its history continues without a jump. Most are matched for you (**Auto-matched**); where the new device has several that fit, such as a 4-channel relay, you pick one (**Pick one**). **Keep current source** leaves a proxy as it is.

<img src="docs/screenshots/replace-device.png" alt="Replace device: Relay and Power each need a choice between the Pro 4PM's channels" width="460">

Depending on the devices, the replace also offers:

- **Energy totals.** For each energy proxy: continue the running total (the default), restart at 0, or start at the new meter's reading.
- **Keep on/off states.** A replace reloads the device, and a switch, light or fan proxy comes back with the new source's state, without an on → off change that automations could react to. When the old and new states differ, you can turn the new source on or off to match. When the old device no longer reports a state, you can turn the new source on.
- **Switches as lights, fans and more.** When the new device only has a switch (relays, smart plugs), a light, fan, cover, lock, siren or valve proxy can still follow it: the switch is wrapped in a Home Assistant **Show as** (`switch_as_x`) helper of the proxy's type, which becomes the source.
- **Set aside proxies the new device can't serve.** When a proxy has no match (for example the switch of a smart plug replaced by one that only meters power), you can disable, hide or delete that proxy. Its old source is never renamed: dashboards show proxies, not the sources behind them.

**3. Review what changed.** The panel shows each proxy's state before and after, and the automations and scripts that use it, with links to their editors. At the top, **Still uses the old device** lists the automations and scripts that refer to the old device or its entities directly: a replace can't redirect those, so point them at the proxy instead.

<img src="docs/screenshots/replace-done.png" alt="Replace done: two automations still use the old device; Relay, Power and Energy are OK, with the automations and scripts that use them" width="460">

## Organizing devices and proxies

**Areas.** The sidebar groups virtual devices by area. Select an area's heading to collapse it: the panel remembers this in your browser, shows the selected device's name on a collapsed heading, and opens every area while you search. On a device's page, proxies are grouped by the real device their source belongs to, and each group collapses too.

**Order and main entity.** The **Grouped / Manual** switch above a device's proxies changes the view. In **Manual**, reorder the proxies with the arrows or by dragging them. The top proxy is the device's **main entity**, marked *Main*. Proxies added later go to the end. The panel remembers the view you chose.

<img src="docs/screenshots/manual-order.png" alt="Manual order: Relay is at the top, marked Main, with arrows to reorder">

**Unassigned proxies.** A proxy doesn't have to belong to a device. Unassigned proxies have their own page, grouped by the area set on each entity.

<img src="docs/screenshots/unassigned.png" alt="The Unassigned page: Hallway Motion in the Living Room, Garden Valve with no area">

**Moving proxies.** There are three ways to move a proxy to another device:

- drag it onto a device in the sidebar
- open it and select **Move to…**
- on a device's page, select **Add unassigned proxies**

A moved proxy keeps its entity ID, history and energy total; only its Home Assistant device changes.

<img src="docs/screenshots/move-proxy.png" alt="Move Relay: to Veioza Birou or to Unassigned" width="460">

**Renaming a device** (**Rename** on its page) also updates its Home Assistant device page and integration entry, replacing a name you set on that page. Proxy entity IDs stay the same.

**Deleting a device** asks what happens to its proxies. **Keep entities** deletes only the device: its proxies move to Unassigned and keep their entity IDs, history and totals. **Delete** removes the device and its proxies.

<img src="docs/screenshots/delete-device.png" alt="Delete this device? with Cancel, Keep entities and Delete" width="460">

**More room.** On a wide screen, hide the device list with the button next to the title (or press `[`) to give the device page the full width. The button at the top left of the page, or `[` again, brings it back. Press `/` to search devices and proxies.

### Hide all source entities

The eye button at the bottom of the device list hides every source a proxy mirrors, after showing you the list. Use it for proxies made before the option above existed. Sources without a unique ID, and old-style notify actions, can't be hidden. To show a source again, go to **Settings › Entities**.

## Backup & restore

The box button at the bottom of the device list opens **Backup & restore**.

<img src="docs/screenshots/backup.png" alt="Backup & restore: Download backup and Choose backup file…" width="460">

- **Download backup** saves a JSON file with every virtual device (name, model, area, proxy order) and proxy (name, source, device, entity ID, icon), plus the energy proxies' totals.
- **Choose backup file…** first shows what the file would change; nothing is imported until you confirm. Then choose:
  - **Add what's missing**: adds the backup's devices and proxies that aren't there (matched by their IDs) and changes nothing else.
  - **Replace everything**: makes Magnolia Proxy match the backup. It updates the devices and proxies that are in both, adds the missing ones and deletes those not in the backup.

Added proxies take back their entity IDs (if free) and their energy totals; existing energy proxies keep their current totals. A proxy whose source doesn't exist yet is imported anyway and stays unavailable until the source appears.

Home Assistant's own backups (**Settings → System → Backups**) include Magnolia Proxy too.

## Settings

The cog button at the top of the device list, next to the title, opens **Settings**.

**Entity ID format for new proxies** chooses what a new proxy's entity ID is built from, like Home Assistant's own *Entity ID format for new entities*: **Entity** (the proxy's name), **Area**, **Device**, **Floor** and **Parent device** (the device the source's device is part of or connects through, such as a power strip). Drag the parts into order (or focus one and press ← →), remove one with its ×, and add one with **Add**. **Entity** is always there. The default is **Entity, Device**.

- Parts without a value are left out.
- A first part that just repeats the entity type is dropped: a proxy named *Switch* on the device *Living Room Brad 1* gets `switch.living_room_brad_1`, not `switch.switch_living_room_brad_1`.
- A part that another part already contains is left out: a proxy named *Desk Lamp* on the device *Livingroom Desk Lamp* gets `light.livingroom_desk_lamp`, not `light.desk_lamp_livingroom_desk_lamp`.
- A name that is just the source's entity ID (such as `pz_shl_07` for `switch.pz_shl_07`) is left out, unless no other part has a value.
- If the ID is taken, `_2`, `_3`, … is added.

The format applies to the suggested IDs when you add a proxy or proxy an existing device, and to the revert button of a proxy's entity ID. Proxies you already have keep their IDs until you rename them.

**Rename all proxies** (under the format, once it is saved) gives every existing proxy the ID the format gives it. It first lists each rename (old ID → new ID) and changes nothing until you confirm. Home Assistant moves each proxy's history to its new ID; dashboards, automations and scripts that use the old IDs need updating. Proxies already on their format ID are left out.

## Supported entity types

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/phone-dark.png">
  <img src="docs/phone-light.png" alt="Alerts, automations and the map use the notify and tracker proxies of the My Phone virtual device, which stay the same when the source changes from the old phone to the new one. Works with phone app notify actions, notify entities, GPS and Wi-Fi trackers.">
</picture>

| Proxy type | What it does |
|---|---|
| `switch`, `light`, `fan`, `cover`, `lock`, `siren`, `valve` | Shows the source's state, and sends your commands to it. |
| `sensor` | Mirrors any sensor. An energy sensor becomes a counter of its own (see [Energy counters](#energy-counters)). |
| `binary_sensor` | On/off and device class. Read-only. |
| `device_tracker` | Zone and GPS location. Read-only. |
| `notify` | A notify entity for `notify.send_message`, plus its own `notify.<proxy>` action that takes `message`, `title`, `target` and `data`, like `notify.mobile_app_<phone>`. The source can be a notify entity, or an old-style notifier action such as `notify.mobile_app_<phone>`; only the latter receives `target` and `data`. |

## Services and REST API

Everything the panel does goes through a REST API under `/api/magnolia_proxy/`, for administrators only. You can use it from scripts too.

| What | Request |
|---|---|
| Panel state | `GET /api/magnolia_proxy/state` |
| Create a virtual device | `POST /api/magnolia_proxy/devices` (`name`, `model`, `area_id`) |
| Proxy an existing device | `POST /api/magnolia_proxy/devices` with `copy_from` (`hide_sources`: hide the proxied entities) |
| Rename a device, set its proxy order | `PATCH /api/magnolia_proxy/devices/{id}` (`name`, `proxy_order`: every proxy of the device once; `main_proxy_id` in the device data names the main entity) |
| Delete a device | `DELETE /api/magnolia_proxy/devices/{id}`; add `?keep_proxies=1` to keep its proxies as unassigned |
| Create a proxy | `POST /api/magnolia_proxy/proxies` (`name`, `source_entity`, `virtual_device_id`, `entity_id`, `rename_source`, `energy_start`, `hide_source`) |
| Change or move a proxy | `PATCH /api/magnolia_proxy/proxies/{id}` (`name`, `source_entity`, `entity_id`, `virtual_device_id`: `null` to unassign) |
| A proxy's default entity ID | `GET /api/magnolia_proxy/proxies/{id}/default_entity_id` (`?name=` to preview another name; changes nothing) |
| Delete a proxy | `DELETE /api/magnolia_proxy/proxies/{id}`; add `?rename_source=1` to give the source the proxy's ID |
| Add a calculated entity | `POST /api/magnolia_proxy/calculations` (`name`, `operation`: `mean` or `sum`, `inputs`: a list of proxy IDs, `virtual_device_id`, `entity_id`) |
| Change or delete a calculated entity | `PATCH` (`name`, `operation`, `inputs`, `entity_id`) or `DELETE /api/magnolia_proxy/calculations/{id}` |
| Replace a device | `POST /api/magnolia_proxy/replace_plan` (`virtual_device_id`, `target_device_id`: plan the matches), then `POST /api/magnolia_proxy/replace_apply` (`match_state`, `unmatched`: proxy ID → `disable`, `hide` or `delete`) |
| Hide every proxy's source entity | `POST /api/magnolia_proxy/hide_sources` (returns the IDs it hid) |
| Recorded energy meters to continue | `GET /api/magnolia_proxy/energy_history?unit=kWh` |
| Settings | `GET` / `PATCH /api/magnolia_proxy/settings` (`entity_id_format`: a list of `entity`, `area`, `device`, `floor`, `parent_device`, with `entity`) |
| Rename every proxy to the format | `GET /api/magnolia_proxy/reset_entity_ids` lists the renames; `POST` makes them |
| Backup | `GET /api/magnolia_proxy/export` |
| Restore | `POST /api/magnolia_proxy/import` (`backup`, `mode`: `merge` or `replace`, `dry_run`) |

Two actions are also available in automations and scripts: **Magnolia Proxy: Create Device** (`magnolia_proxy.create_device`) and **Magnolia Proxy: Replace Device** (`magnolia_proxy.replace_device`, with optional explicit mappings from proxy to new entity).

## Development

Integration tests run against a real Home Assistant core (with `pytest-homeassistant-custom-component`, Python 3.14):

```bash
python3 -m venv .venv && . .venv/bin/activate
pip install -r requirements_test.txt
pytest
```

They also run on every pull request (`.github/workflows/tests.yml`).

You can try the panel without Home Assistant: serve the repository root over HTTP (for example `python3 -m http.server`) and open `dev/simulator.html`. It runs on mock data kept in memory.

The README's screenshots are taken from that simulator: `node scripts/readme_screenshots.mjs` (needs Playwright with Chromium) saves them into `docs/screenshots/`.
