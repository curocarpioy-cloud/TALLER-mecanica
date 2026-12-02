import { useEffect, useMemo, useState } from 'react';
import { Check, Copy, Pencil, Printer, X } from 'lucide-react';
import {
  DEFAULT_INSPECTION_CHECKS,
  FUEL_LEVELS,
  InspectionCheck,
  InspectionState,
  SERVICE_STATUSES,
  ServiceRecord,
  ServiceStatus,
} from '../types/service';
import {
  formatMileageDisplay,
  getStatusTextStyle,
  parseInspectionAndNotes,
  serializeInspectionAndNotes,
} from '../utils/workshopHelpers';
import { WorkshopLogo } from './WorkshopLogo';

interface ServiceDetailModalProps {
  record: ServiceRecord | null;
  allRecords: ServiceRecord[];
  initialMode: 'view' | 'edit';
  onClose: () => void;
  onSelectRecord: (record: ServiceRecord) => void;
  onRequestUpdate: (updatedRecord: ServiceRecord) => void;
}

export function ServiceDetailModal({
  record,
  allRecords,
  initialMode,
  onClose,
  onSelectRecord,
  onRequestUpdate,
}: ServiceDetailModalProps) {
  const [mode, setMode] = useState<'view' | 'edit'>(initialMode);
  const [copied, setCopied] = useState(false);

  const [cliente, setCliente] = useState('');
  const [telefono, setTelefono] = useState('');
  const [vehiculo, setVehiculo] = useState('');
  const [placa, setPlaca] = useState('');
  const [fecha, setFecha] = useState('');
  const [kilometraje, setKilometraje] = useState('');
  const [combustible, setCombustible] = useState('1/2');
  const [tecnico, setTecnico] = useState('');
  const [estado, setEstado] = useState<ServiceStatus>('En recepción');
  const [procedimiento, setProcedimiento] = useState('');
  const [productos, setProductos] = useState('');
  const [manoDeObra, setManoDeObra] = useState('');
  const [total, setTotal] = useState('');
  const [checks, setChecks] = useState<InspectionCheck[]>(() =>
    DEFAULT_INSPECTION_CHECKS.map((c) => ({ ...c }))
  );
  const [observations, setObservations] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (record) {
      setMode(initialMode);
      setCliente(record.cliente);
      setTelefono(record.telefono);
      setVehiculo(record.vehiculo);
      setPlaca(record.placa);
      setFecha(record.fecha);
      setKilometraje(record.kilometraje);
      setCombustible(record.combustible || '1/2');
      setTecnico(record.tecnico);
      setEstado(record.estado);
      setProcedimiento(record.procedimiento);
      setProductos(record.productos);
      setManoDeObra(record.manoDeObra);
      setTotal(record.total);
      const parsed = parseInspectionAndNotes(record.notas);
      setChecks(parsed.checks);
      setObservations(parsed.observations);
      setError(null);
      setCopied(false);
    }
  }, [record, initialMode]);

  useEffect(() => {
    if (!record) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [record, onClose]);

  const parsedViewNotes = useMemo(
    () => (record ? parseInspectionAndNotes(record.notas) : null),
    [record]
  );

  const otherVisitsForPlate = useMemo(() => {
    if (!record || !record.placa.trim()) return [];
    const targetPlate = record.placa.trim().toUpperCase();
    return allRecords.filter(
      (r) =>
        r.rowNumber !== record.rowNumber &&
        r.placa.trim().toUpperCase() === targetPlate
    );
  }, [record, allRecords]);

  if (!record) return null;

  const handleCopySummary = async () => {
    const summary = [
      `Orden de Trabajo ${record.id} (${record.estado})`,
      `Fecha: ${record.fecha}`,
      `Cliente: ${record.cliente}${record.telefono ? ` · Tel: ${record.telefono}` : ''}`,
      `Vehículo: ${record.vehiculo} · Placa: ${record.placa}`,
      record.kilometraje ? `Kilometraje: ${formatMileageDisplay(record.kilometraje)}` : '',
      record.tecnico ? `Mecánico: ${record.tecnico}` : '',
      `Procedimiento: ${record.procedimiento}`,
      `Productos utilizados:\n${record.productos}`,
      record.total ? `Total: ${record.total}` : '',
    ]
      .filter(Boolean)
      .join('\n');

    try {
      await navigator.clipboard.writeText(summary);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard API may be unavailable
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const setCheckState = (id: string, nextState: InspectionState) => {
    setChecks((prev) =>
      prev.map((c) => (c.id === id ? { ...c, state: nextState } : c))
    );
  };

  const handleSaveSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (
      !cliente.trim() ||
      !vehiculo.trim() ||
      !placa.trim() ||
      !fecha.trim() ||
      !procedimiento.trim()
    ) {
      setError('Completa todos los campos obligatorios antes de guardar.');
      return;
    }

    setError(null);
    onRequestUpdate({
      ...record,
      cliente: cliente.trim(),
      telefono: telefono.trim(),
      vehiculo: vehiculo.trim(),
      placa: placa.trim().toUpperCase(),
      fecha: fecha.trim(),
      kilometraje: kilometraje.trim(),
      combustible,
      tecnico: tecnico.trim(),
      estado,
      procedimiento: procedimiento.trim(),
      productos: productos.trim() || 'Sin productos registrados',
      manoDeObra: manoDeObra.trim(),
      total: total.trim(),
      notas: serializeInspectionAndNotes(checks, observations),
    });
  };

  const productLines = record.productos
    .split(/\n/)
    .map((item) => item.trim())
    .filter(Boolean);

  const activeChecksView =
    parsedViewNotes?.checks.filter((c) => c.state !== 'na') || [];

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-slate-950/50 backdrop-blur-[2px] print-only-modal"
      role="dialog"
      aria-modal="true"
      aria-labelledby="detail-modal-title"
    >
      <div className="w-full max-w-3xl bg-white border border-slate-200 rounded-xl shadow-xl overflow-hidden max-h-[92vh] flex flex-col print-only-card">
        {/* Modal Header */}
        <div className="flex items-start justify-between gap-4 px-6 py-5 border-b border-slate-200">
          <div className="flex items-center gap-3.5">
            <WorkshopLogo size="sm" />
            <div>
              <p className="text-xs font-mono text-slate-500 tabular-nums">
                {record.id} · Fila {record.rowNumber} en Google Sheets
              </p>
              <h2
                id="detail-modal-title"
                className="font-display text-xl font-semibold text-slate-900 mt-0.5"
              >
                {mode === 'edit'
                  ? `Editar orden ${record.id}`
                  : `${record.placa} — ${record.vehiculo}`}
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-100 transition-colors no-print"
            aria-label="Cerrar ventana"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {mode === 'view' ? (
          <>
            <div className="p-6 space-y-6 overflow-y-auto">
              {/* Primary reception metadata grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-5 pb-5 border-b border-slate-200">
                <div>
                  <p className="text-xs font-medium text-slate-500">Estado</p>
                  <p className={`text-sm font-semibold mt-1 ${getStatusTextStyle(record.estado)}`}>
                    {record.estado}
                  </p>
                </div>
                <div>
                  <p className="text-xs font-medium text-slate-500">Fecha de ingreso</p>
                  <p className="text-sm font-mono tabular-nums text-slate-900 mt-1">
                    {record.fecha || '—'}
                  </p>
                </div>
                <div>
                  <p className="text-xs font-medium text-slate-500">Kilometraje · Comb.</p>
                  <p className="text-sm font-mono tabular-nums text-slate-900 mt-1">
                    {formatMileageDisplay(record.kilometraje)}
                    {record.combustible ? ` · ${record.combustible}` : ''}
                  </p>
                </div>
                <div>
                  <p className="text-xs font-medium text-slate-500">Mecánico asignado</p>
                  <p className="text-sm font-medium text-slate-900 mt-1">
                    {record.tecnico || 'Sin asignar'}
                  </p>
                </div>
              </div>

              {/* Client & Vehicle */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-5 pb-5 border-b border-slate-100">
                <div>
                  <p className="text-xs font-medium text-slate-500">Cliente</p>
                  <p className="text-sm font-semibold text-slate-900 mt-1">
                    {record.cliente || '—'}
                  </p>
                </div>
                <div>
                  <p className="text-xs font-medium text-slate-500">Teléfono / WhatsApp</p>
                  <p className="text-sm font-mono tabular-nums text-slate-900 mt-1">
                    {record.telefono || '—'}
                  </p>
                </div>
                <div>
                  <p className="text-xs font-medium text-slate-500">Vehículo y placa</p>
                  <p className="text-sm text-slate-900 mt-1">
                    {record.vehiculo} ·{' '}
                    <span className="font-mono font-semibold">{record.placa}</span>
                  </p>
                </div>
              </div>

              {/* Procedure */}
              <div>
                <h3 className="text-xs font-medium text-slate-500 mb-2">
                  Procedimiento realizado
                </h3>
                <p className="text-sm text-slate-900 leading-relaxed whitespace-pre-line">
                  {record.procedimiento || '—'}
                </p>
              </div>

              {/* Products / Parts */}
              <div>
                <h3 className="text-xs font-medium text-slate-500 mb-2">
                  Productos y repuestos utilizados
                </h3>
                {productLines.length > 0 ? (
                  <ul className="space-y-1.5 text-sm text-slate-900 list-disc list-inside">
                    {productLines.map((line, index) => (
                      <li key={`${line}-${index}`}>{line}</li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-sm text-slate-500">Sin productos registrados</p>
                )}
              </div>

              {/* Inspection & Technician notes */}
              {(activeChecksView.length > 0 || parsedViewNotes?.observations) && (
                <div className="pt-4 border-t border-slate-100 space-y-3">
                  <h3 className="text-xs font-medium text-slate-500">
                    Inspección de puntos y observaciones
                  </h3>
                  {activeChecksView.length > 0 && (
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs">
                      {activeChecksView.map((chk) => (
                        <div
                          key={chk.id}
                          className="flex items-center justify-between px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg"
                        >
                          <span className="text-slate-700 font-medium">{chk.label}</span>
                          <span
                            className={`font-semibold ${
                              chk.state === 'ok' ? 'text-emerald-700' : 'text-amber-700'
                            }`}
                          >
                            {chk.state === 'ok' ? 'OK' : 'Revisar'}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                  {parsedViewNotes?.observations && (
                    <p className="text-sm text-slate-800 whitespace-pre-line leading-relaxed">
                      {parsedViewNotes.observations}
                    </p>
                  )}
                </div>
              )}

              {/* Totals */}
              {(record.manoDeObra || record.total) && (
                <div className="pt-4 border-t border-slate-200 flex flex-wrap items-center justify-end gap-8">
                  {record.manoDeObra && (
                    <div className="text-right">
                      <p className="text-xs text-slate-500">Mano de obra</p>
                      <p className="font-mono text-sm font-semibold tabular-nums text-slate-900 mt-0.5">
                        {record.manoDeObra}
                      </p>
                    </div>
                  )}
                  {record.total && (
                    <div className="text-right">
                      <p className="text-xs text-slate-500">Total del servicio</p>
                      <p className="font-display text-xl font-bold tabular-nums text-slate-900">
                        {record.total}
                      </p>
                    </div>
                  )}
                </div>
              )}

              {/* Previous visits for same plate */}
              {otherVisitsForPlate.length > 0 && (
                <div className="pt-4 border-t border-slate-100 no-print">
                  <h3 className="text-xs font-medium text-slate-500 mb-2">
                    Otros servicios registrados para la placa {record.placa}
                  </h3>
                  <div className="divide-y divide-slate-200 border border-slate-200 rounded-lg overflow-hidden">
                    {otherVisitsForPlate.slice(0, 4).map((visit) => (
                      <button
                        key={`${visit.rowNumber}-${visit.id}`}
                        type="button"
                        onClick={() => onSelectRecord(visit)}
                        className="w-full text-left px-3.5 py-2.5 bg-white hover:bg-slate-50 flex items-center justify-between gap-4 text-xs transition-colors"
                      >
                        <div className="min-w-0">
                          <span className="font-mono tabular-nums font-medium text-slate-900">
                            {visit.fecha}
                          </span>
                          <span className="text-slate-400 mx-1.5">·</span>
                          <span className="text-slate-700 truncate">
                            {visit.procedimiento}
                          </span>
                        </div>
                        <span className="font-mono tabular-nums text-slate-500 shrink-0">
                          {visit.kilometraje ? formatMileageDisplay(visit.kilometraje) : visit.id}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {record.ultimaActualizacion && (
                <p className="text-xs text-slate-500 font-mono tabular-nums pt-2 border-t border-slate-100">
                  Última actualización: {record.ultimaActualizacion}
                </p>
              )}
            </div>

            <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3 no-print">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleCopySummary}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-100 transition-colors whitespace-nowrap"
                >
                  {copied ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-700" />
                      Copiado
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      Copiar resumen
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={handlePrint}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-100 transition-colors whitespace-nowrap"
                >
                  <Printer className="w-3.5 h-3.5" />
                  Imprimir orden
                </button>
              </div>

              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-100 transition-colors whitespace-nowrap"
                >
                  Cerrar
                </button>
                <button
                  type="button"
                  onClick={() => setMode('edit')}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  Editar registro
                </button>
              </div>
            </div>
          </>
        ) : (
          <form onSubmit={handleSaveSubmit} className="flex flex-col flex-1 overflow-hidden">
            <div className="p-6 space-y-4 overflow-y-auto">
              {error && (
                <div className="p-3 text-xs text-red-800 bg-red-50 border border-red-200 rounded-lg">
                  {error}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Estado de la orden
                  </label>
                  <select
                    value={estado}
                    onChange={(e) => setEstado(e.target.value as ServiceStatus)}
                    className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:border-amber-700"
                  >
                    {SERVICE_STATUSES.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Mecánico asignado
                  </label>
                  <input
                    type="text"
                    value={tecnico}
                    onChange={(e) => setTecnico(e.target.value)}
                    placeholder="Nombre del técnico"
                    className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:border-amber-700"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Cliente *
                  </label>
                  <input
                    type="text"
                    value={cliente}
                    onChange={(e) => setCliente(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:border-amber-700"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Teléfono / WhatsApp
                  </label>
                  <input
                    type="tel"
                    value={telefono}
                    onChange={(e) => setTelefono(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:border-amber-700"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Vehículo *
                  </label>
                  <input
                    type="text"
                    value={vehiculo}
                    onChange={(e) => setVehiculo(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:border-amber-700"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Placa *
                  </label>
                  <input
                    type="text"
                    value={placa}
                    onChange={(e) => setPlaca(e.target.value.toUpperCase())}
                    className="w-full px-3.5 py-2.5 text-sm font-mono uppercase tracking-wider bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:border-amber-700"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Fecha *
                  </label>
                  <input
                    type="date"
                    value={fecha}
                    onChange={(e) => setFecha(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:border-amber-700"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">
                      Kilometraje
                    </label>
                    <input
                      type="text"
                      value={kilometraje}
                      onChange={(e) => setKilometraje(e.target.value)}
                      className="w-full px-3 py-2.5 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:border-amber-700"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">
                      Combustible
                    </label>
                    <select
                      value={combustible}
                      onChange={(e) => setCombustible(e.target.value)}
                      className="w-full px-3 py-2.5 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:border-amber-700"
                    >
                      {FUEL_LEVELS.map((lvl) => (
                        <option key={lvl} value={lvl}>
                          {lvl}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Procedimiento realizado *
                  </label>
                  <textarea
                    rows={3}
                    value={procedimiento}
                    onChange={(e) => setProcedimiento(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:border-amber-700"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Productos y repuestos utilizados
                  </label>
                  <textarea
                    rows={3}
                    value={productos}
                    onChange={(e) => setProductos(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:border-amber-700"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Mano de obra
                  </label>
                  <input
                    type="text"
                    value={manoDeObra}
                    onChange={(e) => setManoDeObra(e.target.value)}
                    placeholder="$0.00"
                    className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:border-amber-700"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Total del servicio
                  </label>
                  <input
                    type="text"
                    value={total}
                    onChange={(e) => setTotal(e.target.value)}
                    placeholder="$0.00"
                    className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:border-amber-700"
                  />
                </div>

                {/* Inspection checklist edit */}
                <div className="sm:col-span-2 pt-2 border-t border-slate-100 space-y-2.5">
                  <p className="text-xs font-medium text-slate-700">
                    Inspección de puntos del vehículo
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {checks.map((item) => (
                      <div
                        key={item.id}
                        className="flex items-center justify-between gap-2 px-3 py-1.5 border border-slate-200 rounded-lg bg-slate-50/50"
                      >
                        <span className="text-xs font-medium text-slate-800">{item.label}</span>
                        <div className="flex items-center gap-1 bg-slate-100 p-0.5 rounded-md">
                          {(['ok', 'atencion', 'na'] as InspectionState[]).map((st) => (
                            <button
                              key={st}
                              type="button"
                              onClick={() => setCheckState(item.id, st)}
                              className={`px-2 py-1 text-[11px] font-medium rounded transition-colors ${
                                item.state === st
                                  ? st === 'ok'
                                    ? 'bg-white text-emerald-700 shadow-sm'
                                    : st === 'atencion'
                                      ? 'bg-white text-amber-700 shadow-sm'
                                      : 'bg-white text-slate-700 shadow-sm'
                                  : 'text-slate-500 hover:text-slate-800'
                              }`}
                            >
                              {st === 'ok' ? 'OK' : st === 'atencion' ? 'Revisar' : 'N/A'}
                            </button>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Observaciones técnicas
                  </label>
                  <textarea
                    rows={2}
                    value={observations}
                    onChange={(e) => setObservations(e.target.value)}
                    placeholder="Notas de diagnóstico, recomendaciones o fallas detectadas..."
                    className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:border-amber-700"
                  />
                </div>
              </div>
            </div>

            <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setMode('view')}
                className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-100 transition-colors whitespace-nowrap"
              >
                Volver a consulta
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap"
              >
                Guardar cambios
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
