'use client';
import { useEffect } from 'react';

export function OfflineSupport() {
  useEffect(() => {
    if (process.env.NODE_ENV === 'production' && 'serviceWorker' in navigator) {
      void navigator.serviceWorker.register('/bifrost-worker.js').catch(() => {
        console.warn('O modo offline está indisponível.');
      });
    }
  }, []);
  return null;
}
