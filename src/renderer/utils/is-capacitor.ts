/**
 * Detects whether the renderer is running inside a Capacitor native shell
 * (the Android app) rather than a normal browser or Electron.
 *
 * We probe the native bridges directly instead of relying only on
 * `window.Capacitor`, which the Android bridge can inject lazily and which is
 * briefly undefined during cold start.
 */
export const isCapacitorNative = () => {
    if (typeof window === 'undefined') {
        return false;
    }

    const win = window as typeof window & {
        androidBridge?: unknown;
        Capacitor?: { isNativePlatform?: () => boolean };
        webkit?: { messageHandlers?: { bridge?: unknown } };
    };

    if (win.androidBridge) {
        return true;
    }

    if (win.webkit?.messageHandlers?.bridge) {
        return true;
    }

    try {
        return win.Capacitor?.isNativePlatform?.() ?? false;
    } catch {
        return false;
    }
};
