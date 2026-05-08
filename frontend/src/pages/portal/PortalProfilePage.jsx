import { useState, useEffect } from "react";
import { toast } from "react-toastify";
import { useAuth } from "../../hooks/useAuth.js";
import * as portalApi from "../../api/portal.js";
import * as authApi from "../../api/auth.js";
import ErrorAlert from "../../components/common/ErrorAlert.jsx";
import StateSelect from "../../components/common/StateSelect.jsx";
import PhoneInput from "../../components/common/PhoneInput.jsx";

// ─── constants ────────────────────────────────────────────────────────────────

const EMPTY_PROFILE_FORM = {
  first_name: "",
  last_name: "",
  phone: "",
  address_line1: "",
  address_line2: "",
  city: "",
  state: "",
  zip_code: "",
};

const EMPTY_PW_FORM = {
  current_password: "",
  new_password: "",
  confirm_new_password: "",
};

// ─── main page ────────────────────────────────────────────────────────────────

const PortalProfilePage = () => {
  const { user } = useAuth();

  // ── contact info state ────────────────────────────────────────────────────
  const [profileForm, setProfileForm] = useState(EMPTY_PROFILE_FORM);
  const [profileErrors, setProfileErrors] = useState({});
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileApiError, setProfileApiError] = useState(null);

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
        const res = await portalApi.getClientProfile();
        if (cancelled) return;
        const c = res.data;
        setProfileForm({
          first_name: c.first_name ?? "",
          last_name: c.last_name ?? "",
          phone: c.phone ?? "",
          address_line1: c.address_line1 ?? "",
          address_line2: c.address_line2 ?? "",
          city: c.city ?? "",
          state: c.state ?? "",
          zip_code: c.zip_code ?? "",
        });
      } catch {
        // show empty form; user can still update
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

  const handleProfileChange = (e) => {
    const { name, value } = e.target;
    setProfileForm((f) => ({ ...f, [name]: value }));
    if (profileErrors[name])
      setProfileErrors((p) => ({ ...p, [name]: undefined }));
  };

  const handlePwChange = (e) => {
    const { name, value } = e.target;
    setPwForm((f) => ({ ...f, [name]: value }));
    if (pwErrors[name]) setPwErrors((p) => ({ ...p, [name]: undefined }));
  };

  // ── validation ────────────────────────────────────────────────────────────

  const validateProfile = () => {
    const errs = {};
    if (!profileForm.first_name.trim())
      errs.first_name = "First name is required.";
    if (!profileForm.last_name.trim())
      errs.last_name = "Last name is required.";
    if (!profileForm.phone.trim()) errs.phone = "Phone number is required.";
    return errs;
  };

  const validatePw = () => {
    const errs = {};
    if (!pwForm.current_password)
      errs.current_password = "Current password is required.";
    if (!pwForm.new_password) errs.new_password = "New password is required.";
    if (!pwForm.confirm_new_password)
      errs.confirm_new_password = "Please confirm the new password.";
    else if (pwForm.new_password !== pwForm.confirm_new_password)
      errs.confirm_new_password = "Passwords do not match.";
    return errs;
  };

  // ── submit ────────────────────────────────────────────────────────────────

  const handleProfileSave = async (e) => {
    e.preventDefault();
    const errs = validateProfile();
    if (Object.keys(errs).length > 0) {
      setProfileErrors(errs);
      return;
    }
    setProfileSaving(true);
    setProfileApiError(null);
    try {
      await portalApi.updateClientProfile(profileForm);
      toast.success("Profile updated.");
    } catch (err) {
      setProfileApiError(
        err.response?.data?.message ?? "Failed to save profile.",
      );
    } finally {
      setProfileSaving(false);
    }
  };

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
      toast.success("Password changed.");
      setPwForm(EMPTY_PW_FORM);
    } catch (err) {
      setPwApiError(
        err.response?.data?.message ?? "Failed to update password.",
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

  return (
    <div>
      <h1 className="h3 mb-4">My Profile</h1>

      <div className="row g-4">
        {/* ── Contact Information ─────────────────────────── */}
        <div className="col-12">
          <div className="card">
            <div className="card-header fw-semibold">Contact Information</div>
            <div className="card-body">
              <ErrorAlert
                error={profileApiError}
                onDismiss={() => setProfileApiError(null)}
              />
              <form onSubmit={handleProfileSave} noValidate>
                <div className="row g-3">
                  {/* First name */}
                  <div className="col-sm-6">
                    <label htmlFor="pp-first_name" className="form-label">
                      First name{" "}
                      <span className="text-danger" aria-hidden="true">
                        *
                      </span>
                    </label>
                    <input
                      id="pp-first_name"
                      name="first_name"
                      type="text"
                      className={`form-control${profileErrors.first_name ? " is-invalid" : ""}`}
                      value={profileForm.first_name}
                      onChange={handleProfileChange}
                      autoComplete="given-name"
                      maxLength={50}
                    />
                    {profileErrors.first_name && (
                      <div className="invalid-feedback">
                        {profileErrors.first_name}
                      </div>
                    )}
                  </div>

                  {/* Last name */}
                  <div className="col-sm-6">
                    <label htmlFor="pp-last_name" className="form-label">
                      Last name{" "}
                      <span className="text-danger" aria-hidden="true">
                        *
                      </span>
                    </label>
                    <input
                      id="pp-last_name"
                      name="last_name"
                      type="text"
                      className={`form-control${profileErrors.last_name ? " is-invalid" : ""}`}
                      value={profileForm.last_name}
                      onChange={handleProfileChange}
                      autoComplete="family-name"
                      maxLength={50}
                    />
                    {profileErrors.last_name && (
                      <div className="invalid-feedback">
                        {profileErrors.last_name}
                      </div>
                    )}
                  </div>

                  {/* Email (display only) */}
                  <div className="col-sm-6">
                    <div className="fw-semibold small mb-1">Email</div>
                    <div>{user?.email ?? "—"}</div>
                    <div className="form-text">
                      To change your email, contact your veterinary practice.
                    </div>
                  </div>

                  {/* Phone */}
                  <div className="col-sm-6">
                    <label htmlFor="pp-phone" className="form-label">
                      Phone{" "}
                      <span className="text-danger" aria-hidden="true">
                        *
                      </span>
                    </label>
                    <PhoneInput
                      id="pp-phone"
                      name="phone"
                      value={profileForm.phone}
                      onChange={handleProfileChange}
                      isInvalid={!!profileErrors.phone}
                      errorMessage={profileErrors.phone}
                    />
                  </div>

                  {/* Address line 1 */}
                  <div className="col-12">
                    <label htmlFor="pp-address_line1" className="form-label">
                      Address
                    </label>
                    <input
                      id="pp-address_line1"
                      name="address_line1"
                      type="text"
                      className="form-control"
                      value={profileForm.address_line1}
                      onChange={handleProfileChange}
                      autoComplete="address-line1"
                      maxLength={100}
                    />
                  </div>

                  {/* Address line 2 */}
                  <div className="col-12">
                    <label htmlFor="pp-address_line2" className="form-label">
                      Address line 2{" "}
                      <span className="text-muted small ms-1">(optional)</span>
                    </label>
                    <input
                      id="pp-address_line2"
                      name="address_line2"
                      type="text"
                      className="form-control"
                      value={profileForm.address_line2}
                      onChange={handleProfileChange}
                      autoComplete="address-line2"
                      maxLength={100}
                    />
                  </div>

                  {/* City */}
                  <div className="col-sm-5 col-md-6">
                    <label htmlFor="pp-city" className="form-label">
                      City
                    </label>
                    <input
                      id="pp-city"
                      name="city"
                      type="text"
                      className="form-control"
                      value={profileForm.city}
                      onChange={handleProfileChange}
                      autoComplete="address-level2"
                      maxLength={50}
                    />
                  </div>

                  {/* State */}
                  <div className="col-sm-4 col-md-3">
                    <label htmlFor="pp-state" className="form-label">
                      State
                    </label>
                    <StateSelect
                      id="pp-state"
                      name="state"
                      value={profileForm.state}
                      onChange={handleProfileChange}
                    />
                  </div>

                  {/* ZIP */}
                  <div className="col-sm-3">
                    <label htmlFor="pp-zip_code" className="form-label">
                      ZIP code
                    </label>
                    <input
                      id="pp-zip_code"
                      name="zip_code"
                      type="text"
                      className="form-control"
                      value={profileForm.zip_code}
                      onChange={handleProfileChange}
                      autoComplete="postal-code"
                      maxLength={10}
                    />
                  </div>
                </div>

                <div className="mt-3 d-flex justify-content-end">
                  <button
                    type="submit"
                    className="btn btn-primary"
                    disabled={profileSaving}
                  >
                    {profileSaving ? (
                      <>
                        <span
                          className="spinner-border spinner-border-sm me-2"
                          aria-hidden="true"
                        />
                        Saving…
                      </>
                    ) : (
                      "Save Changes"
                    )}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>

        {/* ── Change Password ─────────────────────────────── */}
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
                    <label htmlFor="pp-current_password" className="form-label">
                      Current password{" "}
                      <span className="text-danger" aria-hidden="true">
                        *
                      </span>
                    </label>
                    <input
                      id="pp-current_password"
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
                    <label htmlFor="pp-new_password" className="form-label">
                      New password{" "}
                      <span className="text-danger" aria-hidden="true">
                        *
                      </span>
                    </label>
                    <input
                      id="pp-new_password"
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
                      htmlFor="pp-confirm_new_password"
                      className="form-label"
                    >
                      Confirm new password{" "}
                      <span className="text-danger" aria-hidden="true">
                        *
                      </span>
                    </label>
                    <input
                      id="pp-confirm_new_password"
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

export default PortalProfilePage;
