import { useState, useEffect, useRef } from "react";
import { toast } from "react-toastify";
import { useAuth } from "../../hooks/useAuth.js";
import * as personsApi from "../../api/persons.js";
import * as authApi from "../../api/auth.js";
import ErrorAlert from "../../components/common/ErrorAlert.jsx";

// ─── constants ────────────────────────────────────────────────────────────────

const SUFFIX_OPTIONS = [
  "Jr.",
  "Sr.",
  "II",
  "III",
  "IV",
  "V",
  "DVM",
  "VMD",
  "CVT",
  "RVT",
];
const AVATAR_ALLOWED_TYPES = ["image/jpeg", "image/png"];
const AVATAR_MAX_BYTES = 5 * 1024 * 1024; // 5 MB

const EMPTY_PERSON_FORM = {
  first_name: "",
  middle_name: "",
  last_name: "",
  suffix: "",
};
const EMPTY_PW_FORM = {
  current_password: "",
  new_password: "",
  confirm_new_password: "",
};

// ─── main page ────────────────────────────────────────────────────────────────

const ProfilePage = () => {
  const { user } = useAuth();

  // ── person state ──────────────────────────────────────────────────────────
  const [person, setPerson] = useState(null);
  const [personForm, setPersonForm] = useState(EMPTY_PERSON_FORM);
  const [personErrors, setPersonErrors] = useState({});
  const [personSaving, setPersonSaving] = useState(false);
  const [personApiError, setPersonApiError] = useState(null);

  // ── avatar state ──────────────────────────────────────────────────────────
  const [avatarUrl, setAvatarUrl] = useState(null);
  const [avatarUploading, setAvatarUploading] = useState(false);
  const [avatarRemoving, setAvatarRemoving] = useState(false);
  const avatarInputRef = useRef(null);

  // ── password state ────────────────────────────────────────────────────────
  const [pwForm, setPwForm] = useState(EMPTY_PW_FORM);
  const [pwErrors, setPwErrors] = useState({});
  const [pwSaving, setPwSaving] = useState(false);
  const [pwApiError, setPwApiError] = useState(null);

  // ── page state ────────────────────────────────────────────────────────────
  const [loading, setLoading] = useState(true);

  // ── load ──────────────────────────────────────────────────────────────────

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const result = await personsApi.getOwnProfile();
        if (cancelled) return;
        const p = result.data;
        setPerson(p);
        setPersonForm({
          first_name: p.first_name ?? "",
          middle_name: p.middle_name ?? "",
          last_name: p.last_name ?? "",
          suffix: p.suffix ?? "",
        });
        setAvatarUrl(p.avatar_url ?? null);
      } catch (err) {
        // 404 means no person profile yet — graceful; surface anything else
        if (err?.response?.status !== 404) {
          toast.error("Failed to load profile.");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    load();
    return () => {
      cancelled = true;
    };
  }, []);

  // ── form helpers ──────────────────────────────────────────────────────────

  const handlePersonChange = (e) => {
    const { name, value } = e.target;
    setPersonForm((f) => ({ ...f, [name]: value }));
    if (personErrors[name])
      setPersonErrors((p) => ({ ...p, [name]: undefined }));
  };

  const handlePwChange = (e) => {
    const { name, value } = e.target;
    setPwForm((f) => ({ ...f, [name]: value }));
    if (pwErrors[name]) setPwErrors((p) => ({ ...p, [name]: undefined }));
  };

  // ── validation ────────────────────────────────────────────────────────────

  const validatePerson = () => {
    const errs = {};
    if (!personForm.first_name.trim())
      errs.first_name = "First name is required.";
    if (!personForm.last_name.trim()) errs.last_name = "Last name is required.";
    return errs;
  };

  const validatePw = () => {
    const errs = {};
    if (!pwForm.current_password)
      errs.current_password = "Current password is required.";
    if (!pwForm.new_password) errs.new_password = "New password is required.";
    else if (pwForm.new_password.length < 8)
      errs.new_password = "Password must be at least 8 characters.";
    if (!pwForm.confirm_new_password)
      errs.confirm_new_password = "Please confirm the new password.";
    else if (pwForm.new_password !== pwForm.confirm_new_password)
      errs.confirm_new_password = "Passwords do not match.";
    return errs;
  };

  // ── avatar handlers ───────────────────────────────────────────────────────

  const handleAvatarFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    // Reset so the same file can be re-selected after a removal
    e.target.value = "";

    if (!AVATAR_ALLOWED_TYPES.includes(file.type)) {
      toast.error("Only JPEG and PNG images are allowed.");
      return;
    }
    if (file.size > AVATAR_MAX_BYTES) {
      toast.error("Avatar image must be 5 MB or smaller.");
      return;
    }

    const formData = new FormData();
    formData.append("file", file);
    setAvatarUploading(true);
    try {
      const res = await personsApi.uploadAvatar(formData);
      setAvatarUrl(res.data.avatar_url);
      window.dispatchEvent(
        new CustomEvent("ov:avatarChanged", {
          detail: { avatar_url: res.data.avatar_url },
        }),
      );
      toast.success("Avatar updated.");
    } catch (err) {
      toast.error(err?.response?.data?.message ?? "Failed to upload avatar.");
    } finally {
      setAvatarUploading(false);
    }
  };

  const handleAvatarRemove = async () => {
    setAvatarRemoving(true);
    try {
      await personsApi.clearAvatar();
      setAvatarUrl(null);
      window.dispatchEvent(
        new CustomEvent("ov:avatarChanged", { detail: { avatar_url: null } }),
      );
      toast.success("Avatar removed.");
    } catch (err) {
      toast.error(err?.response?.data?.message ?? "Failed to remove avatar.");
    } finally {
      setAvatarRemoving(false);
    }
  };

  // ── submit (person profile) ───────────────────────────────────────────────

  const handlePersonSave = async (e) => {
    e.preventDefault();
    const errs = validatePerson();
    if (Object.keys(errs).length > 0) {
      setPersonErrors(errs);
      return;
    }
    setPersonSaving(true);
    setPersonApiError(null);
    try {
      const payload = {
        first_name: personForm.first_name.trim(),
        middle_name: personForm.middle_name.trim() || null,
        last_name: personForm.last_name.trim(),
        suffix: personForm.suffix || null,
      };
      const res = person
        ? await personsApi.updateOwnProfile(payload)
        : await personsApi.create(payload);
      setPerson(res.data);
      window.dispatchEvent(
        new CustomEvent("ov:profileChanged", { detail: res.data }),
      );
      toast.success("Profile saved.");
    } catch (err) {
      setPersonApiError(
        err?.response?.data?.message ?? "Failed to save profile.",
      );
    } finally {
      setPersonSaving(false);
    }
  };

  // ── submit (change password) ──────────────────────────────────────────────

  const handlePwSave = async (e) => {
    e.preventDefault();
    const errs = validatePw();
    if (Object.keys(errs).length > 0) {
      setPwErrors(errs);
      return;
    }
    setPwSaving(true);
    setPwApiError(null);
    try {
      await authApi.updatePassword({
        current_password: pwForm.current_password,
        new_password: pwForm.new_password,
      });
      setPwForm(EMPTY_PW_FORM);
      toast.success("Password changed.");
    } catch (err) {
      setPwApiError(
        err?.response?.data?.message ?? "Failed to change password.",
      );
    } finally {
      setPwSaving(false);
    }
  };

  // ── render ────────────────────────────────────────────────────────────────

  if (loading) {
    return (
      <div className="text-center py-5">
        <div className="spinner-border" role="status">
          <span className="visually-hidden">Loading</span>
        </div>
      </div>
    );
  }

  const staffRoleLabel = user?.staff_role
    ? user.staff_role.replace(/\b\w/g, (c) => c.toUpperCase())
    : null;

  return (
    <div>
      <h1 className="h3 mb-4">My Profile</h1>

      <div className="row g-4">
        {/* ── Photo ──────────────────────────────────────────── */}
        <div className="col-12">
          <div className="card">
            <div className="card-header fw-semibold">Photo</div>
            <div className="card-body">
              <div className="d-flex align-items-center gap-3 flex-wrap">
                {/* Avatar circle */}
                <div
                  className="d-flex align-items-center justify-content-center rounded-circle flex-shrink-0 overflow-hidden"
                  style={{
                    width: 80,
                    height: 80,
                    background: avatarUrl
                      ? "transparent"
                      : "rgba(98,89,202,0.45)",
                  }}
                  aria-hidden="true"
                >
                  {avatarUrl ? (
                    <img
                      src={avatarUrl}
                      alt="Profile photo"
                      style={{
                        width: "100%",
                        height: "100%",
                        objectFit: "cover",
                      }}
                    />
                  ) : (
                    <i
                      className="bi bi-person-fill text-white"
                      style={{ fontSize: "2rem" }}
                    />
                  )}
                </div>

                {/* Controls */}
                {person ? (
                  <div className="d-flex flex-column gap-2">
                    <button
                      type="button"
                      className="btn btn-sm btn-outline-secondary"
                      onClick={() => avatarInputRef.current?.click()}
                      disabled={avatarUploading || avatarRemoving}
                    >
                      {avatarUploading ? (
                        <>
                          <span
                            className="spinner-border spinner-border-sm me-1"
                            aria-hidden="true"
                          />
                          Uploading…
                        </>
                      ) : (
                        <>
                          <i className="bi bi-upload me-1" aria-hidden="true" />
                          {avatarUrl ? "Change Photo" : "Upload Photo"}
                        </>
                      )}
                    </button>

                    {avatarUrl && (
                      <button
                        type="button"
                        className="btn btn-sm btn-outline-danger"
                        onClick={handleAvatarRemove}
                        disabled={avatarUploading || avatarRemoving}
                      >
                        {avatarRemoving ? (
                          <>
                            <span
                              className="spinner-border spinner-border-sm me-1"
                              aria-hidden="true"
                            />
                            Removing…
                          </>
                        ) : (
                          <>
                            <i
                              className="bi bi-trash me-1"
                              aria-hidden="true"
                            />
                            Remove
                          </>
                        )}
                      </button>
                    )}

                    <input
                      ref={avatarInputRef}
                      type="file"
                      className="visually-hidden"
                      accept="image/jpeg,image/png"
                      aria-label="Upload profile photo"
                      onChange={handleAvatarFileChange}
                    />
                  </div>
                ) : (
                  <p className="text-muted small mb-0">
                    <i className="bi bi-info-circle me-1" aria-hidden="true" />
                    Save your profile name first to enable photo upload.
                  </p>
                )}

                {person && (
                  <p className="text-muted small mb-0">
                    JPEG or PNG, max 5 MB.
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* ── Account ────────────────────────────────────────── */}
        <div className="col-12">
          <div className="card">
            <div className="card-header fw-semibold">Account</div>
            <div className="card-body">
              <dl className="row mb-0">
                <dt className="col-sm-3">Email</dt>
                <dd className="col-sm-9 mb-2">{user?.email}</dd>

                <dt className="col-sm-3">System role</dt>
                <dd className="col-sm-9 mb-2 text-capitalize">
                  {user?.app_role ?? "—"}
                </dd>

                <dt className="col-sm-3">Staff role</dt>
                <dd className="col-sm-9 mb-0">{staffRoleLabel ?? "—"}</dd>
              </dl>
            </div>
          </div>
        </div>

        {/* ── Profile ────────────────────────────────────────── */}
        <div className="col-12">
          <div className="card">
            <div className="card-header fw-semibold">Profile</div>
            <div className="card-body">
              <ErrorAlert
                error={personApiError}
                onDismiss={() => setPersonApiError(null)}
              />
              {!person && (
                <p className="text-muted small mb-3">
                  <i className="bi bi-info-circle me-1" aria-hidden="true" />
                  No profile on file yet. Fill in your name to create one.
                </p>
              )}
              <form onSubmit={handlePersonSave} noValidate>
                <div className="row g-3">
                  <div className="col-sm-4 col-md-3">
                    <label htmlFor="first_name" className="form-label">
                      First name{" "}
                      <span className="text-danger" aria-hidden="true">
                        *
                      </span>
                    </label>
                    <input
                      id="first_name"
                      name="first_name"
                      type="text"
                      className={`form-control${personErrors.first_name ? " is-invalid" : ""}`}
                      value={personForm.first_name}
                      onChange={handlePersonChange}
                      maxLength={50}
                    />
                    {personErrors.first_name && (
                      <div className="invalid-feedback">
                        {personErrors.first_name}
                      </div>
                    )}
                  </div>

                  <div className="col-sm-4 col-md-3">
                    <label htmlFor="middle_name" className="form-label">
                      Middle name
                    </label>
                    <input
                      id="middle_name"
                      name="middle_name"
                      type="text"
                      className="form-control"
                      value={personForm.middle_name}
                      onChange={handlePersonChange}
                      maxLength={50}
                    />
                  </div>

                  <div className="col-sm-4 col-md-3">
                    <label htmlFor="last_name" className="form-label">
                      Last name{" "}
                      <span className="text-danger" aria-hidden="true">
                        *
                      </span>
                    </label>
                    <input
                      id="last_name"
                      name="last_name"
                      type="text"
                      className={`form-control${personErrors.last_name ? " is-invalid" : ""}`}
                      value={personForm.last_name}
                      onChange={handlePersonChange}
                      maxLength={50}
                    />
                    {personErrors.last_name && (
                      <div className="invalid-feedback">
                        {personErrors.last_name}
                      </div>
                    )}
                  </div>

                  <div className="col-sm-4 col-md-2">
                    <label htmlFor="suffix" className="form-label">
                      Suffix
                    </label>
                    <select
                      id="suffix"
                      name="suffix"
                      className="form-select"
                      value={personForm.suffix}
                      onChange={handlePersonChange}
                    >
                      <option value="">—</option>
                      {SUFFIX_OPTIONS.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="mt-3 d-flex justify-content-end">
                  <button
                    type="submit"
                    className="btn btn-primary"
                    disabled={personSaving}
                  >
                    {personSaving ? (
                      <>
                        <span
                          className="spinner-border spinner-border-sm me-2"
                          aria-hidden="true"
                        />
                        Saving…
                      </>
                    ) : (
                      "Save Profile"
                    )}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>

        {/* ── Change Password ─────────────────────────────────── */}
        <div className="col-12">
          <div className="card">
            <div className="card-header fw-semibold">Change Password</div>
            <div className="card-body">
              <ErrorAlert
                error={pwApiError}
                onDismiss={() => setPwApiError(null)}
              />
              <form onSubmit={handlePwSave} noValidate>
                <div className="row g-3">
                  <div className="col-sm-6 col-md-4">
                    <label htmlFor="current_password" className="form-label">
                      Current password{" "}
                      <span className="text-danger" aria-hidden="true">
                        *
                      </span>
                    </label>
                    <input
                      id="current_password"
                      name="current_password"
                      type="password"
                      className={`form-control${pwErrors.current_password ? " is-invalid" : ""}`}
                      value={pwForm.current_password}
                      onChange={handlePwChange}
                      autoComplete="current-password"
                    />
                    {pwErrors.current_password && (
                      <div className="invalid-feedback">
                        {pwErrors.current_password}
                      </div>
                    )}
                  </div>

                  <div className="col-sm-6 col-md-4">
                    <label htmlFor="new_password" className="form-label">
                      New password{" "}
                      <span className="text-danger" aria-hidden="true">
                        *
                      </span>
                    </label>
                    <input
                      id="new_password"
                      name="new_password"
                      type="password"
                      className={`form-control${pwErrors.new_password ? " is-invalid" : ""}`}
                      value={pwForm.new_password}
                      onChange={handlePwChange}
                      autoComplete="new-password"
                    />
                    {pwErrors.new_password && (
                      <div className="invalid-feedback">
                        {pwErrors.new_password}
                      </div>
                    )}
                  </div>

                  <div className="col-sm-6 col-md-4">
                    <label
                      htmlFor="confirm_new_password"
                      className="form-label"
                    >
                      Confirm new password{" "}
                      <span className="text-danger" aria-hidden="true">
                        *
                      </span>
                    </label>
                    <input
                      id="confirm_new_password"
                      name="confirm_new_password"
                      type="password"
                      className={`form-control${pwErrors.confirm_new_password ? " is-invalid" : ""}`}
                      value={pwForm.confirm_new_password}
                      onChange={handlePwChange}
                      autoComplete="new-password"
                    />
                    {pwErrors.confirm_new_password && (
                      <div className="invalid-feedback">
                        {pwErrors.confirm_new_password}
                      </div>
                    )}
                  </div>
                </div>

                <div className="mt-3 d-flex justify-content-end">
                  <button
                    type="submit"
                    className="btn btn-primary"
                    disabled={pwSaving}
                  >
                    {pwSaving ? (
                      <>
                        <span
                          className="spinner-border spinner-border-sm me-2"
                          aria-hidden="true"
                        />
                        Saving…
                      </>
                    ) : (
                      "Change Password"
                    )}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ProfilePage;
