import { useCallback, useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  Alert,
  Badge,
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
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { formatNumber } from '../utils/mapMetrics';

function formatDate(value) {
  if (!value) return '';
  return new Date(value).toLocaleString('es-ES', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

function renderStars(rating) {
  const n = Number(rating) || 0;
  return '★'.repeat(n) + '☆'.repeat(Math.max(0, 5 - n));
}

export default function NeighbourhoodComments({ neighbourhoodId }) {
  const { user, token, isAuthenticated, logout } = useAuth();
  const location = useLocation();

  const [comments, setComments] = useState([]);
  const [avgRating, setAvgRating] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [text, setText] = useState('');
  const [rating, setRating] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formMsg, setFormMsg] = useState({ type: '', text: '' });

  const [editingId, setEditingId] = useState(null);
  const [editText, setEditText] = useState('');
  const [editRating, setEditRating] = useState('');
  const [busyId, setBusyId] = useState(null);

  const loadComments = useCallback(async () => {
    setError('');
    try {
      const res = await api.getComments(neighbourhoodId);
      setComments(res.data || []);
      setAvgRating(res.avgRating ?? null);
    } catch (err) {
      setError(err.message || 'No se pudieron cargar los comentarios.');
    } finally {
      setLoading(false);
    }
  }, [neighbourhoodId]);

  useEffect(() => {
    setLoading(true);
    setEditingId(null);
    setFormMsg({ type: '', text: '' });
    loadComments();
  }, [loadComments]);

  const handleCreate = async (e) => {
    e.preventDefault();
    setFormMsg({ type: '', text: '' });

    const trimmed = text.trim();
    if (trimmed.length < 3) {
      setFormMsg({
        type: 'danger',
        text: 'El comentario debe tener al menos 3 caracteres.',
      });
      return;
    }

    const payload = { text: trimmed };
    if (rating !== '') {
      payload.rating = Number(rating);
    }

    setSubmitting(true);
    try {
      await api.createComment(neighbourhoodId, payload, token);
      setText('');
      setRating('');
      setFormMsg({ type: 'success', text: 'Comentario publicado correctamente.' });
      await loadComments();
    } catch (err) {
      if (err.status === 401) {
        logout();
      }
      setFormMsg({
        type: 'danger',
        text: err.message || 'No se pudo publicar el comentario.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const startEdit = (comment) => {
    setFormMsg({ type: '', text: '' });
    setEditingId(comment._id);
    setEditText(comment.text || '');
    setEditRating(
      comment.rating !== undefined && comment.rating !== null
        ? String(comment.rating)
        : ''
    );
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditText('');
    setEditRating('');
  };

  const handleSaveEdit = async (commentId) => {
    const trimmed = editText.trim();
    if (trimmed.length < 3) {
      setFormMsg({
        type: 'danger',
        text: 'El comentario debe tener al menos 3 caracteres.',
      });
      return;
    }

    setBusyId(commentId);
    setFormMsg({ type: '', text: '' });
    try {
      await api.updateComment(
        commentId,
        {
          text: trimmed,
          rating: editRating === '' ? null : Number(editRating),
        },
        token
      );
      setEditingId(null);
      setFormMsg({ type: 'success', text: 'Comentario actualizado.' });
      await loadComments();
    } catch (err) {
      if (err.status === 401) {
        logout();
      }
      setFormMsg({
        type: 'danger',
        text: err.message || 'No se pudo actualizar el comentario.',
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (commentId) => {
    if (!window.confirm('¿Seguro que quieres eliminar este comentario?')) {
      return;
    }

    setBusyId(commentId);
    setFormMsg({ type: '', text: '' });
    try {
      await api.deleteComment(commentId, token);
      if (editingId === commentId) cancelEdit();
      setFormMsg({ type: 'success', text: 'Comentario eliminado.' });
      await loadComments();
    } catch (err) {
      if (err.status === 401) {
        logout();
      }
      setFormMsg({
        type: 'danger',
        text: err.message || 'No se pudo eliminar el comentario.',
      });
    } finally {
      setBusyId(null);
    }
  };

  return (
    <Card className="border-0 shadow-sm">
      <CardBody className="p-4">
        <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
          <div>
            <h3 className="h5 fw-bold mb-0">
              Comentarios sobre el barrio{' '}
              <span className="text-muted fw-normal small">({comments.length})</span>
            </h3>
            <p className="text-muted small mb-0">
              Opiniones de la comunidad sobre la convivencia y la presión turística.
            </p>
          </div>

          {avgRating !== null && (
            <Badge color="warning" className="text-dark fs-6 px-3 py-2">
              ★ {formatNumber(avgRating, 2)} / 5
            </Badge>
          )}
        </div>

        {formMsg.text && (
          <Alert
            color={formMsg.type || 'info'}
            toggle={() => setFormMsg({ type: '', text: '' })}
          >
            {formMsg.text}
          </Alert>
        )}

        {isAuthenticated ? (
          <Form onSubmit={handleCreate} className="bg-light border rounded p-3 mb-4">
            <Row className="g-2">
              <Col md="9">
                <FormGroup className="mb-2 mb-md-0">
                  <Label for="new-comment-text" className="small fw-semibold">
                    Escribe tu comentario
                  </Label>
                  <Input
                    id="new-comment-text"
                    type="textarea"
                    rows="2"
                    maxLength={1000}
                    placeholder="¿Cómo percibes la turistificación en este barrio?"
                    value={text}
                    onChange={(e) => setText(e.target.value)}
                    required
                  />
                </FormGroup>
              </Col>
              <Col md="3">
                <FormGroup className="mb-2">
                  <Label for="new-comment-rating" className="small fw-semibold">
                    Valoración (opcional)
                  </Label>
                  <Input
                    id="new-comment-rating"
                    type="select"
                    value={rating}
                    onChange={(e) => setRating(e.target.value)}
                  >
                    <option value="">Sin valorar</option>
                    <option value="1">1 - Muy baja</option>
                    <option value="2">2 - Baja</option>
                    <option value="3">3 - Media</option>
                    <option value="4">4 - Alta</option>
                    <option value="5">5 - Muy alta</option>
                  </Input>
                </FormGroup>
                <Button
                  color="primary"
                  size="sm"
                  type="submit"
                  className="w-100"
                  disabled={submitting}
                >
                  {submitting ? 'Publicando...' : 'Publicar'}
                </Button>
              </Col>
            </Row>
          </Form>
        ) : (
          <Alert color="light" className="border mb-4">
            <Link to="/login" state={{ from: location }} className="alert-link">
              Inicia sesión
            </Link>{' '}
            o{' '}
            <Link to="/register" className="alert-link">
              crea una cuenta
            </Link>{' '}
            para publicar tu comentario y valorar este barrio.
          </Alert>
        )}

        {loading && (
          <div className="text-center py-4">
            <Spinner color="primary" size="sm" className="me-2" />
            <span className="text-muted small">Cargando comentarios...</span>
          </div>
        )}

        {error && <Alert color="danger">{error}</Alert>}

        {!loading && !error && comments.length === 0 && (
          <p className="text-muted mb-0">
            Todavía no hay comentarios en este barrio. ¡Sé el primero en opinar!
          </p>
        )}

        {!loading && comments.length > 0 && (
          <div className="d-flex flex-column gap-3">
            {comments.map((comment) => {
              const isOwner = Boolean(
                isAuthenticated &&
                  user?._id &&
                  comment.user?._id &&
                  String(comment.user._id) === String(user._id)
              );
              const isEditing = editingId === comment._id;
              const wasEdited =
                comment.updatedAt &&
                comment.createdAt &&
                new Date(comment.updatedAt) - new Date(comment.createdAt) > 1000;

              return (
                <div key={comment._id} className="border rounded p-3">
                  <div className="d-flex flex-wrap justify-content-between align-items-start gap-2 mb-2">
                    <div>
                      <strong className="me-2">
                        {comment.user?.username || 'Usuario eliminado'}
                      </strong>
                      {comment.user?.fullname && (
                        <span className="text-muted small me-2">
                          ({comment.user.fullname})
                        </span>
                      )}
                      {comment.rating && (
                        <span
                          className="text-warning small"
                          title={`Valoración: ${comment.rating} / 5`}
                        >
                          {renderStars(comment.rating)}
                        </span>
                      )}
                      <div className="text-muted small">
                        {formatDate(comment.createdAt)}
                        {wasEdited ? ' · editado' : ''}
                      </div>
                    </div>

                    {isOwner && !isEditing && (
                      <div className="d-flex gap-1">
                        <Button
                          color="outline-secondary"
                          size="sm"
                          disabled={busyId === comment._id}
                          onClick={() => startEdit(comment)}
                        >
                          Editar
                        </Button>
                        <Button
                          color="outline-danger"
                          size="sm"
                          disabled={busyId === comment._id}
                          onClick={() => handleDelete(comment._id)}
                        >
                          Eliminar
                        </Button>
                      </div>
                    )}
                  </div>

                  {isEditing ? (
                    <div>
                      <Input
                        type="textarea"
                        rows="2"
                        maxLength={1000}
                        className="mb-2"
                        value={editText}
                        onChange={(e) => setEditText(e.target.value)}
                      />
                      <div className="d-flex flex-wrap align-items-center gap-2">
                        <Input
                          type="select"
                          bsSize="sm"
                          style={{ maxWidth: '170px' }}
                          value={editRating}
                          onChange={(e) => setEditRating(e.target.value)}
                        >
                          <option value="">Sin valorar</option>
                          <option value="1">1 - Muy baja</option>
                          <option value="2">2 - Baja</option>
                          <option value="3">3 - Media</option>
                          <option value="4">4 - Alta</option>
                          <option value="5">5 - Muy alta</option>
                        </Input>
                        <Button
                          color="primary"
                          size="sm"
                          disabled={busyId === comment._id}
                          onClick={() => handleSaveEdit(comment._id)}
                        >
                          Guardar cambios
                        </Button>
                        <Button
                          color="outline-secondary"
                          size="sm"
                          disabled={busyId === comment._id}
                          onClick={cancelEdit}
                        >
                          Cancelar
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <p
                      className="mb-0"
                      style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}
                    >
                      {comment.text}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </CardBody>
    </Card>
  );
}