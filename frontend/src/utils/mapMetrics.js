export const NO_DATA_COLOR = '#e9ecef';

const PALETTE = ['#ffeda0', '#feb24c', '#fd8d3c', '#e31a1c', '#b10026'];

export const MAP_METRICS = {
  turistificationIndex: {
    key: 'turistificationIndex',
    label: 'Índice de turistificación (0–100)',
    shortLabel: 'Índice',
    unit: '',
    thresholds: [30, 45, 60, 75],
    legendLabels: ['< 30', '30 – 44,9', '45 – 59,9', '60 – 74,9', '≥ 75'],
  },
  densityPerKm2: {
    key: 'densityPerKm2',
    label: 'Densidad (anuncios/km²)',
    shortLabel: 'Densidad',
    unit: ' /km²',
    thresholds: [50, 200, 500, 1000],
    legendLabels: ['< 50', '50 – 199', '200 – 499', '500 – 999', '≥ 1.000'],
  },
  totalListings: {
    key: 'totalListings',
    label: 'Anuncios activos',
    shortLabel: 'Anuncios',
    unit: '',
    thresholds: [50, 200, 500, 1000],
    legendLabels: ['< 50', '50 – 199', '200 – 499', '500 – 999', '≥ 1.000'],
  },
  avgPrice: {
    key: 'avgPrice',
    label: 'Precio medio (€/noche)',
    shortLabel: 'Precio medio',
    unit: ' €',
    thresholds: [100, 160, 220, 300],
    legendLabels: ['< 100 €', '100 – 159 €', '160 – 219 €', '220 – 299 €', '≥ 300 €'],
  },
  entireHomePct: {
    key: 'entireHomePct',
    label: 'Viviendas completas (%)',
    shortLabel: 'Viviendas completas',
    unit: ' %',
    thresholds: [35, 55, 70, 85],
    legendLabels: ['< 35 %', '35 – 54 %', '55 – 69 %', '70 – 84 %', '≥ 85 %'],
  },
  multiHostPct: {
    key: 'multiHostPct',
    label: 'Anfitriones múltiples (%)',
    shortLabel: 'Anfitriones múltiples',
    unit: ' %',
    thresholds: [35, 55, 70, 85],
    legendLabels: ['< 35 %', '35 – 54 %', '55 – 69 %', '70 – 84 %', '≥ 85 %'],
  },
};

export function getMetricConfig(metricKey) {
  return MAP_METRICS[metricKey] || MAP_METRICS.turistificationIndex;
}

export function getLegendItems(metricKey) {
  const config = getMetricConfig(metricKey);
  const items = config.legendLabels.map((label, idx) => ({
    label,
    color: PALETTE[idx],
  }));
  items.push({ label: 'Sin datos / 0', color: NO_DATA_COLOR });
  return items;
}

export function getMetricColor(metricKey, props = {}) {
  const totalListings = Number(props.totalListings) || 0;
  const value = Number(props[metricKey]);

  if (totalListings <= 0 || !Number.isFinite(value) || value <= 0) {
    return NO_DATA_COLOR;
  }

  const { thresholds } = getMetricConfig(metricKey);
  for (let i = thresholds.length - 1; i >= 0; i--) {
    if (value >= thresholds[i]) {
      return PALETTE[i + 1];
    }
  }
  return PALETTE[0];
}

export function formatNumber(value, decimals = 0) {
  const num = Number(value);
  if (!Number.isFinite(num)) return '0';
  return new Intl.NumberFormat('es-ES', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(num);
}

export function formatMetricValue(metricKey, props = {}) {
  const config = getMetricConfig(metricKey);
  const value = Number(props[metricKey]) || 0;
  if (metricKey === 'totalListings') {
    return formatNumber(value, 0);
  }
  return `${formatNumber(value, 2)}${config.unit}`;
}

export function getIndexBadgeColor(index) {
  const value = Number(index) || 0;
  if (value >= 75) return 'danger';
  if (value >= 60) return 'warning';
  if (value >= 45) return 'info';
  return 'success';
}

export function escapeHtml(text) {
  return String(text ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}