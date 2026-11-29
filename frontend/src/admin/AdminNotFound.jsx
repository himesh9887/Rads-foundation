import { Link } from "react-router-dom";

export default function AdminNotFound() {
  return <section className="rounded-2xl border border-navy-100 bg-white p-8 text-center shadow-soft"><p className="text-sm font-bold uppercase tracking-[0.14em] text-orange-600">404</p><h1 className="mt-2 text-2xl font-extrabold text-navy-900">Admin page not found</h1><p className="mt-2 text-sm text-navy-500">This admin route does not exist.</p><Link to="/admin/dashboard" className="mt-5 inline-flex rounded-xl bg-navy-900 px-4 py-2.5 text-sm font-bold text-white">Return to dashboard</Link></section>;
}
