import { useEffect, useMemo, useState } from 'react';
import { History, Plus, RotateCcw, Trash2 } from 'lucide-react';
import {
  DEFAULT_INSPECTION_CHECKS,
  FUEL_LEVELS,
  InspectionCheck,
  InspectionState,
  ProductLineItem,
  SERVICE_STATUSES,
  ServiceFormInput,
  ServiceRecord,
  ServiceStatus,
} from '../types/service';
import {
  computePartsTotal,
  formatCurrency,
  formatMileageDisplay,
  parseNumericValue,
  serializeInspectionAndNotes,
  serializeProducts,
} from '../utils/workshopHelpers';

interface ServiceFormProps {
  disabled?: boolean;
  resetTrigger: number;
  existingRecords: ServiceRecord[];
  inputRef?: React.RefObject<HTMLInputElement | null>;
  onRequestSave: (data: ServiceFormInput) => void;
  onInspectPrevious?: (record: ServiceRecord) => void;
}

const PROCEDURE_PRESETS = [
  'Cambio de aceite y filtros',
  'Mantenimiento de frenos (del./tras.)',
  'Escaneo y diagnóstico electrónico',
  'Alineación, balanceo y rotación',
  'Afinamiento mayor de motor',
  'Revisión de suspensión y dirección',
  'Cambio de batería / sistema de carga',
  'Mantenimiento preventivo por kilometraje',
];

const PRODUCT_PRESETS: Array<{ nombre: string; unidad: string; precio: number }> = [
  { nombre: 'Aceite sintético 5W-30', unidad: 'L', precio: 14 },
  { nombre: 'Filtro de aceite', unidad: 'und', precio: 12 },
  { nombre: 'Filtro de aire', unidad: 'und', precio: 18 },
  { nombre: 'Pastillas de freno delanteras', unidad: 'jgo', precio: 45 },
  { nombre: 'Líquido refrigerante', unidad: 'L', precio: 9 },
  { nombre: 'Juego de bujías iridio', unidad: 'jgo', precio: 48 },
];

function getTodayIso(): string {
  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

export function ServiceForm({
  disabled = false,
  resetTrigger,
  existingRecords,
  inputRef,
  onRequestSave,
  onInspectPrevious,
}: ServiceFormProps) {
  const [cliente, setCliente] = useState('');
  const [telefono, setTelefono] = useState('');
  const [vehiculo, setVehiculo] = useState('');
  const [placa, setPlaca] = useState('');
  const [fecha, setFecha] = useState(getTodayIso);
  const [kilometraje, setKilometraje] = useState('');
  const [combustible, setCombustible] = useState('1/2');
  const [tecnico, setTecnico] = useState('');
  const [estado, setEstado] = useState<ServiceStatus>('En recepción');
  const [procedimiento, setProcedimiento] = useState('');

  // Structured product lines + optional manual notes
  const [productItems, setProductItems] = useState<ProductLineItem[]>([]);
  const [draftProductName, setDraftProductName] = useState('');
  const [draftProductQty, setDraftProductQty] = useState('1');
  const [draftProductUnit, setDraftProductUnit] = useState('und');
  const [draftProductPrice, setDraftProductPrice] = useState('');
  const [extraProductsText, setExtraProductsText] = useState('');

  const [manoDeObra, setManoDeObra] = useState('');
  const [checks, setChecks] = useState<InspectionCheck[]>(() =>
    DEFAULT_INSPECTION_CHECKS.map((c) => ({ ...c }))
  );
  const [observaciones, setObservaciones] = useState('');
  const [showReceptionChecks, setShowReceptionChecks] = useState(false);

  const [errors, setErrors] = useState<Partial<Record<keyof ServiceFormInput, string>>>({});

  const resetAll = () => {
    setCliente('');
    setTelefono('');
    setVehiculo('');
    setPlaca('');
    setFecha(getTodayIso());
    setKilometraje('');
    setCombustible('1/2');
    setTecnico('');
    setEstado('En recepción');
    setProcedimiento('');
    setProductItems([]);
    setDraftProductName('');
    setDraftProductQty('1');
    setDraftProductUnit('und');
    setDraftProductPrice('');
    setExtraProductsText('');
    setManoDeObra('');
    setChecks(DEFAULT_INSPECTION_CHECKS.map((c) => ({ ...c })));
    setObservaciones('');
    setErrors({});
  };

  useEffect(() => {
    if (resetTrigger > 0) {
      resetAll();
    }
  }, [resetTrigger]);

  // Detect returning vehicle by plate
  const matchingVehicleHistory = useMemo(() => {
    const cleanPlaca = placa.trim().toUpperCase();
    if (cleanPlaca.length < 4) return [];
    return existingRecords.filter(
      (r) => r.placa.trim().toUpperCase() === cleanPlaca
    );
  }, [placa, existingRecords]);

  const latestVehicleVisit = matchingVehicleHistory[0] || null;

  const knownTechnicians = useMemo(() => {
    const set = new Set<string>();
    existingRecords.forEach((r) => {
      if (r.tecnico.trim()) set.add(r.tecnico.trim());
    });
    return Array.from(set).slice(0, 6);
  }, [existingRecords]);

  const partsSubtotal = useMemo(() => computePartsTotal(productItems), [productItems]);
  const laborAmount = useMemo(() => parseNumericValue(manoDeObra), [manoDeObra]);
  const estimatedTotal = partsSubtotal + laborAmount;

  const handleAutofillFromPlate = () => {
    if (!latestVehicleVisit) return;
    if (!cliente.trim() && latestVehicleVisit.cliente) {
      setCliente(latestVehicleVisit.cliente);
    }
    if (!telefono.trim() && latestVehicleVisit.telefono) {
      setTelefono(latestVehicleVisit.telefono);
    }
    if (!vehiculo.trim() && latestVehicleVisit.vehiculo) {
      setVehiculo(latestVehicleVisit.vehiculo);
    }
    setErrors((p) => ({ ...p, cliente: undefined, vehiculo: undefined }));
  };

  const appendProcedure = (text: string) => {
    setProcedimiento((prev) => {
      const trimmed = prev.trim();
      if (!trimmed) return text;
      if (trimmed.toLowerCase().includes(text.toLowerCase())) return prev;
      return `${trimmed}\n- ${text}`;
    });
    if (errors.procedimiento) {
      setErrors((prev) => ({ ...prev, procedimiento: undefined }));
    }
  };

  const addProductLine = (
    nombre: string,
    cantidad = 1,
    unidad = 'und',
    precioUnitario = 0
  ) => {
    const clean = nombre.trim();
    if (!clean) return;
    setProductItems((prev) => [
      ...prev,
      {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        nombre: clean,
        cantidad: cantidad > 0 ? cantidad : 1,
        unidad: unidad.trim() || 'und',
        precioUnitario: precioUnitario >= 0 ? precioUnitario : 0,
      },
    ]);
  };

  const handleAddDraftProduct = () => {
    if (!draftProductName.trim()) return;
    addProductLine(
      draftProductName,
      parseFloat(draftProductQty) || 1,
      draftProductUnit,
      parseFloat(draftProductPrice) || 0
    );
    setDraftProductName('');
    setDraftProductQty('1');
    setDraftProductUnit('und');
    setDraftProductPrice('');
  };

  const handleUpdateProductLine = (
    id: string,
    patch: Partial<ProductLineItem>
  ) => {
    setProductItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, ...patch } : item))
    );
  };

  const handleRemoveProductLine = (id: string) => {
    setProductItems((prev) => prev.filter((item) => item.id !== id));
  };

  const setCheckState = (id: string, nextState: InspectionState) => {
    setChecks((prev) =>
      prev.map((c) => (c.id === id ? { ...c, state: nextState } : c))
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const nextErrors: Partial<Record<keyof ServiceFormInput, string>> = {};

    if (!cliente.trim()) nextErrors.cliente = 'Ingresa el nombre del cliente.';
    if (!vehiculo.trim()) nextErrors.vehiculo = 'Ingresa el vehículo (marca, modelo y año).';
    if (!placa.trim()) nextErrors.placa = 'Ingresa la placa del vehículo.';
    if (!fecha.trim()) nextErrors.fecha = 'Selecciona la fecha de ingreso.';
    if (!procedimiento.trim()) {
      nextErrors.procedimiento = 'Describe el procedimiento a realizar.';
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    const structuredProducts = serializeProducts(productItems);
    const manualProducts = extraProductsText.trim();
    const combinedProducts = [structuredProducts, manualProducts]
      .filter(Boolean)
      .join('\n');

    const serializedNotes = serializeInspectionAndNotes(checks, observaciones);

    setErrors({});
    onRequestSave({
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
      productos: combinedProducts || 'Sin productos registrados',
      manoDeObra: laborAmount > 0 ? formatCurrency(laborAmount) : '',
      total: estimatedTotal > 0 ? formatCurrency(estimatedTotal) : '',
      notas: serializedNotes,
    });
  };

  return (
    <section
      id="registro-servicio"
      className="bg-white border border-slate-200 rounded-xl overflow-hidden"
    >
      <div className="px-6 py-5 border-b border-slate-200 flex items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-lg font-semibold text-slate-900">
            Nueva orden de servicio
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Recepción de vehículo, diagnóstico, repuestos y liquidación.
          </p>
        </div>
        <button
          type="button"
          onClick={resetAll}
          disabled={disabled}
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors whitespace-nowrap shrink-0"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          Limpiar
        </button>
      </div>

      <form onSubmit={handleSubmit} className="p-6 space-y-5" noValidate>
        {/* Plate + Date + Vehicle lookup alert */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label
              htmlFor="placa-input"
              className="block text-xs font-medium text-slate-700 mb-1.5"
            >
              Placa *
            </label>
            <input
              id="placa-input"
              type="text"
              value={placa}
              onChange={(e) => {
                setPlaca(e.target.value.toUpperCase());
                if (errors.placa) setErrors((p) => ({ ...p, placa: undefined }));
              }}
              placeholder="ABC-456"
              disabled={disabled}
              className="w-full px-3.5 py-2.5 text-sm font-mono font-semibold tracking-wider uppercase bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-amber-700 focus:ring-2 focus:ring-amber-700/15"
            />
            {errors.placa && <p className="text-xs text-red-700 mt-1">{errors.placa}</p>}
          </div>

          <div>
            <label
              htmlFor="fecha-input"
              className="block text-xs font-medium text-slate-700 mb-1.5"
            >
              Fecha de ingreso *
            </label>
            <input
              id="fecha-input"
              type="date"
              value={fecha}
              onChange={(e) => {
                setFecha(e.target.value);
                if (errors.fecha) setErrors((p) => ({ ...p, fecha: undefined }));
              }}
              disabled={disabled}
              className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:border-amber-700 focus:ring-2 focus:ring-amber-700/15"
            />
            {errors.fecha && <p className="text-xs text-red-700 mt-1">{errors.fecha}</p>}
          </div>
        </div>

        {/* Returning Vehicle Notice */}
        {latestVehicleVisit && (
          <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-start gap-2.5 min-w-0">
              <History className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
              <div className="text-xs text-slate-700 min-w-0">
                <p className="font-semibold text-slate-900 tabular-nums">
                  Vehículo recurrente · {matchingVehicleHistory.length}{' '}
                  {matchingVehicleHistory.length === 1 ? 'servicio previo' : 'servicios previos'}
                </p>
                <p className="text-slate-600 mt-0.5 truncate">
                  Último: {latestVehicleVisit.fecha || 'Sin fecha'}
                  {latestVehicleVisit.kilometraje
                    ? ` · ${formatMileageDisplay(latestVehicleVisit.kilometraje)}`
                    : ''}
                  {latestVehicleVisit.cliente ? ` · ${latestVehicleVisit.cliente}` : ''}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleAutofillFromPlate}
                className="px-2.5 py-1.5 text-xs font-medium text-slate-900 bg-white border border-slate-300 rounded-md hover:bg-slate-100 transition-colors whitespace-nowrap"
              >
                Autocompletar cliente
              </button>
              {onInspectPrevious && (
                <button
                  type="button"
                  onClick={() => onInspectPrevious(latestVehicleVisit)}
                  className="px-2.5 py-1.5 text-xs font-medium text-amber-800 hover:underline whitespace-nowrap"
                >
                  Ver último
                </button>
              )}
            </div>
          </div>
        )}

        {/* Client & Phone */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label
              htmlFor="cliente-input"
              className="block text-xs font-medium text-slate-700 mb-1.5"
            >
              Cliente *
            </label>
            <input
              ref={inputRef}
              id="cliente-input"
              type="text"
              value={cliente}
              onChange={(e) => {
                setCliente(e.target.value);
                if (errors.cliente) setErrors((p) => ({ ...p, cliente: undefined }));
              }}
              placeholder="Ej. Carlos Mendoza"
              disabled={disabled}
              className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-amber-700 focus:ring-2 focus:ring-amber-700/15"
            />
            {errors.cliente && <p className="text-xs text-red-700 mt-1">{errors.cliente}</p>}
          </div>

          <div>
            <label
              htmlFor="telefono-input"
              className="block text-xs font-medium text-slate-700 mb-1.5"
            >
              Teléfono / WhatsApp
            </label>
            <input
              id="telefono-input"
              type="tel"
              value={telefono}
              onChange={(e) => setTelefono(e.target.value)}
              placeholder="Ej. +51 987 654 321"
              disabled={disabled}
              className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-amber-700 focus:ring-2 focus:ring-amber-700/15"
            />
          </div>
        </div>

        {/* Vehicle, Mileage, Fuel */}
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-4">
          <div className="sm:col-span-6">
            <label
              htmlFor="vehiculo-input"
              className="block text-xs font-medium text-slate-700 mb-1.5"
            >
              Vehículo (marca, modelo y año) *
            </label>
            <input
              id="vehiculo-input"
              type="text"
              value={vehiculo}
              onChange={(e) => {
                setVehiculo(e.target.value);
                if (errors.vehiculo) setErrors((p) => ({ ...p, vehiculo: undefined }));
              }}
              placeholder="Ej. Toyota Corolla 2021"
              disabled={disabled}
              className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-amber-700 focus:ring-2 focus:ring-amber-700/15"
            />
            {errors.vehiculo && (
              <p className="text-xs text-red-700 mt-1">{errors.vehiculo}</p>
            )}
          </div>

          <div className="sm:col-span-3">
            <label
              htmlFor="kilometraje-input"
              className="block text-xs font-medium text-slate-700 mb-1.5"
            >
              Kilometraje (km)
            </label>
            <input
              id="kilometraje-input"
              type="number"
              min="0"
              value={kilometraje}
              onChange={(e) => setKilometraje(e.target.value)}
              placeholder="84500"
              disabled={disabled}
              className="w-full px-3 py-2.5 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-amber-700 focus:ring-2 focus:ring-amber-700/15"
            />
          </div>

          <div className="sm:col-span-3">
            <label
              htmlFor="combustible-select"
              className="block text-xs font-medium text-slate-700 mb-1.5"
            >
              Combustible
            </label>
            <select
              id="combustible-select"
              value={combustible}
              onChange={(e) => setCombustible(e.target.value)}
              disabled={disabled}
              className="w-full px-3 py-2.5 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:border-amber-700 focus:ring-2 focus:ring-amber-700/15"
            >
              {FUEL_LEVELS.map((lvl) => (
                <option key={lvl} value={lvl}>
                  {lvl}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Status & Assigned Mechanic */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label
              htmlFor="estado-select"
              className="block text-xs font-medium text-slate-700 mb-1.5"
            >
              Estado de la orden
            </label>
            <select
              id="estado-select"
              value={estado}
              onChange={(e) => setEstado(e.target.value as ServiceStatus)}
              disabled={disabled}
              className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:border-amber-700 focus:ring-2 focus:ring-amber-700/15"
            >
              {SERVICE_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="tecnico-input"
              className="block text-xs font-medium text-slate-700 mb-1.5"
            >
              Mecánico asignado
            </label>
            <input
              id="tecnico-input"
              type="text"
              list="mecanicos-conocidos"
              value={tecnico}
              onChange={(e) => setTecnico(e.target.value)}
              placeholder="Ej. Luis Ramírez"
              disabled={disabled}
              className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-amber-700 focus:ring-2 focus:ring-amber-700/15"
            />
            {knownTechnicians.length > 0 && (
              <datalist id="mecanicos-conocidos">
                {knownTechnicians.map((name) => (
                  <option key={name} value={name} />
                ))}
              </datalist>
            )}
          </div>
        </div>

        {/* Procedure */}
        <div>
          <label
            htmlFor="procedimiento-input"
            className="block text-xs font-medium text-slate-700 mb-1.5"
          >
            Procedimiento que se le va a realizar *
          </label>
          <textarea
            id="procedimiento-input"
            rows={3}
            value={procedimiento}
            onChange={(e) => {
              setProcedimiento(e.target.value);
              if (errors.procedimiento) {
                setErrors((p) => ({ ...p, procedimiento: undefined }));
              }
            }}
            placeholder="Describe el trabajo técnico, diagnóstico o reparación a realizar..."
            disabled={disabled}
            className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-amber-700 focus:ring-2 focus:ring-amber-700/15 resize-y"
          />
          {errors.procedimiento && (
            <p className="text-xs text-red-700 mt-1">{errors.procedimiento}</p>
          )}
          <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1.5">
            {PROCEDURE_PRESETS.map((preset) => (
              <button
                key={preset}
                type="button"
                disabled={disabled}
                onClick={() => appendProcedure(preset)}
                className="text-xs text-slate-600 hover:text-amber-700 underline decoration-slate-300 hover:decoration-amber-700 underline-offset-2 transition-colors whitespace-nowrap"
              >
                + {preset}
              </button>
            ))}
          </div>
        </div>

        {/* Products / Parts Builder */}
        <div className="pt-2 border-t border-slate-100 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <label className="block text-xs font-medium text-slate-700">
              Productos y repuestos utilizados
            </label>
            {partsSubtotal > 0 && (
              <span className="text-xs font-mono tabular-nums text-slate-600">
                Repuestos: {formatCurrency(partsSubtotal)}
              </span>
            )}
          </div>

          {/* Add line item controls */}
          <div className="grid grid-cols-12 gap-2">
            <input
              type="text"
              value={draftProductName}
              onChange={(e) => setDraftProductName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAddDraftProduct();
                }
              }}
              placeholder="Repuesto o insumo"
              disabled={disabled}
              className="col-span-12 sm:col-span-5 px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-amber-700"
            />
            <input
              type="number"
              min="0.5"
              step="0.5"
              value={draftProductQty}
              onChange={(e) => setDraftProductQty(e.target.value)}
              placeholder="Cant."
              disabled={disabled}
              aria-label="Cantidad"
              className="col-span-4 sm:col-span-2 px-2.5 py-2 text-xs font-mono tabular-nums bg-slate-50 border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:bg-white focus:border-amber-700"
            />
            <select
              value={draftProductUnit}
              onChange={(e) => setDraftProductUnit(e.target.value)}
              disabled={disabled}
              aria-label="Unidad"
              className="col-span-4 sm:col-span-2 px-2 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:bg-white focus:border-amber-700"
            >
              <option value="und">und</option>
              <option value="L">L</option>
              <option value="jgo">jgo</option>
              <option value="gal">gal</option>
              <option value="m">m</option>
            </select>
            <input
              type="number"
              min="0"
              step="0.01"
              value={draftProductPrice}
              onChange={(e) => setDraftProductPrice(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAddDraftProduct();
                }
              }}
              placeholder="Precio $"
              disabled={disabled}
              aria-label="Precio unitario"
              className="col-span-4 sm:col-span-2 px-2.5 py-2 text-xs font-mono tabular-nums bg-slate-50 border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-amber-700"
            />
            <button
              type="button"
              onClick={handleAddDraftProduct}
              disabled={disabled || !draftProductName.trim()}
              className="col-span-12 sm:col-span-1 inline-flex items-center justify-center py-2 px-2 text-xs font-medium text-slate-800 bg-slate-100 border border-slate-300 rounded-lg hover:bg-slate-200 disabled:opacity-50 transition-colors"
              title="Añadir producto"
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>

          {/* Quick preset products */}
          <div className="flex flex-wrap gap-x-3 gap-y-1.5">
            {PRODUCT_PRESETS.map((preset) => (
              <button
                key={preset.nombre}
                type="button"
                disabled={disabled}
                onClick={() => addProductLine(preset.nombre, 1, preset.unidad, preset.precio)}
                className="text-xs text-slate-600 hover:text-amber-700 underline decoration-slate-300 hover:decoration-amber-700 underline-offset-2 transition-colors whitespace-nowrap"
              >
                + {preset.nombre}
              </button>
            ))}
          </div>

          {/* Added product lines */}
          {productItems.length > 0 && (
            <div className="border border-slate-200 rounded-lg divide-y divide-slate-200 overflow-hidden">
              {productItems.map((item) => (
                <div
                  key={item.id}
                  className="px-3 py-2 bg-slate-50/70 flex flex-wrap sm:flex-nowrap items-center justify-between gap-2 text-xs"
                >
                  <span className="font-medium text-slate-900 flex-1 min-w-[140px]">
                    {item.nombre}
                  </span>
                  <div className="flex items-center gap-2 shrink-0">
                    <input
                      type="number"
                      min="0.5"
                      step="0.5"
                      value={item.cantidad}
                      onChange={(e) =>
                        handleUpdateProductLine(item.id, {
                          cantidad: parseFloat(e.target.value) || 1,
                        })
                      }
                      aria-label={`Cantidad de ${item.nombre}`}
                      className="w-14 px-2 py-1 font-mono tabular-nums bg-white border border-slate-300 rounded text-right"
                    />
                    <span className="text-slate-500 w-7">{item.unidad}</span>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={item.precioUnitario || ''}
                      placeholder="0.00"
                      onChange={(e) =>
                        handleUpdateProductLine(item.id, {
                          precioUnitario: parseFloat(e.target.value) || 0,
                        })
                      }
                      aria-label={`Precio de ${item.nombre}`}
                      className="w-20 px-2 py-1 font-mono tabular-nums bg-white border border-slate-300 rounded text-right"
                    />
                    <span className="font-mono tabular-nums text-slate-800 w-16 text-right">
                      {formatCurrency(item.cantidad * item.precioUnitario)}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleRemoveProductLine(item.id)}
                      className="p-1 text-slate-400 hover:text-red-700 rounded transition-colors"
                      aria-label={`Eliminar ${item.nombre}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Optional free-text products */}
          <textarea
            id="productos-input"
            rows={2}
            value={extraProductsText}
            onChange={(e) => setExtraProductsText(e.target.value)}
            placeholder="Notas adicionales de insumos o códigos de repuesto (opcional)..."
            disabled={disabled}
            className="w-full px-3.5 py-2 text-xs bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-amber-700 focus:ring-2 focus:ring-amber-700/15 resize-y"
          />
        </div>

        {/* Reception Checklist & Technician Notes (Collapsible to keep form uncluttered) */}
        <div className="pt-2 border-t border-slate-100 space-y-3">
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={() => setShowReceptionChecks((v) => !v)}
              className="text-xs font-medium text-slate-700 hover:text-amber-700 underline decoration-slate-300 underline-offset-4 transition-colors"
            >
              {showReceptionChecks
                ? 'Ocultar inspección rápida de puntos'
                : '+ Agregar inspección rápida y observaciones'}
            </button>
            <span className="text-xs text-slate-400 tabular-nums">
              {checks.filter((c) => c.state !== 'na').length} revisados
            </span>
          </div>

          {showReceptionChecks && (
            <div className="space-y-3 pt-1">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {checks.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-2 px-3 py-2 border border-slate-200 rounded-lg bg-slate-50/50"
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

              <textarea
                rows={2}
                value={observaciones}
                onChange={(e) => setObservaciones(e.target.value)}
                placeholder="Fallas reportadas por el cliente, testigos encendidos (Check Engine, ABS) o detalles de carrocería..."
                disabled={disabled}
                className="w-full px-3.5 py-2 text-xs bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-amber-700"
              />
            </div>
          )}
        </div>

        {/* Labor & Total Summary */}
        <div className="pt-3 border-t border-slate-200 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-36">
              <label
                htmlFor="mano-obra-input"
                className="block text-xs font-medium text-slate-700 mb-1"
              >
                Mano de obra ($)
              </label>
              <input
                id="mano-obra-input"
                type="number"
                min="0"
                step="0.01"
                value={manoDeObra}
                onChange={(e) => setManoDeObra(e.target.value)}
                placeholder="0.00"
                disabled={disabled}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:border-amber-700"
              />
            </div>

            <div>
              <p className="text-xs text-slate-500">Total estimado</p>
              <p className="font-display text-xl font-bold text-slate-900 tabular-nums">
                {formatCurrency(estimatedTotal)}
              </p>
            </div>
          </div>

          <button
            type="submit"
            disabled={disabled}
            className="w-full sm:w-auto px-5 py-2.5 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-50 transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-amber-700 focus-visible:outline-offset-2"
          >
            Guardar orden en Sheets
          </button>
        </div>
      </form>
    </section>
  );
}
