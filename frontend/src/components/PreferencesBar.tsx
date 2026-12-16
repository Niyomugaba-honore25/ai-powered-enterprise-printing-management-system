import React from 'react';
import { Globe, Moon, Sun } from 'lucide-react';
import { Language, usePreferences } from '../context/PreferencesContext';

export const PreferencesBar: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  const { lang, setLang, theme, toggleTheme, t } = usePreferences();

  return (
    <div className="flex items-center gap-2">
      <div className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200">
        <Globe className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
        <select
          value={lang}
          onChange={(e) => setLang(e.target.value as Language)}
          aria-label="Select Language"
          className="bg-transparent focus:outline-none cursor-pointer text-xs font-semibold text-slate-700 dark:text-slate-200 border-0 p-0"
        >
          <option value="en" className="bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100">English (EN)</option>
          <option value="fr" className="bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100">Français (FR)</option>
          <option value="rw" className="bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100">Kinyarwanda (RW)</option>
        </select>
      </div>

      <button
        type="button"
        onClick={toggleTheme}
        title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 transition"
      >
        {theme === 'dark' ? (
          <>
            <Sun className="w-3.5 h-3.5 text-amber-400" />
            {!compact && <span>{t('lightMode')}</span>}
          </>
        ) : (
          <>
            <Moon className="w-3.5 h-3.5 text-indigo-600" />
            {!compact && <span>{t('darkMode')}</span>}
          </>
        )}
      </button>
    </div>
  );
};
