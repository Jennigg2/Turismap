import { useState } from 'react';
import { NavLink as RouterNavLink, useNavigate } from 'react-router-dom';
import {
  Badge,
  Button,
  Collapse,
  Container,
  Nav,
  Navbar,
  NavbarBrand,
  NavbarToggler,
  NavItem,
  NavLink,
} from 'reactstrap';
import { useAuth } from '../context/AuthContext';

export default function AppNavbar() {
  const [isOpen, setIsOpen] = useState(false);
  const { user, isAuthenticated, logout } = useAuth();
  const navigate = useNavigate();

  const closeMenu = () => setIsOpen(false);

  const handleLogout = () => {
    logout();
    closeMenu();
    navigate('/');
  };

  return (
    <Navbar color="dark" dark expand="lg" className="shadow-sm mb-4">
      <Container>
        <NavbarBrand tag={RouterNavLink} to="/" onClick={closeMenu} className="fw-bold">
          TurisMap
        </NavbarBrand>

        <NavbarToggler onClick={() => setIsOpen((open) => !open)} />

        <Collapse isOpen={isOpen} navbar>
          <Nav className="me-auto" navbar>
            <NavItem>
              <NavLink tag={RouterNavLink} to="/" end onClick={closeMenu}>
                Inicio
              </NavLink>
            </NavItem>
            <NavItem>
              <NavLink tag={RouterNavLink} to="/city/madrid" onClick={closeMenu}>
                Madrid
              </NavLink>
            </NavItem>
            <NavItem>
              <NavLink tag={RouterNavLink} to="/city/barcelona" onClick={closeMenu}>
                Barcelona
              </NavLink>
            </NavItem>
            <NavItem>
              <NavLink tag={RouterNavLink} to="/city/malaga" onClick={closeMenu}>
                Málaga
              </NavLink>
            </NavItem>
            <NavItem>
              <NavLink tag={RouterNavLink} to="/compare" onClick={closeMenu}>
                Comparar
              </NavLink>
            </NavItem>
            {isAuthenticated && (
              <NavItem>
                <NavLink tag={RouterNavLink} to="/favorites" onClick={closeMenu}>
                  Favoritos{' '}
                  <Badge color="info" pill className="ms-1">
                    {user?.favorites?.length || 0}
                  </Badge>
                </NavLink>
              </NavItem>
            )}
          </Nav>

          <div className="d-flex align-items-center gap-2 mt-2 mt-lg-0">
            {isAuthenticated ? (
              <>
                <span className="text-light small me-1">
                  Hola, <strong>{user.username}</strong>
                </span>
                <Button color="outline-light" size="sm" onClick={handleLogout}>
                  Cerrar sesión
                </Button>
              </>
            ) : (
              <>
                <Button
                  tag={RouterNavLink}
                  to="/login"
                  color="outline-light"
                  size="sm"
                  onClick={closeMenu}
                >
                  Iniciar sesión
                </Button>
                <Button
                  tag={RouterNavLink}
                  to="/register"
                  color="primary"
                  size="sm"
                  onClick={closeMenu}
                >
                  Registrarse
                </Button>
              </>
            )}
          </div>
        </Collapse>
      </Container>
    </Navbar>
  );
}