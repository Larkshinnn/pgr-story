export function Logo({ className = "h-5 w-5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path d="M12 2 22 12 12 22 2 12Z" fill="none" stroke="currentColor" strokeWidth="2" />
      <path d="M12 7 17 12 12 17 7 12Z" fill="var(--accent)" />
    </svg>
  );
}
