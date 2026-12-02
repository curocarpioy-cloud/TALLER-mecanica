export type ServiceStatus =
  | 'En recepción'
  | 'En diagnóstico'
  | 'En reparación'
  | 'Esperando repuestos'
  | 'Listo para entrega'
  | 'Entregado';

export const SERVICE_STATUSES: ServiceStatus[] = [
  'En recepción',
  'En diagnóstico',
  'En reparación',
  'Esperando repuestos',
  'Listo para entrega',
  'Entregado',
];

export type FuelLevel = 'Reserva' | '1/4' | '1/2' | '3/4' | 'Lleno';

export const FUEL_LEVELS: FuelLevel[] = ['Reserva', '1/4', '1/2', '3/4', 'Lleno'];

export interface ProductLineItem {
  id: string;
  nombre: string;
  cantidad: number;
  unidad: string;
  precioUnitario: number;
}

export type InspectionState = 'ok' | 'atencion' | 'na';

export interface InspectionCheck {
  id: string;
  label: string;
  state: InspectionState;
}

export const DEFAULT_INSPECTION_CHECKS: InspectionCheck[] = [
  { id: 'frenos', label: 'Frenos', state: 'na' },
  { id: 'aceite', label: 'Aceite / Fluidos', state: 'na' },
  { id: 'llantas', label: 'Neumáticos', state: 'na' },
  { id: 'bateria', label: 'Batería', state: 'na' },
  { id: 'suspension', label: 'Suspensión', state: 'na' },
  { id: 'luces', label: 'Luces / Tablero', state: 'na' },
];

export interface ServiceRecord {
  id: string;
  rowNumber: number;
  fecha: string;
  cliente: string;
  telefono: string;
  vehiculo: string;
  placa: string;
  kilometraje: string;
  combustible: string;
  tecnico: string;
  estado: ServiceStatus;
  procedimiento: string;
  productos: string;
  manoDeObra: string;
  total: string;
  notas: string;
  ultimaActualizacion: string;
}

export interface ServiceFormInput {
  cliente: string;
  telefono: string;
  vehiculo: string;
  placa: string;
  fecha: string;
  kilometraje: string;
  combustible: string;
  tecnico: string;
  estado: ServiceStatus;
  procedimiento: string;
  productos: string;
  manoDeObra: string;
  total: string;
  notas: string;
}

export interface SpreadsheetInfo {
  spreadsheetId: string;
  title: string;
  sheetName: string;
  spreadsheetUrl: string;
}

export interface SavedSpreadsheetEntry {
  id: string;
  title: string;
  spreadsheetUrl: string;
  lastUsedAt: string;
}

export interface SheetColumnMap {
  idCol: number;
  fechaCol: number;
  clienteCol: number;
  vehiculoCol: number;
  placaCol: number;
  procedimientoCol: number;
  productosCol: number;
  updatedCol: number;
  estadoCol: number;
  telefonoCol: number;
  kilometrajeCol: number;
  combustibleCol: number;
  tecnicoCol: number;
  manoDeObraCol: number;
  totalCol: number;
  notasCol: number;
  totalCols: number;
  hasHeader: boolean;
  needsExtendedHeaders: boolean;
}
