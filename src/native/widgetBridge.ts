import { WidgetOpenMode, WidgetStyle } from '../data/models';
import { RemoteMoodOverride } from '../data/remoteRepository';

interface YouWidgetNativePlugin {
  syncWidget(payload: {
    message: string;
    footer: string;
    alphaPercent: number;
    cornerRadiusDp: number;
    fontSizeSp: number;
    shape: string;
    bgColor: string;
    inkColor: string;
    openMode: string;
    moodOverride: string;
  }): Promise<{ ok?: boolean }>;
  setStatusBarStyle(payload: { bgColor: string; isDark: boolean }): Promise<{ ok?: boolean }>;
  showWordNotification(payload: { title: string; body: string }): Promise<{ shown?: boolean }>;
  pinWidget(): Promise<{ supported?: boolean }>;
  openExternalUrl(payload: { url: string }): Promise<{ opened?: boolean }>;
}

function getNativeWidgetPlugin(): YouWidgetNativePlugin | null {
  if (typeof window === 'undefined') return null;
  const cap = (
    window as unknown as {
      Capacitor?: {
        isNativePlatform?: () => boolean;
        Plugins?: { YouWidget?: YouWidgetNativePlugin };
      };
    }
  ).Capacitor;
  if (!cap?.isNativePlatform?.()) return null;
  return cap.Plugins?.YouWidget ?? null;
}

export async function syncNativeWidget(payload: {
  message: string;
  footer: string;
  style: WidgetStyle;
  bgColor: string;
  inkColor: string;
  openMode: WidgetOpenMode;
  moodOverride: RemoteMoodOverride;
}): Promise<void> {
  const plugin = getNativeWidgetPlugin();
  if (!plugin) return;
  try {
    await plugin.syncWidget({
      message: payload.message,
      footer: payload.footer,
      alphaPercent: payload.style.alphaPercent,
      cornerRadiusDp: payload.style.cornerRadiusDp,
      fontSizeSp: payload.style.fontSizeSp,
      shape: payload.style.shape,
      bgColor: payload.bgColor,
      inkColor: payload.inkColor,
      openMode: payload.openMode,
      moodOverride: payload.moodOverride,
    });
  } catch {
    // Ignore when native plugin is unavailable
  }
}

export async function syncNativeStatusBar(bgColor: string, isDark: boolean): Promise<void> {
  const plugin = getNativeWidgetPlugin();
  if (!plugin?.setStatusBarStyle) return;
  try {
    await plugin.setStatusBarStyle({ bgColor, isDark });
  } catch {
    // Ignore when native plugin is unavailable
  }
}

export async function notifyDiscreetWord(title: string, body: string): Promise<boolean> {
  const plugin = getNativeWidgetPlugin();
  if (plugin?.showWordNotification) {
    try {
      const res = await plugin.showWordNotification({ title, body });
      return Boolean(res?.shown);
    } catch {
      return false;
    }
  }
  if (typeof window !== 'undefined' && 'Notification' in window) {
    try {
      if (Notification.permission === 'granted') {
        new Notification(title, { body });
        return true;
      }
    } catch {
      // Ignore web notification errors
    }
  }
  return false;
}

export async function pinNativeWidget(): Promise<'pinned' | 'unsupported' | 'web'> {
  const plugin = getNativeWidgetPlugin();
  if (!plugin) return 'web';
  try {
    const res = await plugin.pinWidget();
    return res?.supported ? 'pinned' : 'unsupported';
  } catch {
    return 'unsupported';
  }
}

export async function openExternalUrlInBrowser(url: string): Promise<boolean> {
  const plugin = getNativeWidgetPlugin();
  if (!plugin?.openExternalUrl) return false;
  try {
    const res = await plugin.openExternalUrl({ url });
    return Boolean(res?.opened);
  } catch {
    return false;
  }
}
