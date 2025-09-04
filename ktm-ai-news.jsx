import React, { useEffect, useMemo, useRef, useState } from "react";

// === KTM's AI News (Single-file React app) ===
// Tech news RSS → JSON via rss2json (replace with your own proxy/API for production)
// Focus: AI coverage, with a Cortex AI spotlight. Styled with a Wired-inspired vibe, tuned for Gen Z.
// ------------------------------------------------------
// How to use this single file:
// 1) Drop this component into any React or Next.js project and render <KtmAiNewsApp />.
//    - In Vite/CRA: export default and use it in App.jsx.
//    - In Next.js App Router: create `app/page.tsx` and export this as default.
// 2) For production, replace `RSS_TO_JSON` with your own serverless endpoint to avoid CORS/rate limits.
// 3) Add a cron (e.g., Vercel/Cloudflare CRON) if you want server-side prefetching; UI still auto-refreshes every 30 minutes.

export default function KtmAiNewsApp() {
  // ----------------- Config -----------------
  const APP_NAME = "KTM's AI News";
  const REFRESH_MS = 30 * 60 * 1000; // 30 minutes
  const RSS_TO_JSON = "https://api.rss2json.com/v1/api.json?rss_url="; // demo-friendly, swap out for your proxy
  // Leading tech magazines/sites (feel free to add more)
  const FEEDS = [
    { name: "WIRED", url: "https://www.wired.com/feed/rss" },
    { name: "The Verge", url: "https://www.theverge.com/rss/index.xml" },
    { name: "MIT Tech Review", url: "https://www.technologyreview.com/feed/" },
    { name: "Ars Technica", url: "https://feeds.arstechnica.com/arstechnica/index" },
    { name: "TechCrunch", url: "https://techcrunch.com/feed/" },
    { name: "VentureBeat AI", url: "https://venturebeat.com/category/ai/feed/" },
    { name: "ZDNet AI", url: "https://www.zdnet.com/topic/artificial-intelligence/rss.xml" },
    { name: "The Register AI", url: "https://www.theregister.com/headlines.atom" },
  ];

  // Gen Z + Wired-inspired design tokens
  const colors = {
    bg: "#0a0a0a",
    fg: "#f5f5f5",
    accent: "#ff0033", // WIRED-esque punchy red
    card: "#121212",
    subtle: "#bdbdbd",
    chip: "#1f1f1f",
  };

  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [query, setQuery] = useState("");
  const [onlyCortex, setOnlyCortex] = useState(true);
  const [lastUpdated, setLastUpdated] = useState(null);
  const [view, setView] = useState("grid"); // grid | list
  const [sourceFilter, setSourceFilter] = useState("all");

  const fontReady = useRef(false);

  // Inject Google Fonts once
  useEffect(() => {
    if (fontReady.current) return;
    const link = document.createElement("link");
    link.href = "https://fonts.googleapis.com/css2?family=Sora:wght@400;600;700;800&family=Inter:wght@400;600;800&display=swap";
    link.rel = "stylesheet";
    document.head.appendChild(link);
    fontReady.current = true;
  }, []);

  // Fetch & merge feeds
  async function fetchAll() {
    setLoading(true);
    setError(null);
    try {
      const responses = await Promise.allSettled(
        FEEDS.map(async (f) => {
          const res = await fetch(RSS_TO_JSON + encodeURIComponent(f.url));
          if (!res.ok) throw new Error(`${f.name} feed failed`);
          const data = await res.json();
          const list = (data.items || []).map((it) => ({
            ...it,
            source: f.name,
            // Normalize
            pubDate: it.pubDate ? new Date(it.pubDate) : new Date(),
            title: it.title || "Untitled",
            link: it.link,
          }));
          return list;
        })
      );

      const merged = responses.flatMap((r) => (r.status === "fulfilled" ? r.value : []));

      // Filter to AI broadly
      const aiRegex = /(\bAI\b|artificial intelligence|machine learning|deep learning|gen(\.|erative)?\s*AI|LLM|transformer|AGI|openai|chatgpt|gpt-\d+)/i;
      // Spotlight: Cortex AI (match a few variants, e.g., Cortex-AI, Google Cortex, Salesforce Cortex, etc.)
      const cortexRegex = /cortex\s*-?\s*ai|google\s*cortex|salesforce\s*cortex|cortex\s*platform|cortex\s*reasoning/i;

      const aiItems = merged.filter((it) => aiRegex.test(`${it.title} ${stripHtml(it.contentSnippet || it.content || "")}`));

      // Sort newest first
      aiItems.sort((a, b) => (b.pubDate?.getTime() || 0) - (a.pubDate?.getTime() || 0));

      setItems(aiItems);
      setLastUpdated(new Date());
    } catch (e) {
      setError(e.message || "Failed to load feeds");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchAll();
    const id = setInterval(fetchAll, REFRESH_MS);
    return () => clearInterval(id);
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const cortexRegex = /cortex\s*-?\s*ai|google\s*cortex|salesforce\s*cortex|cortex\s*platform|cortex\s*reasoning/i;
    return items.filter((it) => {
      const hay = `${it.title} ${stripHtml(it.contentSnippet || it.content || "")} ${it.source}`.toLowerCase();
      if (q && !hay.includes(q)) return false;
      if (sourceFilter !== "all" && it.source !== sourceFilter) return false;
      if (onlyCortex && !cortexRegex.test(hay)) return false;
      return true;
    });
  }, [items, query, onlyCortex, sourceFilter]);

  const sources = useMemo(() => ["all", ...new Set(items.map((i) => i.source))], [items]);

  // ----------------- UI -----------------
  return (
    <div style={{ fontFamily: "Inter, Sora, system-ui, -apple-system, Segoe UI, Roboto, Arial" }}>
      <Header APP_NAME={APP_NAME} colors={colors} onManualRefresh={fetchAll} lastUpdated={lastUpdated} view={view} setView={setView} />

      <TopBar
        colors={colors}
        query={query}
        setQuery={setQuery}
        onlyCortex={onlyCortex}
        setOnlyCortex={setOnlyCortex}
        sourceFilter={sourceFilter}
        setSourceFilter={setSourceFilter}
        sources={sources}
      />

      <main style={{ background: colors.bg, minHeight: "100vh" }}>
        <section style={{ maxWidth: 1200, margin: "0 auto", padding: "1rem" }}>
          {loading && <SkeletonGrid colors={colors} />}
          {error && (
            <div style={{ color: colors.fg, background: colors.card, padding: 16, borderRadius: 16, marginBottom: 16 }}>
              ⚠️ {error}
            </div>
          )}

          {!loading && !error && filtered.length === 0 && (
            <div style={{ color: colors.fg, opacity: 0.8, textAlign: "center", padding: "4rem 1rem" }}>
              No articles found. Try clearing filters or searching a different term.
            </div>
          )}

          {!loading && !error && filtered.length > 0 && (
            view === "grid" ? <CardGrid items={filtered} colors={colors} /> : <ListView items={filtered} colors={colors} />
          )}
        </section>
      </main>

      <Footer colors={colors} />
      <StyleTag colors={colors} />
    </div>
  );
}

// ----------------- Components -----------------
function Header({ APP_NAME, colors, onManualRefresh, lastUpdated, view, setView }) {
  return (
    <header className="sticky top-0 z-50" style={{ backdropFilter: "saturate(180%) blur(8px)", background: "rgba(10,10,10,0.85)", borderBottom: `1px solid ${colors.chip}` }}>
      <div className="mx-auto" style={{ maxWidth: 1200, padding: "0.75rem 1rem", display: "flex", alignItems: "center", gap: 12, justifyContent: "space-between" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <Logo colors={colors} />
          <div>
            <h1 className="tracking-tight" style={{ color: colors.fg, fontWeight: 800, fontSize: 24 }}>{APP_NAME}</h1>
            <p className="hidden sm:block" style={{ color: colors.subtle, fontSize: 12, marginTop: -2 }}>Tech mags → AI → Cortex AI spotlight • Updates every 30 min</p>
          </div>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <button className="btn btn-ghost" onClick={onManualRefresh} title="Refresh now">
            <span className="material-symbols-outlined">refresh</span>
          </button>
          <div title={lastUpdated ? `Last updated ${lastUpdated.toLocaleString()}` : "Not updated yet"} style={{ color: colors.subtle, fontSize: 12 }}>
            {lastUpdated ? relativeTime(lastUpdated) : "—"}
          </div>
          <div style={{ width: 1, height: 24, background: colors.chip, margin: "0 8px" }} />
          <Toggle buttons={[{id:"grid", label:"Grid"},{id:"list", label:"List"}]} value={view} onChange={setView} />
        </div>
      </div>
      <HeroRibbon />
    </header>
  );
}

function TopBar({ colors, query, setQuery, onlyCortex, setOnlyCortex, sourceFilter, setSourceFilter, sources }) {
  return (
    <div style={{ background: "linear-gradient(90deg, #ff0033, #ff5b84, #6a00ff)", color: "white" }}>
      <div className="mx-auto" style={{ maxWidth: 1200, padding: "0.75rem 1rem", display: "grid", gridTemplateColumns: "1fr auto auto", gap: 8, alignItems: "center" }}>
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search AI headlines…"
          className="text-input"
          style={{ background: "rgba(0,0,0,0.25)", color: "white", border: "1px solid rgba(255,255,255,0.25)", borderRadius: 12, padding: "10px 12px" }}
        />
        <label className="chip" style={{ cursor: "pointer", userSelect: "none" }}>
          <input type="checkbox" checked={onlyCortex} onChange={(e) => setOnlyCortex(e.target.checked)} />
          <span style={{ marginLeft: 8 }}>Cortex AI only</span>
        </label>
        <select value={sourceFilter} onChange={(e) => setSourceFilter(e.target.value)} className="text-input" style={{ background: "rgba(0,0,0,0.25)", color: "white", border: "1px solid rgba(255,255,255,0.25)", borderRadius: 12, padding: "10px 12px" }}>
          {sources.map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
      </div>
    </div>
  );
}

function CardGrid({ items, colors }) {
  return (
    <div className="grid" style={{ display: "grid", gap: 16, gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))" }}>
      {items.map((it, idx) => (
        <ArticleCard key={it.link + idx} it={it} colors={colors} />
      ))}
    </div>
  );
}

function ListView({ items, colors }) {
  return (
    <div className="list">
      {items.map((it, idx) => (
        <ArticleRow key={it.link + idx} it={it} colors={colors} />
      ))}
    </div>
  );
}

function ArticleCard({ it, colors }) {
  const isCortex = /cortex\s*-?\s*ai|google\s*cortex|salesforce\s*cortex|cortex\s*platform|cortex\s*reasoning/i.test(`${it.title} ${stripHtml(it.contentSnippet || it.content || "")}`);
  return (
    <a href={it.link} target="_blank" rel="noreferrer" className="card hover-raise" style={{ textDecoration: "none", color: colors.fg, background: colors.card, borderRadius: 20, overflow: "hidden", display: "flex", flexDirection: "column", minHeight: 320 }}>
      {it.thumbnail && (
        <div style={{ aspectRatio: "16/9", background: "#0e0e0e", overflow: "hidden" }}>
          <img src={it.thumbnail} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
        </div>
      )}
      <div style={{ padding: 16, display: "flex", flexDirection: "column", gap: 8, flex: 1 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
          <span className="chip" style={{ background: colors.chip, color: colors.subtle }}>{it.source}</span>
          {isCortex && <span className="chip" style={{ background: colors.accent, color: "white" }}>Cortex AI</span>}
          {it.pubDate && <span className="chip" title={it.pubDate.toLocaleString()}>{timeAgo(it.pubDate)}</span>}
        </div>
        <h3 className="headline" style={{ fontFamily: "Sora, Inter, system-ui", fontWeight: 800, lineHeight: 1.1, fontSize: 20 }}>{it.title}</h3>
        {it.contentSnippet && (
          <p style={{ color: colors.subtle, fontSize: 14 }}>
            {truncate(stripHtml(it.contentSnippet), 180)}
          </p>
        )}
        <div style={{ marginTop: "auto", display: "flex", alignItems: "center", gap: 8, color: colors.subtle, fontSize: 12 }}>
          <span className="material-symbols-outlined">open_in_new</span>
          <span>Read on {it.source}</span>
        </div>
      </div>
    </a>
  );
}

function ArticleRow({ it, colors }) {
  const isCortex = /cortex\s*-?\s*ai|google\s*cortex|salesforce\s*cortex|cortex\s*platform|cortex\s*reasoning/i.test(`${it.title} ${stripHtml(it.contentSnippet || it.content || "")}`);
  return (
    <a href={it.link} target="_blank" rel="noreferrer" className="row hover-raise" style={{ textDecoration: "none", color: colors.fg, background: colors.card, borderRadius: 20, overflow: "hidden", display: "grid", gridTemplateColumns: "160px 1fr", gap: 16, padding: 12, marginBottom: 12 }}>
      <div style={{ width: "100%", aspectRatio: "16/9", background: "#0e0e0e", borderRadius: 12, overflow: "hidden" }}>
        {it.thumbnail && <img src={it.thumbnail} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />}
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
          <span className="chip" style={{ background: colors.chip, color: colors.subtle }}>{it.source}</span>
          {isCortex && <span className="chip" style={{ background: colors.accent, color: "white" }}>Cortex AI</span>}
          {it.pubDate && <span className="chip" title={it.pubDate.toLocaleString()}>{timeAgo(it.pubDate)}</span>}
        </div>
        <h3 className="headline" style={{ fontFamily: "Sora, Inter, system-ui", fontWeight: 800, lineHeight: 1.1, fontSize: 20 }}>{it.title}</h3>
        {it.contentSnippet && (
          <p style={{ color: colors.subtle, fontSize: 14 }}>{truncate(stripHtml(it.contentSnippet), 200)}</p>
        )}
        <div style={{ marginTop: "auto", display: "flex", alignItems: "center", gap: 8, color: colors.subtle, fontSize: 12 }}>
          <span className="material-symbols-outlined">open_in_new</span>
          <span>Read on {it.source}</span>
        </div>
      </div>
    </a>
  );
}

function SkeletonGrid({ colors }) {
  return (
    <div className="grid" style={{ display: "grid", gap: 16, gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))" }}>
      {Array.from({ length: 9 }).map((_, i) => (
        <div key={i} className="card shimmer" style={{ background: colors.card, borderRadius: 20, height: 320 }} />
      ))}
    </div>
  );
}

function Footer({ colors }) {
  return (
    <footer style={{ background: "#0a0a0a", borderTop: `1px solid ${colors.chip}`, color: colors.subtle }}>
      <div className="mx-auto" style={{ maxWidth: 1200, padding: "1.25rem 1rem", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <Logo small />
          <span>© {new Date().getFullYear()} KTM. All rights reserved.</span>
        </div>
        <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
          <a href="#" className="link">About</a>
          <a href="#" className="link">Suggest a source</a>
          <a href="#" className="link">Privacy</a>
        </div>
      </div>
    </footer>
  );
}

function Toggle({ buttons, value, onChange }) {
  return (
    <div className="toggle">
      {buttons.map((b) => (
        <button
          key={b.id}
          className={"toggle-btn " + (value === b.id ? "active" : "")}
          onClick={() => onChange(b.id)}
        >
          {b.label}
        </button>
      ))}
    </div>
  );
}

function Logo({ colors = { accent: "#ff0033" }, small = false }) {
  return (
    <div style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
      <div style={{ width: small ? 18 : 22, height: small ? 18 : 22, background: colors.accent || "#ff0033", borderRadius: 4 }} />
      <div style={{ fontWeight: 800, letterSpacing: 1, color: colors?.fg || "#f5f5f5" }}>KTM</div>
    </div>
  );
}

function HeroRibbon() {
  // A slim, animated ribbon under the header for Gen Z pop
  return (
    <div style={{ height: 3, background: "linear-gradient(90deg, #ff0033, #ff5b84, #6a00ff)", animation: "slide 8s linear infinite" }} />
  );
}

function StyleTag({ colors }) {
  // Inline styles and a touch of utility classes; no Tailwind required for this single file.
  return (
    <style>{`
      :root { color-scheme: dark; }
      * { box-sizing: border-box; }
      .material-symbols-outlined { font-family: 'Material Symbols Outlined'; font-weight: normal; font-style: normal; font-size: 20px; line-height: 1; letter-spacing: normal; text-transform: none; display: inline-block; white-space: nowrap; direction: ltr; -webkit-font-smoothing: antialiased; }
      @font-face { font-family: 'Material Symbols Outlined'; font-style: normal; font-weight: 400; src: url('https://fonts.gstatic.com/s/materialsymbolsoutlined/v219/kJEhBvYX7BgnkSrUwT8OhrRg_e-F2W2RJWkbQkXn0f5eC8ad2yrG.woff2') format('woff2'); }

      body { margin: 0; background: ${colors.bg}; }
      .headline { letter-spacing: -0.02em; }
      .chip { display: inline-flex; align-items: center; gap: 6px; padding: 6px 10px; border-radius: 999px; font-size: 12px; border: 1px solid rgba(255,255,255,0.08); }
      .btn { border: 1px solid rgba(255,255,255,0.1); background: ${colors.card}; color: ${colors.fg}; border-radius: 12px; padding: 8px 12px; cursor: pointer; }
      .btn-ghost { background: transparent; border-color: rgba(255,255,255,0.15); }
      .btn:hover { filter: brightness(1.1); }
      .text-input { outline: none; }
      .text-input:focus { box-shadow: 0 0 0 2px rgba(255,255,255,0.25) inset; }
      .hover-raise { transition: transform .15s ease, box-shadow .15s ease; }
      .hover-raise:hover { transform: translateY(-2px); box-shadow: 0 10px 30px rgba(0,0,0,0.35); }
      .link { color: ${colors.fg}; opacity: 0.8; text-decoration: none; }
      .link:hover { opacity: 1; text-decoration: underline; }

      .toggle { display: inline-flex; background: ${colors.card}; padding: 4px; border-radius: 12px; border: 1px solid rgba(255,255,255,0.1); }
      .toggle-btn { border: 0; background: transparent; color: ${colors.fg}; padding: 6px 10px; border-radius: 8px; cursor: pointer; font-weight: 600; }
      .toggle-btn.active { background: ${colors.accent}; color: white; }

      .shimmer { position: relative; overflow: hidden; }
      .shimmer::after { content: ""; position: absolute; inset: 0; transform: translateX(-100%); background-image: linear-gradient(90deg, rgba(255,255,255,0) 0, rgba(255,255,255,0.06) 50%, rgba(255,255,255,0) 100%); animation: shimmer 1.2s infinite; }
      @keyframes shimmer { 100% { transform: translateX(100%); } }
      @keyframes slide { 0% { background-position: 0 0; } 100% { background-position: 200% 0; } }

      /* Wired-ish large type scale for hero headlines */
      h1,h2,h3 { font-family: Sora, Inter, system-ui; }
    `}</style>
  );
}

// ----------------- Utils -----------------
function stripHtml(html) {
  const tmp = document.createElement("div");
  tmp.innerHTML = html || "";
  return tmp.textContent || tmp.innerText || "";
}

function truncate(str, n) {
  if (!str) return "";
  return str.length > n ? str.slice(0, n - 1) + "…" : str;
}

function timeAgo(d) {
  const s = Math.floor((Date.now() - d.getTime()) / 1000);
  if (s < 60) return `${s}s ago`;
  const m = Math.floor(s / 60); if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60); if (h < 24) return `${h}h ago`;
  const days = Math.floor(h / 24); return `${days}d ago`;
}

function relativeTime(date) {
  return `Updated ${timeAgo(date)}`;
}
