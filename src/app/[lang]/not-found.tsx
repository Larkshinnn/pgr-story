import Link from "next/link";
import { getDict } from "@/lib/i18n";

// not-found.tsx receives no params; the site is Indonesian-only.
export default function NotFound() {
  const id = getDict("id");
  return (
    <div className="mx-auto max-w-xl px-4 py-24 text-center">
      <p className="text-6xl font-bold text-accent">404</p>
      <h1 className="mt-4 text-2xl font-semibold" lang="id">
        {id.notFound}
      </h1>
      <p className="mt-3 text-muted" lang="id">
        {id.notFoundBody}
      </p>
      <div className="mt-8 flex justify-center gap-3">
        <Link href="/id" className="rounded-lg bg-accent-strong px-4 py-2 text-sm font-medium text-white" lang="id">
          {id.backHome}
        </Link>
      </div>
    </div>
  );
}
