import { useEffect, useRef } from 'react';
import { GeoJSON, MapContainer, TileLayer, useMap } from 'react-leaflet';
import L from 'leaflet';
import {
  escapeHtml,
  formatMetricValue,
  formatNumber,
  getLegendItems,
  getMetricColor,
  getMetricConfig,
} from '../utils/mapMetrics';

function getPolygonStyle(feature, metricKey, hoveredId, selectedId) {
  const props = feature?.properties || {};
  const id = String(props._id || '');
  const isSelected = Boolean(selectedId) && id === String(selectedId);
  const isHovered = Boolean(hoveredId) && id === String(hoveredId);

  return {
    fillColor: getMetricColor(metricKey, props),
    weight: isSelected ? 3 : isHovered ? 2.5 : 1,
    opacity: 1,
    color: isSelected ? '#0d6efd' : isHovered ? '#212529' : '#495057',
    fillOpacity: isSelected ? 0.86 : isHovered ? 0.8 : 0.68,
  };
}

function MapBoundsController({ geoData, focusRequest }) {
  const map = useMap();

  useEffect(() => {
    if (!geoData?.features?.length) return;
    const bounds = L.geoJSON(geoData).getBounds();
    if (bounds.isValid()) {
      map.fitBounds(bounds, { padding: [18, 18] });
    } else if (geoData.city?.center) {
      map.setView(
        [geoData.city.center.lat, geoData.city.center.lng],
        geoData.city.zoom || 12
      );
    }
  }, [geoData, map]);

  useEffect(() => {
    if (!focusRequest) return;

    if (focusRequest.feature?.geometry) {
      const bounds = L.geoJSON(focusRequest.feature).getBounds();
      if (bounds.isValid()) {
        map.flyToBounds(bounds, {
          padding: [40, 40],
          maxZoom: 15,
          duration: 0.6,
        });
      }
      return;
    }

    if (geoData?.features?.length) {
      const bounds = L.geoJSON(geoData).getBounds();
      if (bounds.isValid()) {
        map.flyToBounds(bounds, { padding: [18, 18], duration: 0.6 });
      }
    }
  }, [focusRequest, geoData, map]);

  return null;
}

export default function CityChoroplethMap({
  geoData,
  metricKey,
  hoveredId,
  selectedId,
  focusRequest,
  onHoverChange,
  onSelectFeature,
}) {
  const geoJsonRef = useRef(null);
  const city = geoData?.city;
  const metric = getMetricConfig(metricKey);
  const legendItems = getLegendItems(metricKey);

  useEffect(() => {
    const group = geoJsonRef.current;
    if (!group) return;

    let frontLayer = null;
    group.eachLayer((layer) => {
      const style = getPolygonStyle(
        layer.feature,
        metricKey,
        hoveredId,
        selectedId
      );
      layer.setStyle(style);

      const id = String(layer.feature?.properties?._id || '');
      if (
        (selectedId && id === String(selectedId)) ||
        (hoveredId && id === String(hoveredId))
      ) {
        frontLayer = layer;
      }
    });

    if (frontLayer && typeof frontLayer.bringToFront === 'function') {
      frontLayer.bringToFront();
    }
  }, [hoveredId, selectedId, metricKey, geoData]);

  const onEachFeature = (feature, layer) => {
    const props = feature.properties || {};
    const id = String(props._id || '');

    const tooltipHtml = `
      <div class="turismap-tooltip">
        <strong>${escapeHtml(props.name)}</strong>
        ${
          props.district
            ? `<div class="text-muted small">${escapeHtml(props.district)}</div>`
            : ''
        }
        <div class="mt-1">
          <strong>${escapeHtml(metric.shortLabel)}:</strong>
          ${escapeHtml(formatMetricValue(metricKey, props))}
        </div>
        <div class="small text-muted">
          Anuncios: ${formatNumber(props.totalListings, 0)} · Índice: ${formatNumber(props.turistificationIndex, 2)}
        </div>
      </div>
    `;

    layer.bindTooltip(tooltipHtml, {
      sticky: true,
      direction: 'top',
      opacity: 0.96,
    });

    layer.on({
      mouseover: () => onHoverChange(id),
      mouseout: () => onHoverChange((prev) => (prev === id ? null : prev)),
      click: () => onSelectFeature(feature),
    });
  };

  if (!city) return null;

  const initialCenter = [city.center?.lat ?? 40.4168, city.center?.lng ?? -3.7038];
  const initialZoom = city.zoom ?? 12;

  return (
    <div className="position-relative">
      <MapContainer
        center={initialCenter}
        zoom={initialZoom}
        scrollWheelZoom
        className="turismap-map-container border"
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
        />

        <GeoJSON
          ref={geoJsonRef}
          key={`${city.slug}-${metricKey}`}
          data={geoData}
          style={(feature) =>
            getPolygonStyle(feature, metricKey, hoveredId, selectedId)
          }
          onEachFeature={onEachFeature}
        />

        <MapBoundsController geoData={geoData} focusRequest={focusRequest} />
      </MapContainer>

      <div className="turismap-legend">
        <div className="fw-bold mb-1">{metric.shortLabel}</div>
        {legendItems.map((item) => (
          <div key={item.label} className="d-flex align-items-center mb-1">
            <span
              className="turismap-legend-swatch"
              style={{ backgroundColor: item.color }}
            />
            <span>{item.label}</span>
          </div>
        ))}
      </div>
    </div>
  );
}