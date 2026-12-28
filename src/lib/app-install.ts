interface InstallPrompt extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

declare global {
  interface Window {
    barakahInstallPrompt?: InstallPrompt;
    barakahInstalled?: boolean;
  }
}

const preference = "barakah-install";
const standaloneQuery = "(display-mode: standalone), (display-mode: minimal-ui), (display-mode: window-controls-overlay)";

function standalone() {
  return (navigator as Navigator & { standalone?: boolean }).standalone
    || matchMedia(standaloneQuery).matches;
}

function remember(value: string) {
  try {
    localStorage.setItem(preference, value);
  } catch {
    // Installation still works with site storage disabled.
  }
}

export function snoozeInstall() {
  remember(String(Date.now() + 14 * 86400000));
}

export function installSnoozed() {
  try {
    const value = localStorage.getItem(preference);
    return value === "installed" || Number(value) > Date.now();
  } catch {
    return false;
  }
}

function installed() {
  window.barakahInstallPrompt = undefined;
  window.barakahInstalled = true;
  remember("installed");
  window.dispatchEvent(new Event("barakah-install-change"));
}

export function listenForInstall() {
  if (standalone()) remember("installed");
  window.addEventListener("beforeinstallprompt", event => {
    event.preventDefault();
    window.barakahInstallPrompt = event as InstallPrompt;
    window.barakahInstalled = false;
    window.dispatchEvent(new Event("barakah-install-change"));
  });
  window.addEventListener("appinstalled", installed);
}

export function subscribeInstall(update: () => void) {
  const display = matchMedia(standaloneQuery);
  window.addEventListener("barakah-install-change", update);
  display.addEventListener("change", update);
  return () => {
    window.removeEventListener("barakah-install-change", update);
    display.removeEventListener("change", update);
  };
}

export function installMode() {
  if (!window.isSecureContext || standalone() || window.barakahInstalled) return null;
  if (window.barakahInstallPrompt) return "native";
  const ua = navigator.userAgent;
  if (/iPhone|iPad|iPod/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)) return "ios";
  if (/Android/.test(ua)) return "android";
  if (/Macintosh/.test(ua) && /Safari/.test(ua) && !/Chrome/.test(ua)) return "mac";
  return "desktop";
}

export async function promptInstall() {
  const event = window.barakahInstallPrompt;
  if (!event) return;
  window.barakahInstallPrompt = undefined;
  try {
    // Keep this call in the user's click handler. Each event can only be used once.
    await event.prompt();
    const { outcome } = await event.userChoice;
    if (outcome === "accepted") installed();
  } finally {
    window.dispatchEvent(new Event("barakah-install-change"));
  }
}
