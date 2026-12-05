import { useTranslation } from "react-i18next";
import { Sprout, Languages } from "lucide-react";

const languages = [
  { code: "en", label: "English" },
  { code: "si", label: "සිංහල" },
  { code: "ta", label: "தமிழ்" },
];

export default function App() {
  const { t, i18n } = useTranslation();
  return (
    <main className="min-h-screen bg-gradient-to-br from-green-50 via-white to-amber-50 text-slate-800">
      <header className="mx-auto flex max-w-7xl items-center justify-between px-5 py-5">
        <a href="/" className="flex items-center gap-2 font-bold text-green-800">
          <Sprout aria-hidden="true" /><span>AgriConnect</span>
        </a>
        <label className="flex items-center gap-2 rounded-full border border-green-100 bg-white px-3 py-2 text-sm shadow-sm">
          <Languages size={17} aria-hidden="true" />
          <span className="sr-only">Language</span>
          <select className="bg-transparent outline-none" value={i18n.resolvedLanguage || "en"} onChange={(event) => i18n.changeLanguage(event.target.value)} aria-label="Select language">
            {languages.map((language) => <option key={language.code} value={language.code}>{language.label}</option>)}
          </select>
        </label>
      </header>
      <section className="mx-auto flex min-h-[70vh] max-w-5xl flex-col items-center justify-center px-5 py-16 text-center">
        <span className="mb-5 rounded-full bg-green-100 px-4 py-2 text-sm font-semibold text-green-800">{t("welcome.eyebrow")}</span>
        <h1 className="max-w-3xl text-4xl font-extrabold tracking-tight text-green-950 sm:text-6xl">{t("welcome.title")}</h1>
        <p className="mt-6 max-w-2xl text-lg leading-8 text-slate-600">{t("welcome.description")}</p>
        <p className="mt-10 text-sm font-medium text-green-800">{t("welcome.status")}</p>
      </section>
    </main>
  );
}
