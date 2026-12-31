import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { apiRequest } from '../lib/api.ts';
import type {
  AdminAuthStatus,
  Category,
  Project,
  PublicSiteBootstrap,
  SiteSettings,
} from '../types.ts';

interface StudioContextValue {
  settings: SiteSettings | null;
  categories: Category[];
  featuredProjects: Project[];
  latestProjects: Project[];
  allPublishedCount: number;
  loading: boolean;
  error: string | null;
  refreshPublic: () => Promise<void>;
  adminToken: string | null;
  adminUsername: string | null;
  authStatus: AdminAuthStatus | null;
  setAdminSession: (token: string, username: string) => void;
  logoutAdmin: () => Promise<void>;
  checkAdminAuthStatus: (overrideToken?: string | null) => Promise<AdminAuthStatus>;
}

const StudioContext = createContext<StudioContextValue | null>(null);

export const StudioProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [settings, setSettings] = useState<SiteSettings | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [featuredProjects, setFeaturedProjects] = useState<Project[]>([]);
  const [latestProjects, setLatestProjects] = useState<Project[]>([]);
  const [allPublishedCount, setAllPublishedCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Admin session token kept strictly in JS/React memory (never localStorage/sessionStorage)
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [adminUsername, setAdminUsername] = useState<string | null>(null);
  const [authStatus, setAuthStatus] = useState<AdminAuthStatus | null>(null);
  const visitTrackedRef = useRef(false);

  const refreshPublic = useCallback(async () => {
    try {
      const data = await apiRequest<PublicSiteBootstrap>('/api/public/bootstrap');
      setSettings(data.settings);
      setCategories(data.categories);
      setFeaturedProjects(data.featuredProjects);
      setLatestProjects(data.latestProjects);
      setAllPublishedCount(data.allPublishedCount);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load studio content.');
    } finally {
      setLoading(false);
    }
  }, []);

  const checkAdminAuthStatus = useCallback(
    async (overrideToken?: string | null): Promise<AdminAuthStatus> => {
      const activeToken = overrideToken === undefined ? adminToken : overrideToken;
      const status = await apiRequest<AdminAuthStatus>('/api/admin/auth/status', {}, activeToken);
      setAuthStatus(status);
      if (status.authenticated && status.username) {
        setAdminUsername(status.username);
      } else if (!status.authenticated && activeToken) {
        setAdminToken(null);
        setAdminUsername(null);
      }
      return status;
    },
    [adminToken]
  );

  const setAdminSession = useCallback((token: string, username: string) => {
    setAdminToken(token);
    setAdminUsername(username);
    setAuthStatus({
      setupRequired: false,
      envConfigured: false,
      authenticated: true,
      username,
    });
  }, []);

  const logoutAdmin = useCallback(async () => {
    if (adminToken) {
      try {
        await apiRequest('/api/admin/logout', { method: 'POST' }, adminToken);
      } catch {
        // Ignore network errors on logout and always clear memory session
      }
    }
    setAdminToken(null);
    setAdminUsername(null);
    setAuthStatus((prev) => (prev ? { ...prev, authenticated: false, username: undefined } : null));
  }, [adminToken]);

  useEffect(() => {
    void refreshPublic();
    if (!visitTrackedRef.current) {
      visitTrackedRef.current = true;
      fetch('/api/public/track-visit', { method: 'POST' }).catch(() => undefined);
    }
  }, [refreshPublic]);

  useEffect(() => {
    if (settings?.brandName) {
      document.title = `${settings.brandName} — ${settings.tagline || 'Creative Digital Studio'}`;
    }
  }, [settings?.brandName, settings?.tagline]);

  return (
    <StudioContext.Provider
      value={{
        settings,
        categories,
        featuredProjects,
        latestProjects,
        allPublishedCount,
        loading,
        error,
        refreshPublic,
        adminToken,
        adminUsername,
        authStatus,
        setAdminSession,
        logoutAdmin,
        checkAdminAuthStatus,
      }}
    >
      {children}
    </StudioContext.Provider>
  );
};

export function useStudio(): StudioContextValue {
  const ctx = useContext(StudioContext);
  if (!ctx) {
    throw new Error('useStudio must be used inside StudioProvider.');
  }
  return ctx;
}
