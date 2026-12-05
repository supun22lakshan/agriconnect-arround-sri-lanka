import { useCallback, useEffect, useRef, useState } from "react";
import { BarChart3, CheckCircle2, Clock3, EyeOff, Leaf, PackageCheck, RefreshCw, Sprout, Truck, Wallet, XCircle } from "lucide-react";
import { fetchFarmerOrders, fetchFarmerSalesSummary, updateDeliveryDetails, updateOrderStatus } from "../services/orderService.js";
import { fetchMyProducts, hideProduct, updateProductInventory } from "../services/productService.js";
import { fetchFarmerReviews } from "../services/reviewService.js";

function ShoppingCartIcon() { return <span aria-hidden="true" className="text-green-700">🛒</span>; }

function Metric({ label, value, icon: Icon }) {
  return (
    <div className="rounded-2xl border border-green-100 bg-white p-5 shadow-sm">
      <div className="flex items-center justify-between text-sm font-medium text-slate-500">
        {label}<Icon size={19} className="text-green-700" aria-hidden="true" />
      </div>
      <p className="mt-3 text-3xl font-extrabold text-green-950">{value ?? 0}</p>
    </div>
  );
}

export default function FarmerDashboard({ user }) {
  const [data, setData] = useState({ products: [], summary: {} });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState("");
  const [inventoryDrafts, setInventoryDrafts] = useState({});
  const [busyInventoryId, setBusyInventoryId] = useState("");
  const [orders, setOrders] = useState([]);
  const [ordersLoading, setOrdersLoading] = useState(true);
  const [orderError, setOrderError] = useState("");
  const [orderNotice, setOrderNotice] = useState("");
  const [busyOrderId, setBusyOrderId] = useState("");
  const [deliveryDrafts, setDeliveryDrafts] = useState({});
  const [sales, setSales] = useState({ totalOrders: 0, activeOrders: 0, completedOrders: 0, cancelledOrders: 0, orderValue: 0, completedOrderValue: 0, paidRevenue: 0, pendingPaymentValue: 0 });
  const [monthlySales, setMonthlySales] = useState([]);
  const [salesLoading, setSalesLoading] = useState(true);
  const [salesError, setSalesError] = useState("");
  const [reviewData, setReviewData] = useState({ summary: { averageRating: 0, reviewCount: 0 }, reviews: [] });
  const [reviewsLoading, setReviewsLoading] = useState(true);
  const [reviewsError, setReviewsError] = useState("");
  const orderStatusRef = useRef(new Map());
  const orderPollingRef = useRef(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const result = await fetchMyProducts();
      setData({ products: result.products || [], summary: result.summary || {} });
    } catch (requestError) {
      setError(requestError.message || "Could not load your listings.");
    } finally {
      setLoading(false);
    }
  }, []);

  const loadOrders = useCallback(async () => {
    setOrdersLoading(true);
    setOrderError("");
    try {
      const result = await fetchFarmerOrders();
      setOrders(result.orders || []);
      orderStatusRef.current = new Map((result.orders || []).map((order) => [String(order._id), order.status]));
    } catch (requestError) {
      setOrderError(requestError.message || "Could not load incoming orders.");
    } finally {
      setOrdersLoading(false);
    }
  }, []);

  const loadSales = useCallback(async () => {
    setSalesLoading(true);
    setSalesError("");
    try {
      const result = await fetchFarmerSalesSummary();
      setSales(result.summary || {});
      setMonthlySales(result.monthly || []);
    } catch (requestError) {
      setSalesError(requestError.message || "Could not load sales summary.");
    } finally {
      setSalesLoading(false);
    }
  }, []);

  const loadReviews = useCallback(async () => {
    if (!user?.id) return;
    setReviewsLoading(true);
    setReviewsError("");
    try {
      const result = await fetchFarmerReviews(user.id);
      setReviewData({ summary: result.summary || { averageRating: 0, reviewCount: 0 }, reviews: result.reviews || [] });
    } catch (requestError) {
      setReviewsError(requestError.message || "Could not load farmer reviews.");
    } finally {
      setReviewsLoading(false);
    }
  }, [user?.id]);

  useEffect(() => { load(); loadOrders(); loadSales(); loadReviews(); }, [load, loadOrders, loadSales, loadReviews]);

  useEffect(() => {
    const pollOrders = async () => {
      if (orderPollingRef.current) return;
      orderPollingRef.current = true;
      try {
        const result = await fetchFarmerOrders();
        const nextOrders = result.orders || [];
        const previous = orderStatusRef.current;
        const changed = nextOrders.find((order) => previous.has(String(order._id)) && previous.get(String(order._id)) !== order.status);
        orderStatusRef.current = new Map(nextOrders.map((order) => [String(order._id), order.status]));
        setOrders(nextOrders);
        if (changed) setOrderNotice(`Order update: ${changed.items?.map((item) => item.titleSnapshot).join(", ") || "Customer order"} is now ${changed.status.replaceAll("_", " ")}.`);
      } catch { /* Keep the last known orders visible when the network is unavailable. */ }
      finally { orderPollingRef.current = false; }
    };
    const timer = window.setInterval(pollOrders, 30000);
    return () => window.clearInterval(timer);
  }, []);

  async function handleDeliveryUpdate(event, orderId) {
    event.preventDefault();
    const draft = deliveryDrafts[orderId] || {};
    setBusyOrderId(orderId); setOrderError(""); setOrderNotice("");
    try {
      await updateDeliveryDetails(orderId, { providerName: draft.providerName || "", contact: draft.contact || "", trackingReference: draft.trackingReference || "", estimatedDeliveryAt: draft.estimatedDeliveryAt || null, note: draft.note || "" });
      setOrderNotice("Delivery details saved and shared with the buyer.");
      await loadOrders();
    } catch (requestError) { setOrderError(requestError.message || "Could not save delivery details."); }
    finally { setBusyOrderId(""); }
  }

  async function handleOrderStatus(orderId, status) {
    setBusyOrderId(orderId);
    setOrderError("");
    setOrderNotice("");
    try {
      await updateOrderStatus(orderId, status);
      setOrderNotice(status === "cancelled" ? "Order cancelled. Eligible stock has been returned." : status === "confirmed" ? "Order confirmed." : status === "ready_for_pickup" ? "Order marked ready for farm pickup." : "Order marked as dispatched.");
      await Promise.all([loadOrders(), load(), loadSales()]);
    } catch (requestError) {
      setOrderError(requestError.message || "Could not update this order.");
    } finally {
      setBusyOrderId("");
    }
  }

  async function handleInventoryUpdate(event, product) {
    event.preventDefault();
    const draft = inventoryDrafts[product._id] || {};
    const stockQuantity = Number(draft.stockQuantity ?? product.stockQuantity);
    const lowStockThreshold = Number(draft.lowStockThreshold ?? product.lowStockThreshold ?? 5);
    setBusyInventoryId(product._id);
    setError("");
    try {
      await updateProductInventory(product._id, {
        stockQuantity,
        lowStockThreshold,
        reason: draft.reason || "correction",
        note: draft.note || "",
      });
      setOrderNotice("Inventory updated. Stock history has been recorded.");
      await load();
    } catch (requestError) {
      setError(requestError.message || "Could not update product inventory.");
    } finally {
      setBusyInventoryId("");
    }
  }

  async function handleHide(productId) {
    if (!window.confirm("Hide this listing from the public marketplace?")) return;
    setBusyId(productId);
    setError("");
    try {
      await hideProduct(productId);
      await load();
    } catch (requestError) {
      setError(requestError.message || "Could not hide this listing.");
    } finally {
      setBusyId("");
    }
  }

  return (
    <main className="min-h-screen bg-gradient-to-br from-green-50 via-white to-amber-50 px-5 py-10">
      <div className="mx-auto max-w-7xl">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="flex items-center gap-2 text-sm font-bold uppercase tracking-widest text-green-700"><Sprout size={16} /> Farmer workspace</p>
            <h1 className="mt-2 text-3xl font-extrabold text-green-950 sm:text-4xl">My produce listings</h1>
            <p className="mt-2 text-slate-600">Monitor your stock and manage the products shown to buyers.</p>
          </div>
          <button type="button" onClick={load} disabled={loading} className="inline-flex items-center gap-2 rounded-xl border border-green-200 bg-white px-4 py-3 font-semibold text-green-900 hover:bg-green-50 disabled:opacity-60"><RefreshCw size={16} /> Refresh</button>
        </div>

        <section aria-label="Listing summary" className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Metric label="All listings" value={data.summary.total} icon={Leaf} />
          <Metric label="Available now" value={data.summary.available} icon={PackageCheck} />
          <Metric label="Low-stock listings" value={data.summary.lowStock} icon={PackageCheck} />\n          <Metric label="Hidden listings" value={data.summary.hidden} icon={EyeOff} />
          <Metric label="Expired listings" value={data.summary.expired} icon={RefreshCw} />
        </section>

        <section className="mt-8">
          <div className="mb-4 flex items-end justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-widest text-green-700">Business insights</p><h2 className="mt-1 text-2xl font-extrabold text-green-950">Sales & revenue overview</h2><p className="mt-1 text-sm text-slate-600">Based on orders linked to your farmer account.</p></div><button type="button" onClick={loadSales} disabled={salesLoading} className="inline-flex items-center gap-2 rounded-lg border border-green-200 bg-white px-3 py-2 text-sm font-semibold text-green-800 disabled:opacity-60"><RefreshCw size={15}/> Refresh analytics</button></div>
          {salesError && <p role="alert" className="mb-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{salesError}</p>}
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <div className="rounded-2xl border border-green-100 bg-white p-5 shadow-sm"><div className="flex items-center justify-between text-sm font-medium text-slate-500">Total orders <ShoppingCartIcon/></div><p className="mt-3 text-3xl font-extrabold text-green-950">{salesLoading?"—":sales.totalOrders ?? 0}</p><p className="mt-1 text-xs text-slate-500">{sales.activeOrders ?? 0} currently active</p></div>
            <div className="rounded-2xl border border-green-100 bg-white p-5 shadow-sm"><div className="flex items-center justify-between text-sm font-medium text-slate-500">Completed orders <CheckCircle2 size={19} className="text-green-700"/></div><p className="mt-3 text-3xl font-extrabold text-green-950">{salesLoading?"—":sales.completedOrders ?? 0}</p><p className="mt-1 text-xs text-slate-500">{sales.cancelledOrders ?? 0} cancelled</p></div>
            <div className="rounded-2xl border border-green-100 bg-white p-5 shadow-sm"><div className="flex items-center justify-between text-sm font-medium text-slate-500">Completed order value <BarChart3 size={19} className="text-green-700"/></div><p className="mt-3 text-2xl font-extrabold text-green-950">Rs. {salesLoading?"—":Number(sales.completedOrderValue || 0).toLocaleString("en-LK",{maximumFractionDigits:2})}</p><p className="mt-1 text-xs text-slate-500">Value of customer-confirmed completed orders</p></div>
            <div className="rounded-2xl border border-green-100 bg-white p-5 shadow-sm"><div className="flex items-center justify-between text-sm font-medium text-slate-500">Payments recorded <Wallet size={19} className="text-green-700"/></div><p className="mt-3 text-2xl font-extrabold text-green-950">Rs. {salesLoading?"—":Number(sales.paidRevenue || 0).toLocaleString("en-LK",{maximumFractionDigits:2})}</p><p className="mt-1 text-xs text-slate-500">Only orders marked as paid</p></div>
          </div>
          <div className="mt-4 grid gap-4 lg:grid-cols-[1.5fr_1fr]">
            <div className="rounded-2xl border border-green-100 bg-white p-5 shadow-sm">
              <div className="flex items-center gap-2"><BarChart3 size={19} className="text-green-700"/><h3 className="font-bold text-green-950">Completed sales · Last 6 months</h3></div>
              {salesLoading ? <p className="py-8 text-center text-sm text-slate-500">Loading sales data…</p> : <div className="mt-5 space-y-4">
                {Array.from({length:6},(_,index)=>{const date=new Date();date.setDate(1);date.setMonth(date.getMonth()-(5-index));const key=`${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,"0")}`;const row=monthlySales.find(entry=>entry.month===key);const max=Math.max(1,...monthlySales.map(entry=>Number(entry.value||0)));return <div key={key} className="grid grid-cols-[76px_1fr_auto] items-center gap-3 text-sm"><span className="text-slate-500">{date.toLocaleDateString("en",{month:"short",year:"2-digit"})}</span><div className="h-3 overflow-hidden rounded-full bg-green-50"><div className="h-full rounded-full bg-green-600" style={{width:`${Math.min(100,Number(row?.value||0)/max*100)}%`}}/></div><strong className="text-xs tabular-nums text-slate-700">Rs. {Number(row?.value||0).toLocaleString("en-LK",{maximumFractionDigits:0})}</strong></div>;})}
              </div>}
              <p className="mt-4 text-xs text-slate-500">Monthly values include completed orders created in each month.</p>
            </div>
            <div className="rounded-2xl border border-green-100 bg-white p-5 shadow-sm">
              <h3 className="font-bold text-green-950">Order value & payments</h3>
              <div className="mt-5 space-y-4">
                <div><p className="text-sm text-slate-500">Non-cancelled order value</p><p className="mt-1 text-xl font-extrabold text-slate-900">Rs. {Number(sales.orderValue||0).toLocaleString("en-LK",{maximumFractionDigits:2})}</p></div>
                <div className="border-t border-slate-100 pt-4"><p className="text-sm text-slate-500">Payment pending</p><p className="mt-1 text-xl font-extrabold text-amber-700">Rs. {Number(sales.pendingPaymentValue||0).toLocaleString("en-LK",{maximumFractionDigits:2})}</p></div>
                <div className="border-t border-slate-100 pt-4"><p className="text-sm text-slate-500">Cancelled orders</p><p className="mt-1 text-xl font-extrabold text-slate-900">{sales.cancelledOrders ?? 0}</p></div>
              </div>
            </div>
          </div>
          <p className="mt-3 text-xs text-slate-500">Note: Order value is not the same as money received. Payments are counted as revenue only when the payment status is recorded as paid. Cash collection is not automatically verified in this version.</p>
        </section>

        <section className="mt-8 rounded-2xl border border-green-100 bg-white p-5 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div><p className="text-xs font-bold uppercase tracking-widest text-green-700">Customer feedback</p><h2 className="mt-1 text-xl font-extrabold text-green-950">Farmer ratings & reviews</h2></div>
            <button type="button" onClick={loadReviews} disabled={reviewsLoading} className="inline-flex items-center gap-2 rounded-lg border border-green-200 px-3 py-2 text-sm font-semibold text-green-800 disabled:opacity-60"><RefreshCw size={15}/> Refresh reviews</button>
          </div>
          {reviewsError && <p role="alert" className="mt-3 rounded-lg bg-red-50 p-3 text-sm text-red-700">{reviewsError}</p>}
          {reviewsLoading ? <p className="py-6 text-sm text-slate-500">Loading customer feedback…</p> : <>
            <div className="mt-4 flex items-end gap-3"><p className="text-4xl font-extrabold text-green-950">{Number(reviewData.summary.averageRating || 0).toFixed(1)}<span className="ml-1 text-xl text-amber-500">★</span></p><p className="pb-1 text-sm text-slate-500">{reviewData.summary.reviewCount || 0} verified order reviews</p></div>
            {reviewData.reviews.length === 0 ? <p className="mt-4 rounded-xl bg-green-50 p-4 text-sm text-slate-600">No customer reviews yet. Reviews will appear after buyers confirm completed orders.</p> : <div className="mt-4 divide-y divide-slate-100">{reviewData.reviews.map((review) => <article key={review._id} className="py-3"><div className="flex items-center justify-between gap-3"><p className="font-semibold text-slate-800">{review.reviewer?.name || "Customer"}</p><p className="font-bold text-amber-600">{review.rating}/5 ★</p></div>{review.comment && <p className="mt-1 text-sm text-slate-600">{review.comment}</p>}<p className="mt-1 text-xs text-slate-400">{new Date(review.createdAt).toLocaleDateString()}</p></article>)}</div>}
          </>}
        </section>

        <section className="mt-8 overflow-hidden rounded-2xl border border-green-100 bg-white shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-green-100 px-5 py-4">
            <div><p className="text-xs font-bold uppercase tracking-widest text-green-700">Sales workspace</p><h2 className="mt-1 text-xl font-extrabold text-green-950">Incoming orders</h2></div>
            <button type="button" onClick={() => { loadOrders(); loadSales(); }} disabled={ordersLoading || salesLoading} className="inline-flex items-center gap-2 rounded-lg border border-green-200 px-3 py-2 text-sm font-semibold text-green-800 disabled:opacity-60"><RefreshCw size={15}/> Refresh orders</button>
          </div>
          {orderError && <p role="alert" className="mx-5 mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{orderError}</p>}
          {orderNotice && <p role="status" className="mx-5 mt-4 rounded-xl border border-green-200 bg-green-50 p-3 text-sm text-green-800">{orderNotice}</p>}
          {ordersLoading ? <p className="p-8 text-center text-slate-500">Loading incoming orders…</p> : orders.length === 0 ? <div className="p-10 text-center"><PackageCheck className="mx-auto text-green-600" size={32}/><p className="mt-3 font-semibold text-green-950">No incoming orders yet</p><p className="mt-1 text-sm text-slate-500">New customer orders for your produce will appear here.</p></div> : <div className="divide-y divide-slate-100">
            {orders.map(order => {
              const statusText = ({pending:"Awaiting confirmation",confirmed:"Confirmed",ready_for_pickup:"Ready for pickup",in_transit:"In transit",completed:"Completed",cancelled:"Cancelled"})[order.status] || order.status;
              const busy = busyOrderId === order._id;
              return <article key={order._id} className="p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div><h3 className="font-bold text-slate-900">{order.items?.map(entry => entry.titleSnapshot).join(", ") || "Produce order"}</h3><p className="mt-1 text-xs text-slate-500">Order {order._id} · {new Date(order.createdAt).toLocaleString()}</p><p className="mt-1 text-sm text-slate-600">Buyer: {order.customer?.name || "Customer"} {order.customer?.phone ? `· ${order.customer.phone}` : ""}</p></div>
                  <span className="rounded-full bg-amber-50 px-3 py-1 text-xs font-bold text-amber-800">{statusText}</span>
                </div>
                <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-sm text-slate-600">
                  <span>{order.items?.map(entry => `${entry.quantity} ${entry.unit}`).join(", ")}</span>
                  <strong className="text-slate-900">Rs. {Number(order.totalAmount || 0).toLocaleString("en-LK", {minimumFractionDigits:2,maximumFractionDigits:2})}</strong>
                  <span>{order.fulfillmentMethod === "delivery" ? "Delivery · Cash on delivery" : "Farm pickup · Pay at pickup"}</span>
                </div>
                {order.pickupNote && <p className="mt-3 rounded-lg bg-slate-50 p-3 text-sm text-slate-600"><strong>Buyer note:</strong> {order.pickupNote}</p>}
                {order.fulfillmentMethod === "delivery" && ["confirmed","in_transit"].includes(order.status) && <form onSubmit={(event) => handleDeliveryUpdate(event, order._id)} className="mt-4 grid gap-3 rounded-xl border border-green-100 bg-green-50/60 p-4 sm:grid-cols-2">
                  <div className="sm:col-span-2"><h4 className="font-bold text-green-950">Delivery coordination</h4><p className="mt-1 text-xs text-slate-600">Enter real details only. Saved information will be visible to the buyer.</p></div>
                  {[
                    ["providerName","Delivery provider / person","e.g. Local delivery service"],
                    ["contact","Delivery contact","Phone or contact details"],
                    ["trackingReference","Tracking reference","Optional reference"],
                    ["estimatedDeliveryAt","Estimated delivery",""]
                  ].map(([key,label,placeholder]) => <label key={key} className="text-xs font-semibold text-slate-700">{label}<input type={key==="estimatedDeliveryAt"?"datetime-local":"text"} maxLength={key==="providerName"?100:key==="contact"?40:100} value={deliveryDrafts[order._id]?.[key] ?? (key==="estimatedDeliveryAt" && order.deliveryDetails?.estimatedDeliveryAt ? new Date(new Date(order.deliveryDetails.estimatedDeliveryAt).getTime()-new Date(order.deliveryDetails.estimatedDeliveryAt).getTimezoneOffset()*60000).toISOString().slice(0,16) : order.deliveryDetails?.[key] || "")} onChange={(e)=>setDeliveryDrafts((current)=>({...current,[order._id]:{...(current[order._id]||{}),[key]:e.target.value}}))} placeholder={placeholder} className="mt-1 w-full rounded-lg border border-green-200 bg-white px-3 py-2 text-sm"/></label>)}
                  <label className="text-xs font-semibold text-slate-700 sm:col-span-2">Delivery note<textarea rows={2} maxLength={300} value={deliveryDrafts[order._id]?.note ?? order.deliveryDetails?.note ?? ""} onChange={(e)=>setDeliveryDrafts((current)=>({...current,[order._id]:{...(current[order._id]||{}),note:e.target.value}}))} className="mt-1 w-full rounded-lg border border-green-200 bg-white px-3 py-2 text-sm"/></label>
                  <button type="submit" disabled={busy} className="rounded-lg bg-green-700 px-4 py-2.5 text-sm font-bold text-white disabled:opacity-60 sm:col-span-2">{busy?"Saving…":"Save delivery details"}</button>
                </form>}
                {Array.isArray(order.statusHistory) && order.statusHistory.length > 0 && <div className="mt-4 rounded-xl border border-slate-100 bg-slate-50 p-3"><p className="text-xs font-bold uppercase tracking-wide text-slate-500">Order activity</p><ol className="mt-2 space-y-2">{order.statusHistory.map((event, index) => <li key={`${event.status}-${event.changedAt}-${index}`} className="flex items-start justify-between gap-3 text-xs"><span className="font-semibold text-slate-700">{({pending:"Pending",confirmed:"Confirmed",ready_for_pickup:"Ready for pickup",in_transit:"In transit",completed:"Completed",cancelled:"Cancelled"})[event.status] || event.status} <span className="font-normal text-slate-500">· {event.note || event.actorRole}</span></span><time className="shrink-0 text-slate-400">{event.changedAt ? new Date(event.changedAt).toLocaleString() : ""}</time></li>)}</ol></div>}
                {order.status === "pending" && <div className="mt-4 flex flex-wrap gap-2"><button type="button" disabled={busy} onClick={() => handleOrderStatus(order._id,"confirmed")} className="inline-flex items-center gap-2 rounded-lg bg-green-700 px-4 py-2.5 text-sm font-bold text-white hover:bg-green-800 disabled:opacity-60"><CheckCircle2 size={15}/>{busy?"Updating…":"Confirm order"}</button><button type="button" disabled={busy} onClick={() => handleOrderStatus(order._id,"cancelled")} className="inline-flex items-center gap-2 rounded-lg border border-red-200 px-4 py-2.5 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-60"><XCircle size={15}/>Decline</button></div>}
                {order.status === "confirmed" && <div className="mt-4 flex flex-wrap gap-2"><button type="button" disabled={busy} onClick={() => handleOrderStatus(order._id,order.fulfillmentMethod === "delivery" ? "in_transit" : "ready_for_pickup")} className="inline-flex items-center gap-2 rounded-lg bg-green-700 px-4 py-2.5 text-sm font-bold text-white hover:bg-green-800 disabled:opacity-60">{order.fulfillmentMethod === "delivery" ? <Truck size={15}/> : <Clock3 size={15}/>} {busy?"Updating…":order.fulfillmentMethod === "delivery" ? "Mark as dispatched" : "Mark ready for pickup"}</button><button type="button" disabled={busy} onClick={() => handleOrderStatus(order._id,"cancelled")} className="rounded-lg border border-red-200 px-4 py-2.5 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-60">Cancel order</button></div>}
                {["ready_for_pickup","in_transit"].includes(order.status) && <p className="mt-4 text-xs text-slate-500">Waiting for the customer to confirm receipt.</p>}
                {order.status === "completed" && <p className="mt-4 text-xs font-semibold text-green-700">Order completed</p>}
                {order.status === "cancelled" && <p className="mt-4 text-xs text-slate-500">This order was cancelled.</p>}
              </article>;
            })}
          </div>}
        </section>

        {error && <p role="alert" className="mt-6 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</p>}
        <section className="mt-8 overflow-hidden rounded-2xl border border-green-100 bg-white shadow-sm">
          <div className="border-b border-green-100 px-5 py-4"><h2 className="font-bold text-green-950">Your listings</h2></div>
          {loading ? <p className="p-10 text-center text-slate-500">Loading your products…</p> : data.products.length === 0 ? (
            <div className="p-12 text-center"><Leaf className="mx-auto text-green-600" size={34} /><h3 className="mt-3 font-bold text-green-950">No listings yet</h3><p className="mt-1 text-sm text-slate-500">Your published produce will appear here.</p></div>
          ) : (
            <div className="divide-y divide-slate-100">
              {data.products.map((product) => {
                const expired = new Date(product.freshnessDate).getTime() <= Date.now();
                const status = expired ? "Expired" : product.status.replace("_", " ");
                return (
                  <article key={product._id} className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center">
                    <img src={product.images?.[0]?.url} alt="" className="h-20 w-24 rounded-xl bg-green-50 object-cover" loading="lazy" />
                    <div className="min-w-0 flex-1">
                      <h3 className="font-bold text-slate-900">{product.title}</h3>
                      <p className="mt-1 text-sm text-slate-500">{product.stockQuantity} {product.unit} · Rs. {Number(product.retailPrice).toLocaleString("en-LK")} retail · {product.district}</p>
                      <p className="mt-1 text-xs capitalize text-slate-500">Status: {status} · Fresh until {new Date(product.freshnessDate).toLocaleDateString()}</p>
                      {!expired && product.status !== "hidden" && product.status !== "draft" && <p className={`mt-2 inline-flex rounded-full px-2.5 py-1 text-xs font-bold ${product.stockQuantity <= (product.lowStockThreshold ?? 5) ? "bg-amber-100 text-amber-800" : "bg-green-100 text-green-800"}`}>{product.stockQuantity <= (product.lowStockThreshold ?? 5) ? "Low stock" : "Stock healthy"} · Alert at {product.lowStockThreshold ?? 5} {product.unit}</p>}
                      <form onSubmit={(event) => handleInventoryUpdate(event, product)} className="mt-3 grid gap-2 rounded-xl border border-green-100 bg-green-50/60 p-3 sm:grid-cols-2 lg:grid-cols-4">
                        <label className="text-xs font-semibold text-slate-700">New stock ({product.unit})
                          <input type="number" min="0" max="1000000000" step="0.01" required value={inventoryDrafts[product._id]?.stockQuantity ?? product.stockQuantity} onChange={(event) => setInventoryDrafts((current) => ({ ...current, [product._id]: { ...(current[product._id] || {}), stockQuantity: event.target.value } }))} className="mt-1 w-full rounded-lg border border-green-200 bg-white px-3 py-2 text-sm"/>
                        </label>
                        <label className="text-xs font-semibold text-slate-700">Low-stock alert level
                          <input type="number" min="0" max="1000000000" step="0.01" required value={inventoryDrafts[product._id]?.lowStockThreshold ?? product.lowStockThreshold ?? 5} onChange={(event) => setInventoryDrafts((current) => ({ ...current, [product._id]: { ...(current[product._id] || {}), lowStockThreshold: event.target.value } }))} className="mt-1 w-full rounded-lg border border-green-200 bg-white px-3 py-2 text-sm"/>
                        </label>
                        <label className="text-xs font-semibold text-slate-700">Adjustment reason
                          <select value={inventoryDrafts[product._id]?.reason || "correction"} onChange={(event) => setInventoryDrafts((current) => ({ ...current, [product._id]: { ...(current[product._id] || {}), reason: event.target.value } }))} className="mt-1 w-full rounded-lg border border-green-200 bg-white px-3 py-2 text-sm">
                            <option value="restock">New stock added</option><option value="correction">Stock correction</option><option value="damaged">Damaged / removed</option><option value="other">Other</option>
                          </select>
                        </label>
                        <label className="text-xs font-semibold text-slate-700">Note (optional)
                          <input type="text" maxLength="200" value={inventoryDrafts[product._id]?.note || ""} onChange={(event) => setInventoryDrafts((current) => ({ ...current, [product._id]: { ...(current[product._id] || {}), note: event.target.value } }))} placeholder="Short reason for this change" className="mt-1 w-full rounded-lg border border-green-200 bg-white px-3 py-2 text-sm"/>
                        </label>
                        <button type="submit" disabled={busyInventoryId === product._id} className="rounded-lg bg-green-700 px-3 py-2.5 text-sm font-bold text-white hover:bg-green-800 disabled:opacity-60 sm:col-span-2 lg:col-span-4">{busyInventoryId === product._id ? "Saving stock…" : "Update inventory"}</button>
                      </form>
                      {Array.isArray(product.inventoryHistory) && product.inventoryHistory.length > 0 && <details className="mt-3 rounded-lg border border-slate-100 bg-slate-50 p-3">
                        <summary className="cursor-pointer text-xs font-bold text-slate-700">Stock movement history ({product.inventoryHistory.length} recent changes)</summary>
                        <ol className="mt-3 space-y-2">{[...product.inventoryHistory].reverse().map((movement, index) => <li key={`${movement.changedAt}-${index}`} className="flex flex-wrap items-start justify-between gap-2 border-t border-slate-200 pt-2 text-xs">
                          <span className="font-semibold text-slate-700">{movement.previousQuantity} → {movement.newQuantity} {product.unit} · {movement.reason.replace("_", " ")}{movement.note ? ` · ${movement.note}` : ""}</span>
                          <time className="text-slate-400">{movement.changedAt ? new Date(movement.changedAt).toLocaleString() : ""}</time>
                        </li>)}</ol>
                      </details>}
                    </div>
                    {product.status === "available" && !expired && <button type="button" onClick={() => handleHide(product._id)} disabled={busyId === product._id} className="inline-flex items-center justify-center gap-2 rounded-lg border border-amber-200 px-3 py-2 text-sm font-semibold text-amber-800 hover:bg-amber-50 disabled:opacity-60"><EyeOff size={15} /> {busyId === product._id ? "Hiding…" : "Hide listing"}</button>}
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
