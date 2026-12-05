import { useState } from "react";
import { Leaf, LoaderCircle, X } from "lucide-react";
import { loginAccount, registerAccount } from "../services/authService.js";

const districts = ["Ampara","Anuradhapura","Badulla","Batticaloa","Colombo","Galle","Gampaha","Hambantota","Jaffna","Kalutara","Kandy","Kegalle","Kilinochchi","Kurunegala","Mannar","Matale","Matara","Monaragala","Mullaitivu","Nuwara Eliya","Polonnaruwa","Puttalam","Ratnapura","Trincomalee","Vavuniya"];
const provinces = ["Central","Eastern","North Central","Northern","North Western","Sabaragamuwa","Southern","Uva","Western"];

export default function AuthPanel({ onSuccess, onCancel }) {
  const [mode, setMode] = useState("login");
  const [values, setValues] = useState({ name:"", email:"", password:"", role:"farmer", phone:"", customerType:"retail", nic:"", farmName:"", district:"", province:"", preferredLanguage:"en" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const isRegister = mode === "register";
  const update = (key, value) => { setValues((old) => ({ ...old, [key]: value })); setFieldErrors((old) => ({ ...old, [key]: "" })); };

  async function submit(event) {
    event.preventDefault(); setError("");
    const errors = {};
    if (isRegister && values.name.trim().length < 2) errors.name = "Enter your full name.";
    if (!values.email.trim()) errors.email = "Enter your email.";
    if (values.password.length < (isRegister ? 10 : 1)) errors.password = isRegister ? "Use at least 10 characters." : "Enter your password.";
    if (isRegister && !/^\+?[0-9\s-]{9,20}$/.test(values.phone)) errors.phone = "Enter a valid phone number.";
    if (isRegister && values.role === "customer" && !(/^\d{9}[VXvx]$/.test(values.nic) || /^\d{12}$/.test(values.nic))) errors.nic = "Enter a supported Sri Lankan NIC format.";
    if (isRegister && values.role === "farmer" && (!values.farmName.trim() || !values.district || !values.province)) errors.farm = "Complete all farm details.";
    setFieldErrors(errors);
    if (Object.keys(errors).length) return;
    setBusy(true);
    try {
      const result = isRegister
        ? await registerAccount({
            name: values.name.trim(), email: values.email.trim(), password: values.password,
            role: values.role, phone: values.phone.trim(), preferredLanguage: values.preferredLanguage,
            ...(values.role === "customer" ? { customerType: values.customerType, nic: values.nic.toUpperCase() } : { farm: { name: values.farmName.trim(), district: values.district, province: values.province } }),
          })
        : await loginAccount({ email: values.email.trim(), password: values.password });
      onSuccess?.(result.user);
    } catch (requestError) {
      setError(requestError.message || "Authentication could not be completed.");
      if (requestError.details?.length) setFieldErrors(Object.fromEntries(requestError.details.map((item) => [item.field.split(".")[0], item.message])));
    } finally { setBusy(false); }
  }

  const field = "mt-1 w-full rounded-xl border border-slate-200 px-3 py-3 text-sm outline-none focus:border-green-600 focus:ring-2 focus:ring-green-100";
  const label = "block text-sm font-semibold text-slate-700";
  return (
    <section className="mx-auto max-w-2xl rounded-3xl border border-green-100 bg-white p-6 shadow-lg sm:p-8">
      <div className="flex items-start justify-between gap-3">
        <div><p className="flex items-center gap-2 text-sm font-bold uppercase tracking-widest text-green-700"><Leaf size={16}/> AgriConnect account</p><h2 className="mt-2 text-2xl font-extrabold text-green-950">{isRegister ? "Create your account" : "Welcome back"}</h2><p className="mt-1 text-sm text-slate-500">{isRegister ? "Join farmers and buyers across Sri Lanka." : "Sign in to continue to your workspace."}</p></div>
        {onCancel && <button type="button" onClick={onCancel} aria-label="Close" className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"><X size={18}/></button>}
      </div>
      <div className="mt-6 grid grid-cols-2 rounded-xl bg-green-50 p-1 text-sm font-semibold"><button type="button" onClick={()=>{setMode("login");setError("");}} className={`rounded-lg px-3 py-2 ${!isRegister?"bg-white text-green-900 shadow-sm":"text-slate-500"}`}>Log in</button><button type="button" onClick={()=>{setMode("register");setError("");}} className={`rounded-lg px-3 py-2 ${isRegister?"bg-white text-green-900 shadow-sm":"text-slate-500"}`}>Register</button></div>
      {error && <p role="alert" className="mt-5 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      <form onSubmit={submit} className="mt-6 space-y-4">
        {isRegister && <label className={label}>Full name<input className={field} value={values.name} onChange={e=>update("name",e.target.value)} autoComplete="name"/>{fieldErrors.name && <span className="text-xs text-red-600">{fieldErrors.name}</span>}</label>}
        <label className={label}>Email address<input type="email" className={field} value={values.email} onChange={e=>update("email",e.target.value)} autoComplete="email"/>{fieldErrors.email && <span className="text-xs text-red-600">{fieldErrors.email}</span>}</label>
        <label className={label}>Password<input type="password" className={field} value={values.password} onChange={e=>update("password",e.target.value)} autoComplete={isRegister?"new-password":"current-password"}/>{isRegister && <span className="mt-1 block text-xs font-normal text-slate-500">At least 10 characters.</span>}{fieldErrors.password && <span className="text-xs text-red-600">{fieldErrors.password}</span>}</label>
        {isRegister && <>
          <label className={label}>Account type<select className={field} value={values.role} onChange={e=>update("role",e.target.value)}><option value="farmer">Farmer</option><option value="customer">Customer / Buyer</option></select></label>
          <label className={label}>Phone number<input type="tel" className={field} value={values.phone} onChange={e=>update("phone",e.target.value)} placeholder="+94…"/>{fieldErrors.phone && <span className="text-xs text-red-600">{fieldErrors.phone}</span>}</label>
          {values.role === "customer" ? <>
            <label className={label}>Customer type<select className={field} value={values.customerType} onChange={e=>update("customerType",e.target.value)}><option value="retail">Retail buyer</option><option value="wholesale">Wholesale buyer</option></select></label>
            <label className={label}>Sri Lankan NIC<input className={field} value={values.nic} onChange={e=>update("nic",e.target.value)} placeholder="Old or new NIC format"/>{fieldErrors.nic && <span className="text-xs text-red-600">{fieldErrors.nic}</span>}<span className="mt-1 block text-xs font-normal text-slate-500">Format is checked only; this does not verify identity.</span></label>
          </> : <>
            <label className={label}>Farm name<input className={field} value={values.farmName} onChange={e=>update("farmName",e.target.value)}/></label>
            <div className="grid gap-4 sm:grid-cols-2"><label className={label}>District<select className={field} value={values.district} onChange={e=>update("district",e.target.value)}><option value="">Select district</option>{districts.map(x=><option key={x}>{x}</option>)}</select></label><label className={label}>Province<select className={field} value={values.province} onChange={e=>update("province",e.target.value)}><option value="">Select province</option>{provinces.map(x=><option key={x}>{x}</option>)}</select></label></div>
            {fieldErrors.farm && <span className="text-xs text-red-600">{fieldErrors.farm}</span>}
            <p className="rounded-xl bg-amber-50 p-3 text-xs text-amber-900">Farmer accounts remain pending until an administrator verifies the farm profile. Product publishing is enabled after verification.</p>
          </>}
          <label className={label}>Preferred language<select className={field} value={values.preferredLanguage} onChange={e=>update("preferredLanguage",e.target.value)}><option value="en">English</option><option value="si">සිංහල</option><option value="ta">தமிழ்</option></select></label>
        </>}
        <button type="submit" disabled={busy} className="flex w-full items-center justify-center gap-2 rounded-xl bg-green-700 px-5 py-3 font-bold text-white hover:bg-green-800 disabled:opacity-60">{busy && <LoaderCircle size={17} className="animate-spin"/>}{busy ? "Please wait…" : isRegister ? "Create account" : "Log in"}</button>
      </form>
    </section>
  );
}
