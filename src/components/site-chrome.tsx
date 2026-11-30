/**
 * Site chrome. The header is static (prerendered); only the user menu reads the
 * session cookie, so it streams inside its own Suspense boundary.
 */
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { getCurrentUser } from "@/server/auth/session";
import { CAR_BRANDS } from "@/lib/catalog/cars";
import { SITE } from "@/lib/site";
import { buttonClasses } from "@/components/ui/primitives";
import { LogoutButton } from "./dashboard-actions";

async function UserNav() {
  await connection();
  const user = await getCurrentUser();
  if (!user) {
    return (
      <Link href="/login" className={buttonClasses("primary", "py-2")}>
        Log in
      </Link>
    );
  }
  return (
    <div className="flex items-center gap-1">
      <Link href="/dashboard" className="rounded-lg px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100">
        Dashboard
      </Link>
      <LogoutButton />
    </div>
  );
}

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/90 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <Link href="/" className="flex items-center gap-2 font-bold text-slate-900" aria-label={`${SITE.name} home`}>
          <span className="flex size-8 items-center justify-center rounded-lg bg-indigo-600 text-sm text-white" aria-hidden>
            CB
          </span>
          {SITE.name}
        </Link>
        <nav className="flex items-center gap-1" aria-label="Main">
          <Link href="/cars" className="hidden rounded-lg px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 sm:block">
            Browse cars
          </Link>
          <Link href="/list-me" className="hidden rounded-lg px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 sm:block">
            List yourself
          </Link>
          <Suspense fallback={<span className="h-9 w-20" />}>
            <UserNav />
          </Suspense>
        </nav>
      </div>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="mt-16 border-t border-slate-200 bg-white">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 text-sm sm:grid-cols-3 sm:px-6">
        <div>
          <p className="font-semibold text-slate-900">{SITE.name}</p>
          <p className="mt-2 text-slate-600">{SITE.tagline}. Team up, walk into the dealer together, negotiate better.</p>
        </div>
        <div>
          <p className="font-semibold text-slate-900">Popular brands</p>
          <ul className="mt-2 grid grid-cols-2 gap-1 text-slate-600">
            {CAR_BRANDS.map((b) => (
              <li key={b.slug}>
                <Link href={`/cars/${b.slug}`} className="hover:text-slate-900">
                  {b.name}
                </Link>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <p className="font-semibold text-slate-900">Company</p>
          <ul className="mt-2 space-y-1 text-slate-600">
            <li>
              <Link href="/privacy" className="hover:text-slate-900">
                Privacy policy
              </Link>
            </li>
            <li>
              <Link href="/terms" className="hover:text-slate-900">
                Terms of use
              </Link>
            </li>
          </ul>
        </div>
      </div>
      <p className="border-t border-slate-100 py-4 text-center text-xs text-slate-500">
        {SITE.name} is an independent platform and is not affiliated with any car manufacturer or dealer.
      </p>
    </footer>
  );
}
