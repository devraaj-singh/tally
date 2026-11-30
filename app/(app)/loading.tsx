// Route-level fallback for every tab in the (app) group. Every page here is a
// force-dynamic server component that hits the DB, so without this the screen
// looks frozen after a tap; with it Next can show this shell straight away
// (and prefetch it for the bottom-nav links) while the page data streams in.
// It renders inside the (app) layout, so the header and bottom nav stay put.

const bone = "animate-pulse bg-slate-100 motion-reduce:animate-none";

export default function Loading() {
  return (
    <main
      aria-busy="true"
      className="mx-auto min-h-dvh max-w-md bg-gradient-to-b from-accent-50/60 to-white px-5 pb-24 pt-6"
    >
      <p role="status" className="sr-only">
        Loading
      </p>

      {/* Title + subtitle / month label */}
      <div className="mb-6 space-y-3">
        <div className={`h-7 w-40 rounded-full ${bone}`} />
        <div className={`h-4 w-56 rounded-full ${bone}`} />
      </div>

      {/* Hero figure (the big total on Home / Insights) */}
      <div className="mb-8 animate-pulse rounded-3xl bg-white p-5 shadow-[0_2px_12px_rgb(15_23_42/0.05)] ring-1 ring-slate-100 motion-reduce:animate-none">
        <div className="mb-3 h-3.5 w-24 rounded-full bg-slate-100" />
        <div className="h-10 w-44 rounded-2xl bg-accent-100/70" />
      </div>

      {/* Card rows (transactions / categories / goals) */}
      <ul className="space-y-3">
        {[0, 1, 2, 3].map((i) => (
          <li
            key={i}
            className="flex animate-pulse items-center gap-3 rounded-2xl bg-white p-4 shadow-[0_2px_12px_rgb(15_23_42/0.05)] ring-1 ring-slate-100 motion-reduce:animate-none"
            style={{ animationDelay: `${i * 120}ms` }}
          >
            <div className="min-w-0 flex-1 space-y-2.5">
              <div className="flex items-center gap-2">
                <div className="h-5 w-20 rounded-full bg-accent-50" />
                <div className="h-3 w-16 rounded-full bg-slate-100" />
              </div>
              <div className="h-3.5 w-3/5 rounded-full bg-slate-100" />
            </div>
            <div className="h-6 w-14 rounded-full bg-slate-100" />
          </li>
        ))}
      </ul>
    </main>
  );
}
