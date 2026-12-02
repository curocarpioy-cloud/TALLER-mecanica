import {
  DEFAULT_INSPECTION_CHECKS,
  InspectionCheck,
  InspectionState,
  ProductLineItem,
  ServiceStatus,
} from '../types/service';

export function formatCurrency(amount: number): string {
  if (!Number.isFinite(amount)) return '$0.00';
  return `$${amount.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function parseNumericValue(raw: string): number {
  if (!raw) return 0;
  const cleaned = raw.replace(/[^0-9.,-]/g, '').replace(/,/g, '');
  const parsed = parseFloat(cleaned);
  return Number.isFinite(parsed) ? parsed : 0;
}

export function serializeProducts(items: ProductLineItem[]): string {
  return items
    .filter((i) => i.nombre.trim())
    .map((item) => {
      const qty = item.cantidad > 0 ? item.cantidad : 1;
      const unit = item.unidad.trim() || 'und';
      const price = item.precioUnitario > 0 ? item.precioUnitario : 0;
      const subtotal = qty * price;
      if (price > 0) {
        return `${qty} ${unit} · ${item.nombre.trim()} (${formatCurrency(price)} c/u = ${formatCurrency(subtotal)})`;
      }
      return `${qty} ${unit} · ${item.nombre.trim()}`;
    })
    .join('\n');
}

export function computePartsTotal(items: ProductLineItem[]): number {
  return items.reduce((sum, item) => {
    const qty = item.cantidad > 0 ? item.cantidad : 1;
    const price = item.precioUnitario > 0 ? item.precioUnitario : 0;
    return sum + qty * price;
  }, 0);
}

export function serializeInspectionAndNotes(
  checks: InspectionCheck[],
  observations: string
): string {
  const activeChecks = checks.filter((c) => c.state !== 'na');
  const lines: string[] = [];

  if (activeChecks.length > 0) {
    const summary = activeChecks
      .map((c) => `${c.label}: ${c.state === 'ok' ? 'OK' : 'Atención'}`)
      .join(' | ');
    lines.push(`[Revisión] ${summary}`);
  }

  const trimmedObs = observations.trim();
  if (trimmedObs) {
    lines.push(trimmedObs);
  }

  return lines.join('\n');
}

export function parseInspectionAndNotes(raw: string): {
  checks: InspectionCheck[];
  observations: string;
} {
  const baseChecks: InspectionCheck[] = DEFAULT_INSPECTION_CHECKS.map((c) => ({ ...c }));
  if (!raw.trim()) {
    return { checks: baseChecks, observations: '' };
  }

  const lines = raw.split('\n');
  const obsLines: string[] = [];

  for (const line of lines) {
    if (line.startsWith('[Revisión]')) {
      const content = line.replace('[Revisión]', '').trim();
      const parts = content.split('|').map((p) => p.trim());
      for (const part of parts) {
        const [labelPart, statePart] = part.split(':').map((s) => s.trim());
        if (!labelPart || !statePart) continue;
        const target = baseChecks.find(
          (c) => c.label.toLowerCase() === labelPart.toLowerCase()
        );
        if (target) {
          const lowerState = statePart.toLowerCase();
          const nextState: InspectionState =
            lowerState === 'ok'
              ? 'ok'
              : lowerState.includes('atenc')
                ? 'atencion'
                : 'na';
          target.state = nextState;
        }
      }
    } else {
      obsLines.push(line);
    }
  }

  return {
    checks: baseChecks,
    observations: obsLines.join('\n').trim(),
  };
}

export function getStatusTextStyle(status: ServiceStatus): string {
  switch (status) {
    case 'En recepción':
      return 'text-slate-700';
    case 'En diagnóstico':
      return 'text-sky-700';
    case 'En reparación':
      return 'text-amber-700';
    case 'Esperando repuestos':
      return 'text-orange-700';
    case 'Listo para entrega':
      return 'text-emerald-700';
    case 'Entregado':
      return 'text-slate-500';
    default:
      return 'text-slate-700';
  }
}

export function formatMileageDisplay(raw: string): string {
  if (!raw.trim()) return '—';
  const digits = raw.replace(/[^0-9]/g, '');
  if (!digits) return raw;
  return `${Number(digits).toLocaleString('en-US')} km`;
}
