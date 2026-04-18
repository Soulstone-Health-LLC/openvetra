import { useEffect, useRef, useState } from "react";
import { Modal } from "bootstrap";
import { toast } from "react-toastify";
import * as paymentsApi from "../../api/payments.js";
import * as locationsApi from "../../api/locations.js";
import * as usersApi from "../../api/users.js";
import * as personsApi from "../../api/persons.js";
import CurrencyInput from "../common/CurrencyInput.jsx";
import DateInput from "../common/DateInput.jsx";
import UserPicker from "../common/UserPicker.jsx";

const METHOD_OPTIONS = [
  { value: "cash", label: "Cash" },
  { value: "check", label: "Check" },
  { value: "credit card", label: "Credit Card" },
  { value: "debit card", label: "Debit Card" },
  { value: "other", label: "Other" },
];

const toDateInput = (d) => (d ? new Date(d).toISOString().slice(0, 10) : "");

/**
 * EditPaymentModal
 *
 * Props:
 *   show      — boolean
 *   payment   — the payment document (from the unallocated payments table row)
 *   onClose   — called when modal is dismissed without saving
 *   onSaved   — called with the updated payment document
 */
const EditPaymentModal = ({ show, payment, onClose, onSaved }) => {
  const modalRef = useRef(null);
  const bsModalRef = useRef(null);

  const [form, setForm] = useState({
    location_id: "",
    amount: "",
    payment_method: "",
    payment_date: "",
    check_number: "",
    card_last_four: "",
    received_by: "",
    notes: "",
  });
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState({});
  const [apiError, setApiError] = useState(null);

  // Supporting data
  const [locations, setLocations] = useState([]);
  const [users, setUsers] = useState([]);
  const [persons, setPersons] = useState([]);

  // Load reference data once on mount
  useEffect(() => {
    Promise.all([
      locationsApi.getAll({ is_active: true }),
      usersApi.getAll(),
      personsApi.getAll(),
    ])
      .then(([locRes, userRes, perRes]) => {
        setLocations(locRes.data ?? []);
        setUsers(userRes.data ?? []);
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

  // Show / hide + populate form from payment prop
  useEffect(() => {
    if (show && payment) {
      setErrors({});
      setApiError(null);
      setForm({
        location_id: payment.location_id ?? "",
        amount: payment.amount != null ? String(payment.amount) : "",
        payment_method: payment.payment_method ?? "",
        payment_date: toDateInput(payment.payment_date),
        check_number: payment.check_number ?? "",
        card_last_four: payment.card_last_four ?? "",
        received_by: payment.received_by ? String(payment.received_by) : "",
        notes: payment.notes ?? "",
      });
      bsModalRef.current?.show();
    } else {
      bsModalRef.current?.hide();
    }
  }, [show, payment]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((f) => ({ ...f, [name]: value }));
    if (errors[name]) setErrors((prev) => ({ ...prev, [name]: undefined }));
  };

  const validate = () => {
    const errs = {};
    if (!form.location_id) errs.location_id = "Location is required.";
    if (!form.amount || parseFloat(form.amount) <= 0)
      errs.amount = "Amount must be greater than zero.";
    if (!form.payment_method)
      errs.payment_method = "Payment method is required.";
    if (!form.payment_date) errs.payment_date = "Payment date is required.";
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
        location_id: form.location_id,
        amount: parseFloat(form.amount),
        payment_method: form.payment_method,
        payment_date: form.payment_date,
        check_number: form.check_number.trim() || null,
        card_last_four: form.card_last_four.trim() || null,
        received_by: form.received_by || null,
        notes: form.notes.trim() || null,
      };
      const res = await paymentsApi.update(payment._id, payload);
      toast.success("Payment updated.");
      onSaved(res.data);
    } catch (err) {
      setApiError(
        err?.response?.data?.message ??
          "Failed to update payment. Please try again.",
      );
    } finally {
      setSaving(false);
    }
  };

  const showCheckNumber = form.payment_method === "check";
  const showCardLastFour =
    form.payment_method === "credit card" ||
    form.payment_method === "debit card";

  const clientName = payment?.client
    ? `${payment.client.first_name} ${payment.client.last_name}`
    : "—";

  return (
    <div
      className="modal fade"
      ref={modalRef}
      tabIndex="-1"
      aria-labelledby="editPaymentModalLabel"
      aria-hidden="true"
    >
      <div className="modal-dialog modal-lg modal-dialog-scrollable">
        <div
          className="modal-content"
          style={{ backgroundColor: "#fff", color: "#212529" }}
        >
          <div className="modal-header">
            <h5 className="modal-title" id="editPaymentModalLabel">
              Edit Payment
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
                {/* Client — locked, read-only */}
                <div className="col-12">
                  <div className="card">
                    <div className="card-header fw-semibold">Client</div>
                    <div className="card-body py-2">
                      <span className="fw-medium">
                        <i
                          className="bi bi-person-check me-2 text-primary"
                          aria-hidden="true"
                        />
                        {clientName}
                      </span>
                      <span className="text-muted small ms-2">
                        (cannot be changed)
                      </span>
                    </div>
                  </div>
                </div>

                {/* Location */}
                <div className="col-sm-6">
                  <label htmlFor="ep-location_id" className="form-label">
                    Location{" "}
                    <span className="text-danger" aria-hidden="true">
                      *
                    </span>
                  </label>
                  <select
                    id="ep-location_id"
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
                    id="ep-payment_date"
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
                    id="ep-amount"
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
                  <label htmlFor="ep-payment_method" className="form-label">
                    Payment Method{" "}
                    <span className="text-danger" aria-hidden="true">
                      *
                    </span>
                  </label>
                  <select
                    id="ep-payment_method"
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
                    <label htmlFor="ep-check_number" className="form-label">
                      Check Number
                    </label>
                    <input
                      id="ep-check_number"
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
                    <label htmlFor="ep-card_last_four" className="form-label">
                      Card Last Four
                    </label>
                    <input
                      id="ep-card_last_four"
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
                    id="ep-received_by"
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
                  <label htmlFor="ep-notes" className="form-label">
                    Notes <span className="text-muted small">(optional)</span>
                  </label>
                  <textarea
                    id="ep-notes"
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
                  "Save Changes"
                )}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};

export default EditPaymentModal;
