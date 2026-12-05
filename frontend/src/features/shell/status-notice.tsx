export function StatusNotice({ message, isError }: { message: string | null; isError: boolean }) {
  if (!message) return null;

  return <p className={`notice${isError ? ' error' : ''}`} role="status" aria-live="polite">{message}</p>;
}
