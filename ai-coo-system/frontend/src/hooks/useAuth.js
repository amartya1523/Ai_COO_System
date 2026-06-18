import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import useAuthStore from '../store/authStore';
import { authAPI } from '../services/api';

/**
 * Validates the stored token on app load and redirects if invalid.
 */
export const useAuthInit = () => {
  const { isAuthenticated, setLoading, logout, login } = useAuthStore();

  useEffect(() => {
    const init = async () => {
      if (!isAuthenticated) { setLoading(false); return; }
      try {
        const { data } = await authAPI.getMe();
        login(data.data, useAuthStore.getState().accessToken);
      } catch {
        logout();
      } finally {
        setLoading(false);
      }
    };
    init();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
};

/**
 * Require authentication — redirects to /login if not logged in.
 */
export const useRequireAuth = () => {
  const { isAuthenticated, isLoading } = useAuthStore();
  const navigate = useNavigate();

  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      navigate('/login', { replace: true });
    }
  }, [isAuthenticated, isLoading, navigate]);

  return { isAuthenticated, isLoading };
};
