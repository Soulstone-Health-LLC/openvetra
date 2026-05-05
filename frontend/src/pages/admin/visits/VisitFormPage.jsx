import { useState, useEffect, useCallback, useRef, useMemo } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useAuth } from "../../../hooks/useAuth.js";
import { toast } from "react-toastify";

import * as visitsApi from "../../../api/visits.js";
import * as appointmentsApi from "../../../api/appointments.js";
import * as patientsApi from "../../../api/patients.js";
import * as clientsApi from "../../../api/clients.js";
import * as locationsApi from "../../../api/locations.js";
import * as personsApi from "../../../api/persons.js";
import * as usersApi from "../../../api/users.js";
import * as diagnosesApi from "../../../api/diagnoses.js";
import * as prescriptionsApi from "../../../api/prescriptions.js";
import * as vaccinationsApi from "../../../api/vaccinations.js";
import * as labOrdersApi from "../../../api/labOrders.js";
import * as servicesApi from "../../../api/services.js";
import {
  getChargesByVisit,
  correctCharge as correctChargeApi,
} from "../../../api/charges.js";

import PatientCard from "../../../components/common/PatientCard.jsx";
import ActionMenu from "../../../components/common/ActionMenu.jsx";
import ProviderPicker from "../../../components/common/ProviderPicker.jsx";
import ConfirmModal from "../../../components/common/ConfirmModal.jsx";
import DiagnosisModal from "../../../components/visits/DiagnosisModal.jsx";
import PrescriptionModal from "../../../components/visits/PrescriptionModal.jsx";
import VaccinationModal from "../../../components/visits/VaccinationModal.jsx";
import LabOrderModal from "../../../components/visits/LabOrderModal.jsx";
import ServiceModal from "../../../components/visits/ServiceModal.jsx";
import SoapEditor from "../../../components/visits/SoapEditor.jsx";
import AppointmentFormModal from "../../../components/appointments/AppointmentFormModal.jsx";
import CorrectChargeModal from "../../../components/common/CorrectChargeModal.jsx";

// ─── helpers ──────────────────────────────────────────────────────────────────

const fmt = (iso) => {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
};

const fmtDateTime = (iso) => {
  if (!iso) return "—";
  return new Date(iso).toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
};

// Quill's empty state is "<p><br></p>" — treat that as no content
const quillVal = (v) => (!v || v === "<p><br></p>" ? undefined : v);

const AUTO_SAVE_KEY = "visitFormAutoSave";

const EMPTY_FORM = {
  chief_complaint: "",
  weight_kg: "",
  temperature_c: "",
  heart_rate_bpm: "",
  respiratory_rate: "",
  subjective: "",
  objective: "",
  assessment: "",
  plan: "",
  additional_notes: "",
  rendering_provider_id: "",
};

const visitToForm = (visit) => ({
  chief_complaint: visit.chief_complaint ?? "",
  weight_kg: visit.weight_kg ?? "",
  temperature_c: visit.temperature_c ?? "",
  heart_rate_bpm: visit.heart_rate_bpm ?? "",
  respiratory_rate: visit.respiratory_rate ?? "",
  subjective: visit.subjective ?? "",
  objective: visit.objective ?? "",
  assessment: visit.assessment ?? "",
  plan: visit.plan ?? "",
  additional_notes: visit.additional_notes ?? "",
  rendering_provider_id: visit.rendering_provider_id ?? "",
});

// ─── clinical item section card ───────────────────────────────────────────────

const SectionCard = ({ title, icon, items, readOnly, onAdd, children }) => (
  <div className="card mb-3">
    <div className="card-header d-flex align-items-center justify-content-between py-2">
      <span className="fw-semibold">
        <i className={`bi ${icon} me-2`} aria-hidden="true" />
        {title}
        <span className="badge bg-secondary ms-2">{items.length}</span>
      </span>
      {!readOnly && (
        <button
          type="button"
          className="btn btn-sm btn-outline-primary"
          onClick={onAdd}
        >
          <i className="bi bi-plus me-1" aria-hidden="true" />
          Add
        </button>
      )}
    </div>
    <div className="card-body py-2 px-3">{children}</div>
  </div>
);

const EmptyNote = ({ label }) => (
  <p className="text-secondary small fst-italic mb-0">
    No {label} recorded for this visit.
  </p>
);

// ─── main component ────────────────────────────────────────────────────────────

const VisitFormPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  // ── loading / error
  const [pageLoading, setPageLoading] = useState(true);
  const [pageError, setPageError] = useState(null);

  // ── core data
  const [visit, setVisit] = useState(null);
  const [appointment, setAppointment] = useState(null);
  const [patient, setPatient] = useState(null);
  const [client, setClient] = useState(null);
  const [locationName, setLocationName] = useState(null);
  const [providerName, setProviderName] = useState(null);
  const [users, setUsers] = useState([]);
  const [persons, setPersons] = useState([]);

  // ── clinical items
  const [diagnoses, setDiagnoses] = useState([]);
  const [prescriptions, setPrescriptions] = useState([]);
  const [vaccinations, setVaccinations] = useState([]);
  const [labOrders, setLabOrders] = useState([]);
  const [services, setServices] = useState([]);
  const [visitCharges, setVisitCharges] = useState([]);

  // ── form
  const [formData, setFormData] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [savingClose, setSavingClose] = useState(false);
  const [signingOff, setSigningOff] = useState(false);
  const [showSignOffConfirm, setShowSignOffConfirm] = useState(false);
  const [reopening, setReopening] = useState(false);
  const [showReopenConfirm, setShowReopenConfirm] = useState(false);
  const [dxToRemove, setDxToRemove] = useState(null); // diagnosis to unlink from visit
  const [downloading, setDownloading] = useState(false);

  // ── billing actions
  const [postingId, setPostingId] = useState(null); // item._id currently being posted/unposted
  const [correctCharge, setCorrectCharge] = useState(null); // charge object for CorrectChargeModal

  // ── auto-save
  const [autoSave, setAutoSave] = useState(
    () => localStorage.getItem(AUTO_SAVE_KEY) === "true",
  );
  const [autoSaveStatus, setAutoSaveStatus] = useState(null); // "saving" | "saved" | null
  const [autoSaveCountdown, setAutoSaveCountdown] = useState(null); // seconds until next save
  const isDirtyRef = useRef(false);
  const lastDirtyAtRef = useRef(null); // timestamp of last edit (drives countdown display)
  const autoSaveTimeoutRef = useRef(null);
  const tickerRef = useRef(null); // 1-second tick for countdown display

  // ── modals: { type: "diagnosis"|"rx"|"vacc"|"lab"|"service"|null, item: doc|null }
  const [modal, setModal] = useState({ type: null, item: null });
  const [apptEditModal, setApptEditModal] = useState(false);

  const readOnly = visit?.status === "signed-off";

  // ── appointment action menu ──────────────────────────────────────────────
  const ALL_APPT_STATUSES = [
    { value: "scheduled", label: "Scheduled" },
    { value: "confirmed", label: "Confirmed" },
    { value: "checked-in", label: "Checked In" },
    { value: "being-seen", label: "Being Seen" },
    { value: "checked-out", label: "Checked Out" },
    { type: "divider" },
    { value: "no-show", label: "No Show", variant: "danger" },
    { value: "cancelled", label: "Cancelled", variant: "danger" },
  ];

  const apptMenuItems = appointment
    ? [
        {
          label: "Edit Appointment",
          onClick: () => setApptEditModal(true),
        },
        { type: "divider" },
        {
          type: "submenu",
          label: "Change Status",
          items: ALL_APPT_STATUSES.map((s) =>
            s.type === "divider"
              ? { type: "divider" }
              : {
                  label: s.label,
                  variant: s.variant,
                  onClick: async () => {
                    try {
                      await appointmentsApi.updateStatus(
                        appointment._id,
                        s.value,
                      );
                      setAppointment((prev) => ({ ...prev, status: s.value }));
                      toast.success(`Status changed to ${s.label}.`);
                    } catch {
                      toast.error("Failed to update status.");
                    }
                  },
                },
          ),
        },
      ]
    : [];

  // ── load users + persons (for ProviderPicker) ───────────────────────────────
  useEffect(() => {
    let cancelled = false;
    Promise.all([usersApi.getAll(), personsApi.getAll()])
      .then(([uRes, pRes]) => {
        if (cancelled) return;
        setUsers(uRes.data ?? []);
        setPersons(pRes.data ?? []);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  // ── load ────────────────────────────────────────────────────────────────────
  useEffect(() => {
    if (!id) return;
    let cancelled = false;

    const load = async () => {
      try {
        const visitRes = await visitsApi.getById(id);
        const v = visitRes.data;
        if (cancelled) return;
        setVisit(v);
        setFormData(visitToForm(v));

        const [patientRes, dxRes, rxRes, vaccRes, labRes, svcRes, chgRes] =
          await Promise.all([
            patientsApi.getById(v.patient_id),
            diagnosesApi.getByVisit(id),
            prescriptionsApi.getByVisit(id),
            vaccinationsApi.getByVisit(id),
            labOrdersApi.getByVisit(id),
            servicesApi.getByVisit(id),
            getChargesByVisit(id),
          ]);

        if (cancelled) return;
        const p = patientRes.data;
        setPatient(p);
        setDiagnoses(dxRes.data ?? []);
        setPrescriptions(rxRes.data ?? []);
        setVaccinations(vaccRes.data ?? []);
        setLabOrders(labRes.data ?? []);
        setServices(svcRes.data ?? []);
        setVisitCharges(chgRes.data ?? []);

        const [clientRes, locationRes, apptRes] = await Promise.all([
          p.primary_client_id
            ? clientsApi.getById(p.primary_client_id)
            : Promise.resolve(null),
          v.location_id
            ? locationsApi.getById(v.location_id)
            : Promise.resolve(null),
          v.appointment_id
            ? appointmentsApi.getById(v.appointment_id)
            : Promise.resolve(null),
        ]);
        if (cancelled) return;
        if (clientRes) setClient(clientRes.data);
        if (locationRes) setLocationName(locationRes.data?.name ?? null);
        if (apptRes) {
          const appt = apptRes.data;
          setAppointment(appt);
          if (appt.provider_id) {
            try {
              const personRes = await personsApi.getByUser(appt.provider_id);
              const person = personRes.data;
              setProviderName(
                person?.display_name ?? person?.full_name ?? null,
              );
            } catch {
              // provider name is non-critical; leave as null
            }
          }
        }
      } catch {
        if (!cancelled) setPageError("Failed to load visit. Please refresh.");
      } finally {
        if (!cancelled) setPageLoading(false);
      }
    };

    load();
    return () => {
      cancelled = true;
    };
  }, [id]);

  // ── save helper ─────────────────────────────────────────────────────────────
  const doSave = useCallback(
    async (data) => {
      const payload = {
        chief_complaint: data.chief_complaint || undefined,
        weight_kg: data.weight_kg !== "" ? Number(data.weight_kg) : undefined,
        temperature_c:
          data.temperature_c !== "" ? Number(data.temperature_c) : undefined,
        heart_rate_bpm:
          data.heart_rate_bpm !== "" ? Number(data.heart_rate_bpm) : undefined,
        respiratory_rate:
          data.respiratory_rate !== ""
            ? Number(data.respiratory_rate)
            : undefined,
        subjective: quillVal(data.subjective),
        objective: quillVal(data.objective),
        assessment: quillVal(data.assessment),
        plan: quillVal(data.plan),
        additional_notes: quillVal(data.additional_notes),
        rendering_provider_id: data.rendering_provider_id || undefined,
      };
      const res = await visitsApi.update(id, payload);
      setVisit(res.data);
      return res.data;
    },
    [id],
  );

  // Keep a ref to latest formData so the auto-save interval avoids stale closures
  const formDataRef = useRef(formData);
  useEffect(() => {
    formDataRef.current = formData;
  }, [formData]);

  // ── cancel / schedule auto-save ──────────────────────────────────────────────
  const cancelAutoSave = useCallback(() => {
    if (autoSaveTimeoutRef.current) {
      clearTimeout(autoSaveTimeoutRef.current);
      autoSaveTimeoutRef.current = null;
    }
    lastDirtyAtRef.current = null;
    setAutoSaveCountdown(null);
  }, []);

  const scheduleAutoSave = useCallback(() => {
    if (autoSaveTimeoutRef.current) return; // already scheduled for this dirty cycle
    autoSaveTimeoutRef.current = setTimeout(async () => {
      autoSaveTimeoutRef.current = null;
      if (!isDirtyRef.current) return;
      isDirtyRef.current = false;
      lastDirtyAtRef.current = null;
      setAutoSaveCountdown(null);
      setAutoSaveStatus("saving");
      try {
        await doSave(formDataRef.current);
        setAutoSaveStatus("saved");
        setTimeout(() => setAutoSaveStatus(null), 3000);
      } catch {
        setAutoSaveStatus(null);
        toast.error("Auto-save failed.");
      }
    }, 15000);
  }, [doSave]);

  // Cancel pending save when auto-save is disabled, visit goes read-only, or component unmounts
  useEffect(() => {
    if (!autoSave || readOnly) cancelAutoSave();
    return () => {
      if (autoSaveTimeoutRef.current) clearTimeout(autoSaveTimeoutRef.current);
    };
  }, [autoSave, readOnly, cancelAutoSave]);

  // Keep refs to the current id and readOnly state for use in the unmount cleanup
  const idRef = useRef(id);
  const readOnlyRef = useRef(readOnly);
  useEffect(() => {
    idRef.current = id;
  }, [id]);
  useEffect(() => {
    readOnlyRef.current = readOnly;
  }, [readOnly]);

  // Save on unmount if there are unsaved changes (best-effort, fire-and-forget)
  useEffect(() => {
    return () => {
      if (isDirtyRef.current && !readOnlyRef.current && idRef.current) {
        const data = formDataRef.current;
        const payload = {
          chief_complaint: data.chief_complaint || undefined,
          weight_kg: data.weight_kg !== "" ? Number(data.weight_kg) : undefined,
          temperature_c:
            data.temperature_c !== "" ? Number(data.temperature_c) : undefined,
          heart_rate_bpm:
            data.heart_rate_bpm !== ""
              ? Number(data.heart_rate_bpm)
              : undefined,
          respiratory_rate:
            data.respiratory_rate !== ""
              ? Number(data.respiratory_rate)
              : undefined,
          subjective: quillVal(data.subjective),
          objective: quillVal(data.objective),
          assessment: quillVal(data.assessment),
          plan: quillVal(data.plan),
          additional_notes: quillVal(data.additional_notes),
          rendering_provider_id: data.rendering_provider_id || undefined,
        };
        visitsApi.update(idRef.current, payload).catch(() => {});
      }
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // ── 1-second ticker: drives the countdown display ────────────────────────────
  useEffect(() => {
    if (tickerRef.current) clearInterval(tickerRef.current);
    if (!autoSave || readOnly) {
      setAutoSaveCountdown(null);
      return;
    }

    tickerRef.current = setInterval(() => {
      if (!isDirtyRef.current || lastDirtyAtRef.current === null) {
        setAutoSaveCountdown(null);
        return;
      }
      const elapsed = (Date.now() - lastDirtyAtRef.current) / 1000;
      const remaining = Math.ceil(15 - elapsed);
      setAutoSaveCountdown(remaining > 0 ? remaining : null);
    }, 1000);

    return () => clearInterval(tickerRef.current);
  }, [autoSave, readOnly]);

  const handleToggleAutoSave = (e) => {
    const val = e.target.checked;
    setAutoSave(val);
    localStorage.setItem(AUTO_SAVE_KEY, String(val));
  };

  // ── form change ─────────────────────────────────────────────────────────────
  const handleChange = (e) => {
    const { name, value } = e.target;
    isDirtyRef.current = true;
    if (lastDirtyAtRef.current === null) {
      lastDirtyAtRef.current = Date.now();
      if (autoSave && !readOnly) scheduleAutoSave();
    }
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleRichChange = (name) => (value) => {
    isDirtyRef.current = true;
    if (lastDirtyAtRef.current === null) {
      lastDirtyAtRef.current = Date.now();
      if (autoSave && !readOnly) scheduleAutoSave();
    }
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  // ── save handlers ───────────────────────────────────────────────────────────
  const handleSave = async () => {
    cancelAutoSave();
    setSaving(true);
    try {
      await doSave(formData);
      isDirtyRef.current = false;
      toast.success("Visit saved.");
    } catch {
      toast.error("Failed to save visit.");
    } finally {
      setSaving(false);
    }
  };

  const handleSaveAndClose = async () => {
    cancelAutoSave();
    setSavingClose(true);
    try {
      await doSave(formData);
      isDirtyRef.current = false;
      navigate("/admin/visits");
    } catch {
      toast.error("Failed to save visit.");
      setSavingClose(false);
    }
  };

  // ── sign off ────────────────────────────────────────────────────────────────
  const handleSignOff = async () => {
    setShowSignOffConfirm(false);
    setSigningOff(true);
    try {
      await doSave(formData);
      const res = await visitsApi.signOff(id);
      setVisit(res.data);
      toast.success("Visit signed off.");
    } catch (err) {
      toast.error(
        err?.response?.status === 403
          ? "Only the rendering provider can sign off on this encounter."
          : "Failed to sign off on visit.",
      );
    } finally {
      setSigningOff(false);
    }
  };

  // ── reopen ──────────────────────────────────────────────────────────────────
  const handleReopen = async () => {
    setShowReopenConfirm(false);
    setReopening(true);
    try {
      const res = await visitsApi.reopen(id);
      setVisit(res.data);
      setFormData(visitToForm(res.data));
      toast.success("Visit reopened.");
    } catch {
      toast.error("Failed to reopen visit.");
    } finally {
      setReopening(false);
    }
  };

  // ── download visit summary PDF ────────────────────────────────────────────
  const handleDownloadPDF = async () => {
    setDownloading(true);
    try {
      const res = await visitsApi.getVisitSummaryPDF(id);
      const blob = new Blob([res.data], { type: "application/pdf" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `visit-summary-${id}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch {
      toast.error("Failed to generate visit summary PDF.");
    } finally {
      setDownloading(false);
    }
  };

  // ── remove diagnosis from visit ─────────────────────────────────────────────
  const handleRemoveDiagnosis = async () => {
    if (!dxToRemove) return;
    const dx = dxToRemove;
    setDxToRemove(null);
    try {
      await diagnosesApi.update(dx._id, { visit_id: null });
      setDiagnoses((prev) => prev.filter((d) => d._id !== dx._id));
      toast.success("Diagnosis removed from this visit.");
    } catch {
      toast.error("Failed to remove diagnosis.");
    }
  };

  // ── modal helpers ───────────────────────────────────────────────────────────
  const openModal = (type, item = null) => setModal({ type, item });
  const closeModal = () => setModal({ type: null, item: null });

  const handleSaved = (setter) => (doc) => {
    setter((prev) => {
      const idx = prev.findIndex((x) => x._id === doc._id);
      return idx === -1
        ? [doc, ...prev]
        : prev.map((x) => (x._id === doc._id ? doc : x));
    });
    closeModal();
  };

  // ── reload visit charges (keeps allocatedIds in sync after post/unpost) ──────
  const reloadVisitCharges = useCallback(async () => {
    try {
      const res = await getChargesByVisit(id);
      setVisitCharges(res.data ?? []);
    } catch {
      // non-fatal
    }
  }, [id]);

  // ── look up the posted charge for a given source entity ID ───────────────────
  const getCharge = (itemId) =>
    visitCharges.find((c) => String(c.source_id) === String(itemId)) ?? null;

  // ── post / unpost handlers ───────────────────────────────────────────────────
  const POST_FNS = {
    prescription: prescriptionsApi.post,
    vaccination: vaccinationsApi.post,
    lab_order: labOrdersApi.post,
    service_item: servicesApi.post,
  };

  // Post endpoints return { entity, charge } — map type to the entity key
  const POST_ENTITY_KEYS = {
    prescription: "prescription",
    vaccination: "vaccination",
    lab_order: "labOrder",
    service_item: "serviceItem",
  };

  const UNPOST_FNS = {
    prescription: prescriptionsApi.unpost,
    vaccination: vaccinationsApi.unpost,
    lab_order: labOrdersApi.unpost,
    service_item: servicesApi.unpost,
  };

  const handlePostItem = async (type, item, setter) => {
    const fn = POST_FNS[type];
    if (!fn) return;
    setPostingId(item._id);
    try {
      const res = await fn(item._id);
      const updated = res.data[POST_ENTITY_KEYS[type]] ?? res.data;
      setter((prev) => prev.map((x) => (x._id === item._id ? updated : x)));
      await reloadVisitCharges();
      toast.success("Item posted to ledger.");
    } catch (err) {
      toast.error(err?.response?.data?.message ?? "Failed to post item.");
    } finally {
      setPostingId(null);
    }
  };

  const handleUnpostItem = async (type, item, setter) => {
    const fn = UNPOST_FNS[type];
    if (!fn) return;
    setPostingId(item._id);
    try {
      const res = await fn(item._id);
      setter((prev) => prev.map((x) => (x._id === item._id ? res.data : x)));
      await reloadVisitCharges();
      toast.success("Charge unposted successfully.");
    } catch (err) {
      toast.error(err?.response?.data?.message ?? "Failed to unpost charge.");
    } finally {
      setPostingId(null);
    }
  };

  // ── open the CorrectChargeModal for a given source entity ID ─────────────────
  // Tries visitCharges cache first; falls back to a fresh fetch so stale or
  // missing visitCharges data doesn't silently prevent the modal from opening.
  const handleOpenCorrectCharge = useCallback(
    async (itemId) => {
      // Fast path: charge already in state
      const cached = visitCharges.find(
        (c) => String(c.source_id) === String(itemId) && c.status === "posted",
      );
      if (cached) {
        setCorrectCharge(cached);
        return;
      }
      // Slow path: re-fetch charges and look again
      try {
        const res = await getChargesByVisit(id);
        const fresh = res.data ?? [];
        setVisitCharges(fresh);
        const charge = fresh.find(
          (c) =>
            String(c.source_id) === String(itemId) && c.status === "posted",
        );
        if (charge) {
          setCorrectCharge(charge);
        } else {
          toast.error("No posted charge found for this item.");
        }
      } catch {
        toast.error("Failed to load charge data.");
      }
    },
    [visitCharges, id],
  );

  // ── source_ids with allocated money — edit pencil is hidden for these ────────
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const allocatedIds = useMemo(
    () =>
      new Set(
        visitCharges
          .filter(
            (c) =>
              (c.total_amount ?? 0) -
                (c.remaining_balance ?? c.total_amount ?? 0) >
              0.01,
          )
          .map((c) => String(c.source_id)),
      ),
    [visitCharges],
  );

  // ── page states ─────────────────────────────────────────────────────────────
  if (pageLoading) {
    return (
      <div className="text-center py-5">
        <div className="spinner-border" role="status">
          <span className="visually-hidden">Loading…</span>
        </div>
      </div>
    );
  }

  if (pageError || !visit) {
    return (
      <div className="alert alert-danger m-4">
        {pageError ?? "Visit not found."}
      </div>
    );
  }

  const primaryClient = client
    ? { _id: client._id, name: `${client.first_name} ${client.last_name}` }
    : null;

  return (
    <div className={!readOnly ? "pb-5 mb-3" : ""}>
      {/* ── PatientCard ─────────────────────────────────────────────── */}
      {patient && (
        <PatientCard
          patient={patient}
          primaryClient={primaryClient}
          locationName={locationName}
        />
      )}

      {/* ── Appointment & Visit Info ──────────────────────────────── */}
      <div className="row g-3 mb-4">
        {/* Appointment card — 60% */}
        <div className="col-12 col-md-7">
          <div className="card h-100">
            <div className="card-header d-flex align-items-center justify-content-between py-2">
              <span className="fw-semibold">
                <i className="bi bi-calendar-event me-2" aria-hidden="true" />
                Appointment
              </span>
              {apptMenuItems.length > 0 && (
                <ActionMenu
                  ariaLabel="Appointment actions"
                  items={apptMenuItems}
                />
              )}
            </div>
            <div className="card-body py-2">
              {appointment ? (
                <dl className="row g-1 mb-0 small">
                  {appointment.scheduled_at && (
                    <>
                      <dt className="col-sm-4 fw-semibold">Date</dt>
                      <dd className="col-sm-8 mb-0">
                        {fmtDateTime(appointment.scheduled_at)}
                      </dd>
                    </>
                  )}
                  {appointment.appointment_type && (
                    <>
                      <dt className="col-sm-4 fw-semibold">Type</dt>
                      <dd className="col-sm-8 mb-0 text-capitalize">
                        {appointment.appointment_type}
                      </dd>
                    </>
                  )}
                  {appointment.status && (
                    <>
                      <dt className="col-sm-4 fw-semibold">Status</dt>
                      <dd className="col-sm-8 mb-0 text-capitalize">
                        {appointment.status}
                      </dd>
                    </>
                  )}
                  {appointment.duration_minutes && (
                    <>
                      <dt className="col-sm-4 fw-semibold">Duration</dt>
                      <dd className="col-sm-8 mb-0">
                        {appointment.duration_minutes} min
                      </dd>
                    </>
                  )}
                  {locationName && (
                    <>
                      <dt className="col-sm-4 fw-semibold">Location</dt>
                      <dd className="col-sm-8 mb-0">{locationName}</dd>
                    </>
                  )}
                  {providerName && (
                    <>
                      <dt className="col-sm-4 fw-semibold">Provider</dt>
                      <dd className="col-sm-8 mb-0">{providerName}</dd>
                    </>
                  )}
                  {appointment.reason && (
                    <>
                      <dt className="col-sm-4 fw-semibold">Reason</dt>
                      <dd className="col-sm-8 mb-0">{appointment.reason}</dd>
                    </>
                  )}
                </dl>
              ) : (
                <p className="text-secondary small fst-italic mb-0">
                  No appointment linked.
                </p>
              )}
            </div>
          </div>
        </div>

        {/* Visit card — 40% */}
        <div className="col-12 col-md-5">
          <div className="card h-100">
            <div className="card-header d-flex align-items-center justify-content-between py-2">
              <span className="fw-semibold">
                <i className="bi bi-clipboard2-pulse me-2" aria-hidden="true" />
                Visit
              </span>
              <div className="d-flex gap-2">
                <button
                  type="button"
                  className="btn btn-outline-secondary btn-sm"
                  onClick={handleDownloadPDF}
                  disabled={downloading}
                  title="Download visit summary PDF"
                >
                  {downloading ? (
                    <>
                      <span
                        className="spinner-border spinner-border-sm me-1"
                        role="status"
                        aria-hidden="true"
                      />
                      Generating…
                    </>
                  ) : (
                    <>
                      <i
                        className="bi bi-file-earmark-pdf me-1"
                        aria-hidden="true"
                      />
                      Summary PDF
                    </>
                  )}
                </button>
                {!readOnly &&
                  (String(user?._id) === String(visit?.rendering_provider_id) ||
                    user?.app_role === "admin") && (
                    <button
                      type="button"
                      className="btn btn-success btn-sm"
                      onClick={() => setShowSignOffConfirm(true)}
                      disabled={signingOff}
                    >
                      {signingOff ? (
                        <>
                          <span
                            className="spinner-border spinner-border-sm me-1"
                            role="status"
                            aria-hidden="true"
                          />
                          Signing Off…
                        </>
                      ) : (
                        <>
                          <i className="bi bi-pen me-1" aria-hidden="true" />
                          Sign Off
                        </>
                      )}
                    </button>
                  )}
                {readOnly && (
                  <button
                    type="button"
                    className="btn btn-outline-warning btn-sm"
                    onClick={() => setShowReopenConfirm(true)}
                    disabled={reopening}
                  >
                    {reopening ? (
                      <>
                        <span
                          className="spinner-border spinner-border-sm me-1"
                          role="status"
                          aria-hidden="true"
                        />
                        Reopening…
                      </>
                    ) : (
                      <>
                        <i className="bi bi-unlock me-1" aria-hidden="true" />
                        Reopen
                      </>
                    )}
                  </button>
                )}
              </div>
            </div>
            <div className="card-body py-2">
              <dl className="row g-1 mb-0 small">
                <dt className="col-sm-4 fw-semibold">Date Created</dt>
                <dd className="col-sm-8 mb-0">{fmt(visit.visit_date)}</dd>
                <dt className="col-sm-4 fw-semibold">Status</dt>
                <dd className="col-sm-8 mb-0">
                  {readOnly ? "Signed Off" : "In Progress"}
                </dd>
                {visit.updatedAt && (
                  <>
                    <dt className="col-sm-4 fw-semibold">Last Updated</dt>
                    <dd className="col-sm-8 mb-0">
                      {fmtDateTime(visit.updatedAt)}
                    </dd>
                  </>
                )}
                <dt className="col-sm-4 fw-semibold align-self-center">
                  Rendering Provider
                </dt>
                <dd className="col-sm-8 mb-0">
                  {readOnly ? (
                    (() => {
                      const person = persons.find(
                        (p) =>
                          String(p.user_id) ===
                          String(visit.rendering_provider_id),
                      );
                      return person
                        ? (person.display_name ?? person.full_name ?? "—")
                        : "—";
                    })()
                  ) : (
                    <ProviderPicker
                      id="rendering_provider_id"
                      label={null}
                      value={formData.rendering_provider_id}
                      onChange={(uid) => {
                        setFormData((prev) => ({
                          ...prev,
                          rendering_provider_id: uid,
                        }));
                        isDirtyRef.current = true;
                      }}
                      users={users}
                      persons={persons}
                    />
                  )}
                </dd>
              </dl>
            </div>
          </div>
        </div>
      </div>

      {/* ── Vitals row ───────────────────────────────────────────── */}
      <div className="card mb-4">
        <div className="card-header fw-semibold py-2">
          <i className="bi bi-heart-pulse me-2" aria-hidden="true" />
          Vitals
        </div>
        <div className="card-body">
          <div className="row g-3">
            <div className="col-12 col-md-4">
              <div className="d-flex align-items-center justify-content-between mb-2">
                <label className="form-label fw-semibold small mb-0">
                  Chief Complaint
                </label>
                {!readOnly && appointment?.reason && (
                  <button
                    type="button"
                    className="btn btn-link btn-sm p-0 text-decoration-none small"
                    title={`Copy from appointment: "${appointment.reason}"`}
                    onClick={() => {
                      isDirtyRef.current = true;
                      if (lastDirtyAtRef.current === null) {
                        lastDirtyAtRef.current = Date.now();
                        if (autoSave && !readOnly) scheduleAutoSave();
                      }
                      setFormData((prev) => ({
                        ...prev,
                        chief_complaint: appointment.reason,
                      }));
                    }}
                  >
                    <i className="bi bi-clipboard me-1" aria-hidden="true" />
                    Copy from appointment
                  </button>
                )}
              </div>
              <input
                type="text"
                name="chief_complaint"
                className="form-control"
                value={formData.chief_complaint}
                onChange={handleChange}
                disabled={readOnly}
              />
            </div>
            <div className="col-6 col-md-2">
              <label className="form-label fw-semibold small">
                Weight (kg)
              </label>
              <input
                type="number"
                name="weight_kg"
                className="form-control"
                value={formData.weight_kg}
                onChange={handleChange}
                min="0"
                step="0.1"
                disabled={readOnly}
              />
            </div>
            <div className="col-6 col-md-2">
              <label className="form-label fw-semibold small">Temp (°C)</label>
              <input
                type="number"
                name="temperature_c"
                className="form-control"
                value={formData.temperature_c}
                onChange={handleChange}
                min="0"
                step="0.1"
                disabled={readOnly}
              />
            </div>
            <div className="col-6 col-md-2">
              <label className="form-label fw-semibold small">HR (bpm)</label>
              <input
                type="number"
                name="heart_rate_bpm"
                className="form-control"
                value={formData.heart_rate_bpm}
                onChange={handleChange}
                min="0"
                disabled={readOnly}
              />
            </div>
            <div className="col-6 col-md-2">
              <label className="form-label fw-semibold small">Resp Rate</label>
              <input
                type="number"
                name="respiratory_rate"
                className="form-control"
                value={formData.respiratory_rate}
                onChange={handleChange}
                min="0"
                disabled={readOnly}
              />
            </div>
          </div>
        </div>
      </div>

      {/* ── Two-column layout ─────────────────────────────────────── */}
      <div className="row g-4">
        {/* ── SOAP Notes ── */}
        <div className="col-lg-7">
          <div className="card h-100">
            <div className="card-header fw-semibold py-2">
              <i className="bi bi-file-text me-2" aria-hidden="true" />
              SOAP Notes
            </div>
            <div className="card-body">
              {[
                { name: "subjective", label: "Subjective" },
                { name: "objective", label: "Objective" },
                { name: "assessment", label: "Assessment" },
                { name: "plan", label: "Plan" },
                { name: "additional_notes", label: "Additional Notes" },
              ].map(({ name, label }) => (
                <div className="mb-3" key={name}>
                  <label className="form-label fw-semibold small">
                    {label}
                  </label>
                  <SoapEditor
                    value={formData[name]}
                    onChange={handleRichChange(name)}
                    readOnly={readOnly}
                  />
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* ── Clinical Items column ── */}
        <div className="col-lg-5">
          {/* Diagnoses */}
          <SectionCard
            title="Diagnoses"
            icon="bi-search"
            items={diagnoses}
            readOnly={readOnly}
            onAdd={() => openModal("diagnosis")}
          >
            {diagnoses.length === 0 ? (
              <EmptyNote label="diagnoses" />
            ) : (
              <ul className="list-unstyled mb-0">
                {diagnoses.map((dx) => (
                  <li
                    key={dx._id}
                    className="d-flex align-items-start justify-content-between gap-2 py-1 border-bottom"
                  >
                    <div className="min-w-0 flex-grow-1">
                      <div className="small fw-semibold">
                        {dx.description}
                        {dx.code && (
                          <span className="text-secondary ms-1">
                            ({dx.code})
                          </span>
                        )}
                      </div>
                      <div className="small text-secondary">
                        {[dx.status, dx.nature, fmt(dx.diagnosed_at)]
                          .filter(Boolean)
                          .join(" · ")}
                      </div>
                    </div>
                    {!readOnly && (
                      <div className="d-flex gap-1 flex-shrink-0">
                        <button
                          type="button"
                          className="btn btn-sm btn-outline-secondary"
                          onClick={() => openModal("diagnosis", dx)}
                          aria-label="Edit diagnosis"
                        >
                          <i className="bi bi-pencil" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          className="btn btn-sm btn-outline-danger"
                          onClick={() => setDxToRemove(dx)}
                          aria-label="Remove diagnosis from visit"
                        >
                          <i className="bi bi-x-lg" aria-hidden="true" />
                        </button>
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </SectionCard>

          {/* Prescriptions */}
          <SectionCard
            title="Prescriptions"
            icon="bi-capsule"
            items={prescriptions}
            readOnly={readOnly}
            onAdd={() => openModal("rx")}
          >
            {prescriptions.length === 0 ? (
              <EmptyNote label="prescriptions" />
            ) : (
              <ul className="list-unstyled mb-0">
                {prescriptions.map((rx) => (
                  <li
                    key={rx._id}
                    className="d-flex align-items-start justify-content-between gap-2 py-1 border-bottom"
                  >
                    <div className="min-w-0 flex-grow-1">
                      <div className="small fw-semibold">
                        {rx.medication_name}
                        {rx.is_posted && (
                          <span className="badge bg-success ms-1">Posted</span>
                        )}
                      </div>
                      <div className="small text-secondary">
                        {[rx.status, rx.dosage, rx.frequency, rx.route]
                          .filter(Boolean)
                          .join(" · ")}
                      </div>
                    </div>
                    <div className="d-flex gap-1 flex-shrink-0 align-items-center">
                      {!readOnly &&
                        !rx.is_posted &&
                        !allocatedIds.has(String(rx._id)) && (
                          <button
                            type="button"
                            className="btn btn-sm btn-outline-secondary"
                            onClick={() => openModal("rx", rx)}
                            aria-label="Edit prescription"
                          >
                            <i className="bi bi-pencil" aria-hidden="true" />
                          </button>
                        )}
                      {!rx.is_posted && (
                        <button
                          type="button"
                          className="btn btn-sm btn-outline-primary"
                          onClick={() =>
                            handlePostItem("prescription", rx, setPrescriptions)
                          }
                          disabled={postingId === rx._id}
                          aria-label="Post prescription"
                        >
                          {postingId === rx._id ? (
                            <span
                              className="spinner-border spinner-border-sm"
                              role="status"
                              aria-hidden="true"
                            />
                          ) : (
                            "Post"
                          )}
                        </button>
                      )}
                      {rx.is_posted && !allocatedIds.has(String(rx._id)) && (
                        <>
                          <button
                            type="button"
                            className="btn btn-sm btn-outline-secondary"
                            title="Unpost charge"
                            onClick={() =>
                              handleUnpostItem(
                                "prescription",
                                rx,
                                setPrescriptions,
                              )
                            }
                            disabled={postingId === rx._id}
                            aria-label="Unpost prescription"
                          >
                            {postingId === rx._id ? (
                              <span
                                className="spinner-border spinner-border-sm"
                                role="status"
                                aria-hidden="true"
                              />
                            ) : (
                              <i
                                className="bi bi-arrow-counterclockwise"
                                aria-hidden="true"
                              />
                            )}
                          </button>
                          <button
                            type="button"
                            className="btn btn-sm btn-outline-secondary"
                            title="Correct charge"
                            onClick={() => handleOpenCorrectCharge(rx._id)}
                            aria-label="Correct charge"
                          >
                            <i className="bi bi-pencil" aria-hidden="true" />
                          </button>
                        </>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </SectionCard>

          {/* Vaccinations */}
          <SectionCard
            title="Vaccinations"
            icon="bi-shield-plus"
            items={vaccinations}
            readOnly={readOnly}
            onAdd={() => openModal("vacc")}
          >
            {vaccinations.length === 0 ? (
              <EmptyNote label="vaccinations" />
            ) : (
              <ul className="list-unstyled mb-0">
                {vaccinations.map((v) => (
                  <li
                    key={v._id}
                    className="d-flex align-items-start justify-content-between gap-2 py-1 border-bottom"
                  >
                    <div className="min-w-0 flex-grow-1">
                      <div className="small fw-semibold">
                        {v.vaccine_name}
                        {v.is_posted && (
                          <span className="badge bg-success ms-1">Posted</span>
                        )}
                      </div>
                      <div className="small text-secondary">
                        Given {fmt(v.administered_at)}
                        {v.due_date && ` · Due ${fmt(v.due_date)}`}
                      </div>
                    </div>
                    <div className="d-flex gap-1 flex-shrink-0 align-items-center">
                      {!readOnly &&
                        !v.is_posted &&
                        !allocatedIds.has(String(v._id)) && (
                          <button
                            type="button"
                            className="btn btn-sm btn-outline-secondary"
                            onClick={() => openModal("vacc", v)}
                            aria-label="Edit vaccination"
                          >
                            <i className="bi bi-pencil" aria-hidden="true" />
                          </button>
                        )}
                      {!v.is_posted && (
                        <button
                          type="button"
                          className="btn btn-sm btn-outline-primary"
                          onClick={() =>
                            handlePostItem("vaccination", v, setVaccinations)
                          }
                          disabled={postingId === v._id}
                          aria-label="Post vaccination"
                        >
                          {postingId === v._id ? (
                            <span
                              className="spinner-border spinner-border-sm"
                              role="status"
                              aria-hidden="true"
                            />
                          ) : (
                            "Post"
                          )}
                        </button>
                      )}
                      {v.is_posted && !allocatedIds.has(String(v._id)) && (
                        <>
                          <button
                            type="button"
                            className="btn btn-sm btn-outline-secondary"
                            title="Unpost charge"
                            onClick={() =>
                              handleUnpostItem(
                                "vaccination",
                                v,
                                setVaccinations,
                              )
                            }
                            disabled={postingId === v._id}
                            aria-label="Unpost vaccination"
                          >
                            {postingId === v._id ? (
                              <span
                                className="spinner-border spinner-border-sm"
                                role="status"
                                aria-hidden="true"
                              />
                            ) : (
                              <i
                                className="bi bi-arrow-counterclockwise"
                                aria-hidden="true"
                              />
                            )}
                          </button>
                          <button
                            type="button"
                            className="btn btn-sm btn-outline-secondary"
                            title="Correct charge"
                            onClick={() => handleOpenCorrectCharge(v._id)}
                            aria-label="Correct charge"
                          >
                            <i className="bi bi-pencil" aria-hidden="true" />
                          </button>
                        </>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </SectionCard>

          {/* Lab Orders */}
          <SectionCard
            title="Lab Orders"
            icon="bi-thermometer"
            items={labOrders}
            readOnly={readOnly}
            onAdd={() => openModal("lab")}
          >
            {labOrders.length === 0 ? (
              <EmptyNote label="lab orders" />
            ) : (
              <ul className="list-unstyled mb-0">
                {labOrders.map((lab) => (
                  <li
                    key={lab._id}
                    className="d-flex align-items-start justify-content-between gap-2 py-1 border-bottom"
                  >
                    <div className="min-w-0 flex-grow-1">
                      <div className="small fw-semibold">
                        {lab.test_name}
                        {lab.is_posted && (
                          <span className="badge bg-success ms-1">Posted</span>
                        )}
                      </div>
                      <div className="small text-secondary">
                        {[
                          lab.status,
                          lab.result_value
                            ? `${lab.result_value}${lab.unit ? ` ${lab.unit}` : ""}`
                            : null,
                          lab.reference_range
                            ? `ref: ${lab.reference_range}`
                            : null,
                          fmt(lab.resulted_at ?? lab.collected_at),
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </div>
                    </div>
                    <div className="d-flex gap-1 flex-shrink-0 align-items-center">
                      {!readOnly &&
                        !lab.is_posted &&
                        !allocatedIds.has(String(lab._id)) && (
                          <button
                            type="button"
                            className="btn btn-sm btn-outline-secondary"
                            onClick={() => openModal("lab", lab)}
                            aria-label="Edit lab order"
                          >
                            <i className="bi bi-pencil" aria-hidden="true" />
                          </button>
                        )}
                      {!lab.is_posted && (
                        <button
                          type="button"
                          className="btn btn-sm btn-outline-primary"
                          onClick={() =>
                            handlePostItem("lab_order", lab, setLabOrders)
                          }
                          disabled={postingId === lab._id}
                          aria-label="Post lab order"
                        >
                          {postingId === lab._id ? (
                            <span
                              className="spinner-border spinner-border-sm"
                              role="status"
                              aria-hidden="true"
                            />
                          ) : (
                            "Post"
                          )}
                        </button>
                      )}
                      {lab.is_posted && !allocatedIds.has(String(lab._id)) && (
                        <>
                          <button
                            type="button"
                            className="btn btn-sm btn-outline-secondary"
                            title="Unpost charge"
                            onClick={() =>
                              handleUnpostItem("lab_order", lab, setLabOrders)
                            }
                            disabled={postingId === lab._id}
                            aria-label="Unpost lab order"
                          >
                            {postingId === lab._id ? (
                              <span
                                className="spinner-border spinner-border-sm"
                                role="status"
                                aria-hidden="true"
                              />
                            ) : (
                              <i
                                className="bi bi-arrow-counterclockwise"
                                aria-hidden="true"
                              />
                            )}
                          </button>
                          <button
                            type="button"
                            className="btn btn-sm btn-outline-secondary"
                            title="Correct charge"
                            onClick={() => handleOpenCorrectCharge(lab._id)}
                            aria-label="Correct charge"
                          >
                            <i className="bi bi-pencil" aria-hidden="true" />
                          </button>
                        </>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </SectionCard>

          {/* Services */}
          <SectionCard
            title="Services"
            icon="bi-receipt"
            items={services.filter((s) => s.status !== "in error")}
            readOnly={readOnly}
            onAdd={() => openModal("service")}
          >
            {services.length === 0 ? (
              <EmptyNote label="services" />
            ) : (
              <ul className="list-unstyled mb-0">
                {services.map((svc) => (
                  <li
                    key={svc._id}
                    className={`d-flex align-items-start justify-content-between gap-2 py-1 border-bottom${svc.status === "in error" ? " opacity-50 text-decoration-line-through" : ""}`}
                  >
                    <div className="min-w-0 flex-grow-1">
                      <div className="small fw-semibold">
                        {svc.service_name}
                        {svc.is_posted && (
                          <span className="badge bg-success ms-1">Posted</span>
                        )}
                      </div>
                      <div className="small text-secondary">
                        {svc.quantity} × ${Number(svc.unit_price).toFixed(2)} ={" "}
                        ${Number(svc.total_amount).toFixed(2)}
                        {svc.status === "in error" && (
                          <span className="ms-2 badge bg-danger">In Error</span>
                        )}
                      </div>
                    </div>
                    <div className="d-flex gap-1 flex-shrink-0 align-items-center">
                      {!readOnly &&
                        !svc.is_posted &&
                        svc.status !== "in error" &&
                        !allocatedIds.has(String(svc._id)) && (
                          <button
                            type="button"
                            className="btn btn-sm btn-outline-secondary"
                            onClick={() => openModal("service", svc)}
                            aria-label="Edit service"
                          >
                            <i className="bi bi-pencil" aria-hidden="true" />
                          </button>
                        )}
                      {!svc.is_posted && svc.status !== "in error" && (
                        <button
                          type="button"
                          className="btn btn-sm btn-outline-primary"
                          onClick={() =>
                            handlePostItem("service_item", svc, setServices)
                          }
                          disabled={postingId === svc._id}
                          aria-label="Post service"
                        >
                          {postingId === svc._id ? (
                            <span
                              className="spinner-border spinner-border-sm"
                              role="status"
                              aria-hidden="true"
                            />
                          ) : (
                            "Post"
                          )}
                        </button>
                      )}
                      {svc.is_posted && !allocatedIds.has(String(svc._id)) && (
                        <>
                          <button
                            type="button"
                            className="btn btn-sm btn-outline-secondary"
                            title="Unpost charge"
                            onClick={() =>
                              handleUnpostItem("service_item", svc, setServices)
                            }
                            disabled={postingId === svc._id}
                            aria-label="Unpost service"
                          >
                            {postingId === svc._id ? (
                              <span
                                className="spinner-border spinner-border-sm"
                                role="status"
                                aria-hidden="true"
                              />
                            ) : (
                              <i
                                className="bi bi-arrow-counterclockwise"
                                aria-hidden="true"
                              />
                            )}
                          </button>
                          <button
                            type="button"
                            className="btn btn-sm btn-outline-secondary"
                            title="Correct charge"
                            onClick={() => handleOpenCorrectCharge(svc._id)}
                            aria-label="Correct charge"
                          >
                            <i className="bi bi-pencil" aria-hidden="true" />
                          </button>
                        </>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </SectionCard>
        </div>
      </div>

      {/* ── Save row ─────────────────────────────────────────────── */}
      {!readOnly && (
        <div className="visit-save-bar">
          {" "}
          {/* Auto-save toggle + status */}
          <div className="d-flex align-items-center gap-2">
            <div className="form-check form-switch mb-0">
              <input
                type="checkbox"
                role="switch"
                id="autoSaveToggle"
                className="form-check-input"
                checked={autoSave}
                onChange={handleToggleAutoSave}
              />
              <label
                className="form-check-label small"
                htmlFor="autoSaveToggle"
              >
                Auto-save
              </label>
            </div>
            {autoSaveStatus === "saving" && (
              <span className="small text-secondary">
                <span
                  className="spinner-border spinner-border-sm me-1"
                  role="status"
                  aria-hidden="true"
                />
                Saving…
              </span>
            )}
            {autoSaveStatus === "saved" && (
              <span className="small text-success">
                <i className="bi bi-check-circle me-1" aria-hidden="true" />
                Saved
              </span>
            )}
            {autoSave &&
              !readOnly &&
              autoSaveStatus === null &&
              autoSaveCountdown !== null && (
                <span className="small text-secondary" aria-live="polite">
                  <i className="bi bi-clock me-1" aria-hidden="true" />
                  Saving in {autoSaveCountdown}s
                </span>
              )}
          </div>
          {/* Save buttons */}
          <div className="d-flex gap-2">
            <button
              type="button"
              className="btn btn-outline-primary"
              onClick={handleSave}
              disabled={saving || savingClose}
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
                "Save"
              )}
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={handleSaveAndClose}
              disabled={saving || savingClose}
            >
              {savingClose ? (
                <>
                  <span
                    className="spinner-border spinner-border-sm me-1"
                    role="status"
                    aria-hidden="true"
                  />
                  Saving…
                </>
              ) : (
                "Save and Close"
              )}
            </button>
          </div>
        </div>
      )}

      {/* ── Modals ───────────────────────────────────────────────── */}
      <DiagnosisModal
        show={modal.type === "diagnosis"}
        onClose={closeModal}
        onSaved={handleSaved(setDiagnoses)}
        visitId={id}
        patientId={visit.patient_id}
        item={modal.type === "diagnosis" ? modal.item : null}
      />

      <PrescriptionModal
        show={modal.type === "rx"}
        onClose={closeModal}
        onSaved={handleSaved(setPrescriptions)}
        visitId={id}
        patientId={visit.patient_id}
        locationId={visit.location_id}
        item={modal.type === "rx" ? modal.item : null}
      />

      <VaccinationModal
        show={modal.type === "vacc"}
        onClose={closeModal}
        onSaved={handleSaved(setVaccinations)}
        visitId={id}
        patientId={visit.patient_id}
        locationId={visit.location_id}
        item={modal.type === "vacc" ? modal.item : null}
      />

      <LabOrderModal
        show={modal.type === "lab"}
        onClose={closeModal}
        onSaved={handleSaved(setLabOrders)}
        visitId={id}
        patientId={visit.patient_id}
        locationId={visit.location_id}
        item={modal.type === "lab" ? modal.item : null}
      />

      <ServiceModal
        show={modal.type === "service"}
        onClose={closeModal}
        onSaved={handleSaved(setServices)}
        visitId={id}
        patientId={visit.patient_id}
        clientId={client?._id}
        locationId={visit.location_id}
        visitDate={visit.visit_date}
        item={modal.type === "service" ? modal.item : null}
      />

      <AppointmentFormModal
        show={apptEditModal}
        onClose={() => setApptEditModal(false)}
        appointmentId={appointment?._id ?? null}
        onSaved={(saved) => {
          setAppointment(saved);
          setApptEditModal(false);
        }}
        onDeleted={() => {
          setAppointment(null);
          setApptEditModal(false);
        }}
      />

      <ConfirmModal
        show={showSignOffConfirm}
        title="Sign Off on Encounter"
        message="Are you sure you want to sign off on this encounter? Your current notes will be saved and the record will be locked. Only you or an administrator can reopen it afterwards."
        onConfirm={handleSignOff}
        onCancel={() => setShowSignOffConfirm(false)}
        variant="success"
        confirmLabel="Sign Off"
      />

      <ConfirmModal
        show={showReopenConfirm}
        title="Reopen Encounter"
        message="Are you sure you want to reopen this encounter? The record will become editable again."
        onConfirm={handleReopen}
        onCancel={() => setShowReopenConfirm(false)}
        variant="warning"
        confirmLabel="Reopen"
      />

      <ConfirmModal
        show={!!dxToRemove}
        title="Remove Diagnosis"
        message={`Remove "${dxToRemove?.description}" from this visit? The diagnosis will remain in the patient's record.`}
        onConfirm={handleRemoveDiagnosis}
        onCancel={() => setDxToRemove(null)}
        variant="danger"
        confirmLabel="Remove"
      />

      <CorrectChargeModal
        show={correctCharge != null}
        charge={correctCharge}
        onClose={() => setCorrectCharge(null)}
        onSaved={(updated) => {
          setCorrectCharge(null);
          setVisitCharges((prev) =>
            prev.map((c) => (c._id === updated._id ? updated : c)),
          );
        }}
      />
    </div>
  );
};

export default VisitFormPage;
