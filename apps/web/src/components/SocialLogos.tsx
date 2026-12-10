export function GoogleLogo({ className = "h-5 w-5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-label="Google">
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
      />
      <path
        fill="#FBBC05"
        d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
      />
    </svg>
  );
}

export function FacebookLogo({ className = "h-5 w-5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-label="Facebook">
      <circle cx="12" cy="12" r="12" fill="#1877F2" />
      <path
        fill="#FFFFFF"
        d="M15.12 13.06l.44-2.88h-2.76V8.31c0-.79.39-1.56 1.62-1.56h1.26V4.3s-1.14-.19-2.23-.19c-2.28 0-3.77 1.38-3.77 3.88v2.19H7.15v2.88h2.53v6.97a10.05 10.05 0 003.12 0v-6.97h2.32z"
      />
    </svg>
  );
}

export function MessengerLogo({ className = "h-5 w-5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-label="Messenger">
      <defs>
        <linearGradient id="msgGrad" x1="0%" y1="100%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#0084FF" />
          <stop offset="55%" stopColor="#A033FF" />
          <stop offset="100%" stopColor="#FF5280" />
        </linearGradient>
      </defs>
      <path
        fill="url(#msgGrad)"
        d="M12 2C6.36 2 2 6.13 2 11.7c0 2.91 1.19 5.44 3.14 7.17.16.14.26.35.27.57l.05 1.78c.02.57.61.94 1.13.71l1.98-.87c.17-.08.36-.1.55-.05.91.25 1.87.38 2.88.38 5.64 0 10-4.13 10-9.69S17.64 2 12 2z"
      />
      <path
        fill="#FFFFFF"
        d="M18.01 9.48l-2.94 4.66a1.5 1.5 0 01-2.17.4l-2.34-1.75a.6.6 0 00-.72 0l-3.16 2.4c-.42.32-.97-.18-.69-.63l2.94-4.66a1.5 1.5 0 012.17-.4l2.34 1.75a.6.6 0 00.72 0l3.16-2.4c.42-.32.97.18.69.63z"
      />
    </svg>
  );
}

export function InstagramLogo({ className = "h-5 w-5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-label="Instagram">
      <defs>
        <radialGradient id="igGrad" cx="30%" cy="107%" r="150%">
          <stop offset="0%" stopColor="#FDF497" />
          <stop offset="5%" stopColor="#FDF497" />
          <stop offset="45%" stopColor="#FD5949" />
          <stop offset="60%" stopColor="#D6249F" />
          <stop offset="90%" stopColor="#285AEB" />
        </radialGradient>
      </defs>
      <rect width="24" height="24" rx="6" fill="url(#igGrad)" />
      <rect
        x="5.5"
        y="5.5"
        width="13"
        height="13"
        rx="3.8"
        fill="none"
        stroke="#FFFFFF"
        strokeWidth="1.8"
      />
      <circle
        cx="12"
        cy="12"
        r="3.2"
        fill="none"
        stroke="#FFFFFF"
        strokeWidth="1.8"
      />
      <circle cx="16.2" cy="7.8" r="1" fill="#FFFFFF" />
    </svg>
  );
}

export function LineLogo({ className = "h-5 w-5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={className} aria-label="LINE">
      <rect width="48" height="48" rx="11" fill="#06C755" />
      <path
        fill="#FFFFFF"
        d="M40.5 22.15C40.5 14.77 33.1 8.75 24 8.75S7.5 14.77 7.5 22.15c0 6.62 5.87 12.16 13.8 13.21.54.12 1.27.36 1.46.82.17.42.11 1.07.05 1.49l-.23 1.41c-.07.42-.33 1.65 1.45.9 1.78-.75 9.6-5.65 13.1-9.68 2.42-2.64 3.37-5.34 3.37-8.15z"
      />
      <path
        fill="#06C755"
        d="M17.3 25.55h-3.65a.58.58 0 01-.58-.58v-6.5a.58.58 0 011.16 0v5.92h3.07a.58.58 0 010 1.16zm2.42-.58a.58.58 0 01-1.16 0v-6.5a.58.58 0 011.16 0v6.5zm7.22 0a.58.58 0 01-.4.55.56.56 0 01-.18.03.58.58 0 01-.47-.24l-3.32-4.53v4.19a.58.58 0 01-1.16 0v-6.5a.58.58 0 01.4-.55.58.58 0 01.65.21l3.32 4.53v-4.19a.58.58 0 011.16 0v6.5zm5.82-5.92a.58.58 0 010 1.16h-3.07v1.51h3.07a.58.58 0 010 1.16h-3.07v1.51h3.07a.58.58 0 010 1.16h-3.65a.58.58 0 01-.58-.58v-6.5a.58.58 0 01.58-.58h3.65z"
      />
    </svg>
  );
}

export function TikTokLogo({ className = "h-5 w-5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-label="TikTok">
      <rect width="24" height="24" rx="6" fill="#0F172A" />
      <path
        fill="#25F4EE"
        d="M15.4 6.2c.6.9 1.6 1.5 2.7 1.6v2.1c-1 0-2-.3-2.8-.9v4.7c0 2.4-2 4.3-4.4 4.3-2.4 0-4.3-1.9-4.3-4.3 0-2.4 2-4.3 4.4-4.3.2 0 .5 0 .7.1v2.2c-.2-.1-.5-.1-.7-.1-1.2 0-2.2 1-2.2 2.2s1 2.2 2.2 2.2 2.2-1 2.2-2.2V5.2h2.2v1z"
        transform="translate(-0.5,-0.5)"
      />
      <path
        fill="#FE2C55"
        d="M15.4 6.2c.6.9 1.6 1.5 2.7 1.6v2.1c-1 0-2-.3-2.8-.9v4.7c0 2.4-2 4.3-4.4 4.3-2.4 0-4.3-1.9-4.3-4.3 0-2.4 2-4.3 4.4-4.3.2 0 .5 0 .7.1v2.2c-.2-.1-.5-.1-.7-.1-1.2 0-2.2 1-2.2 2.2s1 2.2 2.2 2.2 2.2-1 2.2-2.2V5.2h2.2v1z"
        transform="translate(0.5,0.5)"
      />
      <path
        fill="#FFFFFF"
        d="M15.4 6.2c.6.9 1.6 1.5 2.7 1.6v2.1c-1 0-2-.3-2.8-.9v4.7c0 2.4-2 4.3-4.4 4.3-2.4 0-4.3-1.9-4.3-4.3 0-2.4 2-4.3 4.4-4.3.2 0 .5 0 .7.1v2.2c-.2-.1-.5-.1-.7-.1-1.2 0-2.2 1-2.2 2.2s1 2.2 2.2 2.2 2.2-1 2.2-2.2V5.2h2.2v1z"
      />
    </svg>
  );
}

export function XLogo({ className = "h-5 w-5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-label="X">
      <rect width="24" height="24" rx="6" fill="#0F172A" />
      <path
        fill="#FFFFFF"
        d="M16.99 5.5h2.3l-5.02 5.74 5.91 7.76h-4.63l-3.62-4.74-4.15 4.74H5.48l5.37-6.14L5.2 5.5h4.75l3.27 4.33L16.99 5.5zm-.81 12.13h1.27L9.25 6.8H7.88l8.3 10.83z"
      />
    </svg>
  );
}

export function RedditLogo({ className = "h-5 w-5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-label="Reddit">
      <circle cx="12" cy="12" r="12" fill="#FF4500" />
      <path
        fill="#FFFFFF"
        d="M18.9 12.2c0-.8-.6-1.4-1.4-1.4-.4 0-.7.1-1 .4-1-.7-2.3-1.1-3.8-1.2l.7-3.1 2.2.5c0 .6.5 1.1 1.1 1.1.6 0 1.1-.5 1.1-1.1s-.5-1.1-1.1-1.1c-.4 0-.8.3-1 .6l-2.5-.5c-.2 0-.3.1-.4.2l-.8 3.5c-1.5.1-2.9.5-3.9 1.2-.3-.3-.6-.4-1-.4-.8 0-1.4.6-1.4 1.4 0 .6.3 1.1.9 1.3 0 .2-.1.4-.1.6 0 2.5 2.9 4.5 6.4 4.5s6.4-2 6.4-4.5c0-.2 0-.4-.1-.6.4-.2.7-.7.7-1.3zM9.6 13.4c0-.6.5-1 1-1s1 .5 1 1-.5 1-1 1-1-.4-1-1zm5.8 2.8c-.7.7-2 .8-3.4.8s-2.7-.1-3.4-.8c-.1-.1-.1-.3 0-.4.1-.1.3-.1.4 0 .5.5 1.6.7 3 .7s2.5-.2 3-.7c.1-.1.3-.1.4 0 .1.1.1.3 0 .4zm-.2-1.8c-.6 0-1-.5-1-1s.5-1 1-1 1 .5 1 1-.4 1-1 1z"
      />
    </svg>
  );
}

export function SocialPlatformShowcase({
  locale = "th",
}: {
  locale?: "th" | "en";
}) {
  const isEn = locale === "en";
  const platforms = [
    { name: "Facebook", Logo: FacebookLogo },
    { name: "Messenger", Logo: MessengerLogo },
    { name: "Instagram", Logo: InstagramLogo },
    { name: "LINE OA", Logo: LineLogo },
    { name: "TikTok", Logo: TikTokLogo },
    { name: "X", Logo: XLogo },
    { name: "Reddit", Logo: RedditLogo },
  ];

  return (
    <div className="mt-10 flex flex-col items-center">
      <p className="text-xs font-semibold tracking-wide text-slate-400">
        {isEn
          ? "Works across leading social communities & messaging channels"
          : "เชื่อมต่อและรองรับทุกแพลตฟอร์มโซเชียลยอดฮิต"}
      </p>
      <div className="mt-3.5 flex flex-wrap items-center justify-center gap-2.5">
        {platforms.map(({ name, Logo }) => (
          <div
            key={name}
            className="inline-flex items-center gap-2 rounded-2xl border border-slate-200/80 bg-white/95 px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-xs transition duration-200 hover:-translate-y-0.5 hover:border-sky-200 hover:shadow-md"
          >
            <Logo className="h-5 w-5 shrink-0" />
            <span>{name}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
