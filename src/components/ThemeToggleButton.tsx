import React from 'react';
import { useApp } from '../context/AppContext';

interface ThemeToggleButtonProps {
  showLabel?: boolean;
}

export function ThemeToggleButton({ showLabel = false }: ThemeToggleButtonProps) {
  const { theme, toggleTheme } = useApp();
  const isLight = theme === 'light';

  const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    toggleTheme({
      x: rect.left + rect.width / 2,
      y: rect.top + rect.height / 2,
    });
  };

  return (
    <button
      type="button"
      className={`theme-toggle-pill ${isLight ? 'is-light' : 'is-dark'}`}
      onClick={handleClick}
      aria-label={isLight ? 'Aktifkan Night Mode' : 'Aktifkan Light Mode'}
      title={isLight ? 'Pindah ke Night Mode' : 'Pindah ke Light Mode'}
    >
      {/* Background twinkle stars (visible in dark mode) */}
      <span className="tt-stars" aria-hidden="true">
        <span className="tt-star s1" />
        <span className="tt-star s2" />
        <span className="tt-star s3" />
      </span>

      {/* Background soft clouds (visible in light mode) */}
      <span className="tt-clouds" aria-hidden="true">
        <span className="tt-cloud c1" />
        <span className="tt-cloud c2" />
      </span>

      {/* Sliding Sun / Moon Orb */}
      <span className="tt-orb" aria-hidden="true">
        <svg className="tt-icon tt-icon-sun" width="13" height="13" viewBox="0 0 24 24" fill="none">
          <circle cx="12" cy="12" r="4.8" fill="#FEF08A" stroke="#F59E0B" strokeWidth="1.8" />
          <g stroke="#F59E0B" strokeWidth="2.1" strokeLinecap="round">
            <line x1="12" y1="2.2" x2="12" y2="4.6" />
            <line x1="12" y1="19.4" x2="12" y2="21.8" />
            <line x1="2.2" y1="12" x2="4.6" y2="12" />
            <line x1="19.4" y1="12" x2="21.8" y2="12" />
            <line x1="5.1" y1="5.1" x2="6.8" y2="6.8" />
            <line x1="17.2" y1="17.2" x2="18.9" y2="18.9" />
            <line x1="18.9" y1="5.1" x2="17.2" y2="6.8" />
            <line x1="6.8" y1="17.2" x2="5.1" y2="18.9" />
          </g>
        </svg>
        <svg className="tt-icon tt-icon-moon" width="13" height="13" viewBox="0 0 24 24" fill="none">
          <path
            d="M20.5 14.5A8.5 8.5 0 0 1 9.5 3.5a8.5 8.5 0 1 0 11 11Z"
            fill="#E0E7FF"
            stroke="#818CF8"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
        </svg>
      </span>

      {showLabel && (
        <span className="tt-label">{isLight ? 'Light' : 'Night'}</span>
      )}
    </button>
  );
}
