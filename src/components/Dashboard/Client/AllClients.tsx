"use client";

import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  ListChecks,
  Loader2,
  MapPin,
  Pencil,
  Phone,
  Plus,
  Search,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { useSelector } from "react-redux";

import api from "@/lib/axios";
import { useCan } from "@/lib/permissions";
import { useCurrentToken } from "@/Redux/Features/Auth/authSlice";
import toast from "react-hot-toast";
import { PageBanner, PageWorkspace, StatTile } from "../shared/PageLayout";

interface SalesRep {
  id: string;
  name: string;
}

interface Client {
  id: string;
  clientNumber: string;
  name: string;
  phone: string;
  whatsapp?: string | null;
  city: string;
  neighbourhood?: string | null;
  deliveryAddress: string;
  notes?: string | null;
  salesRepId?: string | null;
  salesRep?: SalesRep | null;
  createdAt: string;
}

interface ClientFormData {
  name: string;
  phone: string;
  whatsapp: string;
  city: string;
  neighbourhood: string;
  deliveryAddress: string;
  notes: string;
  salesRepId: string;
}

interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
}

const emptyForm: ClientFormData = {
  name: "",
  phone: "",
  whatsapp: "",
  city: "",
  neighbourhood: "",
  deliveryAddress: "",
  notes: "",
  salesRepId: "",
};

// Pagination numbers: 1 ... 4 5 6 ... 10
function getPagination(page: number, totalPages: number) {
  const pages: (number | "...")[] = [];

  if (totalPages <= 7) {
    for (let i = 1; i <= totalPages; i++) {
      pages.push(i);
    }

    return pages;
  }

  pages.push(1);

  if (page > 3) pages.push("...");

  const start = Math.max(2, page - 1);
  const end = Math.min(totalPages - 1, page + 1);

  for (let i = start; i <= end; i++) {
    pages.push(i);
  }

  if (page < totalPages - 2) pages.push("...");

  pages.push(totalPages);

  return pages;
}

export default function AllClients() {
  const token = useSelector(useCurrentToken);
  const canWrite = useCan("client:write");
  const canDelete = useCan("client:delete");

  const [clients, setClients] = useState<Client[]>([]);
  const [loading, setLoading] = useState(false);

  // LIST / CREATE / EDIT
  const [view, setView] = useState<"list" | "create" | "edit">("list");

  const [selectedClient, setSelectedClient] = useState<Client | null>(null);

  // SERVER-SIDE PAGINATION
  const [page, setPage] = useState(1);
  const [limit] = useState(5);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);

  // SEARCH & FILTER
  const [searchTerm, setSearchTerm] = useState("");
  const [city, setCity] = useState("");

  // FORM
  const [form, setForm] = useState<ClientFormData>(emptyForm);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const [showDeleteConfirm, setShowDeleteConfirm] = useState<Client | null>(
    null,
  );

  // =====================================================
  // FETCH CLIENTS
  // =====================================================

  const fetchClients = useCallback(async () => {
    if (!token) return;

    setLoading(true);

    try {
      const params = new URLSearchParams();

      params.set("page", String(page));
      params.set("limit", String(limit));

      if (searchTerm.trim()) {
        params.set("searchTerm", searchTerm.trim());
      }

      if (city.trim()) {
        params.set("city", city.trim());
      }

      const res = await api.get(`api/v1/clients?${params.toString()}`);

      const data: Client[] = res.data?.data || [];
      const meta: PaginationMeta | undefined = res.data?.meta;

      const serverTotal = Number(meta?.total) || 0;
      const pages = Math.max(1, Math.ceil(serverTotal / limit));

      setClients(data);
      setTotal(serverTotal);
      setTotalPages(pages);

      // Current page invalid হলে last valid page-এ যাও
      if (page > pages) {
        setPage(pages);
      }
    } catch (error: any) {
      console.error("Fetch clients error:", error);

      toast.error(
        error?.response?.data?.message || "Clients could not be loaded",
      );
    } finally {
      setLoading(false);
    }
  }, [token, page, limit, searchTerm, city]);

  useEffect(() => {
    if (view === "list") {
      fetchClients();
    }
  }, [fetchClients, view]);

  // =====================================================
  // OPEN CREATE FORM
  // =====================================================

  const openCreateForm = () => {
    setSelectedClient(null);
    setForm(emptyForm);
    setView("create");
  };

  // =====================================================
  // OPEN EDIT FORM
  // =====================================================

  const openEditForm = (client: Client) => {
    setSelectedClient(client);

    setForm({
      name: client.name || "",
      phone: client.phone || "",
      whatsapp: client.whatsapp || "",
      city: client.city || "",
      neighbourhood: client.neighbourhood || "",
      deliveryAddress: client.deliveryAddress || "",
      notes: client.notes || "",
      salesRepId: client.salesRepId || "",
    });

    setView("edit");
  };

  // =====================================================
  // FORM INPUT HANDLER
  // =====================================================

  const handleInputChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
  ) => {
    const { name, value } = e.target;

    setForm((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  // =====================================================
  // CREATE / UPDATE CLIENT
  // =====================================================

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    if (!token) {
      toast.error("Please login first");
      return;
    }

    if (
      !form.name.trim() ||
      !form.phone.trim() ||
      !form.city.trim() ||
      !form.deliveryAddress.trim()
    ) {
      toast.error("Name, phone, city and delivery address are required");
      return;
    }

    setSaving(true);

    try {
      const payload = {
        name: form.name.trim(),
        phone: form.phone.trim(),
        whatsapp: form.whatsapp.trim() || null,
        city: form.city.trim(),
        neighbourhood: form.neighbourhood.trim() || null,
        deliveryAddress: form.deliveryAddress.trim(),
        notes: form.notes.trim() || null,
        ...(form.salesRepId.trim()
          ? { salesRepId: form.salesRepId.trim() }
          : {}),
      };

      if (view === "edit" && selectedClient) {
        await api.patch(`/api/v1/clients/${selectedClient.id}`, payload);

        toast.success("Client updated successfully");
      } else {
        await api.post(`/api/v1/clients`, payload);

        toast.success("Client created successfully");
      }

      // Reset form and return to list
      setForm(emptyForm);
      setSelectedClient(null);
      setView("list");

      // Newly created client will appear on page 1
      setPage(1);
      setSearchTerm("");
      setCity("");
    } catch (error: any) {
      console.error("Save client error:", error);

      toast.error(error?.response?.data?.message || "Could not save client");
    } finally {
      setSaving(false);
    }
  };

  // =====================================================
  // DELETE CLIENT
  // Requires DELETE endpoint in backend
  // =====================================================

  const handleDelete = async (client: Client) => {
    if (!token) {
      toast.error("Please login first");
      return;
    }

    setDeletingId(client.id);

    try {
      await api.delete(`/api/v1/clients/${client.id}`);

      toast.success("Client deleted successfully");
      setShowDeleteConfirm(null);

      // Reload after deletion
      if (clients.length === 1 && page > 1) {
        setPage((prev) => prev - 1);
      } else {
        await fetchClients();
      }
    } catch (error: any) {
      console.error("Delete client error:", error);

      toast.error(error?.response?.data?.message || "Could not delete client");
    } finally {
      setDeletingId(null);
    }
  };

  // =====================================================
  // PAGINATION
  // =====================================================

  const pages = getPagination(page, totalPages);

  // =====================================================
  // SHARED INPUT CLASS
  // =====================================================

  const inputClass =
    "ui-input";

  // =====================================================
  // CREATE / EDIT VIEW
  // =====================================================

  if (view === "create" || view === "edit") {
    return (
      <div className="ui-page">
        <PageBanner
          eyebrow="Client Management"
          title={view === "edit" ? "Edit Client" : "Create Client"}
          description={
            view === "edit"
              ? "Update the client information below."
              : "Add a new client to your customer database."
          }
          icon={Users}
          actions={
            <button
              type="button"
              onClick={() => {
                setView("list");
                setSelectedClient(null);
              }}
              className="ui-btn ui-btn-banner"
            >
              <ArrowLeft size={17} />
              Back to All Clients
            </button>
          }
        />

        <form
          onSubmit={handleSubmit}
          className="overflow-hidden ui-card"
        >
          <div className="border-b border-slate-100 bg-slate-50/70 px-5 py-4 sm:px-7">
            <h2 className="font-semibold text-slate-900">Client Information</h2>
            <p className="mt-1 text-xs text-slate-500">
              Fields marked * are required.
            </p>
          </div>

          <div className="ui-form-grid p-5 sm:p-7">
            <div>
              <label className="ui-label">
                Client Name *
              </label>
              <input
                name="name"
                value={form.name}
                onChange={handleInputChange}
                placeholder="Enter client name"
                className={inputClass}
                required
                maxLength={150}
              />
            </div>

            <div>
              <label className="ui-label">
                Phone Number *
              </label>
              <input
                name="phone"
                type="tel"
                value={form.phone}
                onChange={handleInputChange}
                placeholder="Enter phone number"
                className={inputClass}
                required
              />
            </div>

            <div>
              <label className="ui-label">
                WhatsApp Number
              </label>
              <input
                name="whatsapp"
                type="tel"
                value={form.whatsapp}
                onChange={handleInputChange}
                placeholder="Enter WhatsApp number"
                className={inputClass}
              />
            </div>

            <div>
              <label className="ui-label">
                City *
              </label>
              <input
                name="city"
                value={form.city}
                onChange={handleInputChange}
                placeholder="Enter city"
                className={inputClass}
                required
              />
            </div>

            <div>
              <label className="ui-label">
                Neighbourhood
              </label>
              <input
                name="neighbourhood"
                value={form.neighbourhood}
                onChange={handleInputChange}
                placeholder="Area / neighbourhood"
                className={inputClass}
              />
            </div>

            <div>
              <label className="ui-label">
                Sales Representative ID
              </label>
              <input
                name="salesRepId"
                value={form.salesRepId}
                onChange={handleInputChange}
                placeholder="Optional sales rep ID"
                className={inputClass}
              />
              <p className="mt-1 text-xs text-slate-400">
                Optional. Permission to assign depends on your role.
              </p>
            </div>

            <div className="sm:col-span-2">
              <label className="ui-label">
                Delivery Address *
              </label>
              <textarea
                name="deliveryAddress"
                value={form.deliveryAddress}
                onChange={handleInputChange}
                placeholder="Enter complete delivery address"
                className={`${inputClass} min-h-28 resize-y`}
                required
              />
            </div>

            <div className="sm:col-span-2">
              <label className="ui-label">
                Notes
              </label>
              <textarea
                name="notes"
                value={form.notes}
                onChange={handleInputChange}
                placeholder="Additional notes (optional)"
                className={`${inputClass} min-h-24 resize-y`}
              />
            </div>
          </div>

          <div className="flex flex-col-reverse gap-3 border-t border-slate-100 bg-slate-50/50 px-5 py-4 sm:flex-row sm:justify-end sm:px-7">
            <button
              type="button"
              onClick={() => {
                setView("list");
                setSelectedClient(null);
              }}
              disabled={saving}
              className="ui-btn ui-btn-secondary"
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={saving}
              className="ui-btn ui-btn-primary ui-btn-lg"
            >
              {saving ? (
                <Loader2 className="animate-spin" size={17} />
              ) : (
                <Plus size={17} />
              )}

              {saving
                ? "Saving..."
                : view === "edit"
                  ? "Update Client"
                  : "Create Client"}
            </button>
          </div>
        </form>
      </div>
    );
  }

  // =====================================================
  // ALL CLIENTS VIEW
  // =====================================================

  return (
    <div className="ui-page">
      <PageBanner
        eyebrow="Client Management"
        title="All Clients"
        description="Manage client information, addresses and contacts."
        icon={Users}
        actions={
          canWrite && (
            <button
              type="button"
              onClick={openCreateForm}
              className="ui-btn ui-btn-banner-solid"
            >
              <Plus size={18} />
              Create Client
            </button>
          )
        }
      />

      <PageWorkspace
        asideTitle="Clients overview"
        aside={
          <>
            <StatTile
              label="Total Clients"
              value={total.toLocaleString()}
              hint="Registered customers"
              icon={Users}
              tone="brand"
            />
            <StatTile
              label="Current Page"
              value={`${page} / ${totalPages}`}
              hint="Pages of results"
              icon={BookOpen}
              tone="sky"
            />
            <StatTile
              label="Showing Records"
              value={`${clients.length} / ${limit}`}
              hint="Clients on this page"
              icon={ListChecks}
              tone="violet"
            />
          </>
        }
      >
      {/* SEARCH AND FILTER */}

      <div className="ui-card p-4 sm:p-5">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-[1fr_1fr_auto]">
          <div className="relative">
            <Search
              size={18}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                setPage(1);
              }}
              placeholder="Search name, phone, client number..."
              className={`${inputClass} pl-10`}
            />
          </div>

          <div className="relative">
            <MapPin
              size={18}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              value={city}
              onChange={(e) => {
                setCity(e.target.value);
                setPage(1);
              }}
              placeholder="Filter by city"
              className={`${inputClass} pl-10`}
            />
          </div>

          <button
            type="button"
            onClick={() => {
              setSearchTerm("");
              setCity("");
              setPage(1);
            }}
            className="ui-btn ui-btn-secondary"
          >
            <X size={16} />
            Clear Filters
          </button>
        </div>
      </div>

      {/* TABLE */}

      <div className="overflow-hidden ui-card">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <div>
            <h2 className="font-semibold text-slate-900">Client Directory</h2>
            <p className="mt-1 text-xs text-slate-500">
              {total} client(s) found
            </p>
          </div>

          <button
            type="button"
            onClick={fetchClients}
            disabled={loading}
            className="ui-btn ui-btn-secondary"
          >
            {loading ? "Loading..." : "Refresh"}
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[950px] text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-5 py-4 font-semibold">Client</th>
                <th className="px-5 py-4 font-semibold">Contact</th>
                <th className="px-5 py-4 font-semibold">Location</th>
                <th className="px-5 py-4 font-semibold">Sales Rep</th>
                <th className="px-5 py-4 font-semibold">Created</th>
                <th className="px-5 py-4 text-right font-semibold">Actions</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-5 py-16 text-center">
                    <Loader2
                      className="mx-auto animate-spin text-brand-600"
                      size={28}
                    />
                    <p className="mt-3 text-sm text-slate-500">
                      Loading clients...
                    </p>
                  </td>
                </tr>
              ) : clients.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-16 text-center">
                    <Users size={34} className="mx-auto text-slate-300" />
                    <p className="mt-3 font-semibold text-slate-700">
                      No clients found
                    </p>
                    <p className="mt-1 text-sm text-slate-500">
                      Create a client or change your search filters.
                    </p>

                    {canWrite && (
                    <button
                      type="button"
                      onClick={openCreateForm}
                      className="ui-btn ui-btn-primary mt-4"
                    >
                      <Plus size={16} />
                      Create First Client
                    </button>
                    )}
                  </td>
                </tr>
              ) : (
                clients.map((client) => (
                  <tr
                    key={client.id}
                    className="transition hover:bg-slate-50/80"
                  >
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 font-bold text-brand-700">
                          {client.name?.charAt(0)?.toUpperCase() || "C"}
                        </div>

                        <div>
                          <p className="font-semibold text-slate-900">
                            {client.name}
                          </p>
                          <p className="mt-1 text-xs text-slate-400">
                            {client.clientNumber}
                          </p>
                        </div>
                      </div>
                    </td>

                    <td className="px-5 py-4">
                      <div className="flex items-center gap-2 text-slate-700">
                        <Phone size={14} className="text-slate-400" />
                        {client.phone}
                      </div>
                      {client.whatsapp && (
                        <p className="mt-1 pl-5 text-xs text-slate-400">
                          WhatsApp: {client.whatsapp}
                        </p>
                      )}
                    </td>

                    <td className="px-5 py-4">
                      <p className="font-medium text-slate-700">{client.city}</p>
                      {client.neighbourhood && (
                        <p className="mt-1 text-xs text-slate-400">
                          {client.neighbourhood}
                        </p>
                      )}
                    </td>

                    <td className="px-5 py-4 text-slate-600">
                      {client.salesRep?.name || "-"}
                    </td>

                    <td className="px-5 py-4 text-slate-500">
                      {client.createdAt
                        ? new Date(client.createdAt).toLocaleDateString("en-GB")
                        : "-"}
                    </td>

                    <td className="px-5 py-4">
                      <div className="flex items-center justify-end gap-2">
                        {canWrite && (
                        <button
                          type="button"
                          title="Edit client"
                          onClick={() => openEditForm(client)}
                          className="ui-btn ui-btn-soft ui-btn-sm"
                        >
                          <Pencil size={14} />
                          Edit
                        </button>
                        )}

                        {canDelete && (
                        <button
                          type="button"
                          title="Delete client"
                          onClick={() => setShowDeleteConfirm(client)}
                          disabled={deletingId === client.id}
                          className="ui-btn ui-btn-danger-soft ui-btn-sm"
                        >
                          {deletingId === client.id ? (
                            <Loader2 size={14} className="animate-spin" />
                          ) : (
                            <Trash2 size={14} />
                          )}
                          Delete
                        </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* PAGINATION */}

        <div className="flex flex-col gap-4 border-t border-slate-100 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-slate-500">
            Showing{" "}
            <span className="font-semibold text-slate-900">
              {total === 0 ? 0 : (page - 1) * limit + 1}
            </span>
            {" - "}
            <span className="font-semibold text-slate-900">
              {Math.min(page * limit, total)}
            </span>
            {" of "}
            <span className="font-semibold text-slate-900">{total}</span>
          </p>

          <div className="flex flex-wrap items-center justify-center gap-1.5">
            <button
              type="button"
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page <= 1 || loading}
              className="ui-btn ui-btn-secondary"
            >
              <ArrowLeft size={15} />
              Prev
            </button>

            {pages.map((item, index) =>
              item === "..." ? (
                <span
                  key={`dots-${index}`}
                  className="flex h-9 w-9 items-center justify-center text-slate-400"
                >
                  ...
                </span>
              ) : (
                <button
                  type="button"
                  key={item}
                  onClick={() => setPage(item)}
                  disabled={loading}
                  className={`h-9 min-w-9 rounded-lg px-2 text-sm font-semibold transition ${
                    page === item
                      ? "bg-brand-600 text-white shadow-sm"
                      : "border border-slate-200 text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  {item}
                </button>
              ),
            )}

            <button
              type="button"
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={page >= totalPages || loading}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
            >
              Next
              <ArrowRight size={15} />
            </button>
          </div>
        </div>
      </div>

      </PageWorkspace>

      {/* DELETE CONFIRMATION MODAL */}

      {showDeleteConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-[2px] p-4 backdrop-blur-sm">
          <div
            role="dialog"
            aria-modal="true"
            className="ui-modal"
          >
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-red-50 text-red-600">
              <Trash2 size={23} />
            </div>

            <h3 className="mt-4 text-xl font-bold text-slate-900">
              Delete Client?
            </h3>

            <p className="mt-2 text-sm leading-6 text-slate-500">
              Are you sure you want to delete{" "}
              <span className="font-semibold text-slate-800">
                {showDeleteConfirm.name}
              </span>
              ? This action may fail if the client has related orders or other
              records.
            </p>

            <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={() => setShowDeleteConfirm(null)}
                disabled={deletingId !== null}
                className="ui-btn ui-btn-secondary"
              >
                Cancel
              </button>

              <button
                type="button"
                onClick={() => handleDelete(showDeleteConfirm)}
                disabled={deletingId !== null}
                className="ui-btn ui-btn-danger"
              >
                {deletingId ? (
                  <Loader2 size={16} className="animate-spin" />
                ) : (
                  <Trash2 size={16} />
                )}
                {deletingId ? "Deleting..." : "Yes, Delete"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
