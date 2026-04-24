import { useState, useEffect } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { toast } from "react-toastify";
import * as usersApi from "../../../api/users.js";
import * as personsApi from "../../../api/persons.js";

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

const EMPTY_USER_FORM = {
  email: "",
  password: "",
  confirm_password: "",
  app_role: "staff",
};

const EMPTY_PERSON_FORM = {
  first_name: "",
  middle_name: "",
  last_name: "",
  suffix: "",
  staff_role: "",
};

// ─── main page ────────────────────────────────────────────────────────────────

const UserFormPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const isNew = !id;

  // ── user state ────────────────────────────────────────────────────────────
  const [userForm, setUserForm] = useState(EMPTY_USER_FORM);
  const [userErrors, setUserErrors] = useState({});

  // ── person state ──────────────────────────────────────────────────────────
  const [person, setPerson] = useState(null); // existing Person doc (edit only)
  const [personForm, setPersonForm] = useState(EMPTY_PERSON_FORM);
  const [personErrors, setPersonErrors] = useState({});

  // ── password reset state (edit only) ──────────────────────────────────────
  const [pwForm, setPwForm] = useState({
    new_password: "",
    confirm_password: "",
  });
  const [pwErrors, setPwErrors] = useState({});
  const [pwSaving, setPwSaving] = useState(false);

  // ── page state ────────────────────────────────────────────────────────────
  const [loading, setLoading] = useState(!isNew);
  const [saving, setSaving] = useState(false);
  const [apiError, setApiError] = useState(null);

  // ── load (edit mode) ──────────────────────────────────────────────────────

  useEffect(() => {
    if (isNew) return;
    let cancelled = false;
    const load = async () => {
      try {
        const [userRes, personRes] = await Promise.allSettled([
          usersApi.getById(id),
          personsApi.getByUser(id),
        ]);

        if (cancelled) return;

        if (userRes.status === "fulfilled") {
          const u = userRes.value.data;
          setUserForm({
            email: u.email ?? "",
            app_role: u.app_role ?? "staff",
            password: "",
            confirm_password: "",
          });
        } else {
          setApiError("Failed to load user.");
        }

        if (personRes.status === "fulfilled") {
          const p = personRes.value.data;
          setPerson(p);
          setPersonForm({
            first_name: p.first_name ?? "",
            middle_name: p.middle_name ?? "",
            last_name: p.last_name ?? "",
            suffix: p.suffix ?? "",
            staff_role: p.staff_role ?? "",
          });
        }
        // 404 on person is normal — user may not have a profile yet
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    load();
    return () => {
      cancelled = true;
    };
  }, [id, isNew]);

  // ── form helpers ──────────────────────────────────────────────────────────

  const handleUserChange = (e) => {
    const { name, value } = e.target;
    setUserForm((f) => ({ ...f, [name]: value }));
    if (userErrors[name]) setUserErrors((p) => ({ ...p, [name]: undefined }));
  };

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

  const validateUser = () => {
    const errs = {};
    if (!userForm.email.trim()) errs.email = "Email is required.";
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(userForm.email.trim()))
      errs.email = "Enter a valid email address.";
    if (!userForm.app_role) errs.app_role = "Role is required.";
    if (isNew) {
      if (!userForm.password) errs.password = "Password is required.";
      if (!userForm.confirm_password)
        errs.confirm_password = "Please confirm the password.";
      else if (userForm.password !== userForm.confirm_password)
        errs.confirm_password = "Passwords do not match.";
    }
    return errs;
  };

  const validatePerson = () => {
    const errs = {};
    if (!personForm.first_name.trim())
      errs.first_name = "First name is required.";
    if (!personForm.last_name.trim()) errs.last_name = "Last name is required.";
    return errs;
  };

  // ── submit (create) ───────────────────────────────────────────────────────

  const handleCreate = async (e) => {
    e.preventDefault();
    const uErrs = validateUser();
    const pErrs = validatePerson();
    if (Object.keys(uErrs).length > 0 || Object.keys(pErrs).length > 0) {
      setUserErrors(uErrs);
      setPersonErrors(pErrs);
      return;
    }
    setSaving(true);
    setApiError(null);
    try {
      const userRes = await usersApi.create({
        email: userForm.email.trim(),
        password: userForm.password,
        app_role: userForm.app_role,
      });
      await personsApi.createForUser(userRes.data._id, {
        first_name: personForm.first_name.trim(),
        middle_name: personForm.middle_name.trim() || null,
        last_name: personForm.last_name.trim(),
        suffix: personForm.suffix || null,
        staff_role: personForm.staff_role || null,
      });
      toast.success("User created.");
      navigate("/admin/users");
    } catch (err) {
      setApiError(err?.response?.data?.message ?? "Failed to create user.");
      setSaving(false);
    }
  };

  // ── submit (edit — account + person) ──────────────────────────────────────

  const handleSave = async (e) => {
    e.preventDefault();
    const personFormHasData =
      personForm.first_name.trim() !== "" || personForm.last_name.trim() !== "";
    const uErrs = validateUser();
    const pErrs = person || personFormHasData ? validatePerson() : {};
    if (Object.keys(uErrs).length > 0 || Object.keys(pErrs).length > 0) {
      setUserErrors(uErrs);
      setPersonErrors(pErrs);
      const firstErrKey = Object.keys({ ...uErrs, ...pErrs })[0];
      document
        .getElementById(firstErrKey)
        ?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    setSaving(true);
    setApiError(null);
    try {
      const saves = [
        usersApi.update(id, {
          email: userForm.email.trim(),
          app_role: userForm.app_role,
        }),
      ];
      if (person) {
        saves.push(
          personsApi.update(person._id, {
            first_name: personForm.first_name.trim(),
            middle_name: personForm.middle_name.trim() || null,
            last_name: personForm.last_name.trim(),
            suffix: personForm.suffix || null,
            staff_role: personForm.staff_role || null,
          }),
        );
      } else if (personFormHasData) {
        saves.push(
          personsApi.createForUser(id, {
            first_name: personForm.first_name.trim(),
            middle_name: personForm.middle_name.trim() || null,
            last_name: personForm.last_name.trim(),
            suffix: personForm.suffix || null,
            staff_role: personForm.staff_role || null,
          }),
        );
      }
      await Promise.all(saves);
      toast.success("User saved.");
      navigate("/admin/users");
    } catch (err) {
      setApiError(err?.response?.data?.message ?? "Failed to save user.");
      setSaving(false);
    }
  };

  // ── password reset submit (edit only) ─────────────────────────────────────

  const handlePasswordReset = async (e) => {
    e.preventDefault();
    const errs = {};
    if (!pwForm.new_password) errs.new_password = "New password is required.";
    else if (pwForm.new_password.length < 8)
      errs.new_password = "Password must be at least 8 characters.";
    if (!pwForm.confirm_password)
      errs.confirm_password = "Please confirm the password.";
    else if (pwForm.new_password !== pwForm.confirm_password)
      errs.confirm_password = "Passwords do not match.";
    if (Object.keys(errs).length > 0) {
      setPwErrors(errs);
      return;
    }
    setPwSaving(true);
    try {
      await usersApi.adminResetPassword(id, {
        new_password: pwForm.new_password,
      });
      toast.success("Password reset successfully.");
      setPwForm({ new_password: "", confirm_password: "" });
      setPwErrors({});
    } catch (err) {
      setPwErrors({
        new_password:
          err?.response?.data?.message ?? "Failed to reset password.",
      });
    } finally {
      setPwSaving(false);
    }
  };

  // ── render ────────────────────────────────────────────────────────────────

  const title = isNew ? "Add User" : "Edit User";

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
      {/* ── page header ───────────────────────────────────────── */}
      <div className="d-flex align-items-center gap-2 mb-4 flex-wrap">
        <Link to="/admin/users" className="btn btn-sm btn-outline-secondary">
          <i className="bi bi-arrow-left me-1" aria-hidden="true" />
          Back
        </Link>
        <h1 className="h3 mb-0">{title}</h1>
      </div>

      {apiError && (
        <div className="alert alert-danger" role="alert">
          <i
            className="bi bi-exclamation-triangle-fill me-2"
            aria-hidden="true"
          />
          {apiError}
        </div>
      )}

      <form onSubmit={isNew ? handleCreate : handleSave} noValidate>
        <div className="row g-4">
          {/* ── Account ────────────────────────────────────────── */}
          <div className="col-12">
            <div className="card">
              <div className="card-header fw-semibold">Account</div>
              <div className="card-body">
                <div className="row g-3">
                  <div className="col-sm-8 col-md-5">
                    <label htmlFor="email" className="form-label">
                      Email{" "}
                      <span className="text-danger" aria-hidden="true">
                        *
                      </span>
                    </label>
                    <input
                      id="email"
                      name="email"
                      type="email"
                      className={`form-control${userErrors.email ? " is-invalid" : ""}`}
                      value={userForm.email}
                      onChange={handleUserChange}
                      autoComplete="off"
                      maxLength={200}
                    />
                    {userErrors.email && (
                      <div className="invalid-feedback">{userErrors.email}</div>
                    )}
                  </div>

                  <div className="col-sm-4 col-md-3">
                    <label htmlFor="app_role" className="form-label">
                      Role{" "}
                      <span className="text-danger" aria-hidden="true">
                        *
                      </span>
                    </label>
                    <select
                      id="app_role"
                      name="app_role"
                      className={`form-select${userErrors.app_role ? " is-invalid" : ""}`}
                      value={userForm.app_role}
                      onChange={handleUserChange}
                    >
                      <option value="staff">Staff</option>
                      <option value="admin">Admin</option>
                    </select>
                    {userErrors.app_role && (
                      <div className="invalid-feedback">
                        {userErrors.app_role}
                      </div>
                    )}
                  </div>

                  {isNew && (
                    <>
                      <div className="col-sm-6 col-md-4">
                        <label htmlFor="password" className="form-label">
                          Password{" "}
                          <span className="text-danger" aria-hidden="true">
                            *
                          </span>
                        </label>
                        <input
                          id="password"
                          name="password"
                          type="password"
                          className={`form-control${userErrors.password ? " is-invalid" : ""}`}
                          value={userForm.password}
                          onChange={handleUserChange}
                          autoComplete="new-password"
                        />
                        {userErrors.password && (
                          <div className="invalid-feedback">
                            {userErrors.password}
                          </div>
                        )}
                      </div>

                      <div className="col-sm-6 col-md-4">
                        <label
                          htmlFor="confirm_password"
                          className="form-label"
                        >
                          Confirm password{" "}
                          <span className="text-danger" aria-hidden="true">
                            *
                          </span>
                        </label>
                        <input
                          id="confirm_password"
                          name="confirm_password"
                          type="password"
                          className={`form-control${userErrors.confirm_password ? " is-invalid" : ""}`}
                          value={userForm.confirm_password}
                          onChange={handleUserChange}
                          autoComplete="new-password"
                        />
                        {userErrors.confirm_password && (
                          <div className="invalid-feedback">
                            {userErrors.confirm_password}
                          </div>
                        )}
                      </div>
                    </>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* ── Person Profile ─────────────────────────────────── */}
          <div className="col-12">
            <div className="card">
              <div className="card-header fw-semibold">Person Profile</div>
              <div className="card-body">
                {!isNew && !person && (
                  <p className="text-muted small mb-3">
                    <i className="bi bi-info-circle me-1" aria-hidden="true" />
                    Optional — fill in first and last name to create a profile,
                    or leave blank to skip.
                  </p>
                )}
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

                  <div className="col-sm-4 col-md-3">
                    <label htmlFor="staff_role" className="form-label">
                      Staff role
                    </label>
                    <select
                      id="staff_role"
                      name="staff_role"
                      className="form-select"
                      value={personForm.staff_role}
                      onChange={handlePersonChange}
                    >
                      <option value="">—</option>
                      <option value="veterinarian">Veterinarian</option>
                      <option value="vet tech">Vet Tech</option>
                      <option value="office staff">Office Staff</option>
                    </select>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* ── Save button ─────────────────────────────────────── */}
          <div className="col-12">
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? (
                <>
                  <span
                    className="spinner-border spinner-border-sm me-2"
                    role="status"
                    aria-hidden="true"
                  />
                  Saving…
                </>
              ) : isNew ? (
                "Create User"
              ) : (
                "Save Changes"
              )}
            </button>
            <Link to="/admin/users" className="btn btn-outline-secondary ms-2">
              Cancel
            </Link>
          </div>
        </div>
      </form>

      {/* ── Reset Password (edit mode only) ───────────────────── */}
      {!isNew && (
        <div className="row g-4 mt-0">
          <div className="col-12">
            <div className="card border-warning-subtle">
              <div className="card-header fw-semibold">Reset Password</div>
              <div className="card-body">
                <form onSubmit={handlePasswordReset} noValidate>
                  <div className="row g-3 align-items-end">
                    <div className="col-sm-5 col-md-4">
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

                    <div className="col-sm-5 col-md-4">
                      <label
                        htmlFor="confirm_new_password"
                        className="form-label"
                      >
                        Confirm password{" "}
                        <span className="text-danger" aria-hidden="true">
                          *
                        </span>
                      </label>
                      <input
                        id="confirm_new_password"
                        name="confirm_password"
                        type="password"
                        className={`form-control${pwErrors.confirm_password ? " is-invalid" : ""}`}
                        value={pwForm.confirm_password}
                        onChange={handlePwChange}
                        autoComplete="new-password"
                      />
                      {pwErrors.confirm_password && (
                        <div className="invalid-feedback">
                          {pwErrors.confirm_password}
                        </div>
                      )}
                    </div>

                    <div className="col-sm-2 col-md-2">
                      <button
                        type="submit"
                        className="btn btn-warning"
                        disabled={pwSaving}
                      >
                        {pwSaving ? (
                          <>
                            <span
                              className="spinner-border spinner-border-sm me-2"
                              role="status"
                              aria-hidden="true"
                            />
                            Saving…
                          </>
                        ) : (
                          "Reset"
                        )}
                      </button>
                    </div>
                  </div>
                </form>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default UserFormPage;
