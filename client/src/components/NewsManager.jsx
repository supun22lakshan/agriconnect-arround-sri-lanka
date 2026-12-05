import { useCallback, useEffect, useState } from "react";
import { FilePlus2, RefreshCw, Trash2 } from "lucide-react";
import { createNews, deleteNews, fetchAdminNews, updateNews } from "../services/newsService.js";

const blank = () => ({ title: "", summary: "", content: "", category: "notice", sourceName: "", sourceUrl: "", publishedAt: new Date().toISOString().slice(0, 10), expiresAt: "", isPublished: false, languages: { en: { title: "", summary: "" }, si: { title: "", summary: "" }, ta: { title: "", summary: "" } } });
const fields = ["en", "si", "ta"];

export default function NewsManager() {
  const [items, setItems] = useState([]);
  const [form, setForm] = useState(blank);
  const [editingId, setEditingId] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const load = useCallback(async () => {
    setLoading(true); setError("");
    try { const result = await fetchAdminNews(); setItems(result.items || []); }
    catch (e) { setError(e.message || "Could not load notices."); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { load(); }, [load]);

  function change(key, value) { setForm((current) => ({ ...current, [key]: value })); }
  function changeLanguage(language, key, value) {
    setForm((current) => ({ ...current, languages: { ...current.languages, [language]: { ...current.languages[language], [key]: value } } }));
  }
  function edit(item) {
    setEditingId(item._id);
    setForm({ ...blank(), ...item, publishedAt: new Date(item.publishedAt).toISOString().slice(0, 10), expiresAt: item.expiresAt ? new Date(item.expiresAt).toISOString().slice(0, 10) : "", languages: item.languages || blank().languages });
    setMessage("");
  }
  function reset() { setEditingId(""); setForm(blank()); }

  async function submit(event) {
    event.preventDefault(); setBusy(true); setError(""); setMessage("");
    try {
      const payload = { ...form, publishedAt: new Date(form.publishedAt).toISOString(), expiresAt: form.expiresAt ? new Date(form.expiresAt).toISOString() : null };
      if (editingId) await updateNews(editingId, payload); else await createNews(payload);
      setMessage(form.isPublished ? "Notice saved and published." : "Draft saved.");
      reset(); await load();
    } catch (e) { setError(e.message || "Could not save the notice."); }
    finally { setBusy(false); }
  }

  async function remove(id) {
    if (!window.confirm("Delete this notice permanently?")) return;
    setBusy(true); setError(""); setMessage("");
    try { await deleteNews(id); setMessage("Notice deleted."); if (editingId === id) reset(); await load(); }
    catch (e) { setError(e.message || "Could not delete notice."); }
    finally { setBusy(false); }
  }

  return (
    <section className="mt-8 rounded-2xl border border-green-100 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-lg font-bold text-green-950">Government agriculture notices</h2><p className="mt-1 text-sm text-slate-500">Publish only verified information with a direct HTTPS source link.</p></div><button type="button" onClick={load} className="inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-sm font-semibold"><RefreshCw size={14}/> Refresh</button></div>
      {error && <p role="alert" className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      {message && <p role="status" className="mt-4 rounded-lg bg-green-50 p-3 text-sm text-green-800">{message}</p>}
      <form onSubmit={submit} className="mt-5 grid gap-3 md:grid-cols-2">
        <label className="text-sm font-semibold text-slate-700">Notice title<input required maxLength={180} value={form.title} onChange={(e) => change("title", e.target.value)} className="mt-1 w-full rounded-lg border p-2.5"/></label>
        <label className="text-sm font-semibold text-slate-700">Category<select value={form.category} onChange={(e) => change("category", e.target.value)} className="mt-1 w-full rounded-lg border bg-white p-2.5">{["fertilizer", "subsidy", "policy", "notice", "other"].map((x) => <option key={x} value={x}>{x}</option>)}</select></label>
        <label className="text-sm font-semibold text-slate-700 md:col-span-2">Summary<textarea required maxLength={1500} rows={2} value={form.summary} onChange={(e) => change("summary", e.target.value)} className="mt-1 w-full rounded-lg border p-2.5"/></label>
        <label className="text-sm font-semibold text-slate-700 md:col-span-2">Full details (optional)<textarea maxLength={12000} rows={3} value={form.content} onChange={(e) => change("content", e.target.value)} className="mt-1 w-full rounded-lg border p-2.5"/></label>
        <label className="text-sm font-semibold text-slate-700">Official source name<input required maxLength={160} value={form.sourceName} onChange={(e) => change("sourceName", e.target.value)} placeholder="e.g. Department of Agriculture" className="mt-1 w-full rounded-lg border p-2.5"/></label>
        <label className="text-sm font-semibold text-slate-700">Official HTTPS source URL<input required type="url" pattern="https://.*" value={form.sourceUrl} onChange={(e) => change("sourceUrl", e.target.value)} placeholder="https://..." className="mt-1 w-full rounded-lg border p-2.5"/></label>
        <label className="text-sm font-semibold text-slate-700">Publication date<input required type="date" value={form.publishedAt} onChange={(e) => change("publishedAt", e.target.value)} className="mt-1 w-full rounded-lg border p-2.5"/></label>
        <label className="text-sm font-semibold text-slate-700">Expiry date (optional)<input type="date" value={form.expiresAt} onChange={(e) => change("expiresAt", e.target.value)} className="mt-1 w-full rounded-lg border p-2.5"/></label>
        <div className="md:col-span-2"><p className="mb-2 text-sm font-bold text-green-950">Optional translations</p><div className="grid gap-3 md:grid-cols-3">{fields.map((language) => <div key={language} className="rounded-xl bg-slate-50 p-3"><p className="mb-2 text-xs font-bold uppercase text-slate-500">{language}</p><input aria-label={language+" translated title"} value={form.languages?.[language]?.title || ""} onChange={(e) => changeLanguage(language, "title", e.target.value)} placeholder="Translated title" className="mb-2 w-full rounded-lg border p-2 text-sm"/><textarea aria-label={language+" translated summary"} value={form.languages?.[language]?.summary || ""} onChange={(e) => changeLanguage(language, "summary", e.target.value)} placeholder="Translated summary" rows={3} className="w-full rounded-lg border p-2 text-sm"/></div>)}</div></div>
        <label className="flex items-center gap-2 text-sm font-semibold text-slate-700 md:col-span-2"><input type="checkbox" checked={form.isPublished} onChange={(e) => change("isPublished", e.target.checked)}/> Publish notice (otherwise save as draft)</label>
        <div className="flex flex-wrap gap-2 md:col-span-2"><button disabled={busy} className="inline-flex items-center gap-2 rounded-lg bg-green-800 px-4 py-2.5 text-sm font-bold text-white disabled:opacity-50"><FilePlus2 size={15}/>{editingId ? "Update notice" : "Save notice"}</button>{editingId && <button type="button" onClick={reset} className="rounded-lg border px-4 py-2.5 text-sm font-semibold">Cancel edit</button>}</div>
      </form>
      <div className="mt-7 border-t pt-5"><h3 className="font-bold text-green-950">Existing notices</h3>{loading ? <p className="py-5 text-sm text-slate-500">Loading…</p> : items.length === 0 ? <p className="py-5 text-sm text-slate-500">No notices created yet.</p> : <div className="mt-3 divide-y">{items.map((item) => <div key={item._id} className="flex flex-wrap items-center justify-between gap-3 py-3"><div><p className="font-semibold text-slate-800">{item.title}</p><p className="text-xs text-slate-500">{item.category} · {item.isPublished ? "Published" : "Draft"} · {new Date(item.publishedAt).toLocaleDateString()}</p></div><div className="flex gap-2"><button type="button" onClick={() => edit(item)} className="rounded-lg border px-3 py-2 text-xs font-bold">Edit</button><button type="button" disabled={busy} onClick={() => remove(item._id)} className="inline-flex items-center gap-1 rounded-lg border border-red-200 px-3 py-2 text-xs font-bold text-red-700"><Trash2 size={13}/> Delete</button></div></div>)}</div>}</div>
    </section>
  );
}
