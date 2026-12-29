import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Alert,
  Button,
  Card,
  CardBody,
  Col,
  Form,
  FormGroup,
  Input,
  Label,
  Row,
  Spinner,
} from 'reactstrap';
import { useAuth } from '../context/AuthContext';

export default function LoginPage() {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const redirectTo = location.state?.from?.pathname || '/';

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);

    try {
      await login(username.trim().toLowerCase(), password);
      navigate(redirectTo, { replace: true });
    } catch (err) {
      setError(err.message || 'No se pudo iniciar sesión.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Row className="justify-content-center">
      <Col md="6" lg="5">
        <Card className="border-0 shadow-sm">
          <CardBody className="p-4">
            <h1 className="h4 fw-bold mb-1">Iniciar sesión</h1>
            <p className="text-muted small mb-4">
              Accede para guardar barrios favoritos y publicar comentarios.
            </p>

            {error && <Alert color="danger">{error}</Alert>}

            <Form onSubmit={handleSubmit}>
              <FormGroup>
                <Label for="login-username">Usuario</Label>
                <Input
                  id="login-username"
                  name="username"
                  type="text"
                  autoComplete="username"
                  placeholder="p. ej. jennifer"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  required
                />
              </FormGroup>

              <FormGroup>
                <Label for="login-password">Contraseña</Label>
                <Input
                  id="login-password"
                  name="password"
                  type="password"
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
              </FormGroup>

              <Button
                color="primary"
                type="submit"
                className="w-100 mt-2"
                disabled={submitting}
              >
                {submitting ? (
                  <>
                    <Spinner size="sm" className="me-2" />
                    Entrando...
                  </>
                ) : (
                  'Entrar'
                )}
              </Button>
            </Form>

            <p className="text-center text-muted small mt-3 mb-0">
              ¿No tienes cuenta todavía? <Link to="/register">Regístrate aquí</Link>
            </p>
          </CardBody>
        </Card>
      </Col>
    </Row>
  );
}