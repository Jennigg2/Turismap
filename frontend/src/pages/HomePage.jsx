import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Alert,
  Badge,
  Button,
  Card,
  CardBody,
  CardFooter,
  Col,
  Row,
  Spinner,
} from 'reactstrap';
import { api } from '../services/api';

function getIndexColor(index) {
  if (index >= 65) return 'danger';
  if (index >= 55) return 'warning';
  return 'success';
}

function formatNumber(value) {
  return new Intl.NumberFormat('es-ES').format(value ?? 0);
}

export default function HomePage() {
  const [cities, setCities] = useState([]);
  const [health, setHealth] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;

    Promise.all([api.getCities(), api.getHealth()])
      .then(([citiesRes, healthRes]) => {
        if (!active) return;
        setCities(citiesRes.data || []);
        setHealth(healthRes);
      })
      .catch((err) => {
        if (!active) return;
        setError(
          err.message || 'No se pudo conectar con la API de TurisMap en localhost:3000.'
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  return (
    <div>
      <section className="bg-white border rounded-3 p-4 p-md-5 mb-4 shadow-sm">
        <div className="d-flex flex-wrap justify-content-between align-items-start gap-3">
          <div style={{ maxWidth: '680px' }}>
            <h1 className="h2 fw-bold mb-2">
              Análisis de turistificación urbana en España
            </h1>
            <p className="text-muted mb-3">
              Explora la presión del alquiler vacacional en <strong>Madrid</strong>,{' '}
              <strong>Barcelona</strong> y <strong>Málaga</strong> a partir de los
              datos de Inside Airbnb: mapa por barrios, evolución trimestral,
              anfitriones profesionales, comparador y calculadora de rentabilidad.
            </p>
            <div className="d-flex flex-wrap gap-2">
              <Button tag={Link} to="/city/madrid" color="primary">
                Explorar mapas
              </Button>
              <Button tag={Link} to="/compare" color="outline-secondary">
                Comparar ciudades
              </Button>
            </div>
          </div>

          {health && (
            <Badge
              color={health.database === 'connected' ? 'success' : 'warning'}
              className="px-3 py-2 fw-normal"
            >
              API activa · Base de datos {health.database}
            </Badge>
          )}
        </div>
      </section>

      {loading && (
        <div className="text-center py-5">
          <Spinner color="primary" />
          <p className="text-muted mt-2">Cargando datos de ciudades...</p>
        </div>
      )}

      {error && (
        <Alert color="danger">
          <strong>Error de conexión:</strong> {error}
          <div className="small mt-1">
            Comprueba que el backend esté arrancado con <code>npm run start:local</code>.
          </div>
        </Alert>
      )}

      {!loading && !error && (
        <Row className="g-4">
          {cities.map((city) => {
            const s = city.summary || {};
            const indexValue = s.avgTuristificationIndex ?? 0;

            return (
              <Col md="4" key={city._id}>
                <Card className="h-100 border-0 shadow-sm city-card">
                  <CardBody>
                    <div className="d-flex justify-content-between align-items-start mb-3">
                      <div>
                        <h2 className="h4 fw-bold mb-1">{city.name}</h2>
                        <span className="text-muted small">
                          Último periodo: {city.latestPeriod || '—'} ·{' '}
                          {s.totalNeighbourhoods || 0} barrios
                        </span>
                      </div>
                      <Badge color={getIndexColor(indexValue)} className="fs-6">
                        {indexValue}
                      </Badge>
                    </div>

                    <div className="small text-muted mb-3">
                      Índice medio de turistificación (0–100)
                    </div>

                    <Row className="g-3">
                      <Col xs="6">
                        <div className="kpi-value">{formatNumber(s.totalListings)}</div>
                        <div className="kpi-label">Anuncios activos</div>
                      </Col>
                      <Col xs="6">
                        <div className="kpi-value">{s.avgPrice ?? 0} €</div>
                        <div className="kpi-label">Precio medio / noche</div>
                      </Col>
                      <Col xs="6">
                        <div className="kpi-value">{s.entireHomePct ?? 0} %</div>
                        <div className="kpi-label">Viviendas completas</div>
                      </Col>
                      <Col xs="6">
                        <div className="kpi-value">{s.multiHostPct ?? 0} %</div>
                        <div className="kpi-label">Anfitriones múltiples</div>
                      </Col>
                      <Col xs="6">
                        <div className="kpi-value">{formatNumber(s.totalHosts)}</div>
                        <div className="kpi-label">Anfitriones totales</div>
                      </Col>
                      <Col xs="6">
                        <div className="kpi-value">{s.corporateHostsPct ?? 0} %</div>
                        <div className="kpi-label">Empresas (≥3 pisos)</div>
                      </Col>
                    </Row>
                  </CardBody>

                  <CardFooter className="bg-white border-top-0 pt-0 pb-3 px-3 d-flex gap-2">
                    <Button
                      tag={Link}
                      to={`/city/${city.slug}`}
                      color="primary"
                      size="sm"
                      className="flex-grow-1"
                    >
                      Ver mapa
                    </Button>
                    <Button
                      tag={Link}
                      to={`/hosts/${city.slug}`}
                      color="outline-secondary"
                      size="sm"
                      className="flex-grow-1"
                    >
                      Anfitriones
                    </Button>
                  </CardFooter>
                </Card>
              </Col>
            );
          })}
        </Row>
      )}
    </div>
  );
}