import { useCallback, useEffect, useState } from "react";
import { BadgeCheck, ClipboardList, RefreshCw, ShieldCheck, Users, XCircle } from "lucide-react";
import { fetchAdminFarmers, fetchAdminOverview, reviewFarmer } from "../services/adminService.js";
import NewsManager from "./NewsManager.jsx";
import CenterManager from "./CenterManager.jsx";

const statuses = ["pending", "verified", "rejected", "all"];

function Stat({ label, value, icon: Icon }) {
  return <div className="rounded-2xl border border-green-100 bg-white p-5 shadow-sm"><div className="flex items-center justify-between text-sm font-medium text-slate-500">{label}<Icon size={19} className="text-green-700" /></div><p className="mt-3 text-3xl font-extrabold text-green-950">{value ?? 0}</p></div>;
}

export default function AdminDashboard() {
  const [overview, setOverview] = useState({});
  const [farmers, setFarmers] = useState([]);
  const [status, setStatus] = useState("pending");
  const [note, setNote] = useState("");
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const load = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const [summary, queue] = await Promise.all([fetchAdminOverview(), fetchAdminFarmers(status)]);
      setOverview(summary.overview || {});
      setFarmers(queue.farmers || []);
    } catch (requestError) {
      setError(requestError.message || "Could not load the administrator workspace.");
    } finally { setLoading(false); }
  }, [status]);

  useEffect(() => { load(); }, [load]);

  async function decide(farmerId, decision) {
    setBusyId(farmerId); setError(""); setMessage("");
    try {
      await reviewFarmer(farmerId, decision, note);
      setNote("");
      setMessage(`Farmer application ${decision}.`);
      await load();
    } catch (requestError) {
      setError(requestError.message || "Could not save the verification decision.");
    } finally { setBusyId(""); }
  }

  return (
    <main className="min-h-screen bg-gradient-to-br from-green-50 via-white to-amber-50 px-5 py-10">
      <div className="mx-auto max-w-7xl">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div><p className="flex items-center gap-2 text-sm font-bold uppercase tracking-widest text-green-700"><ShieldCheck size={16}/> Administration</p><h1 className="mt-2 text-3xl font-extrabold text-green-950 sm:text-4xl">Platform overview</h1><p className="mt-2 text-slate-600">Review farmer applications and manage verification decisions.</p></div>
          <button type="button" onClick={load} disabled={loading} className="inline-flex items-center gap-2 rounded-xl border border-green-200 bg-white px-4 py-3 font-semibold text-green-900 hover:bg-green-50 disabled:opacity-60"><RefreshCw size={16}/> Refresh</button>
        </div>

        <section className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <Stat label="Pending farmers" value={overview.pendingFarmers} icon={ClipboardList}/>
          <Stat label="Verified farmers" value={overview.verifiedFarmers} icon={BadgeCheck}/>
          <Stat label="Rejected applications" value={overview.rejectedFarmers} icon={XCircle}/>
          <Stat label="Active accounts" value={overview.activeUsers} icon={Users}/>
          <Stat label="Active products" value={overview.activeProducts} icon={ClipboardList}/>
        </section>

        <section className="mt-8 overflow-hidden rounded-2xl border border-green-100 bg-white shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-green-100 p-5">
            <div><h2 className="text-lg font-bold text-green-950">Farmer verification queue</h2><p className="mt-1 text-sm text-slate-500">Review submitted farm details before enabling marketplace publishing.</p></div>
            <div className="flex flex-wrap gap-2">{statuses.map((item) => <button key={item} type="button" onClick={() => setStatus(item)} className={`rounded-lg px-3 py-2 text-sm font-semibold capitalize ${status === item ? "bg-green-700 text-white" : "bg-green-50 text-green-900 hover:bg-green-100"}`}>{item}</button>)}</div>
          </div>
          {error && <p role="alert" className="mx-5 mt-5 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</p>}
          {message && <p role="status" className="mx-5 mt-5 rounded-xl border border-green-200 bg-green-50 p-3 text-sm text-green-800">{message}</p>}
          {loading ? <p className="p-12 text-center text-slate-500">Loading farmer applications…</p> : farmers.length === 0 ? <div className="p-12 text-center"><BadgeCheck className="mx-auto text-green-600" size={34}/><h3 className="mt-3 font-bold text-green-950">No applications in this view</h3><p className="mt-1 text-sm text-slate-500">Choose another status to review farmer accounts.</p></div> : (
            <div className="divide-y divide-slate-100">
              {farmers.map((farmer) => <article key={farmer._id} className="grid gap-4 p-5 lg:grid-cols-[1fr_280px]">
                <div>
                  <div className="flex flex-wrap items-center gap-2"><h3 className="font-bold text-slate-900">{farmer.name}</h3><span className={`rounded-full px-2.5 py-1 text-xs font-semibold capitalize ${farmer.farmerVerification === "verified" ? "bg-green-100 text-green-800" : farmer.farmerVerification === "rejected" ? "bg-red-100 text-red-800" : "bg-amber-100 text-amber-800"}`}>{farmer.farmerVerification}</span></div>
                  <p className="mt-1 text-sm text-slate-600">{farmer.email} · {farmer.phone || "No phone supplied"}</p>
                  <p className="mt-2 text-sm text-slate-700"><strong>Farm:</strong> {farmer.farm?.name || "Not provided"} · {farmer.farm?.district || "District not provided"}, {farmer.farm?.province || "Province not provided"}</p>
                  <p className="mt-1 text-xs text-slate-400">Registered {new Date(farmer.createdAt).toLocaleDateString()}</p>
                  {farmer.farmerVerificationNote && <p className="mt-2 text-sm text-slate-600"><strong>Previous note:</strong> {farmer.farmerVerificationNote}</p>}
                  {farmer.farmerVerificationHistory?.length > 0 && <div className="mt-3 rounded-xl bg-slate-50 p-3"><p className="text-xs font-bold uppercase tracking-wide text-slate-500">Verification history</p><ul className="mt-2 space-y-2">{farmer.farmerVerificationHistory.slice(-3).reverse().map((entry, index) => <li key={`${entry.reviewedAt}-${index}`} className="text-xs text-slate-600"><strong className="capitalize">{entry.status}</strong> · {new Date(entry.reviewedAt).toLocaleString()}{entry.reviewedBy?.name ? ` · by ${entry.reviewedBy.name}` : ""}{entry.note ? ` — ${entry.note}` : ""}</li>)}</ul></div>}
                </div>
                {farmer.farmerVerification !== "verified" && <div className="flex flex-col gap-2">
                  <label className="text-xs font-semibold text-slate-600">Review note (required to reject, max 500 characters)<textarea value={note} onChange={(event) => setNote(event.target.value)} maxLength={500} rows={2} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm" placeholder="Add a clear reason or verification note"/></label>
                  <div className="flex gap-2"><button type="button" disabled={!!busyId} onClick={() => decide(farmer._id, "verified")} className="flex-1 rounded-lg bg-green-700 px-3 py-2 text-sm font-bold text-white hover:bg-green-800 disabled:opacity-50">Approve</button><button type="button" disabled={!!busyId} onClick={() => decide(farmer._id, "rejected")} className="flex-1 rounded-lg border border-red-200 px-3 py-2 text-sm font-bold text-red-700 hover:bg-red-50 disabled:opacity-50">Reject</button></div>
                  {busyId === farmer._id && <p className="text-xs text-slate-500">Saving decision…</p>}
                </div>}
              </article>)}
            </div>
          )}
        </section>
        <NewsManager />
        <CenterManager />
        <p className="mt-4 text-xs text-slate-500">Verification decisions and government notice publishing are restricted to authenticated administrator accounts. NIC format checks are not identity verification.</p>
      </div>
    </main>
  );
}
