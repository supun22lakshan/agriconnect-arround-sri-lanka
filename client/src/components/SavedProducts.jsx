import { useEffect, useState } from "react";
import { ArrowLeft, Heart, Leaf, RefreshCw, Trash2, BellRing } from "lucide-react";
import { fetchSavedProducts, removeSavedProduct, updateSavedProductAlerts } from "../services/savedProductService.js";

export default function SavedProducts({ onBack, onBrowse }) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [removingId, setRemovingId] = useState("");
  const [updatingAlertsId, setUpdatingAlertsId] = useState("");

  async function loadSaved() {
    setLoading(true);
    setError("");
    try {
      const result = await fetchSavedProducts();
      setItems((result.items || []).filter((entry) => entry.product));
    } catch (requestError) {
      setError(requestError.message || "Could not load saved produce.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { loadSaved(); }, []);

  async function handleAlertChange(entry, key, enabled) {
    const nextAlerts = { price: entry.alerts?.price ?? true, stock: entry.alerts?.stock ?? true, [key]: enabled };
    setUpdatingAlertsId(entry.product._id);
    setError("");
    try {
      const result = await updateSavedProductAlerts(entry.product._id, nextAlerts);
      setItems((current) => current.map((item) => item.product?._id === entry.product._id ? { ...item, alerts: result.alerts } : item));
    } catch (requestError) {
      setError(requestError.message || "Could not update alert preferences.");
    } finally {
      setUpdatingAlertsId("");
    }
  }

  async function handleRemove(productId) {
    setRemovingId(productId);
    setError("");
    try {
      await removeSavedProduct(productId);
      setItems((current) => current.filter((entry) => entry.product?._id !== productId));
    } catch (requestError) {
      setError(requestError.message || "Could not remove this saved item.");
    } finally {
      setRemovingId("");
    }
  }

  return (
    <section className="mx-auto min-h-[65vh] max-w-7xl px-5 py-12">
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <div>
          <button type="button" onClick={onBack} className="mb-4 inline-flex items-center gap-2 text-sm font-semibold text-green-800 hover:text-green-950"><ArrowLeft size={16}/> Back to marketplace</button>
          <p className="text-sm font-bold uppercase tracking-widest text-green-700">Your collection</p>
          <h1 className="mt-2 flex items-center gap-3 text-3xl font-extrabold text-green-950"><Heart className="text-rose-600" /> Saved produce</h1>
          <p className="mt-2 text-slate-600">Keep interesting produce listings in one place and check their availability before ordering.</p>
        </div>
        <button type="button" onClick={loadSaved} disabled={loading} className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold hover:bg-slate-50 disabled:opacity-60"><RefreshCw size={15}/> Refresh</button>
      </div>

      {error && <div role="alert" className="mb-5 flex items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}<button type="button" onClick={loadSaved} className="font-bold">Retry</button></div>}
      {loading ? <p className="py-16 text-center text-slate-500">Loading your saved produce…</p> :
        items.length === 0 ? <div className="rounded-2xl border border-dashed border-green-200 bg-white px-6 py-16 text-center"><Leaf className="mx-auto text-green-600" size={36}/><h2 className="mt-4 text-xl font-bold text-green-950">Your saved list is empty</h2><p className="mt-2 text-slate-600">Save produce from the marketplace and it will appear here.</p><button type="button" onClick={onBrowse} className="mt-6 rounded-xl bg-green-700 px-5 py-3 font-bold text-white hover:bg-green-800">Explore marketplace</button></div> :
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {items.filter((entry) => entry.product).map((entry) => {
            const product = entry.product;
            const available = product.isAvailable;
            return <article key={entry._id} className="overflow-hidden rounded-2xl border border-green-100 bg-white shadow-sm">
              <div className="aspect-[4/3] bg-green-50"><img src={product.images?.[0]?.url} alt={product.title} loading="lazy" className="h-full w-full object-cover"/></div>
              <div className="p-5">
                <div className="flex items-start justify-between gap-3"><h2 className="font-bold text-slate-900">{product.title}</h2><span className="rounded-full bg-green-50 px-2.5 py-1 text-xs font-semibold text-green-800">{product.category}</span></div>
                <p className="mt-2 text-sm text-slate-500">{product.district} · {product.stockQuantity} {product.unit} available</p>
                <p className="mt-3 text-xl font-extrabold text-green-800">Rs. {Number(product.retailPrice).toLocaleString("en-LK")} <span className="text-sm font-medium text-slate-500">/ {product.unit}</span></p>
                <p className={`mt-3 text-sm font-semibold ${available ? "text-green-700" : "text-amber-700"}`}>{available ? "Currently available" : "No longer available — saved for reference"}</p>
                <div className="mt-4 rounded-xl border border-slate-100 bg-slate-50 p-3">
                  <p className="mb-2 flex items-center gap-2 text-sm font-bold text-slate-800"><BellRing size={15}/> Alert preferences</p>
                  <label className="flex items-center justify-between gap-3 py-1.5 text-sm text-slate-700"><span>Notify me when price drops</span><input type="checkbox" checked={entry.alerts?.price ?? true} disabled={updatingAlertsId === product._id} onChange={(event) => handleAlertChange(entry, "price", event.target.checked)} className="h-4 w-4 accent-green-700"/></label>
                  <label className="flex items-center justify-between gap-3 py-1.5 text-sm text-slate-700"><span>Notify me when back in stock</span><input type="checkbox" checked={entry.alerts?.stock ?? true} disabled={updatingAlertsId === product._id} onChange={(event) => handleAlertChange(entry, "stock", event.target.checked)} className="h-4 w-4 accent-green-700"/></label>
                </div>
                <div className="mt-5 flex gap-2">
                  <button type="button" onClick={onBrowse} className="flex-1 rounded-lg bg-green-700 px-3 py-2.5 text-sm font-bold text-white hover:bg-green-800">Browse marketplace</button>
                  <button type="button" onClick={() => handleRemove(product._id)} disabled={removingId === product._id} aria-label={`Remove ${product.title} from saved produce`} className="inline-flex items-center justify-center rounded-lg border border-rose-200 px-3 text-rose-700 hover:bg-rose-50 disabled:opacity-50"><Trash2 size={17}/></button>
                </div>
              </div>
            </article>;
          })}
        </div>
      }
    </section>
  );
}
