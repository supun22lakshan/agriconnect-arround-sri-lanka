import { useEffect, useState } from "react";
import { Camera, CircleAlert, Leaf, UploadCloud } from "lucide-react";
import { submitCropImage } from "../services/cropDiagnosisService.js";

function readableLabel(value="") {
  return value.replaceAll("___"," — ").replaceAll("_"," ").replaceAll("  "," ").trim();
}

export default function CropDoctor() {
  const [file,setFile] = useState(null);
  const [preview,setPreview] = useState("");
  const [busy,setBusy] = useState(false);
  const [result,setResult] = useState(null);
  const [error,setError] = useState("");

  useEffect(() => {
    if (!file) { setPreview(""); return undefined; }
    const url=URL.createObjectURL(file); setPreview(url);
    return () => URL.revokeObjectURL(url);
  },[file]);

  function chooseFile(next) {
    setError(""); setResult(null);
    if (!next) { setFile(null); return; }
    if (!["image/jpeg","image/png","image/webp"].includes(next.type)) { setFile(null); setError("Please select a JPG, PNG or WebP image."); return; }
    if (next.size > 8*1024*1024) { setFile(null); setError("Image size must be 8 MB or less."); return; }
    setFile(next);
  }

  async function analyze(event) {
    event.preventDefault(); if (!file) return;
    setBusy(true); setError(""); setResult(null);
    try { setResult(await submitCropImage(file)); }
    catch(e) { setError(e.message || "Diagnosis service is unavailable."); }
    finally { setBusy(false); }
  }

  return <section id="crop-doctor" className="mx-auto max-w-7xl px-5 py-16">
    <div className="grid gap-8 lg:grid-cols-[1fr_0.9fr] lg:items-center">
      <div><p className="flex items-center gap-2 text-sm font-bold uppercase tracking-widest text-green-700"><Leaf size={16}/> Smart farming support</p>
        <h2 className="mt-3 text-3xl font-extrabold text-green-950 sm:text-4xl">Crop Doctor</h2>
        <p className="mt-3 max-w-xl leading-7 text-slate-600">Upload a clear leaf photo to receive a preliminary classification from the configured research model. The model covers a limited set of crop classes and is not validated for all Sri Lankan field conditions.</p>
        <div className="mt-5 flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950"><CircleAlert className="mt-0.5 shrink-0" size={18}/><p><strong>Important:</strong> A model output is not a confirmed diagnosis. Scores are not calibrated probabilities. Do not choose pesticide or treatment from this result alone; confirm with an agricultural extension officer.</p></div>
      </div>
      <form onSubmit={analyze} className="rounded-2xl border border-green-100 bg-white p-5 shadow-sm sm:p-6">
        <label className="flex min-h-48 cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-green-200 bg-green-50/60 p-5 text-center hover:bg-green-50">
          {preview ? <img src={preview} alt="Selected crop preview" className="max-h-56 rounded-lg object-contain"/> : <><UploadCloud size={34} className="text-green-700"/><span className="mt-3 font-bold text-green-950">Choose a crop photo</span><span className="mt-1 text-xs text-slate-500">JPG, PNG or WebP · up to 8 MB</span></>}
          <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={e=>chooseFile(e.target.files?.[0] || null)}/>
        </label>
        {file && <p className="mt-3 truncate text-sm text-slate-600">{file.name} · {(file.size/1024/1024).toFixed(2)} MB</p>}
        {error && <p role="alert" className="mt-3 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">{error}</p>}
        {result?.prediction && <div role="status" className="mt-4 rounded-xl border border-green-200 bg-green-50 p-4">
          <p className="text-xs font-bold uppercase tracking-wide text-green-800">Preliminary model output</p>
          <p className="mt-2 text-lg font-extrabold text-green-950">{readableLabel(result.prediction.label)}</p>
          <p className="mt-1 text-sm text-green-900">Model score: {(result.prediction.score*100).toFixed(1)}%</p>
          {result.status==="needs_review" && <p className="mt-2 text-sm font-semibold text-amber-800">Low model score — expert review is especially important.</p>}
          {result.alternatives?.length>0 && <div className="mt-3 border-t border-green-200 pt-3"><p className="text-xs font-bold text-slate-700">Other possible classes</p>{result.alternatives.map(item=><p key={item.label} className="mt-1 text-sm text-slate-700">{readableLabel(item.label)} · {(item.score*100).toFixed(1)}%</p>)}</div>}
          <p className="mt-3 text-xs leading-5 text-slate-600">{result.score_note} {result.field_validation}</p>
        </div>}
        <button type="submit" disabled={!file || busy} className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-green-700 px-4 py-3 font-bold text-white hover:bg-green-800 disabled:cursor-not-allowed disabled:opacity-50"><Camera size={17}/>{busy?"Analyzing image…":"Analyze crop image"}</button>
      </form>
    </div>
  </section>;
}
