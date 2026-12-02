"use client";

import api from "@/lib/axios";
import {
  Eye,
  EyeOff,
  UserCheck,
  UserCog,
  UserX,
  Users as UsersIcon,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import toast from "react-hot-toast";
import { PageBanner, PageWorkspace, StatTile } from "../shared/PageLayout";

type User = {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  role: string;
  preferredLocale: string;
  isActive: boolean;
  createdAt: string;
};

type UserForm = {
  name: string;
  email: string;
  phone: string;
  role: string;
  preferredLocale: string;
  password: string;
};

type PaginationMeta = {
  page: number;
  limit: number;
  total: number;
  totalPages?: number;
};

// Keep these values synchronized with your Prisma UserRole enum.
const ROLES = [
  "OWNER",
  "ADMIN",
  "PRODUCTION_SUPERVISOR",
  "RECEPTION_CLERK",
  "MACHINE_OPERATOR",
  "QUALITY_OFFICER",
  "CASHIER",
  "ACCOUNTANT",
  "VIEWER",
];

const initialForm: UserForm = {
  name: "",
  email: "",
  phone: "",
  role: "RECEPTION_CLERK",
  preferredLocale: "FR",
  password: "",
};

const getErrorMessage = (error: unknown) => {
  const err = error as {
    response?: {
      data?: {
        message?: string;
      };
    };
  };

  return err.response?.data?.message || "Something went wrong";
};

export default function UsersPage() {
  const [users, setUsers] = useState<User[]>([]);
  const [meta, setMeta] = useState<PaginationMeta>({
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 0,
  });

  const [searchTerm, setSearchTerm] = useState("");
  const [roleFilter, setRoleFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  const [modalOpen, setModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [form, setForm] = useState<UserForm>(initialForm);
  const [showPassword, setShowPassword] = useState(false);

  const [statusTarget, setStatusTarget] = useState<User | null>(null);
  const [statusSubmitting, setStatusSubmitting] = useState(false);

  const totalPages =
    meta.totalPages || Math.max(1, Math.ceil(meta.total / meta.limit));

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    setErrorMessage("");

    try {
      const params: Record<string, string | number> = {
        page: meta.page,
        limit: meta.limit,
      };

      if (searchTerm.trim()) {
        params.searchTerm = searchTerm.trim();
      }

      if (roleFilter) {
        params.role = roleFilter;
      }

      if (statusFilter) {
        params.isActive = statusFilter;
      }

      const response = await api.get("/api/v1/user", { params });
      const result = response.data;

      setUsers(result.data || []);
      setMeta((previous) => ({
        ...previous,
        ...(result.meta || {}),
      }));
    } catch (error) {
      const message = getErrorMessage(error);
      setErrorMessage(message);
      toast.error(message);
    } finally {
      setLoading(false);
    }
  }, [meta.page, meta.limit, searchTerm, roleFilter, statusFilter]);

  useEffect(() => {
    void fetchUsers();
  }, [fetchUsers]);

  const updateForm = (key: keyof UserForm, value: string) => {
    setForm((previous) => ({
      ...previous,
      [key]: value,
    }));
  };

  const openCreateModal = () => {
    setEditingUser(null);
    setForm(initialForm);
    setShowPassword(false);
    setModalOpen(true);
  };

  const openEditModal = (user: User) => {
    setEditingUser(user);

    setForm({
      name: user.name,
      email: user.email,
      phone: user.phone || "",
      role: user.role,
      preferredLocale: user.preferredLocale || "EN",
      password: "",
    });

    setShowPassword(false);
    setModalOpen(true);
  };

  const closeModal = () => {
    if (submitting) return;

    setModalOpen(false);
    setEditingUser(null);
    setForm(initialForm);
    setShowPassword(false);
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!form.name.trim() || !form.email.trim() || !form.role) {
      toast.error("Name, email and role are required");
      return;
    }

    if (!editingUser && form.password.length < 8) {
      toast.error("Password must contain at least 8 characters");
      return;
    }

    if (form.password && form.password.length < 8) {
      toast.error("Password must contain at least 8 characters");
      return;
    }

    const payload: Record<string, string> = {
      name: form.name.trim(),
      email: form.email.trim().toLowerCase(),
      role: form.role,
      preferredLocale: form.preferredLocale,
    };

    // an empty string can fail validation, so send phone only when filled in
    if (form.phone.trim()) {
      payload.phone = form.phone.trim();
    }

    // blank on edit = keep the current password
    if (form.password) {
      payload.password = form.password;
    }

    setSubmitting(true);

    try {
      if (editingUser) {
        await api.patch(`/api/v1/user/${editingUser.id}`, payload);
        toast.success(
          form.password
            ? "User updated and password changed"
            : "User updated successfully",
        );
      } else {
        await api.post("/api/v1/user", payload);
        toast.success("User created successfully");
      }

      setModalOpen(false);
      setEditingUser(null);
      setForm(initialForm);
      setShowPassword(false);

      await fetchUsers();
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setSubmitting(false);
    }
  };

  const handleStatusChange = async () => {
    if (!statusTarget) return;

    setStatusSubmitting(true);

    try {
      await api.patch(`/api/v1/user/${statusTarget.id}/status`, {
        isActive: !statusTarget.isActive,
      });

      toast.success(
        statusTarget.isActive
          ? "User deactivated successfully"
          : "User activated successfully",
      );

      setStatusTarget(null);
      await fetchUsers();
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setStatusSubmitting(false);
    }
  };

  const changePage = (nextPage: number) => {
    if (nextPage < 1 || nextPage > totalPages) return;

    setMeta((previous) => ({
      ...previous,
      page: nextPage,
    }));
  };

  const inputClass =
    "ui-input mt-1.5";

  // same as inputClass without the top margin (the password wrapper owns it)
  const passwordInputClass =
    "ui-input pr-11";

  const buttonClass =
    "ui-btn";

  return (
    <div className="ui-page">
      <PageBanner
        eyebrow="Administration"
        title="User Management"
        description="Create, edit and manage user access."
        icon={UserCog}
        actions={
          <button
            type="button"
            onClick={openCreateModal}
            className="ui-btn ui-btn-banner-solid"
          >
            + Add User
          </button>
        }
      />

      <PageWorkspace
        asideTitle="Users overview"
        aside={
          <>
            <StatTile
              label="Total Users"
              value={meta.total.toLocaleString()}
              hint="All staff accounts"
              icon={UsersIcon}
              tone="brand"
            />
            <StatTile
              label="Active (this page)"
              value={users.filter((user) => user.isActive).length}
              hint="Can sign in"
              icon={UserCheck}
              tone="emerald"
            />
            <StatTile
              label="Inactive (this page)"
              value={users.filter((user) => !user.isActive).length}
              hint="Access disabled"
              icon={UserX}
              tone="rose"
            />
          </>
        }
      >
        {/* Filters */}
        <div className="ui-card p-4">
          <div className="grid grid-cols-1 gap-3 md:grid-cols-4">
            <div className="md:col-span-2">
              <label className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Search Users
              </label>

              <input
                type="search"
                value={searchTerm}
                onChange={(event) => {
                  setSearchTerm(event.target.value);
                  setMeta((previous) => ({ ...previous, page: 1 }));
                }}
                placeholder="Search by name, email or phone..."
                className={inputClass}
              />
            </div>

            <div>
              <label className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Role
              </label>

              <select
                value={roleFilter}
                onChange={(event) => {
                  setRoleFilter(event.target.value);
                  setMeta((previous) => ({ ...previous, page: 1 }));
                }}
                className={inputClass}
              >
                <option value="">All roles</option>

                {ROLES.map((role) => (
                  <option key={role} value={role}>
                    {role.replaceAll("_", " ")}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Status
              </label>

              <select
                value={statusFilter}
                onChange={(event) => {
                  setStatusFilter(event.target.value);
                  setMeta((previous) => ({ ...previous, page: 1 }));
                }}
                className={inputClass}
              >
                <option value="">All statuses</option>
                <option value="true">Active</option>
                <option value="false">Inactive</option>
              </select>
            </div>
          </div>
        </div>

        {/* Table */}
        <div className="ui-card overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
            <h2 className="font-semibold text-slate-900">All Users</h2>

            <span className="text-sm text-slate-500">{meta.total} users</span>
          </div>

          {loading ? (
            <div className="flex min-h-56 items-center justify-center">
              <div className="h-8 w-8 animate-spin rounded-full border-4 border-slate-200 border-t-brand-600" />
            </div>
          ) : errorMessage ? (
            <div className="p-8 text-center">
              <p className="text-sm text-red-600">{errorMessage}</p>

              <button
                type="button"
                onClick={() => void fetchUsers()}
                className={`${buttonClass} mt-4 ui-btn-primary`}
              >
                Retry
              </button>
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[850px] text-left text-sm">
                  <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                    <tr>
                      <th className="px-5 py-4 font-semibold">User</th>
                      <th className="px-5 py-4 font-semibold">Phone</th>
                      <th className="px-5 py-4 font-semibold">Role</th>
                      <th className="px-5 py-4 font-semibold">Language</th>
                      <th className="px-5 py-4 font-semibold">Status</th>
                      <th className="px-5 py-4 font-semibold">Joined</th>
                      <th className="px-5 py-4 text-right font-semibold">
                        Actions
                      </th>
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-slate-100">
                    {users.map((user) => (
                      <tr key={user.id} className="transition hover:bg-slate-50">
                        <td className="px-5 py-4">
                          <div className="font-medium text-slate-900">
                            {user.name}
                          </div>
                          <div className="mt-1 text-xs text-slate-500">
                            {user.email}
                          </div>
                        </td>

                        <td className="px-5 py-4 whitespace-nowrap text-slate-600">
                          {user.phone || "—"}
                        </td>

                        <td className="px-5 py-4">
                          <span className="ui-badge ui-badge-brand capitalize">
                            {user.role.replaceAll("_", " ").toLowerCase()}
                          </span>
                        </td>

                        <td className="px-5 py-4 text-slate-600">
                          {user.preferredLocale}
                        </td>

                        <td className="px-5 py-4">
                          <span
                            className={`rounded-full px-2.5 py-1 text-xs font-medium ${
                              user.isActive
                                ? "bg-green-50 text-green-700"
                                : "bg-red-50 text-red-700"
                            }`}
                          >
                            {user.isActive ? "Active" : "Inactive"}
                          </span>
                        </td>

                        <td className="whitespace-nowrap px-5 py-4 text-slate-600">
                          {new Date(user.createdAt).toLocaleDateString()}
                        </td>

                        <td className="px-5 py-4">
                          <div className="flex justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => openEditModal(user)}
                              className={`${buttonClass} ui-btn-secondary ui-btn-sm`}
                            >
                              Edit
                            </button>

                            <button
                              type="button"
                              onClick={() => setStatusTarget(user)}
                              className={`${buttonClass} ui-btn-sm ${
                                user.isActive
                                  ? "ui-btn-danger-soft"
                                  : "ui-btn-soft"
                              }`}
                            >
                              {user.isActive ? "Disable" : "Enable"}
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}

                    {users.length === 0 && (
                      <tr>
                        <td
                          colSpan={7}
                          className="px-5 py-16 text-center text-slate-500"
                        >
                          No users found.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              {/* Pagination */}
              <div className="flex flex-col gap-3 border-t border-slate-200 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-sm text-slate-500">
                  Showing{" "}
                  {meta.total === 0 ? 0 : (meta.page - 1) * meta.limit + 1} to{" "}
                  {Math.min(meta.page * meta.limit, meta.total)} of {meta.total}{" "}
                  users
                </p>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={meta.page <= 1 || loading}
                    onClick={() => changePage(meta.page - 1)}
                    className={`${buttonClass} ui-btn-secondary`}
                  >
                    Previous
                  </button>

                  <span className="px-2 text-sm text-slate-600">
                    {meta.page} / {totalPages}
                  </span>

                  <button
                    type="button"
                    disabled={loading || meta.page >= totalPages}
                    onClick={() => changePage(meta.page + 1)}
                    className={`${buttonClass} ui-btn-secondary`}
                  >
                    Next
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      </PageWorkspace>

      {/* Create / Edit Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/50 backdrop-blur-[2px] p-4"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeModal();
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="user-modal-title"
            className="my-auto w-full max-w-2xl rounded-2xl bg-white shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-5">
              <div>
                <h2
                  id="user-modal-title"
                  className="text-xl font-bold text-slate-900"
                >
                  {editingUser ? "Edit User" : "Create User"}
                </h2>

                <p className="mt-1 text-sm text-slate-500">
                  {editingUser
                    ? "Update user information and access."
                    : "Add a new user to your system."}
                </p>
              </div>

              <button
                type="button"
                disabled={submitting}
                onClick={closeModal}
                aria-label="Close modal"
                className="rounded-lg px-3 py-2 text-xl text-slate-500 hover:bg-slate-100"
              >
                ×
              </button>
            </div>

            <form onSubmit={handleSubmit}>
              <div className="grid grid-cols-1 gap-5 p-6 sm:grid-cols-2">
                <div>
                  <label className="text-[13px] font-medium text-slate-700">
                    Full Name *
                  </label>

                  <input
                    required
                    value={form.name}
                    onChange={(event) => updateForm("name", event.target.value)}
                    className={inputClass}
                    placeholder="Enter full name"
                  />
                </div>

                <div>
                  <label className="text-[13px] font-medium text-slate-700">
                    Email *
                  </label>

                  <input
                    required
                    type="email"
                    value={form.email}
                    onChange={(event) =>
                      updateForm("email", event.target.value)
                    }
                    className={inputClass}
                    placeholder="user@example.com"
                  />
                </div>

                <div>
                  <label className="text-[13px] font-medium text-slate-700">
                    Phone
                  </label>

                  <input
                    type="tel"
                    value={form.phone}
                    onChange={(event) =>
                      updateForm("phone", event.target.value)
                    }
                    className={inputClass}
                    placeholder="Phone number"
                  />
                </div>

                <div>
                  <label className="text-[13px] font-medium text-slate-700">
                    Role *
                  </label>

                  <select
                    required
                    value={form.role}
                    onChange={(event) => updateForm("role", event.target.value)}
                    className={inputClass}
                  >
                    {ROLES.map((role) => (
                      <option key={role} value={role}>
                        {role.replaceAll("_", " ")}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-[13px] font-medium text-slate-700">
                    Preferred Language
                  </label>

                  <select
                    value={form.preferredLocale}
                    onChange={(event) =>
                      updateForm("preferredLocale", event.target.value)
                    }
                    className={inputClass}
                  >
                    <option value="EN">English</option>
                    <option value="FR">French</option>
                  </select>
                </div>

                {/* Password with show / hide (create + edit) */}
                <div>
                  <label className="text-[13px] font-medium text-slate-700">
                    {editingUser ? "New Password (optional)" : "Password *"}
                  </label>

                  <div className="relative mt-1.5">
                    <input
                      type={showPassword ? "text" : "password"}
                      autoComplete="new-password"
                      required={!editingUser}
                      minLength={8}
                      value={form.password}
                      onChange={(event) =>
                        updateForm("password", event.target.value)
                      }
                      className={passwordInputClass}
                      placeholder={
                        editingUser
                          ? "Leave blank to keep current password"
                          : "Minimum 8 characters"
                      }
                    />

                    <button
                      type="button"
                      onClick={() => setShowPassword((previous) => !previous)}
                      aria-label={
                        showPassword ? "Hide password" : "Show password"
                      }
                      aria-pressed={showPassword}
                      className="absolute right-3 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 hover:text-slate-600"
                    >
                      {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                    </button>
                  </div>

                  {editingUser && (
                    <p className="mt-1 text-xs text-slate-500">
                      Leave blank to keep the existing password.
                    </p>
                  )}
                </div>
              </div>

              <div className="flex flex-col-reverse gap-3 border-t border-slate-200 px-6 py-4 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={closeModal}
                  className={`${buttonClass} ui-btn-secondary`}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={submitting}
                  className={`${buttonClass} ui-btn-primary`}
                >
                  {submitting
                    ? "Saving..."
                    : editingUser
                      ? "Save Changes"
                      : "Create User"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Status Confirmation */}
      {statusTarget && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/50 backdrop-blur-[2px] p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="status-modal-title"
            className="ui-modal"
          >
            <h2
              id="status-modal-title"
              className="text-lg font-bold text-slate-900"
            >
              {statusTarget.isActive ? "Deactivate User?" : "Activate User?"}
            </h2>

            <p className="mt-2 text-sm leading-6 text-slate-600">
              Are you sure you want to{" "}
              {statusTarget.isActive ? "deactivate" : "activate"}{" "}
              <strong>{statusTarget.name}</strong>?
            </p>

            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                disabled={statusSubmitting}
                onClick={() => setStatusTarget(null)}
                className={`${buttonClass} ui-btn-secondary`}
              >
                Cancel
              </button>

              <button
                type="button"
                disabled={statusSubmitting}
                onClick={() => void handleStatusChange()}
                className={`${buttonClass} ${
                  statusTarget.isActive
                    ? "ui-btn-danger"
                    : "ui-btn-primary"
                }`}
              >
                {statusSubmitting
                  ? "Processing..."
                  : statusTarget.isActive
                    ? "Deactivate"
                    : "Activate"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
