import { useEffect, useRef, useState } from "react";
import { Modal } from "bootstrap";
import { toast } from "react-toastify";
import * as paymentsApi from "../../api/payments.js";
import * as clientsApi from "../../api/clients.js";
import * as locationsApi from "../../api/locations.js";
import * as usersApi from "../../api/users.js";
import * as personsApi from "../../api/persons.js";
import CurrencyInput from "../common/CurrencyInput.jsx";
import DateInput from "../common/DateInput.jsx";
import ClientOnlyPicker from "../common/ClientOnlyPicker.jsx";
import UserPicker from "../common/UserPicker.jsx";

const EMPTY = {
  client_id: "",
  location_id: "",
  amount: "",
  payment_method: "",
  payment_date: new Date().toISOString().slice(0, 10),
  check_number: "",
  card_last_four: "",
  received_by: "",
  notes: "",
};

const METHOD_OPTIONS = [
  { value: "cash", label: "Cash" },
  { value: "check", label: "Check" },
  { value: "credit card", label: "Credit Card" },
  { value: "debit card", label: "Debit Card" },
  { value: "other", label: "Other" },
];

/**
 * RecordPaymentModal
 *
 * Props:
 *   show      — boolean
 *   clientId  — optional; when provided the client field is pre-filled and locked
 *   onClose   — called when modal is dismissed without saving
 *   onSaved   — called with the created payment document
 */
const RecordPaymentModal = ({ show, clientId, onClose, onSaved }) => {
  const modalRef = useRef(null);
  const bsModalRef = useRef(null);

  const [form, setForm] = useState(EMPTY);
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState({});
  const [apiError, setApiError] = useState(null);

  // Supporting data
  const [clients, setClients] = useState([]);
  const [locations, setLocations] = useState([]);
  const [users, setUsers] = useState([]);
  const [persons, setPersons] = useState([]);

  // Load reference data once on mount
  useEffect(() => {
    Promise.all([
      locationsApi.getAll({ is_active: true }),
      usersApi.getAll(),
      clientsApi.getAll({ is_active: true }),
      personsApi.getAll(),
    ])
      .then(([locRes, userRes, clientRes, perRes]) => {
        setLocations(locRes.data ?? []);
        setUsers(userRes.data ?? []);
        setClients(clientRes.data?.data ?? []);
        setPersons(perRes.data ?? []);
      })
      .catch(() => {});
  }, []);

  // Initialise Bootstrap modal once
  useEffect(() => {
    if (!modalRef.current) return;
    bsModalRef.current = new Modal(modalRef.current, { backdrop: "static" });
    modalRef.current.addEventListener("hidden.bs.modal", onClose);
    return () => {
      bsModalRef.current?.dispose();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Show / hide
  useEffect(() => {
    if (show) {
      setForm({ ...EMPTY, ...(clientId ? { client_id: clientId } : {}) });
      setErrors({});
      setApiError(null);
      bsModalRef.current?.show();
    } else {
      bsModalRef.current?.hide();
    }
  }, [show, clientId]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((f) => ({ ...f, [name]: value }));
    if (errors[name]) setErrors((prev) => ({ ...prev, [name]: undefined }));
  };

  const validate = () => {
    const errs = {};
    if (!form.client_id) errs.client_id = "Client is required.";
    if (!form.location_id) errs.location_id = "Location is required.";
    if (!form.amount || parseFloat(form.amount) <= 0)
      errs.amount = "Amount must be greater than zero.";
    if (!form.payment_method)
      errs.payment_method = "Payment method is required.";
    if (!form.payment_date) errs.payment_date = "Payment date is required.";
    if (form.payment_method === "check" && form.card_last_four)
      errs.card_last_four =
        "Card last four is not applicable for check payments.";
    if (form.card_last_four && !/^\d{4}$/.test(form.card_last_four))
      errs.card_last_four = "Must be exactly 4 digits.";
    return errs;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setApiError(null);
    const errs = validate();
    if (Object.keys(errs).length > 0) {
      setErrors(errs);
      return;
    }
    setSaving(true);
    try {
      const payload = {
        client_id: form.client_id,
        location_id: form.location_id,
        amount: parseFloat(form.amount),
        payment_method: form.payment_method,
        payment_date: form.payment_date,
        check_number: form.check_number.trim() || undefined,
        card_last_four: form.card_last_four.trim() || undefined,
        received_by: form.received_by || undefined,
        notes: form.notes.trim() || undefined,
      };
      const res = await paymentsApi.create(payload);
      toast.success("Payment recorded.");
      onSaved(res.data);
    } catch {
      setApiError("Failed to record payment. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  const showCheckNumber = form.payment_method === "check";
  const showCardLastFour =
    form.payment_method === "credit card" ||
    form.payment_method === "debit card";

  return (
    <div
      className="modal fade"
      ref={modalRef}
      tabIndex="-1"
      aria-labelledby="recordPaymentModalLabel"
      aria-hidden="true"
    >
      <div className="modal-dialog modal-lg modal-dialog-scrollable">
        <div
          className="modal-content"
          style={{ backgroundColor: "#fff", color: "#212529" }}
        >
          <div className="modal-header">
            <h5 className="modal-title" id="recordPaymentModalLabel">
              Record Payment
            </h5>
            <button
              type="button"
              className="btn-close"
              aria-label="Close"
              onClick={onClose}
            />
          </div>

          <form
            onSubmit={handleSubmit}
            noValidate
            style={{
              display: "flex",
              flexDirection: "column",
              flex: "1 1 auto",
              overflow: "hidden",
              minHeight: 0,
            }}
          >
            <div className="modal-body">
              {apiError && (
                <div className="alert alert-danger py-2 small" role="alert">
                  {apiError}
                </div>
              )}

              <div className="row g-3">
                {/* Client — locked when clientId is pre-supplied */}
                {clientId ? (
                  <div className="col-12">
                    <div className="card">
                      <div className="card-header fw-semibold">Client</div>
                      <div className="card-body py-2">
                        {(() => {
                          const c = clients.find((cl) => cl._id === clientId);
                          return c ? (
                            <span className="fw-medium">
                              <i
                                className="bi bi-person-check me-2 text-primary"
                                aria-hidden="true"
                              />
                              {c.first_name} {c.last_name}
                            </span>
                          ) : null;
                        })()}
                        <span className="text-muted small ms-2">
                          (cannot be changed)
                        </span>
                      </div>
                    </div>
                  </div>
                ) : (
                  <ClientOnlyPicker
                    clients={clients}
                    clientId={form.client_id}
                    onChange={(id) => {
                      setForm((f) => ({ ...f, client_id: id }));
                      if (errors.client_id)
                        setErrors((prev) => ({
                          ...prev,
                          client_id: undefined,
                        }));
                    }}
                    errors={errors}
                    required
                  />
                )}

                {/* Location */}
                <div className="col-sm-6">
                  <label htmlFor="pay-location_id" className="form-label">
                    Location{" "}
                    <span className="text-danger" aria-hidden="true">
                      *
                    </span>
                  </label>
                  <select
                    id="pay-location_id"
                    name="location_id"
                    className={`form-select${errors.location_id ? " is-invalid" : ""}`}
                    value={form.location_id}
                    onChange={handleChange}
                  >
                    <option value="">— Select location —</option>
                    {locations.map((loc) => (
                      <option key={loc._id} value={loc._id}>
                        {loc.name}
                      </option>
                    ))}
                  </select>
                  {errors.location_id && (
                    <div className="invalid-feedback">{errors.location_id}</div>
                  )}
                </div>

                {/* Payment Date */}
                <div className="col-sm-6">
                  <DateInput
                    id="pay-payment_date"
                    name="payment_date"
                    label="Payment Date"
                    required
                    value={form.payment_date}
                    onChange={(v) => {
                      setForm((f) => ({ ...f, payment_date: v }));
                      if (errors.payment_date)
                        setErrors((prev) => ({
                          ...prev,
                          payment_date: undefined,
                        }));
                    }}
                    error={errors.payment_date}
                  />
                </div>

                {/* Amount */}
                <div className="col-sm-6">
                  <CurrencyInput
                    id="pay-amount"
                    name="amount"
                    label="Amount"
                    required
                    value={form.amount}
                    onChange={(v) => {
                      setForm((f) => ({ ...f, amount: v }));
                      if (errors.amount)
                        setErrors((prev) => ({ ...prev, amount: undefined }));
                    }}
                    error={errors.amount}
                  />
                </div>

                {/* Payment Method */}
                <div className="col-sm-6">
                  <label htmlFor="pay-payment_method" className="form-label">
                    Payment Method{" "}
                    <span className="text-danger" aria-hidden="true">
                      *
                    </span>
                  </label>
                  <select
                    id="pay-payment_method"
                    name="payment_method"
                    className={`form-select${errors.payment_method ? " is-invalid" : ""}`}
                    value={form.payment_method}
                    onChange={handleChange}
                  >
                    <option value="">— Select method —</option>
                    {METHOD_OPTIONS.map((m) => (
                      <option key={m.value} value={m.value}>
                        {m.label}
                      </option>
                    ))}
                  </select>
                  {errors.payment_method && (
                    <div className="invalid-feedback">
                      {errors.payment_method}
                    </div>
                  )}
                </div>

                {/* Check Number (check only) */}
                {showCheckNumber && (
                  <div className="col-sm-6">
                    <label htmlFor="pay-check_number" className="form-label">
                      Check Number
                    </label>
                    <input
                      id="pay-check_number"
                      name="check_number"
                      type="text"
                      className="form-control"
                      value={form.check_number}
                      onChange={handleChange}
                      maxLength={50}
                      placeholder="e.g. 1042"
                    />
                  </div>
                )}

                {/* Card Last Four (card only) */}
                {showCardLastFour && (
                  <div className="col-sm-6">
                    <label htmlFor="pay-card_last_four" className="form-label">
                      Card Last Four
                    </label>
                    <input
                      id="pay-card_last_four"
                      name="card_last_four"
                      type="text"
                      inputMode="numeric"
                      className={`form-control${errors.card_last_four ? " is-invalid" : ""}`}
                      value={form.card_last_four}
                      onChange={handleChange}
                      maxLength={4}
                      placeholder="e.g. 4242"
                    />
                    {errors.card_last_four && (
                      <div className="invalid-feedback">
                        {errors.card_last_four}
                      </div>
                    )}
                  </div>
                )}

                {/* Received By */}
                <div className="col-sm-6">
                  <UserPicker
                    id="pay-received_by"
                    label="Received By"
                    value={form.received_by}
                    onChange={(id) =>
                      setForm((f) => ({ ...f, received_by: id }))
                    }
                    users={users}
                    persons={persons}
                  />
                </div>

                {/* Notes */}
                <div className="col-12">
                  <label htmlFor="pay-notes" className="form-label">
                    Notes <span className="text-muted small">(optional)</span>
                  </label>
                  <textarea
                    id="pay-notes"
                    name="notes"
                    className="form-control"
                    rows={2}
                    value={form.notes}
                    onChange={handleChange}
                    maxLength={2000}
                  />
                </div>
              </div>
            </div>

            <div className="modal-footer">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={onClose}
                disabled={saving}
              >
                Cancel
              </button>
              <button
                type="submit"
                className="btn btn-primary"
                disabled={saving}
              >
                {saving ? (
                  <>
                    <span
                      className="spinner-border spinner-border-sm me-1"
                      role="status"
                      aria-hidden="true"
                    />
                    Saving…
                  </>
                ) : (
                  "Record Payment"
                )}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};

export default RecordPaymentModal;
