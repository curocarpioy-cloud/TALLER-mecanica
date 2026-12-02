import { useState } from 'react';
import { FileSpreadsheet, Link2, Plus, X, ExternalLink } from 'lucide-react';
import { SavedSpreadsheetEntry, SpreadsheetInfo } from '../types/service';
import { extractSpreadsheetId } from '../services/googleSheets';

interface SheetSetupModalProps {
  open: boolean;
  canClose: boolean;
  currentSheet: SpreadsheetInfo | null;
  recentSheets: SavedSpreadsheetEntry[];
  busy: boolean;
  error: string | null;
  onClose: () => void;
  onSelectExisting: (spreadsheetId: string) => void;
  onCreateNew: (title: string) => void;
}

export function SheetSetupModal({
  open,
  canClose,
  currentSheet,
  recentSheets,
  busy,
  error,
  onClose,
  onSelectExisting,
  onCreateNew,
}: SheetSetupModalProps) {
  const [newTitle, setNewTitle] = useState('Taller Automotriz Precision — Servicios');
  const [sheetLinkInput, setSheetLinkInput] = useState('');
  const [linkError, setLinkError] = useState<string | null>(null);

  if (!open) return null;

  const handleConnectByLink = (e: React.FormEvent) => {
    e.preventDefault();
    const id = extractSpreadsheetId(sheetLinkInput);
    if (!id) {
      setLinkError(
        'Ingresa un enlace válido de Google Sheets o el identificador de la hoja.'
      );
      return;
    }
    setLinkError(null);
    onSelectExisting(id);
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-slate-950/50 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="sheet-setup-title"
    >
      <div className="w-full max-w-2xl bg-white border border-slate-200 rounded-xl shadow-xl overflow-hidden max-h-[90vh] flex flex-col">
        <div className="flex items-start justify-between gap-4 px-6 py-5 border-b border-slate-200">
          <div>
            <h2
              id="sheet-setup-title"
              className="font-display text-lg font-semibold text-slate-900"
            >
              Configurar hoja de Google Sheets
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              Crea una hoja nueva en Google Sheets o vincula una existente mediante su enlace o identificador.
            </p>
          </div>
          {canClose && (
            <button
              type="button"
              onClick={onClose}
              disabled={busy}
              className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-100 transition-colors"
              aria-label="Cerrar"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        <div className="p-6 space-y-6 overflow-y-auto">
          {error && (
            <div className="p-3.5 text-sm text-red-800 bg-red-50 border border-red-200 rounded-lg">
              {error}
            </div>
          )}

          {/* Create new Google Sheet */}
          <section className="space-y-3">
            <h3 className="text-sm font-semibold text-slate-900">
              Crear nueva hoja de cálculo
            </h3>
            <div className="flex flex-col sm:flex-row gap-3">
              <input
                type="text"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="Nombre de la hoja de cálculo"
                disabled={busy}
                className="flex-1 px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-amber-700 focus:ring-2 focus:ring-amber-700/15"
              />
              <button
                type="button"
                onClick={() => onCreateNew(newTitle)}
                disabled={busy || !newTitle.trim()}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
              >
                <Plus className="w-4 h-4" />
                Crear hoja en Sheets
              </button>
            </div>
          </section>

          <hr className="border-slate-200" />

          {/* Connect via URL or ID */}
          <section className="space-y-3">
            <h3 className="text-sm font-semibold text-slate-900">
              Vincular hoja existente mediante enlace o ID
            </h3>
            <form onSubmit={handleConnectByLink} className="flex flex-col sm:flex-row gap-3">
              <div className="relative flex-1">
                <Link2 className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={sheetLinkInput}
                  onChange={(e) => {
                    setSheetLinkInput(e.target.value);
                    if (linkError) setLinkError(null);
                  }}
                  placeholder="https://docs.google.com/spreadsheets/d/..."
                  disabled={busy}
                  className="w-full pl-10 pr-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-amber-700 focus:ring-2 focus:ring-amber-700/15"
                />
              </div>
              <button
                type="submit"
                disabled={busy || !sheetLinkInput.trim()}
                className="px-4 py-2.5 text-sm font-medium text-slate-900 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
              >
                Conectar enlace
              </button>
            </form>
            {linkError && <p className="text-xs text-red-700">{linkError}</p>}
          </section>

          {recentSheets.length > 0 && (
            <>
              <hr className="border-slate-200" />
              <section className="space-y-3">
                <h3 className="text-sm font-semibold text-slate-900">
                  Hojas recientes en este navegador
                </h3>
                <div className="divide-y divide-slate-200 border border-slate-200 rounded-lg overflow-hidden">
                  {recentSheets.map((item) => {
                    const isActive = currentSheet?.spreadsheetId === item.id;
                    return (
                      <div
                        key={item.id}
                        className="flex items-center justify-between gap-4 px-4 py-3 bg-white hover:bg-slate-50 transition-colors"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <FileSpreadsheet className="w-4 h-4 text-emerald-700 shrink-0" />
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-slate-900 truncate">
                              {item.title}
                            </p>
                            <p className="text-xs text-slate-500 tabular-nums">
                              Último uso: {new Date(item.lastUsedAt).toLocaleDateString('es-ES')}
                              {isActive ? ' · Conectada actualmente' : ''}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <a
                            href={item.spreadsheetUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="p-2 text-slate-400 hover:text-slate-700 rounded-md transition-colors"
                            title="Abrir en Google Sheets"
                          >
                            <ExternalLink className="w-4 h-4" />
                          </a>
                          <button
                            type="button"
                            onClick={() => onSelectExisting(item.id)}
                            disabled={busy}
                            className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                              isActive
                                ? 'bg-slate-100 text-slate-800 border border-slate-300'
                                : 'bg-white text-slate-900 border border-slate-300 hover:bg-slate-100'
                            }`}
                          >
                            {isActive ? 'Seleccionada' : 'Usar esta hoja'}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
