import React from "react";

export default function BrandLogo({ compact = false }: { compact?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <svg
        width={compact ? 26 : 30}
        height={compact ? 26 : 30}
        viewBox="0 0 32 32"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect width="32" height="32" rx="7" fill="#0F172A" />
        <path
          d="M16 5.5L24.5 9.2V15.4C24.5 20.6 20.9 24.9 16 26.5C11.1 24.9 7.5 20.6 7.5 15.4V9.2L16 5.5Z"
          stroke="#FFFFFF"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        <path
          d="M12.2 15.8L14.8 18.4L20.2 13"
          stroke="#14B8A6"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      <span className="flex flex-col leading-none">
        <span className={`${compact ? "text-base" : "text-lg"} font-bold tracking-tight text-neutral-950`}>
          LaporTarif<span className="text-teal-700">.</span>
        </span>
      </span>
    </span>
  );
}
