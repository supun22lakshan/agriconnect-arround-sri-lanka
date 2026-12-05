import { useEffect, useMemo, useState } from "react";
import { ImagePlus, Leaf, LoaderCircle, X } from "lucide-react";
import { createProduct } from "../services/productService.js";

const initial = {
  title: "", description: "", category: "", stockQuantity: "1", unit: "kg",
  retailPrice: "", wholesalePrice: "", wholesaleMinimumQuantity: "10",
  district: "", freshnessDate: "",
};

const districts = [
  "Ampara", "Anuradhapura", "Badulla", "Batticaloa", "Colombo", "Galle",
  "Gampaha", "Hambantota", "Jaffna", "Kalutara", "Kandy", "Kegalle",
  "Kilinochchi", "Kurunegala", "Mannar", "Matale", "Matara", "Monaragala",
  "Mullaitivu", "Nuwara Eliya", "Polonnaruwa", "Puttalam", "Ratnapura",
  "Trincomalee", "Vavuniya",
];

export default function AddProductForm({ onCreated, onCancel }) {
  const [values, setValues] = useState(initial);
  const [files, setFiles] = useState([]);
  const [previews, setPreviews] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});

  const previewUrls = useMemo(() => files.map((file) => URL.createObjectURL(file)), [files]);
  useEffect(() => () => previewUrls.forEach((url) => URL.revokeObjectURL(url)), [previewUrls]);

  function update(field, value) {
    setValues((current) => ({ ...current, [field]: value }));
    setFieldErrors((current) => ({ ...current, [field]: "" }));
  }

  function selectFiles(event) {
    const selected = Array.from(event.target.files || []);
    setFiles((current) => [...current, ...selected].slice(0, 5));
    event.target.value = "";
  }

  function removeFile(index) {
    setFiles((current) => current.filter((_, itemIndex) => itemIndex !== index));
  }

  async function submit(event) {
    event.preventDefault();
    setError("");
    const errors = {};
    if (!values.title.trim()) errors.title = "Enter a product name.";
    if (!values.category.trim()) errors.category = "Enter a category.";
    if (!(Number(values.stockQuantity) > 0)) errors.stockQuantity = "Stock must be greater than zero.";
    if (!(Number(values.retailPrice) >= 0) || values.retailPrice === "") errors.retailPrice = "Enter a valid retail price.";
    if (!(Number(values.wholesalePrice) >= 0) || values.wholesalePrice === "") errors.wholesalePrice = "Enter a valid wholesale price.";
    if (!values.district) errors.district = "Select your district.";
    if (!values.freshnessDate || new Date(values.freshnessDate).getTime() <= Date.now()) errors.freshnessDate = "Choose a future freshness date.";
    if (files.length === 0) errors.images = "At least one product photo is required.";
    if (files.length > 5) errors.images = "You can upload up to five photos.";
    if (files.some((file) => !["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 5 * 1024 * 1024)) {
      errors.images = "Use JPG, PNG or WebP images up to 5 MB each.";
    }
    setFieldErrors(errors);
    if (Object.keys(errors).length) return;

    const body = new FormData();
    Object.entries(values).forEach(([key, value]) => body.append(key, value));
    files.forEach((file) => body.append("images", file));
    setSubmitting(true);
    try {
      const result = await createProduct(body);
      setValues(initial);
      setFiles([]);
      setFieldErrors({});
      onCreated?.(result.product);
    } catch (requestError) {
      setError(requestError.message || "Could not publish this product.");
    } finally {
      setSubmitting(false);
    }
  }

  const inputClass = "mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-3 text-sm outline-none transition focus:border-green-600 focus:ring-2 focus:ring-green-100";
  const labelClass = "block text-sm font-semibold text-slate-700";

  return (
    <section className="rounded-3xl border border-green-100 bg-white p-5 shadow-sm sm:p-8">
      <div className="mb-7 flex items-start justify-between gap-4">
        <div><p className="flex items-center gap-2 text-sm font-bold uppercase tracking-widest text-green-700"><Leaf size={16} /> Farmer marketplace</p><h2 className="mt-2 text-2xl font-extrabold text-green-950">Publish produce</h2><p className="mt-1 text-sm text-slate-500">Add accurate details so buyers can make informed decisions.</p></div>
        {onCancel && <button type="button" onClick={onCancel} className="rounded-lg px-3 py-2 text-sm font-semibold text-slate-500 hover:bg-slate-100">Close</button>}
      </div>

      {error && <p role="alert" className="mb-5 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      <form onSubmit={submit} className="space-y-6">
        <div className="grid gap-5 sm:grid-cols-2">
          <label className={labelClass}>Produce name<input className={inputClass} maxLength={120} value={values.title} onChange={(e) => update("title", e.target.value)} placeholder="e.g. Fresh green chillies" />{fieldErrors.title && <span className="mt-1 block text-xs text-red-600">{fieldErrors.title}</span>}</label>
          <label className={labelClass}>Category<input className={inputClass} maxLength={80} value={values.category} onChange={(e) => update("category", e.target.value)} placeholder="e.g. Vegetables" />{fieldErrors.category && <span className="mt-1 block text-xs text-red-600">{fieldErrors.category}</span>}</label>
        </div>
        <label className={labelClass}>Description<textarea className={inputClass} rows={3} maxLength={2000} value={values.description} onChange={(e) => update("description", e.target.value)} placeholder="Describe the harvest, quality and handling details…" /></label>

        <div>
          <p className={labelClass}>Product photos <span className="font-normal text-slate-500">(required · up to 5 · max 5 MB each)</span></p>
          <label className="mt-2 flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-green-200 bg-green-50/60 px-5 py-8 text-center transition hover:bg-green-50">
            <ImagePlus className="text-green-700" size={30} /><span className="mt-2 font-semibold text-green-900">Choose product photos</span><span className="mt-1 text-xs text-slate-500">JPG, PNG or WebP</span>
            <input type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={selectFiles} className="sr-only" />
          </label>
          {fieldErrors.images && <p className="mt-2 text-xs text-red-600">{fieldErrors.images}</p>}
          {files.length > 0 && <div className="mt-3 grid grid-cols-3 gap-3 sm:grid-cols-5">{files.map((file, index) => <div key={`${file.name}-${index}`} className="relative"><img src={previewUrls[index]} alt={file.name} className="aspect-square w-full rounded-xl object-cover" /><button type="button" onClick={() => removeFile(index)} aria-label={`Remove ${file.name}`} className="absolute right-1 top-1 rounded-full bg-white p-1 text-slate-700 shadow"><X size={14} /></button></div>)}</div>}
        </div>

        <div className="grid gap-5 sm:grid-cols-3">
          <label className={labelClass}>Available quantity<input type="number" min="0.001" step="any" className={inputClass} value={values.stockQuantity} onChange={(e) => update("stockQuantity", e.target.value)} />{fieldErrors.stockQuantity && <span className="mt-1 block text-xs text-red-600">{fieldErrors.stockQuantity}</span>}</label>
          <label className={labelClass}>Unit<select className={inputClass} value={values.unit} onChange={(e) => update("unit", e.target.value)}>{["kg", "g", "unit", "bag", "crate"].map((unit) => <option key={unit}>{unit}</option>)}</select></label>
          <label className={labelClass}>Fresh until<input type="date" min={new Date(Date.now() + 86400000).toISOString().slice(0, 10)} className={inputClass} value={values.freshnessDate} onChange={(e) => update("freshnessDate", e.target.value)} />{fieldErrors.freshnessDate && <span className="mt-1 block text-xs text-red-600">{fieldErrors.freshnessDate}</span>}</label>
        </div>

        <div className="grid gap-5 sm:grid-cols-3">
          <label className={labelClass}>Retail price (Rs.)<input type="number" min="0" step="0.01" className={inputClass} value={values.retailPrice} onChange={(e) => update("retailPrice", e.target.value)} />{fieldErrors.retailPrice && <span className="mt-1 block text-xs text-red-600">{fieldErrors.retailPrice}</span>}</label>
          <label className={labelClass}>Wholesale price (Rs.)<input type="number" min="0" step="0.01" className={inputClass} value={values.wholesalePrice} onChange={(e) => update("wholesalePrice", e.target.value)} />{fieldErrors.wholesalePrice && <span className="mt-1 block text-xs text-red-600">{fieldErrors.wholesalePrice}</span>}</label>
          <label className={labelClass}>Wholesale minimum<input type="number" min="1" step="1" className={inputClass} value={values.wholesaleMinimumQuantity} onChange={(e) => update("wholesaleMinimumQuantity", e.target.value)} /></label>
        </div>

        <label className={labelClass}>Farm district<select className={inputClass} value={values.district} onChange={(e) => update("district", e.target.value)}><option value="">Select district</option>{districts.map((district) => <option key={district} value={district}>{district}</option>)}</select>{fieldErrors.district && <span className="mt-1 block text-xs text-red-600">{fieldErrors.district}</span>}</label>
        <div className="flex flex-wrap justify-end gap-3 border-t border-slate-100 pt-5">
          {onCancel && <button type="button" onClick={onCancel} className="rounded-xl border border-slate-200 px-5 py-3 text-sm font-bold text-slate-600 hover:bg-slate-50">Cancel</button>}
          <button type="submit" disabled={submitting} className="inline-flex items-center gap-2 rounded-xl bg-green-700 px-6 py-3 text-sm font-bold text-white shadow-sm hover:bg-green-800 disabled:cursor-not-allowed disabled:opacity-60">{submitting && <LoaderCircle className="animate-spin" size={17} />}{submitting ? "Publishing…" : "Publish product"}</button>
        </div>
      </form>
    </section>
  );
}
