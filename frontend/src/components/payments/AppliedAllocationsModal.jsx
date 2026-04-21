import { useState, useEffect, useRef } from "react";
import { Modal } from "bootstrap";
import * as allocationsApi from "../../api/allocations.js";
import { formatCurrency, formatDate } from "../../utils/formatters.js";
import LoadingSpinner from "../common/LoadingSpinner.jsx";

const SOURCE_TYPE_LABELS = {
  service_item: "Service",
  vaccination: "Vaccination",
  prescription: "Prescription",
  lab_result: "Lab",
};

/**
 * Read-only modal showing the list of charges a payment has been allocated to
 * and how much was applied to each charge.
 *
 * Props:
 *   show     {boolean}   – whether the modal should be visible
 *   payment  {object}    – the payment document (must include _id, client, amount, etc.)
 *   onClose  {function}  – called when the modal closes
 */
const AppliedAllocationsModal = ({ show, payment, onClose }) => {
  const modalRef = useRef(null);
  const bsModalRef = useRef(null);
  const [allocations, setAllocations] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  // Mount once — create Bootstrap Modal instance
  useEffect(() => {
    if (!modalRef.current) return;
    bsModalRef.current = new Modal(modalRef.current, { backdrop: "static" });
    modalRef.current.addEventListener("hidden.bs.modal", onClose);
    return () => {
      bsModalRef.current?.dispose();
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Show/hide and fetch driven by `show` prop
  useEffect(() => {
    if (show && payment) {
      setAllocations([]);
      setError(null);
      setLoading(true);
      allocationsApi
        .getByPayment(payment._id)
        .then((res) => setAllocations(res.data))
        .catch(() => setError("Failed to load allocations for this payment."))
        .finally(() => setLoading(false));
      bsModalRef.current?.show();
    } else {
      bsModalRef.current?.hide();
    }
  }, [show, payment]);

  const totalApplied = allocations.reduce((sum, a) => sum + (a.amount ?? 0), 0);

  const clientName = payment?.client
    ? `${payment.client.first_name} ${payment.client.last_name}`
    : null;

  return (
    <div
      className="modal fade"
      ref={modalRef}
      tabIndex="-1"
      aria-labelledby="appliedAllocationsModalLabel"
      aria-hidden="true"
    >
      <div className="modal-dialog modal-lg modal-dialog-centered modal-dialog-scrollable">
        <div
          className="modal-content"
          style={{ backgroundColor: "#fff", color: "#212529" }}
        >
          <div className="modal-header">
            <h5 className="modal-title" id="appliedAllocationsModalLabel">
              Applied Allocations
            </h5>
            <button
              type="button"
              className="btn-close"
              onClick={() => bsModalRef.current?.hide()}
              aria-label="Close"
            />
          </div>

          <div className="modal-body">
            {/* Payment summary bar */}
            {payment && (
              <div
                className="mb-3 p-3 bg-light rounded small"
                style={{ color: "#212529" }}
              >
                <div className="row g-1" style={{ color: "#6c757d" }}>
                  {clientName && (
                    <>
                      <div className="col-4">Client</div>
                      <div
                        className="col-8 fw-semibold"
                        style={{ color: "#212529" }}
                      >
                        {clientName}
                      </div>
                    </>
                  )}
                  <div className="col-4">Payment date</div>
                  <div className="col-8" style={{ color: "#212529" }}>
                    {formatDate(payment.payment_date)}
                  </div>
                  <div className="col-4">Method</div>
                  <div className="col-8" style={{ color: "#212529" }}>
                    {payment.payment_method}
                    {payment.check_number && (
                      <span className="text-muted">
                        {" "}
                        #{payment.check_number}
                      </span>
                    )}
                    {payment.card_last_four && (
                      <span className="text-muted">
                        {" "}
                        ···{payment.card_last_four}
                      </span>
                    )}
                  </div>
                  <div className="col-4">Payment total</div>
                  <div className="col-8" style={{ color: "#212529" }}>
                    {formatCurrency(payment.amount)}
                  </div>
                </div>
              </div>
            )}

            {/* Error */}
            {error && (
              <div className="alert alert-danger py-2 small">
                {error}
                <button
                  type="button"
                  className="btn-close float-end"
                  onClick={() => setError(null)}
                  aria-label="Dismiss"
                />
              </div>
            )}

            {/* Body states */}
            {loading ? (
              <LoadingSpinner message="Loading allocations…" />
            ) : !loading && !error && allocations.length === 0 ? (
              <div className="alert alert-info mb-0">
                No allocations recorded for this payment yet.
              </div>
            ) : (
              <div className="table-responsive">
                <table
                  className="table table-sm table-hover mb-0"
                  aria-label="Applied allocations"
                >
                  <thead>
                    <tr>
                      <th scope="col">Description</th>
                      <th scope="col">Type</th>
                      <th scope="col">Patient</th>
                      <th scope="col">Posted</th>
                      <th scope="col" className="text-end">
                        Charge Total
                      </th>
                      <th scope="col" className="text-end">
                        Allocated
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {allocations.map((a) => {
                      const charge = a.charge_id;
                      return (
                        <tr key={a._id}>
                          <td>{charge?.description ?? "—"}</td>
                          <td>
                            {SOURCE_TYPE_LABELS[charge?.source_type] ??
                              charge?.source_type ??
                              "—"}
                          </td>
                          <td>{charge?.patient_id?.name ?? "—"}</td>
                          <td>{formatDate(charge?.posted_at)}</td>
                          <td className="text-end">
                            {formatCurrency(charge?.total_amount)}
                          </td>
                          <td className="text-end fw-semibold">
                            {formatCurrency(a.amount)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                  <tfoot>
                    <tr className="table-light">
                      <td
                        colSpan={5}
                        className="text-end fw-semibold small text-muted"
                      >
                        Total Applied
                      </td>
                      <td className="text-end fw-semibold">
                        {formatCurrency(totalApplied)}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            )}
          </div>

          <div className="modal-footer">
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => bsModalRef.current?.hide()}
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AppliedAllocationsModal;
