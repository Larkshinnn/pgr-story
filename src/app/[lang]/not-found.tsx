import Link from "next/link";
import { getDict } from "@/lib/i18n";

// not-found.tsx receives no params; the copy is bilingual so it reads right under /id and /en.
export default function NotFound() {
  const id = getDict("id");
  const en = getDict("en");
  return (
    <div className="mx-auto max-w-xl px-4 py-24 text-center">
      <p className="text-6xl font-bold text-accent">404</p>
      <h1 className="mt-4 text-2xl font-semibold">
        <span lang="id">{id.notFound}</span>
        <span className="block text-base font-normal text-muted" lang="en">
          {en.notFound}
        </span>
      </h1>
      <p className="mt-3 text-muted" lang="id">
        {id.notFoundBody}
      </p>
      <p className="mt-1 text-sm text-muted" lang="en">
        {en.notFoundBody}
      </p>
      <div className="mt-8 flex justify-center gap-3">
        <Link href="/id" className="rounded-lg bg-accent-strong px-4 py-2 text-sm font-medium text-white" lang="id">
          {id.backHome}
        </Link>
        <Link href="/en" className="rounded-lg border border-border px-4 py-2 text-sm" lang="en">
          {en.backHome}
        </Link>
      </div>
    </div>
  );
}
