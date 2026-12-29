import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import {
  Alert,
  Badge,
  Button,
  Card,
  CardBody,
  Col,
  Row,
  Spinner,
} from 'reactstrap';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import NeighbourhoodCharts from '../components/NeighbourhoodCharts';
import RentCalculator from '../components/RentCalculator';
import NeighbourhoodComments from '../components/NeighbourhoodComments';
import { formatNumber, getIndexBadgeColor } from '../utils/mapMetrics';

export default function NeighbourhoodDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { isAuthenticated, isFavorite, toggleFavorite } = useAuth();

  const [neighbourhood, setNeighbourhood] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [favBusy, setFavBusy] = useState(false);
  const [favError, setFavError] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    setFavError('');

    api
      .getNeighbourhood(id)
      .then((res) => {
        if (active) setNeighbourhood(res.data);
      })
      .catch((err) => {
        if (!active) return;
        setNeighbourhood(null);
        setError(err.message || 'No se pudo cargar la ficha del barrio.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [id]);

  const handleToggleFavorite = async () => {
    setFavError('');
    if (!isAuthenticated) {
      navigate('/login', { state: { from: location } });
      return;
    }

    setFavBusy(true);
    try {
      await toggleFavorite(id);
    } catch (err) {
      setFavError(err.message || 'No se pudo actualizar favoritos.');
    } finally {
      setFavBusy(false);
    }
  };

  const scrollToSection = (sectionId) => {
    const el = document.getElementById(sectionId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  if (loading) {
    return (
      <div className="text-center py-5">
        <Spinner color="primary" />
        <p className="text-muted mt-2 mb-0">Cargando ficha del barrio...</p>
      </div>
    );
  }

  if (error || !neighbourhood) {
    return (
      <Alert color="danger">
        <h1 className="h5 fw-bold mb-2">Barrio no disponible</h1>
        <p className="mb-3">{error || 'No se encontró el barrio solicitado.'}</p>
        <Button tag={Link} to="/" color="outline-secondary" size="sm">
          Volver al inicio
        </Button>
      </Alert>
    );
  }

  const city = neighbourhood.city || {};
  const stats = neighbourhood.latestStats || {};
  const saved = isFavorite(neighbourhood._id);
  const defaultRent =
    neighbourhood.longTermRentEurM2 > 0
      ? neighbourhood.longTermRentEurM2
      : city.defaultLongTermRentEurM2 || 15;

  return (
    <div>
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
        <div className="small text-muted">
          <Link to="/" className="text-decoration-none">
            Inicio
          </Link>
          {city.slug && (
            <>
              {' / '}
              <Link to={`/city/${city.slug}`} className="text-decoration-none">
                {city.name}
              </Link>
            </>
          )}
          {' / '}
          <span className="text-dark fw-semibold">{neighbourhood.name}</span>
        </div>

        <div className="d-flex flex-wrap gap-2">
          {city.slug && (
            <Button
              tag={Link}
              to={`/city/${city.slug}`}
              color="outline-secondary"
              size="sm"
            >
              ← Volver al mapa
            </Button>
          )}
          {city.slug && (
            <Button
              tag={Link}
              to={`/hosts/${city.slug}`}
              color="outline-primary"
              size="sm"
            >
              Ver anfitriones de {city.name}
            </Button>
          )}
        </div>
      </div>

      <Card className="border-0 shadow-sm mb-4">
        <CardBody className="p-4">
          <div className="d-flex flex-wrap justify-content-between align-items-start gap-3 mb-3">
            <div>
              <h1 className="h2 fw-bold mb-1">{neighbourhood.name}</h1>
              <div className="text-muted">
                {city.name || '—'}
                {neighbourhood.district ? ` · Distrito ${neighbourhood.district}` : ''}
                {neighbourhood.areaKm2
                  ? ` · ${formatNumber(neighbourhood.areaKm2, 2)} km²`
                  : ''}
                {stats.period ? ` · Último dato: ${stats.period}` : ''}
              </div>
            </div>

            <div className="d-flex flex-wrap align-items-center gap-2">
              <div className="text-center px-3 py-2 rounded bg-light border">
                <div className="small text-muted">Índice de turistificación</div>
                <Badge
                  color={getIndexBadgeColor(stats.turistificationIndex)}
                  className="fs-5 mt-1"
                >
                  {formatNumber(stats.turistificationIndex, 2)} / 100
                </Badge>
              </div>
              <Button
                color={saved ? 'warning' : 'outline-secondary'}
                disabled={favBusy}
                onClick={handleToggleFavorite}
              >
                {favBusy
                  ? 'Guardando...'
                  : saved
                    ? '★ En favoritos'
                    : '☆ Guardar en favoritos'}
              </Button>
            </div>
          </div>

          {favError && (
            <Alert color="danger" toggle={() => setFavError('')}>
              {favError}
            </Alert>
          )}

          <Row className="g-3 mb-3">
            <Col xs="6" md="4" lg="2">
              <div className="p-2 border rounded text-center h-100">
                <div className="kpi-value">{formatNumber(stats.totalListings)}</div>
                <div className="kpi-label">Anuncios activos</div>
              </div>
            </Col>
            <Col xs="6" md="4" lg="2">
              <div className="p-2 border rounded text-center h-100">
                <div className="kpi-value">
                  {formatNumber(stats.densityPerKm2, 1)}
                </div>
                <div className="kpi-label">Anuncios / km²</div>
              </div>
            </Col>
            <Col xs="6" md="4" lg="2">
              <div className="p-2 border rounded text-center h-100">
                <div className="kpi-value">
                  {formatNumber(stats.avgPrice, 2)} €
                </div>
                <div className="kpi-label">Precio medio / noche</div>
              </div>
            </Col>
            <Col xs="6" md="4" lg="2">
              <div className="p-2 border rounded text-center h-100">
                <div className="kpi-value">
                  {formatNumber(stats.avgEstimatedOccupancy, 0)} d
                </div>
                <div className="kpi-label">Ocupación est. / año</div>
              </div>
            </Col>
            <Col xs="6" md="4" lg="2">
              <div className="p-2 border rounded text-center h-100">
                <div className="kpi-value">
                  {formatNumber(stats.entireHomePct, 1)} %
                </div>
                <div className="kpi-label">Viviendas completas</div>
              </div>
            </Col>
            <Col xs="6" md="4" lg="2">
              <div className="p-2 border rounded text-center h-100">
                <div className="kpi-value">
                  {formatNumber(stats.multiHostPct, 1)} %
                </div>
                <div className="kpi-label">Anfitriones múltiples</div>
              </div>
            </Col>
          </Row>

          <div className="d-flex flex-wrap gap-2">
            <Button
              color="outline-dark"
              size="sm"
              onClick={() => scrollToSection('sec-graficas')}
            >
              Ir a gráficas
            </Button>
            <Button
              color="outline-dark"
              size="sm"
              onClick={() => scrollToSection('sec-calculadora')}
            >
              Ir a calculadora
            </Button>
            <Button
              color="outline-dark"
              size="sm"
              onClick={() => scrollToSection('sec-comentarios')}
            >
              Ir a comentarios ({neighbourhood.commentStats?.count || 0})
            </Button>
          </div>
        </CardBody>
      </Card>

      {/* Gráficas de evolución */}
      <section id="sec-graficas" className="mb-4">
        <h2 className="h4 fw-bold mb-3">Evolución trimestral y oferta</h2>
        <NeighbourhoodCharts
          snapshots={neighbourhood.snapshots || []}
          latestStats={stats}
        />
      </section>

      {/* Calculadora */}
      <section id="sec-calculadora" className="mb-4">
        <RentCalculator
          neighbourhoodId={neighbourhood._id}
          latestStats={stats}
          defaultLongTermRentEurM2={defaultRent}
        />
      </section>

      {/* Comentarios */}
      <section id="sec-comentarios">
        <NeighbourhoodComments neighbourhoodId={neighbourhood._id} />
      </section>
    </div>
  );
}