import { api } from '@/api/client';
import React, { createContext, useContext } from 'react';
import { useQuery, useQueryClient, useMutation } from '@tanstack/react-query';

const AuthContext = createContext(null);

async function fetchUser() {
  try {
    const response = await fetch('/api/auth/user', {
      credentials: 'include',
    });
    if (!response.ok) {
      if (response.status === 401) {
        return null;
      }
      throw new Error('Failed to fetch user');
    }
    return await response.json();
  } catch (error) {
    return null;
  }
}

export const AuthProvider = ({ children }) => {
  const queryClient = useQueryClient();
  
  const { data: user, isLoading, error } = useQuery({
    queryKey: ['auth-user'],
    queryFn: fetchUser,
    retry: false,
    staleTime: 1000 * 60 * 5,
  });

  const logoutMutation = useMutation({mutationFn: api.auth.logout});

  const logout = () => {
    logoutMutation.mutate();
  };

  const navigateToLogin = () => {
    window.location.href = '/login';
  };

  const isAuthenticated = !!user;
  const authError = error ? { type: 'unknown', message: error.message } : null;

  return (
    <AuthContext.Provider value={{ 
      user, 
      isAuthenticated, 
      isLoadingAuth: isLoading,
      isLoadingPublicSettings: false,
      authError,
      appPublicSettings: null,
      logout,
      navigateToLogin,
      checkAppState: () => queryClient.invalidateQueries({ queryKey: ['auth-user'] }),
    }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
