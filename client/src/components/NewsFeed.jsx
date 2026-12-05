import { useEffect, useState } from "react";
import { ExternalLink, Newspaper, RefreshCw } from "lucide-react";
import { useTranslation } from "react-i18next";
import { fetchNews } from "../services/newsService.js";

const categories = ["", "fertilizer", "subsidy", "policy", "notice", "other"];

export default function NewsFeed() {
  const { i18n } = useTranslation();
  const [category, setCategory] = useState("");
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function load() {
    setLoading(true); setError("");
    try { const result = await fetchNews(category); setItems(result.items || []); }
    catch (requestError) { setError(requestError.message || "Could not load agriculture notices."); }
    finally { setLoading(false); }
  }
  useEffect(() => { load(); }, [category]);

  const language = ["si", "ta", "en"].includes(i18n.resolvedLanguage) ? i18n.resolvedLanguage : "en";
  return (
    <section className="mx-auto max-w-7xl px-5 py-16" id="agriculture-notices">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div><p className="flex items-center gap-2 text-sm font-bold uppercase tracking-widest text-amber-700"><Newspaper size={16}/> Official updates</p><h2 className="mt-2 text-3xl font-extrabold text-green-950">Agriculture news & support</h2><p className="mt-2 max-w-2xl text-slate-600">Subsidy announcements, fertilizer updates and agriculture notices. Always check the linked official source for the latest requirements.</p></div>
        <button type="button" onClick={load} disabled={loading} className="inline-flex items-center gap-2 rounded-xl border border-green-200 bg-white px-4 py-2.5 text-sm font-semibold text-green-900 hover:bg-green-50"><RefreshCw size={15}/> Refresh</button>
      </div>
      <div className="mt-6 flex flex-wrap gap-2">{categories.map((item) => <button key={item || "all"} type="button" onClick={() => setCategory(item)} className={`rounded-full px-4 py-2 text-sm font-semibold capitalize ${category === item ? "bg-green-800 text-white" : "border border-green-100 bg-white text-green-900 hover:bg-green-50"}`}>{item || "All updates"}</button>)}</div>
      {error && <p role="alert" className="mt-5 rounded-xl bg-red-50 p-4 text-sm text-red-700">{error}</p>}
      {loading ? <p className="py-12 text-center text-slate-500">Loading agriculture updates…</p> : items.length === 0 ? <div className="mt-6 rounded-2xl border border-dashed border-green-200 bg-white p-10 text-center text-slate-500">No published notices in this category yet.</div> : (
        <div className="mt-6 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {items.map((item) => {
            const localized = item.languages?.[language] || {};
            return <article key={item._id} className="flex flex-col rounded-2xl border border-green-100 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between gap-2"><span className="rounded-full bg-amber-50 px-3 py-1 text-xs font-bold capitalize text-amber-800">{item.category}</span><time className="text-xs text-slate-500">{new Date(item.publishedAt).toLocaleDateString()}</time></div>
              <h3 className="mt-4 text-lg font-bold text-green-950">{localized.title || item.title}</h3>
              <p className="mt-2 flex-1 text-sm leading-6 text-slate-600">{localized.summary || item.summary}</p>
              <div className="mt-5 border-t border-slate-100 pt-4"><p className="text-xs text-slate-500">Source: {item.sourceName}</p><a href={item.sourceUrl} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex items-center gap-2 text-sm font-bold text-green-800 hover:underline">View official notice <ExternalLink size={14}/></a></div>
            </article>;
          })}
        </div>
      )}
    </section>
  );
}
