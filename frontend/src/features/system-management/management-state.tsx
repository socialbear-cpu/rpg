import { BifrostLoading } from '../loading/bifrost-loading';

export function ManagementState({ loading = false, label = 'Carregando…', error, empty, onRetry }: {
  loading?: boolean; label?: string; error?: string | null; empty?: string; onRetry?: () => void;
}) {
  if (loading) return <BifrostLoading variant="panel" label={label} />;
  if (error) return <div className="management-feedback"><p role="alert">{error}</p>{onRetry && <button type="button" className="button secondary" onClick={onRetry}>Tentar novamente</button>}</div>;
  return empty ? <p className="management-feedback management-empty" role="status">{empty}</p> : null;
}
