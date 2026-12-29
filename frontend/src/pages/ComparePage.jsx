import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Alert,
  Badge,
  Button,
  Card,
  CardBody,
  Col,
  FormGroup,
  Input,
  Label,
  Row,
  Spinner,
  Table,
} from 'reactstrap';
import { api } from '../services/api';
import { formatNumber, getIndexBadgeColor } from '../utils/mapMetrics';

const CITY_COLORS = {
  madrid: '#0d6efd',
  barcelona: '#dc3545',
  malaga: '#198754',
};

function getCityColor(slug) {
  return CITY_COLORS[slug] || '#6f42c1';
}

const TABLE_ROWS = [
  {
    key: 'avgTuristificationIndex',
    label: 'Índice medio de turistificación (0–100)',
    getValue: (c) => Number(c.summary?.avgTuristificationIndex) || 0,
    format: (v) => formatNumber(v, 2),
  },
  {
    key: 'totalListings',
    label: 'Anuncios activos',
    getValue: (c) => Number(c.summary?.totalListings) || 0,
    format: (v) => formatNumber(v, 0),
  },
  {
    key: 'avgPrice',
    label: 'Precio medio por noche (€)',
    getValue: (c) => Number(c.summary?.avgPrice) || 0,
    format: (v) => `${formatNumber(v, 2)} €`,
  },
  {
    key: 'entireHomePct',
    label: 'Viviendas completas (%)',
    getValue: (c) => Number(c.summary?.entireHomePct) || 0,
    format: (v) => `${formatNumber(v, 2)} %`,
  },
  {
    key: 'multiHostPct',
    label: 'Anfitriones múltiples (%)',
    getValue: (c) => Number(c.summary?.multiHostPct) || 0,
    format: (v) => `${formatNumber(v, 2)} %`,
  },
  {
    key: 'totalHosts',
    label: 'Anfitriones totales',
    getValue: (c) => Number(c.summary?.totalHosts) || 0,
    format: (v) => formatNumber(v, 0),
  },
  {
    key: 'corporateHostsPct',
    label: 'Anfitriones empresa ≥ 3 pisos (%)',
    getValue: (c) => Number(c.summary?.corporateHostsPct) || 0,
    format: (v) => `${formatNumber(v, 2)} %`,
  },
  {
    key: 'totalNeighbourhoods',
    label: 'Barrios / zonas analizadas',
    getValue: (c) => Number(c.summary?.totalNeighbourhoods) || 0,
    format: (v) => formatNumber(v, 0),
  },
  {
    key: 'defaultLongTermRentEurM2',
    label: 'Alquiler residencial ref. (€/m²/mes)',
    getValue: (c) => Number(c.defaultLongTermRentEurM2) || 0,
    format: (v) => `${formatNumber(v, 2)} €/m²`,
  },
];

export default function ComparePage() {
  const [allCities, setAllCities] = useState([]);
  const [selectedSlugs, setSelectedSlugs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');

    api
      .compareCities()
      .then((res) => {
        if (!active) return;
        const cities = res.data || [];
        setAllCities(cities);
        setSelectedSlugs(cities.map((c) => c.slug));
      })
      .catch((err) => {
        if (!active) return;
        setError(err.message || 'No se pudo cargar la comparativa de ciudades.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const toggleCity = (slug) => {
    setSelectedSlugs((prev) => {
      if (prev.includes(slug)) {
        if (prev.length === 1) return prev;
        return prev.filter((item) => item !== slug);
      }
      return [...prev, slug];
    });
  };

  const selectedCities = useMemo(
    () => allCities.filter((c) => selectedSlugs.includes(c.slug)),
    [allCities, selectedSlugs]
  );

  const percentageChartData = useMemo(
    () => [
      {
        metric: 'Índice turistificación',
        ...Object.fromEntries(
          selectedCities.map((c) => [c.name, c.summary?.avgTuristificationIndex ?? 0])
        ),
      },
      {
        metric: 'Viv. completas (%)',
        ...Object.fromEntries(
          selectedCities.map((c) => [c.name, c.summary?.entireHomePct ?? 0])
        ),
      },
      {
        metric: 'Multianfitrión (%)',
        ...Object.fromEntries(
          selectedCities.map((c) => [c.name, c.summary?.multiHostPct ?? 0])
        ),
      },
      {
        metric: 'Empresas (%)',
        ...Object.fromEntries(
          selectedCities.map((c) => [c.name, c.summary?.corporateHostsPct ?? 0])
        ),
      },
    ],
    [selectedCities]
  );

  const priceChartData = useMemo(
    () =>
      selectedCities.map((c) => ({
        slug: c.slug,
        name: c.name,
        avgPrice: c.summary?.avgPrice ?? 0,
      })),
    [selectedCities]
  );

  const volumeChartData = useMemo(
    () =>
      selectedCities.map((c) => ({
        name: c.name,
        'Anuncios activos': c.summary?.totalListings ?? 0,
        'Anfitriones totales': c.summary?.totalHosts ?? 0,
      })),
    [selectedCities]
  );

  if (loading) {
    return (
      <div className="text-center py-5">
        <Spinner color="primary" />
        <p className="text-muted mt-2 mb-0">Cargando comparativa...</p>
      </div>
    );
  }

  if (error) {
    return (
      <Alert color="danger">
        <strong>Error:</strong> {error}
      </Alert>
    );
  }

  return (
    <div>
      <div className="d-flex flex-wrap justify-content-between align-items-end gap-3 mb-3">
        <div>
          <h1 className="h2 fw-bold mb-1">Comparador entre ciudades</h1>
          <p className="text-muted mb-0">
            Contrasta los principales indicadores de turistificación, precios y
            concentración de oferta en el mismo periodo.
          </p>
        </div>

        <Button tag={Link} to="/" color="outline-secondary" size="sm">
          Volver al inicio
        </Button>
      </div>

      <Card className="border-0 shadow-sm mb-4">
        <CardBody className="py-3 px-4 d-flex flex-wrap align-items-center justify-content-between gap-2">
          <div className="d-flex flex-wrap align-items-center gap-3">
            <span className="small fw-semibold text-muted">Ciudades incluidas:</span>
            {allCities.map((city) => {
              const checked = selectedSlugs.includes(city.slug);
              const isOnlyOne = checked && selectedSlugs.length === 1;
              return (
                <FormGroup check inline key={city.slug} className="mb-0">
                  <Input
                    type="checkbox"
                    id={`compare-${city.slug}`}
                    checked={checked}
                    disabled={isOnlyOne}
                    onChange={() => toggleCity(city.slug)}
                  />
                  <Label
                    check
                    htmlFor={`compare-${city.slug}`}
                    className="fw-semibold d-inline-flex align-items-center gap-1"
                  >
                    <span
                      style={{
                        width: 10,
                        height: 10,
                        borderRadius: '50%',
                        backgroundColor: getCityColor(city.slug),
                        display: 'inline-block',
                      }}
                    />
                    {city.name}
                    <span className="text-muted fw-normal small">
                      ({city.latestPeriod || '—'})
                    </span>
                  </Label>
                </FormGroup>
              );
            })}
          </div>

          {selectedSlugs.length < allCities.length && (
            <Button
              size="sm"
              color="outline-primary"
              onClick={() => setSelectedSlugs(allCities.map((c) => c.slug))}
            >
              Seleccionar todas
            </Button>
          )}
        </CardBody>
      </Card>

      <Card className="border-0 shadow-sm mb-4">
        <CardBody>
          <div className="d-flex flex-wrap justify-content-between align-items-baseline gap-2 mb-3">
            <h2 className="h5 fw-bold mb-0">Indicadores globales lado a lado</h2>
            <span className="small text-muted">
              Se resalta el valor más alto en cada fila al comparar 2 o más ciudades.
            </span>
          </div>

          <div className="table-responsive border rounded">
            <Table hover className="mb-0 align-middle">
              <thead className="table-light">
                <tr>
                  <th>Indicador</th>
                  {selectedCities.map((city) => (
                    <th key={city.slug} className="text-end">
                      <span
                        className="me-1"
                        style={{
                          width: 9,
                          height: 9,
                          borderRadius: '50%',
                          backgroundColor: getCityColor(city.slug),
                          display: 'inline-block',
                        }}
                      />
                      {city.name}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {TABLE_ROWS.map((row) => {
                  const values = selectedCities.map((c) => row.getValue(c));
                  const maxVal = values.length > 1 ? Math.max(...values) : null;

                  return (
                    <tr key={row.key}>
                      <td className="fw-medium">{row.label}</td>
                      {selectedCities.map((city, idx) => {
                        const val = values[idx];
                        const isMax = maxVal !== null && val === maxVal && maxVal > 0;
                        return (
                          <td key={city.slug} className="text-end text-nowrap">
                            <span className={isMax ? 'fw-bold text-dark' : ''}>
                              {row.format(val)}
                            </span>
                            {isMax && (
                              <Badge color="light" className="text-primary border ms-2">
                                Máx.
                              </Badge>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </Table>
          </div>
        </CardBody>
      </Card>

      <Row className="g-3 mb-4">
        <Col lg="7">
          <Card className="border-0 shadow-sm h-100">
            <CardBody>
              <h2 className="h6 fw-bold mb-1">
                Índice medio y estructura porcentual (0–100)
              </h2>
              <p className="small text-muted mb-3">
                Comparativa sobre la misma escala de presión turística y profesionalización.
              </p>
              <div style={{ width: '100%', height: 290 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={percentageChartData}
                    margin={{ top: 8, right: 16, left: 0, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#e9ecef" />
                    <XAxis dataKey="metric" tick={{ fontSize: 11 }} />
                    <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} />
                    <Tooltip
                      formatter={(value, name, props) => {
                        const isIndex =
                          props?.payload?.metric === 'Índice turistificación';
                        return [
                          isIndex
                            ? `${formatNumber(value, 2)} / 100`
                            : `${formatNumber(value, 2)} %`,
                          name,
                        ];
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: 12 }} />
                    {selectedCities.map((city) => (
                      <Bar
                        key={city.slug}
                        dataKey={city.name}
                        fill={getCityColor(city.slug)}
                        radius={[4, 4, 0, 0]}
                        maxBarSize={42}
                      />
                    ))}
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </CardBody>
          </Card>
        </Col>

        <Col lg="5">
          <Card className="border-0 shadow-sm h-100">
            <CardBody>
              <h2 className="h6 fw-bold mb-1">Precio medio por noche (€)</h2>
              <p className="small text-muted mb-3">
                Tarifa media de los anuncios con precio válido en el último trimestre.
              </p>
              <div style={{ width: '100%', height: 290 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={priceChartData}
                    margin={{ top: 8, right: 16, left: 0, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#e9ecef" />
                    <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                    <YAxis tick={{ fontSize: 11 }} unit=" €" />
                    <Tooltip
                      formatter={(value) => [`${formatNumber(value, 2)} €`, 'Precio medio']}
                    />
                    <Bar dataKey="avgPrice" radius={[6, 6, 0, 0]} maxBarSize={68}>
                      {priceChartData.map((entry) => (
                        <Cell key={entry.slug} fill={getCityColor(entry.slug)} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </CardBody>
          </Card>
        </Col>

        <Col lg="12">
          <Card className="border-0 shadow-sm">
            <CardBody>
              <h2 className="h6 fw-bold mb-1">
                Volumen de oferta: anuncios activos frente a anfitriones totales
              </h2>
              <p className="small text-muted mb-3">
                La diferencia entre ambas barras refleja cuántos anuncios gestiona de media
                cada anfitrión en cada ciudad.
              </p>
              <div style={{ width: '100%', height: 260 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={volumeChartData}
                    margin={{ top: 8, right: 20, left: 10, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#e9ecef" />
                    <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip
                      formatter={(value, name) => [formatNumber(value, 0), name]}
                    />
                    <Legend wrapperStyle={{ fontSize: 12 }} />
                    <Bar
                      dataKey="Anuncios activos"
                      fill="#0d6efd"
                      radius={[5, 5, 0, 0]}
                      maxBarSize={64}
                    />
                    <Bar
                      dataKey="Anfitriones totales"
                      fill="#6c757d"
                      radius={[5, 5, 0, 0]}
                      maxBarSize={64}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </CardBody>
          </Card>
        </Col>
      </Row>

      <h2 className="h4 fw-bold mb-3">Top 3 barrios más turistificados por ciudad</h2>
      <Row className="g-3">
        {selectedCities.map((city) => (
          <Col md="6" lg="4" key={city.slug}>
            <Card className="border-0 shadow-sm h-100">
              <CardBody className="d-flex flex-column">
                <div className="d-flex justify-content-between align-items-center mb-3">
                  <h3 className="h5 fw-bold mb-0">{city.name}</h3>
                  <Badge color="secondary">{city.latestPeriod || '—'}</Badge>
                </div>

                <div className="d-flex flex-column gap-2 mb-3">
                  {(city.topNeighbourhoods || []).map((n, idx) => {
                    const stats = n.latestStats || {};
                    return (
                      <div
                        key={n._id}
                        className="border rounded p-2 d-flex justify-content-between align-items-center gap-2"
                      >
                        <div>
                          <div className="fw-semibold small">
                            {idx + 1}.{' '}
                            <Link
                              to={`/neighbourhood/${n._id}`}
                              className="text-decoration-none"
                            >
                              {n.name}
                            </Link>
                          </div>
                          <div className="text-muted" style={{ fontSize: '0.76rem' }}>
                            {n.district ? `${n.district} · ` : ''}
                            {formatNumber(stats.totalListings)} anuncios ·{' '}
                            {formatNumber(stats.avgPrice, 0)} €/noche
                          </div>
                        </div>
                        <Badge color={getIndexBadgeColor(stats.turistificationIndex)}>
                          {formatNumber(stats.turistificationIndex, 2)}
                        </Badge>
                      </div>
                    );
                  })}
                </div>

                <div className="mt-auto d-flex gap-2">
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
                </div>
              </CardBody>
            </Card>
          </Col>
        ))}
      </Row>
    </div>
  );
}