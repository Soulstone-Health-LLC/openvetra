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
  const [postingAll, setPostingAll] = useState(false);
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
    setPostingAll(true);
    try {
      const res = await chargesApi.getUnposted({
        ...(patientFilter ? { patient_name: patientFilter } : {}),
        ...(dateFrom ? { date_from: dateFrom } : {}),
        ...(dateTo ? { date_to: dateTo } : {}),
        page: 1,
        limit: 9999,
      });
      const allItems = res.data.data;
      const results = await Promise.allSettled(
        allItems.map((item) => {
          const fn = getPostFn(item._type);
          return fn ? fn(item._id) : Promise.reject(new Error("Unknown type"));
        }),
      );
      const succeeded = results.filter((r) => r.status === "fulfilled").length;
      const failCount = results.filter((r) => r.status === "rejected").length;
      if (succeeded > 0) {
        toast.success(
          `${succeeded} charge${succeeded !== 1 ? "s" : ""} posted to ledger.`,
        );
        setPage(1);
        load();
        bumpCards();
      }
      if (failCount > 0) {
        toast.error(
          `${failCount} charge${failCount !== 1 ? "s" : ""} failed to post.`,
        );
      }
    } catch {
      toast.error("Failed to load items for bulk posting.");
    } finally {
      setPostingAll(false);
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
            <div className="col-md-2 d-flex align-items-end">
              <button
                className="btn btn-primary w-100"
                disabled={total === 0 || postingAll}
                onClick={() => setConfirmPostAll(true)}
              >
                {postingAll ? (
                  <span
                    className="spinner-border spinner-border-sm me-1"
                    role="status"
                    aria-hidden="true"
                  />
                ) : null}
                Post All
                {total > 0 ? ` (${total})` : ""}
              </button>
            </div>
          </div>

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
                      <th scope="col" />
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
        message={`Post all ${total} charge${
          total !== 1 ? "s" : ""
        } to the ledger? This cannot be undone.`}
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
