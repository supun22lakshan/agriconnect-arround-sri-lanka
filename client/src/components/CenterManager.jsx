import { useCallback, useEffect, useState } from "react";
import { Archive, MapPin, Pencil, RefreshCw, Save, X } from "lucide-react";
import { archiveDistributionCenter, createDistributionCenter, fetchAdminCenters, updateDistributionCenter } from "../services/distributionCenterService.js";

const empty = { name:"", district:"", address:"", longitude:"", latitude:"", phone:"", openingHours:"", stockNotice:"", officialSourceUrl:"" };
const districts = ["Ampara","Anuradhapura","Badulla","Batticaloa","Colombo","Galle","Gampaha","Hambantota","Jaffna","Kalutara","Kandy","Kegalle","Kilinochchi","Kurunegala","Mannar","Matale","Matara","Monaragala","Mullaitivu","Nuwara Eliya","Polonnaruwa","Puttalam","Ratnapura","Trincomalee","Vavuniya"];
const inputClass = "mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm";

function toForm(c) {
  return { name:c.name, district:c.district, address:c.address, longitude:String(c.location?.coordinates?.[0] ?? ""), latitude:String(c.location?.coordinates?.[1] ?? ""), phone:c.phone || "", openingHours:c.openingHours || "", stockNotice:c.stockNotice || "", officialSourceUrl:c.officialSourceUrl || "" };
}

export default function CenterManager() {
  const [centers,setCenters] = useState([]);
  const [form,setForm] = useState(empty);
  const [editing,setEditing] = useState("");
  const [showArchived,setShowArchived] = useState(false);
  const [loading,setLoading] = useState(true);
  const [saving,setSaving] = useState(false);
  const [error,setError] = useState("");
  const [message,setMessage] = useState("");
  const load = useCallback(async () => {
    setLoading(true); setError("");
    try { const result = await fetchAdminCenters(); setCenters(result.centers || []); }
    catch(e) { setError(e.message || "Could not load service centers."); }
    finally { setLoading(false); }
  },[]);
  useEffect(() => { load(); },[load]);
  function change(key,value) { setForm(current => ({...current,[key]:value})); }
  function reset() { setForm(empty); setEditing(""); }
  async function submit(event) {
    event.preventDefault(); setError(""); setMessage("");
    const longitude=Number(form.longitude), latitude=Number(form.latitude);
    if (!Number.isFinite(longitude)||longitude < -180||longitude > 180||!Number.isFinite(latitude)||latitude < -90||latitude > 90) { setError("Enter valid longitude (−180 to 180) and latitude (−90 to 90)."); return; }
    const payload={...form,coordinates:[longitude,latitude]}; delete payload.longitude; delete payload.latitude;
    setSaving(true);
    try { if(editing) await updateDistributionCenter(editing,payload); else await createDistributionCenter(payload); setMessage(editing ? "Center updated." : "Center added."); reset(); await load(); }
    catch(e) { setError(e.message || "Could not save center."); } finally { setSaving(false); }
  }
  async function archive(center) {
    if(!window.confirm(`Archive ${center.name}? It will be hidden from the public directory.`)) return;
    try { await archiveDistributionCenter(center._id); setMessage("Center archived."); await load(); }
    catch(e) { setError(e.message || "Could not archive center."); }
  }
  const visible=centers.filter(c=>showArchived||c.isActive);
  return <section className="mt-8 overflow-hidden rounded-2xl border border-green-100 bg-white shadow-sm">
    <header className="flex flex-wrap items-center justify-between gap-3 border-b border-green-100 p-5">
      <div><p className="flex items-center gap-2 text-sm font-bold uppercase tracking-widest text-green-700"><MapPin size={15}/> Location directory</p><h2 className="mt-1 text-xl font-extrabold text-green-950">Agrarian service centers</h2><p className="mt-1 text-sm text-slate-500">Manage verified locations and distribution notices.</p></div>
      <div className="flex gap-2"><button type="button" onClick={()=>setShowArchived(v=>!v)} className="rounded-lg border px-3 py-2 text-sm">{showArchived?"Hide archived":"Show archived"}</button><button type="button" onClick={load} disabled={loading} className="inline-flex items-center gap-2 rounded-lg border border-green-200 px-3 py-2 text-sm font-semibold text-green-800"><RefreshCw size={14}/> Refresh</button></div>
    </header>
    {error && <p role="alert" className="mx-5 mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
    {message && <p role="status" className="mx-5 mt-4 rounded-lg bg-green-50 p-3 text-sm text-green-800">{message}</p>}
    <form onSubmit={submit} className="grid gap-3 border-b bg-green-50/50 p-5 sm:grid-cols-2 lg:grid-cols-3">
      <div className="sm:col-span-2 lg:col-span-3"><h3 className="font-bold text-green-950">{editing?"Edit center":"Add a service center"}</h3><p className="text-xs text-slate-500">Only publish details verified from official sources. Coordinates use longitude, latitude order.</p></div>
      <label className="text-sm font-semibold">Center name *<input required maxLength={160} className={inputClass} value={form.name} onChange={e=>change("name",e.target.value)}/></label>
      <label className="text-sm font-semibold">District *<select required className={inputClass} value={form.district} onChange={e=>change("district",e.target.value)}><option value="">Select district</option>{districts.map(d=><option key={d}>{d}</option>)}</select></label>
      <label className="text-sm font-semibold">Phone<input maxLength={25} className={inputClass} value={form.phone} onChange={e=>change("phone",e.target.value)}/></label>
      <label className="text-sm font-semibold sm:col-span-2 lg:col-span-3">Address *<input required maxLength={500} className={inputClass} value={form.address} onChange={e=>change("address",e.target.value)}/></label>
      <label className="text-sm font-semibold">Longitude *<input required type="number" step="any" min="-180" max="180" className={inputClass} value={form.longitude} onChange={e=>change("longitude",e.target.value)}/></label>
      <label className="text-sm font-semibold">Latitude *<input required type="number" step="any" min="-90" max="90" className={inputClass} value={form.latitude} onChange={e=>change("latitude",e.target.value)}/></label>
      <label className="text-sm font-semibold">Opening hours<input maxLength={300} className={inputClass} value={form.openingHours} onChange={e=>change("openingHours",e.target.value)}/></label>
      <label className="text-sm font-semibold sm:col-span-2 lg:col-span-3">Current stock / distribution notice<textarea rows={2} maxLength={1000} className={inputClass} value={form.stockNotice} onChange={e=>change("stockNotice",e.target.value)}/></label>
      <label className="text-sm font-semibold sm:col-span-2 lg:col-span-3">Official source URL (HTTPS)<input type="url" className={inputClass} placeholder="https://" value={form.officialSourceUrl} onChange={e=>change("officialSourceUrl",e.target.value)}/></label>
      <div className="flex gap-2 sm:col-span-2 lg:col-span-3"><button disabled={saving} className="inline-flex items-center gap-2 rounded-lg bg-green-700 px-4 py-2.5 text-sm font-bold text-white disabled:opacity-50"><Save size={15}/>{saving?"Saving…":editing?"Save changes":"Add center"}</button>{editing&&<button type="button" onClick={reset} className="inline-flex items-center gap-2 rounded-lg border px-4 py-2.5 text-sm"><X size={15}/> Cancel</button>}</div>
    </form>
    <div className="divide-y divide-slate-100">{loading?<p className="p-8 text-center text-sm text-slate-500">Loading locations…</p>:visible.length===0?<p className="p-8 text-center text-sm text-slate-500">No locations yet. Add a verified center above.</p>:visible.map(c=><article key={c._id} className="flex flex-wrap items-center justify-between gap-3 p-5"><div><div className="flex items-center gap-2"><h3 className="font-bold">{c.name}</h3><span className={`rounded-full px-2 py-1 text-xs ${c.isActive?"bg-green-100 text-green-800":"bg-slate-100 text-slate-600"}`}>{c.isActive?"Published":"Archived"}</span></div><p className="mt-1 text-sm text-slate-600">{c.district} · {c.address}</p><p className="mt-1 text-xs text-slate-500">Coordinates: {c.location?.coordinates?.join(", ")}</p></div>{c.isActive&&<div className="flex gap-2"><button type="button" onClick={()=>{setEditing(c._id);setForm(toForm(c));setError("");setMessage("");}} className="inline-flex items-center gap-1 rounded-lg border border-green-200 px-3 py-2 text-sm text-green-800"><Pencil size={14}/> Edit</button><button type="button" onClick={()=>archive(c)} className="inline-flex items-center gap-1 rounded-lg border border-red-200 px-3 py-2 text-sm text-red-700"><Archive size={14}/> Archive</button></div>}</article>)}</div>
  </section>;
}
