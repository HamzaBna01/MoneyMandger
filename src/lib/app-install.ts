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

const standaloneQuery = "(display-mode: standalone), (display-mode: minimal-ui), (display-mode: window-controls-overlay)";

function standalone() {
  return (navigator as Navigator & { standalone?: boolean }).standalone
    || matchMedia(standaloneQuery).matches;
}

function installed() {
  window.barakahInstallPrompt = undefined;
  window.barakahInstalled = true;
  window.dispatchEvent(new Event("barakah-install-change"));
}

export function listenForInstall() {
  if ("serviceWorker" in navigator && window.isSecureContext) {
    const register = () => {
      void navigator.serviceWorker.register("/sw.js").catch(() => {
        // Manual installation remains available if registration fails.
      });
    };
    if (document.readyState === "complete") register();
    else window.addEventListener("load", register, { once: true });
  }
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
