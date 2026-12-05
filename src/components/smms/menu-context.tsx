import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import type { MenuData } from "@/data/menu-types";
import { defaultMenuData } from "@/lib/menu";
import { menuToCsv, parseMenuCsv } from "@/lib/menu-csv";

export const MENU_STORAGE_KEY = "smms.menu-csv";
type MenuContextValue = {
  data: MenuData;
  customized: boolean;
  storageError: boolean;
  importCsv: (text: string) => void;
  /** Replace the whole menu (validated like a CSV import). Throws with a readable message. */
  updateMenu: (data: MenuData) => void;
  resetMenu: () => void;
};
const Context = createContext<MenuContextValue | null>(null);

export function MenuProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<MenuData>(defaultMenuData);
  const [customized, setCustomized] = useState(false);
  const [storageError, setStorageError] = useState(false);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(MENU_STORAGE_KEY);
      if (saved) {
        setData(parseMenuCsv(saved));
        setCustomized(true);
      }
    } catch {
      setStorageError(true);
    }
  }, []);

  const importCsv = (text: string) => {
    const parsed = parseMenuCsv(text);
    setData(parsed);
    setCustomized(true);
    try {
      localStorage.setItem(MENU_STORAGE_KEY, menuToCsv(parsed));
      setStorageError(false);
    } catch {
      setStorageError(true);
    }
  };

  const updateMenu = (next: MenuData) => {
    importCsv(menuToCsv(next));
  };

  const resetMenu = () => {
    setData(defaultMenuData);
    setCustomized(false);
    try {
      localStorage.removeItem(MENU_STORAGE_KEY);
      setStorageError(false);
    } catch {
      setStorageError(true);
    }
  };

  return (
    <Context.Provider value={{ data, customized, storageError, importCsv, updateMenu, resetMenu }}>
      {children}
    </Context.Provider>
  );
}

export function useMenuData() {
  const value = useContext(Context);
  if (!value) throw new Error("MenuProvider required");
  return value;
}
