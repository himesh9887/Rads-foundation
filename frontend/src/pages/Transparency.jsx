import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, HeartHandshake, PieChart, ReceiptText, ShieldCheck, TrendingDown, TrendingUp, Wallet } from "lucide-react";
import SEO from "../components/common/SEO";
import PageHero from "../components/ui/PageHero";
import Container from "../components/ui/Container";
import { apiRequest } from "../services/apiClient";
import { FOUNDATION } from "../utils/constants";

const money = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 });

export default function Transparency() {
  const [expenses, setExpenses] = useState([]);
  const [summary, setSummary] = useState({
    totalExpensesPaise: 0,
    todayExpensesPaise: 0,
    monthExpensesPaise: 0,
    totalDonationsPaise: 0,
    balancePaise: 0,
    byCategory: [],
  });
  const [camps, setCamps] = useState([]);
  const [categoryFilter, setCategoryFilter] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    const qs = new URLSearchParams({ pageSize: "100" });
    if (categoryFilter) qs.set("category", categoryFilter);
    Promise.all([
      apiRequest(`/api/public/expenses?${qs.toString()}`).catch(() => ({ items: [], summary: null })),
      apiRequest("/api/public/campaigns").catch(() => ({ items: [] })),
    ])
      .then(([expRes, campRes]) => {
        setExpenses(expRes.items || []);
        if (expRes.summary) setSummary(expRes.summary);
        setCamps(campRes.items || []);
      })
      .finally(() => setLoading(false));
  }, [categoryFilter]);

  const categories = summary.byCategory || [];

  return (
    <>
      <SEO
        title="Financial Transparency & Live Expense Record"
        description="Live verified donations, digital expenses ledger, category-wise breakdown, and active donation camps published by Rural Area Development Society (RADS)."
        path="/transparency"
      />
      <PageHero
        breadcrumb="Home / Transparency"
        eyebrow="100% Open Accountability"
        title="Transparency & Expense Ledger"
        description="Track every verified donation received, today's and monthly expenses, category-wise spending, and active donation camps run by RADS Foundation."
      />

      <section className="py-14 sm:py-20">
        <Container className="space-y-12">
          {/* Registration banner */}
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-navy-100 bg-white p-5 shadow-soft">
            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
                <ShieldCheck size={22} />
              </span>
              <div>
                <p className="text-sm font-extrabold text-navy-900">{FOUNDATION.name}</p>
                <p className="font-mono text-xs text-navy-500">REG: {FOUNDATION.registrationNo}</p>
              </div>
            </div>
            <Link
              to="/camps"
              className="inline-flex items-center gap-1.5 rounded-xl bg-orange-500 px-4 py-2 text-xs font-bold text-white hover:bg-orange-600"
            >
              View Active Donation Camps <ArrowRight size={14} />
            </Link>
          </div>

          {/* Live Financial Summary Cards */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-5 shadow-soft">
              <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-emerald-700">
                <TrendingUp size={15} /> Verified Donations
              </p>
              <p className="mt-2 font-display text-3xl font-extrabold text-navy-900">
                {money.format(Math.round((summary.totalDonationsPaise || 0) / 100))}
              </p>
            </div>
            <div className="rounded-2xl border border-red-200 bg-red-50/70 p-5 shadow-soft">
              <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-red-700">
                <TrendingDown size={15} /> Total Expenses
              </p>
              <p className="mt-2 font-display text-3xl font-extrabold text-navy-900">
                {money.format(Math.round((summary.totalExpensesPaise || 0) / 100))}
              </p>
            </div>
            <div className="rounded-2xl border border-navy-200 bg-navy-900 p-5 text-white shadow-soft">
              <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-amber-300">
                <Wallet size={15} /> Available Balance
              </p>
              <p className="mt-2 font-display text-3xl font-extrabold">
                {money.format(Math.round((summary.balancePaise || 0) / 100))}
              </p>
            </div>
            <div className="rounded-2xl border border-orange-200 bg-orange-50/70 p-5 shadow-soft">
              <p className="text-xs font-bold uppercase tracking-wider text-orange-700">Today / This Month</p>
              <p className="mt-2 font-display text-xl font-extrabold text-navy-900">
                {money.format(Math.round((summary.todayExpensesPaise || 0) / 100))}
              </p>
              <p className="mt-0.5 text-xs font-semibold text-navy-600">
                Month: {money.format(Math.round((summary.monthExpensesPaise || 0) / 100))}
              </p>
            </div>
          </div>

          {/* Category-wise Expense Breakdown */}
          {categories.length > 0 && (
            <section className="rounded-3xl border border-navy-100 bg-white p-6 shadow-card">
              <div className="flex items-center gap-2">
                <PieChart size={20} className="text-orange-500" />
                <h2 className="font-display text-xl font-extrabold text-navy-900">
                  Category-wise Expense Breakdown
                </h2>
              </div>
              <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {categories.map((cat) => {
                  const pct = summary.totalExpensesPaise > 0
                    ? Math.min(100, Math.round((cat.totalPaise / summary.totalExpensesPaise) * 100))
                    : 0;
                  return (
                    <button
                      key={cat.category}
                      type="button"
                      onClick={() => setCategoryFilter(categoryFilter === cat.category ? "" : cat.category)}
                      className={`rounded-2xl border p-4 text-left transition ${
                        categoryFilter === cat.category
                          ? "border-orange-500 bg-orange-50/60"
                          : "border-navy-100 bg-navy-50/40 hover:border-orange-300"
                      }`}
                    >
                      <div className="flex items-center justify-between text-xs font-bold">
                        <span className="text-navy-900">{cat.category}</span>
                        <span className="text-orange-600">{money.format(Math.round(cat.totalPaise / 100))} ({pct}%)</span>
                      </div>
                      <div className="mt-2.5 h-2 overflow-hidden rounded-full bg-navy-100">
                        <div className="h-full rounded-full bg-orange-500" style={{ width: `${pct}%` }} />
                      </div>
                      <p className="mt-1.5 text-[11px] text-navy-500">{cat.count} entr{cat.count === 1 ? "y" : "ies"}</p>
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          {/* Published Expense Ledger */}
          <section className="rounded-3xl border border-navy-100 bg-white shadow-card overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-navy-100 p-5 sm:p-6">
              <div className="flex items-center gap-2">
                <ReceiptText size={20} className="text-orange-500" />
                <h2 className="font-display text-xl font-extrabold text-navy-900">
                  Published Expense Ledger
                </h2>
              </div>
              {categoryFilter && (
                <button
                  type="button"
                  onClick={() => setCategoryFilter("")}
                  className="rounded-xl border border-navy-200 px-3 py-1.5 text-xs font-bold text-navy-700 hover:bg-navy-50"
                >
                  Clear filter: {categoryFilter} ×
                </button>
              )}
            </div>

            {loading ? (
              <div className="p-10 text-center text-sm text-navy-500">Loading expense ledger…</div>
            ) : expenses.length === 0 ? (
              <div className="p-10 text-center text-sm text-navy-500">
                No expenses published yet. Entries published from the RADS Admin Panel will appear here automatically with live totals.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="min-w-[760px] w-full text-left text-sm">
                  <thead className="bg-navy-50 text-xs uppercase tracking-wide text-navy-500">
                    <tr>
                      <th className="px-5 py-3">Date</th>
                      <th className="px-5 py-3">Purpose / Title</th>
                      <th className="px-5 py-3">Category</th>
                      <th className="px-5 py-3">Paid To</th>
                      <th className="px-5 py-3">Mode</th>
                      <th className="px-5 py-3 text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    {expenses.map((exp) => (
                      <tr key={exp.id} className="border-t border-navy-100 hover:bg-navy-50/40">
                        <td className="px-5 py-3.5 font-mono text-xs text-navy-600 whitespace-nowrap">{exp.expenseDate}</td>
                        <td className="px-5 py-3.5">
                          <p className="font-bold text-navy-900">{exp.title}</p>
                          {exp.description && <p className="text-xs text-navy-500">{exp.description}</p>}
                        </td>
                        <td className="px-5 py-3.5 text-xs font-semibold text-navy-700">{exp.category}</td>
                        <td className="px-5 py-3.5 text-xs text-navy-600">{exp.paidTo || "—"}</td>
                        <td className="px-5 py-3.5 text-xs font-bold uppercase text-navy-500">{exp.paymentMode}</td>
                        <td className="px-5 py-3.5 text-right font-extrabold text-navy-900 whitespace-nowrap">
                          {money.format(Math.round((exp.amountPaise || 0) / 100))}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="border-t-2 border-navy-200 bg-navy-50 font-extrabold text-navy-900">
                      <td colSpan={5} className="px-5 py-4 text-right text-xs uppercase tracking-wider">
                        Total Published Expenses
                      </td>
                      <td className="px-5 py-4 text-right text-base text-orange-600 whitespace-nowrap">
                        {money.format(Math.round((summary.totalExpensesPaise || 0) / 100))}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            )}
          </section>

          {/* Active Donation Camps preview */}
          {camps.length > 0 && (
            <section className="space-y-5">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <p className="text-xs font-extrabold uppercase tracking-[0.16em] text-orange-600">Current Fundraising</p>
                  <h2 className="mt-1 font-display text-2xl font-extrabold text-navy-900">Active Donation Camps</h2>
                </div>
                <Link to="/camps" className="text-sm font-bold text-orange-600 hover:underline">
                  View all camps →
                </Link>
              </div>
              <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
                {camps.slice(0, 3).map((camp) => {
                  const target = Math.round((camp.targetPaise || 0) / 100);
                  const raised = Math.round((camp.raisedPaise || 0) / 100);
                  const pct = target > 0 ? Math.min(100, Math.round((raised / target) * 100)) : 0;
                  return (
                    <div key={camp.id} className="rounded-2xl border border-navy-100 bg-white p-5 shadow-soft">
                      <p className="text-[11px] font-extrabold uppercase tracking-wider text-orange-600">{camp.category || "Camp"}</p>
                      <h3 className="mt-1 font-display text-lg font-extrabold text-navy-900">{camp.title}</h3>
                      {camp.purpose && <p className="mt-1 text-xs text-navy-600">{camp.purpose}</p>}
                      <div className="mt-3 h-2 overflow-hidden rounded-full bg-navy-100">
                        <div className="h-full rounded-full bg-emerald-500" style={{ width: `${pct}%` }} />
                      </div>
                      <p className="mt-1.5 flex justify-between text-xs font-bold text-navy-700">
                        <span>{money.format(raised)} raised</span>
                        <span>Goal {money.format(target)}</span>
                      </p>
                      <Link to="/donate" className="mt-3 inline-flex items-center gap-1.5 text-xs font-bold text-orange-600 hover:underline">
                        <HeartHandshake size={14} /> Support this camp
                      </Link>
                    </div>
                  );
                })}
              </div>
            </section>
          )}
        </Container>
      </section>
    </>
  );
}
