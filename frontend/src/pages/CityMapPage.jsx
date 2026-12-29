import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import {
  Alert,
  Badge,
  Button,
  Card,
  CardBody,
  Col,
  Input,
  InputGroup,
  Row,
  Spinner,
  Table,
} from 'reactstrap';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import CityChoroplethMap from '../components/CityChoroplethMap';
import {
  MAP_METRICS,
  formatNumber,
  getIndexBadgeColor,
} from '../utils/mapMetrics';

const SORT_COLUMNS = [
  { key: 'name', label: 'Barrio' },
  { key: 'turistificationIndex', label: 'Índice' },
  { key: 'totalListings', label: 'Anuncios' },
  { key: 'densityPerKm2', label: 'Densidad (/km²)' },
  { key: 'avgPrice', label: 'Precio (€)' },
  { key: 'entireHomePct', label: 'Completas (%)' },
  { key: 'multiHostPct', label: 'Multianfitrión (%)' },
];

export default function CityMapPage() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { isAuthenticated, isFavorite, toggleFavorite } = useAuth();

  const [geoData, setGeoData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [metricKey, setMetricKey] = useState('turistificationIndex');
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState('turistificationIndex');
  const [sortOrder, setSortOrder] = useState('desc');

  const [hoveredId, setHoveredId] = useState(null);
  const [selectedId, setSelectedId] = useState(null);
  const [focusRequest, setFocusRequest] = useState(null);

  const [favError, setFavError] = useState('');
  const [favBusyId, setFavBusyId] = useState(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    setFavError('');
    setSearch('');
    setHoveredId(null);
    setSelectedId(null);
    setFocusRequest(null);

    api
      .getCityGeoJson(slug)
      .then((res) => {
        if (!active) return;
        setGeoData(res);

        // Selecciona por defecto el barrio con mayor índice de turistificación
        const features = res.features || [];
        if (features.length > 0) {
          const top = features.reduce((best, current) => {
            const bestIdx = Number(best.properties?.turistificationIndex) || 0;
            const curIdx = Number(current.properties?.turistificationIndex) || 0;
            return curIdx > bestIdx ? current : best;
          }, features[0]);
          setSelectedId(String(top.properties?._id || ''));
        }
      })
      .catch((err) => {
        if (!active) return;
        setGeoData(null);
        setError(err.message || 'No se pudo cargar el mapa de la ciudad.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [slug]);

  const features = geoData?.features || [];
  const city = geoData?.city;

  const selectedFeature = useMemo(() => {
    if (!selectedId) return null;
    return (
      features.find((f) => String(f.properties?._id || '') === String(selectedId)) ||
      null
    );
  }, [features, selectedId]);

  const filteredAndSorted = useMemo(() => {
    const query = search.trim().toLowerCase();
    const list = query
      ? features.filter((f) => {
          const name = String(f.properties?.name || '').toLowerCase();
          const district = String(f.properties?.district || '').toLowerCase();
          return name.includes(query) || district.includes(query);
        })
      : [...features];

    list.sort((a, b) => {
      const pa = a.properties || {};
      const pb = b.properties || {};

      if (sortBy === 'name') {
        const cmp = String(pa.name || '').localeCompare(String(pb.name || ''), 'es');
        return sortOrder === 'asc' ? cmp : -cmp;
      }

      const na = Number(pa[sortBy]) || 0;
      const nb = Number(pb[sortBy]) || 0;
      if (na === nb) {
        return String(pa.name || '').localeCompare(String(pb.name || ''), 'es');
      }
      return sortOrder === 'asc' ? na - nb : nb - na;
    });

    return list;
  }, [features, search, sortBy, sortOrder]);

  const handleSort = (columnKey) => {
    if (sortBy === columnKey) {
      setSortOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(columnKey);
      setSortOrder(columnKey === 'name' ? 'asc' : 'desc');
    }
  };

  const handleSelectFromMap = (feature) => {
    setFavError('');
    setSelectedId(String(feature.properties?._id || ''));
  };

  const handleFocusFeature = (feature) => {
    setFavError('');
    setSelectedId(String(feature.properties?._id || ''));
    setFocusRequest({ feature, seq: Date.now() });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleResetView = () => {
    setFocusRequest({ feature: null, seq: Date.now() });
  };

  const handleToggleFavorite = async (neighbourhoodId, e) => {
    if (e) e.stopPropagation();
    setFavError('');

    if (!isAuthenticated) {
      navigate('/login', { state: { from: location } });
      return;
    }

    const idStr = String(neighbourhoodId);
    setFavBusyId(idStr);
    try {
      await toggleFavorite(idStr);
    } catch (err) {
      setFavError(err.message || 'No se pudo actualizar favoritos.');
    } finally {
      setFavBusyId(null);
    }
  };

  if (loading) {
    return (
      <div className="text-center py-5">
        <Spinner color="primary" />
        <p className="text-muted mt-2 mb-0">Cargando mapa y barrios de {slug}...</p>
      </div>
    );
  }

  if (error || !city) {
    return (
      <Alert color="danger">
        <h1 className="h5 fw-bold mb-2">No se pudo cargar esta ciudad</h1>
        <p className="mb-3">{error || 'Ciudad no encontrada.'}</p>
        <div className="d-flex flex-wrap gap-2">
          <Button tag={Link} to="/city/madrid" color="primary" size="sm">
            Ir a Madrid
          </Button>
          <Button tag={Link} to="/city/barcelona" color="primary" size="sm">
            Ir a Barcelona
          </Button>
          <Button tag={Link} to="/city/malaga" color="primary" size="sm">
            Ir a Málaga
          </Button>
          <Button tag={Link} to="/" color="outline-secondary" size="sm">
            Volver al inicio
          </Button>
        </div>
      </Alert>
    );
  }

  const summary = city.summary || {};
  const selectedProps = selectedFeature?.properties || null;
  const selectedIsFav = selectedProps ? isFavorite(selectedProps._id) : false;

  return (
    <div>
      <div className="d-flex flex-wrap justify-content-between align-items-end gap-3 mb-3">
        <div>
          <h1 className="h2 fw-bold mb-1">Mapa coroplético de {city.name}</h1>
          <p className="text-muted mb-0">
            Periodo {city.latestPeriod || '—'} · {features.length} barrios ·{' '}
            {formatNumber(summary.totalListings)} anuncios activos · Precio medio{' '}
            {formatNumber(summary.avgPrice, 2)} €/noche
          </p>
        </div>

        <div className="d-flex flex-wrap gap-2">
          <Button color="outline-secondary" size="sm" onClick={handleResetView}>
            Vista general
          </Button>
          <Button
            tag={Link}
            to={`/hosts/${city.slug}`}
            color="outline-primary"
            size="sm"
          >
            Ranking de anfitriones
          </Button>
          <Button tag={Link} to="/compare" color="outline-dark" size="sm">
            Comparar ciudades
          </Button>
        </div>
      </div>

      <Card className="border-0 shadow-sm mb-3">
        <CardBody className="py-2 px-3 d-flex flex-wrap align-items-center justify-content-between gap-2">
          <span className="small fw-semibold text-muted">Colorear mapa por:</span>
          <div className="d-flex flex-wrap gap-1">
            {Object.values(MAP_METRICS).map((m) => (
              <Button
                key={m.key}
                size="sm"
                color={metricKey === m.key ? 'primary' : 'outline-secondary'}
                onClick={() => setMetricKey(m.key)}
              >
                {m.shortLabel}
              </Button>
            ))}
          </div>
        </CardBody>
      </Card>

      {favError && (
        <Alert color="danger" toggle={() => setFavError('')}>
          {favError}
        </Alert>
      )}

      <Row className="g-3 mb-4">
        <Col lg="8">
          <Card className="border-0 shadow-sm">
            <CardBody className="p-2">
              <CityChoroplethMap
                geoData={geoData}
                metricKey={metricKey}
                hoveredId={hoveredId}
                selectedId={selectedId}
                focusRequest={focusRequest}
                onHoverChange={setHoveredId}
                onSelectFeature={handleSelectFromMap}
              />
            </CardBody>
          </Card>
        </Col>

        <Col lg="4">
          <Card className="border-0 shadow-sm h-100">
            <CardBody className="d-flex flex-column">
              {selectedProps ? (
                <>
                  <div className="d-flex justify-content-between align-items-start gap-2 mb-3">
                    <div>
                      <div className="small text-muted">Barrio seleccionado</div>
                      <h2 className="h4 fw-bold mb-0">{selectedProps.name}</h2>
                      <div className="small text-muted">
                        {selectedProps.district
                          ? `${selectedProps.district} · `
                          : ''}
                        {formatNumber(selectedProps.areaKm2, 2)} km² ·{' '}
                        {selectedProps.period || city.latestPeriod}
                      </div>
                    </div>
                    <Badge
                      color={getIndexBadgeColor(selectedProps.turistificationIndex)}
                      className="fs-6"
                    >
                      {formatNumber(selectedProps.turistificationIndex, 2)}
                    </Badge>
                  </div>

                  <Row className="g-3 mb-3">
                    <Col xs="6">
                      <div className="kpi-value">
                        {formatNumber(selectedProps.totalListings)}
                      </div>
                      <div className="kpi-label">Anuncios activos</div>
                    </Col>
                    <Col xs="6">
                      <div className="kpi-value">
                        {formatNumber(selectedProps.densityPerKm2, 1)}
                      </div>
                      <div className="kpi-label">Anuncios / km²</div>
                    </Col>
                    <Col xs="6">
                      <div className="kpi-value">
                        {formatNumber(selectedProps.avgPrice, 2)} €
                      </div>
                      <div className="kpi-label">Precio medio / noche</div>
                    </Col>
                    <Col xs="6">
                      <div className="kpi-value">
                        {formatNumber(selectedProps.avgEstimatedOccupancy, 0)} d
                      </div>
                      <div className="kpi-label">Ocupación est. / año</div>
                    </Col>
                    <Col xs="6">
                      <div className="kpi-value">
                        {formatNumber(selectedProps.entireHomePct, 1)} %
                      </div>
                      <div className="kpi-label">Viviendas completas</div>
                    </Col>
                    <Col xs="6">
                      <div className="kpi-value">
                        {formatNumber(selectedProps.multiHostPct, 1)} %
                      </div>
                      <div className="kpi-label">Anfitriones múltiples</div>
                    </Col>
                  </Row>

                  <div className="small text-muted mb-3">
                    <strong>Tipos de alojamiento:</strong>{' '}
                    {formatNumber(selectedProps.entireHomeCount)} completas ·{' '}
                    {formatNumber(selectedProps.privateRoomCount)} hab. privadas ·{' '}
                    {formatNumber(selectedProps.sharedRoomCount)} compartidas ·{' '}
                    {formatNumber(selectedProps.hotelRoomCount)} hotel
                  </div>

                  <div className="mt-auto d-grid gap-2">
                    <Button
                      tag={Link}
                      to={`/neighbourhood/${selectedProps._id}`}
                      color="primary"
                    >
                      Ver ficha, evolución y calculadora
                    </Button>
                    <Button
                      color={selectedIsFav ? 'warning' : 'outline-secondary'}
                      disabled={favBusyId === String(selectedProps._id)}
                      onClick={(e) => handleToggleFavorite(selectedProps._id, e)}
                    >
                      {favBusyId === String(selectedProps._id)
                        ? 'Guardando...'
                        : selectedIsFav
                          ? '★ En favoritos (quitar)'
                          : '☆ Guardar en favoritos'}
                    </Button>
                  </div>
                </>
              ) : (
                <p className="text-muted mb-0">
                  Haz clic en cualquier barrio del mapa o de la tabla para ver sus
                  indicadores.
                </p>
              )}
            </CardBody>
          </Card>
        </Col>
      </Row>

      <Card className="border-0 shadow-sm">
        <CardBody>
          <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
            <div>
              <h2 className="h5 fw-bold mb-0">
                Barrios de {city.name}{' '}
                <span className="text-muted fw-normal small">
                  ({filteredAndSorted.length} de {features.length})
                </span>
              </h2>
              <div className="small text-muted">
                Pasa el ratón por una fila para resaltarla en el mapa o pulsa en ella
                para acercarte.
              </div>
            </div>

            <div style={{ minWidth: '250px', maxWidth: '340px' }} className="flex-grow-1">
              <InputGroup size="sm">
                <Input
                  type="search"
                  placeholder="Buscar barrio o distrito..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
                {search && (
                  <Button color="outline-secondary" onClick={() => setSearch('')}>
                    Limpiar
                  </Button>
                )}
              </InputGroup>
            </div>
          </div>

          <div className="table-responsive turismap-table-scroll border rounded">
            <Table hover size="sm" className="mb-0 align-middle">
              <thead>
                <tr>
                  {SORT_COLUMNS.map((col) => {
                    const isActive = sortBy === col.key;
                    const arrow = isActive
                      ? sortOrder === 'asc'
                        ? ' ▲'
                        : ' ▼'
                      : '';
                    return (
                      <th
                        key={col.key}
                        className="turismap-sortable"
                        onClick={() => handleSort(col.key)}
                      >
                        {col.label}
                        {arrow}
                      </th>
                    );
                  })}
                  <th className="text-end">Acciones</th>
                </tr>
              </thead>
              <tbody>
                {filteredAndSorted.length === 0 ? (
                  <tr>
                    <td colSpan={SORT_COLUMNS.length + 1} className="text-center py-4 text-muted">
                      No hay barrios que coincidan con &ldquo;{search}&rdquo;.
                    </td>
                  </tr>
                ) : (
                  filteredAndSorted.map((feature) => {
                    const p = feature.properties || {};
                    const id = String(p._id || '');
                    const isSelected = id === String(selectedId);
                    const isHovered = id === String(hoveredId);
                    const saved = isFavorite(id);

                    return (
                      <tr
                        key={id}
                        className={
                          isSelected
                            ? 'turismap-row-selected'
                            : isHovered
                              ? 'turismap-row-hovered'
                              : ''
                        }
                        style={{ cursor: 'pointer' }}
                        onMouseEnter={() => setHoveredId(id)}
                        onMouseLeave={() =>
                          setHoveredId((prev) => (prev === id ? null : prev))
                        }
                        onClick={() => handleFocusFeature(feature)}
                      >
                        <td>
                          <div className="fw-semibold">{p.name}</div>
                          {p.district && (
                            <div className="small text-muted">{p.district}</div>
                          )}
                        </td>
                        <td>
                          <Badge color={getIndexBadgeColor(p.turistificationIndex)}>
                            {formatNumber(p.turistificationIndex, 2)}
                          </Badge>
                        </td>
                        <td>{formatNumber(p.totalListings)}</td>
                        <td>{formatNumber(p.densityPerKm2, 1)}</td>
                        <td>{formatNumber(p.avgPrice, 2)} €</td>
                        <td>{formatNumber(p.entireHomePct, 1)} %</td>
                        <td>{formatNumber(p.multiHostPct, 1)} %</td>
                        <td className="text-end text-nowrap">
                          <Button
                            color={saved ? 'warning' : 'outline-secondary'}
                            size="sm"
                            className="me-1"
                            title={saved ? 'Quitar de favoritos' : 'Guardar en favoritos'}
                            disabled={favBusyId === id}
                            onClick={(e) => handleToggleFavorite(id, e)}
                          >
                            {saved ? '★' : '☆'}
                          </Button>
                          <Button
                            tag={Link}
                            to={`/neighbourhood/${id}`}
                            color="outline-primary"
                            size="sm"
                            onClick={(e) => e.stopPropagation()}
                          >
                            Ficha
                          </Button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </Table>
          </div>
        </CardBody>
      </Card>
    </div>
  );
}