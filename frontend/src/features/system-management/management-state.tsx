import { useEffect, useRef } from 'react';
import { BifrostLoading } from '../loading/bifrost-loading';

export function ManagementState({ loading = false, label = 'Carregando…', error, empty, onRetry, focusError = false }: {
  loading?: boolean; label?: string; error?: string | null; empty?: string; onRetry?: () => void; focusError?: boolean;
}) {
  const alert = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (focusError && error && !loading) alert.current?.focus();
  }, [focusError, error, loading]);
  if (loading) return <BifrostLoading variant="panel" label={label} />;
  if (error) return <div className="management-feedback"><p ref={alert} tabIndex={focusError ? -1 : undefined} role="alert">{error}</p>{onRetry && <button type="button" className="button secondary" onClick={onRetry}>Tentar novamente</button>}</div>;
  return empty ? <p className="management-feedback management-empty" role="status">{empty}</p> : null;
}
