import { useCallback, useEffect, useState } from "react";
import { adminApi } from "../services/adminApi";
import { EmptyState, PageHeader, SearchField } from "./components/AdminUI";

export default function AdminActivityLogs() {
  const [items, setItems] = useState([]);
  const [total, setTotal] = useState(0);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const result = await adminApi.list("activity-logs", { search: query, pageSize: 100 });
      setItems(result.items || []);
      setTotal(Number(result.total ?? result.items?.length ?? 0));
    } catch (err) {
      setError(err.message || "Failed to load activity logs.");
    } finally {
      setLoading(false);
    }
  }, [query]);

  useEffect(() => {
    const timer = setTimeout(load, 250);
    return () => clearTimeout(timer);
  }, [load]);

  return (
    <div className="space-y-6">
      <PageHeader title="Activity logs" description={`${total} audit event${total === 1 ? "" : "s"} recorded in the database.`} />
      {error && <p className="rounded-xl bg-red-50 p-4 text-sm text-red-700">{error}</p>}
      <section className="overflow-hidden rounded-2xl border bg-white shadow-soft">
        <div className="border-b p-4">
          <SearchField value={query} onChange={setQuery} placeholder="Search activity, entity or admin" />
        </div>
        {loading ? (
          <div className="p-8 text-center text-sm text-navy-500">Loading activity logs…</div>
        ) : items.length === 0 ? (
          <div className="p-5">
            <EmptyState title="No activity logs yet" description="Admin actions such as logins, uploads, and record edits are logged here." />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-[680px] w-full text-left text-sm">
              <thead className="bg-navy-50 text-xs uppercase text-navy-500">
                <tr>
                  <th className="px-5 py-3">Action</th>
                  <th className="px-5 py-3">Admin</th>
                  <th className="px-5 py-3">Resource</th>
                  <th className="px-5 py-3">Date / time</th>
                </tr>
              </thead>
              <tbody>
                {items.map((log) => (
                  <tr key={log.id} className="border-t">
                    <td className="px-5 py-4 font-bold text-navy-800">{log.action}</td>
                    <td className="px-5 py-4 text-navy-600">{log.adminLoginId || "System"}</td>
                    <td className="px-5 py-4 text-navy-600">{log.entityType}</td>
                    <td className="px-5 py-4 text-navy-500">{new Date(log.createdAt).toLocaleString("en-IN")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
