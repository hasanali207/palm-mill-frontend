"use client";

import api from "@/lib/axios";
import {
  BadgeCheck,
  CalendarDays,
  Eye,
  EyeOff,
  Languages,
  ShieldCheck,
  ShieldOff,
} from "lucide-react";
import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { PageBanner, PageWorkspace, StatTile } from "../shared/PageLayout";
type UserProfile = {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  role: string;
  preferredLocale: string;
  isActive: boolean;
  createdAt: string;
};

type ProfileForm = {
  name: string;
  phone: string;
  preferredLocale: string;
};

type PasswordForm = {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
};

const initialPasswordForm: PasswordForm = {
  currentPassword: "",
  newPassword: "",
  confirmPassword: "",
};

function getErrorMessage(error: unknown) {
  const err = error as {
    response?: {
      data?: {
        message?: string;
      };
    };
  };

  return err.response?.data?.message || "Something went wrong";
}

export default function ProfilePage() {
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [form, setForm] = useState<ProfileForm>({
    name: "",
    phone: "",
    preferredLocale: "EN",
  });

  const [passwordForm, setPasswordForm] =
    useState<PasswordForm>(initialPasswordForm);

  const [loading, setLoading] = useState(true);
  const [savingProfile, setSavingProfile] = useState(false);
  const [changingPassword, setChangingPassword] = useState(false);
  const [editing, setEditing] = useState(false);
  const [showPasswords, setShowPasswords] = useState({
    current: false,
    new: false,
    confirm: false,
  });
  const fetchProfile = async () => {
    setLoading(true);

    try {
      const response = await api.get("/api/v1/user/profile/me");
      const user: UserProfile = response.data.data;

      setProfile(user);
      setForm({
        name: user.name,
        phone: user.phone || "",
        preferredLocale: user.preferredLocale || "EN",
      });
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void fetchProfile();
  }, []);

  const handleProfileUpdate = async (
    event: React.FormEvent<HTMLFormElement>,
  ) => {
    event.preventDefault();

    if (!form.name.trim()) {
      toast.error("Name is required");
      return;
    }

    setSavingProfile(true);

    try {
      const response = await api.patch("/api/v1/user/profile/me", {
        name: form.name.trim(),
        phone: form.phone.trim() || null,
        preferredLocale: form.preferredLocale,
      });

      const updatedUser: UserProfile = response.data.data;

      setProfile(updatedUser);
      setForm({
        name: updatedUser.name,
        phone: updatedUser.phone || "",
        preferredLocale: updatedUser.preferredLocale || "EN",
      });

      setEditing(false);
      toast.success("Profile updated successfully");
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setSavingProfile(false);
    }
  };

  const handlePasswordChange = async (
    event: React.FormEvent<HTMLFormElement>,
  ) => {
    event.preventDefault();

    if (passwordForm.newPassword.length < 8) {
      toast.error("New password must contain at least 8 characters");
      return;
    }

    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      toast.error("Passwords do not match");
      return;
    }

    setChangingPassword(true);

    try {
      await api.patch("/api/v1/user/profile/me/password", {
        currentPassword: passwordForm.currentPassword,
        newPassword: passwordForm.newPassword,
      });

      setPasswordForm(initialPasswordForm);
      toast.success("Password changed successfully");
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setChangingPassword(false);
    }
  };

  const inputClass =
    "ui-input mt-2";

  const buttonClass =
    "ui-btn";

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <div className="h-9 w-9 animate-spin rounded-full border-4 border-slate-200 border-t-brand-600" />
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="p-6 text-center">
        <p className="text-slate-600">Unable to load your profile.</p>

        <button
          type="button"
          onClick={() => void fetchProfile()}
          className={`${buttonClass} mt-4 ui-btn-primary`}
        >
          Try Again
        </button>
      </div>
    );
  }

  return (
    <div className="ui-page">
      <PageBanner
        eyebrow="My Account"
        title={
          <span className="flex items-center gap-4">
            <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-gold-400 text-2xl font-bold text-brand-950 shadow-lg">
              {profile.name.charAt(0).toUpperCase()}
            </span>
            <span className="min-w-0">
              <span className="block truncate">{profile.name}</span>
              <span className="block truncate text-sm font-normal text-brand-100/80">
                {profile.email}
              </span>
            </span>
          </span>
        }
        description="Manage your personal information and account security."
        actions={
          !editing && (
            <button
              type="button"
              onClick={() => setEditing(true)}
              className="ui-btn ui-btn-banner-solid"
            >
              Edit Profile
            </button>
          )
        }
      />

      <PageWorkspace
        asideTitle="Account"
        aside={
          <>
            <StatTile
              label="Status"
              value={profile.isActive ? "Active" : "Inactive"}
              hint={profile.isActive ? "You can sign in" : "Access disabled"}
              icon={profile.isActive ? BadgeCheck : ShieldOff}
              tone={profile.isActive ? "emerald" : "rose"}
            />
            <StatTile
              label="Role"
              value={profile.role.replaceAll("_", " ").toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase())}
              hint="Assigned by an administrator"
              icon={ShieldCheck}
              tone="brand"
            />
            <StatTile
              label="Language"
              value={profile.preferredLocale === "FR" ? "Français" : "English"}
              hint="Interface language"
              icon={Languages}
              tone="sky"
            />
            <StatTile
              label="Member since"
              value={new Date(profile.createdAt).toLocaleDateString("en-GB", {
                day: "2-digit",
                month: "short",
                year: "numeric",
              })}
              icon={CalendarDays}
              tone="violet"
            />
          </>
        }
      >
        {/* Personal information */}
        <section className="ui-card">
          <div className="border-b border-slate-200 px-5 py-4 sm:px-8">
            <h2 className="font-semibold text-slate-900">
              Personal Information
            </h2>

            <p className="mt-1 text-sm text-slate-500">
              Update your name, phone number and preferred language.
            </p>
          </div>

          <form onSubmit={handleProfileUpdate}>
            <div className="ui-form-grid p-5 sm:p-8">
              <div>
                <label className="text-[13px] font-medium text-slate-700">
                  Full Name
                </label>

                {editing ? (
                  <input
                    required
                    value={form.name}
                    onChange={(event) =>
                      setForm((prev) => ({
                        ...prev,
                        name: event.target.value,
                      }))
                    }
                    className={inputClass}
                    placeholder="Your full name"
                  />
                ) : (
                  <p className="mt-2 rounded-lg bg-slate-50 px-3 py-2.5 text-sm text-slate-800">
                    {profile.name}
                  </p>
                )}
              </div>

              <div>
                <label className="text-[13px] font-medium text-slate-700">
                  Email Address
                </label>

                <p className="mt-2 rounded-lg bg-slate-100 px-3 py-2.5 text-sm text-slate-600">
                  {profile.email}
                </p>

                <p className="mt-1 text-xs text-slate-500">
                  Contact your administrator if your email needs to change.
                </p>
              </div>

              <div>
                <label className="text-[13px] font-medium text-slate-700">
                  Phone Number
                </label>

                {editing ? (
                  <input
                    type="tel"
                    value={form.phone}
                    onChange={(event) =>
                      setForm((prev) => ({
                        ...prev,
                        phone: event.target.value,
                      }))
                    }
                    className={inputClass}
                    placeholder="Enter phone number"
                  />
                ) : (
                  <p className="mt-2 rounded-lg bg-slate-50 px-3 py-2.5 text-sm text-slate-800">
                    {profile.phone || "Not provided"}
                  </p>
                )}
              </div>

              <div>
                <label className="text-[13px] font-medium text-slate-700">
                  Role
                </label>

                <p className="mt-2 rounded-lg bg-slate-100 px-3 py-2.5 text-sm text-slate-600">
                  {profile.role.replaceAll("_", " ")}
                </p>

                <p className="mt-1 text-xs text-slate-500">
                  Only an authorized administrator can change your role.
                </p>
              </div>

              <div>
                <label className="text-[13px] font-medium text-slate-700">
                  Preferred Language
                </label>

                {editing ? (
                  <select
                    value={form.preferredLocale}
                    onChange={(event) =>
                      setForm((prev) => ({
                        ...prev,
                        preferredLocale: event.target.value,
                      }))
                    }
                    className={inputClass}
                  >
                    <option value="EN">English</option>
                    <option value="FR">French</option>
                  </select>
                ) : (
                  <p className="mt-2 rounded-lg bg-slate-50 px-3 py-2.5 text-sm text-slate-800">
                    {profile.preferredLocale}
                  </p>
                )}
              </div>

              <div>
                <label className="text-[13px] font-medium text-slate-700">
                  Member Since
                </label>

                <p className="mt-2 rounded-lg bg-slate-50 px-3 py-2.5 text-sm text-slate-800">
                  {new Date(profile.createdAt).toLocaleDateString()}
                </p>
              </div>
            </div>

            {editing && (
              <div className="flex justify-end gap-3 border-t border-slate-200 px-5 py-4 sm:px-8">
                <button
                  type="button"
                  disabled={savingProfile}
                  onClick={() => {
                    setForm({
                      name: profile.name,
                      phone: profile.phone || "",
                      preferredLocale: profile.preferredLocale || "EN",
                    });

                    setEditing(false);
                  }}
                  className={`${buttonClass} ui-btn-secondary`}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={savingProfile}
                  className={`${buttonClass} ui-btn-primary`}
                >
                  {savingProfile ? "Saving..." : "Save Changes"}
                </button>
              </div>
            )}
          </form>
        </section>

        {/* Password security */}
        <section className="ui-card">
          <div className="border-b border-slate-200 px-5 py-4 sm:px-8">
            <h2 className="font-semibold text-slate-900">Account Security</h2>

            <p className="mt-1 text-sm text-slate-500">
              Change your password to keep your account secure.
            </p>
          </div>

          <form
            onSubmit={handlePasswordChange}
            className="space-y-5 p-5 sm:p-8"
          >
            <div className="ui-form-grid">
              <div className="sm:col-span-2">
                <label className="text-[13px] font-medium text-slate-700">
                  Current Password
                </label>

                <div className="relative">
                  <input
                    type={showPasswords.current ? "text" : "password"}
                    autoComplete="current-password"
                    required
                    value={passwordForm.currentPassword}
                    onChange={(event) =>
                      setPasswordForm((prev) => ({
                        ...prev,
                        currentPassword: event.target.value,
                      }))
                    }
                    className={`${inputClass} pr-12`}
                    placeholder="Enter current password"
                  />

                  <button
                    type="button"
                    onClick={() =>
                      setShowPasswords((prev) => ({
                        ...prev,
                        current: !prev.current,
                      }))
                    }
                    aria-label={
                      showPasswords.current
                        ? "Hide current password"
                        : "Show current password"
                    }
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-800"
                  >
                    {showPasswords.current ? (
                      <EyeOff size={20} />
                    ) : (
                      <Eye size={20} />
                    )}
                  </button>
                </div>
              </div>

              <div>
                <label className="text-[13px] font-medium text-slate-700">
                  New Password
                </label>

                <div className="relative">
                  <input
                    type={showPasswords.new ? "text" : "password"}
                    autoComplete="new-password"
                    required
                    minLength={8}
                    value={passwordForm.newPassword}
                    onChange={(event) =>
                      setPasswordForm((prev) => ({
                        ...prev,
                        newPassword: event.target.value,
                      }))
                    }
                    className={`${inputClass} pr-12`}
                    placeholder="Minimum 8 characters"
                  />

                  <button
                    type="button"
                    onClick={() =>
                      setShowPasswords((prev) => ({
                        ...prev,
                        new: !prev.new,
                      }))
                    }
                    aria-label={
                      showPasswords.new
                        ? "Hide new password"
                        : "Show new password"
                    }
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-800"
                  >
                    {showPasswords.new ? (
                      <EyeOff size={20} />
                    ) : (
                      <Eye size={20} />
                    )}
                  </button>
                </div>
              </div>

              <div>
                <label className="text-[13px] font-medium text-slate-700">
                  Confirm New Password
                </label>

                <div className="relative">
                  <input
                    type={showPasswords.confirm ? "text" : "password"}
                    autoComplete="new-password"
                    required
                    minLength={8}
                    value={passwordForm.confirmPassword}
                    onChange={(event) =>
                      setPasswordForm((prev) => ({
                        ...prev,
                        confirmPassword: event.target.value,
                      }))
                    }
                    className={`${inputClass} pr-12`}
                    placeholder="Repeat new password"
                  />

                  <button
                    type="button"
                    onClick={() =>
                      setShowPasswords((prev) => ({
                        ...prev,
                        confirm: !prev.confirm,
                      }))
                    }
                    aria-label={
                      showPasswords.confirm
                        ? "Hide confirm password"
                        : "Show confirm password"
                    }
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-800"
                  >
                    {showPasswords.confirm ? (
                      <EyeOff size={20} />
                    ) : (
                      <Eye size={20} />
                    )}
                  </button>
                </div>
              </div>
            </div>

            <div className="flex justify-end border-t border-slate-100 pt-5">
              <button
                type="submit"
                disabled={changingPassword}
                className={`${buttonClass} ui-btn-primary`}
              >
                {changingPassword ? "Updating Password..." : "Change Password"}
              </button>
            </div>
          </form>
        </section>
      </PageWorkspace>
    </div>
  );
}
