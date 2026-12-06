"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/browser";
import { getMyProfile } from "@/lib/profile-client";
import { compressImage } from "@/lib/image";
import { normalizePhone } from "@/lib/phone";
import { unsubscribeForLogout } from "@/lib/use-push";
import {
  KOLEJ_OPTIONS,
  DEMO_KOLEJ,
  type Profile,
  type BlockedUser,
} from "@/lib/types";
import { Avatar } from "@/components/avatar";
import { SavedToast, useSavedToast } from "@/components/toast";
import PhotoCropModal from "./photo-crop-modal";
import { errorMessage } from "@/lib/errors";

function friendlyUploadError(err: unknown): string {
  const message = errorMessage(err, "");
  if (/row-level security/i.test(message))
    return "Couldn't save the photo. Please try again.";
  return "Upload failed. Please try again.";
}

const inputClass =
  "min-h-[44px] w-full rounded-xl border border-gray-300 bg-white px-4 py-3 text-base outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-700/30";

export default function ProfileForm() {
  const router = useRouter();
  const qrRef = useRef<HTMLInputElement>(null);
  const photoRef = useRef<HTMLInputElement>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [qrUrl, setQrUrl] = useState<string | null>(null);

  // edit fields
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState("");
  const [kolej, setKolej] = useState("");
  const [block, setBlock] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);

  // uploads
  const [uploadingQr, setUploadingQr] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [qrError, setQrError] = useState<string | null>(null);
  const [blockError, setBlockError] = useState<string | null>(null);

  // save account
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [savingAccount, setSavingAccount] = useState(false);
  const [accountMsg, setAccountMsg] = useState<string | null>(null);
  const [accountError, setAccountError] = useState<string | null>(null);

  // blocked users (with names via get_my_blocked)
  const [blocked, setBlocked] = useState<BlockedUser[]>([]);

  // toast + account email + photo crop
  const { toastMessage, showToast } = useSavedToast();
  const [currentEmail, setCurrentEmail] = useState<string | null>(null);
  const [changePwOpen, setChangePwOpen] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmNewPassword, setConfirmNewPassword] = useState("");
  const [updatingPassword, setUpdatingPassword] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [cropImage, setCropImage] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      const p = await getMyProfile();
      setProfile(p);
      if (p) {
        setName(p.name);
        setKolej(p.kolej);
        setBlock(p.block);
        setWhatsapp(p.whatsapp);
        if (p.duitnow_qr_path) {
          const supabase = createClient();
          const { data } = await supabase.storage
            .from("duitnow-qr")
            .createSignedUrl(p.duitnow_qr_path, 600);
          if (data) setQrUrl(data.signedUrl);
        }
      }
      const supabase = createClient();
      const { data: userData } = await supabase.auth.getUser();
      if (userData.user?.email) {
        setCurrentEmail(userData.user.email);
        setEmail(userData.user.email);
      }
      const { data: blockedData, error: blockedError } = await supabase.rpc(
        "get_my_blocked",
      );
      if (!blockedError) setBlocked((blockedData ?? []) as BlockedUser[]);
    })();
  }, []);

  async function handleQrFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setQrError(null);
    setUploadingQr(true);
    try {
      const p = await getMyProfile();
      if (!p) throw new Error("Profile missing — please refresh.");
      const blob = await compressImage(file, 1024);
      const path = `${p.id}/qr`;
      const supabase = createClient();
      const { error: uploadError } = await supabase.storage
        .from("duitnow-qr")
        .upload(path, blob, { contentType: "image/jpeg", upsert: true });
      if (uploadError) throw uploadError;
      const { error: updateError } = await supabase
        .from("profiles")
        .update({ duitnow_qr_path: path })
        .eq("id", p.id);
      if (updateError) throw updateError;
      const { data: urlData } = await supabase.storage
        .from("duitnow-qr")
        .createSignedUrl(path, 600);
      if (urlData) setQrUrl(urlData.signedUrl);
      setProfile({ ...p, duitnow_qr_path: path });
      showToast("Saved ✓");
    } catch (err) {
      setQrError(friendlyUploadError(err));
    } finally {
      setUploadingQr(false);
      if (qrRef.current) qrRef.current.value = "";
    }
  }

  async function handlePhotoFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (photoRef.current) photoRef.current.value = "";
    setCropImage(URL.createObjectURL(file));
  }

  async function uploadCroppedPhoto(cropped: Blob) {
    setPhotoError(null);
    setUploadingPhoto(true);
    try {
      const p = await getMyProfile();
      if (!p) throw new Error("Profile missing — please refresh.");
      const path = `${p.id}/photo`;
      const supabase = createClient();
      const { error: uploadError } = await supabase.storage
        .from("profile-photos")
        .upload(path, cropped, { contentType: "image/jpeg", upsert: true });
      if (uploadError) throw uploadError;
      const { error: updateError } = await supabase
        .from("profiles")
        .update({ photo_path: path })
        .eq("id", p.id);
      if (updateError) throw updateError;
      setProfile({ ...p, photo_path: path });
      showToast("Saved ✓");
      router.refresh();
    } catch (err) {
      setPhotoError(friendlyUploadError(err));
    } finally {
      setUploadingPhoto(false);
    }
  }

  async function saveProfile(e: React.FormEvent) {
    e.preventDefault();
    const error: string | null = !name.trim()
      ? "Please enter your name."
      : !kolej
        ? "Please select your kolej."
        : !block.trim()
          ? "Please enter your block (e.g. Blok A)."
          : (() => {
              const normalized = normalizePhone(whatsapp);
              return normalized
                ? null
                : "Enter a valid phone number, e.g. 012-345 6789 (8-15 digits).";
            })();
    setProfileError(error);
    if (error) return;

    setSavingProfile(true);
    try {
      const supabase = createClient();
      const { error: updateError } = await supabase
        .from("profiles")
        .update({
          name: name.trim(),
          kolej,
          block: block.trim(),
          whatsapp: normalizePhone(whatsapp)!,
        })
        .eq("id", profile!.id);
      if (updateError) throw updateError;
      setProfile({ ...profile!, name: name.trim(), kolej, block: block.trim() });
      setEditing(false);
      showToast("Saved ✓");
      router.refresh();
    } catch (err) {
      setProfileError(
        errorMessage(err, "Could not save. Please try again."),
      );
    } finally {
      setSavingProfile(false);
    }
  }

  async function saveAccount(e: React.FormEvent) {
    e.preventDefault();
    setAccountError(null);
    setAccountMsg(null);
    if (!email.trim() || !/^\S+@\S+\.\S+$/.test(email.trim())) {
      setAccountError("Enter a valid email address.");
      return;
    }
    if (password.length < 8) {
      setAccountError("Password must be at least 8 characters.");
      return;
    }
    if (password !== confirmPassword) {
      setAccountError("Passwords don't match.");
      return;
    }
    setSavingAccount(true);
    try {
      const supabase = createClient();
      const sameEmail =
        currentEmail && email.trim().toLowerCase() === currentEmail.toLowerCase();
      const update = sameEmail ? { password } : { email: email.trim(), password };
      const { error } = await supabase.auth.updateUser(update);
      if (error) {
        const message = error.message;
        if (/different from the old password|same_password/i.test(message)) {
          // the new password equals the current one — everything is already saved
          showToast("Saved ✓");
          setAccountMsg("Saved! You can now log in with this email on any phone.");
          setPassword("");
          setConfirmPassword("");
          return;
        }
        if (/rate limit/i.test(message)) {
          setAccountError(
            "Too many tries — please wait a few minutes and try again.",
          );
          return;
        }
        throw error;
      }
      if (!sameEmail) setCurrentEmail(email.trim().toLowerCase());
      showToast("Saved ✓");
      setAccountMsg("Saved! You can now log in with this email on any phone.");
      setPassword("");
      setConfirmPassword("");
    } catch (err) {
      const message =
        errorMessage(err, "Could not save. Please try again.");
      setAccountError(
        /already registered|already been registered/i.test(message)
          ? "This email is already registered. Try logging in with it instead."
          : message,
      );
    } finally {
      setSavingAccount(false);
    }
  }

  async function updatePassword(e: React.FormEvent) {
    e.preventDefault();
    setPasswordError(null);
    if (newPassword.length < 8) {
      setPasswordError("Password must be at least 8 characters.");
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setPasswordError("Passwords don't match.");
      return;
    }
    setUpdatingPassword(true);
    try {
      const supabase = createClient();
      // verify the current password first
      if (!currentEmail) throw new Error("No email saved on this account.");
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email: currentEmail,
        password: currentPassword,
      });
      if (signInError) {
        setPasswordError("Current password is wrong.");
        return;
      }
      const { error } = await supabase.auth.updateUser({ password: newPassword });
      if (error) {
        const message = error.message;
        if (/different from the old password|same_password/i.test(message)) {
          setPasswordError("New password must be different from your current one.");
          return;
        }
        if (/rate limit/i.test(message)) {
          setPasswordError("Too many tries — please wait a few minutes and try again.");
          return;
        }
        throw error;
      }
      showToast("Saved ✓");
      setCurrentPassword("");
      setNewPassword("");
      setConfirmNewPassword("");
      setChangePwOpen(false);
      setPasswordError(null);
    } catch (err) {
      setPasswordError(errorMessage(err, "Could not update. Please try again."));
    } finally {
      setUpdatingPassword(false);
    }
  }

  const [loggingOut, setLoggingOut] = useState(false);

  async function logout() {
    setLoggingOut(true);
    let signedOut = false;
    try {
      const supabase = createClient();
      const { data: userData } = await supabase.auth.getUser();
      const user = userData.user;
      // "saved" = has an email or is a full (non-anonymous) account
      const saved = Boolean(user?.email) || user?.is_anonymous === false;
      if (
        !saved &&
        !window.confirm(
          "You haven't saved this account with an email. If you log out, you can't get back into it. Log out anyway?",
        )
      ) {
        // Cancel: do nothing at all.
        setLoggingOut(false);
        return;
      }
      await unsubscribeForLogout();
      await supabase.auth.signOut();
      signedOut = true;
    } catch {
      // push cleanup or signOut may fail; only navigate if signed out
      if (!signedOut) {
        const supabase = createClient();
        const { data: userData } = await supabase.auth.getUser();
        signedOut = !userData.user;
      }
    }
    if (signedOut) {
      router.replace("/onboarding");
      router.refresh();
    } else {
      setLoggingOut(false);
    }
  }

  async function unblock(blockedId: string) {
    const supabase = createClient();
    const { error } = await supabase
      .from("blocks")
      .delete()
      .eq("blocker_id", profile!.id)
      .eq("blocked_id", blockedId);
    if (error) {
      setBlockError("Could not unblock. Please try again.");
      return;
    }
    setBlocked((prev) => prev.filter((b) => b.blocked_id !== blockedId));
    showToast("Unblocked ✓");
  }

  if (!profile) {
    return <p className="text-sm text-gray-500">Loading…</p>;
  }

  const isDemoProfile = profile.kolej === DEMO_KOLEJ;
  const kolejOptions = isDemoProfile
    ? ([] as readonly string[])
    : (KOLEJ_OPTIONS.filter((k) => k !== DEMO_KOLEJ) as readonly string[]);

  return (
    <div className="flex flex-col gap-4">
      {/* Identity card */}
      <div className="flex items-center gap-4 card-v3 p-4">
        <Avatar name={profile.name} photoPath={profile.photo_path} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-lg font-bold">{profile.name}</p>
          <p className="truncate text-sm text-gray-600">
            {profile.kolej} · {profile.block}
          </p>
          <p className="truncate text-sm text-gray-600">
            WhatsApp {profile.whatsapp}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setEditing((v) => !v)}
          className="min-h-[44px] shrink-0 rounded-full border border-teal-700 px-4 text-sm font-bold text-teal-700"
        >
          {editing ? "Close" : "Edit"}
        </button>
      </div>

      {/* Edit form */}
      {editing && (
        <form onSubmit={saveProfile} className="card-v3 p-4">
          <div className="flex flex-col gap-3">
            <div>
              <label htmlFor="edit-name" className="mb-1 block text-sm font-semibold">
                Name
              </label>
              <input
                id="edit-name"
                className={inputClass}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Your name"
              />
            </div>
            <div>
              <label htmlFor="edit-kolej" className="mb-1 block text-sm font-semibold">
                Kolej
              </label>
              {isDemoProfile ? (
                <input className={inputClass} value="Demo Kolej" readOnly disabled />
              ) : (
              <select
                id="edit-kolej"
                className={inputClass}
                value={kolej}
                onChange={(e) => setKolej(e.target.value)}
              >
                <option value="" disabled>
                  Select your kolej
                </option>
                {kolejOptions.map((k) => (
                  <option key={k} value={k}>
                    {k}
                  </option>
                ))}
              </select>
              )}
              {kolej === DEMO_KOLEJ && (
                <p className="mt-1 text-xs text-gray-500">
                  Demo mode: you practise with sample parcels. Pick your real kolej
                  anytime to use it for real.
                </p>
              )}
            </div>
            <div>
              <label htmlFor="edit-block" className="mb-1 block text-sm font-semibold">
                Block
              </label>
              <input
                id="edit-block"
                className={inputClass}
                value={block}
                onChange={(e) => setBlock(e.target.value)}
                placeholder="e.g. Blok A"
              />
            </div>
            <div>
              <label htmlFor="edit-whatsapp" className="mb-1 block text-sm font-semibold">
                WhatsApp number
              </label>
              <input
                id="edit-whatsapp"
                className={inputClass}
                value={whatsapp}
                onChange={(e) => setWhatsapp(e.target.value)}
                placeholder="012-345 6789"
                inputMode="tel"
              />
            </div>
          </div>
          {profileError && (
            <p className="mt-2 text-sm text-red-600">{profileError}</p>
          )}
          <button
            type="submit"
            disabled={savingProfile}
            className="mt-4 min-h-[52px] w-full rounded-full bg-teal-700 text-base font-bold text-white disabled:opacity-60"
          >
            {savingProfile ? "Saving…" : "Save changes"}
          </button>
        </form>
      )}

      {/* Profile photo */}
      <div className="card-v3 p-4">
        <p className="font-bold">Profile photo</p>
        <p className="mb-3 text-sm text-gray-600">
          Profile photo (optional): add a clear photo of your face (your PutraVID
          photo works too). It helps others trust you. Crop out your matric number
          and IC.
        </p>
        <input
          ref={photoRef}
          id="photo-upload"
          type="file"
          accept="image/*"
          onChange={handlePhotoFile}
          className="hidden"
        />
        <label
          htmlFor="photo-upload"
          className="flex min-h-[44px] cursor-pointer items-center justify-center rounded-full border border-teal-700 px-4 py-3 text-sm font-bold text-teal-700"
        >
          {uploadingPhoto
            ? "Uploading…"
            : profile.photo_path
              ? "Replace photo"
              : "Upload photo"}
        </label>
        {photoError && <p className="mt-2 text-sm text-red-600">{photoError}</p>}
      </div>

      {/* DuitNow QR */}
      <div className="card-v3 p-4">
        <p className="mb-1 font-bold">Your DuitNow QR</p>
        <p className="mb-3 text-sm text-gray-600">
          Add your DuitNow QR so people can tip you.
        </p>
        {qrUrl && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={qrUrl}
            alt="My DuitNow QR"
            className="mx-auto max-h-64 rounded-xl object-contain"
          />
        )}
        <input
          ref={qrRef}
          id="duitnow-upload"
          type="file"
          accept="image/*"
          onChange={handleQrFile}
          className="hidden"
        />
        <label
          htmlFor="duitnow-upload"
          className="mt-3 flex min-h-[44px] cursor-pointer items-center justify-center rounded-full bg-teal-700 px-4 py-3 text-sm font-bold text-white"
        >
          {uploadingQr
            ? "Uploading…"
            : qrUrl
              ? "Replace QR image"
              : "Upload QR image"}
        </label>
        {qrError && <p className="mt-2 text-sm text-red-600">{qrError}</p>}
      </div>

      {/* Save account — hidden for demo users */}
      {!isDemoProfile && (
      <div className="card-v3 p-4">
        <p className="font-bold">Save my account</p>
        {currentEmail ? (
          <>
            <p className="mt-2 rounded-xl bg-green-50 px-3 py-2 text-sm text-green-800">
              Saved ✓ — you can log in with {currentEmail} on any phone.
            </p>
            {!changePwOpen ? (
              <button
                type="button"
                onClick={() => {
                  setChangePwOpen(true);
                  setPasswordError(null);
                }}
                className="mt-3 min-h-[44px] rounded-full border border-teal-700 px-4 py-2.5 text-sm font-bold text-teal-700"
              >
                Change password
              </button>
            ) : (
              <form onSubmit={updatePassword} className="mt-3 flex flex-col gap-3" noValidate>
                <input
                  id="current-password"
                  type="password"
                  className={inputClass}
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder="Current password"
                  autoComplete="current-password"
                />
                <input
                  id="new-password"
                  type="password"
                  className={inputClass}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="New password (min 8 characters)"
                  autoComplete="new-password"
                />
                <input
                  id="confirm-new-password"
                  type="password"
                  className={inputClass}
                  value={confirmNewPassword}
                  onChange={(e) => setConfirmNewPassword(e.target.value)}
                  placeholder="Confirm new password"
                  autoComplete="new-password"
                />
                {passwordError && (
                  <p className="text-sm text-red-600">{passwordError}</p>
                )}
                <div className="flex items-center gap-3">
                  <button
                    type="submit"
                    disabled={updatingPassword}
                    className="min-h-[44px] flex-1 rounded-full bg-teal-700 text-sm font-bold text-white disabled:opacity-60"
                  >
                    {updatingPassword ? "Updating…" : "Update password"}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setChangePwOpen(false);
                      setPasswordError(null);
                      setCurrentPassword("");
                      setNewPassword("");
                      setConfirmNewPassword("");
                    }}
                    className="min-h-[44px] px-3 text-sm font-semibold text-gray-500 underline"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            )}
          </>
        ) : (
          <>
            <p className="mb-3 text-sm text-gray-600">
              Add an email and password so you can log in on a new phone without
              losing your parcels.
            </p>
            <form onSubmit={saveAccount} className="flex flex-col gap-3" noValidate>
              <input
                id="account-email"
                type="email"
                className={inputClass}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                autoComplete="email"
              />
              <input
                id="account-password"
                type="password"
                className={inputClass}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Password (min 8 characters)"
                autoComplete="new-password"
              />
              <input
                id="account-confirm-password"
                type="password"
                className={inputClass}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Confirm password"
                autoComplete="new-password"
              />
              {accountMsg && (
                <p className="rounded-xl bg-green-50 px-3 py-2 text-sm text-green-800">
                  {accountMsg}
                </p>
              )}
              {accountError && (
                <p className="text-sm text-red-600">{accountError}</p>
              )}
              <button
                type="submit"
                disabled={savingAccount}
                className="min-h-[52px] w-full rounded-full bg-teal-700 text-base font-bold text-white disabled:opacity-60"
              >
                {savingAccount ? "Saving…" : "Save my account"}
              </button>
            </form>
          </>
        )}
      </div>
      )}

      {/* Blocked users */}
      <div className="card-v3 p-4">
        <p className="font-bold">Blocked users</p>
        {blockError && <p className="mt-1 text-sm text-red-600">{blockError}</p>}
        {blocked.length === 0 ? (
          <p className="mt-2 text-sm text-gray-500">You haven&apos;t blocked anyone.</p>
        ) : (
          <ul className="mt-2 flex flex-col gap-2">
            {blocked.map((b) => (
              <li
                key={b.blocked_id}
                className="flex items-center justify-between gap-3 rounded-xl bg-gray-50 px-3 py-2"
              >
                <span className="flex min-w-0 items-center gap-3">
                  <Avatar name={b.name ?? ""} photoPath={b.photo_path} size={36} />
                  <span className="truncate text-sm font-bold">{b.name}</span>
                </span>
                <button
                  type="button"
                  onClick={() => unblock(b.blocked_id)}
                  className="min-h-[44px] shrink-0 rounded-full border border-gray-300 px-4 text-sm font-bold text-gray-700"
                >
                  Unblock
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>


      <p className="text-center text-sm">
        Need help?{" "}
        <Link href="/help" className="font-semibold text-teal-700 underline">
          Contact us
        </Link>
      </p>

      <button
        type="button"
        onClick={logout}
        className="min-h-[52px] w-full rounded-full border border-red-600 bg-white text-base font-bold text-red-600"
      >
        {loggingOut ? "Logging out…" : "Log out"}
      </button>

      {cropImage && (
        <PhotoCropModal
          image={cropImage}
          onCancel={() => setCropImage(null)}
          onUse={async (blob) => {
            setCropImage(null);
            await uploadCroppedPhoto(blob);
          }}
        />
      )}

      <SavedToast message={toastMessage} />
    </div>
  );
}
