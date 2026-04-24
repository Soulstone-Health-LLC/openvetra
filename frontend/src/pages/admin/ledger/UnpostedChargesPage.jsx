import { useState, useEffect, useCallback } from "react";
import { Link } from "react-router-dom";
import { toast } from "react-toastify";
import * as chargesApi from "../../../api/charges.js";
import * as serviceItemsApi from "../../../api/serviceItems.js";
import * as vaccinationsApi from "../../../api/vaccinations.js";
import * as prescriptionsApi from "../../../api/prescriptions.js";
import * as labResultsApi from "../../../api/labResults.js";
import ErrorAlert from "../../../components/common/ErrorAlert.jsx";
import DateInput from "../../../components/common/DateInput.jsx";
import PatientSearchInput from "../../../components/common/PatientSearchInput.jsx";
import Pagination from "../../../components/common/Pagination.jsx";
import ConfirmModal from "../../../components/common/ConfirmModal.jsx";
import ServiceModal from "../../../components/visits/ServiceModal.jsx";
import LedgerSummaryCards from "../../../components/common/LedgerSummaryCards.jsx";
import VaccinationModal from "../../../components/visits/VaccinationModal.jsx";
import PrescriptionModal from "../../../components/visits/PrescriptionModal.jsx";
import LabResultModal from "../../../components/visits/LabResultModal.jsx";

const PAGE_SIZE = 25;

const fmt$ = (n) =>
  n == null
    ? "—"
    : new Intl.NumberFormat("en-US", {
        style: "currency",
        currency: "USD",
      }).format(n);

const fmtDate = (d) => (d ? new Date(d).toLocaleDateString() : "—");

const SOURCE_LABELS = {
  service_item: "Service",
  vaccination: "Vaccination",
  prescription: "Prescription",
  lab_result: "Lab Result",
};

const getDescription = (item) => {
  switch (item._type) {
    case "service_item":
      return item.service_name;
    case "vaccination":
      return item.vaccine_name;
    case "prescription":
      return item.medication_name;
    case "lab_result":
      return item.test_name;
    default:
      return "—";
  }
};

const getPostFn = (type) => {
  switch (type) {
    case "service_item":
      return serviceItemsApi.post;
    case "vaccination":
      return vaccinationsApi.post;
    case "prescription":
      return prescriptionsApi.post;
    case "lab_result":
      return labResultsApi.post;
    default:
      return null;
  }
};

const UnpostedChargesPage = () => {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [total, setTotal] = useState(0);
  const [pages, setPages] = useState(1);
  const [actioning, setActioning] = useState(null);
  const [postProgress, setPostProgress] = useState(null); // null = idle
  const [confirmPostAll, setConfirmPostAll] = useState(false);
  const [patientFilter, setPatientFilter] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [page, setPage] = useState(1);
  const [modal, setModal] = useState({ type: null, item: null });
  const [cardsKey, setCardsKey] = useState(0);

  const bumpCards = () => setCardsKey((k) => k + 1);

  const openItemModal = (item) => {
    const TYPE_MAP = {
      service_item: "service",
      vaccination: "vacc",
      prescription: "rx",
      lab_result: "lab",
    };
    setModal({ type: TYPE_MAP[item._type] ?? null, item });
  };
  const closeItemModal = () => setModal({ type: null, item: null });

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await chargesApi.getUnposted({
        ...(patientFilter ? { patient_name: patientFilter } : {}),
        ...(dateFrom ? { date_from: dateFrom } : {}),
        ...(dateTo ? { date_to: dateTo } : {}),
        page,
        limit: PAGE_SIZE,
      });
      setItems(res.data.data);
      setTotal(res.data.total);
      setPages(res.data.pages);
    } catch {
      setError("Failed to load unposted items.");
    } finally {
      setLoading(false);
    }
  }, [patientFilter, dateFrom, dateTo, page]);

  useEffect(() => {
    load();
  }, [load]);

  const handlePost = async (item) => {
    const postFn = getPostFn(item._type);
    if (!postFn) return;
    setActioning(item._id);
    try {
      await postFn(item._id);
      toast.success(`${SOURCE_LABELS[item._type]} posted to ledger.`);
      load();
      bumpCards();
    } catch (err) {
      toast.error(err?.response?.data?.message ?? "Failed to post item.");
    } finally {
      setActioning(null);
    }
  };

  const handlePostAll = async () => {
    const filters = {
      ...(patientFilter ? { patient_name: patientFilter } : {}),
      ...(dateFrom ? { date_from: dateFrom } : {}),
      ...(dateTo ? { date_to: dateTo } : {}),
    };

    // Snapshot the full unposted count before posting begins so we can
    // report how many items were skipped (filtered out server-side) at the end.
    const originalTotal = total;

    // Warn the user if they try to navigate away mid-operation
    const beforeUnloadHandler = (e) => {
      e.preventDefault();
      e.returnValue =
        "Charges are being posted — leaving now may cause incomplete billing records.";
    };
    window.addEventListener("beforeunload", beforeUnloadHandler);

    // Initialise with originalTotal so the bar is visible immediately;
    // postableTotal is calibrated from the first chunk response below.
    setPostProgress({ processed: 0, total: originalTotal, succeeded: 0, failed: 0 });

    let totalSucceeded = 0;
    let totalFailed = 0;
    let remaining = originalTotal;
    // The server only batches items it can actually post (price present, not
    // in error, patient exists). postableTotal is the true denominator for the
    // progress bar — learned from the first chunk.
    let postableTotal = null;

    try {
      // Loop until the server reports no remaining postable items
      while (remaining > 0) {
        const res = await chargesApi.postAll(filters);
        const chunk = res.data;

        totalSucceeded += chunk.succeeded;
        totalFailed += chunk.failed;
        remaining = chunk.remaining;

        // Calibrate the progress bar denominator on the first chunk.
        if (postableTotal === null) {
          postableTotal = chunk.succeeded + chunk.failed + chunk.remaining;
        }

        setPostProgress({
          processed: totalSucceeded + totalFailed,
          total: postableTotal ?? originalTotal,
          succeeded: totalSucceeded,
          failed: totalFailed,
        });

        // Safety valve: if nothing was posted this chunk, remaining will never
        // decrease. Break to avoid an infinite loop.
        if (chunk.succeeded === 0) break;
      }

      if (totalSucceeded > 0) {
        toast.success(
          `${totalSucceeded.toLocaleString()} charge${totalSucceeded !== 1 ? "s" : ""} posted to ledger.`,
        );
        setPage(1);
        load();
        bumpCards();
      }

      // Unexpected per-item failures (e.g. DB validation errors)
      if (totalFailed > 0) {
        toast.error(
          `${totalFailed.toLocaleString()} item${totalFailed !== 1 ? "s" : ""} failed unexpectedly. Check the unposted charges list.`,
        );
      }

      // Items the server skipped entirely (missing price, in error status,
      // or missing patient record) — they remain in the unposted list.
      const skipped = originalTotal - totalSucceeded - totalFailed;
      if (skipped > 0) {
        toast.warn(
          `${skipped.toLocaleString()} item${skipped !== 1 ? "s" : ""} require manual review (missing price, in error, or missing patient) and remain in the unposted charges list.`,
        );
      }
    } catch {
      toast.error(
        "Bulk posting failed. Some charges may not have been posted.",
      );
    } finally {
      window.removeEventListener("beforeunload", beforeUnloadHandler);
      setPostProgress(null);
    }
  };

  return (
    <div>
      <div className="d-flex align-items-center gap-3 mb-4">
        <h1 className="h3 mb-0">Unposted Charges</h1>
      </div>

      <LedgerSummaryCards refreshKey={cardsKey} />

      <div className="card">
        <div className="card-body">
          <div className="row g-3 mb-3 px-1">
            <div className="col-md-4">
              <PatientSearchInput
                id="unposted-patient"
                onSearch={(v) => {
                  setPatientFilter(v);
                  setPage(1);
                }}
              />
            </div>
            <div className="col-md-3">
              <DateInput
                id="unposted-from"
                name="unposted-from"
                label="From"
                value={dateFrom}
                onChange={(v) => {
                  setDateFrom(v);
                  setPage(1);
                }}
              />
            </div>
            <div className="col-md-3">
              <DateInput
                id="unposted-to"
                name="unposted-to"
                label="To"
                value={dateTo}
                onChange={(v) => {
                  setDateTo(v);
                  setPage(1);
                }}
              />
            </div>

          </div>

          {postProgress !== null && (
            <div
              className="d-flex flex-column align-items-center justify-content-center"
              style={{
                position: "fixed",
                inset: 0,
                background: "rgba(0,0,0,0.55)",
                zIndex: 1055,
              }}
              role="status"
              aria-live="polite"
            >
              <div
                className="bg-white rounded-3 shadow-lg p-4 d-flex flex-column align-items-center"
                style={{ minWidth: 320, maxWidth: 480, width: "90%" }}
              >
              <span
                className="spinner-border text-primary mb-3"
                aria-hidden="true"
              />
              <p className="fw-semibold mb-1">Posting charges…</p>
              <p className="text-muted small mb-3">
                Do not close or navigate away from this page.
              </p>
              <div className="w-100" style={{ minWidth: 240 }}>
                <div className="progress" style={{ height: 10 }}>
                  <div
                    className="progress-bar progress-bar-striped progress-bar-animated"
                    role="progressbar"
                    style={{
                      width: `${
                        postProgress.total > 0
                          ? Math.round(
                              (postProgress.processed / postProgress.total) *
                                100,
                            )
                          : 0
                      }%`,
                    }}
                    aria-valuenow={postProgress.processed}
                    aria-valuemin={0}
                    aria-valuemax={postProgress.total}
                  />
                </div>
                <p className="text-muted small text-center mt-1 mb-0">
                  {postProgress.processed.toLocaleString()} /{" "}
                  {postProgress.total.toLocaleString()} processed
                </p>
              </div>
              </div>
            </div>
          )}

          {loading ? (
            <div className="text-center py-5">
              <span
                className="spinner-border text-secondary"
                role="status"
                aria-hidden="true"
              />
            </div>
          ) : error ? (
            <ErrorAlert error={error} />
          ) : items.length === 0 && !patientFilter && !dateFrom && !dateTo ? (
            <div className="text-center text-muted py-5">
              <i
                className="bi bi-check-circle fs-2 d-block mb-2 text-success"
                aria-hidden="true"
              />
              All items have been posted.
            </div>
          ) : items.length === 0 ? (
            <div className="text-center text-muted py-4">
              No items match your filters.
            </div>
          ) : (
            <>
              <div className="table-responsive">
                <table
                  className="table table-hover mb-0"
                  aria-label="Unposted billing items"
                >
                  <thead>
                    <tr>
                      <th scope="col">Patient</th>
                      <th scope="col">Type</th>
                      <th scope="col">Description</th>
                      <th scope="col">Visit</th>
                      <th scope="col">Date</th>
                      <th scope="col" className="text-end">
                        Amount
                      </th>
                      <th scope="col" className="text-end">
                        <button
                          className="btn btn-sm btn-primary"
                          disabled={total === 0 || postProgress !== null}
                          onClick={() => setConfirmPostAll(true)}
                        >
                          {postProgress !== null ? (
                            <span
                              className="spinner-border spinner-border-sm me-1"
                              role="status"
                              aria-hidden="true"
                            />
                          ) : null}
                          Post All
                        </button>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {items.map((item) => (
                      <tr key={`${item._type}-${item._id}`}>
                        <td>
                          <Link
                            to={`/admin/patients/${item.patient_id?._id ?? item.patient_id}`}
                            className="btn btn-link p-0 text-start"
                          >
                            {item.patient_id?.name ?? "—"}
                          </Link>
                        </td>
                        <td>{SOURCE_LABELS[item._type]}</td>
                        <td>
                          <button
                            type="button"
                            className="btn btn-link p-0 text-start"
                            onClick={() => openItemModal(item)}
                          >
                            {item.description ?? getDescription(item)}
                          </button>
                        </td>
                        <td>
                          {item.visit_id ? (
                            <Link
                              to={`/admin/visits/${item.visit_id}`}
                              className="btn btn-link p-0"
                            >
                              View Visit
                            </Link>
                          ) : (
                            "—"
                          )}
                        </td>
                        <td>{fmtDate(item.createdAt)}</td>
                        <td className="text-end">
                          {item.total_amount != null
                            ? fmt$(item.total_amount)
                            : item.unit_price != null
                              ? fmt$(item.unit_price)
                              : "—"}
                        </td>
                        <td className="text-end" style={{ width: "100px" }}>
                          <button
                            className="btn btn-sm btn-outline-primary"
                            disabled={actioning === item._id}
                            onClick={() => handlePost(item)}
                          >
                            {actioning === item._id ? (
                              <span
                                className="spinner-border spinner-border-sm"
                                role="status"
                                aria-hidden="true"
                              />
                            ) : (
                              "Post"
                            )}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="px-3 py-2 border-top">
                <Pagination
                  page={page}
                  totalPages={pages}
                  onPageChange={setPage}
                  totalItems={total}
                  perPage={PAGE_SIZE}
                />
              </div>
            </>
          )}
        </div>
      </div>

      <ServiceModal
        show={modal.type === "service"}
        onClose={closeItemModal}
        onSaved={() => {
          closeItemModal();
          load();
          bumpCards();
        }}
        visitId={modal.item?.visit_id}
        patientId={modal.item?.patient_id?._id ?? modal.item?.patient_id}
        clientId={modal.item?.client_id}
        locationId={modal.item?.location_id}
        item={modal.type === "service" ? modal.item : null}
      />
      <VaccinationModal
        show={modal.type === "vacc"}
        onClose={closeItemModal}
        onSaved={() => {
          closeItemModal();
          load();
          bumpCards();
        }}
        visitId={modal.item?.visit_id}
        patientId={modal.item?.patient_id?._id ?? modal.item?.patient_id}
        locationId={modal.item?.location_id}
        item={modal.type === "vacc" ? modal.item : null}
      />
      <PrescriptionModal
        show={modal.type === "rx"}
        onClose={closeItemModal}
        onSaved={() => {
          closeItemModal();
          load();
          bumpCards();
        }}
        visitId={modal.item?.visit_id}
        patientId={modal.item?.patient_id?._id ?? modal.item?.patient_id}
        locationId={modal.item?.location_id}
        item={modal.type === "rx" ? modal.item : null}
      />
      <LabResultModal
        show={modal.type === "lab"}
        onClose={closeItemModal}
        onSaved={() => {
          closeItemModal();
          load();
          bumpCards();
        }}
        visitId={modal.item?.visit_id}
        patientId={modal.item?.patient_id?._id ?? modal.item?.patient_id}
        locationId={modal.item?.location_id}
        item={modal.type === "lab" ? modal.item : null}
      />
      <ConfirmModal
        show={confirmPostAll}
        title="Post All Charges"
        message={`Post all ${total.toLocaleString()} charge${
          total !== 1 ? "s" : ""
        } to the ledger? This cannot be undone. The page will show a progress bar while posting — do not close or navigate away until it completes.`}
        confirmLabel="Post All"
        variant="primary"
        onConfirm={() => {
          setConfirmPostAll(false);
          handlePostAll();
        }}
        onCancel={() => setConfirmPostAll(false)}
      />
    </div>
  );
};

export default UnpostedChargesPage;
