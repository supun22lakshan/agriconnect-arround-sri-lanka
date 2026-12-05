import { useCallback, useEffect, useState } from "react";
import { Bell, CheckCheck, LoaderCircle } from "lucide-react";
import { fetchNotifications, markAllNotificationsRead, markNotificationRead } from "../services/notificationService.js";

const typeStyles = {
  order: "bg-green-100 text-green-800",
  delivery: "bg-blue-100 text-blue-800",
  bid: "bg-amber-100 text-amber-800",
  review: "bg-violet-100 text-violet-800",
  verification: "bg-emerald-100 text-emerald-800",
  price_alert: "bg-rose-100 text-rose-800",
  stock_alert: "bg-cyan-100 text-cyan-800",
  system: "bg-slate-100 text-slate-700",
};

export default function NotificationBell({ onNavigate }) {
  const [open, setOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState("");

  const load = useCallback(async (quiet = false) => {
    if (!quiet) setLoading(true);
    try {
      const result = await fetchNotifications();
      setNotifications(result.notifications || []);
      setUnreadCount(result.unreadCount || 0);
    } catch { /* Keep the last successful inbox snapshot during temporary network errors. */ }
    finally { if (!quiet) setLoading(false); }
  }, []);

  useEffect(() => {
    load(true);
    const timer = window.setInterval(() => load(true), 45000);
    return () => window.clearInterval(timer);
  }, [load]);

  async function readOne(item) {
    if (!item.readAt) {
      setBusyId(item._id);
      try {
        await markNotificationRead(item._id);
        setNotifications((current) => current.map((entry) => entry._id === item._id ? { ...entry, readAt: new Date().toISOString() } : entry));
        setUnreadCount((count) => Math.max(0, count - 1));
      } finally { setBusyId(""); }
    }
    setOpen(false);
    if (item.link) onNavigate?.(item.link);
  }

  async function readAll() {
    setBusyId("all");
    try {
      await markAllNotificationsRead();
      const now = new Date().toISOString();
      setNotifications((current) => current.map((item) => ({ ...item, readAt: item.readAt || now })));
      setUnreadCount(0);
    } finally { setBusyId(""); }
  }

  return (
    <div className="relative">
      <button type="button" onClick={() => { setOpen((value) => !value); if (!open) load(); }} aria-label={unreadCount ? "Notifications, " + unreadCount + " unread" : "Notifications"} aria-expanded={open} className="relative inline-flex items-center gap-2 rounded-lg border border-green-100 bg-white px-3 py-2 font-semibold text-green-900 hover:bg-green-50">
        <Bell size={17} /><span className="hidden sm:inline">Notifications</span>
        {unreadCount > 0 && <span className="absolute -right-1.5 -top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold text-white">{unreadCount > 99 ? "99+" : unreadCount}</span>}
      </button>
      {open && <div className="absolute right-0 z-50 mt-3 w-[min(92vw,390px)] overflow-hidden rounded-2xl border border-green-100 bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
          <div><h2 className="font-extrabold text-slate-900">Notification Center</h2><p className="text-xs text-slate-500">{unreadCount} unread</p></div>
          <button type="button" disabled={!unreadCount || busyId === "all"} onClick={readAll} className="inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-bold text-green-800 hover:bg-green-50 disabled:opacity-40"><CheckCheck size={14}/> Mark all read</button>
        </div>
        <div className="max-h-[min(65vh,480px)] overflow-y-auto">
          {loading && !notifications.length ? <div className="flex items-center justify-center gap-2 p-8 text-sm text-slate-500"><LoaderCircle className="animate-spin" size={17}/> Loading notifications…</div> :
           notifications.length ? notifications.map((item) => <button type="button" key={item._id} disabled={busyId === item._id} onClick={() => readOne(item)} className={"block w-full border-b border-slate-100 px-4 py-3 text-left transition hover:bg-green-50/70 " + (!item.readAt ? "bg-green-50/40" : "bg-white")}>
             <div className="flex items-start gap-3"><span className={"mt-0.5 rounded-full px-2 py-1 text-[10px] font-bold uppercase " + (typeStyles[item.type] || typeStyles.system)}>{item.type}</span><span className="min-w-0 flex-1"><span className="flex items-center gap-2 text-sm font-bold text-slate-900">{item.title}{!item.readAt && <span className="h-2 w-2 rounded-full bg-green-600"/>}</span><span className="mt-1 block text-sm leading-5 text-slate-600">{item.message}</span><span className="mt-1 block text-[11px] text-slate-400">{new Date(item.createdAt).toLocaleString()}</span></span></div>
           </button>) : <div className="p-8 text-center"><Bell className="mx-auto text-slate-300" size={28}/><p className="mt-2 text-sm font-semibold text-slate-700">You're all caught up</p><p className="mt-1 text-xs text-slate-500">New marketplace updates will appear here.</p></div>}
        </div>
        <div className="border-t border-slate-100 bg-slate-50 px-4 py-2 text-center text-[11px] text-slate-500">Updates refresh automatically while you're signed in</div>
      </div>}
    </div>
  );
}
