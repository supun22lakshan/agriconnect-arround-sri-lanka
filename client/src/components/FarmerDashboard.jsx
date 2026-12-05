import { useCallback, useEffect, useState } from "react";
import { CheckCircle2, Clock3, EyeOff, Leaf, PackageCheck, RefreshCw, Sprout, Truck, XCircle } from "lucide-react";
import { fetchFarmerOrders, updateOrderStatus } from "../services/orderService.js";
import { fetchMyProducts, hideProduct } from "../services/productService.js";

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

export default function FarmerDashboard() {
  const [data, setData] = useState({ products: [], summary: {} });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState("");
  const [orders, setOrders] = useState([]);
  const [ordersLoading, setOrdersLoading] = useState(true);
  const [orderError, setOrderError] = useState("");
  const [orderNotice, setOrderNotice] = useState("");
  const [busyOrderId, setBusyOrderId] = useState("");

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
    } catch (requestError) {
      setOrderError(requestError.message || "Could not load incoming orders.");
    } finally {
      setOrdersLoading(false);
    }
  }, []);

  useEffect(() => { load(); loadOrders(); }, [load, loadOrders]);

  async function handleOrderStatus(orderId, status) {
    setBusyOrderId(orderId);
    setOrderError("");
    setOrderNotice("");
    try {
      await updateOrderStatus(orderId, status);
      setOrderNotice(status === "cancelled" ? "Order cancelled. Eligible stock has been returned." : status === "confirmed" ? "Order confirmed." : status === "ready_for_pickup" ? "Order marked ready for farm pickup." : "Order marked as dispatched.");
      await loadOrders();
      await load();
    } catch (requestError) {
      setOrderError(requestError.message || "Could not update this order.");
    } finally {
      setBusyOrderId("");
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
          <Metric label="Hidden listings" value={data.summary.hidden} icon={EyeOff} />
          <Metric label="Expired listings" value={data.summary.expired} icon={RefreshCw} />
        </section>

        <section className="mt-8 overflow-hidden rounded-2xl border border-green-100 bg-white shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-green-100 px-5 py-4">
            <div><p className="text-xs font-bold uppercase tracking-widest text-green-700">Sales workspace</p><h2 className="mt-1 text-xl font-extrabold text-green-950">Incoming orders</h2></div>
            <button type="button" onClick={loadOrders} disabled={ordersLoading} className="inline-flex items-center gap-2 rounded-lg border border-green-200 px-3 py-2 text-sm font-semibold text-green-800 disabled:opacity-60"><RefreshCw size={15}/> Refresh orders</button>
          </div>
          {orderError && <p role="alert" className="mx-5 mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{orderError}</p>}
          {orderNotice && <p role="status" className="mx-5 mt-4 rounded-xl border border-green-200 bg-green-50 p-3 text-sm text-green-800">{orderNotice}</p>}
          {ordersLoading ? <p className="p-8 text-center text-slate-500">Loading incoming orders…</p> : orders.length === 0 ? <div className="p-10 text-center"><PackageCheck className="mx-auto text-green-600" size={32}/><p className="mt-3 font-semibold text-green-950">No incoming orders yet</p><p className="mt-1 text-sm text-slate-500">New customer orders for your produce will appear here.</p></div> : <div className="divide-y divide-slate-100">
            {orders.map(order => {
              const item = order.items?.find(entry => entry.farmer && String(entry.farmer._id || entry.farmer) === String(order.items?.[0]?.farmer?._id || order.items?.[0]?.farmer));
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
