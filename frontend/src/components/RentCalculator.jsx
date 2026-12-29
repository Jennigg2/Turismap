import { useCallback, useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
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
  Form,
  FormGroup,
  FormText,
  Input,
  Label,
  Row,
  Spinner,
} from 'reactstrap';
import { api } from '../services/api';
import { formatNumber } from '../utils/mapMetrics';

function buildInitialForm(latestStats = {}, defaultRent = 15) {
  return {
    sqm: '65',
    nightlyPrice: latestStats.avgPrice > 0 ? String(latestStats.avgPrice) : '',
    occupancyDays:
      latestStats.avgEstimatedOccupancy > 0
        ? String(Math.round(latestStats.avgEstimatedOccupancy))
        : '150',
    rentEurM2: defaultRent > 0 ? String(defaultRent) : '15',
    expensesPct: '25',
    longTermExpensesPct: '10',
  };
}

export default function RentCalculator({
  neighbourhoodId,
  latestStats = {},
  defaultLongTermRentEurM2 = 15,
}) {
  const [form, setForm] = useState(() =>
    buildInitialForm(latestStats, defaultLongTermRentEurM2)
  );
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const runCalculation = useCallback(
    async (values) => {
      setError('');

      const params = {
        sqm: Number(values.sqm),
        nightlyPrice: Number(values.nightlyPrice),
        occupancyDays: Number(values.occupancyDays),
        rentEurM2: Number(values.rentEurM2),
        expensesPct: Number(values.expensesPct),
        longTermExpensesPct: Number(values.longTermExpensesPct),
      };

      if (!values.nightlyPrice || !Number.isFinite(params.nightlyPrice) || params.nightlyPrice < 1) {
        setError('Introduce un precio por noche válido (mínimo 1 €).');
        return;
      }

      setLoading(true);
      try {
        const res = await api.getCalculator(neighbourhoodId, params);
        setResult(res);
      } catch (err) {
        setError(err.message || 'No se pudo calcular la comparativa.');
      } finally {
        setLoading(false);
      }
    },
    [neighbourhoodId]
  );

  useEffect(() => {
    const initial = buildInitialForm(latestStats, defaultLongTermRentEurM2);
    setForm(initial);
    setResult(null);
    setError('');

    if (latestStats.avgPrice > 0) {
      runCalculation(initial);
    }
  }, [
    neighbourhoodId,
    latestStats.avgPrice,
    latestStats.avgEstimatedOccupancy,
    defaultLongTermRentEurM2,
    runCalculation,
  ]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    runCalculation(form);
  };

  const handleReset = () => {
    const initial = buildInitialForm(latestStats, defaultLongTermRentEurM2);
    setForm(initial);
    if (latestStats.avgPrice > 0) {
      runCalculation(initial);
    } else {
      setResult(null);
      setError('');
    }
  };

  const airbnb = result?.results?.airbnb;
  const longTerm = result?.results?.longTerm;
  const comparison = result?.results?.comparison;

  const chartData =
    airbnb && longTerm
      ? [
          {
            label: 'Bruto anual',
            Airbnb: airbnb.grossAnnual,
            'Alquiler largo plazo': longTerm.grossAnnual,
          },
          {
            label: 'Neto anual',
            Airbnb: airbnb.netAnnual,
            'Alquiler largo plazo': longTerm.netAnnual,
          },
        ]
      : [];

  return (
    <Card className="border-0 shadow-sm">
      <CardBody className="p-4">
        <div className="mb-3">
          <h3 className="h5 fw-bold mb-1">
            Calculadora: Airbnb vs. alquiler residencial
          </h3>
          <p className="text-muted small mb-0">
            Ajusta los parámetros de tu vivienda para estimar qué modalidad ofrece más
            ingresos netos antes de impuestos.
          </p>
        </div>

        <Row className="g-4">
          <Col lg="5">
            <Form onSubmit={handleSubmit}>
              <Row className="g-2">
                <Col xs="6">
                  <FormGroup>
                    <Label for="calc-sqm" className="small fw-semibold">
                      Superficie (m²)
                    </Label>
                    <Input
                      id="calc-sqm"
                      name="sqm"
                      type="number"
                      min="15"
                      max="500"
                      step="1"
                      value={form.sqm}
                      onChange={handleChange}
                      required
                    />
                  </FormGroup>
                </Col>
                <Col xs="6">
                  <FormGroup>
                    <Label for="calc-rent" className="small fw-semibold">
                      Alquiler (€/m²/mes)
                    </Label>
                    <Input
                      id="calc-rent"
                      name="rentEurM2"
                      type="number"
                      min="1"
                      max="200"
                      step="0.1"
                      value={form.rentEurM2}
                      onChange={handleChange}
                      required
                    />
                  </FormGroup>
                </Col>
                <Col xs="6">
                  <FormGroup>
                    <Label for="calc-nightly" className="small fw-semibold">
                      Tarifa Airbnb (€/noche)
                    </Label>
                    <Input
                      id="calc-nightly"
                      name="nightlyPrice"
                      type="number"
                      min="1"
                      max="20000"
                      step="0.01"
                      placeholder="p. ej. 150"
                      value={form.nightlyPrice}
                      onChange={handleChange}
                      required
                    />
                  </FormGroup>
                </Col>
                <Col xs="6">
                  <FormGroup>
                    <Label for="calc-occ" className="small fw-semibold">
                      Ocupación (días/año)
                    </Label>
                    <Input
                      id="calc-occ"
                      name="occupancyDays"
                      type="number"
                      min="0"
                      max="365"
                      step="1"
                      value={form.occupancyDays}
                      onChange={handleChange}
                      required
                    />
                  </FormGroup>
                </Col>
                <Col xs="6">
                  <FormGroup>
                    <Label for="calc-exp" className="small fw-semibold">
                      Gastos Airbnb (%)
                    </Label>
                    <Input
                      id="calc-exp"
                      name="expensesPct"
                      type="number"
                      min="0"
                      max="80"
                      step="1"
                      value={form.expensesPct}
                      onChange={handleChange}
                      required
                    />
                    <FormText>Limpieza, plataforma, suministros.</FormText>
                  </FormGroup>
                </Col>
                <Col xs="6">
                  <FormGroup>
                    <Label for="calc-ltexp" className="small fw-semibold">
                      Gastos alquiler (%)
                    </Label>
                    <Input
                      id="calc-ltexp"
                      name="longTermExpensesPct"
                      type="number"
                      min="0"
                      max="50"
                      step="1"
                      value={form.longTermExpensesPct}
                      onChange={handleChange}
                      required
                    />
                    <FormText>Comunidad, IBI, seguro, etc.</FormText>
                  </FormGroup>
                </Col>
              </Row>

              <div className="d-flex flex-wrap gap-2 mt-2">
                <Button color="primary" type="submit" disabled={loading}>
                  {loading ? (
                    <>
                      <Spinner size="sm" className="me-2" />
                      Calculando...
                    </>
                  ) : (
                    'Calcular'
                  )}
                </Button>
                <Button
                  color="outline-secondary"
                  type="button"
                  onClick={handleReset}
                  disabled={loading}
                >
                  Restablecer valores del barrio
                </Button>
              </div>
            </Form>
          </Col>

          <Col lg="7">
            {error && <Alert color="danger">{error}</Alert>}

            {!loading && !result && !error && (
              <Alert color="info">
                Este barrio no tiene precio medio registrado en el último periodo.
                Introduce una tarifa por noche y pulsa <strong>Calcular</strong>.
              </Alert>
            )}

            {result && airbnb && longTerm && comparison && (
              <div>
                <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 p-3 rounded bg-light border mb-3">
                  <div>
                    <div className="small text-muted">Opción más rentable (neto)</div>
                    <div className="fw-bold fs-5">
                      {comparison.betterOption === 'airbnb'
                        ? 'Alquiler turístico (Airbnb)'
                        : comparison.betterOption === 'alquiler_largo_plazo'
                          ? 'Alquiler de larga duración'
                          : 'Empate'}
                    </div>
                  </div>
                  <div className="text-sm-end">
                    <Badge
                      color={
                        comparison.betterOption === 'airbnb'
                          ? 'warning'
                          : comparison.betterOption === 'alquiler_largo_plazo'
                            ? 'success'
                            : 'secondary'
                      }
                      className="fs-6"
                    >
                      {comparison.diffAnnual > 0 ? '+' : ''}
                      {formatNumber(comparison.diffAnnual, 2)} €/año
                    </Badge>
                    <div className="small text-muted mt-1">
                      Diferencia mensual: {comparison.diffMonthly > 0 ? '+' : ''}
                      {formatNumber(comparison.diffMonthly, 2)} € ({comparison.diffPct > 0 ? '+' : ''}
                      {formatNumber(comparison.diffPct, 1)} %)
                    </div>
                  </div>
                </div>

                <Row className="g-2 mb-3">
                  <Col sm="6">
                    <div className="border rounded p-3 h-100">
                      <div className="small fw-bold text-primary mb-2">Airbnb</div>
                      <div className="d-flex justify-content-between small mb-1">
                        <span className="text-muted">Bruto anual</span>
                        <span>{formatNumber(airbnb.grossAnnual, 2)} €</span>
                      </div>
                      <div className="d-flex justify-content-between small mb-1">
                        <span className="text-muted">Gastos anuales</span>
                        <span>−{formatNumber(airbnb.expensesAnnual, 2)} €</span>
                      </div>
                      <hr className="my-2" />
                      <div className="d-flex justify-content-between fw-bold">
                        <span>Neto anual</span>
                        <span>{formatNumber(airbnb.netAnnual, 2)} €</span>
                      </div>
                      <div className="d-flex justify-content-between small text-muted mt-1">
                        <span>Neto mensual medio</span>
                        <span>{formatNumber(airbnb.netMonthly, 2)} €</span>
                      </div>
                    </div>
                  </Col>

                  <Col sm="6">
                    <div className="border rounded p-3 h-100">
                      <div className="small fw-bold text-success mb-2">
                        Alquiler residencial
                      </div>
                      <div className="d-flex justify-content-between small mb-1">
                        <span className="text-muted">Bruto anual</span>
                        <span>{formatNumber(longTerm.grossAnnual, 2)} €</span>
                      </div>
                      <div className="d-flex justify-content-between small mb-1">
                        <span className="text-muted">Gastos anuales</span>
                        <span>−{formatNumber(longTerm.expensesAnnual, 2)} €</span>
                      </div>
                      <hr className="my-2" />
                      <div className="d-flex justify-content-between fw-bold">
                        <span>Neto anual</span>
                        <span>{formatNumber(longTerm.netAnnual, 2)} €</span>
                      </div>
                      <div className="d-flex justify-content-between small text-muted mt-1">
                        <span>Neto mensual medio</span>
                        <span>{formatNumber(longTerm.netMonthly, 2)} €</span>
                      </div>
                    </div>
                  </Col>
                </Row>

                <div className="small mb-3">
                  <strong>Punto de equilibrio:</strong>{' '}
                  {comparison.breakEvenOccupancyDays === null
                    ? 'no calculable con estos gastos/tarifa.'
                    : comparison.breakEvenOccupancyDays > 365
                      ? `necesitarías ${comparison.breakEvenOccupancyDays} noches/año (> 365, por lo que no alcanza al alquiler residencial).`
                      : `necesitas ${comparison.breakEvenOccupancyDays} noches/año en Airbnb para igualar el ingreso neto del alquiler residencial.`}
                </div>

                <div style={{ width: '100%', height: 220 }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={chartData} margin={{ top: 4, right: 12, left: 0, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e9ecef" />
                      <XAxis dataKey="label" tick={{ fontSize: 12 }} />
                      <YAxis tick={{ fontSize: 12 }} unit=" €" />
                      <Tooltip
                        formatter={(value, name) => [`${formatNumber(value, 2)} €`, name]}
                      />
                      <Legend wrapperStyle={{ fontSize: 12 }} />
                      <Bar dataKey="Airbnb" fill="#0d6efd" radius={[5, 5, 0, 0]} maxBarSize={64} />
                      <Bar
                        dataKey="Alquiler largo plazo"
                        fill="#198754"
                        radius={[5, 5, 0, 0]}
                        maxBarSize={64}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>

                {result.note && (
                  <p className="text-muted small mt-2 mb-0">{result.note}</p>
                )}
              </div>
            )}
          </Col>
        </Row>
      </CardBody>
    </Card>
  );
}