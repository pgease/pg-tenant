import { createContext, useContext, useState, useEffect, useCallback, type ReactNode } from 'react';
import { authService, type TenancyDetailsResponse } from '../services/authService';
import {
  clearTenantAuth,
  handleUnauthorizedRedirect,
  hydrateTenantAuthFromNative,
  initTenantAuthLifecycle,
  saveTenantTokens,
} from '../services/apiClient';

interface AuthState {
  token: string | null;
  refreshToken: string | null;
  tenant: any | null;
  isAuthenticated: boolean;
  isLinkedTenant: boolean;
  propertyDetails: TenancyDetailsResponse | null;
  isLoading: boolean;
  isCheckingTenancy: boolean;
  login: (accessToken: string, refreshToken: string, tenant: any) => Promise<void>;
  logout: () => Promise<void>;
  checkTenancy: () => Promise<boolean>;
}

const AuthContext = createContext<AuthState | undefined>(undefined);

const TOKEN_KEY = 'pgease_tenant_token';
const REFRESH_TOKEN_KEY = 'pgease_tenant_refresh_token';
const TENANT_DATA_KEY = 'pgease_tenant_data';

export const AuthProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [token, setToken] = useState<string | null>(() => localStorage.getItem(TOKEN_KEY));
  const [refreshToken, setRefreshToken] = useState<string | null>(() => localStorage.getItem(REFRESH_TOKEN_KEY));
  const [tenant, setTenant] = useState<any | null>(null);

  const [isLinkedTenant, setIsLinkedTenant] = useState<boolean>(false);
  const [propertyDetails, setPropertyDetails] = useState<TenancyDetailsResponse | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isCheckingTenancy, setIsCheckingTenancy] = useState<boolean>(false);

  const logout = useCallback(async () => {
    setToken(null);
    setRefreshToken(null);
    setTenant(null);
    setIsLinkedTenant(false);
    setPropertyDetails(null);
    await clearTenantAuth();
  }, []);

  // Check whether the authenticated tenant is currently linked to an active PG
  const checkTenancy = useCallback(async (): Promise<boolean> => {
    const currentToken = localStorage.getItem(TOKEN_KEY);
    if (!currentToken) {
      setIsLinkedTenant(false);
      setPropertyDetails(null);
      setTenant(null);
      return false;
    }

    setIsCheckingTenancy(true);
    try {
      // Fetch both live tenancy details and profile directly from backend
      const [tenancyData, profileData] = await Promise.all([
        authService.getTenancyDetails().catch(() => null),
        authService.getProfile().catch(() => null),
      ]);

      const resolvedTenant = {
        ...(tenancyData?.tenant || {}),
        ...(profileData || {}),
        email: profileData?.email || tenancyData?.tenant?.email || '',
        name: profileData?.name || tenancyData?.tenant?.name || '',
      };

      if (profileData || tenancyData?.tenant) {
        setTenant(resolvedTenant);
      } else {
        setTenant(null);
      }

      const isLinked = Boolean(tenancyData && tenancyData.isAddedToProperty);
      setIsLinkedTenant(isLinked);
      setPropertyDetails(tenancyData);
      return isLinked;
    } catch (err: any) {
      console.error('Failed to resolve tenancy details:', err);
      // On 401 Unauthorized, wipe credentials and force redirect to /login
      if (err.response?.status === 401) {
        logout();
        handleUnauthorizedRedirect();
        return false;
      }
      setIsLinkedTenant(false);
      setPropertyDetails(null);
      return false;
    } finally {
      setIsCheckingTenancy(false);
    }
  }, [logout]);

  useEffect(() => {
    initTenantAuthLifecycle();
    const initAuth = async () => {
      await hydrateTenantAuthFromNative();
      const currentToken = localStorage.getItem(TOKEN_KEY) || localStorage.getItem('pgease_tenant_refresh_token');
      if (currentToken) {
        await checkTenancy();
      }
      setIsLoading(false);
    };

    initAuth();

    // Listen for unauthorized broadcast events from apiClient interceptor
    const onUnauthorized = () => {
      logout();
    };

    window.addEventListener('pgease:unauthorized', onUnauthorized);

    // Listen for tab focus/visibility change to re-check if owner just added them
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible' && localStorage.getItem(TOKEN_KEY)) {
        checkTenancy();
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      window.removeEventListener('pgease:unauthorized', onUnauthorized);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [checkTenancy, logout]);

  const login = async (accessToken: string, newRefreshToken: string, tenantData: any) => {
    localStorage.removeItem(TENANT_DATA_KEY);
    setIsLinkedTenant(false);
    setPropertyDetails(null);
    setToken(accessToken);
    setRefreshToken(newRefreshToken);
    setTenant(tenantData || null);
    saveTenantTokens(accessToken, newRefreshToken);

    // Immediately resolve active stay link for the newly logged-in user
    await checkTenancy();
  };

  return (
    <AuthContext.Provider
      value={{
        token,
        refreshToken,
        tenant,
        isAuthenticated: !!token,
        isLinkedTenant,
        propertyDetails,
        isLoading,
        isCheckingTenancy,
        login,
        logout,
        checkTenancy,
      }}
    >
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
