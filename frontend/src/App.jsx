import { BrowserRouter, Link, Route, Routes } from 'react-router-dom';
import { Button, Card, CardBody, Container } from 'reactstrap';
import { AuthProvider } from './context/AuthContext';
import AppNavbar from './components/AppNavbar';
import ProtectedRoute from './components/ProtectedRoute';
import HomePage from './pages/HomePage';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import FavoritesPage from './pages/FavoritesPage';

function SectionPlaceholder({ title, description }) {
  return (
    <Card className="border-0 shadow-sm">
      <CardBody className="p-4">
        <h1 className="h4 fw-bold mb-2">{title}</h1>
        <p className="text-muted mb-3">{description}</p>
        <Button tag={Link} to="/" color="outline-primary" size="sm">
          Volver al inicio
        </Button>
      </CardBody>
    </Card>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <div className="d-flex flex-column min-vh-100">
          <AppNavbar />

          <Container className="flex-grow-1 pb-5">
            <Routes>
              <Route path="/" element={<HomePage />} />
              <Route
                path="/city/:slug"
                element={
                  <SectionPlaceholder
                    title="Mapa coroplético por barrios"
                    description="Esta pantalla la construiremos en el Paso 9 con Leaflet y la tabla buscable de barrios."
                  />
                }
              />
              <Route
                path="/neighbourhood/:id"
                element={
                  <SectionPlaceholder
                    title="Ficha del barrio"
                    description="Esta pantalla la construiremos en el Paso 10 con las gráficas de evolución trimestral, la calculadora y los comentarios."
                  />
                }
              />
              <Route
                path="/hosts/:slug"
                element={
                  <SectionPlaceholder
                    title="Ranking de anfitriones"
                    description="Esta pantalla la construiremos en el Paso 11 con filtros particular/empresa, búsqueda y paginación."
                  />
                }
              />
              <Route
                path="/compare"
                element={
                  <SectionPlaceholder
                    title="Comparador entre ciudades"
                    description="Esta pantalla la construiremos en el Paso 11 comparando Madrid, Barcelona y Málaga."
                  />
                }
              />
              <Route
                path="/favorites"
                element={
                  <ProtectedRoute>
                    <FavoritesPage />
                  </ProtectedRoute>
                }
              />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />
              <Route
                path="*"
                element={
                  <SectionPlaceholder
                    title="Página no encontrada (404)"
                    description="La ruta que buscas no existe en TurisMap."
                  />
                }
              />
            </Routes>
          </Container>

          <footer className="bg-white border-top py-3 text-center text-muted small">
            TurisMap · Datos de Inside Airbnb (Madrid, Barcelona y Málaga)
          </footer>
        </div>
      </AuthProvider>
    </BrowserRouter>
  );
}