import {
  SERVICE_STATUSES,
  ServiceFormInput,
  ServiceRecord,
  ServiceStatus,
  SheetColumnMap,
  SpreadsheetInfo,
} from '../types/service';

export const STANDARD_HEADERS = [
  'ID',
  'Fecha',
  'Cliente',
  'Vehículo',
  'Placa',
  'Procedimiento',
  'Productos utilizados',
  'Última actualización',
  'Estado',
  'Teléfono',
  'Kilometraje',
  'Combustible',
  'Técnico',
  'Mano de obra',
  'Total',
  'Inspección y notas',
];

export class SheetsAuthError extends Error {
  constructor(message = 'Tu sesión de Google expiró. Vuelve a conectarte.') {
    super(message);
    this.name = 'SheetsAuthError';
  }
}

async function googleFetch<T>(url: string, accessToken: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    ...init,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
      ...(init?.headers || {}),
    },
  });

  if (response.status === 401) {
    throw new SheetsAuthError();
  }

  if (!response.ok) {
    let errorMessage = `Error ${response.status} al comunicarse con Google.`;
    try {
      const data = await response.json();
      if (data?.error?.message) {
        errorMessage = data.error.message;
      }
    } catch {
      // ignore json parse error
    }
    throw new Error(errorMessage);
  }

  return response.json() as Promise<T>;
}

export function extractSpreadsheetId(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;
  const match = trimmed.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  if (match && match[1]) {
    return match[1];
  }
  if (/^[a-zA-Z0-9-_]{20,}$/.test(trimmed)) {
    return trimmed;
  }
  return null;
}

function normalizeHeader(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

function columnIndexToLetter(index: number): string {
  let letter = '';
  let n = index;
  while (n >= 0) {
    letter = String.fromCharCode((n % 26) + 65) + letter;
    n = Math.floor(n / 26) - 1;
  }
  return letter;
}

function normalizeStatus(raw: string): ServiceStatus {
  const clean = raw.trim();
  const match = SERVICE_STATUSES.find(
    (s) => s.toLowerCase() === clean.toLowerCase()
  );
  return match || 'En recepción';
}

function buildColumnMap(firstRow: string[] | undefined): SheetColumnMap {
  if (!firstRow || firstRow.length === 0) {
    return {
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
      hasHeader: false,
      needsExtendedHeaders: true,
    };
  }

  const normalized = firstRow.map(normalizeHeader);
  const looksLikeHeader =
    normalized.some((h) => h.includes('cliente')) ||
    normalized.some((h) => h.includes('placa')) ||
    normalized.some((h) => h.includes('vehiculo')) ||
    normalized.some((h) => h.includes('procedimiento'));

  if (!looksLikeHeader) {
    return {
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
      hasHeader: false,
      needsExtendedHeaders: true,
    };
  }

  const findExactOrPartial = (keywords: string[], fallback = -1) => {
    const idx = normalized.findIndex((cell) => keywords.some((kw) => cell.includes(kw)));
    return idx >= 0 ? idx : fallback;
  };

  const idCol = normalized.findIndex((c) => c === 'id' || c.includes('codigo'));
  const fechaCol = findExactOrPartial(['fecha', 'date'], 1);
  const clienteCol = findExactOrPartial(['cliente', 'client', 'propietario'], 2);
  const vehiculoCol = findExactOrPartial(['vehiculo', 'auto', 'carro', 'marca', 'modelo'], 3);
  const placaCol = findExactOrPartial(['placa', 'patente', 'matricula'], 4);
  const procedimientoCol = findExactOrPartial(
    ['procedimiento', 'servicio', 'trabajo', 'reparacion'],
    5
  );
  const productosCol = findExactOrPartial(['producto', 'repuesto', 'insumo', 'material'], 6);
  const updatedCol = findExactOrPartial(['actualizacion', 'updated'], -1);

  const estadoCol = findExactOrPartial(['estado', 'status'], -1);
  const telefonoCol = findExactOrPartial(['telefono', 'celular', 'whatsapp', 'contacto'], -1);
  const kilometrajeCol = findExactOrPartial(['kilometraje', 'km', 'odometro'], -1);
  const combustibleCol = findExactOrPartial(['combustible', 'gasolina', 'tanque'], -1);
  const tecnicoCol = findExactOrPartial(['tecnico', 'mecanico', 'responsable'], -1);
  const manoDeObraCol = findExactOrPartial(['mano de obra', 'labor'], -1);
  const totalCol = findExactOrPartial(['total', 'monto', 'importe'], -1);
  const notasCol = findExactOrPartial(['inspeccion', 'nota', 'observacion'], -1);

  // If this is an existing 8-column sheet from earlier setup, append extended columns starting at I (8)
  const isLegacyEightCol =
    firstRow.length <= 8 &&
    estadoCol === -1 &&
    kilometrajeCol === -1 &&
    tecnicoCol === -1;

  if (isLegacyEightCol) {
    return {
      idCol,
      fechaCol,
      clienteCol,
      vehiculoCol,
      placaCol,
      procedimientoCol,
      productosCol,
      updatedCol,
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
      needsExtendedHeaders: true,
    };
  }

  const maxCol = Math.max(
    firstRow.length - 1,
    idCol,
    fechaCol,
    clienteCol,
    vehiculoCol,
    placaCol,
    procedimientoCol,
    productosCol,
    updatedCol,
    estadoCol,
    telefonoCol,
    kilometrajeCol,
    combustibleCol,
    tecnicoCol,
    manoDeObraCol,
    totalCol,
    notasCol
  );

  return {
    idCol,
    fechaCol,
    clienteCol,
    vehiculoCol,
    placaCol,
    procedimientoCol,
    productosCol,
    updatedCol,
    estadoCol,
    telefonoCol,
    kilometrajeCol,
    combustibleCol,
    tecnicoCol,
    manoDeObraCol,
    totalCol,
    notasCol,
    totalCols: Math.max(16, maxCol + 1),
    hasHeader: true,
    needsExtendedHeaders: false,
  };
}

export async function getSpreadsheetMetadata(
  accessToken: string,
  spreadsheetId: string
): Promise<SpreadsheetInfo> {
  const url = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
    spreadsheetId
  )}?fields=spreadsheetId,spreadsheetUrl,properties.title,sheets.properties`;

  const data = await googleFetch<{
    spreadsheetId: string;
    spreadsheetUrl: string;
    properties?: { title?: string };
    sheets?: Array<{ properties?: { sheetId?: number; title?: string } }>;
  }>(url, accessToken);

  const firstSheetTitle = data.sheets?.[0]?.properties?.title;
  if (!firstSheetTitle) {
    throw new Error('La hoja de cálculo no contiene pestañas disponibles.');
  }

  return {
    spreadsheetId: data.spreadsheetId,
    title: data.properties?.title || 'Hoja de servicios',
    sheetName: firstSheetTitle,
    spreadsheetUrl:
      data.spreadsheetUrl ||
      `https://docs.google.com/spreadsheets/d/${data.spreadsheetId}/edit`,
  };
}

export async function createWorkshopSpreadsheet(
  accessToken: string,
  customTitle?: string
): Promise<SpreadsheetInfo> {
  const title = customTitle?.trim() || 'Taller Automotriz Precision — Servicios';
  const sheetName = 'Servicios';

  const created = await googleFetch<{
    spreadsheetId: string;
    spreadsheetUrl: string;
    properties?: { title?: string };
    sheets?: Array<{ properties?: { sheetId?: number; title?: string } }>;
  }>('https://sheets.googleapis.com/v4/spreadsheets', accessToken, {
    method: 'POST',
    body: JSON.stringify({
      properties: {
        title,
        locale: 'es_ES',
      },
      sheets: [
        {
          properties: {
            title: sheetName,
            gridProperties: {
              frozenRowCount: 1,
            },
          },
        },
      ],
    }),
  });

  const spreadsheetId = created.spreadsheetId;
  const sheetId = created.sheets?.[0]?.properties?.sheetId ?? 0;

  await googleFetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${encodeURIComponent(
      `${sheetName}!A1:P1`
    )}?valueInputOption=USER_ENTERED`,
    accessToken,
    {
      method: 'PUT',
      body: JSON.stringify({
        values: [STANDARD_HEADERS],
      }),
    }
  );

  await googleFetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}:batchUpdate`,
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({
        requests: [
          {
            repeatCell: {
              range: {
                sheetId,
                startRowIndex: 0,
                endRowIndex: 1,
                startColumnIndex: 0,
                endColumnIndex: STANDARD_HEADERS.length,
              },
              cell: {
                userEnteredFormat: {
                  backgroundColor: { red: 0.06, green: 0.09, blue: 0.16 },
                  textFormat: {
                    foregroundColor: { red: 1, green: 1, blue: 1 },
                    bold: true,
                    fontSize: 10,
                  },
                },
              },
              fields: 'userEnteredFormat(backgroundColor,textFormat)',
            },
          },
        ],
      }),
    }
  );

  return {
    spreadsheetId,
    title: created.properties?.title || title,
    sheetName,
    spreadsheetUrl:
      created.spreadsheetUrl ||
      `https://docs.google.com/spreadsheets/d/${spreadsheetId}/edit`,
  };
}

export async function initializeHeadersIfNeeded(
  accessToken: string,
  spreadsheetId: string,
  sheetName: string,
  columnMap: SheetColumnMap
): Promise<SheetColumnMap> {
  if (!columnMap.hasHeader) {
    const range = `${sheetName}!A1:P1`;
    const data = await googleFetch<{ values?: string[][] }>(
      `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${encodeURIComponent(
        range
      )}`,
      accessToken
    );

    if (!data.values || data.values.length === 0 || data.values[0].every((c) => !c.trim())) {
      await googleFetch(
        `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${encodeURIComponent(
          range
        )}?valueInputOption=USER_ENTERED`,
        accessToken,
        {
          method: 'PUT',
          body: JSON.stringify({
            values: [STANDARD_HEADERS],
          }),
        }
      );
      return { ...columnMap, hasHeader: true, needsExtendedHeaders: false };
    }
  }

  if (columnMap.needsExtendedHeaders) {
    const extendedHeaders = STANDARD_HEADERS.slice(8);
    const extRange = `${sheetName}!I1:P1`;
    await googleFetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${encodeURIComponent(
        extRange
      )}?valueInputOption=USER_ENTERED`,
      accessToken,
      {
        method: 'PUT',
        body: JSON.stringify({
          values: [extendedHeaders],
        }),
      }
    );
    return { ...columnMap, needsExtendedHeaders: false };
  }

  return columnMap;
}

export async function fetchServices(
  accessToken: string,
  spreadsheetId: string,
  sheetName: string
): Promise<{ records: ServiceRecord[]; columnMap: SheetColumnMap }> {
  const range = `${sheetName}!A1:Z2000`;
  const data = await googleFetch<{ values?: string[][] }>(
    `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${encodeURIComponent(
      range
    )}`,
    accessToken
  );

  const rows = data.values || [];
  if (rows.length === 0) {
    return {
      records: [],
      columnMap: buildColumnMap(undefined),
    };
  }

  const columnMap = buildColumnMap(rows[0]);
  const startIndex = columnMap.hasHeader ? 1 : 0;

  const records: ServiceRecord[] = [];
  for (let i = startIndex; i < rows.length; i++) {
    const row = rows[i] || [];
    const isEmpty = row.every((cell) => !cell || !cell.trim());
    if (isEmpty) continue;

    const getCell = (colIdx: number) => (colIdx >= 0 && row[colIdx] ? row[colIdx].trim() : '');

    const rowNumber = i + 1;
    records.push({
      id: getCell(columnMap.idCol) || `OT-${rowNumber}`,
      rowNumber,
      fecha: getCell(columnMap.fechaCol),
      cliente: getCell(columnMap.clienteCol),
      telefono: getCell(columnMap.telefonoCol),
      vehiculo: getCell(columnMap.vehiculoCol),
      placa: getCell(columnMap.placaCol),
      kilometraje: getCell(columnMap.kilometrajeCol),
      combustible: getCell(columnMap.combustibleCol),
      tecnico: getCell(columnMap.tecnicoCol),
      estado: normalizeStatus(getCell(columnMap.estadoCol) || 'En recepción'),
      procedimiento: getCell(columnMap.procedimientoCol),
      productos: getCell(columnMap.productosCol),
      manoDeObra: getCell(columnMap.manoDeObraCol),
      total: getCell(columnMap.totalCol),
      notas: getCell(columnMap.notasCol),
      ultimaActualizacion: getCell(columnMap.updatedCol),
    });
  }

  return {
    records: records.reverse(),
    columnMap,
  };
}

function formatNowDisplay(): string {
  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  const hh = String(now.getHours()).padStart(2, '0');
  const min = String(now.getMinutes()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd} ${hh}:${min}`;
}

function mapRecordToRow(
  record: Omit<ServiceRecord, 'rowNumber'>,
  columnMap: SheetColumnMap
): string[] {
  const rowValues = new Array(columnMap.totalCols).fill('');
  if (columnMap.idCol >= 0) rowValues[columnMap.idCol] = record.id;
  if (columnMap.fechaCol >= 0) rowValues[columnMap.fechaCol] = record.fecha.trim();
  if (columnMap.clienteCol >= 0) rowValues[columnMap.clienteCol] = record.cliente.trim();
  if (columnMap.vehiculoCol >= 0) rowValues[columnMap.vehiculoCol] = record.vehiculo.trim();
  if (columnMap.placaCol >= 0) rowValues[columnMap.placaCol] = record.placa.trim().toUpperCase();
  if (columnMap.procedimientoCol >= 0)
    rowValues[columnMap.procedimientoCol] = record.procedimiento.trim();
  if (columnMap.productosCol >= 0) rowValues[columnMap.productosCol] = record.productos.trim();
  if (columnMap.updatedCol >= 0) rowValues[columnMap.updatedCol] = record.ultimaActualizacion;
  if (columnMap.estadoCol >= 0) rowValues[columnMap.estadoCol] = record.estado;
  if (columnMap.telefonoCol >= 0) rowValues[columnMap.telefonoCol] = record.telefono.trim();
  if (columnMap.kilometrajeCol >= 0)
    rowValues[columnMap.kilometrajeCol] = record.kilometraje.trim();
  if (columnMap.combustibleCol >= 0)
    rowValues[columnMap.combustibleCol] = record.combustible.trim();
  if (columnMap.tecnicoCol >= 0) rowValues[columnMap.tecnicoCol] = record.tecnico.trim();
  if (columnMap.manoDeObraCol >= 0) rowValues[columnMap.manoDeObraCol] = record.manoDeObra.trim();
  if (columnMap.totalCol >= 0) rowValues[columnMap.totalCol] = record.total.trim();
  if (columnMap.notasCol >= 0) rowValues[columnMap.notasCol] = record.notas.trim();
  return rowValues;
}

export async function appendService(
  accessToken: string,
  spreadsheetId: string,
  sheetName: string,
  input: ServiceFormInput,
  columnMap: SheetColumnMap
): Promise<{ record: ServiceRecord; nextColumnMap: SheetColumnMap }> {
  const nextColumnMap = await initializeHeadersIfNeeded(
    accessToken,
    spreadsheetId,
    sheetName,
    columnMap
  );

  const id = `OT-${Date.now().toString(36).toUpperCase().slice(-5)}`;
  const timestamp = formatNowDisplay();
  const cleanPlaca = input.placa.trim().toUpperCase();

  const recordPayload: Omit<ServiceRecord, 'rowNumber'> = {
    id,
    fecha: input.fecha.trim(),
    cliente: input.cliente.trim(),
    telefono: input.telefono.trim(),
    vehiculo: input.vehiculo.trim(),
    placa: cleanPlaca,
    kilometraje: input.kilometraje.trim(),
    combustible: input.combustible.trim(),
    tecnico: input.tecnico.trim(),
    estado: input.estado,
    procedimiento: input.procedimiento.trim(),
    productos: input.productos.trim(),
    manoDeObra: input.manoDeObra.trim(),
    total: input.total.trim(),
    notas: input.notas.trim(),
    ultimaActualizacion: timestamp,
  };

  const rowValues = mapRecordToRow(recordPayload, nextColumnMap);
  const endColLetter = columnIndexToLetter(nextColumnMap.totalCols - 1);
  const range = `${sheetName}!A:${endColLetter}`;

  const result = await googleFetch<{
    updates?: { updatedRange?: string };
  }>(
    `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${encodeURIComponent(
      range
    )}:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`,
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({
        values: [rowValues],
      }),
    }
  );

  let rowNumber = 2;
  const updatedRange = result.updates?.updatedRange;
  if (updatedRange) {
    const match = updatedRange.match(/![A-Z]+(\d+)/);
    if (match && match[1]) {
      rowNumber = parseInt(match[1], 10);
    }
  }

  return {
    record: {
      ...recordPayload,
      rowNumber,
    },
    nextColumnMap,
  };
}

export async function updateService(
  accessToken: string,
  spreadsheetId: string,
  sheetName: string,
  record: ServiceRecord,
  columnMap: SheetColumnMap
): Promise<{ record: ServiceRecord; nextColumnMap: SheetColumnMap }> {
  const nextColumnMap = await initializeHeadersIfNeeded(
    accessToken,
    spreadsheetId,
    sheetName,
    columnMap
  );

  const timestamp = formatNowDisplay();
  const cleanPlaca = record.placa.trim().toUpperCase();

  const updatedPayload: ServiceRecord = {
    ...record,
    placa: cleanPlaca,
    ultimaActualizacion: timestamp,
  };

  const rowValues = mapRecordToRow(updatedPayload, nextColumnMap);
  const endColLetter = columnIndexToLetter(nextColumnMap.totalCols - 1);
  const range = `${sheetName}!A${record.rowNumber}:${endColLetter}${record.rowNumber}`;

  await googleFetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${encodeURIComponent(
      range
    )}?valueInputOption=USER_ENTERED`,
    accessToken,
    {
      method: 'PUT',
      body: JSON.stringify({
        values: [rowValues],
      }),
    }
  );

  return {
    record: updatedPayload,
    nextColumnMap,
  };
}
