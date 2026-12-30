import { ArrowLeft } from 'lucide-react';
import { RemoteAdminPanel } from '../components/RemoteAdminPanel';
import { YouPaletteSpec } from '../theme/palettes';

interface RemoteEditorScreenProps {
  todayKey: string;
  palette: YouPaletteSpec;
  onClose: () => void;
  onRemoteChanged: () => void;
  onToast: (msg: string) => void;
}

export function RemoteEditorScreen({
  todayKey,
  palette,
  onClose,
  onRemoteChanged,
  onToast,
}: RemoteEditorScreenProps) {
  return (
    <div
      className="flex h-full w-full flex-col"
      style={{ backgroundColor: palette.background }}
    >
      <div className="mx-auto flex h-full w-full max-w-[620px] flex-col px-5 py-3">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onClose}
            aria-label="Retour"
            className="flex h-10 w-10 items-center justify-center rounded-full transition-colors hover:bg-black/5 cursor-pointer"
            style={{ color: palette.onBackground }}
          >
            <ArrowLeft size={22} />
          </button>
          <div className="min-w-0 flex-1">
            <h1
              className="font-display text-[22px] font-medium leading-[30px]"
              style={{ color: palette.onBackground }}
            >
              Messages &amp; dates
            </h1>
            <p className="text-[12px] leading-[17px]" style={{ color: palette.onSurfaceMuted }}>
              Gestion en ligne partagée
            </p>
          </div>
        </div>

        <div className="mt-3 flex min-h-0 flex-1 flex-col">
          <RemoteAdminPanel
            todayKey={todayKey}
            palette={palette}
            onRemoteChanged={onRemoteChanged}
            onToast={onToast}
          />
        </div>
      </div>
    </div>
  );
}
