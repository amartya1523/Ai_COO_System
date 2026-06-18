import { useEffect } from 'react';
import useUIStore from '../store/uiStore';

export default function useTheme() {
  const { theme } = useUIStore();

  useEffect(() => {
    const applyTheme = (t) => {
      const isDark =
        t === 'dark' ||
        (t === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
      document.documentElement.classList.toggle('dark', isDark);
    };

    applyTheme(theme);

    // Watch system preference changes when theme === 'system'
    if (theme === 'system') {
      const mq = window.matchMedia('(prefers-color-scheme: dark)');
      const handler = (e) => applyTheme('system');
      mq.addEventListener('change', handler);
      return () => mq.removeEventListener('change', handler);
    }
  }, [theme]);
}
