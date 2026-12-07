"use client";

import React, { createContext, useContext, useEffect, useState } from 'react';

type Theme = 'light' | 'dark' | 'system';

interface ThemeContextType {
  theme: string;
  isDark: boolean;
  setTheme: (theme: Theme) => void;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

export const ThemeProvider = ({ children }: { children: React.ReactNode }) => {
  const [theme, setThemeState] = useState<string>('light');
  const [isDark, setIsDark] = useState<boolean>(false);

  const updateMetaThemeColor = (dark: boolean) => {
    let metaColorScheme = document.querySelector('meta[name="color-scheme"]');
    if (!metaColorScheme) {
      metaColorScheme = document.createElement('meta');
      metaColorScheme.setAttribute('name', 'color-scheme');
      document.head.appendChild(metaColorScheme);
    }
    metaColorScheme.setAttribute('content', dark ? 'dark' : 'light');

    let metaThemeColor = document.querySelector('meta[name="theme-color"]');
    if (!metaThemeColor) {
      metaThemeColor = document.createElement('meta');
      metaThemeColor.setAttribute('name', 'theme-color');
      document.head.appendChild(metaThemeColor);
    }
    metaThemeColor.setAttribute('content', dark ? '#091314' : '#F3F6F6');
    
    let metaAppleStatus = document.querySelector('meta[name="apple-mobile-web-app-status-bar-style"]');
    if (!metaAppleStatus) {
      metaAppleStatus = document.createElement('meta');
      metaAppleStatus.setAttribute('name', 'apple-mobile-web-app-status-bar-style');
      document.head.appendChild(metaAppleStatus);
    }
    metaAppleStatus.setAttribute('content', 'black-translucent');
    
    let metaAppleCapable = document.querySelector('meta[name="apple-mobile-web-app-capable"]');
    if (!metaAppleCapable) {
      metaAppleCapable = document.createElement('meta');
      metaAppleCapable.setAttribute('name', 'apple-mobile-web-app-capable');
      document.head.appendChild(metaAppleCapable);
    }
    metaAppleCapable.setAttribute('content', 'yes');
  };

  useEffect(() => {
    const rawSaved = localStorage.getItem('theme');
    const savedTheme: Theme = rawSaved === 'dark' ? 'dark' : 'light';
    if (rawSaved === 'system') {
      localStorage.setItem('theme', 'light');
      document.cookie = `theme=light; path=/; max-age=31536000; SameSite=Lax`;
    }
    setThemeState(savedTheme);

    const applyTheme = (t: Theme) => {
      const d = document.documentElement;
      const activeDark = t === 'dark';
      d.classList.toggle('dark', activeDark);
      d.classList.toggle('light', !activeDark);
      setIsDark(activeDark);
      updateMetaThemeColor(activeDark);
    };

    applyTheme(savedTheme);
  }, []);

  const setTheme = (t: Theme) => {
    const nextTheme: Theme = t === 'dark' ? 'dark' : 'light';
    const d = document.documentElement;
    const activeDark = nextTheme === 'dark';
    d.classList.toggle('dark', activeDark);
    d.classList.toggle('light', !activeDark);
    setIsDark(activeDark);
    updateMetaThemeColor(activeDark);
    localStorage.setItem('theme', nextTheme);
    document.cookie = `theme=${nextTheme}; path=/; max-age=31536000; SameSite=Lax`;
    setThemeState(nextTheme);
  };

  return (
    <ThemeContext.Provider value={{ theme, isDark, setTheme }}>
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = () => {
  const context = useContext(ThemeContext);
  if (context === undefined) {
    return { theme: 'light', isDark: false, setTheme: () => {} };
  }
  return context;
};
