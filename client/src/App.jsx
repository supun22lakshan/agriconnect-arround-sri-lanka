import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Languages, Leaf, Search, Sprout, MapPin, ShoppingBasket, RefreshCw, UserRound, LogOut, LayoutDashboard, PlusCircle, SlidersHorizontal, X, Heart, ArrowLeftRight } from "lucide-react";
import AuthPanel from "./components/AuthPanel.jsx";
import FarmerDashboard from "./components/FarmerDashboard.jsx";
import AddProductForm from "./components/AddProductForm.jsx";
import AdminDashboard from "./components/AdminDashboard.jsx";
import NewsFeed from "./components/NewsFeed.jsx";
import DistributionCenterMap from "./components/DistributionCenterMap.jsx";
import CropDoctor from "./components/CropDoctor.jsx";
import { fetchCurrentUser, logoutAccount } from "./services/authService.js";
import { fetchProducts } from "./services/productService.js";
import CustomerOrders from "./components/CustomerOrders.jsx";
import LiveBidding from "./components/LiveBidding.jsx";
import NotificationBell from "./components/NotificationBell.jsx";
import SavedProducts from "./components/SavedProducts.jsx";
import { fetchSavedProducts, saveProduct, removeSavedProduct } from "./services/savedProductService.js";

const languages = [
  { code: "en", label: "English" },
  { code: "si", label: "සිංහල" },
  { code: "ta", label: "தமிழ்" },
];

const initialFilters = { q: "", category: "", district: "", minPrice: "", maxPrice: "", minStock: "", customerType: "retail", sort: "newest" };

function ProductCard({ product, customerType, canOrder, canSave, isSaved, onToggleSave, isCompared, onToggleCompare, onBuy }) {
  const price = customerType === "wholesale" ? product.wholesalePrice : product.retailPrice;
  return (
    <article className="overflow-hidden rounded-2xl border border-green-100 bg-white shadow-sm transition hover:-translate-y-1 hover:shadow-lg">
      <div className="relative aspect-[4/3] bg-green-50">
        <img src={product.images?.[0]?.url} alt={product.title} className="h-full w-full object-cover" loading="lazy" />
        {canSave && <button type="button" onClick={() => onToggleSave(product)} aria-label={isSaved ? `Remove ${product.title} from saved produce` : `Save ${product.title}`} aria-pressed={isSaved} className={`absolute right-3 top-3 inline-flex h-10 w-10 items-center justify-center rounded-full bg-white/95 shadow-md transition hover:scale-105 ${isSaved ? "text-rose-600" : "text-slate-600"}`}><Heart size={19} fill={isSaved ? "currentColor" : "none"} /></button>}
      </div>
      <div className="p-5">
        <div className="flex items-start justify-between gap-3">
          <h3 className="font-bold text-slate-900">{product.title}</h3>
          <span className="rounded-full bg-green-100 px-2.5 py-1 text-xs font-semibold text-green-800">{product.category}</span>
        </div>
        <p className="mt-2 flex items-center gap-1 text-sm text-slate-500"><MapPin size={14} />{product.district}</p>
        {product.farmerRating?.reviewCount > 0 && <p className="mt-2 flex items-center gap-1 text-sm font-semibold text-amber-700"><span aria-hidden="true">★</span>{product.farmerRating.averageRating.toFixed(1)} <span className="font-normal text-slate-500">({product.farmerRating.reviewCount} verified reviews)</span></p>}{product.farmerRating?.reviewCount >= 3 && product.farmerRating.averageRating >= 4.5 && <span className="mt-2 inline-flex rounded-full bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-800">Highly rated farmer</span>}
        <p className="mt-4 text-2xl font-extrabold text-green-800">Rs. {Number(price).toLocaleString("en-LK")} <span className="text-sm font-medium text-slate-500">/ {product.unit}</span></p>
        {customerType === "wholesale" && <p className="mt-1 text-xs text-slate-500">Minimum order: {product.wholesaleMinimumQuantity} {product.unit}</p>}
        <p className="mt-3 text-sm text-slate-600">Available: {product.stockQuantity} {product.unit}</p>
        <p className="mt-1 text-xs text-slate-500">Fresh until {new Date(product.freshnessDate).toLocaleDateString()}</p>
        <button type="button" onClick={() => onToggleCompare(product)} aria-pressed={isCompared} className={`mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-semibold transition ${isCompared ? "border-green-700 bg-green-50 text-green-800" : "border-slate-200 text-slate-700 hover:bg-slate-50"}`}><ArrowLeftRight size={16}/>{isCompared ? "Remove from comparison" : "Add to compare"}</button>
        {canOrder && <button type="button" onClick={() => onBuy(product)} className="mt-3 w-full rounded-xl bg-green-700 px-4 py-3 text-sm font-bold text-white transition hover:bg-green-800">Buy this produce</button>}
      </div>
    </article>
  );
}

export default function App() {
  const { t, i18n } = useTranslation();
  const [filters, setFilters] = useState(initialFilters);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [user, setUser] = useState(null);
  const [view, setView] = useState("marketplace");
  const [checkoutProduct, setCheckoutProduct] = useState(null);
  const [pendingCheckout, setPendingCheckout] = useState(null);
  const [savedIds, setSavedIds] = useState([]);
  const [compareProducts, setCompareProducts] = useState([]);
  const [showComparison, setShowComparison] = useState(false);

  async function loadProducts(activeFilters = filters) {
    setLoading(true);
    setError("");
    try {
      const result = await fetchProducts(activeFilters);
      setProducts(result.products || []);
    } catch (requestError) {
      setError(requestError.message || "Could not load products. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { loadProducts(filters); }, []);

  useEffect(() => { fetchCurrentUser().then(async (result) => { setUser(result.user); if (result.user?.role === "customer") { try { const saved = await fetchSavedProducts(); setSavedIds((saved.items || []).filter((entry) => entry.product).map((entry) => entry.product._id)); } catch { setSavedIds([]); } } }).catch(() => setUser(null)); }, []);

  async function handleLogout() {
    try { await logoutAccount(); } finally { setUser(null); setView("marketplace"); }
  }

  function handleAuthSuccess(account) {
    setUser(account);
    if (account.role === "customer") fetchSavedProducts().then((saved) => setSavedIds((saved.items || []).filter((entry) => entry.product).map((entry) => entry.product._id))).catch(() => setSavedIds([]));
    setView(account.role === "admin" ? "admin" : account.role === "farmer" ? "dashboard" : pendingCheckout ? "checkout" : "marketplace");
    if (account.role === "customer" && pendingCheckout) setCheckoutProduct(pendingCheckout);
    setPendingCheckout(null);
    i18n.changeLanguage(account.preferredLanguage || "en");
  }

  function updateFilter(key, value) {
    setFilters((current) => ({ ...current, [key]: value }));
  }

  function submitSearch(event) {
    event.preventDefault();
    loadProducts(filters);
  }

  function toggleCompareProduct(product) {
    if (compareProducts.some((item) => item._id === product._id)) {
      setCompareProducts((current) => current.filter((item) => item._id !== product._id));
      return;
    }
    if (compareProducts.length >= 3) {
      setError("You can compare up to three products at a time.");
      return;
    }
    setCompareProducts((current) => [...current, product]);
  }

  async function toggleSavedProduct(product) {
    const alreadySaved = savedIds.includes(product._id);
    try {
      if (alreadySaved) {
        await removeSavedProduct(product._id);
        setSavedIds((current) => current.filter((id) => id !== product._id));
      } else {
        await saveProduct(product._id);
        setSavedIds((current) => [...current, product._id]);
      }
    } catch (requestError) {
      setError(requestError.message || "Could not update your saved produce.");
    }
  }

  return (
    <main className="app-shell min-h-screen bg-gradient-to-br from-green-50 via-white to-amber-50 text-slate-800">
      <header className="app-header mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-5 py-4">
        <a href="/" className="flex items-center gap-2 font-bold text-green-900"><Sprout aria-hidden="true" /><span>AgriConnect</span></a>
        <label className="flex items-center gap-2 rounded-full border border-green-100 bg-white px-3 py-2 text-sm shadow-sm">
          <Languages size={17} aria-hidden="true" /><span className="sr-only">Language</span>
          <select className="bg-transparent outline-none" value={i18n.resolvedLanguage || "en"} onChange={(event) => i18n.changeLanguage(event.target.value)} aria-label="Select language">
            {languages.map((language) => <option key={language.code} value={language.code}>{language.label}</option>)}
          </select>
        </label>
        <nav className="flex flex-wrap items-center gap-2 text-sm">
          <button type="button" onClick={() => setView("marketplace")} className="rounded-lg px-3 py-2 font-semibold text-green-900 hover:bg-green-50">Marketplace</button>
          <a href="#live-bidding" className="rounded-lg px-3 py-2 font-semibold text-green-900 hover:bg-green-50">Live bidding</a>
          {user?.role === "customer" && <button type="button" onClick={() => setView("saved")} className="inline-flex items-center gap-1 rounded-lg px-3 py-2 font-semibold text-green-900 hover:bg-green-50"><Heart size={15}/> Saved</button>}
          {user?.role === "customer" && <button type="button" onClick={() => setView("orders")} className="inline-flex items-center gap-1 rounded-lg px-3 py-2 font-semibold text-green-900 hover:bg-green-50"><ShoppingBasket size={15}/> My orders</button>}
          {user?.role === "admin" && <button type="button" onClick={() => setView("admin")} className="inline-flex items-center gap-1 rounded-lg px-3 py-2 font-semibold text-green-900 hover:bg-green-50"><LayoutDashboard size={15}/> Admin</button>}
          {user?.role === "farmer" && <>
            <button type="button" onClick={() => setView("dashboard")} className="inline-flex items-center gap-1 rounded-lg px-3 py-2 font-semibold text-green-900 hover:bg-green-50"><LayoutDashboard size={15}/> Dashboard</button>
            {user.farmerVerification === "verified" && <button type="button" onClick={() => setView("add")} className="inline-flex items-center gap-1 rounded-lg bg-green-700 px-3 py-2 font-semibold text-white hover:bg-green-800"><PlusCircle size={15}/> Add produce</button>}
          </>}
          {user && <NotificationBell onNavigate={(link) => { if (link === "/orders") setView(user.role === "farmer" ? "dashboard" : "orders"); else if (link === "/dashboard") setView("dashboard"); else if (link === "/saved" && user.role === "customer") setView("saved"); else setView("marketplace"); }} />}
          {user ? <button type="button" onClick={handleLogout} className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-2 font-semibold text-slate-700 hover:bg-slate-50"><LogOut size={15}/> Log out</button> : <button type="button" onClick={() => setView("auth")} className="inline-flex items-center gap-1 rounded-lg bg-green-700 px-3 py-2 font-semibold text-white hover:bg-green-800"><UserRound size={15}/> Log in / Register</button>}
        </nav>
      </header>

      {view === "auth" ? <div className="mx-auto max-w-7xl px-5 py-12"><AuthPanel onSuccess={handleAuthSuccess} onCancel={() => { setPendingCheckout(null); setView("marketplace"); }} /></div> :
       view === "checkout" && user?.role === "customer" ? <CustomerOrders user={user} product={checkoutProduct} onBack={() => { setCheckoutProduct(null); setView("marketplace"); }} /> :
       view === "orders" && user?.role === "customer" ? <CustomerOrders user={user} onBack={() => setView("marketplace")} /> :
       view === "saved" && user?.role === "customer" ? <SavedProducts onBack={() => setView("marketplace")} onBrowse={() => setView("marketplace")} /> :
       view === "admin" && user?.role === "admin" ? <AdminDashboard /> :
       view === "dashboard" && user?.role === "farmer" ? (user.farmerVerification === "verified" ? <FarmerDashboard user={user} /> : <section className="mx-auto max-w-3xl px-5 py-24 text-center"><div className="rounded-3xl border border-amber-200 bg-amber-50 p-8"><Sprout className="mx-auto text-amber-700" size={38}/><h1 className="mt-4 text-2xl font-extrabold text-amber-950">{user.farmerVerification === "rejected" ? "Farmer verification needs attention" : "Farmer verification pending"}</h1><p className="mt-2 text-amber-900">{user.farmerVerification === "rejected" ? "Your application was not approved. Review the administrator note below and update your submitted details before contacting support." : "Your farmer profile is awaiting administrator verification. Product publishing becomes available after approval."}</p><p className="mt-3 text-sm text-amber-800">Current status: {user.farmerVerification || "pending"}</p>{user.farmerVerificationNote && <p className="mt-3 rounded-xl bg-white/70 p-3 text-left text-sm text-amber-950"><strong>Administrator note:</strong> {user.farmerVerificationNote}</p>}</div></section>) :
       view === "add" && user?.role === "farmer" && user.farmerVerification === "verified" ? <div className="mx-auto max-w-5xl px-5 py-10"><AddProductForm onCreated={() => setView("dashboard")} onCancel={() => setView("dashboard")} /></div> : <>
      <section className="hero-section relative isolate overflow-hidden px-5 py-16 text-white sm:py-20 lg:py-24">
        <div className="hero-glow" aria-hidden="true" />
        <div className="hero-inner mx-auto grid max-w-7xl items-center gap-10 lg:grid-cols-[1fr_1.05fr]">
          <div className="hero-copy relative z-10">
            <span className="hero-eyebrow inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm"><Leaf size={16} /> {t("welcome.eyebrow")}</span>
            <h1 className="mt-7 max-w-3xl text-4xl font-extrabold tracking-tight sm:text-6xl">{t("welcome.title")}</h1>
            <p className="mt-6 max-w-2xl text-lg leading-8 text-green-50/85">{t("welcome.description")}</p>
            <div className="mt-9 flex flex-wrap items-center gap-3">
              <a href="#marketplace" className="hero-cta inline-flex items-center gap-2 rounded-xl px-6 py-3 font-bold"><ShoppingBasket size={18} /> Explore marketplace</a>
              <span className="hero-trust inline-flex items-center gap-2 text-sm"><Sprout size={17}/> Connecting local growers islandwide</span>
            </div>
          </div>
          <div className="hero-art-wrap relative">
            <img className="hero-art" src="https://images.pexels.com/photos/4975353/pexels-photo-4975353.jpeg?auto=compress&cs=tinysrgb&w=1600" alt="Farmer holding a basket filled with freshly harvested vegetables in a garden" fetchPriority="high" decoding="async" />
            <div className="hero-art-caption"><span className="hero-caption-icon"><Sprout size={18}/></span><span><strong>Fresh from local farms</strong><small>Better connections. Fairer opportunities.</small><a className="hero-photo-credit" href="https://www.pexels.com/photo/farmer-holding-basket-with-fresh-harvest-of-fruits-and-vegetables-4975353/" target="_blank" rel="noreferrer">Photo by Gustavo Fring / Pexels</a></span></div>
          </div>
        </div>
      </section>

      <section id="marketplace" className="mx-auto max-w-7xl px-5 py-16">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div><p className="text-sm font-bold uppercase tracking-widest text-green-700">From local farms</p><h2 className="mt-2 text-3xl font-extrabold text-green-950">Fresh from the harvest</h2><p className="mt-2 text-slate-600">Discover available produce from verified farmers across Sri Lanka. Search by name, compare prices and check stock before ordering.</p></div>
          <span className="rounded-full bg-green-100 px-4 py-2 text-sm font-semibold text-green-800">{products.length} products</span>
        </div>

        <form onSubmit={submitSearch} className="mb-8 rounded-2xl border border-green-100 bg-white p-4 shadow-sm">
          <div className="mb-4 flex items-center gap-2 text-sm font-bold text-green-900"><SlidersHorizontal size={17} /> Search and refine produce</div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <label className="text-sm font-semibold text-slate-700 lg:col-span-2">Search produce
              <input className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2.5" placeholder="Search by produce, details or district" value={filters.q} onChange={(e) => updateFilter("q", e.target.value)} maxLength={80} />
            </label>
            <label className="text-sm font-semibold text-slate-700">Buying type
              <select className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5" value={filters.customerType} onChange={(e) => updateFilter("customerType", e.target.value)}>
                <option value="retail">Retail</option><option value="wholesale">Wholesale</option>
              </select>
            </label>
            <label className="text-sm font-semibold text-slate-700">Category
              <input className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2.5" placeholder="e.g. Vegetables" value={filters.category} onChange={(e) => updateFilter("category", e.target.value)} maxLength={80} />
            </label>
            <label className="text-sm font-semibold text-slate-700">District
              <input className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2.5" placeholder="e.g. Trincomalee" value={filters.district} onChange={(e) => updateFilter("district", e.target.value)} maxLength={80} />
            </label>
            <label className="text-sm font-semibold text-slate-700">Minimum price (Rs.)
              <input type="number" min="0" step="0.01" className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2.5" placeholder="No minimum" value={filters.minPrice} onChange={(e) => updateFilter("minPrice", e.target.value)} />
            </label>
            <label className="text-sm font-semibold text-slate-700">Maximum price (Rs.)
              <input type="number" min="0" step="0.01" className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2.5" placeholder="No maximum" value={filters.maxPrice} onChange={(e) => updateFilter("maxPrice", e.target.value)} />
            </label>
            <label className="text-sm font-semibold text-slate-700">Minimum available stock
              <input type="number" min="0" step="0.1" className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2.5" placeholder="Any quantity" value={filters.minStock} onChange={(e) => updateFilter("minStock", e.target.value)} />
            </label>
            <label className="text-sm font-semibold text-slate-700">Sort by
              <select className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5" value={filters.sort} onChange={(e) => updateFilter("sort", e.target.value)}>
                <option value="newest">Recently added</option><option value="price_asc">Price: low to high</option><option value="price_desc">Price: high to low</option><option value="freshest">Freshness: ending soonest</option>
              </select>
            </label>
          </div>
          <div className="mt-4 flex flex-wrap gap-3">
            <button type="submit" disabled={loading} className="inline-flex items-center justify-center gap-2 rounded-lg bg-green-700 px-5 py-3 font-bold text-white hover:bg-green-800 disabled:opacity-60"><Search size={17} /> Apply filters</button>
            <button type="button" onClick={() => { setFilters(initialFilters); loadProducts(initialFilters); }} disabled={loading} className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 px-5 py-3 font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"><X size={16} /> Clear filters</button>
          </div>
        </form>

        {compareProducts.length > 0 && <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-green-200 bg-green-50 p-4">
          <div><p className="font-bold text-green-950">Compare products <span className="ml-1 rounded-full bg-white px-2 py-0.5 text-xs">{compareProducts.length}/3</span></p><p className="mt-1 text-sm text-green-800">Select up to three produce listings to compare side by side.</p></div>
          <div className="flex flex-wrap gap-2"><button type="button" onClick={() => setShowComparison((value) => !value)} className="inline-flex items-center gap-2 rounded-lg bg-green-700 px-4 py-2.5 text-sm font-bold text-white hover:bg-green-800"><ArrowLeftRight size={16}/>{showComparison ? "Hide comparison" : "Compare now"}</button><button type="button" onClick={() => { setCompareProducts([]); setShowComparison(false); }} className="rounded-lg border border-green-200 bg-white px-4 py-2.5 text-sm font-semibold text-green-900 hover:bg-green-100">Clear</button></div>
        </div>}
        {showComparison && compareProducts.length > 0 && <div className="mb-8 overflow-x-auto rounded-2xl border border-green-100 bg-white p-4 shadow-sm">
          <h3 className="mb-4 text-xl font-extrabold text-green-950">Side-by-side comparison</h3>
          <table className="w-full min-w-[640px] border-collapse text-left text-sm">
            <thead><tr><th className="w-36 border-b border-slate-200 p-3 text-slate-500">Details</th>{compareProducts.map((item) => <th key={item._id} className="border-b border-slate-200 p-3 align-top"><div className="font-bold text-slate-900">{item.title}</div><button type="button" onClick={() => toggleCompareProduct(item)} className="mt-2 text-xs font-semibold text-rose-700 hover:underline">Remove</button></th>)}</tr></thead>
            <tbody>
              <tr><th className="border-b border-slate-100 p-3 text-slate-500">Category</th>{compareProducts.map((item) => <td key={item._id} className="border-b border-slate-100 p-3">{item.category}</td>)}</tr>
              <tr><th className="border-b border-slate-100 p-3 text-slate-500">District</th>{compareProducts.map((item) => <td key={item._id} className="border-b border-slate-100 p-3">{item.district}</td>)}</tr>
              <tr><th className="border-b border-slate-100 p-3 text-slate-500">Farmer</th>{compareProducts.map((item) => <td key={item._id} className="border-b border-slate-100 p-3">{item.farmer?.name || "Verified farmer"}</td>)}</tr>
              <tr><th className="border-b border-slate-100 p-3 text-slate-500">Farmer rating</th>{compareProducts.map((item) => <td key={item._id} className="border-b border-slate-100 p-3">{item.farmerRating?.reviewCount ? `★ ${item.farmerRating.averageRating.toFixed(1)} (${item.farmerRating.reviewCount})` : "No reviews yet"}</td>)}</tr>
              <tr><th className="border-b border-slate-100 p-3 text-slate-500">Retail price</th>{compareProducts.map((item) => <td key={item._id} className="border-b border-slate-100 p-3 font-semibold">Rs. {Number(item.retailPrice).toLocaleString("en-LK")} / {item.unit}</td>)}</tr>
              <tr><th className="border-b border-slate-100 p-3 text-slate-500">Wholesale price</th>{compareProducts.map((item) => <td key={item._id} className="border-b border-slate-100 p-3">Rs. {Number(item.wholesalePrice).toLocaleString("en-LK")} / {item.unit}</td>)}</tr>
              <tr><th className="border-b border-slate-100 p-3 text-slate-500">Wholesale minimum</th>{compareProducts.map((item) => <td key={item._id} className="border-b border-slate-100 p-3">{item.wholesaleMinimumQuantity} {item.unit}</td>)}</tr>
              <tr><th className="border-b border-slate-100 p-3 text-slate-500">Available stock</th>{compareProducts.map((item) => <td key={item._id} className="border-b border-slate-100 p-3">{item.stockQuantity} {item.unit}</td>)}</tr>
              <tr><th className="border-b border-slate-100 p-3 text-slate-500">Fresh until</th>{compareProducts.map((item) => <td key={item._id} className="border-b border-slate-100 p-3">{new Date(item.freshnessDate).toLocaleDateString()}</td>)}</tr>
            </tbody>
          </table>
        </div>}
        {error && <div role="alert" className="mb-6 flex items-center justify-between gap-4 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}<button onClick={() => loadProducts()} className="inline-flex items-center gap-1 font-bold"><RefreshCw size={15} /> Retry</button></div>}
        {loading ? <p className="py-16 text-center text-slate-500">Loading fresh produce…</p> :
          products.length ? <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">{products.map((product) => <ProductCard key={product._id} product={product} customerType={user?.role === "customer" ? user.customerType : filters.customerType} canOrder={!user || user.role === "customer"} canSave={user?.role === "customer"} isSaved={savedIds.includes(product._id)} onToggleSave={toggleSavedProduct} isCompared={compareProducts.some((item) => item._id === product._id)} onToggleCompare={toggleCompareProduct} onBuy={(selected) => { if (user?.role === "customer") { setCheckoutProduct(selected); setView("checkout"); } else { setPendingCheckout(selected); setView("auth"); } }} />)}</div> :
          <div className="rounded-2xl border border-dashed border-green-200 bg-white/70 px-6 py-16 text-center"><Leaf className="mx-auto text-green-600" size={34} /><h3 className="mt-4 text-xl font-bold text-green-950">No matching products yet</h3><p className="mt-2 text-slate-600">Try another district or category, or check back later.</p></div>
        }
      </section>

      <LiveBidding user={user} />
      <CropDoctor />
      <DistributionCenterMap />
      <NewsFeed />
      <footer className="border-t border-green-100 bg-white px-5 py-8 text-center text-sm text-slate-500">AgriConnect Around Sri Lanka · Connecting farmers and buyers</footer>
      </>}
    </main>
  );
}
