import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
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

export default function FavoritesPage() {
  const { token, toggleFavorite, logout } = useAuth();
  const [favorites, setFavorites] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;

    api
      .getFavorites(token)
      .then((res) => {
        if (active) setFavorites(res.data || []);
      })
      .catch((err) => {
        if (!active) return;
        if (err.status === 401) {
          logout();
        } else {
          setError(err.message || 'No se pudieron cargar tus favoritos.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [token, logout]);

  const handleRemove = async (id) => {
    setError('');
    try {
      await toggleFavorite(id);
      setFavorites((prev) => prev.filter((item) => String(item._id) !== String(id)));
    } catch (err) {
      setError(err.message || 'No se pudo quitar el barrio de favoritos.');
    }
  };

  return (
    <div>
      <div className="mb-4">
        <h1 className="h3 fw-bold mb-1">Mis barrios favoritos</h1>
        <p className="text-muted mb-0">
          Acceso rápido a los barrios que estás siguiendo.
        </p>
      </div>

      {loading && (
        <div className="text-center py-5">
          <Spinner color="primary" />
        </div>
      )}

      {error && <Alert color="danger">{error}</Alert>}

      {!loading && !error && favorites.length === 0 && (
        <Alert color="info">
          Todavía no has guardado ningún barrio favorito. Explora{' '}
          <Link to="/" className="alert-link">
            las ciudades disponibles
          </Link>{' '}
          y guarda los barrios que te interesen cuando montemos el mapa en el siguiente paso.
        </Alert>
      )}

      {!loading && favorites.length > 0 && (
        <Row className="g-3">
          {favorites.map((n) => (
            <Col md="6" lg="4" key={n._id}>
              <Card className="h-100 border-0 shadow-sm">
                <CardBody className="d-flex flex-column">
                  <div className="d-flex justify-content-between align-items-start mb-2">
                    <div>
                      <h2 className="h5 fw-bold mb-0">{n.name}</h2>
                      <div className="text-muted small">
                        {n.city?.name || '—'}
                        {n.district ? ` · ${n.district}` : ''}
                      </div>
                    </div>
                    <Badge color="secondary">
                      {n.latestStats?.turistificationIndex ?? 0}
                    </Badge>
                  </div>

                  <div className="small text-muted mb-3">
                    {n.latestStats?.totalListings ?? 0} anuncios ·{' '}
                    {n.latestStats?.avgPrice ?? 0} €/noche
                  </div>

                  <div className="mt-auto d-flex gap-2">
                    <Button
                      tag={Link}
                      to={`/neighbourhood/${n._id}`}
                      color="primary"
                      size="sm"
                      className="flex-grow-1"
                    >
                      Ver ficha
                    </Button>
                    <Button
                      color="outline-danger"
                      size="sm"
                      onClick={() => handleRemove(n._id)}
                    >
                      Quitar
                    </Button>
                  </div>
                </CardBody>
              </Card>
            </Col>
          ))}
        </Row>
      )}
    </div>
  );
}