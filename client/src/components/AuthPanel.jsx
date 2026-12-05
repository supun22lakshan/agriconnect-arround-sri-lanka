import { useState } from "react";
import { Leaf, LoaderCircle, X, Sprout, ShieldCheck, ShoppingBasket, ArrowRight, CheckCircle2 } from "lucide-react";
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
    if (isRegister && !/^\\+?[0-9\\s-]{9,20}$/.test(values.phone)) errors.phone = "Enter a valid phone number.";
    if (isRegister && values.role === "customer" && !(/^\\d{9}[VXvx]$/.test(values.nic) || /^\\d{12}$/.test(values.nic))) errors.nic = "Enter a supported Sri Lankan NIC format.";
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

  const field = "auth-input";
  const label = "auth-label";
  return (
    <section className="auth-shell">
      <aside className="auth-story">
        <div className="auth-story-top"><span className="auth-brand-mark"><Sprout size={22}/></span><span>AgriConnect</span><span className="auth-country">SRI LANKA</span></div>
        <div className="auth-story-copy">
          <span className="auth-kicker"><Leaf size={14}/> GROW TOGETHER</span>
          <h2>{isRegister ? "Your next harvest of opportunity starts here." : "Good to see you again."}</h2>
          <p>One trusted place for farmers, families and businesses to connect through better food trade.</p>
          <div className="auth-benefits">
            <div><span><ShieldCheck size={18}/></span><p><strong>Trusted connections</strong><small>Farmer profiles and marketplace safeguards</small></p></div>
            <div><span><ShoppingBasket size={18}/></span><p><strong>Fairer food trade</strong><small>Discover produce and compare local offers</small></p></div>
            <div><span><Sprout size={18}/></span><p><strong>Built for local growers</strong><small>Designed around Sri Lankan agriculture</small></p></div>
          </div>
        </div>
        <div className="auth-story-footer"><span>FRESH FROM LOCAL FARMS</span><span>·</span><span>CONNECTED ACROSS SRI LANKA</span></div>
      </aside>

      <div className="auth-form-panel">
        <div className="auth-mobile-brand"><span className="auth-brand-mark"><Sprout size={20}/></span><strong>AgriConnect</strong></div>
        <div className="auth-form-head">
          <div><span className="auth-form-eyebrow">{isRegister ? "JOIN THE COMMUNITY" : "YOUR AGRICONNECT ACCOUNT"}</span><h3>{isRegister ? "Create your account" : "Welcome back"}</h3><p>{isRegister ? "A few details to get your journey growing." : "Sign in to continue to your marketplace workspace."}</p></div>
          {onCancel && <button type="button" onClick={onCancel} aria-label="Close" className="auth-close"><X size={19}/></button>}
        </div>

        <div className="auth-tabs" role="tablist" aria-label="Account access">
          <button type="button" role="tab" aria-selected={!isRegister} onClick={()=>{setMode("login");setError("");}}>Log in</button>
          <button type="button" role="tab" aria-selected={isRegister} onClick={()=>{setMode("register");setError("");}}>Create account</button>
        </div>
        {error && <p role="alert" className="auth-error">{error}</p>}

        <form onSubmit={submit} className="auth-fields">
          {isRegister && <label className={label}>Full name<input className={field} value={values.name} onChange={e=>update("name",e.target.value)} autoComplete="name" placeholder="Your full name"/>{fieldErrors.name && <span className="auth-field-error">{fieldErrors.name}</span>}</label>}
          <label className={label}>Email address<input type="email" className={field} value={values.email} onChange={e=>update("email",e.target.value)} autoComplete="email" placeholder="you@example.com"/>{fieldErrors.email && <span className="auth-field-error">{fieldErrors.email}</span>}</label>
          <label className={label}>Password<input type="password" className={field} value={values.password} onChange={e=>update("password",e.target.value)} autoComplete={isRegister?"new-password":"current-password"} placeholder="Enter your password"/>{isRegister && <span className="auth-hint">Use at least 10 characters.</span>}{fieldErrors.password && <span className="auth-field-error">{fieldErrors.password}</span>}</label>
          {isRegister && <>
            <label className={label}>I want to join as<select className={field} value={values.role} onChange={e=>update("role",e.target.value)}><option value="farmer">Farmer / Producer</option><option value="customer">Customer / Buyer</option></select></label>
            <label className={label}>Phone number<input type="tel" className={field} value={values.phone} onChange={e=>update("phone",e.target.value)} placeholder="+94 7X XXX XXXX" autoComplete="tel"/>{fieldErrors.phone && <span className="auth-field-error">{fieldErrors.phone}</span>}</label>
            {values.role === "customer" ? <>
              <label className={label}>Buyer type<select className={field} value={values.customerType} onChange={e=>update("customerType",e.target.value)}><option value="retail">Retail buyer</option><option value="wholesale">Wholesale buyer</option></select></label>
              <label className={label}>Sri Lankan NIC<input className={field} value={values.nic} onChange={e=>update("nic",e.target.value)} placeholder="Old or new NIC format"/>{fieldErrors.nic && <span className="auth-field-error">{fieldErrors.nic}</span>}<span className="auth-hint">Format is checked only; this does not verify identity.</span></label>
            </> : <>
              <label className={label}>Farm or business name<input className={field} value={values.farmName} onChange={e=>update("farmName",e.target.value)} placeholder="Your farm name"/></label>
              <div className="auth-two-col"><label className={label}>District<select className={field} value={values.district} onChange={e=>update("district",e.target.value)}><option value="">Select district</option>{districts.map(x=><option key={x}>{x}</option>)}</select></label><label className={label}>Province<select className={field} value={values.province} onChange={e=>update("province",e.target.value)}><option value="">Select province</option>{provinces.map(x=><option key={x}>{x}</option>)}</select></label></div>
              {fieldErrors.farm && <span className="auth-field-error">{fieldErrors.farm}</span>}
              <p className="auth-note">Farmer accounts remain pending until an administrator verifies the farm profile. Product publishing is enabled after approval.</p>
            </>}
            <label className={label}>Preferred language<select className={field} value={values.preferredLanguage} onChange={e=>update("preferredLanguage",e.target.value)}><option value="en">English</option><option value="si">සිංහල</option><option value="ta">தமிழ்</option></select></label>
          </>}
          <button type="submit" disabled={busy} className="auth-submit">{busy ? <><LoaderCircle size={18} className="animate-spin"/> Please wait…</> : <>{isRegister ? "Create my account" : "Log in to AgriConnect"} <ArrowRight size={18}/></>}</button>
        </form>
        <p className="auth-secure"><CheckCircle2 size={15}/> Your account details are handled through the secure AgriConnect sign-in service.</p>
      </div>
    </section>
  );
}
