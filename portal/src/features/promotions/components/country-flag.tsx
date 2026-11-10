import { cn } from "@/lib/utils";

interface CountryFlagProps {
  isoCode: string;
  className?: string;
}

export function CountryFlag({ isoCode, className }: CountryFlagProps) {
  const code = (isoCode || "").toUpperCase();

  return (
    <span
      className={cn(
        "inline-flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-full border border-border/70 bg-muted shadow-xs",
        className,
      )}
      aria-label={`${code} flag`}
    >
      {code === "IN" ? (
        <svg viewBox="0 0 36 36" className="size-full">
          <rect width="36" height="12" y="0" fill="#FF9933" />
          <rect width="36" height="12" y="12" fill="#FFFFFF" />
          <rect width="36" height="12" y="24" fill="#138808" />
          <circle cx="18" cy="18" r="4.2" fill="none" stroke="#000080" strokeWidth="1.2" />
          <circle cx="18" cy="18" r="1" fill="#000080" />
        </svg>
      ) : code === "CA" ? (
        <svg viewBox="0 0 36 36" className="size-full">
          <rect width="9" height="36" x="0" fill="#D80621" />
          <rect width="18" height="36" x="9" fill="#FFFFFF" />
          <rect width="9" height="36" x="27" fill="#D80621" />
          <path
            d="M18 9l1.8 4.2 3.2-1.2-1.4 4.5 3.4 1.3-1.2 1.8.8 1.5-3.9-.3.3 3.9h-2v-3.9l-3.9.3.8-1.5-1.2-1.8 3.4-1.3-1.4-4.5 3.2 1.2L18 9z"
            fill="#D80621"
          />
        </svg>
      ) : code === "US" ? (
        <svg viewBox="0 0 36 36" className="size-full">
          <rect width="36" height="36" fill="#FFFFFF" />
          <rect width="36" height="5" y="0" fill="#B22234" />
          <rect width="36" height="5" y="10" fill="#B22234" />
          <rect width="36" height="5" y="20" fill="#B22234" />
          <rect width="36" height="6" y="30" fill="#B22234" />
          <rect width="18" height="20" fill="#3C3B6E" />
          <circle cx="5" cy="5" r="1.1" fill="#FFFFFF" />
          <circle cx="12" cy="5" r="1.1" fill="#FFFFFF" />
          <circle cx="8.5" cy="10" r="1.1" fill="#FFFFFF" />
          <circle cx="5" cy="15" r="1.1" fill="#FFFFFF" />
          <circle cx="12" cy="15" r="1.1" fill="#FFFFFF" />
        </svg>
      ) : code === "GB" ? (
        <svg viewBox="0 0 36 36" className="size-full">
          <rect width="36" height="36" fill="#012169" />
          <path d="M0 0l36 36M36 0L0 36" stroke="#FFFFFF" strokeWidth="6" />
          <path d="M0 0l36 36M36 0L0 36" stroke="#C8102E" strokeWidth="2.8" />
          <path d="M18 0v36M0 18h36" stroke="#FFFFFF" strokeWidth="8" />
          <path d="M18 0v36M0 18h36" stroke="#C8102E" strokeWidth="4.5" />
        </svg>
      ) : code === "AE" ? (
        <svg viewBox="0 0 36 36" className="size-full">
          <rect width="36" height="12" y="0" fill="#00732F" />
          <rect width="36" height="12" y="12" fill="#FFFFFF" />
          <rect width="36" height="12" y="24" fill="#000000" />
          <rect width="10" height="36" x="0" fill="#FF0000" />
        </svg>
      ) : (
        <span className="text-[11px] font-bold tracking-wider text-foreground">
          {code.slice(0, 2) || "GL"}
        </span>
      )}
    </span>
  );
}

