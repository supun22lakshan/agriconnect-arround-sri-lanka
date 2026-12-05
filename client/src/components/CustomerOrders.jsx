import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, ClipboardList, LoaderCircle, PackageCheck, RefreshCw, ShoppingBag } from "lucide-react";
import { createOrder, fetchMyOrders, updateOrderStatus } from "../services/orderService.js";
import { createReview, fetchMyReviews } from "../services/reviewService.js";

const statusLabels = {
  pending: "Pending", confirmed: "Confirmed", ready_for_pickup: "Ready for pickup",
  in_transit: "In transit", completed: "Completed", cancelled: "Cancelled",
};

function money(value) {
  return Number(value || 0).toLocaleString("en-LK", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export default function CustomerOrders({ user, product, onBack, onOrderPlaced }) {
  const [orders, setOrders] = useState([]);
  const [loadingOrders, setLoadingOrders] = useState(true);
  const [quantity, setQuantity] = useState(product?.wholesaleMinimumQuantity || 1);
  const [fulfillment, setFulfillment] = useState("farm_pickup");
  const [pickupNote, setPickupNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [busyOrder, setBusyOrder] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [reviewedOrders, setReviewedOrders] = useState([]);
  const [reviewDrafts, setReviewDrafts] = useState({});
  const [reviewBusy, setReviewBusy] = useState("");
  const orderStatusRef = useRef(new Map());
  const pollingRef = useRef(false);

  const wholesale = user?.customerType === "wholesale";
  const unitPrice = Number(wholesale ? product?.wholesalePrice : product?.retailPrice);
  const minimum = wholesale ? Number(product?.wholesaleMinimumQuantity || 1) : 0.001;
  const total = useMemo(() => Number(quantity) * unitPrice, [quantity, unitPrice]);

  const loadOrders = useCallback(async () => {
    setLoadingOrders(true);
    try {
      const [result, reviewResult] = await Promise.all([fetchMyOrders(), fetchMyReviews()]);
      setOrders(result.orders || []);
      orderStatusRef.current = new Map((result.orders || []).map((order) => [String(order._id), order.status]));
      setReviewedOrders((reviewResult.reviews || []).map((review) => String(review.order)));
    } catch (requestError) {
      setError(requestError.message || "Could not load your orders.");
    } finally {
      setLoadingOrders(false);
    }
  }, []);

  useEffect(() => { loadOrders(); }, [loadOrders]);

  useEffect(() => {
    const pollOrders = async () => {
      if (pollingRef.current) return;
      pollingRef.current = true;
      try {
        const result = await fetchMyOrders();
        const nextOrders = result.orders || [];
        const previous = orderStatusRef.current;
        const changed = nextOrders.find((order) => previous.has(String(order._id)) && previous.get(String(order._id)) !== order.status);
        orderStatusRef.current = new Map(nextOrders.map((order) => [String(order._id), order.status]));
        setOrders(nextOrders);
        if (changed) setNotice(`Order update: ${statusLabels[changed.status] || changed.status} · ${changed.items?.map((item) => item.titleSnapshot).join(", ") || "Your order"}`);
      } catch { /* Keep the last known orders visible when the network is unavailable. */ }
      finally { pollingRef.current = false; }
    };
    const timer = window.setInterval(pollOrders, 30000);
    return () => window.clearInterval(timer);
  }, []);

  async function submitOrder(event) {
    event.preventDefault();
    setError("");
    setNotice("");
    if (!product?._id) return;
    if (!Number.isFinite(Number(quantity)) || Number(quantity) < minimum || Number(quantity) > Number(product.stockQuantity)) {
      setError(`Enter a quantity from ${minimum} to ${product.stockQuantity} ${product.unit}.`);
      return;
    }
    setBusy(true);
    try {
      const result = await createOrder({
        productId: product._id,
        quantity: Number(quantity),
        fulfillmentMethod: fulfillment,
        paymentMethod: fulfillment === "delivery" ? "cash_on_delivery" : "farm_pickup",
        pickupNote: pickupNote.trim(),
      });
      setNotice(`Order placed successfully. Order ID: ${result.order?._id || "created"}`);
      await loadOrders();
      onOrderPlaced?.();
    } catch (requestError) {
      setError(requestError.message || "Could not place this order.");
    } finally {
      setBusy(false);
    }
  }

  async function submitReview(event, orderId) {
    event.preventDefault();
    const draft = reviewDrafts[orderId] || { rating: 5, comment: "" };
    setError("");
    setNotice("");
    setReviewBusy(orderId);
    try {
      await createReview({ orderId, rating: Number(draft.rating), comment: draft.comment || "" });
      setReviewedOrders((current) => [...current, String(orderId)]);
      setNotice("Thank you. Your verified-order review has been submitted.");
    } catch (requestError) {
      setError(requestError.message || "Could not submit your review.");
    } finally {
      setReviewBusy("");
    }
  }

  async function changeStatus(orderId, status) {
    setError("");
    setNotice("");
    setBusyOrder(orderId);
    try {
      await updateOrderStatus(orderId, status);
      setNotice(status === "cancelled" ? "Order cancelled and eligible stock returned." : "Order marked as completed.");
      await loadOrders();
    } catch (requestError) {
      setError(requestError.message || "Could not update this order.");
    } finally {
      setBusyOrder("");
    }
  }

  return (
    <main className="min-h-screen bg-gradient-to-br from-green-50 via-white to-amber-50 px-5 py-10">
      <div className="mx-auto max-w-5xl">
        <button type="button" onClick={onBack} className="mb-5 inline-flex items-center gap-2 text-sm font-semibold text-green-800 hover:text-green-950"><ArrowLeft size={16}/> Back to marketplace</button>
        <div className="mb-8 flex items-center gap-3"><div className="rounded-2xl bg-green-100 p-3 text-green-800"><ShoppingBag size={25}/></div><div><p className="text-sm font-bold uppercase tracking-widest text-green-700">Buyer workspace</p><h1 className="text-3xl font-extrabold text-green-950">Checkout & my orders</h1></div></div>

        {error && <p role="alert" className="mb-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</p>}
        {notice && <p role="status" className="mb-4 rounded-xl border border-green-200 bg-green-50 p-3 text-sm text-green-800">{notice}</p>}

        {product && <section className="mb-10 rounded-3xl border border-green-100 bg-white p-5 shadow-sm sm:p-7">
          <div className="mb-5"><p className="text-sm font-bold uppercase tracking-widest text-green-700">Place an order</p><h2 className="mt-1 text-2xl font-extrabold text-green-950">{product.title}</h2><p className="mt-1 text-sm text-slate-500">{product.district} · {product.stockQuantity} {product.unit} available · {wholesale ? "Wholesale buyer price" : "Retail buyer price"}</p></div>
          <form onSubmit={submitOrder} className="grid gap-5 md:grid-cols-2">
            <label className="text-sm font-semibold text-slate-700">Quantity ({product.unit})
              <input type="number" min={minimum} max={product.stockQuantity} step="any" required value={quantity} onChange={e=>setQuantity(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-3 outline-none focus:border-green-600"/>
              <span className="mt-1 block text-xs font-normal text-slate-500">{wholesale ? `Wholesale minimum: ${minimum} ${product.unit}` : "Retail quantity"} </span>
            </label>
            <label className="text-sm font-semibold text-slate-700">Fulfilment
              <select value={fulfillment} onChange={e=>setFulfillment(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-3"><option value="farm_pickup">Collect from farm (pay at pickup)</option><option value="delivery">Delivery (cash on delivery)</option></select>
            </label>
            <label className="text-sm font-semibold text-slate-700 md:col-span-2">Note for the farmer (optional)
              <textarea rows={2} maxLength={500} value={pickupNote} onChange={e=>setPickupNote(e.target.value)} placeholder="Add collection or delivery coordination details" className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-3 outline-none focus:border-green-600"/>
            </label>
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-green-50 p-4 md:col-span-2">
              <div><p className="text-sm text-green-800">Estimated total</p><p className="text-2xl font-extrabold text-green-950">Rs. {money(total)}</p><p className="text-xs text-slate-500">Rs. {money(unitPrice)} / {product.unit} · Final stock is checked securely when placing the order.</p></div>
              <button type="submit" disabled={busy || !Number.isFinite(total) || Number(quantity) <= 0} className="inline-flex items-center gap-2 rounded-xl bg-green-700 px-5 py-3 font-bold text-white hover:bg-green-800 disabled:opacity-60">{busy && <LoaderCircle size={17} className="animate-spin"/>} {busy ? "Placing order…" : "Place order"}</button>
            </div>
          </form>
          <p className="mt-3 text-xs text-slate-500">This checkout creates one order for this product. Online card payments are not enabled; delivery uses cash on delivery.</p>
        </section>}

        <section className="rounded-3xl border border-green-100 bg-white shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-green-100 px-5 py-4"><div className="flex items-center gap-2"><ClipboardList className="text-green-700"/><h2 className="text-xl font-extrabold text-green-950">Your recent orders</h2></div><button type="button" onClick={loadOrders} disabled={loadingOrders} className="inline-flex items-center gap-2 rounded-lg border border-green-200 px-3 py-2 text-sm font-semibold text-green-800"><RefreshCw size={15}/> Refresh</button></div>
          {loadingOrders ? <p className="p-8 text-center text-slate-500">Loading orders…</p> : orders.length === 0 ? <div className="p-10 text-center"><PackageCheck className="mx-auto text-green-600" size={32}/><p className="mt-3 font-semibold text-green-950">No orders yet</p><p className="mt-1 text-sm text-slate-500">Orders you place will appear here.</p></div> : <div className="divide-y divide-slate-100">{orders.map(order => <article key={order._id} className="p-5">
            <div className="flex flex-wrap items-start justify-between gap-3"><div><p className="font-bold text-slate-900">{order.items?.map(item=>item.titleSnapshot).join(", ")}</p><p className="mt-1 text-xs text-slate-500">Order {order._id} · {new Date(order.createdAt).toLocaleString()}</p></div><span className="rounded-full bg-amber-50 px-3 py-1 text-xs font-bold capitalize text-amber-800">{statusLabels[order.status] || order.status}</span></div>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-3"><p className="text-sm text-slate-600">{order.items?.map(item=>`${item.quantity} ${item.unit}`).join(", ")} · <strong className="text-slate-900">Rs. {money(order.totalAmount)}</strong> · {order.fulfillmentMethod === "delivery" ? "Cash on delivery" : "Farm pickup"}</p><div className="flex gap-2">{order.status === "pending" && <button type="button" disabled={busyOrder===order._id} onClick={()=>changeStatus(order._id,"cancelled")} className="rounded-lg border border-red-200 px-3 py-2 text-xs font-bold text-red-700 hover:bg-red-50 disabled:opacity-60">{busyOrder===order._id?"Updating…":"Cancel order"}</button>}{["ready_for_pickup","in_transit"].includes(order.status) && <button type="button" disabled={busyOrder===order._id} onClick={()=>changeStatus(order._id,"completed")} className="rounded-lg bg-green-700 px-3 py-2 text-xs font-bold text-white hover:bg-green-800 disabled:opacity-60">{busyOrder===order._id?"Updating…":"Confirm received"}</button>}</div></div>
            {order.fulfillmentMethod === "delivery" && order.deliveryDetails?.updatedAt && <div className="mt-4 rounded-xl border border-blue-100 bg-blue-50/60 p-4"><h3 className="font-bold text-blue-950">Delivery information</h3><dl className="mt-2 grid gap-2 text-sm sm:grid-cols-2">
              {order.deliveryDetails.providerName && <div><dt className="text-xs text-slate-500">Provider</dt><dd className="font-semibold text-slate-800">{order.deliveryDetails.providerName}</dd></div>}
              {order.deliveryDetails.contact && <div><dt className="text-xs text-slate-500">Contact</dt><dd className="font-semibold text-slate-800">{order.deliveryDetails.contact}</dd></div>}
              {order.deliveryDetails.trackingReference && <div><dt className="text-xs text-slate-500">Tracking reference</dt><dd className="font-semibold text-slate-800">{order.deliveryDetails.trackingReference}</dd></div>}
              {order.deliveryDetails.estimatedDeliveryAt && <div><dt className="text-xs text-slate-500">Estimated delivery</dt><dd className="font-semibold text-slate-800">{new Date(order.deliveryDetails.estimatedDeliveryAt).toLocaleString()}</dd></div>}
            </dl>{order.deliveryDetails.note && <p className="mt-2 text-sm text-slate-700">{order.deliveryDetails.note}</p>}<p className="mt-2 text-xs text-slate-500">Updated {new Date(order.deliveryDetails.updatedAt).toLocaleString()}</p></div>}
            {Array.isArray(order.statusHistory) && order.statusHistory.length > 0 && <div className="mt-4 rounded-xl border border-slate-100 bg-slate-50 p-3"><p className="text-xs font-bold uppercase tracking-wide text-slate-500">Order activity</p><ol className="mt-2 space-y-2">{order.statusHistory.map((event, index) => <li key={`${event.status}-${event.changedAt}-${index}`} className="flex items-start justify-between gap-3 text-xs"><span className="font-semibold text-slate-700">{statusLabels[event.status] || event.status} <span className="font-normal text-slate-500">· {event.note || event.actorRole}</span></span><time className="shrink-0 text-slate-400">{event.changedAt ? new Date(event.changedAt).toLocaleString() : ""}</time></li>)}</ol></div>}
            {order.status === "completed" && (reviewedOrders.includes(String(order._id)) ? <p className="mt-4 text-sm font-semibold text-green-700">Review submitted — thank you for your feedback.</p> : <form onSubmit={(event) => submitReview(event, order._id)} className="mt-4 grid gap-3 rounded-xl border border-green-100 bg-green-50/60 p-4 sm:grid-cols-[150px_1fr_auto] sm:items-end">
              <label className="text-xs font-bold text-slate-600">Your rating
                <select value={reviewDrafts[order._id]?.rating || 5} onChange={(event) => setReviewDrafts((current) => ({ ...current, [order._id]: { rating: event.target.value, comment: current[order._id]?.comment || "" } }))} className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm">
                  <option value="5">5 — Excellent</option><option value="4">4 — Good</option><option value="3">3 — Average</option><option value="2">2 — Poor</option><option value="1">1 — Very poor</option>
                </select>
              </label>
              <label className="text-xs font-bold text-slate-600">Comment (optional)
                <input maxLength={1000} value={reviewDrafts[order._id]?.comment || ""} onChange={(event) => setReviewDrafts((current) => ({ ...current, [order._id]: { rating: current[order._id]?.rating || 5, comment: event.target.value } }))} placeholder="Share a helpful comment about this order" className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"/>
              </label>
              <button type="submit" disabled={reviewBusy === order._id} className="rounded-lg bg-green-700 px-4 py-2.5 text-sm font-bold text-white hover:bg-green-800 disabled:opacity-60">{reviewBusy === order._id ? "Submitting…" : "Rate farmer"}</button>
            </form>)}
          </article>)}</div>}
        </section>
      </div>
    </main>
  );
}
