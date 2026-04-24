import { useState, useEffect, useRef } from "react";
import { toast } from "react-toastify";
import * as practiceSettingsApi from "../../../api/practiceSettings.js";
import PhoneInput from "../../../components/common/PhoneInput.jsx";

// ─── main page ────────────────────────────────────────────────────────────────

const PracticeSettingsPage = () => {
  const [settings, setSettings] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [removingLogo, setRemovingLogo] = useState(false);
  const [practiceName, setPracticeName] = useState("");
  const [address1, setAddress1] = useState("");
  const [address2, setAddress2] = useState("");
  const [city, setCity] = useState("");
  const [state, setState] = useState("");
  const [zipcode, setZipcode] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [website, setWebsite] = useState("");
  const [logoFile, setLogoFile] = useState(null);
  const [logoPreview, setLogoPreview] = useState(null);
  const [nameError, setNameError] = useState(null);
  const fileInputRef = useRef(null);

  useEffect(() => {
    const load = async () => {
      try {
        const res = await practiceSettingsApi.get();
        setSettings(res.data);
        setPracticeName(res.data.practice_name ?? "");
        setAddress1(res.data.address1 ?? "");
        setAddress2(res.data.address2 ?? "");
        setCity(res.data.city ?? "");
        setState(res.data.state ?? "");
        setZipcode(res.data.zipcode ?? "");
        setPhone((res.data.phone ?? "").replace(/\D/g, "").slice(0, 10));
        setEmail(res.data.email ?? "");
        setWebsite(res.data.website ?? "");
      } catch {
        toast.error("Failed to load practice settings.");
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  const handleFileChange = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    setLogoFile(file);
    setLogoPreview(URL.createObjectURL(file));
  };

  const handleClearStagedFile = () => {
    setLogoFile(null);
    setLogoPreview(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleRemoveLogo = async () => {
    setRemovingLogo(true);
    try {
      const res = await practiceSettingsApi.clearLogo();
      setSettings(res.data);
      handleClearStagedFile();
      toast.success("Logo removed.");
    } catch (err) {
      toast.error(err?.response?.data?.message ?? "Failed to remove logo.");
    } finally {
      setRemovingLogo(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!practiceName.trim()) {
      setNameError("Practice name is required.");
      document
        .getElementById("practice_name")
        ?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    setSaving(true);
    try {
      if (logoFile) {
        const logoRes = await practiceSettingsApi.uploadLogo(logoFile);
        setSettings(logoRes.data);
        setLogoFile(null);
        setLogoPreview(null);
        if (fileInputRef.current) fileInputRef.current.value = "";
      }
      const nameRes = await practiceSettingsApi.update({
        practice_name: practiceName.trim(),
        address1: address1.trim() || null,
        address2: address2.trim() || null,
        city: city.trim() || null,
        state: state.trim() || null,
        zipcode: zipcode.trim() || null,
        phone: phone || null,
        email: email.trim() || null,
        website: website.trim() || null,
      });
      setSettings(nameRes.data);
      toast.success("Practice settings saved.");
    } catch (err) {
      toast.error(err?.response?.data?.message ?? "Failed to save settings.");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="text-center py-5">
        <div className="spinner-border" role="status">
          <span className="visually-hidden">Loading</span>
        </div>
      </div>
    );
  }

  const displayLogo = logoPreview ?? settings?.logo_url ?? null;

  return (
    <div>
      <h1 className="h3 mb-4">Practice Settings</h1>

      <form onSubmit={handleSubmit} noValidate>
        <div className="row g-4">
          {/* ── Practice Information ──────────────────────────── */}
          <div className="col-12">
            <div className="card">
              <div className="card-header fw-semibold">
                Practice Information
              </div>
              <div className="card-body">
                <div className="row g-3">
                  <div className="col-sm-6">
                    <label htmlFor="practice_name" className="form-label">
                      Practice Name{" "}
                      <span className="text-danger" aria-hidden="true">
                        *
                      </span>
                    </label>
                    <input
                      id="practice_name"
                      name="practice_name"
                      type="text"
                      className={`form-control${nameError ? " is-invalid" : ""}`}
                      value={practiceName}
                      maxLength={100}
                      onChange={(e) => {
                        setPracticeName(e.target.value);
                        if (nameError) setNameError(null);
                      }}
                    />
                    {nameError && (
                      <div className="invalid-feedback">{nameError}</div>
                    )}
                  </div>
                  <div className="col-12" />
                  <div className="col-sm-6">
                    <label htmlFor="address1" className="form-label">
                      Address Line 1
                    </label>
                    <input
                      id="address1"
                      name="address1"
                      type="text"
                      className="form-control"
                      value={address1}
                      maxLength={200}
                      onChange={(e) => setAddress1(e.target.value)}
                    />
                  </div>
                  <div className="col-sm-6">
                    <label htmlFor="address2" className="form-label">
                      Address Line 2
                    </label>
                    <input
                      id="address2"
                      name="address2"
                      type="text"
                      className="form-control"
                      value={address2}
                      maxLength={200}
                      onChange={(e) => setAddress2(e.target.value)}
                    />
                  </div>
                  <div className="col-sm-4">
                    <label htmlFor="city" className="form-label">
                      City
                    </label>
                    <input
                      id="city"
                      name="city"
                      type="text"
                      className="form-control"
                      value={city}
                      maxLength={100}
                      onChange={(e) => setCity(e.target.value)}
                    />
                  </div>
                  <div className="col-sm-4">
                    <label htmlFor="state" className="form-label">
                      State
                    </label>
                    <input
                      id="state"
                      name="state"
                      type="text"
                      className="form-control"
                      value={state}
                      maxLength={100}
                      onChange={(e) => setState(e.target.value)}
                    />
                  </div>
                  <div className="col-sm-4">
                    <label htmlFor="zipcode" className="form-label">
                      Zip Code
                    </label>
                    <input
                      id="zipcode"
                      name="zipcode"
                      type="text"
                      className="form-control"
                      value={zipcode}
                      maxLength={20}
                      onChange={(e) => setZipcode(e.target.value)}
                    />
                  </div>
                  <div className="col-sm-4">
                    <label htmlFor="phone" className="form-label">
                      Phone Number
                    </label>
                    <PhoneInput
                      id="phone"
                      name="phone"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      autoComplete="tel"
                    />
                  </div>
                  <div className="col-sm-4">
                    <label htmlFor="email" className="form-label">
                      Email
                    </label>
                    <input
                      id="email"
                      name="email"
                      type="email"
                      className="form-control"
                      value={email}
                      maxLength={200}
                      onChange={(e) => setEmail(e.target.value)}
                    />
                  </div>
                  <div className="col-sm-4">
                    <label htmlFor="website" className="form-label">
                      Website
                    </label>
                    <input
                      id="website"
                      name="website"
                      type="url"
                      className="form-control"
                      value={website}
                      maxLength={200}
                      onChange={(e) => setWebsite(e.target.value)}
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
          {/* ── Practice Logo ─────────────────────────────────── */}{" "}
          <div className="col-12">
            <div className="card">
              <div className="card-header fw-semibold">Practice Logo</div>
              <div className="card-body">
                {displayLogo && (
                  <div className="mb-3">
                    <img
                      src={displayLogo}
                      alt="Practice logo preview"
                      className="d-block mb-2 border rounded p-1"
                      style={{
                        maxHeight: 80,
                        maxWidth: 240,
                        objectFit: "contain",
                      }}
                    />
                    <div className="d-flex gap-2">
                      {logoPreview && (
                        <button
                          type="button"
                          className="btn btn-sm btn-outline-secondary"
                          onClick={handleClearStagedFile}
                        >
                          <i className="bi bi-x me-1" aria-hidden="true" />
                          Remove staged file
                        </button>
                      )}
                      {settings?.logo_url && !logoPreview && (
                        <button
                          type="button"
                          className="btn btn-sm btn-outline-danger"
                          onClick={handleRemoveLogo}
                          disabled={removingLogo}
                        >
                          {removingLogo ? (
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
                              Remove Logo
                            </>
                          )}
                        </button>
                      )}
                    </div>
                  </div>
                )}
                <label htmlFor="logo_file" className="form-label">
                  {settings?.logo_url ? "Replace Logo" : "Upload Logo"}
                </label>
                <div className="d-flex align-items-center gap-2">
                  <button
                    type="button"
                    className="btn btn-outline-secondary btn-sm"
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <i className="bi bi-upload me-1" aria-hidden="true" />
                    Choose File
                  </button>
                  {logoFile && (
                    <span className="small text-muted">{logoFile.name}</span>
                  )}
                </div>
                <input
                  id="logo_file"
                  type="file"
                  className="visually-hidden"
                  accept="image/*"
                  ref={fileInputRef}
                  onChange={handleFileChange}
                />
                <div className="form-text">
                  PNG, JPG, SVG, or WebP. Recommended max 2 MB.
                </div>
              </div>
            </div>
          </div>
          {/* ── Submit ────────────────────────────────────────── */}
          <div className="col-12 d-flex justify-content-end">
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? (
                <>
                  <span
                    className="spinner-border spinner-border-sm me-2"
                    aria-hidden="true"
                  />
                  Saving…
                </>
              ) : (
                "Save Settings"
              )}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
};

export default PracticeSettingsPage;
