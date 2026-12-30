import { WidgetStyle } from '../data/models';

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
  }): Promise<{ ok?: boolean }>;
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
    });
  } catch {
    // Ignore when native plugin is unavailable
  }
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
