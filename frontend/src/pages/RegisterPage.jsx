import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Alert,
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
import { useAuth } from '../context/AuthContext';

export default function RegisterPage() {
  const [form, setForm] = useState({
    username: '',
    fullname: '',
    email: '',
    password: '',
  });
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const { register, login } = useAuth();
  const navigate = useNavigate();

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    const username = form.username.trim().toLowerCase();
    const email = form.email.trim().toLowerCase();
    const fullname = form.fullname.trim();

    if (!/^[a-z0-9_]{3,30}$/.test(username)) {
      setError(
        'El usuario debe tener entre 3 y 30 caracteres (solo minúsculas, números y guión bajo).'
      );
      return;
    }

    if (form.password.length < 8) {
      setError('La contraseña debe tener al menos 8 caracteres.');
      return;
    }

    setSubmitting(true);
    try {
      const payload = { username, email, password: form.password };
      if (fullname) payload.fullname = fullname;

      await register(payload);
      await login(username, form.password);
      navigate('/', { replace: true });
    } catch (err) {
      setError(err.message || 'No se pudo completar el registro.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Row className="justify-content-center">
      <Col md="6" lg="5">
        <Card className="border-0 shadow-sm">
          <CardBody className="p-4">
            <h1 className="h4 fw-bold mb-1">Crear cuenta</h1>
            <p className="text-muted small mb-4">
              Regístrate gratis para guardar barrios y opinar sobre su situación.
            </p>

            {error && <Alert color="danger">{error}</Alert>}

            <Form onSubmit={handleSubmit}>
              <FormGroup>
                <Label for="reg-username">Usuario</Label>
                <Input
                  id="reg-username"
                  name="username"
                  type="text"
                  autoComplete="username"
                  placeholder="mi_usuario"
                  value={form.username}
                  onChange={handleChange}
                  required
                />
                <FormText>De 3 a 30 caracteres: minúsculas, números y _</FormText>
              </FormGroup>

              <FormGroup>
                <Label for="reg-fullname">Nombre completo (opcional)</Label>
                <Input
                  id="reg-fullname"
                  name="fullname"
                  type="text"
                  maxLength={100}
                  value={form.fullname}
                  onChange={handleChange}
                />
              </FormGroup>

              <FormGroup>
                <Label for="reg-email">Correo electrónico</Label>
                <Input
                  id="reg-email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  placeholder="nombre@correo.com"
                  value={form.email}
                  onChange={handleChange}
                  required
                />
              </FormGroup>

              <FormGroup>
                <Label for="reg-password">Contraseña</Label>
                <Input
                  id="reg-password"
                  name="password"
                  type="password"
                  autoComplete="new-password"
                  value={form.password}
                  onChange={handleChange}
                  required
                />
                <FormText>Mínimo 8 caracteres.</FormText>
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
                    Creando cuenta...
                  </>
                ) : (
                  'Registrarse'
                )}
              </Button>
            </Form>

            <p className="text-center text-muted small mt-3 mb-0">
              ¿Ya tienes cuenta? <Link to="/login">Inicia sesión</Link>
            </p>
          </CardBody>
        </Card>
      </Col>
    </Row>
  );
}