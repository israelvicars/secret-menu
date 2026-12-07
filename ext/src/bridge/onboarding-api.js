export const ONBOARDING_ORIGIN = "https://trysecretmenu.dev";

// This is deliberately separate from the tool/host request handlers. The demo
// can read two status fields, never proxy a command or enumerate browser data.
export function createOnboardingListener(getStatus) {
  return (message, sender, reply) => {
    if (sender?.id || sender?.frameId !== 0 || sender?.origin !== ONBOARDING_ORIGIN) return;
    try { if (new URL(sender.url).origin !== ONBOARDING_ORIGIN) return; } catch { return; }
    if (!message || message.type !== "secret-menu:onboarding-status" || message.protocol !== 1
      || Object.keys(message).some(key => !["type", "protocol"].includes(key))) return;
    const status = getStatus();
    reply({ protocol: 1, extensionVersion: status.extensionVersion, helperConnected: status.helperConnected === true });
    return false;
  };
}
