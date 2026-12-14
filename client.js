window.__ModuleLoader__.load({
  id: '@local/dsh-bili-hot-digest',
  factory(require) {
    const React = require('react');
    const h = React.createElement;
    // configForms keys each form by the Loader entry id, which for a local bundle
    // installed via a patch is `include:<patchId>` — not the patch id alone. Keep
    // every observed spelling so the binding survives host variants.
    const ENTRY_IDS = ['include:bili-hot-digest', 'bili-hot-digest', '@local/dsh-bili-hot-digest'];
    const PANEL_ID = 'bili-hot-digest';
    const UNAVAILABLE = { status: 'unavailable', value: undefined, writable: false };

    const FIELDS = [
      { key: 'defaultCategory', label: '默认方向', type: 'select', options: ['AI', '科技', '游戏', '知识', '财经', '生活', '全部'] },
      { key: 'topN', label: '精选条数', type: 'number', min: 1, max: 50 },
      { key: 'pages', label: '翻页数', type: 'number', min: 1, max: 10 },
      { key: 'ps', label: '每页条数', type: 'number', min: 1, max: 50 },
      { key: 'timeoutMs', label: '请求超时(ms)', type: 'number', min: 1000 },
      { key: 'delayMs', label: '请求间隔(ms)', type: 'number', min: 0 },
      { key: 'retries', label: '重试次数', type: 'number', min: 0, max: 10 },
      { key: 'withSubtitle', label: '抓取字幕', type: 'boolean' },
    ];

    const css = `
      .bhd-page { box-sizing: border-box; padding: 26px 30px; max-width: 780px; }
      .bhd-head { display: flex; align-items: center; gap: 12px; margin-bottom: 22px; }
      .bhd-mark { width: 42px; height: 42px; display: grid; place-items: center; border-radius: 10px; background: var(--dsw-alias-fill-tertiary, rgba(127,127,127,0.12)); }
      .bhd-title { margin: 0; font-size: 20px; font-weight: 650; }
      .bhd-sub { margin: 3px 0 0; font-size: 13px; opacity: 0.7; }
      .bhd-card { border: 1px solid var(--dsw-alias-stroke, rgba(127,127,127,0.25)); border-radius: 12px; padding: 18px 22px; }
      .bhd-note { font-size: 13px; opacity: 0.7; margin: 0 0 16px; line-height: 1.6; }
      .bhd-row { display: flex; align-items: center; gap: 12px; min-height: 36px; font-size: 13px; }
      .bhd-row-label { flex: 0 0 150px; }
      .bhd-row-label.dirty { font-weight: 650; }
      .bhd-input, .bhd-select { min-width: 150px; padding: 5px 8px; border-radius: 6px; border: 1px solid var(--dsw-alias-stroke, rgba(127,127,127,0.3)); background: var(--dsw-alias-bg, transparent); color: inherit; }
      .bhd-actions { display: flex; align-items: center; gap: 14px; margin-top: 18px; }
      .bhd-btn { padding: 6px 18px; border-radius: 8px; border: 1px solid var(--dsw-alias-brand-primary, rgba(127,127,127,0.5)); background: var(--dsw-alias-brand-primary, transparent); color: var(--dsw-alias-on-brand, inherit); cursor: pointer; }
      .bhd-btn:disabled { opacity: 0.5; cursor: default; }
      .bhd-msg { font-size: 13px; opacity: 0.8; }
      .bhd-warn { color: var(--dsw-alias-error, #d93f0b); font-size: 13px; }
    `;

    // Sidebar rail icon; inherits host theme through CSS tokens.
    function BiliIcon(props) {
      const size = props && Number.isFinite(props.size) ? props.size : 20;
      const active = Boolean(props && props.active);
      const stroke = active ? 'var(--dsw-alias-brand-primary)' : 'currentColor';
      return h('svg', {
        viewBox: '0 0 64 64', width: size, height: size,
        'aria-hidden': true,
        style: { display: 'block', opacity: active ? 1 : 0.82 },
      },
        h('rect', { x: 8, y: 16, width: 48, height: 36, rx: 9, fill: 'none', stroke, strokeWidth: 4 }),
        h('path', { d: 'M23 11l8 7-8 7M41 11l-8 7 8 7', fill: 'none', stroke, strokeWidth: 3.6, strokeLinecap: 'round', strokeLinejoin: 'round' }),
        h('path', { d: 'M26 31h4M38 31h4', stroke, strokeWidth: 4, strokeLinecap: 'round' })
      );
    }

    // A tiny external store so the page follows the config service whether it is
    // available at apply time or injected later.
    let settingsRef = null;
    const listeners = new Set();
    const emit = () => { for (const l of Array.from(listeners)) { try { l(); } catch {} } };
    const subscribeStore = (l) => { listeners.add(l); return () => listeners.delete(l); };
    const getStore = () => settingsRef;

    function ConfigBody({ settings }) {
      const subscribe = React.useCallback(
        (fn) => (settings && typeof settings.subscribe === 'function') ? settings.subscribe(fn) : (() => {}),
        [settings]
      );
      const getSnapshot = React.useCallback(
        () => (settings && typeof settings.getSnapshot === 'function') ? settings.getSnapshot() : UNAVAILABLE,
        [settings]
      );
      const snap = React.useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
      const [drafts, setDrafts] = React.useState({});
      const [saving, setSaving] = React.useState(false);
      const [msg, setMsg] = React.useState('');

      const editable = Boolean(settings) && snap.status === 'ready';
      const edit = (key, value) => setDrafts((d) => ({ ...d, [key]: value }));
      const save = async () => {
        const entries = Object.entries(drafts);
        if (!entries.length || saving || !editable) return;
        setSaving(true);
        setMsg('');
        try {
          for (const [key, value] of entries) {
            const ok = await settings.set(key, value);
            if (ok === false) throw new Error('写入被拒绝：' + key);
          }
          const applied = settings.getSnapshot();
          const bad = entries.find(([key, value]) => applied?.value?.[key] !== value);
          if (bad) throw new Error('校验未通过：' + bad[0]);
          setDrafts({});
          setMsg('已保存并立即生效');
        } catch (err) {
          setMsg('保存失败：' + ((err && err.message) || String(err)));
        } finally {
          setSaving(false);
        }
      };

      const dirty = Object.keys(drafts).length > 0;
      return h('div', null,
        h('p', { className: 'bhd-note' }, '在这里改参数并保存，配置会立即写回插件、下次运行 B 站热门整理即生效。'),
        !editable ? h('p', { className: 'bhd-warn' }, '配置服务不可用，当前只能查看默认值。') : null,
        !snap.writable && editable ? h('p', { className: 'bhd-warn' }, '当前配置为只读。') : null,
        h('div', { className: 'bhd-card' },
          ...FIELDS.map((f) => {
            const base = (snap.value && snap.value[f.key] !== undefined) ? snap.value[f.key] : '';
            const cur = drafts[f.key] !== undefined ? drafts[f.key] : base;
            const changed = drafts[f.key] !== undefined;
            return h('label', { key: f.key, className: 'bhd-row' },
              h('span', { className: 'bhd-row-label' + (changed ? ' dirty' : '') }, f.label + (changed ? ' *' : '')),
              f.type === 'boolean'
                ? h('input', {
                    type: 'checkbox', className: 'bhd-input',
                    checked: !!cur, disabled: !editable || !snap.writable,
                    onChange: (e) => edit(f.key, e.target.checked),
                  })
                : f.type === 'select'
                  ? h('select', {
                      className: 'bhd-select', value: String(cur),
                      disabled: !editable || !snap.writable,
                      onChange: (e) => edit(f.key, e.target.value),
                    }, ...f.options.map((o) => h('option', { key: o, value: o }, o)))
                  : h('input', {
                      type: 'number', className: 'bhd-input',
                      value: cur, min: f.min, max: f.max,
                      disabled: !editable || !snap.writable,
                      onChange: (e) => edit(f.key, Number(e.target.value)),
                    })
            );
          }),
          h('div', { className: 'bhd-actions' },
            h('button', {
              type: 'button', className: 'bhd-btn',
              disabled: saving || !dirty || !editable || !snap.writable,
              onClick: save,
            }, saving ? '保存中…' : '保存配置'),
            h('span', { className: 'bhd-msg' }, msg)
          )
        )
      );
    }

    // Standalone page shown when the sidebar icon is clicked.
    function BiliPage() {
      const settings = React.useSyncExternalStore(subscribeStore, getStore, getStore);
      return h('div', { className: 'bhd-page', 'data-bili-hot-digest': 'page' },
        h('style', null, css),
        h('header', { className: 'bhd-head' },
          h('div', { className: 'bhd-mark' }, h(BiliIcon, { size: 26, active: true })),
          h('div', null,
            h('h1', { className: 'bhd-title' }, 'B站热门整理'),
            h('p', { className: 'bhd-sub' }, '配置面板 · 直接在此修改采集参数'))
        ),
        h(ConfigBody, { settings })
      );
    }

    return {
      inject: ['slots', 'configForms'],
      apply(ctx) {
        const slots = ctx.slots;

        // The host mirrors config forms asynchronously. whileServed fires on the
        // unserved→served edge and hands back the namespaces actually served, so a
        // form mounted after apply() still binds. A wrong/stale namespace is what
        // leaves the form stuck at status `unavailable` (the red notice in the UI).
        const forms = ctx.configForms || (typeof ctx.get === 'function' ? ctx.get('configForms') : null);
        const bind = (ns) => {
          settingsRef = ns && forms ? forms.get(ns) : null;
          emit();
        };
        if (forms && typeof forms.whileServed === 'function') {
          ctx.effect(() => forms.whileServed(ENTRY_IDS, (served) => {
            const ns = ENTRY_IDS.find((candidate) => served.has(candidate));
            bind(ns);
            return () => { settingsRef = null; emit(); };
          }), 'bili-hot-digest: config form binding');
        } else {
          let bound = false;
          for (const ns of ENTRY_IDS) {
            try {
              const form = forms && typeof forms.get === 'function' ? forms.get(ns) : null;
              if (form) { settingsRef = form; bound = true; break; }
            } catch (e) { /* this spelling is not served; try the next */ }
          }
          if (!bound) settingsRef = null;
          emit();
        }

        // Sidebar rail entry + standalone page: open the panel directly in the
        // client by clicking the icon, no trip through Settings.
        slots.inject('sidebar.panellist', () => slots.register({
          name: 'sidebar.panellist',
          id: PANEL_ID,
          order: 55,
          label: () => 'B站热门整理',
        }, BiliIcon));
        slots.inject('main', () => slots.register({ name: 'main', key: PANEL_ID }, BiliPage));
      },
    };
  },
});
