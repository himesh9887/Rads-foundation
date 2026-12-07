import { useCallback, useEffect, useState } from "react";
import { Trash2 } from "lucide-react";
import { EmptyState, PageHeader, SearchField, StatusBadge } from "./components/AdminUI";
import { adminApi } from "../services/adminApi";

export default function AdminEnquiries() {
  const [items, setItems] = useState([]);
  const [total, setTotal] = useState(0);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const result = await adminApi.list("enquiries", { search, status, pageSize: 50 });
      setItems(result.items || []);
      setTotal(Number(result.total ?? result.items?.length ?? 0));
    } catch (err) {
      setError(err.message || "Failed to load enquiries.");
    } finally {
      setLoading(false);
    }
  }, [search, status]);

  useEffect(() => {
    const timer = setTimeout(load, 250);
    return () => clearTimeout(timer);
  }, [load]);

  async function updateStatus(id, nextStatus) {
    try {
      await adminApi.update("enquiries", id, { status: nextStatus });
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleDelete(id) {
    if (!confirm("Delete this enquiry?")) return;
    try {
      await adminApi.remove("enquiries", id);
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Contact enquiries"
        description={`${total} enquir${total === 1 ? "y" : "ies"} submitted from the Contact page.`}
      />

      {error && <p className="rounded-xl bg-red-50 p-4 text-sm text-red-700">{error}</p>}

      <section className="overflow-hidden rounded-2xl border bg-white shadow-soft">
        <div className="flex flex-col gap-3 border-b p-4 sm:flex-row">
          <SearchField value={search} onChange={setSearch} placeholder="Search name, email or subject" />
          <select value={status} onChange={(e) => setStatus(e.target.value)} className="min-h-11 rounded-xl border bg-white px-3 text-sm">
            <option value="">All statuses</option>
            <option value="new">New</option>
            <option value="in_progress">In Progress</option>
            <option value="resolved">Resolved</option>
          </select>
        </div>

        {loading ? (
          <div className="p-8 text-center text-sm text-navy-500">Loading enquiries…</div>
        ) : items.length === 0 ? (
          <div className="p-5">
            <EmptyState title="No contact enquiries yet" description="Messages submitted on the website Contact page will appear here." />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-[850px] w-full text-left text-sm">
              <thead className="bg-navy-50 text-xs uppercase text-navy-500">
                <tr>
                  <th className="px-5 py-3">Name</th>
                  <th className="px-5 py-3">Contact</th>
                  <th className="px-5 py-3">Subject &amp; Message</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3">Actions</th>
                </tr>
              </thead>
              <tbody>
                {items.map((item) => (
                  <tr key={item.id} className="border-t align-top">
                    <td className="px-5 py-4 font-bold text-navy-800">
                      <p>{item.name}</p>
                      <p className="mt-1 text-xs font-normal text-navy-400">{new Date(item.createdAt).toLocaleDateString("en-IN")}</p>
                    </td>
                    <td className="px-5 py-4 text-navy-600">
                      <p>{item.email}</p>
                      {item.mobile && <p className="mt-1 text-xs text-navy-400">{item.mobile}</p>}
                    </td>
                    <td className="px-5 py-4 text-navy-700">
                      <p className="font-semibold">{item.subject}</p>
                      <p className="mt-1 max-w-md text-xs text-navy-500">{item.message}</p>
                    </td>
                    <td className="px-5 py-4"><StatusBadge status={item.status} /></td>
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-2">
                        <select
                          aria-label={`Status for ${item.name}`}
                          value={item.status}
                          onChange={(e) => updateStatus(item.id, e.target.value)}
                          className="rounded-lg border bg-white px-2 py-1 text-xs font-semibold"
                        >
                          <option value="new">New</option>
                          <option value="in_progress">In Progress</option>
                          <option value="resolved">Resolved</option>
                        </select>
                        <button onClick={() => handleDelete(item.id)} className="p-1.5 text-red-600" aria-label="Delete enquiry">
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </td>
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
