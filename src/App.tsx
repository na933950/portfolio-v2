import { lazy, Suspense, useState, useSyncExternalStore } from "react";
import { cards, fieldNote } from "./data/cards";

const ThreeCardWheel = lazy(() => import("./components/ThreeCardWheel"));
const TravelPage = lazy(() => import("./pages/TravelPage"));
const motionQuery = "(prefers-reduced-motion: reduce)";
const subscribeToMotion = (callback: () => void) => {
  const media = window.matchMedia(motionQuery);
  media.addEventListener("change", callback);
  return () => media.removeEventListener("change", callback);
};
const prefersReducedMotion = () => window.matchMedia(motionQuery).matches;

function CardList() {
  return (
    <section className="card-list" aria-label="Portfolio cards">
      <h1>Portfolio cards</h1>
      <p>A still view of the card collection.</p>
      <div className="card-list-grid">
        {cards.map((card) => (
          <article key={card.id} className="card-list-item" style={{ backgroundColor: card.color }}>
            {card.href && card.title ? (
              <>
                <h2>{card.title}</h2>
                <a href={card.href}>Explore travel memories</a>
              </>
            ) : card.poster ? (
              <img src={card.poster} alt={card.posterAlt ?? ""} />
            ) : (
              <>
                <p>Field note / {String(card.id + 1).padStart(2, "0")}</p>
                <h2>{fieldNote.title.join(" ")}</h2>
                <p>{fieldNote.lines.map((line) => <span key={line}>{line}<br /></span>)}</p>
              </>
            )}
          </article>
        ))}
      </div>
    </section>
  );
}

function PortfolioPage() {
  const reducedMotion = useSyncExternalStore(subscribeToMotion, prefersReducedMotion, () => true);
  const [view, setView] = useState<"automatic" | "still" | "animated">("automatic");
  const still = view === "still" || (view === "automatic" && reducedMotion);

  return (
    <main className={still ? "portfolio-still" : "fixed inset-0 overflow-hidden bg-[#fdf3e6] font-sans text-[#242424] antialiased"}>
      <button className="view-toggle" onClick={() => setView(still ? "animated" : "still")}>
        {still ? "Show animated view" : "Show still view"}
      </button>
      {still ? <CardList /> : (
        <>
          <div aria-hidden="true" className="h-full w-full">
            <Suspense fallback={null}><ThreeCardWheel rotation={0} /></Suspense>
          </div>
          <div className="sr-only"><CardList /></div>
        </>
      )}
    </main>
  );
}

export default function App() {
  return window.location.pathname.replace(/\/$/, "") === "/travel"
    ? <Suspense fallback={<p>Loading travel memories…</p>}><TravelPage /></Suspense>
    : <PortfolioPage />;
}
