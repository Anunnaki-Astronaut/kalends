# Install and set up Kalends

## What you need

- Hermes Desktop with **Capabilities → Plugins → Install from Git**, and a Hermes backend that supports unified plugins and plugin Agent settings.
- An Apple Account with iCloud Calendar and two-factor authentication turned on. The Hermes backend needs to be able to reach iCloud over HTTPS.

This release was verified on macOS. Native Windows support is not verified. If the plugin controls are missing, update Hermes Desktop and its backend first. Already using `icloud-caldav`? [Read the fresh-install and fallback instructions](#before-upgrading-or-rolling-back).

## Install from Git

1. Open **Capabilities → Plugins → Install from Git** in Hermes Desktop. Paste `https://github.com/Anunnaki-Astronaut/kalends`.
2. If Hermes runs on your computer, choose both **Desktop** and **Agent**. If you use a remote Hermes backend, install **Desktop** on your computer and **Agent** for the profile on that backend. The Agent part connects to iCloud; installing only the sidebar won't connect your account.
3. Review the prompts, including any Python dependencies, then complete the install. Enable Kalends in Desktop and enable its Agent part for that backend profile. Look for **Kalends** in the sidebar. The Agent and Desktop plugin ID is `kalends`.

For a pinned install, open the [`v0.3.1` tag](https://github.com/Anunnaki-Astronaut/kalends/releases/tag/v0.3.1) and copy its commit’s full 40-character SHA. Paste it into **Pin to commit** if Desktop offers that field. You can also install the Agent part from a terminal on the backend. Replace `<full-commit-sha>` before running this command in the intended Hermes profile:

```bash
hermes plugins install https://github.com/Anunnaki-Astronaut/kalends --ref '<full-commit-sha>' --enable
```

## iCloud CalDAV

1. Make sure **iCloud Calendar** is enabled for your Apple Account and that the account uses two-factor authentication. Sign in at [account.apple.com](https://account.apple.com/).
2. Open **Sign-In and Security → App-Specific Passwords → Generate an app-specific password**. Name it `Kalends` and copy the generated password. See [Apple’s instructions](https://support.apple.com/en-us/102654). Do not use your regular Apple Account password in Kalends.
3. Open **Kalends** in Desktop and click the gear. Under **Accounts**, click **Set up iCloud account** or **Update Accounts**. In **Agent settings** for the intended backend profile, enter your Apple Account sign-in and the app-specific password, then save. Leave the CalDAV endpoint at `https://caldav.icloud.com`. Never paste the password into chat.
4. Return to **Kalends Settings → Calendar access** and click **Test and discover calendars**. Seeing “credentials configured” is not the same as connecting successfully. Wait for the list of calendars.
5. New calendars start **Off**. Turn on **Read** for the ones you want, then click **Save calendar access**. Leave **Create**, **Edit**, and **Delete** off if you only want to see your events. Click **Back to Calendar** and pick a date with a known event.

## Use the calendar

- In **Personal**, choose a date and read its agenda. Click an event for details. Use **Today**, the month arrows, or click the month heading to jump to a different month or year. When a date has keyboard focus, the arrow keys move between dates.
- Use the calendar checkboxes to hide calendars from the view. To stop the sidebar and Agent tools from reading one, turn off **Read** in **Calendar access** and save. **Discard unsaved changes** leaves your current permissions in place.
- The sidebar doesn't change events. To let Hermes Agent make a change, turn on the matching **Create**, **Edit**, or **Delete** permission for that calendar and save. Ask Hermes for the specific change, then check the calendar and event in the confirmation prompt before approving. Turning off **Read** also turns off writes. The tools don't change recurring events or invitations.
- The move tool requires **Read** on both calendars, **Delete** on the source, and **Create** on the destination. In this version it stops at a verified copy and never deletes the original.
- To change colors, open **Kalends Settings → Appearance**. **Match Desktop** follows Hermes; **System** follows your device. Choose **Light** or **Dark** to pick a mode yourself. Open **Theme Maker** to edit that palette, then click **Apply to Light** or **Apply to Dark**. This changes only Kalends on this device.

## Optional views

You can skip this section if you only want your iCloud calendar.

### Sonarr and Radarr iCal feeds

1. Open **Sonarr** on its private LAN address. Go to **Calendar → iCal Link** and use the copy button to get the **entire calendar URL**, including the `.ics` path and any `?apikey=…` or other parameters. Do not copy just the API key from Settings.
2. For movies, repeat in **Radarr → Calendar → iCal Link**. Each link belongs in its own field. If the copied link starts with `webcal://`, replace only that prefix with the actual `https://` or `http://` scheme your server uses; keep the rest of the link intact.
3. In **Kalends → Media → Manage feeds**, open **Agent settings**. Paste into the matching **Sonarr iCalendar URL** or **Radarr iCalendar URL** field. The URL must use a private IPv4 address reachable from the Hermes backend, not a hostname or public address. Prefer HTTPS with a certificate the backend trusts for that IP address. Leave **Allow unencrypted HTTP** off for HTTPS; enable it only for an HTTP feed on a trusted LAN.
4. Enable each feed you want and save. Go back to **Kalends → Media → Refresh feeds**. **(set)** only means that a value is saved; it does not prove the link works. Kalends shows only the dates the feed returns.

The link contains a credential. Don't share it. Plain HTTP requires a separate opt-in for each feed and sends the credential unencrypted, even on a private network.

### Automations

In **Kalends Settings → Special views**, click **Load automation checklist**. Select the jobs you want and click **Save automation selection**. Open **Automations** in Kalends to see the next scheduled run for each selected, enabled job in that Hermes profile. This view doesn't start jobs or show their run history.

### Pirate Weather forecast

1. Open the [Pirate Weather API portal](https://pirate-weather.apiable.io/products/weatherdata/plans), sign in or create an account, and subscribe to a Weather Data plan. Copy the API key provided by the portal; see the [official docs](https://docs.pirateweather.net/en/latest/) if you need help finding it.
2. In a map, drop a pin where you want the forecast. Copy its decimal coordinates in **latitude, longitude** order. For example, `37.77, -122.42` means latitude `37.77` and longitude `-122.42`. Keep the minus sign for locations south of the equator or west of Greenwich. A nearby town center is fine if you would rather not use your exact address.
3. Open the Kalends **Agent settings** for your backend profile. Enter the key in **Pirate Weather API key**, paste each coordinate into its own field, turn on **Enable optional forecast**, and save.
4. Return to **Personal**, select today or an upcoming day, and check **Forecast**. Kalends uses the coordinates you entered, not your device or event locations.

## Troubleshooting

| What you see | What to try |
| --- | --- |
| No Kalends sidebar entry | Enable **Desktop** for Kalends. If it still doesn't appear, run **Reload desktop plugins** from the command palette. |
| Plugin not found, or backend disconnected | Reconnect Hermes Desktop to the backend, then make sure **Agent** is installed and enabled for the selected profile. |
| Credentials configured, but discovery fails | Check the profile and the app-specific password, then make sure the backend can reach iCloud. Run **Test and discover calendars** again. |
| A discovered calendar doesn't show up in Personal | Turn on **Read**, click **Save calendar access**, and check that you haven't hidden the calendar. |
| Kalends says a month's results are incomplete | Check the affected dates in Apple Calendar before trusting the agenda. Some timed events with no duration are skipped; other unsupported events can interrupt a calendar read. |
| A media feed or forecast is unavailable | Check that its consent switch is on for the selected profile. Check the feed URL and certificate or the weather key and coordinates in **Agent settings**. Don't put those values in an issue. |

### One calendar keeps asking you to retry

If you find a timed event whose start and end match, fix the end time in Apple Calendar only if the event was meant to have a duration. Then click **Retry** for the calendar in Kalends. If the event is supposed to mark a single moment, leave it alone and use Apple Calendar to check it. You don't need to change sharing or grant **Edit** to troubleshoot a read.

## Disconnect

In **Kalends Settings → Calendar access**, click **Revoke calendar access**. This turns off the saved grants; it doesn't clear the credentials stored by Hermes. Clear the Apple Account sign-in and app-specific password in **Agent settings**, and [revoke the app-specific password at Apple](https://support.apple.com/en-us/102654) if you no longer use it. Turn off any optional feeds and clear their keys or URLs separately. If you're done with Kalends, disable **Desktop** and **Agent** in **Capabilities → Plugins**.

## Before upgrading or rolling back

v0.3.1 is a **fresh install** under the new ID `kalends`. It does not copy settings, secrets, grants, or appearance from `icloud-caldav`. If you already use the old plugin, keep it installed as a fallback, turn off its **Desktop** and **Agent** parts before enabling v0.3.1, and set up the new plugin from scratch. Check that your old setup has no unresolved calendar write before switching; a fresh install does not resolve or replay it. To switch back, turn off both halves of `kalends` before re-enabling `icloud-caldav`. You do not need to uninstall either copy to switch.
