import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { User } from 'firebase/auth';
import {
  ExternalLink,
  FileSpreadsheet,
  FolderSync,
  LogOut,
  CheckCircle2,
  AlertCircle,
  X,
} from 'lucide-react';
import {
  clearCachedToken,
  getAccessToken,
  googleSignIn,
  initAuth,
  logout,
} from './services/googleAuth';
import {
  appendService,
  createWorkshopSpreadsheet,
  fetchServices,
  getSpreadsheetMetadata,
  SheetsAuthError,
  updateService,
} from './services/googleSheets';
import {
  SavedSpreadsheetEntry,
  ServiceFormInput,
  ServiceRecord,
  SheetColumnMap,
  SpreadsheetInfo,
} from './types/service';
import { WorkshopHeroImage, WorkshopLogo } from './components/WorkshopLogo';
import { GoogleSignInButton } from './components/GoogleSignInButton';
import { ServiceForm } from './components/ServiceForm';
import { ServiceHistoryTable } from './components/ServiceHistoryTable';
import { ServiceDetailModal } from './components/ServiceDetailModal';
import {
  ConfirmActionModal,
  ConfirmDetailItem,
} from './components/ConfirmActionModal';
import { SheetSetupModal } from './components/SheetSetupModal';
import { formatCurrency, parseNumericValue } from './utils/workshopHelpers';

const STORAGE_SHEET_KEY = 'taller_precision_spreadsheet_id';
const STORAGE_RECENT_SHEETS_KEY = 'taller_precision_recent_sheets';

function readRecentSheets(): SavedSpreadsheetEntry[] {
  try {
    const raw = localStorage.getItem(STORAGE_RECENT_SHEETS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveRecentSheet(info: SpreadsheetInfo): SavedSpreadsheetEntry[] {
  const existing = readRecentSheets().filter((s) => s.id !== info.spreadsheetId);
  const next: SavedSpreadsheetEntry[] = [
    {
      id: info.spreadsheetId,
      title: info.title,
      spreadsheetUrl: info.spreadsheetUrl,
      lastUsedAt: new Date().toISOString(),
    },
    ...existing,
  ].slice(0, 10);
  localStorage.setItem(STORAGE_RECENT_SHEETS_KEY, JSON.stringify(next));
  return next;
}

const DEFAULT_COLUMN_MAP: SheetColumnMap = {
  idCol: 0,
  fechaCol: 1,
  clienteCol: 2,
  vehiculoCol: 3,
  placaCol: 4,
  procedimientoCol: 5,
  productosCol: 6,
  updatedCol: 7,
  estadoCol: 8,
  telefonoCol: 9,
  kilometrajeCol: 10,
  combustibleCol: 11,
  tecnicoCol: 12,
  manoDeObraCol: 13,
  totalCol: 14,
  notasCol: 15,
  totalCols: 16,
  hasHeader: true,
  needsExtendedHeaders: false,
};

type PendingConfirmation =
  | { kind: 'create-service'; data: ServiceFormInput }
  | { kind: 'update-service'; record: ServiceRecord }
  | { kind: 'create-sheet'; title: string };

export default function App() {
  const [needsAuth, setNeedsAuth] = useState(true);
  const [user, setUser] = useState<User | null>(null);
  const [isLoggingIn, setIsLoggingIn] = useState(false);

  const [currentSheet, setCurrentSheet] = useState<SpreadsheetInfo | null>(null);
  const [columnMap, setColumnMap] = useState<SheetColumnMap>(DEFAULT_COLUMN_MAP);
  const [recentSheets, setRecentSheets] = useState<SavedSpreadsheetEntry[]>(readRecentSheets);
  const [sheetModalOpen, setSheetModalOpen] = useState(false);
  const [sheetModalError, setSheetModalError] = useState<string | null>(null);

  const [records, setRecords] = useState<ServiceRecord[]>([]);
  const [loadingRecords, setLoadingRecords] = useState(false);
  const [resetFormTrigger, setResetFormTrigger] = useState(0);

  const [selectedRecord, setSelectedRecord] = useState<ServiceRecord | null>(null);
  const [detailMode, setDetailMode] = useState<'view' | 'edit'>('view');

  const [pendingConfirm, setPendingConfirm] = useState<PendingConfirmation | null>(null);
  const [mutating, setMutating] = useState(false);

  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  const clienteInputRef = useRef<HTMLInputElement | null>(null);

  const handleAuthExpired = useCallback((message?: string) => {
    clearCachedToken();
    setNeedsAuth(true);
    setFeedback({
      type: 'error',
      message: message || 'Tu sesión de Google expiró. Vuelve a iniciar sesión para continuar.',
    });
  }, []);

  const loadSheetData = useCallback(
    async (token: string, spreadsheetId: string) => {
      setLoadingRecords(true);
      try {
        const info = await getSpreadsheetMetadata(token, spreadsheetId);
        const { records: rows, columnMap: map } = await fetchServices(
          token,
          info.spreadsheetId,
          info.sheetName
        );
        setCurrentSheet(info);
        setColumnMap(map);
        setRecords(rows);
        localStorage.setItem(STORAGE_SHEET_KEY, info.spreadsheetId);
        setRecentSheets(saveRecentSheet(info));
        return true;
      } catch (err) {
        if (err instanceof SheetsAuthError) {
          handleAuthExpired(err.message);
          return false;
        }
        throw err;
      } finally {
        setLoadingRecords(false);
      }
    },
    [handleAuthExpired]
  );

  const bootstrapWorkspace = useCallback(
    async (token: string) => {
      const savedId = localStorage.getItem(STORAGE_SHEET_KEY);
      if (savedId) {
        try {
          const loaded = await loadSheetData(token, savedId);
          if (loaded) return;
        } catch {
          localStorage.removeItem(STORAGE_SHEET_KEY);
        }
      }

      setCurrentSheet(null);
      setRecords([]);
      setSheetModalOpen(true);
    },
    [loadSheetData]
  );

  useEffect(() => {
    const unsubscribe = initAuth(
      (authedUser, token) => {
        setUser(authedUser);
        setNeedsAuth(false);
        bootstrapWorkspace(token);
      },
      (existingUser) => {
        setUser(existingUser);
        setNeedsAuth(true);
      }
    );
    return () => unsubscribe();
  }, [bootstrapWorkspace]);

  const handleLogin = async () => {
    setIsLoggingIn(true);
    setFeedback(null);
    try {
      const result = await googleSignIn();
      setUser(result.user);
      setNeedsAuth(false);
      await bootstrapWorkspace(result.accessToken);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'No se pudo completar el inicio de sesión.';
      setFeedback({ type: 'error', message });
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    setUser(null);
    setNeedsAuth(true);
    setCurrentSheet(null);
    setRecords([]);
    setSelectedRecord(null);
    setPendingConfirm(null);
    setFeedback(null);
  };

  const handleRefreshRecords = async () => {
    if (!currentSheet) return;
    const token = await getAccessToken();
    if (!token) {
      handleAuthExpired();
      return;
    }
    try {
      await loadSheetData(token, currentSheet.spreadsheetId);
      setFeedback({
        type: 'success',
        message: 'Historial actualizado desde Google Sheets.',
      });
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'No se pudo actualizar el historial.';
      setFeedback({ type: 'error', message });
    }
  };

  const handleSelectExistingSheet = async (spreadsheetId: string) => {
    const token = await getAccessToken();
    if (!token) {
      setSheetModalOpen(false);
      handleAuthExpired();
      return;
    }
    setMutating(true);
    setSheetModalError(null);
    try {
      await loadSheetData(token, spreadsheetId);
      setSheetModalOpen(false);
      setFeedback({
        type: 'success',
        message: 'Hoja de Google Sheets conectada correctamente.',
      });
    } catch (err) {
      if (err instanceof SheetsAuthError) {
        setSheetModalOpen(false);
        handleAuthExpired(err.message);
      } else {
        setSheetModalError(
          err instanceof Error
            ? err.message
            : 'No se pudo abrir esa hoja de cálculo. Verifica los permisos.'
        );
      }
    } finally {
      setMutating(false);
    }
  };

  const executePendingMutation = async () => {
    if (!pendingConfirm) return;
    const token = await getAccessToken();
    if (!token) {
      setPendingConfirm(null);
      handleAuthExpired();
      return;
    }

    setMutating(true);
    try {
      if (pendingConfirm.kind === 'create-sheet') {
        const created = await createWorkshopSpreadsheet(token, pendingConfirm.title);
        localStorage.setItem(STORAGE_SHEET_KEY, created.spreadsheetId);
        setRecentSheets(saveRecentSheet(created));
        setCurrentSheet(created);
        setColumnMap(DEFAULT_COLUMN_MAP);
        setRecords([]);
        setSheetModalOpen(false);
        setPendingConfirm(null);
        setFeedback({
          type: 'success',
          message: `Hoja "${created.title}" creada y conectada en Google Sheets.`,
        });
      } else if (pendingConfirm.kind === 'create-service') {
        if (!currentSheet) {
          setPendingConfirm(null);
          setSheetModalOpen(true);
          return;
        }
        const { record: saved, nextColumnMap } = await appendService(
          token,
          currentSheet.spreadsheetId,
          currentSheet.sheetName,
          pendingConfirm.data,
          columnMap
        );
        setColumnMap(nextColumnMap);
        setRecords((prev) => [saved, ...prev]);
        setResetFormTrigger((n) => n + 1);
        setPendingConfirm(null);
        setFeedback({
          type: 'success',
          message: `Orden ${saved.id} (${saved.placa}) guardada en Google Sheets.`,
        });
      } else if (pendingConfirm.kind === 'update-service') {
        if (!currentSheet) {
          setPendingConfirm(null);
          return;
        }
        const { record: updated, nextColumnMap } = await updateService(
          token,
          currentSheet.spreadsheetId,
          currentSheet.sheetName,
          pendingConfirm.record,
          columnMap
        );
        setColumnMap(nextColumnMap);
        setRecords((prev) =>
          prev.map((item) =>
            item.rowNumber === updated.rowNumber ? updated : item
          )
        );
        setSelectedRecord(null);
        setPendingConfirm(null);
        setFeedback({
          type: 'success',
          message: `Orden ${updated.id} (fila ${updated.rowNumber}) actualizada en Google Sheets.`,
        });
      }
    } catch (err) {
      setPendingConfirm(null);
      if (err instanceof SheetsAuthError) {
        handleAuthExpired(err.message);
      } else {
        const message =
          err instanceof Error
            ? err.message
            : 'Ocurrió un error al guardar los datos en Google Sheets.';
        setFeedback({ type: 'error', message });
      }
    } finally {
      setMutating(false);
    }
  };

  const focusServiceForm = () => {
    const el = document.getElementById('registro-servicio');
    el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    setTimeout(() => clienteInputRef.current?.focus(), 200);
  };

  const scrollToSection = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const stats = useMemo(() => {
    const now = new Date();
    const monthPrefix = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    const activeOrders = records.filter(
      (r) => r.estado !== 'Listo para entrega' && r.estado !== 'Entregado'
    ).length;
    const readyOrders = records.filter((r) => r.estado === 'Listo para entrega').length;
    const monthRevenue = records
      .filter((r) => r.fecha.startsWith(monthPrefix))
      .reduce((acc, r) => acc + parseNumericValue(r.total), 0);
    return {
      total: records.length,
      activeOrders,
      readyOrders,
      monthRevenue: formatCurrency(monthRevenue),
    };
  }, [records]);

  const confirmModalConfig = useMemo<{
    title: string;
    description: string;
    details: ConfirmDetailItem[];
    confirmLabel: string;
  } | null>(() => {
    if (!pendingConfirm) return null;

    if (pendingConfirm.kind === 'create-sheet') {
      return {
        title: 'Crear nueva hoja de cálculo en Google Sheets',
        description:
          'Se creará una nueva hoja en Google Sheets con la pestaña "Servicios" y las columnas de taller.',
        details: [{ label: 'Nombre del archivo', value: pendingConfirm.title }],
        confirmLabel: 'Confirmar y crear hoja',
      };
    }

    if (pendingConfirm.kind === 'create-service') {
      const d = pendingConfirm.data;
      return {
        title: 'Confirmar orden de servicio',
        description: `Se agregará una nueva fila en "${currentSheet?.title || 'Google Sheets'}" (${currentSheet?.sheetName || 'Servicios'}).`,
        details: [
          { label: 'Cliente', value: d.telefono ? `${d.cliente} · ${d.telefono}` : d.cliente },
          { label: 'Vehículo', value: `${d.vehiculo} · ${d.placa}` },
          {
            label: 'Recepción',
            value: [d.fecha, d.kilometraje ? `${d.kilometraje} km` : '', d.combustible]
              .filter(Boolean)
              .join(' · '),
          },
          { label: 'Estado / Técnico', value: d.tecnico ? `${d.estado} · ${d.tecnico}` : d.estado },
          { label: 'Procedimiento', value: d.procedimiento },
          { label: 'Productos', value: d.productos },
          ...(d.total ? [{ label: 'Total estimado', value: d.total }] : []),
        ],
        confirmLabel: 'Confirmar y guardar',
      };
    }

    const r = pendingConfirm.record;
    return {
      title: 'Confirmar actualización en Google Sheets',
      description: `Se sobrescribirán los datos de la fila ${r.rowNumber} en la hoja "${currentSheet?.title || 'Google Sheets'}".`,
      details: [
        { label: 'Orden', value: `${r.id} · Fila ${r.rowNumber}` },
        { label: 'Estado / Técnico', value: r.tecnico ? `${r.estado} · ${r.tecnico}` : r.estado },
        { label: 'Cliente', value: r.telefono ? `${r.cliente} · ${r.telefono}` : r.cliente },
        { label: 'Vehículo / Placa', value: `${r.vehiculo} · ${r.placa}` },
        { label: 'Fecha', value: r.fecha },
        { label: 'Procedimiento', value: r.procedimiento },
        { label: 'Productos', value: r.productos },
        ...(r.total ? [{ label: 'Total', value: r.total }] : []),
      ],
      confirmLabel: 'Confirmar actualización',
    };
  }, [pendingConfirm, currentSheet]);

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      {/* Strict 3-Zone Top Bar */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-30 no-print">
        <div className="max-w-[1440px] mx-auto px-6 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Brand mark (single-line wordmark) */}
          <a
            href="#top"
            className="flex items-center gap-3 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-amber-700 rounded-md"
          >
            <WorkshopLogo size="sm" />
            <span className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
              Taller Precision
            </span>
          </a>

          {/* Zone 2: Concise single-line navigation links */}
          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600">
            <button
              type="button"
              onClick={() => (needsAuth ? handleLogin() : scrollToSection('registro-servicio'))}
              className="hover:text-slate-900 hover:underline underline-offset-8 decoration-amber-700 transition-colors whitespace-nowrap shrink-0"
            >
              Registrar servicio
            </button>
            <button
              type="button"
              onClick={() => (needsAuth ? handleLogin() : scrollToSection('historial-servicios'))}
              className="hover:text-slate-900 hover:underline underline-offset-8 decoration-amber-700 transition-colors whitespace-nowrap shrink-0"
            >
              Historial
            </button>
            <button
              type="button"
              onClick={() => {
                if (needsAuth) {
                  handleLogin();
                } else {
                  setSheetModalOpen(true);
                }
              }}
              className="hover:text-slate-900 hover:underline underline-offset-8 decoration-amber-700 transition-colors whitespace-nowrap shrink-0"
            >
              Google Sheet
            </button>
          </nav>

          {/* Zone 3: 1 Primary CTA */}
          <div className="shrink-0">
            {needsAuth ? (
              <button
                type="button"
                onClick={handleLogin}
                disabled={isLoggingIn}
                className="px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
              >
                {isLoggingIn ? 'Conectando...' : 'Conectar Google'}
              </button>
            ) : (
              <button
                type="button"
                onClick={focusServiceForm}
                className="px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
              >
                Nuevo servicio
              </button>
            )}
          </div>
        </div>
      </header>

      {needsAuth ? (
        /* Unauthenticated Welcome & Google Sign-In Gate */
        <main className="flex-1 max-w-[1440px] w-full mx-auto px-6 py-10 lg:py-16 flex items-center">
          <div className="w-full bg-white border border-slate-200 rounded-2xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
            <div className="lg:col-span-6 p-8 sm:p-12 lg:p-14 flex flex-col justify-between gap-10">
              <div className="space-y-6">
                <div className="flex items-center gap-4">
                  <WorkshopLogo size="lg" />
                  <div>
                    <p className="text-xs font-medium text-amber-700">
                      Mecánica Automotriz y Diagnóstico
                    </p>
                    <p className="font-display text-lg font-semibold text-slate-900">
                      Bitácora Digital de Taller
                    </p>
                  </div>
                </div>

                <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 leading-[1.15] [text-wrap:balance] max-w-xl">
                  Control de servicios automotrices sincronizado con Google Sheets
                </h1>

                <p className="text-base text-slate-600 leading-relaxed max-w-lg">
                  Registra cada ingreso con los datos de cliente, vehículo, placa, fecha, procedimiento y productos utilizados. Consulta y edita el historial directamente sobre tu propia hoja de cálculo.
                </p>

                <div className="pt-2 space-y-3">
                  <GoogleSignInButton onClick={handleLogin} loading={isLoggingIn} />
                  <p className="text-xs text-slate-500">
                    {user?.email
                      ? `Sesión detectada (${user.email}). Autoriza el acceso para sincronizar con Google Sheets.`
                      : 'Inicia sesión con tu cuenta de Google para crear o vincular la hoja de cálculo del taller.'}
                  </p>
                </div>

                {feedback && feedback.type === 'error' && (
                  <div className="p-3.5 text-sm text-red-800 bg-red-50 border border-red-200 rounded-lg flex items-start gap-2.5">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-700" />
                    <span>{feedback.message}</span>
                  </div>
                )}
              </div>

              <div className="pt-6 border-t border-slate-200 grid grid-cols-3 gap-6 text-xs">
                <div>
                  <p className="font-semibold text-slate-900">Recepción clara</p>
                  <p className="text-slate-500 mt-1">Cliente, vehículo, placa y fecha</p>
                </div>
                <div>
                  <p className="font-semibold text-slate-900">Detalle técnico</p>
                  <p className="text-slate-500 mt-1">Procedimiento e insumos usados</p>
                </div>
                <div>
                  <p className="font-semibold text-slate-900">Edición segura</p>
                  <p className="text-slate-500 mt-1">Consulta y actualiza cada fila</p>
                </div>
              </div>
            </div>

            <div className="lg:col-span-6 min-h-[340px] lg:min-h-[540px]">
              <WorkshopHeroImage />
            </div>
          </div>
        </main>
      ) : (
        /* Authenticated Workshop Workspace */
        <main className="flex-1 max-w-[1440px] w-full mx-auto px-6 py-8 space-y-6 no-print">
          {/* Workspace Toolbar: Account + Connected Google Sheet */}
          <div className="bg-white border border-slate-200 rounded-xl px-5 py-4 flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 min-w-0">
              <div className="flex items-center gap-3 min-w-0">
                <FileSpreadsheet className="w-5 h-5 text-emerald-700 shrink-0" />
                <div className="min-w-0">
                  <p className="text-xs text-slate-500">Hoja conectada en Google Sheets</p>
                  <p className="text-sm font-semibold text-slate-900 truncate">
                    {currentSheet
                      ? `${currentSheet.title} · Pestaña "${currentSheet.sheetName}"`
                      : 'Ninguna hoja seleccionada'}
                  </p>
                </div>
              </div>

              {user?.email && (
                <div className="hidden sm:block text-xs text-slate-500 border-l border-slate-200 pl-6">
                  <span>Cuenta: </span>
                  <span className="font-medium text-slate-800">{user.email}</span>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              {currentSheet && (
                <a
                  href={currentSheet.spreadsheetUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  Abrir en Sheets
                </a>
              )}
              <button
                type="button"
                onClick={() => setSheetModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap"
              >
                <FolderSync className="w-3.5 h-3.5" />
                Cambiar hoja
              </button>
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors whitespace-nowrap"
              >
                <LogOut className="w-3.5 h-3.5" />
                Cerrar sesión
              </button>
            </div>
          </div>

          {/* Summary Strip */}
          <div className="bg-white border border-slate-200 rounded-xl grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-slate-200">
            <div className="px-6 py-4">
              <p className="text-xs font-medium text-slate-500">En taller activos</p>
              <p className="font-display text-2xl font-bold text-slate-900 mt-1 tabular-nums">
                {stats.activeOrders}
              </p>
            </div>
            <div className="px-6 py-4">
              <p className="text-xs font-medium text-slate-500">Listos para entrega</p>
              <p className="font-display text-2xl font-bold text-emerald-700 mt-1 tabular-nums">
                {stats.readyOrders}
              </p>
            </div>
            <div className="px-6 py-4">
              <p className="text-xs font-medium text-slate-500">Facturación del mes</p>
              <p className="font-display text-2xl font-bold text-slate-900 mt-1 tabular-nums">
                {stats.monthRevenue}
              </p>
            </div>
            <div className="px-6 py-4">
              <p className="text-xs font-medium text-slate-500">Total órdenes históricas</p>
              <p className="font-display text-2xl font-bold text-slate-900 mt-1 tabular-nums">
                {stats.total}
              </p>
            </div>
          </div>

          {/* Feedback Banner */}
          {feedback && (
            <div
              className={`px-4 py-3 rounded-xl border flex items-center justify-between gap-4 text-sm ${
                feedback.type === 'success'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  : 'bg-red-50 border-red-200 text-red-900'
              }`}
              role="status"
            >
              <div className="flex items-center gap-2.5">
                {feedback.type === 'success' ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                ) : (
                  <AlertCircle className="w-4 h-4 text-red-700 shrink-0" />
                )}
                <span>{feedback.message}</span>
              </div>
              <button
                type="button"
                onClick={() => setFeedback(null)}
                className="p-1 rounded-md hover:bg-black/5 transition-colors"
                aria-label="Cerrar notificación"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* Main 2-Column Workspace: Intake Form + Service History */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
            <div className="xl:col-span-5">
              <ServiceForm
                disabled={!currentSheet || mutating}
                resetTrigger={resetFormTrigger}
                existingRecords={records}
                inputRef={clienteInputRef}
                onRequestSave={(data) =>
                  setPendingConfirm({ kind: 'create-service', data })
                }
                onInspectPrevious={(rec) => {
                  setDetailMode('view');
                  setSelectedRecord(rec);
                }}
              />
            </div>

            <div className="xl:col-span-7">
              <ServiceHistoryTable
                records={records}
                loading={loadingRecords}
                hasSheet={Boolean(currentSheet)}
                onRefresh={handleRefreshRecords}
                onInspect={(rec) => {
                  setDetailMode('view');
                  setSelectedRecord(rec);
                }}
                onEdit={(rec) => {
                  setDetailMode('edit');
                  setSelectedRecord(rec);
                }}
                onFocusForm={focusServiceForm}
              />
            </div>
          </div>
        </main>
      )}

      {/* Consult & Edit Service Modal */}
      <ServiceDetailModal
        record={selectedRecord}
        allRecords={records}
        initialMode={detailMode}
        onClose={() => setSelectedRecord(null)}
        onSelectRecord={(rec) => {
          setDetailMode('view');
          setSelectedRecord(rec);
        }}
        onRequestUpdate={(updatedRecord) =>
          setPendingConfirm({ kind: 'update-service', record: updatedRecord })
        }
      />

      {/* Google Sheet Setup / Switcher Modal */}
      <SheetSetupModal
        open={sheetModalOpen}
        canClose={Boolean(currentSheet)}
        currentSheet={currentSheet}
        recentSheets={recentSheets}
        busy={mutating}
        error={sheetModalError}
        onClose={() => setSheetModalOpen(false)}
        onSelectExisting={handleSelectExistingSheet}
        onCreateNew={(title) =>
          setPendingConfirm({ kind: 'create-sheet', title })
        }
      />

      {/* Explicit Confirmation Modal before Google Sheets writes/updates */}
      <ConfirmActionModal
        open={Boolean(confirmModalConfig)}
        title={confirmModalConfig?.title || ''}
        description={confirmModalConfig?.description || ''}
        details={confirmModalConfig?.details || []}
        confirmLabel={confirmModalConfig?.confirmLabel || 'Confirmar'}
        loading={mutating}
        onConfirm={executePendingMutation}
        onCancel={() => {
          if (!mutating) setPendingConfirm(null);
        }}
      />
    </div>
  );
}
