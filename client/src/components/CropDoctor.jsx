import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Camera, CircleAlert, Leaf, UploadCloud } from "lucide-react";
import { submitCropImage } from "../services/cropDiagnosisService.js";

const copy = {
  en: {
    eyebrow: "Smart farming support", title: "Crop Doctor",
    intro: "Upload a clear leaf photo to receive a preliminary classification from the configured research model. The model covers a limited set of crop classes and is not validated for all Sri Lankan field conditions.",
    warningTitle: "Important:", warning: "A model output is not a confirmed diagnosis. Scores are not calibrated probabilities. Do not choose pesticide or treatment from this result alone; confirm with an agricultural extension officer.",
    choose: "Choose a crop photo", formats: "JPG, PNG or WebP · up to 8 MB",
    analyze: "Analyze crop image", analyzing: "Analyzing image…",
    fileType: "Please select a JPG, PNG or WebP image.", fileSize: "Image size must be 8 MB or less.",
    output: "Preliminary model output", score: "Model score", low: "Low model score — expert review is especially important.",
    alternatives: "Other possible classes", disclaimer: "Scores are model outputs, not calibrated probabilities or a confirmed diagnosis.",
    field: "Not independently validated for Sri Lankan farms or all local varieties."
  },
  si: {
    eyebrow: "ස්මාර්ට් කෘෂිකර්ම සහාය", title: "Crop Doctor",
    intro: "පත්‍රයක පැහැදිලි ඡායාරූපයක් ලබාදී පර්යේෂණ ආකෘතියෙන් මූලික වර්ගීකරණයක් ලබාගන්න. මෙම ආකෘතියට සීමිත බෝග පන්ති පමණක් ඇතුළත් වන අතර ශ්‍රී ලංකාවේ සියලුම වගා තත්ත්වයන් සඳහා තහවුරු කර නැත.",
    warningTitle: "වැදගත්:", warning: "මෙය තහවුරු කළ රෝග නිර්ණයක් නොවේ. පෙන්වන ලකුණු නිශ්චිත සම්භාවිතාවන් නොවේ. මෙම ප්‍රතිඵලය පමණක් පදනම් කරගෙන පළිබෝධනාශක හෝ ප්‍රතිකාර තෝරා නොගන්න. කෘෂිකර්ම උපදේශක නිලධාරියෙකුගෙන් තහවුරු කරගන්න.",
    choose: "බෝගයේ ඡායාරූපයක් තෝරන්න", formats: "JPG, PNG හෝ WebP · උපරිම 8 MB",
    analyze: "ඡායාරූපය පරීක්ෂා කරන්න", analyzing: "පරීක්ෂා කරමින්…",
    fileType: "JPG, PNG හෝ WebP ඡායාරූපයක් තෝරන්න.", fileSize: "ඡායාරූපයේ ප්‍රමාණය 8 MB හෝ ඊට අඩු විය යුතුයි.",
    output: "ආකෘතියේ මූලික ප්‍රතිඵලය", score: "ආකෘතියේ ලකුණ", low: "ලකුණ අඩුයි — විශේෂඥයෙකුගෙන් තහවුරු කරගැනීම වැදගත්.", alternatives: "වෙනත් විය හැකි පන්ති",
    disclaimer: "මෙම ලකුණු ආකෘතියේ ප්‍රතිඵල පමණි; තහවුරු කළ රෝග නිර්ණයක් නොවේ.",
    field: "ශ්‍රී ලංකාවේ ගොවිබිම් සහ සියලුම දේශීය ප්‍රභේද සඳහා ස්වාධීනව පරීක්ෂා කර නැත."
  },
  ta: {
    eyebrow: "ஸ்மார்ட் விவசாய உதவி", title: "Crop Doctor",
    intro: "இலையின் தெளிவான புகைப்படத்தைப் பதிவேற்றி ஆராய்ச்சி மாதிரியின் ஆரம்ப வகைப்பாட்டைப் பெறுங்கள். இந்த மாதிரி குறைந்த எண்ணிக்கையிலான பயிர் வகைகளை மட்டுமே உள்ளடக்குகிறது; இலங்கையின் அனைத்து வயல் நிலைகளிலும் சரிபார்க்கப்படவில்லை.",
    warningTitle: "முக்கியம்:", warning: "இது உறுதிப்படுத்தப்பட்ட நோயறிதல் அல்ல. மதிப்பெண்கள் அளவுத்திருத்தப்பட்ட நிகழ்தகவுகள் அல்ல. இந்த முடிவை மட்டும் வைத்து பூச்சிக்கொல்லி அல்லது சிகிச்சையைத் தேர்ந்தெடுக்க வேண்டாம். விவசாய விரிவாக்க அதிகாரியிடம் உறுதிப்படுத்துங்கள்.",
    choose: "பயிர் புகைப்படத்தைத் தேர்ந்தெடுக்கவும்", formats: "JPG, PNG அல்லது WebP · அதிகபட்சம் 8 MB",
    analyze: "புகைப்படத்தைப் பகுப்பாய்வு செய்", analyzing: "பகுப்பாய்வு செய்கிறது…",
    fileType: "JPG, PNG அல்லது WebP புகைப்படத்தைத் தேர்ந்தெடுக்கவும்.", fileSize: "படத்தின் அளவு 8 MB அல்லது குறைவாக இருக்க வேண்டும்.",
    output: "மாதிரியின் ஆரம்ப முடிவு", score: "மாதிரி மதிப்பெண்", low: "மாதிரி மதிப்பெண் குறைவு — நிபுணர் பரிசீலனை அவசியம்.",
    alternatives: "மற்ற சாத்தியமான வகைகள்", disclaimer: "இவை மாதிரி மதிப்பெண்கள் மட்டுமே; உறுதிப்படுத்தப்பட்ட நோயறிதல் அல்ல.",
    field: "இலங்கைப் பண்ணைகள் அல்லது அனைத்து உள்ளூர் வகைகளிலும் தனியாகச் சரிபார்க்கப்படவில்லை."
  }
};

function readableLabel(value = "") {
  return value.replaceAll("___", " — ").replaceAll("_", " ").replaceAll("  ", " ").trim();
}

export default function CropDoctor() {
  const { i18n } = useTranslation();
  const lang = (i18n.resolvedLanguage || "en").slice(0, 2);
  const t = copy[lang] || copy.en;
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!file) { setPreview(""); return undefined; }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  function chooseFile(next) {
    setError("");
    setResult(null);
    if (!next) { setFile(null); return; }
    if (!["image/jpeg", "image/png", "image/webp"].includes(next.type)) {
      setFile(null); setError(t.fileType); return;
    }
    if (next.size > 8 * 1024 * 1024) {
      setFile(null); setError(t.fileSize); return;
    }
    setFile(next);
  }

  async function analyze(event) {
    event.preventDefault();
    if (!file) return;
    setBusy(true); setError(""); setResult(null);
    try { setResult(await submitCropImage(file)); }
    catch (e) { setError(e.message || "Diagnosis service is unavailable."); }
    finally { setBusy(false); }
  }

  return <section id="crop-doctor" className="mx-auto max-w-7xl px-5 py-16">
    <div className="grid gap-8 lg:grid-cols-[1fr_0.9fr] lg:items-center">
      <div>
        <p className="flex items-center gap-2 text-sm font-bold uppercase tracking-widest text-green-700"><Leaf size={16}/>{t.eyebrow}</p>
        <h2 className="mt-3 text-3xl font-extrabold text-green-950 sm:text-4xl">{t.title}</h2>
        <p className="mt-3 max-w-xl leading-7 text-slate-600">{t.intro}</p>
        <div className="mt-5 flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
          <CircleAlert className="mt-0.5 shrink-0" size={18}/>
          <p><strong>{t.warningTitle}</strong> {t.warning}</p>
        </div>
      </div>
      <form onSubmit={analyze} className="rounded-2xl border border-green-100 bg-white p-5 shadow-sm sm:p-6">
        <label className="flex min-h-48 cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-green-200 bg-green-50/60 p-5 text-center hover:bg-green-50">
          {preview ? <img src={preview} alt="Selected crop preview" className="max-h-56 rounded-lg object-contain"/> : <>
            <UploadCloud size={34} className="text-green-700"/>
            <span className="mt-3 font-bold text-green-950">{t.choose}</span>
            <span className="mt-1 text-xs text-slate-500">{t.formats}</span>
          </>}
          <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={e => chooseFile(e.target.files?.[0] || null)}/>
        </label>
        {file && <p className="mt-3 truncate text-sm text-slate-600">{file.name} · {(file.size / 1024 / 1024).toFixed(2)} MB</p>}
        {error && <p role="alert" className="mt-3 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">{error}</p>}
        {result?.prediction && <div role="status" className="mt-4 rounded-xl border border-green-200 bg-green-50 p-4">
          <p className="text-xs font-bold uppercase tracking-wide text-green-800">{t.output}</p>
          <p className="mt-2 text-lg font-extrabold text-green-950">{readableLabel(result.prediction.label)}</p>
          <p className="mt-1 text-sm text-green-900">{t.score}: {(result.prediction.score * 100).toFixed(1)}%</p>
          {result.status === "needs_review" && <p className="mt-2 text-sm font-semibold text-amber-800">{t.low}</p>}
          {result.alternatives?.length > 0 && <div className="mt-3 border-t border-green-200 pt-3">
            <p className="text-xs font-bold text-slate-700">{t.alternatives}</p>
            {result.alternatives.map(item => <p key={item.label} className="mt-1 text-sm text-slate-700">{readableLabel(item.label)} · {(item.score * 100).toFixed(1)}%</p>)}
          </div>}
          <p className="mt-3 text-xs leading-5 text-slate-600">{t.disclaimer} {t.field}</p>
        </div>}
        <button type="submit" disabled={!file || busy} className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-green-700 px-4 py-3 font-bold text-white hover:bg-green-800 disabled:cursor-not-allowed disabled:opacity-50">
          <Camera size={17}/>{busy ? t.analyzing : t.analyze}
        </button>
      </form>
    </div>
  </section>;
}
