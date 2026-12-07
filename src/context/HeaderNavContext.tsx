import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';
import { HeaderConfig, NavItem } from '../types/header';
import { 
  getHeaderConfig, 
  saveHeaderConfigWithStatus,
  getNavItems, 
  saveNavItemWithStatus,
  deleteNavItemWithStatus,
  reorderNavItemsWithStatus,
  buildNavTree, 
  uploadLogoToStorage,
  DEFAULT_HEADER_CONFIG, 
  DEFAULT_NAV_ITEMS,
  HEADER_CHANGE_EVENT 
} from '../services/headerService';

interface HeaderNavContextType {
  headerConfig: HeaderConfig;
  navItems: NavItem[];
  navTree: NavItem[];
  isLoading: boolean;
  loadError: string | null;
  lastError: string | null;
  saveHeader: (config: HeaderConfig) => Promise<boolean>;
  saveNav: (item: NavItem) => Promise<boolean>;
  deleteNav: (id: string) => Promise<boolean>;
  reorderNav: (items: NavItem[]) => Promise<boolean>;
  uploadLogo: (file: File) => Promise<{ url: string | null; error: string | null }>;
  refresh: () => Promise<void>;
}

const HeaderNavContext = createContext<HeaderNavContextType | undefined>(undefined);

export const HeaderNavProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [headerConfig, setHeaderConfig] = useState<HeaderConfig>(DEFAULT_HEADER_CONFIG);
  const [navItems, setNavItems] = useState<NavItem[]>(DEFAULT_NAV_ITEMS);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [lastError, setLastError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    try {
      const [cfg, items] = await Promise.all([
        getHeaderConfig(),
        getNavItems()
      ]);
      setHeaderConfig(cfg);
      setNavItems(items);
      setLoadError(null);
    } catch (err: any) {
      console.error('Failed to load header data:', err);
      setLoadError(err?.message || 'হেডার ও নেভিগেশন ডাটা লোড করা যায়নি।');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
    const handleUpdate = () => {
      loadData();
    };
    window.addEventListener(HEADER_CHANGE_EVENT, handleUpdate);
    return () => {
      window.removeEventListener(HEADER_CHANGE_EVENT, handleUpdate);
    };
  }, [loadData]);

  const saveHeader = async (config: HeaderConfig): Promise<boolean> => {
    const res = await saveHeaderConfigWithStatus(config);
    if (res.success) {
      setHeaderConfig(res.config || config);
      setLastError(null);
      return true;
    }
    setLastError(res.error || 'হেডার সেটিংস সংরক্ষণ ব্যর্থ হয়েছে।');
    return false;
  };

  const saveNav = async (item: NavItem): Promise<boolean> => {
    const res = await saveNavItemWithStatus(item);
    if (res.success) {
      setLastError(null);
      await loadData();
      return true;
    }
    setLastError(res.error || 'মেনু আইটেম সংরক্ষণ ব্যর্থ হয়েছে।');
    return false;
  };

  const deleteNav = async (id: string): Promise<boolean> => {
    const res = await deleteNavItemWithStatus(id);
    if (res.success) {
      setLastError(null);
      await loadData();
      return true;
    }
    setLastError(res.error || 'মেনু আইটেম মুছে ফেলা যায়নি।');
    return false;
  };

  const reorderNav = async (items: NavItem[]): Promise<boolean> => {
    const res = await reorderNavItemsWithStatus(items);
    if (res.success) {
      setNavItems(items);
      setLastError(null);
      return true;
    }
    setLastError(res.error || 'মেনু ক্রম সংরক্ষণ ব্যর্থ হয়েছে।');
    return false;
  };

  const uploadLogo = async (file: File) => {
    return await uploadLogoToStorage(file);
  };

  const navTree = useMemo(() => {
    return buildNavTree(navItems);
  }, [navItems]);

  return (
    <HeaderNavContext.Provider
      value={{
        headerConfig,
        navItems,
        navTree,
        isLoading,
        loadError,
        lastError,
        saveHeader,
        saveNav,
        deleteNav,
        reorderNav,
        uploadLogo,
        refresh: loadData
      }}
    >
      {children}
    </HeaderNavContext.Provider>
  );
};

export const useHeaderNav = (): HeaderNavContextType => {
  const context = useContext(HeaderNavContext);
  if (!context) {
    console.warn('useHeaderNav accessed outside HeaderNavProvider. Returning fallback defaults.');
    return {
      headerConfig: DEFAULT_HEADER_CONFIG,
      navItems: DEFAULT_NAV_ITEMS,
      navTree: buildNavTree(DEFAULT_NAV_ITEMS),
      isLoading: false,
      loadError: null,
      lastError: null,
      saveHeader: async () => false,
      saveNav: async () => false,
      deleteNav: async () => false,
      reorderNav: async () => false,
      uploadLogo: async () => ({ url: null, error: 'Provider not initialized' }),
      refresh: async () => {}
    };
  }
  return context;
};
