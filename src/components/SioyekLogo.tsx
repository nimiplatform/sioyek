export function SioyekLogo({ className = 'h-6 w-6' }: { readonly className?: string }) {
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <rect width="64" height="64" rx="14" fill="#181b21" />
      <rect x="2" y="2" width="60" height="60" rx="12" stroke="#334155" strokeWidth="2" />
      <path
        d="M11 45.5L16.5 16.5C22.2 15.2 27.6 17.1 32 21.3V47.2C27.2 44.3 18.6 43.8 11 45.5Z"
        fill="#d97706"
        stroke="#0f172a"
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      <path
        d="M53 45.5L47.5 16.5C41.8 15.2 36.4 17.1 32 21.3V47.2C36.8 44.3 45.4 43.8 53 45.5Z"
        fill="#334155"
        stroke="#0f172a"
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      <path
        d="M20 27C25.5 22 38.5 22 44 27"
        stroke="#fbbf24"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeDasharray="3 2.5"
      />
      <circle cx="20" cy="27" r="2.2" fill="#fef3c7" />
      <circle cx="44" cy="27" r="2.2" fill="#fbbf24" />
      <path
        d="M10 48.2C20 46 27 47.4 32 50C37 47.4 44 46 54 48.2"
        stroke="#f59e0b"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
    </svg>
  );
}
