import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Alert, Card, CardBody, Col, Row } from 'reactstrap';
import { formatNumber } from '../utils/mapMetrics';

const ROOM_COLORS = ['#0d6efd', '#198754', '#ffc107', '#6f42c1'];

export default function NeighbourhoodCharts({ snapshots = [], latestStats = {} }) {
  const ordered = [...snapshots].sort((a, b) =>
    String(a.period || '').localeCompare(String(b.period || ''))
  );

  const roomData = [
    { name: 'Viviendas completas', value: Number(latestStats.entireHomeCount) || 0 },
    { name: 'Hab. privadas', value: Number(latestStats.privateRoomCount) || 0 },
    { name: 'Hab. compartidas', value: Number(latestStats.sharedRoomCount) || 0 },
    { name: 'Hab. de hotel', value: Number(latestStats.hotelRoomCount) || 0 },
  ];

  const nonZeroRoomData = roomData.filter((item) => item.value > 0);
  const totalRooms = roomData.reduce((sum, item) => sum + item.value, 0);

  if (!ordered.length) {
    return (
      <Alert color="info" className="mb-0">
        No hay datos históricos trimestrales disponibles para este barrio.
      </Alert>
    );
  }

  return (
    <Row className="g-3">
      {/* Gráfica 1: Índice de turistificación y porcentajes */}
      <Col lg="6">
        <Card className="border-0 shadow-sm h-100">
          <CardBody>
            <h3 className="h6 fw-bold mb-1">
              Índice de turistificación y estructura de la oferta
            </h3>
            <p className="small text-muted mb-3">
              Evolución trimestral del índice (0–100), % de viviendas completas y % de
              anfitriones múltiples.
            </p>
            <div style={{ width: '100%', height: 280 }}>
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={ordered} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e9ecef" />
                  <XAxis dataKey="period" tick={{ fontSize: 12 }} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 12 }} />
                  <Tooltip
                    formatter={(value, name) => [
                      name.includes('%')
                        ? `${formatNumber(value, 2)} %`
                        : formatNumber(value, 2),
                      name,
                    ]}
                  />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Line
                    type="monotone"
                    dataKey="turistificationIndex"
                    name="Índice (0–100)"
                    stroke="#dc3545"
                    strokeWidth={2.5}
                    dot={{ r: 4 }}
                  />
                  <Line
                    type="monotone"
                    dataKey="entireHomePct"
                    name="Viviendas completas (%)"
                    stroke="#0d6efd"
                    strokeWidth={2}
                    dot={{ r: 3 }}
                  />
                  <Line
                    type="monotone"
                    dataKey="multiHostPct"
                    name="Anfitriones múltiples (%)"
                    stroke="#fd7e14"
                    strokeWidth={2}
                    dot={{ r: 3 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </CardBody>
        </Card>
      </Col>

      {/* Gráfica 2: Precio medio y mediano */}
      <Col lg="6">
        <Card className="border-0 shadow-sm h-100">
          <CardBody>
            <h3 className="h6 fw-bold mb-1">Evolución del precio por noche (€)</h3>
            <p className="small text-muted mb-3">
              Comparativa entre precio medio y precio mediano (menos sensible a pisos
              de lujo puntuales).
            </p>
            <div style={{ width: '100%', height: 280 }}>
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={ordered} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e9ecef" />
                  <XAxis dataKey="period" tick={{ fontSize: 12 }} />
                  <YAxis tick={{ fontSize: 12 }} unit=" €" />
                  <Tooltip
                    formatter={(value, name) => [`${formatNumber(value, 2)} €`, name]}
                  />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Line
                    type="monotone"
                    dataKey="avgPrice"
                    name="Precio medio"
                    stroke="#0d6efd"
                    strokeWidth={2.5}
                    dot={{ r: 4 }}
                  />
                  <Line
                    type="monotone"
                    dataKey="medianPrice"
                    name="Precio mediano"
                    stroke="#198754"
                    strokeWidth={2}
                    dot={{ r: 3 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </CardBody>
        </Card>
      </Col>

      {/* Gráfica 3: Anuncios activos por trimestre */}
      <Col lg="6">
        <Card className="border-0 shadow-sm h-100">
          <CardBody>
            <h3 className="h6 fw-bold mb-1">Evolución de anuncios activos</h3>
            <p className="small text-muted mb-3">
              Total de anuncios registrados en el barrio en cada snapshot trimestral.
            </p>
            <div style={{ width: '100%', height: 260 }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={ordered} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e9ecef" />
                  <XAxis dataKey="period" tick={{ fontSize: 12 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                  <Tooltip
                    formatter={(value) => [formatNumber(value, 0), 'Anuncios']}
                  />
                  <Bar
                    dataKey="totalListings"
                    name="Anuncios activos"
                    fill="#0d6efd"
                    radius={[6, 6, 0, 0]}
                    maxBarSize={72}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardBody>
        </Card>
      </Col>

      {/* Gráfica 4: Tipos de alojamiento */}
      <Col lg="6">
        <Card className="border-0 shadow-sm h-100">
          <CardBody>
            <h3 className="h6 fw-bold mb-1">
              Tipos de alojamiento ({latestStats.period || 'último periodo'})
            </h3>
            <p className="small text-muted mb-3">
              Reparto actual de los {formatNumber(totalRooms, 0)} anuncios del barrio.
            </p>

            {totalRooms === 0 ? (
              <Alert color="light" className="mb-0 border">
                Sin anuncios registrados en este periodo.
              </Alert>
            ) : (
              <Row className="align-items-center g-2">
                <Col sm="7">
                  <div style={{ width: '100%', height: 240 }}>
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={nonZeroRoomData}
                          dataKey="value"
                          nameKey="name"
                          cx="50%"
                          cy="50%"
                          innerRadius={52}
                          outerRadius={88}
                          paddingAngle={2}
                        >
                          {nonZeroRoomData.map((entry) => {
                            const colorIdx = roomData.findIndex(
                              (r) => r.name === entry.name
                            );
                            return (
                              <Cell
                                key={entry.name}
                                fill={ROOM_COLORS[colorIdx] || '#6c757d'}
                              />
                            );
                          })}
                        </Pie>
                        <Tooltip
                          formatter={(value, name) => {
                            const pct =
                              totalRooms > 0 ? (Number(value) / totalRooms) * 100 : 0;
                            return [
                              `${formatNumber(value, 0)} (${formatNumber(pct, 1)} %)`,
                              name,
                            ];
                          }}
                        />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                </Col>
                <Col sm="5">
                  <ul className="list-unstyled small mb-0">
                    {roomData.map((item, idx) => {
                      const pct =
                        totalRooms > 0 ? (item.value / totalRooms) * 100 : 0;
                      return (
                        <li
                          key={item.name}
                          className="d-flex justify-content-between align-items-center mb-2 gap-2"
                        >
                          <span className="d-flex align-items-center gap-2">
                            <span
                              style={{
                                width: 10,
                                height: 10,
                                borderRadius: 2,
                                backgroundColor: ROOM_COLORS[idx],
                                display: 'inline-block',
                                flexShrink: 0,
                              }}
                            />
                            <span>{item.name}</span>
                          </span>
                          <span className="text-nowrap fw-semibold">
                            {formatNumber(item.value, 0)}{' '}
                            <span className="text-muted fw-normal">
                              ({formatNumber(pct, 1)}%)
                            </span>
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                </Col>
              </Row>
            )}
          </CardBody>
        </Card>
      </Col>
    </Row>
  );
}