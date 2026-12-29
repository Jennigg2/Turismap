import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { api } from '../services/api';

const TOKEN_STORAGE_KEY = 'turismap_token';
const AuthContext = createContext(null);

function normalizeUser(rawUser) {
  if (!rawUser) return null;
  return {
    ...rawUser,
    favorites: (rawUser.favorites || []).map((fav) =>
      typeof fav === 'string' ? fav : String(fav?._id || fav)
    ),
  };
}

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => localStorage.getItem(TOKEN_STORAGE_KEY));
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(Boolean(localStorage.getItem(TOKEN_STORAGE_KEY)));
  const skipVerifyRef = useRef(false);

  const logout = useCallback(() => {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    setToken(null);
    setUser(null);
    setLoading(false);
  }, []);

  // Verifica el token guardado al arrancar o recargar la página
  useEffect(() => {
    if (!token) {
      setUser(null);
      setLoading(false);
      return;
    }

    if (skipVerifyRef.current) {
      skipVerifyRef.current = false;
      setLoading(false);
      return;
    }

    let active = true;
    setLoading(true);

    api
      .getMe(token)
      .then((res) => {
        if (active) {
          setUser(normalizeUser(res.data));
        }
      })
      .catch((err) => {
        if (!active) return;
        // Si el token ha caducado o no es válido, cerramos sesión
        if (err.status === 401) {
          logout();
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [token, logout]);

  const login = useCallback(async (username, password) => {
    const res = await api.signin({ username, password });
    localStorage.setItem(TOKEN_STORAGE_KEY, res.token);
    skipVerifyRef.current = true;
    setToken(res.token);
    const normalized = normalizeUser(res.user);
    setUser(normalized);
    setLoading(false);
    return normalized;
  }, []);

  const register = useCallback(async (payload) => {
    const res = await api.register(payload);
    return res.data;
  }, []);

  const isFavorite = useCallback(
    (neighbourhoodId) => {
      if (!user || !neighbourhoodId) return false;
      return (user.favorites || []).includes(String(neighbourhoodId));
    },
    [user]
  );

  const toggleFavorite = useCallback(
    async (neighbourhoodId) => {
      if (!token) {
        const err = new Error('Inicia sesión para guardar barrios favoritos.');
        err.status = 401;
        throw err;
      }

      const idStr = String(neighbourhoodId);
      const currentlySaved = (user?.favorites || []).includes(idStr);

      try {
        const res = currentlySaved
          ? await api.removeFavorite(idStr, token)
          : await api.addFavorite(idStr, token);

        const nextFavorites = (res.favorites || []).map(String);
        setUser((prev) => (prev ? { ...prev, favorites: nextFavorites } : prev));
        return !currentlySaved;
      } catch (err) {
        if (err.status === 401) logout();
        throw err;
      }
    },
    [token, user, logout]
  );

  const value = {
    token,
    user,
    loading,
    isAuthenticated: Boolean(token && user),
    login,
    register,
    logout,
    isFavorite,
    toggleFavorite,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth debe usarse dentro de <AuthProvider>');
  }
  return ctx;
}