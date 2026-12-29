import Link from "next/link";
import { Logo } from "@/components/logo";

/** Formulário de um lado; do outro, só a marca. */
export default function AccountLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-svh lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      <div className="flex flex-col bg-panel px-5 pb-10 pt-[calc(1.5rem+env(safe-area-inset-top))] sm:px-10 sm:pt-10">
        <Link href="/" className="mx-auto flex w-full max-w-sm" aria-label="Platin.ai, início">
          <Logo />
        </Link>
        <main className="mx-auto my-auto w-full max-w-sm py-10">{children}</main>
      </div>
      <div className="dark-tokens glow relative hidden overflow-hidden lg:block" aria-hidden="true">
        <svg viewBox="0 0 32 32" fill="none" strokeWidth="4.6" className="absolute left-[12%] top-1/2 h-[118%] -translate-y-[46%]">
          <path d="M17.4 4.3a9 9 0 1 1-9 9V40" stroke="#fff" />
          <path d="M8.75 10.6a9 9 0 0 1 5.9-5.9" stroke="#a58ee6" />
        </svg>
      </div>
    </div>
  );
}
