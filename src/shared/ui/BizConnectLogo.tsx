export function BizConnectLogo({ inverse = false }: { inverse?: boolean }) {
  return (
    <span className="inline-flex shrink-0 items-center gap-2.5">
      <span
        className={`grid h-8 w-8 shrink-0 place-items-center rounded-lg ${inverse ? 'bg-white text-green-700' : 'bg-green-700 text-white'}`}
      >
        <svg
          viewBox="0 0 24 24"
          className="h-4 w-4"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.4"
          aria-hidden="true"
        >
          <circle cx="6" cy="12" r="2.5" />
          <circle cx="18" cy="6" r="2.5" />
          <circle cx="18" cy="18" r="2.5" />
          <path d="M8.2 11 15.8 7M8.2 13l7.6 4" />
        </svg>
      </span>
      <span
        className={`text-lg font-bold tracking-tight transition-colors ${inverse ? 'text-white' : 'text-slate-900 group-hover:text-green-700'}`}
      >
        BizConnect
      </span>
    </span>
  );
}
