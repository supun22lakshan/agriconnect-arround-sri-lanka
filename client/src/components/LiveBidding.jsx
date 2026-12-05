import { useCallback, useEffect, useState } from "react";
import { Gavel, RefreshCw, Clock3, Trophy, PlusCircle, XCircle } from "lucide-react";
import { cancelBidLot, createBidLot, fetchBidLots, placeBid } from "../services/bidService.js";
import { fetchMyProducts } from "../services/productService.js";

function localDateTime(daysAhead = 0) {
  const date = new Date(Date.now() + daysAhead * 60 * 60 * 1000);
  date.setMinutes(date.getMinutes() - date.getTimezoneOffset());
  return date.toISOString().slice(0, 16);
}

function money(value) {
  return Number(value || 0).toLocaleString("en-LK", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export default function LiveBidding({ user }) {
  const [lots, setLots] = useState([]);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busyId, setBusyId] = useState("");
  const [bidDrafts, setBidDrafts] = useState({});
  const [form, setForm] = useState({ productId: "", title: "", startingPrice: "", minimumIncrement: "10", startsAt: localDateTime(1), endsAt: localDateTime(25) });

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const result = await fetchBidLots();
      setLots(result.lots || []);
    } catch (requestError) {
      setError(requestError.message || "Could not load auctions.");
    } finally {
      setLoading(false);
    }
  }, []);

  const loadProducts = useCallback(async () => {
    if (user?.role !== "farmer") return;
    try {
      const result = await fetchMyProducts({ status: "available" });
      setProducts((result.products || []).filter((product) => product.status === "available" && product.stockQuantity > 0));
    } catch (requestError) {
      setError(requestError.message || "Could not load your available produce.");
    }
  }, [user?.role]);

  useEffect(() => { load(); loadProducts(); }, [load, loadProducts]);

  async function submitAuction(event) {
    event.preventDefault();
    setError("");
    setNotice("");
    setBusyId("create");
    try {
      await createBidLot({
        ...form,
        startingPrice: Number(form.startingPrice),
        minimumIncrement: Number(form.minimumIncrement),
        startsAt: new Date(form.startsAt).toISOString(),
        endsAt: new Date(form.endsAt).toISOString(),
      });
      setNotice("Auction created. It will accept bids when its start time arrives.");
      setForm((current) => ({ ...current, productId: "", title: "", startingPrice: "" }));
      await load();
    } catch (requestError) {
      setError(requestError.message || "Could not create the auction.");
    } finally {
      setBusyId("");
    }
  }

  async function submitBid(event, lot) {
    event.preventDefault();
    setError("");
    setNotice("");
    setBusyId(lot._id);
    try {
      await placeBid(lot._id, Number(bidDrafts[lot._id]));
      setBidDrafts((current) => ({ ...current, [lot._id]: "" }));
      setNotice("Your bid was accepted.");
      await load();
    } catch (requestError) {
      setError(requestError.message || "Could not place your bid. Refresh and check the latest price.");
      await load();
    } finally {
      setBusyId("");
    }
  }

  async function handleCancel(lot) {
    setError("");
    setNotice("");
    setBusyId(lot._id);
    try {
      await cancelBidLot(lot._id);
      setNotice("Auction cancelled.");
      await load();
    } catch (requestError) {
      setError(requestError.message || "This auction can no longer be cancelled.");
    } finally {
      setBusyId("");
    }
  }

  return (
    <section id="live-bidding" className="mx-auto max-w-7xl px-5 py-14">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div><p className="flex items-center gap-2 text-sm font-bold uppercase tracking-widest text-amber-700"><Gavel size={16}/> Farmer-to-buyer auctions</p><h2 className="mt-2 text-3xl font-extrabold text-green-950">Live produce bidding</h2><p className="mt-2 max-w-2xl text-slate-600">Transparent timed auctions for listed produce. Every bid is checked against the latest server-side price.</p></div>
        <button type="button" onClick={load} disabled={loading} className="inline-flex items-center gap-2 rounded-lg border border-green-200 bg-white px-4 py-2.5 text-sm font-semibold text-green-800 disabled:opacity-60"><RefreshCw size={15}/> Refresh auctions</button>
      </div>

      {error && <p role="alert" className="mt-5 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      {notice && <p role="status" className="mt-5 rounded-xl border border-green-200 bg-green-50 p-3 text-sm text-green-800">{notice}</p>}

      {user?.role === "farmer" && <form onSubmit={submitAuction} className="mt-8 rounded-2xl border border-green-100 bg-white p-5 shadow-sm">
        <div className="mb-4 flex items-center gap-2"><PlusCircle className="text-green-700"/><h3 className="text-lg font-bold text-green-950">Create an auction</h3></div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <label className="text-sm font-semibold text-slate-700 sm:col-span-2">Your available produce
            <select required value={form.productId} onChange={(event) => { const selected = products.find((item) => item._id === event.target.value); setForm((current) => ({ ...current, productId: event.target.value, title: selected ? selected.title : current.title, startingPrice: selected ? String(selected.retailPrice) : current.startingPrice })); }} className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5">
              <option value="">Select a listing</option>{products.map((product) => <option key={product._id} value={product._id}>{product.title} · {product.stockQuantity} {product.unit}</option>)}
            </select>
          </label>
          <label className="text-sm font-semibold text-slate-700">Auction title
            <input required maxLength={120} value={form.title} onChange={(event) => setForm((current) => ({ ...current, title: event.target.value }))} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2.5" placeholder="e.g. Fresh harvest batch"/>
          </label>
          <label className="text-sm font-semibold text-slate-700">Starting price (Rs.)
            <input required type="number" min="0.01" step="0.01" value={form.startingPrice} onChange={(event) => setForm((current) => ({ ...current, startingPrice: event.target.value }))} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2.5"/>
          </label>
          <label className="text-sm font-semibold text-slate-700">Minimum bid increase (Rs.)
            <input required type="number" min="0.01" step="0.01" value={form.minimumIncrement} onChange={(event) => setForm((current) => ({ ...current, minimumIncrement: event.target.value }))} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2.5"/>
          </label>
          <label className="text-sm font-semibold text-slate-700">Starts at
            <input required type="datetime-local" min={localDateTime(0)} value={form.startsAt} onChange={(event) => setForm((current) => ({ ...current, startsAt: event.target.value }))} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2.5"/>
          </label>
          <label className="text-sm font-semibold text-slate-700">Ends at
            <input required type="datetime-local" min={form.startsAt || localDateTime(0)} value={form.endsAt} onChange={(event) => setForm((current) => ({ ...current, endsAt: event.target.value }))} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2.5"/>
          </label>
        </div>
        <p className="mt-3 text-xs text-slate-500">Auctions can run for up to 14 days. The product freshness date must be later than the auction end. Listings are not automatically sold or charged when an auction ends.</p>
        <button type="submit" disabled={busyId === "create" || products.length === 0} className="mt-5 inline-flex items-center gap-2 rounded-lg bg-green-700 px-5 py-3 text-sm font-bold text-white hover:bg-green-800 disabled:opacity-60">{busyId === "create" ? "Creating…" : "Create auction"}</button>
      </form>}

      {loading ? <p className="py-12 text-center text-slate-500">Loading auctions…</p> : lots.length === 0 ? <div className="mt-8 rounded-2xl border border-dashed border-green-200 bg-white p-12 text-center"><Gavel className="mx-auto text-green-600" size={34}/><p className="mt-3 font-bold text-green-950">No auctions available yet</p><p className="mt-1 text-sm text-slate-500">Verified farmers can create an auction from their available produce.</p></div> : <div className="mt-8 grid gap-5 md:grid-cols-2 xl:grid-cols-3">
        {lots.map((lot) => {
          const isOwner = user?.role === "farmer" && String(lot.farmer?._id) === String(user.id);
          const isLive = lot.status === "live" && new Date(lot.startsAt) <= new Date() && new Date(lot.endsAt) > new Date();
          const minimum = Number(lot.currentPrice) + Number(lot.minimumIncrement);
          return <article key={lot._id} className="overflow-hidden rounded-2xl border border-green-100 bg-white shadow-sm">
            {lot.product?.images?.[0]?.url && <img src={lot.product.images[0].url} alt={lot.title} className="h-44 w-full object-cover" loading="lazy"/>}
            <div className="p-5">
              <div className="flex items-start justify-between gap-2"><h3 className="font-bold text-green-950">{lot.title}</h3><span className={`rounded-full px-2.5 py-1 text-xs font-bold capitalize ${isLive ? "bg-green-100 text-green-800" : lot.status === "scheduled" ? "bg-amber-100 text-amber-800" : "bg-slate-100 text-slate-600"}`}>{isLive ? "Live" : lot.status}</span></div>
              <p className="mt-1 text-sm text-slate-500">{lot.farmer?.name || "Verified farmer"} · {lot.product?.district || lot.farmer?.farm?.district || ""}</p>
              <div className="mt-4 flex items-end justify-between gap-3"><div><p className="text-xs text-slate-500">Current highest bid</p><p className="text-2xl font-extrabold text-green-800">Rs. {money(lot.currentPrice)}</p></div><div className="text-right text-xs text-slate-500"><p>{lot.bids?.length || 0} bids</p><p>Start Rs. {money(lot.startingPrice)}</p></div></div>
              <div className="mt-3 space-y-1 text-xs text-slate-500"><p className="flex items-center gap-1"><Clock3 size={13}/> Starts: {new Date(lot.startsAt).toLocaleString()}</p><p>Ends: {new Date(lot.endsAt).toLocaleString()}</p><p>Minimum next bid: Rs. {money(minimum)}</p></div>
              {lot.status === "ended" && <p className="mt-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-900"><Trophy size={15} className="mr-1 inline"/> {lot.highestBidder?.name ? `Highest bidder: ${lot.highestBidder.name}` : "No bids were placed."} · Final bid Rs. {money(lot.currentPrice)}</p>}
              {isLive && user?.role === "customer" && <form onSubmit={(event) => submitBid(event, lot)} className="mt-4 flex gap-2"><input aria-label="Your bid amount" required type="number" min={minimum.toFixed(2)} step="0.01" value={bidDrafts[lot._id] || ""} onChange={(event) => setBidDrafts((current) => ({ ...current, [lot._id]: event.target.value }))} placeholder={`At least Rs. ${money(minimum)}`} className="min-w-0 flex-1 rounded-lg border border-slate-200 px-3 py-2 text-sm"/><button type="submit" disabled={busyId === lot._id} className="rounded-lg bg-green-700 px-3 py-2 text-sm font-bold text-white disabled:opacity-60">{busyId === lot._id ? "…" : "Bid"}</button></form>}
              {isOwner && ["live", "scheduled"].includes(lot.status) && <button type="button" disabled={busyId === lot._id || (lot.bids?.length || 0) > 0} onClick={() => handleCancel(lot)} className="mt-4 inline-flex items-center gap-2 rounded-lg border border-red-200 px-3 py-2 text-sm font-semibold text-red-700 disabled:opacity-50"><XCircle size={15}/> Cancel no-bid auction</button>}
              {user?.role === "customer" && lot.highestBidder?._id === user.id && isLive && <p className="mt-3 text-xs font-semibold text-green-700">You currently hold the highest bid.</p>}
            </div>
          </article>;
        })}
      </div>}
      <p className="mt-6 rounded-xl bg-amber-50 p-4 text-xs leading-5 text-amber-900">Auction bids are recorded offers, not completed purchases. This version does not reserve stock, collect payments, guarantee delivery, or automatically create an order for the winner. Buyers and farmers must confirm any sale separately through the platform’s order process.</p>
    </section>
  );
}
