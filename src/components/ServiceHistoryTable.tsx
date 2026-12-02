import { useMemo, useState } from 'react';
import { Eye, Pencil, RefreshCw, Search } from 'lucide-react';
import { ServiceRecord } from '../types/service';
import { formatMileageDisplay, getStatusTextStyle } from '../utils/workshopHelpers';

interface ServiceHistoryTableProps {
  records: ServiceRecord[];
  loading: boolean;
  hasSheet: boolean;
  onRefresh: () => void;
  onInspect: (record: ServiceRecord) => void;
  onEdit: (record: ServiceRecord) => void;
  onFocusForm: () => void;
}

type StatusFilter = 'all' | 'active' | 'ready' | 'delivered';
type DateFilter = 'all' | 'month' | 'today';

function getTodayIso(): string {
  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

export function ServiceHistoryTable({
  records,
  loading,
  hasSheet,
  onRefresh,
  onInspect,
  onEdit,
  onFocusForm,
}: ServiceHistoryTableProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [dateFilter, setDateFilter] = useState<DateFilter>('all');

  const todayIso = getTodayIso();
  const monthPrefix = todayIso.slice(0, 7);

  const filteredRecords = useMemo(() => {
    const q = search.trim().toLowerCase();
    return records.filter((rec) => {
      if (dateFilter === 'today' && rec.fecha !== todayIso) return false;
      if (dateFilter === 'month' && !rec.fecha.startsWith(monthPrefix)) return false;

      if (statusFilter === 'active') {
        if (
          rec.estado === 'Listo para entrega' ||
          rec.estado === 'Entregado'
        ) {
          return false;
        }
      } else if (statusFilter === 'ready' && rec.estado !== 'Listo para entrega') {
        return false;
      } else if (statusFilter === 'delivered' && rec.estado !== 'Entregado') {
        return false;
      }

      if (!q) return true;
      return (
        rec.cliente.toLowerCase().includes(q) ||
        rec.telefono.toLowerCase().includes(q) ||
        rec.vehiculo.toLowerCase().includes(q) ||
        rec.placa.toLowerCase().includes(q) ||
        rec.tecnico.toLowerCase().includes(q) ||
        rec.procedimiento.toLowerCase().includes(q) ||
        rec.productos.toLowerCase().includes(q) ||
        rec.id.toLowerCase().includes(q) ||
        rec.estado.toLowerCase().includes(q)
      );
    });
  }, [records, search, statusFilter, dateFilter, todayIso, monthPrefix]);

  return (
    <section
      id="historial-servicios"
      className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col"
    >
      <div className="px-6 py-5 border-b border-slate-200 flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-lg font-semibold text-slate-900">
              Órdenes y historial de taller
            </h2>
            <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
              {filteredRecords.length} de {records.length} órdenes sincronizadas
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              {(
                [
                  ['all', 'Todas'],
                  ['active', 'En taller'],
                  ['ready', 'Listos'],
                  ['delivered', 'Entregados'],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setStatusFilter(key)}
                  className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    statusFilter === key
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <select
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value as DateFilter)}
              aria-label="Filtrar por fecha"
              className="px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-amber-700"
            >
              <option value="all">Todas las fechas</option>
              <option value="month">Este mes</option>
              <option value="today">Hoy</option>
            </select>

            <button
              type="button"
              onClick={onRefresh}
              disabled={loading || !hasSheet}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
              title="Recargar desde Google Sheets"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              Actualizar
            </button>
          </div>
        </div>

        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por placa, cliente, vehículo, mecánico, procedimiento o repuesto..."
            disabled={!hasSheet}
            className="w-full pl-10 pr-4 py-2 text-sm bg-slate-50 border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-amber-700 focus:ring-2 focus:ring-amber-700/15"
          />
        </div>
      </div>

      {loading ? (
        <div className="p-6 space-y-3" aria-label="Cargando historial">
          {[1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="h-14 bg-slate-100 rounded-lg animate-pulse" />
          ))}
        </div>
      ) : !hasSheet ? (
        <div className="px-6 py-16 text-center">
          <p className="text-sm font-medium text-slate-900">
            No hay una hoja de Google Sheets conectada
          </p>
          <p className="text-sm text-slate-500 mt-1 max-w-md mx-auto">
            Conecta o crea una hoja de cálculo para comenzar a guardar y consultar el historial del taller.
          </p>
        </div>
      ) : records.length === 0 ? (
        <div className="px-6 py-16 text-center">
          <p className="text-sm font-medium text-slate-900">
            Aún no hay órdenes registradas en esta hoja
          </p>
          <p className="text-sm text-slate-500 mt-1 max-w-md mx-auto">
            Registra el primer servicio en el formulario para verlo reflejado aquí y en Google Sheets.
          </p>
          <button
            type="button"
            onClick={onFocusForm}
            className="mt-5 px-4 py-2 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors"
          >
            Registrar primera orden
          </button>
        </div>
      ) : filteredRecords.length === 0 ? (
        <div className="px-6 py-14 text-center">
          <p className="text-sm font-medium text-slate-900">
            No se encontraron órdenes con esos criterios
          </p>
          <p className="text-sm text-slate-500 mt-1">
            Prueba ajustando los términos de búsqueda o los filtros de estado y fecha.
          </p>
          <button
            type="button"
            onClick={() => {
              setSearch('');
              setStatusFilter('all');
              setDateFilter('all');
            }}
            className="mt-4 px-3.5 py-2 text-xs font-medium text-slate-800 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors"
          >
            Limpiar filtros
          </button>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                <th className="py-3 pl-6 pr-3 whitespace-nowrap">Fecha / Orden</th>
                <th className="py-3 px-3 whitespace-nowrap">Vehículo y placa</th>
                <th className="py-3 px-3 whitespace-nowrap">Cliente</th>
                <th className="py-3 px-3 whitespace-nowrap">Trabajo y estado</th>
                <th className="py-3 px-3 text-right whitespace-nowrap">Total</th>
                <th className="py-3 pl-3 pr-6 text-right whitespace-nowrap">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-sm">
              {filteredRecords.map((record) => (
                <tr
                  key={`${record.rowNumber}-${record.id}`}
                  onClick={() => onInspect(record)}
                  className="hover:bg-slate-50/90 transition-colors cursor-pointer"
                >
                  <td className="py-3.5 pl-6 pr-3 align-top whitespace-nowrap">
                    <p className="font-mono text-xs tabular-nums text-slate-900">
                      {record.fecha || '—'}
                    </p>
                    <p className="font-mono text-[11px] tabular-nums text-slate-500 mt-0.5">
                      {record.id}
                    </p>
                  </td>
                  <td className="py-3.5 px-3 align-top max-w-[190px]">
                    <p className="font-mono text-xs font-semibold tracking-wider text-slate-900">
                      {record.placa || '—'}
                    </p>
                    <p className="text-xs font-medium text-slate-800 truncate mt-0.5">
                      {record.vehiculo || 'Sin vehículo'}
                    </p>
                    {record.kilometraje && (
                      <p className="text-[11px] font-mono tabular-nums text-slate-500 mt-0.5">
                        {formatMileageDisplay(record.kilometraje)}
                      </p>
                    )}
                  </td>
                  <td className="py-3.5 px-3 align-top max-w-[160px]">
                    <p className="font-medium text-slate-900 truncate">
                      {record.cliente || 'Sin cliente'}
                    </p>
                    {record.telefono && (
                      <p className="text-xs font-mono tabular-nums text-slate-500 truncate mt-0.5">
                        {record.telefono}
                      </p>
                    )}
                  </td>
                  <td className="py-3.5 px-3 align-top max-w-[240px]">
                    <p className={`text-xs font-semibold ${getStatusTextStyle(record.estado)}`}>
                      {record.estado}
                      {record.tecnico ? ` · ${record.tecnico}` : ''}
                    </p>
                    <p className="text-xs text-slate-700 line-clamp-2 leading-snug mt-0.5">
                      {record.procedimiento || '—'}
                    </p>
                  </td>
                  <td className="py-3.5 px-3 align-top text-right whitespace-nowrap">
                    <span className="font-mono text-xs font-medium tabular-nums text-slate-900">
                      {record.total || '—'}
                    </span>
                  </td>
                  <td
                    className="py-3.5 pl-3 pr-6 align-top text-right whitespace-nowrap"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="inline-flex items-center justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => onInspect(record)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:border-slate-300 hover:bg-slate-100 transition-colors whitespace-nowrap"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        Consultar
                      </button>
                      <button
                        type="button"
                        onClick={() => onEdit(record)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-amber-800 bg-amber-50/70 border border-amber-200/80 rounded-md hover:bg-amber-100/80 transition-colors whitespace-nowrap"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        Editar
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
