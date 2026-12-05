export function LoadingOverlay({ message }: { message: string }) {
  return (
    <div className="stage__overlay" role="status" aria-live="polite">
      {message}
    </div>
  );
}
