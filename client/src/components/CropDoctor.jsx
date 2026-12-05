import { useEffect, useState } from "react";
import { Camera, CircleAlert, Leaf, UploadCloud } from "lucide-react";
import { submitCropImage } from "../services/cropDiagnosisService.js";

export default function CropDoctor() {
  const [file,setFile] = useState(null);
  const [preview,setPreview] = useState("");
  const [busy,setBusy] = useState(false);
  const [result,setResult] = useState("");
  const [error,setError] = useState("");

  useEffect(() => {
    if (!file) { setPreview(""); return undefined; }
    const url=URL.createObjectURL(file); setPreview(url);
    return () => URL.revokeObjectURL(url);
  },[file]);

  function chooseFile(next) {
    setError(""); setResult("");
    if (!next) { setFile(null); return; }
    if (!["image/jpeg","image/png","image/webp"].includes(next.type)) { setFile(null); setError("Please select a JPG, PNG or WebP image."); return; }
    if (next.size > 8*1024*1024) { setFile(null); setError("Image size must be 8 MB or less."); return; }
    setFile(next);
  }

  async function analyze(event) {
    event.preventDefault(); if (!file) return;
    setBusy(true); setError(""); setResult("");
    try { const response=await submitCropImage(file); setResult(response.message || "Image received."); }
    catch(e) { setError(e.message || "Diagnosis service is unavailable."); }
    finally { setBusy(false); }
  }

  return <section id="crop-doctor" className="mx-auto max-w-7xl px-5 py-16">
    <div className="grid gap-8 lg:grid-cols-[1fr_0.9fr] lg:items-center">
      <div><p className="flex items-center gap-2 text-sm font-bold uppercase tracking-widest text-green-700"><Leaf size={16}/> Smart farming support</p>
        <h2 className="mt-3 text-3xl font-extrabold text-green-950 sm:text-4xl">Crop Doctor</h2>
        <p className="mt-3 max-w-xl leading-7 text-slate-600">A crop-image diagnosis assistant is being prepared. Upload validation is available; disease predictions will only be enabled after a properly evaluated model is installed.</p>
        <ul className="mt-5 space-y-2 text-sm text-slate-700"><li className="flex gap-2"><span className="text-green-700">✓</span> JPG, PNG and WebP image checks</li><li className="flex gap-2"><span className="text-green-700">✓</span> File size and image-dimension validation</li><li className="flex gap-2"><span className="text-green-700">✓</span> No fabricated diagnosis or treatment advice</li></ul>
        <div className="mt-5 flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950"><CircleAlert className="mt-0.5 shrink-0" size={18}/><p><strong>Important:</strong> This tool is not a confirmed diagnostic service yet. Do not use an automated result alone to decide crop treatment or chemical application.</p></div>
      </div>
      <form onSubmit={analyze} className="rounded-2xl border border-green-100 bg-white p-5 shadow-sm sm:p-6">
        <label className="flex min-h-48 cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-green-200 bg-green-50/60 p-5 text-center hover:bg-green-50">
          {preview ? <img src={preview} alt="Selected crop preview" className="max-h-56 rounded-lg object-contain"/> : <><UploadCloud size={34} className="text-green-700"/><span className="mt-3 font-bold text-green-950">Choose a crop photo</span><span className="mt-1 text-xs text-slate-500">JPG, PNG or WebP · up to 8 MB</span></>}
          <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={e=>chooseFile(e.target.files?.[0] || null)}/>
        </label>
        {file && <p className="mt-3 truncate text-sm text-slate-600">{file.name} · {(file.size/1024/1024).toFixed(2)} MB</p>}
        {error && <p role="alert" className="mt-3 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">{error}</p>}
        {result && <p role="status" className="mt-3 rounded-lg bg-green-50 p-3 text-sm text-green-900">{result}</p>}
        <button type="submit" disabled={!file || busy} className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-green-700 px-4 py-3 font-bold text-white hover:bg-green-800 disabled:cursor-not-allowed disabled:opacity-50"><Camera size={17}/>{busy?"Checking image…":"Check image readiness"}</button>
        <p className="mt-3 text-xs leading-5 text-slate-500">At this stage the service validates the image only. The diagnosis model is not yet available, so no disease label or treatment recommendation will be returned.</p>
      </form>
    </div>
  </section>;
}
