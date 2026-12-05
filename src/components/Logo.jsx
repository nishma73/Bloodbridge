export default function Logo({ className = '', showText = true, textClass = 'text-heading' }) {
  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      <svg viewBox="0 0 36 36" className="h-8 w-8 shrink-0 drop-shadow-sm" aria-hidden="true">
        <defs>
          <linearGradient id="bbLogoGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#D94352" />
            <stop offset="100%" stopColor="#A61E32" />
          </linearGradient>
        </defs>
        <path
          fill="url(#bbLogoGrad)"
          d="M18 3C18 3 7 15.6 7 22.8a11 11 0 0 0 22 0C29 15.6 18 3 18 3Z"
        />
        <path
          fill="#FFFFFF"
          fillOpacity="0.94"
          d="M16.25 17.5h3.5v3.5h3.5v3.5h-3.5V28h-3.5v-3.5h-3.5V21h3.5z"
        />
      </svg>
      {showText && (
        <span className={`font-display text-lg font-extrabold tracking-tight ${textClass}`}>
          Blood<span className="text-primary">Bridge</span>
        </span>
      )}
    </span>
  )
}
