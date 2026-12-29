import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Alert,
  Badge,
  Button,
  ButtonGroup,
  Card,
  CardBody,
  Col,
  Form,
  Input,
  InputGroup,
  Pagination,
  PaginationItem,
  PaginationLink,
  Progress,
  Row,
  Spinner,
  Table,
} from 'reactstrap';
import { api } from '../services/api';
import { formatNumber } from '../utils/mapMetrics';

const CITY_LINKS = [
  { slug: 'madrid', label: 'Madrid' },
  { slug: 'barcelona', label: 'Barcelona' },
  { slug: 'malaga', label: 'Málaga' },
];

const PAGE_LIMIT = 20;

function truncateLabel(text, max = 18) {
  const str = String(text || '');
  return str.length > max ? `${str.slice(0, max - 1)}…` : str;
}

function HostsContent({ slug }) {
  const [response, setResponse] = useState(null);
  const [topChartHosts, setTopChartHosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [typeFilter, setTypeFilter] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [page, setPage] = useState(1);

  useEffect(() => {
    const timer = setTimeout(() => {
      const next = searchInput.trim();
      setSearchQuery((prev) => {
        if (prev !== next) setPage(1);
        return next;
      });
    }, 300);

    return () => clearTimeout(timer);
  }, [searchInput]);

  // Carga el top 10 sin filtros para la gráfica resumen de la ciudad
  useEffect(() => {
    let active = true;

    api
      .getCityHosts(slug, { limit: 10, page: 1 })
      .then((res) => {
        if (!active) return;
        setTopChartHosts(res.data || []);
      })
      .catch(() => {
        if (active) setTopChartHosts([]);
      });

    return () => {
      active = false;
    };
  }, [slug]);

  // Carga la tabla paginada según tipo, búsqueda y página actual
  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');

    api
      .getCityHosts(slug, {
        type: typeFilter,
        search: searchQuery,
        limit: PAGE_LIMIT,
        page,
      })
      .then((res) => {
        if (active) setResponse(res);
      })
      .catch((err) => {
        if (!active) return;
        setResponse(null);
        setError(err.message || 'No se pudo cargar el ranking de anfitriones.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [slug, typeFilter, searchQuery, page]);

  const handleTypeChange = (nextType) => {
    setTypeFilter(nextType);
    setPage(1);
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    const next = searchInput.trim();
    if (next !== searchQuery) {
      setSearchQuery(next);
      setPage(1);
    }
  };

  const handleClearSearch = () => {
    setSearchInput('');
    setSearchQuery('');
    setPage(1);
  };

  const handlePageChange = (nextPage) => {
    const totalPages = response?.pagination?.totalPages || 1;
    if (nextPage < 1 || nextPage > totalPages || nextPage === page) return;
    setPage(nextPage);
  };

  if (error && !response) {
    return (
      <Alert color="danger">
        <h1 className="h5 fw-bold mb-2">No se pudo cargar esta ciudad</h1>
        <p className="mb-3">{error}</p>
        <div className="d-flex flex-wrap gap-2">
          {CITY_LINKS.map((c) => (
            <Button
              key={c.slug}
              tag={Link}
              to={`/hosts/${c.slug}`}
              color="primary"
              size="sm"
            >
              {c.label}
            </Button>
          ))}
          <Button tag={Link} to="/" color="outline-secondary" size="sm">
            Volver al inicio
          </Button>
        </div>
      </Alert>
    );
  }

  const city = response?.city || { slug, name: slug, latestPeriod: '' };
  const stats = response?.stats || {};
  const pagination = response?.pagination || {
    page: 1,
    limit: PAGE_LIMIT,
    total: 0,
    totalPages: 1,
  };
  const hosts = response?.data || [];

  const corporatePctCity = Number(stats.corporateHostsPctInCity) || 0;
  const particularPctCity = Math.max(0, Math.round((100 - corporatePctCity) * 100) / 100);

  const chartData = topChartHosts.map((h) => ({
    name: h.name,
    shortName: truncateLabel(h.name, 16),
    totalListings: h.totalListings,
    hostType: h.hostType,
  }));

  const pageNumbers = Array.from(
    { length: pagination.totalPages },
    (_, idx) => idx + 1
  );

  return (
    <div>
      <div className="d-flex flex-wrap justify-content-between align-items-end gap-3 mb-3">
        <div>
          <h1 className="h2 fw-bold mb-1">Ranking de anfitriones en {city.name}</h1>
          <p className="text-muted mb-0">
            Periodo {city.latestPeriod || '—'} · Top {stats.topTotal || 0} anfitriones con
            más anuncios activos (particular: 1–2 pisos · empresa: ≥ 3 pisos).
          </p>
        </div>

        <div className="d-flex flex-wrap gap-2">
          <ButtonGroup size="sm">
            {CITY_LINKS.map((c) => (
              <Button
                key={c.slug}
                tag={Link}
                to={`/hosts/${c.slug}`}
                color={c.slug === slug ? 'primary' : 'outline-primary'}
              >
                {c.label}
              </Button>
            ))}
          </ButtonGroup>
          <Button
            tag={Link}
            to={`/city/${slug}`}
            color="outline-secondary"
            size="sm"
          >
            Ver mapa
          </Button>
        </div>
      </div>

      <Row className="g-3 mb-4">
        <Col sm="6" lg="3">
          <Card className="border-0 shadow-sm h-100">
            <CardBody>
              <div className="kpi-label mb-1">Anfitriones totales (ciudad)</div>
              <div className="h4 fw-bold mb-0">
                {formatNumber(stats.totalHostsInCity)}
              </div>
            </CardBody>
          </Card>
        </Col>
        <Col sm="6" lg="3">
          <Card className="border-0 shadow-sm h-100">
            <CardBody>
              <div className="kpi-label mb-1">Empresas (≥ 3 pisos en ciudad)</div>
              <div className="h4 fw-bold text-danger mb-0">
                {formatNumber(corporatePctCity, 2)} %
              </div>
              <div className="small text-muted">
                Particulares: {formatNumber(particularPctCity, 2)} %
              </div>
            </CardBody>
          </Card>
        </Col>
        <Col sm="6" lg="3">
          <Card className="border-0 shadow-sm h-100">
            <CardBody>
              <div className="kpi-label mb-1">Empresas en el top {stats.topTotal || 0}</div>
              <div className="h4 fw-bold mb-0">
                {formatNumber(stats.topCorporateCount)}
              </div>
              <div className="small text-muted">
                Acumulan {formatNumber(stats.topCorporateListings)} anuncios
              </div>
            </CardBody>
          </Card>
        </Col>
        <Col sm="6" lg="3">
          <Card className="border-0 shadow-sm h-100">
            <CardBody>
              <div className="kpi-label mb-1">
                Particulares en el top {stats.topTotal || 0}
              </div>
              <div className="h4 fw-bold mb-0">
                {formatNumber(stats.topParticularCount)}
              </div>
              <div className="small text-muted">
                Acumulan {formatNumber(stats.topParticularListings)} anuncios
              </div>
            </CardBody>
          </Card>
        </Col>
      </Row>

      <Row className="g-3 mb-4">
        <Col lg="5">
          <Card className="border-0 shadow-sm h-100">
            <CardBody className="d-flex flex-column justify-content-center">
              <h2 className="h6 fw-bold mb-2">
                Reparto de anfitriones en toda {city.name}
              </h2>
              <p className="small text-muted mb-3">
                Porcentaje calculado sobre todos los anfitriones detectados en el último
                trimestre, no solo sobre el ranking top {stats.topTotal || 100}.
              </p>

              <Progress multi className="mb-3" style={{ height: '1.5rem' }}>
                <Progress bar color="danger" value={corporatePctCity}>
                  {corporatePctCity >= 12 ? `${formatNumber(corporatePctCity, 1)}%` : ''}
                </Progress>
                <Progress bar color="success" value={particularPctCity}>
                  {particularPctCity >= 12 ? `${formatNumber(particularPctCity, 1)}%` : ''}
                </Progress>
              </Progress>

              <div className="d-flex justify-content-between small">
                <span>
                  <Badge color="danger" className="me-1">
                    Empresa
                  </Badge>
                  ≥ 3 anuncios ({formatNumber(corporatePctCity, 2)} %)
                </span>
                <span>
                  <Badge color="success" className="me-1">
                    Particular
                  </Badge>
                  1–2 anuncios ({formatNumber(particularPctCity, 2)} %)
                </span>
              </div>
            </CardBody>
          </Card>
        </Col>

        <Col lg="7">
          <Card className="border-0 shadow-sm h-100">
            <CardBody>
              <h2 className="h6 fw-bold mb-1">
                Top 10 anfitriones por número de anuncios
              </h2>
              <p className="small text-muted mb-2">
                Concentración de la oferta en los diez mayores gestores de {city.name}.
              </p>
              {chartData.length === 0 ? (
                <p className="text-muted small mb-0">Sin datos para mostrar.</p>
              ) : (
                <div style={{ width: '100%', height: 240 }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={chartData}
                      layout="vertical"
                      margin={{ top: 4, right: 20, left: 10, bottom: 0 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#e9ecef" />
                      <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11 }} />
                      <YAxis
                        type="category"
                        dataKey="shortName"
                        width={125}
                        tick={{ fontSize: 11 }}
                      />
                      <Tooltip
                        labelFormatter={(_, payload) =>
                          payload?.[0]?.payload?.name || ''
                        }
                        formatter={(value) => [formatNumber(value, 0), 'Anuncios']}
                      />
                      <Bar dataKey="totalListings" radius={[0, 4, 4, 0]}>
                        {chartData.map((entry) => (
                          <Cell
                            key={entry.name}
                            fill={entry.hostType === 'empresa' ? '#dc3545' : '#198754'}
                          />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </CardBody>
          </Card>
        </Col>
      </Row>

      <Card className="border-0 shadow-sm">
        <CardBody>
          <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
            <div className="d-flex flex-wrap align-items-center gap-2">
              <span className="small fw-semibold text-muted">Filtrar por tipo:</span>
              <ButtonGroup size="sm">
                <Button
                  color={typeFilter === '' ? 'dark' : 'outline-dark'}
                  onClick={() => handleTypeChange('')}
                >
                  Todos
                </Button>
                <Button
                  color={typeFilter === 'empresa' ? 'danger' : 'outline-danger'}
                  onClick={() => handleTypeChange('empresa')}
                >
                  Empresas
                </Button>
                <Button
                  color={typeFilter === 'particular' ? 'success' : 'outline-success'}
                  onClick={() => handleTypeChange('particular')}
                >
                  Particulares
                </Button>
              </ButtonGroup>
            </div>

            <Form onSubmit={handleSearchSubmit} style={{ minWidth: '240px', maxWidth: '340px' }} className="flex-grow-1">
              <InputGroup size="sm">
                <Input
                  type="search"
                  placeholder="Buscar por nombre de anfitrión..."
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                />
                {(searchInput || searchQuery) && (
                  <Button
                    type="button"
                    color="outline-secondary"
                    onClick={handleClearSearch}
                  >
                    Limpiar
                  </Button>
                )}
              </InputGroup>
            </Form>
          </div>

          {error && <Alert color="danger">{error}</Alert>}

          {loading ? (
            <div className="text-center py-5">
              <Spinner color="primary" />
              <p className="text-muted small mt-2 mb-0">Cargando anfitriones...</p>
            </div>
          ) : hosts.length === 0 ? (
            <Alert color="info" className="mb-0">
              {typeFilter === 'particular' && !searchQuery
                ? `No hay anfitriones particulares (1–2 anuncios) dentro del top ${stats.topTotal || 100} de ${city.name}: todos los puestos del ranking están ocupados por gestores con 3 o más anuncios. En el conjunto de la ciudad, el ${formatNumber(particularPctCity, 2)} % de los anfitriones son particulares.`
                : 'No se encontraron anfitriones con los filtros seleccionados.'}
            </Alert>
          ) : (
            <>
              <div className="table-responsive border rounded">
                <Table hover size="sm" className="mb-0 align-middle">
                  <thead className="table-light">
                    <tr>
                      <th style={{ width: '56px' }}>#</th>
                      <th>Anfitrión</th>
                      <th>Tipo</th>
                      <th className="text-end">Anuncios</th>
                      <th className="text-end">Completas</th>
                      <th className="text-end">Hab. priv.</th>
                      <th className="text-end">Precio medio</th>
                      <th>Barrios principales</th>
                    </tr>
                  </thead>
                  <tbody>
                    {hosts.map((host, idx) => {
                      const rank = (pagination.page - 1) * pagination.limit + idx + 1;
                      return (
                        <tr key={host._id}>
                          <td className="text-muted fw-semibold">{rank}</td>
                          <td>
                            <div className="fw-semibold">
                              {host.name}{' '}
                              {host.isSuperhost && (
                                <Badge color="warning" className="text-dark ms-1">
                                  Superhost
                                </Badge>
                              )}
                            </div>
                            <div className="small text-muted">
                              ID Airbnb: {host.airbnbHostId}
                            </div>
                          </td>
                          <td>
                            <Badge
                              color={host.hostType === 'empresa' ? 'danger' : 'success'}
                            >
                              {host.hostType === 'empresa' ? 'Empresa' : 'Particular'}
                            </Badge>
                          </td>
                          <td className="text-end fw-bold">
                            {formatNumber(host.totalListings)}
                          </td>
                          <td className="text-end">
                            {formatNumber(host.entireHomesCount)}
                          </td>
                          <td className="text-end">
                            {formatNumber(host.privateRoomsCount)}
                          </td>
                          <td className="text-end text-nowrap">
                            {formatNumber(host.avgPrice, 2)} €
                          </td>
                          <td>
                            <div className="d-flex flex-wrap gap-1">
                              {(host.neighbourhoodNames || []).map((name) => (
                                <Badge
                                  key={name}
                                  color="light"
                                  className="text-dark border fw-normal"
                                >
                                  {name}
                                </Badge>
                              ))}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </Table>
              </div>

              <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mt-3">
                <div className="small text-muted">
                  Mostrando {hosts.length} de {pagination.total} anfitriones (página{' '}
                  {pagination.page} de {pagination.totalPages})
                </div>

                {pagination.totalPages > 1 && (
                  <Pagination size="sm" className="mb-0">
                    <PaginationItem disabled={pagination.page <= 1}>
                      <PaginationLink
                        previous
                        onClick={() => handlePageChange(pagination.page - 1)}
                      />
                    </PaginationItem>

                    {pageNumbers.map((num) => (
                      <PaginationItem key={num} active={num === pagination.page}>
                        <PaginationLink onClick={() => handlePageChange(num)}>
                          {num}
                        </PaginationLink>
                      </PaginationItem>
                    ))}

                    <PaginationItem disabled={pagination.page >= pagination.totalPages}>
                      <PaginationLink
                        next
                        onClick={() => handlePageChange(pagination.page + 1)}
                      />
                    </PaginationItem>
                  </Pagination>
                )}
              </div>
            </>
          )}
        </CardBody>
      </Card>
    </div>
  );
}

export default function HostsPage() {
  const { slug } = useParams();
  return <HostsContent key={slug} slug={slug} />;
}