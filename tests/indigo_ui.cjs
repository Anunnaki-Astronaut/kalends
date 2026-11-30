// Local, non-rendered contract for the shipped renderer. No host, network or fixtures.
const assert = require('node:assert/strict')
const { createHash } = require('node:crypto')
const fs = require('node:fs')
const vm = require('node:vm')
const source = fs.readFileSync('desktop/plugin.js', 'utf8')
assert.match(source, /Indigo:\s*\{\s*light:/, 'Indigo is an additive built-in preset')
assert.match(source, /Coast:\s*\{[\s\S]*?dark:/, 'Coast dark stays available')
assert.match(source, /grid-template-columns:minmax\(0,71fr\) minmax\(0,29fr\)/, 'split month and agenda')
assert.match(source, /@container \(max-width:799px\)/, 'narrow layout stacks')
assert.match(source, /Next recorded scheduled run only/, 'automation scope explained')
assert.match(source, /Unknown|unknown/, 'unknown feed state distinguished')
assert.match(source, /jsx\(WeatherIcon, \{ condition: view\.weather\[key\], size: 12 \}\)/, 'weather glyph retained')
assert.match(source, /name: source === 'automations' \? 'lightning'/, 'automation lightning is visible in date cells')
assert.match(source, /onKeyDown: event => \{[\s\S]*?ArrowDown: 7/, 'calendar date keyboard navigation retained')
assert.match(source, /data-custom.*forced-colors|forced-colors:active[\s\S]*?kal-special/, 'forced color special controls')
assert.doesNotMatch(source, /SAMPLE DATA|Fictional data ·/, 'no prototype labels in runtime')
assert.match(source, /className: 'kal-settings-heading', children: \[\s*.*children: 'v0\.3\.1'/, 'Settings header version')
async function main() {
  const jsx = (type, props, key) => ({ type, props: props || {}, key })
  const context = vm.createContext({ Date, Intl })
  let slots = [], cursor = 0
  const stubs = {
    '@hermes/plugin-sdk': Object.fromEntries(['Button', 'Checkbox', 'Badge', 'EmptyState', 'Codicon', 'ErrorState', 'GlyphSpinner', 'ROUTES_AREA', 'SIDEBAR_NAV_AREA', 'PALETTE_AREA'].map(key => [key, key])),
    react: { useEffect() {}, useRef: value => ({ current: value }), useState(initial) {
      const i = cursor++
      if (!(i in slots)) slots[i] = typeof initial === 'function' ? initial() : initial
      return [slots[i], next => { slots[i] = typeof next === 'function' ? next(slots[i]) : next }]
    } },
    'react/jsx-runtime': { jsx, jsxs: jsx }
  }
  stubs['@hermes/plugin-sdk'].gatewayActivationEpoch = () => 1
  const routes = []
  stubs['@hermes/plugin-sdk'].host = { state: { gateway: { get: () => 'open' } }, navigate: href => routes.push(href) }
  const module = new vm.SourceTextModule(source + '\nexport { PRESETS, defaultAppearance, inspectPalette, AppearanceSettings, CalendarPage, ModeSelector, PalettePreview, appearanceStore, readLibrary, specialState, SpecialPanel, clientClock, monthGrid }\n', { context })
  await module.link(name => new vm.SyntheticModule(Object.keys(stubs[name]), function () {
    for (const [key, value] of Object.entries(stubs[name])) this.setExport(key, value)
  }, { context }))
  await module.evaluate()
  const { PRESETS, defaultAppearance, inspectPalette, AppearanceSettings, CalendarPage, ModeSelector, PalettePreview, appearanceStore, readLibrary, specialState, SpecialPanel, clientClock, monthGrid } = module.namespace
  const plugin = module.namespace.default
  assert.equal(plugin.id, 'kalends')
  const registrations = []
  plugin.register({ register: entry => registrations.push(entry) })
  assert.equal(registrations.find(entry => entry.area === 'ROUTES_AREA').data.path, '/kalends')
  assert.equal(registrations.find(entry => entry.area === 'SIDEBAR_NAV_AREA').data.path, '/kalends')
  registrations.find(entry => entry.area === 'PALETTE_AREA').data.run()
  assert.deepEqual(routes.splice(0), ['/kalends'])
  assert.equal(defaultAppearance().light.background, '#F8FAF7', 'existing saved default unchanged')
  for (const mode of ['light', 'dark']) assert.equal(inspectPalette(PRESETS.Indigo[mode]).errors.length, 0, `Indigo ${mode} contrast`)
  assert.equal(inspectPalette(PRESETS.Coast.dark).errors.length, 0, 'Coast dark contrast')
  assert.match(specialState('loaded', 0), /Empty/)
  assert.equal(specialState('off'), 'Off')
  assert.equal(specialState('not_configured'), 'Not configured')
  assert.equal(specialState('unknown'), 'Unknown')
  const flatten = n => !n || typeof n !== 'object' ? [] : [n, ...[n.props?.children].flat(Infinity).flatMap(flatten)]
  {
    // SHA-256 of the exact approved toolbar icon paths, in toolbar order.
    const approved = [
      ['Match Desktop', '78d4b0b4b060960e3d7fb5758b93d05f23efcf0ed97450c4cb80bcddf5f8ee3a'],
      ['System', 'a324680a947cb032c277a89ec69d71b24b4060ab6b6fdf60d09391dabc055533'],
      ['Light', '1a7ad474f1e50acfc191405486e96ef4e960c087ae57f64d6c1b0cba8a0fdc6b'],
      ['Dark', '2480215768f1e4103aa29a6f7f5e177ae7d110fe178587c57a8ff70a18d74cca'],
      ['Open Kalends Settings', '339eee87db1d6f42b69fceecbd66153f7d16e5eb4fa410828a7cd92ac1d003bb']
    ]
    const expand = n => typeof n.type === 'function' ? expand(n.type(n.props)) : n
    const icon = button => expand([button.props.children].flat()[0])
    const modeButtons = selector => flatten(expand(selector)).find(n => n.props.role === 'group' && n.props['aria-label'] === 'Appearance mode').props.children
    const tree = CalendarPage({ ctx: { rest: () => assert.fail('toolbar must not call REST') } })
    assert.equal(flatten(tree).find(n => n.props.className === 'caldav-version')?.props.children, 'v0.3.1', 'Calendar toolbar version')
    const actions = flatten(tree).find(n => n.props.className === 'kal-brand-actions')
    assert.equal(actions.props.children.length, 2, 'settings gear is separate from the appearance group')
    const [selector, gear] = actions.props.children
    const buttons = [...modeButtons(selector), gear]
    assert.deepEqual(buttons.map(n => n.props['aria-label']), approved.map(([label]) => label))
    gear.props.onClick()
    assert.deepEqual(routes, ['/settings?tab=plugins&plugin=kalends'])
    buttons.forEach((button, i) => {
      const [label, digest] = approved[i]
      const svg = icon(button)
      const [path] = flatten(svg).filter(n => n.type === 'path')
      assert.equal(createHash('sha256').update(path.props.d).digest('hex'), digest, `${label} approved vector`)
      const { width, height, viewBox, fill, fillRule, stroke, strokeWidth, strokeLinecap, strokeLinejoin } = svg.props
      assert.equal(svg.type, 'svg')
      assert.equal(svg.props['aria-hidden'], true)
      assert.deepEqual([width, height, viewBox], [20, 20, '0 0 20 20'], `${label} icon grid`)
      if (i < 2) assert.deepEqual([fill, fillRule, stroke], ['currentColor', 'nonzero', undefined], `${label} filled paint`)
      else assert.deepEqual([fill, stroke, strokeWidth, strokeLinecap, strokeLinejoin], ['none', 'currentColor', 1.65, 'round', 'round'], `${label} stroke paint`)
    })
    slots = []; cursor = 0
    const legacySelector = flatten(AppearanceSettings({})).find(n => n.type === ModeSelector)
    assert.ok(modeButtons(legacySelector).every(button => icon(button).props.viewBox === '0 0 24 24'), 'Appearance Settings retains legacy mode glyphs')
    slots = []; cursor = 0
    console.log('PASS approved Calendar toolbar vectors, paint, order, settings route and legacy settings selector (non-rendered)')
  }
  // Same five shared color roles as Unraid and UniFi. Today reuses accent/canvas.
  const anunnaki = {
    light: { background: '#FAF8F3', panel: '#EAE2D3', text: '#1C1B1A', accent: '#704718', selected: '#E5D3B7', todayBackground: '#704718', todayText: '#FAF8F3' },
    dark: { background: '#0C1420', panel: '#64442D', text: '#E9EFF6', accent: '#F1BE77', selected: '#533829', todayBackground: '#F1BE77', todayText: '#0C1420' }
  }
  const saved = { version: 1, mode: 'system', light: PRESETS.Coast.light, dark: PRESETS.Indigo.dark }
  const appearanceKey = 'kalends.appearance.v1', libraryKey = 'kalends.presets.v1'
  const library = { version: 1, revision: 1, entries: [{ name: 'aNuNnAkI', mode: 'light', palette: saved.light }] }
  const backing = new Map([[appearanceKey, saved], [libraryKey, library]])
  const writes = [], plain = value => JSON.parse(JSON.stringify(value))
  const ctx = { storage: {
    get: (key, fallback) => backing.get(key) ?? fallback,
    set: (key, value) => { writes.push(key); backing.set(key, value) }
  } }
  const store = appearanceStore(ctx)
  const settings = () => {
    cursor = 0
    return flatten(AppearanceSettings({ appearance: store.read(), store, ctx, activeMode: 'light' }))
  }
  const find = (type, pred) => settings().find(n => n.type === type && pred(n.props))
  const preview = () => find(PalettePreview, () => true).props
  const edit = mode => find('select', p => p['aria-label'] === 'Edit palette').props.onChange({ target: { value: mode } })
  const choose = () => {
    const chip = find('button', p => Array.isArray(p.children) && p.children.some(child => child?.props?.children === 'Anunnaki'))
    assert.ok(chip, 'Anunnaki must be available in Theme Maker for the selected mode')
    assert.equal(chip.props['aria-pressed'], false, 'preset is opt-in')
    chip.props.onClick()
  }
  assert.deepEqual(plain(preview().preview), plain(saved.light), 'opening Theme Maker shows the saved palette')
  choose()
  assert.deepEqual(plain(preview().preview), anunnaki.light)
  edit('dark')
  assert.deepEqual(plain(preview().preview), plain(saved.dark), 'light draft does not spill into dark')
  slots = [] // Close and reopen without applying either draft.
  assert.deepEqual(plain(preview().preview), plain(saved.light), 'abandoned preview is not persisted')
  assert.deepEqual(writes, [], 'opening and previewing never write appearance')
  for (const [mode, label, other] of [['light', 'Light', 'dark'], ['dark', 'Dark', 'light']]) {
    edit(mode)
    const untouched = plain(store.read()[other])
    const before = writes.length
    choose()
    const draft = preview()
    assert.deepEqual(plain(draft.preview), anunnaki[mode], `${label} matches the shared palette`)
    assert.equal(draft.errors.length, 0, `${label} contrast is accepted`)
    assert.equal(writes.length, before, 'selecting a preset only changes the preview')
    const apply = find('button', p => p.children === `Apply to ${label}`)
    assert.equal(apply.props.disabled, false)
    apply.props.onClick()
    assert.deepEqual(plain(store.read()[mode]), anunnaki[mode])
    assert.deepEqual(plain(store.read()[other]), untouched, 'Apply only saves the edited mode')
    assert.equal(store.read().mode, 'system', 'Apply does not switch the active mode')
  }
  assert.deepEqual(writes, [appearanceKey, appearanceKey])
  assert.deepEqual(plain(readLibrary(ctx).entries), plain(library.entries), 'existing custom Anunnaki name stays readable')
  console.log('PASS Anunnaki Light and Dark preview, contrast and explicit Apply (non-rendered)')
  slots = []; cursor = 0
  const render = n => flatten(n).map(n => typeof n.type === 'function' ? render(n.type(n.props)) : [n.props?.children].flat(Infinity).filter(v => typeof v !== 'object').join(' ')).flat().join(' ')
  const clock = clientClock(), grid = monthGrid(clock, '2026-11-03')
  const props = { mode: 'media', clock, grid, selected: '2026-11-03', today: '2026-11-03', select() {}, shift() {}, retry() {},
    enabled: true, checking: false, readiness: { feeds: { sonarr: 'ready', radarr: 'ready' } },
    mediaShown: { sonarr: true, radarr: true }, setMediaShown() {},
    sonarr: { state: 'unavailable', events: [] },
    radarr: { state: 'loaded', events: [{ id: 'm', title: 'Healthy film', start: '2026-11-03' }] } }
  const tree = SpecialPanel(props)
  const words = render(tree)
  assert.match(words, /Healthy film/)
  assert.match(words, /Sonarr unavailable/)
  assert.match(words, /partial results/)
  const waiting = render(SpecialPanel({ ...props, checking: true, readiness: null, sonarr: null, radarr: null }))
  assert.match(waiting, /Checking feed status/)
  assert.doesNotMatch(waiting, /0 releases|No items/)
  const unverified = SpecialPanel({ ...props, checking: true, readiness: null, sonarr: null, radarr: null })
  const dateButton = flatten(unverified).find(n => n.props?.className === 'caldav-date')
  assert.match(dateButton.props['aria-label'], /schedule not verified/)
  const off = render(SpecialPanel({ ...props, readiness: { feeds: { sonarr: 'off', radarr: 'not_configured' } }, sonarr: null, radarr: null }))
  assert.match(off, /No configured feeds are showing/)
  assert.doesNotMatch(off, /0 releases|No items/)
  const unavailable = render(SpecialPanel({ ...props, radarr: { state: 'unavailable', events: [] } }))
  assert.match(unavailable, /Release schedule unknown/)
  const pendingJobs = render(SpecialPanel({ ...props, mode: 'automations', automations: null }))
  assert.match(pendingJobs, /Checking scheduled runs/)
  assert.doesNotMatch(pendingJobs, /0 scheduled runs|No items/)
  assert(flatten(tree).some(n => n.props?.['data-calendar-day'] === '2026-11-03'), 'month grid retained')
  assert(flatten(tree).some(n => n.props?.className?.includes('kal-special-layout')), 'special split layout')
  const jobs = render(SpecialPanel({ ...props, mode: 'automations', automations: { state: 'loaded', events: [
    { id: 'a', title: 'Morning brief', start: '2026-11-03T12:30:00Z' }
  ] } }))
  assert.match(jobs, /Morning brief/)
  assert.match(jobs, /Next recorded scheduled run only/)
  console.log('PASS Indigo renderer local VM fixture (non-rendered)')
}
main().catch(error => { console.error(error); process.exitCode = 1 })
