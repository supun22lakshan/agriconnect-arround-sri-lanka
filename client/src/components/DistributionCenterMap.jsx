import { useEffect, useState } from "react";
import { MapContainer, Marker, Popup, TileLayer } from "react-leaflet";
import { ExternalLink, MapPin, Phone, RefreshCw } from "lucide-react";
import "leaflet/dist/leaflet.css";
import { fetchDistributionCenters } from "../services/distributionCenterService.js";

export default function DistributionCenterMap() {
  const [district, setDistrict] = useState("");
  const [centers, setCenters] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function load() {
    setLoading(true); setError("");
    try {
      const result = await fetchDistributionCenters(district);
      setCenters(result.centers || []);
    } catch (requestError) {
      setError(requestError.message || "Could not load service centers.");
    } finally { setLoading(false); }
  }

  useEffect(() => { load(); }, [district]);

  const districts = ["Ampara", "Anuradhapura", "Badulla", "Batticaloa", "Colombo", "Galle", "Gampaha", "Hambantota", "Jaffna", "Kalutara", "Kandy", "Kegalle", "Kilinochchi", "Kurunegala", "Mannar", "Matale", "Matara", "Monaragala", "Mullaitivu", "Nuwara Eliya", "Polonnaruwa", "Puttalam", "Ratnapura", "Trincomalee", "Vavuniya"];
  const validCenters = centers.filter((center) => Array.isArray(center.location?.coordinates)
    && center.location.coordinates.length === 2
    && center.location.coordinates.every(Number.isFinite));
  const first = validCenters[0];
  const mapCenter = first ? [first.location.coordinates[1], first.location.coordinates[0]] : [7.8731, 80.7718];

  return (
    <section id="service-centers" className="mx-auto max-w-7xl px-5 py-16">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="flex items-center gap-2 text-sm font-bold uppercase tracking-widest text-green-700"><MapPin size={16}/> Find local support</p>
          <h2 className="mt-2 text-3xl font-extrabold text-green-950">Agrarian service & distribution centers</h2>
          <p className="mt-2 max-w-2xl text-slate-600">Find verified service locations, contact details and the latest administrator-provided distribution notices.</p>
        </div>
        <button type="button" onClick={load} disabled={loading} className="inline-flex items-center gap-2 rounded-xl border border-green-200 bg-white px-4 py-2.5 text-sm font-semibold text-green-900 hover:bg-green-50"><RefreshCw size={15}/> Refresh</button>
      </div>

      <div className="mt-6 grid gap-5 lg:grid-cols-[minmax(0,1.5fr)_minmax(280px,1fr)]">
        <div className="overflow-hidden rounded-2xl border border-green-100 bg-white shadow-sm">
          <div className="flex items-center justify-between gap-3 border-b border-green-100 p-4">
            <div><h3 className="font-bold text-green-950">Center locations</h3><p className="text-xs text-slate-500">Map pins are based on coordinates entered by an administrator.</p></div>
            <span className="rounded-full bg-green-100 px-3 py-1 text-xs font-bold text-green-800">{validCenters.length} locations</span>
          </div>
          <div className="h-[390px]">
            <MapContainer center={mapCenter} zoom={7} scrollWheelZoom={false} className="z-0 h-full w-full">
              <TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"/>
              {validCenters.map((center) => <Marker key={center._id} position={[center.location.coordinates[1], center.location.coordinates[0]]}>
                <Popup><strong>{center.name}</strong><br/>{center.district}<br/>{center.address}</Popup>
              </Marker>)}
            </MapContainer>
          </div>
        </div>

        <aside className="rounded-2xl border border-green-100 bg-white p-5 shadow-sm">
          <label className="block text-sm font-semibold text-slate-700">Filter by district
            <select value={district} onChange={(event) => setDistrict(event.target.value)} className="mt-2 w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5">
              <option value="">All districts</option>
              {districts.map((name) => <option key={name} value={name}>{name}</option>)}
            </select>
          </label>
          {error && <p role="alert" className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
          {loading ? <p className="py-10 text-center text-sm text-slate-500">Loading service centers…</p> : centers.length === 0 ? (
            <div className="mt-5 rounded-xl border border-dashed border-green-200 bg-green-50/60 p-6 text-center"><MapPin className="mx-auto text-green-700" size={28}/><p className="mt-3 font-semibold text-green-950">No locations published yet</p><p className="mt-1 text-sm text-slate-600">Verified locations will appear here when added by an administrator.</p></div>
          ) : (
            <div className="mt-4 max-h-[330px] space-y-3 overflow-y-auto pr-1">
              {centers.map((center) => <article key={center._id} className="rounded-xl border border-slate-100 p-4">
                <h4 className="font-bold text-green-950">{center.name}</h4>
                <p className="mt-1 text-xs font-semibold text-green-700">{center.district}</p>
                <p className="mt-2 text-sm text-slate-600">{center.address}</p>
                {center.openingHours && <p className="mt-2 text-xs text-slate-500">Hours: {center.openingHours}</p>}
                {center.stockNotice && <p className="mt-2 rounded-lg bg-amber-50 p-2 text-sm text-amber-900">Update: {center.stockNotice}{center.lastStockUpdatedAt && <span className="mt-1 block text-xs">Updated {new Date(center.lastStockUpdatedAt).toLocaleDateString()}</span>}</p>}
                <div className="mt-3 flex flex-wrap gap-3 text-sm">
                  {center.phone && <a href={`tel:${center.phone}`} className="inline-flex items-center gap-1 font-semibold text-green-800"><Phone size={14}/> {center.phone}</a>}
                  {center.officialSourceUrl && <a href={center.officialSourceUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-semibold text-green-800">Official source <ExternalLink size={13}/></a>}
                  {center.location?.coordinates && <a target="_blank" rel="noopener noreferrer" href={`https://www.openstreetmap.org/?mlat=${center.location.coordinates[1]}&mlon=${center.location.coordinates[0]}#map=16/${center.location.coordinates[1]}/${center.location.coordinates[0]}`} className="font-semibold text-green-800 hover:underline">Directions</a>}
                </div>
              </article>)}
            </div>
          )}
        </aside>
      </div>
    </section>
  );
}
