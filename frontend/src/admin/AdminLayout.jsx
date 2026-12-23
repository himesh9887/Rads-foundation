import { useState } from "react";
import { BarChart3, CalendarCheck, CalendarDays, FilePenLine, HandCoins, IdCard, Image, LayoutDashboard, LogOut, MailQuestion, Menu, ReceiptText, Settings, UserRound, Users, WalletCards, X } from "lucide-react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import AdminBrand from "./components/AdminBrand";
import { adminApi } from "../services/adminApi";
import { useAdminAuth } from "./auth/AdminAuthContext";

const NAV_ITEMS = [
  { group: "Overview" },
  { to: "/admin/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/admin/donations", label: "Donations", icon: WalletCards },
  { to: "/admin/expenses", label: "Expenses Record", icon: ReceiptText },
  { to: "/admin/receipts", label: "Invoices & receipts", icon: ReceiptText },
  { to: "/admin/donors", label: "Donors", icon: Users },
  { to: "/admin/campaigns", label: "Donation Camps", icon: HandCoins },
  { to: "/admin/reports", label: "Reports & analytics", icon: BarChart3 },
  { group: "Website management" },
  { to: "/admin/id-cards", label: "ID Cards", icon: IdCard },
  { to: "/admin/appointments", label: "Appointments & Letters", icon: CalendarCheck },
  { to: "/admin/gallery", label: "Gallery", icon: Image },
  { to: "/admin/content", label: "Content", icon: FilePenLine },
  { to: "/admin/events", label: "Events", icon: CalendarDays },
  { to: "/admin/programs", label: "Programs", icon: HandCoins },
  { to: "/admin/enquiries", label: "Contact enquiries", icon: MailQuestion },
  { group: "Configuration" },
  { to: "/admin/settings", label: "Settings & payments", icon: Settings },
  { to: "/admin/profile", label: "My profile", icon: UserRound },
  { to: "/admin/activity-logs", label: "Activity logs", icon: BarChart3 },
];

const TITLES = {
  "/admin/dashboard": "Dashboard",
  "/admin/donations": "Donations",
  "/admin/expenses": "Expenses Record",
  "/admin/receipts": "Invoices & receipts",
  "/admin/donors": "Donors",
  "/admin/gallery": "Gallery",
  "/admin/id-cards": "ID Card Generator",
  "/admin/appointments": "Appointments & Letters",
  "/admin/content": "Content management",
  "/admin/profile": "My profile",
  "/admin/campaigns": "Donation Camps", "/admin/events": "Events", "/admin/programs": "Programs", "/admin/enquiries": "Contact enquiries", "/admin/reports": "Reports & analytics", "/admin/settings": "Settings", "/admin/activity-logs": "Activity logs",
};

function SideNav({ onNavigate }) {
  const navigate = useNavigate();
  const { clear } = useAdminAuth();
  return (
    <div className="flex h-full flex-col overflow-hidden bg-navy-900">
      <div className="shrink-0 px-6 pb-3 pt-5 pr-12 lg:pr-6">
        <AdminBrand />
      </div>

      <nav className="min-h-0 flex-1 space-y-1 overflow-y-auto overscroll-contain px-4 pb-4" aria-label="Admin navigation">
        {NAV_ITEMS.map(({ to, label, icon: Icon, group }) =>
          group ? (
            <p key={group} className="px-3 pt-4 text-[10px] font-bold uppercase tracking-[0.15em] text-navy-400">
              {group}
            </p>
          ) : (
            <NavLink
              key={to}
              to={to}
              onClick={onNavigate}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition ${
                  isActive ? "bg-orange-500 text-white shadow-soft" : "text-navy-200 hover:bg-white/10 hover:text-white"
                }`
              }
            >
              <Icon size={19} className="shrink-0" />
              <span>{label}</span>
            </NavLink>
          )
        )}

        <div className="pt-3">
          <Link
            to="/"
            onClick={onNavigate}
            className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold text-navy-200 transition hover:bg-white/10 hover:text-white"
          >
            View website
          </Link>
        </div>
      </nav>

      <div className="shrink-0 border-t border-white/10 p-4">
        <button
          type="button"
          onClick={async () => {
            try {
              await adminApi.logout();
            } finally {
              clear();
              navigate("/admin/login", { replace: true, state: { reason: "logout" } });
              onNavigate?.();
            }
          }}
          className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold text-navy-200 transition hover:bg-white/10 hover:text-white"
        >
          <LogOut size={19} className="shrink-0" />
          <span>Logout</span>
        </button>
      </div>
    </div>
  );
}

export default function AdminLayout() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { pathname } = useLocation();
  const { admin } = useAdminAuth();
  const displayName = admin?.loginId || "RADS Admin";
  const initials = String(displayName).slice(0, 2).toUpperCase();
  return (
    <div className="min-h-screen bg-offwhite">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 lg:block"><SideNav /></aside>
      {mobileOpen && <button type="button" aria-label="Close navigation" onClick={() => setMobileOpen(false)} className="fixed inset-0 z-40 bg-navy-900/50 lg:hidden" />}
      <aside className={`fixed inset-y-0 left-0 z-50 w-72 transition-transform duration-200 lg:hidden ${mobileOpen ? "translate-x-0" : "-translate-x-full"}`}>
        <button type="button" onClick={() => setMobileOpen(false)} className="absolute right-3 top-3 z-10 rounded-lg p-2 text-navy-200 hover:bg-white/10" aria-label="Close navigation"><X size={20} /></button>
        <SideNav onNavigate={() => setMobileOpen(false)} />
      </aside>
      <div className="lg:pl-64">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-navy-100 bg-white/90 px-4 backdrop-blur sm:px-6 lg:px-8">
          <div className="flex items-center gap-3"><button type="button" onClick={() => setMobileOpen(true)} className="rounded-xl p-2 text-navy-700 hover:bg-navy-50 lg:hidden" aria-label="Open navigation"><Menu size={22} /></button><div><p className="text-sm font-bold text-navy-900">{TITLES[pathname] || "RADS Admin"}</p><p className="hidden text-xs text-navy-400 sm:block">Foundation management console</p></div></div>
          <Link to="/admin/profile" className="flex items-center gap-2 rounded-xl p-1.5 transition hover:bg-navy-50"><span className="flex h-8 w-8 items-center justify-center rounded-lg bg-orange-100 text-xs font-extrabold text-orange-700">{initials}</span><span className="hidden text-right sm:block"><span className="block text-sm font-bold text-navy-800">{displayName}</span><span className="block text-[11px] text-navy-400">Admin</span></span></Link>
        </header>
        <main className="mx-auto w-full max-w-[96rem] p-4 sm:p-6 lg:p-8"><Outlet /></main>
      </div>
    </div>
  );
}
