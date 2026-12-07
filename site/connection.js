const STORE_EXTENSION_ID = 'ldijmoknbnamjlegbeplefpmhhfmjakh';

export async function checkConnection({ runtime = globalThis.chrome?.runtime, origin = location.origin, timeoutMs = 2500 } = {}) {
  if (origin !== 'https://trysecretmenu.dev') return { state: 'other-origin' };
  if (typeof runtime?.sendMessage !== 'function') return { state: 'no-response' };
  return new Promise(resolve => {
    let settled = false;
    const finish = value => { if (!settled) { settled = true; clearTimeout(timer); resolve(value); } };
    const timer = setTimeout(() => finish({ state: 'no-response' }), timeoutMs);
    try {
      runtime.sendMessage(STORE_EXTENSION_ID, { type: 'secret-menu:onboarding-status', protocol: 1 }, response => {
        const error = runtime.lastError;
        if (error || response?.protocol !== 1 || !/^\d+(\.\d+){1,3}$/.test(response?.extensionVersion || '')
          || typeof response?.helperConnected !== 'boolean') return finish({ state: 'no-response' });
        finish({ state: 'responding', version: response.extensionVersion, helperConnected: response.helperConnected });
      });
    } catch { finish({ state: 'no-response' }); }
  });
}
