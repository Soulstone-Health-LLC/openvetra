import { useState, useEffect, useCallback } from "react";
import { Link, useParams } from "react-router-dom";
import { useAuth } from "../../../hooks/useAuth.js";
import Pagination from "../../../components/common/Pagination.jsx";
import { exportToCsv } from "../../../utils/csvExport.js";
import * as reportsApi from "../../../api/reports.js";
import * as locationsApi from "../../../api/locations.js";
import * as usersApi from "../../../api/users.js";
import * as personsApi from "../../../api/persons.js";

// ─── HELPERS ─────────────────────────────────────────────────────────────────

const localDateStr = (d) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const today = () => localDateStr(new Date());
const thirtyDaysAgo = () =>
  localDateStr(new Date(Date.now() - 30 * 24 * 60 * 60 * 1000));

// Convert a "YYYY-MM-DD" picker value to a UTC ISO string at local midnight / end-of-day
const toStartOfDay = (dateStr) => {
  if (!dateStr) return undefined;
  const [y, m, d] = dateStr.split("-").map(Number);
  return new Date(y, m - 1, d, 0, 0, 0, 0).toISOString();
};
const toEndOfDay = (dateStr) => {
  if (!dateStr) return undefined;
  const [y, m, d] = dateStr.split("-").map(Number);
  return new Date(y, m - 1, d, 23, 59, 59, 999).toISOString();
};

const fmt = {
  date: (v) =>
    v
      ? new Date(v).toLocaleDateString(undefined, {
          year: "numeric",
          month: "short",
          day: "numeric",
        })
      : "—",
  datetime: (v) => {
    if (!v) return "—";
    const d = new Date(v);
    return (
      d.toLocaleDateString(undefined, {
        year: "numeric",
        month: "short",
        day: "numeric",
      }) +
      " " +
      d.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" })
    );
  },
  currency: (v) =>
    typeof v === "number"
      ? v.toLocaleString("en-US", { style: "currency", currency: "USD" })
      : "—",
};

// ─── SELECT OPTIONS ───────────────────────────────────────────────────────────

const APPT_STATUSES = [
  { value: "", label: "All Statuses" },
  { value: "scheduled", label: "Scheduled" },
  { value: "confirmed", label: "Confirmed" },
  { value: "checked-in", label: "Checked In" },
  { value: "in-progress", label: "In Progress" },
  { value: "completed", label: "Completed" },
  { value: "cancelled", label: "Cancelled" },
  { value: "no-show", label: "No Show" },
];

const APPT_TYPES = [
  { value: "", label: "All Types" },
  { value: "wellness", label: "Wellness" },
  { value: "sick", label: "Sick" },
  { value: "surgery", label: "Surgery" },
  { value: "dental", label: "Dental" },
  { value: "follow-up", label: "Follow-Up" },
  { value: "vaccine", label: "Vaccine" },
  { value: "other", label: "Other" },
];

// ─── LABEL LOOKUP MAPS ──────────────────────────────────────────────────────

const SPECIES_LABEL = {
  canine: "Canine",
  feline: "Feline",
  avian: "Avian",
  exotic: "Exotic",
  equine: "Equine",
  other: "Other",
};

const APPT_TYPE_LABEL = {
  wellness: "Wellness",
  sick: "Sick",
  surgery: "Surgery",
  dental: "Dental",
  "follow-up": "Follow-Up",
  vaccine: "Vaccine",
  other: "Other",
};

const APPT_STATUS_LABEL = {
  scheduled: "Scheduled",
  confirmed: "Confirmed",
  "checked-in": "Checked In",
  "being-seen": "Being Seen",
  "checked-out": "Checked Out",
  cancelled: "Cancelled",
  "no-show": "No Show",
};

const AUDIT_ACTIONS = [
  { value: "", label: "All Actions" },
  { value: "create", label: "Create" },
  { value: "update", label: "Update" },
  { value: "delete", label: "Delete" },
  { value: "correct", label: "Correct" },
];

const RESOURCE_TYPES = [
  "Patient",
  "Visit",
  "Appointment",
  "Client",
  "VaccinationRecord",
  "Prescription",
  "Diagnosis",
  "LabOrder",
  "ServiceItem",
  "CodeCatalog",
  "User",
  "Person",
  "Location",
  "Payment",
  "PaymentAllocation",
  "Charge",
];

// ─── REPORT CONFIG ────────────────────────────────────────────────────────────
// Each entry:
//   title, description, roles — display / access
//   defaultParams             — initial form values
//   fields                    — param form field descriptors
//   columns                   — [{ key, label }] — drives table headers AND CSV
//   apiCall(params)           — returns axios promise
//   toRows(data, ctx)         — transforms API response → flat object array
//                               ctx = { persons } for provider name lookups

const REPORT_CONFIG = {
  appointments: {
    title: "Appointments Report",
    description: "All appointments within the selected date range.",
    roles: ["admin", "veterinarian"],
    defaultParams: {
      from: thirtyDaysAgo(),
      to: today(),
      location_id: "",
      status: "",
      appointment_type: "",
    },
    fields: [
      { key: "from", label: "From", type: "date" },
      { key: "to", label: "To", type: "date" },
      { key: "location_id", label: "Location", type: "location_select" },
      {
        key: "status",
        label: "Status",
        type: "select",
        options: APPT_STATUSES,
      },
      {
        key: "appointment_type",
        label: "Type",
        type: "select",
        options: APPT_TYPES,
      },
    ],
    columns: [
      { key: "scheduled_at", label: "Date / Time" },
      { key: "patient", label: "Patient" },
      { key: "species", label: "Species" },
      { key: "appointment_type", label: "Type" },
      { key: "status", label: "Status" },
      { key: "provider", label: "Provider" },
      { key: "location", label: "Location" },
      { key: "reason", label: "Reason" },
    ],
    apiCall: (p) =>
      reportsApi.getAppointments({
        from: toStartOfDay(p.from),
        to: toEndOfDay(p.to),
        location_id: p.location_id || undefined,
        status: p.status || undefined,
        appointment_type: p.appointment_type || undefined,
      }),
    toRows: (data, ctx = {}) => {
      const personByUserId = new Map(
        (ctx.persons ?? []).map((p) => [String(p.user_id), p]),
      );
      return (data.results ?? []).map((r) => {
        const pid = r.provider_id?._id ?? r.provider_id;
        const person = pid ? personByUserId.get(String(pid)) : undefined;
        const providerName = person
          ? `${person.first_name} ${person.last_name}`.trim()
          : (r.provider_id?.email ?? "—");
        return {
          scheduled_at: fmt.datetime(r.scheduled_at),
          patient: r.patient_id?.name ?? "—",
          species:
            SPECIES_LABEL[r.patient_id?.species] ??
            r.patient_id?.species ??
            "—",
          appointment_type:
            APPT_TYPE_LABEL[r.appointment_type] ?? r.appointment_type ?? "—",
          status: APPT_STATUS_LABEL[r.status] ?? r.status ?? "—",
          provider: providerName,
          location: r.location_id?.name ?? "—",
          reason: r.reason ?? "—",
        };
      });
    },
  },

  "vaccinations-overdue": {
    title: "Vaccinations Overdue",
    description: "Patients whose vaccinations are past their due date.",
    roles: ["admin", "veterinarian", "vet tech"],
    defaultParams: {},
    fields: [],
    columns: [
      { key: "client_name", label: "Client" },
      { key: "client_email", label: "Client Email" },
      { key: "client_phone", label: "Client Phone" },
      { key: "patient_name", label: "Patient" },
      { key: "species", label: "Species" },
      { key: "vaccine_name", label: "Vaccine" },
      { key: "administered_at", label: "Last Administered" },
      { key: "due_date", label: "Due Date" },
      { key: "days_overdue", label: "Days Overdue" },
    ],
    apiCall: (_p) =>
      reportsApi.getVaccinationsDue({
        mode: "overdue",
      }),
    toRows: (data) =>
      (Array.isArray(data) ? data : []).map((v) => {
        const daysOverdue = v.due_date
          ? Math.floor((Date.now() - new Date(v.due_date)) / 86400000)
          : null;
        const client = v.patient_id?.primary_client_id;
        return {
          client_name: client
            ? `${client.first_name} ${client.last_name}`.trim()
            : "—",
          client_email: client?.email ?? "—",
          client_phone: client?.phone ?? "—",
          patient_name: v.patient_id?.name ?? "—",
          species:
            SPECIES_LABEL[v.patient_id?.species] ??
            v.patient_id?.species ??
            "—",
          vaccine_name: v.vaccine_name ?? "—",
          administered_at: fmt.date(v.administered_at),
          due_date: fmt.date(v.due_date),
          days_overdue: daysOverdue != null ? daysOverdue : "—",
        };
      }),
  },

  "vaccinations-upcoming": {
    title: "Vaccinations Upcoming",
    description:
      "Patients with vaccinations due within the selected look-ahead window.",
    roles: ["admin", "veterinarian", "vet tech"],
    defaultParams: { days_ahead: "30", location_id: "" },
    fields: [
      {
        key: "days_ahead",
        label: "Days Ahead",
        type: "number",
        min: 1,
        max: 365,
        helpText: "Include vaccinations due within this many days from today.",
      },
      { key: "location_id", label: "Location", type: "location_select" },
    ],
    columns: [
      { key: "client_name", label: "Client" },
      { key: "client_email", label: "Client Email" },
      { key: "client_phone", label: "Client Phone" },
      { key: "patient_name", label: "Patient" },
      { key: "species", label: "Species" },
      { key: "vaccine_name", label: "Vaccine" },
      { key: "administered_at", label: "Last Administered" },
      { key: "due_date", label: "Due Date" },
      { key: "days_until_due", label: "Days Until Due" },
    ],
    apiCall: (p) =>
      reportsApi.getVaccinationsDue({
        mode: "upcoming",
        days_ahead: p.days_ahead || undefined,
        location_id: p.location_id || undefined,
      }),
    toRows: (data) =>
      (Array.isArray(data) ? data : []).map((v) => {
        const daysUntil = v.due_date
          ? Math.floor((new Date(v.due_date) - Date.now()) / 86400000)
          : null;
        const client = v.patient_id?.primary_client_id;
        return {
          client_name: client
            ? `${client.first_name} ${client.last_name}`.trim()
            : "—",
          client_email: client?.email ?? "—",
          client_phone: client?.phone ?? "—",
          patient_name: v.patient_id?.name ?? "—",
          species:
            SPECIES_LABEL[v.patient_id?.species] ??
            v.patient_id?.species ??
            "—",
          vaccine_name: v.vaccine_name ?? "—",
          administered_at: fmt.date(v.administered_at),
          due_date: fmt.date(v.due_date),
          days_until_due: daysUntil != null ? daysUntil : "—",
        };
      }),
  },

  "prescriptions-expired": {
    title: "Prescriptions Expired",
    description: "Active prescriptions whose end date has passed.",
    roles: ["admin", "veterinarian", "vet tech"],
    defaultParams: {},
    fields: [],
    columns: [
      { key: "client_name", label: "Client" },
      { key: "client_email", label: "Client Email" },
      { key: "client_phone", label: "Client Phone" },
      { key: "patient_name", label: "Patient" },
      { key: "species", label: "Species" },
      { key: "medication_name", label: "Medication" },
      { key: "dosage", label: "Dosage" },
      { key: "start_date", label: "Start Date" },
      { key: "end_date", label: "End Date" },
      { key: "days_expired", label: "Days Expired" },
    ],
    apiCall: (_p) => reportsApi.getPrescriptionsDue({ mode: "expired" }),
    toRows: (data) =>
      (Array.isArray(data) ? data : []).map((rx) => {
        const daysExpired = rx.end_date
          ? Math.floor((Date.now() - new Date(rx.end_date)) / 86400000)
          : null;
        const client = rx.patient_id?.primary_client_id;
        return {
          client_name: client
            ? `${client.first_name} ${client.last_name}`.trim()
            : "—",
          client_email: client?.email ?? "—",
          client_phone: client?.phone ?? "—",
          patient_name: rx.patient_id?.name ?? "—",
          species:
            SPECIES_LABEL[rx.patient_id?.species] ??
            rx.patient_id?.species ??
            "—",
          medication_name: rx.medication_name ?? "—",
          dosage: rx.dosage ?? "—",
          start_date: fmt.date(rx.start_date),
          end_date: fmt.date(rx.end_date),
          days_expired: daysExpired != null ? daysExpired : "—",
        };
      }),
  },

  "prescriptions-expiring-soon": {
    title: "Prescriptions Expiring Soon",
    description:
      "Active prescriptions expiring within the selected look-ahead window.",
    roles: ["admin", "veterinarian", "vet tech"],
    defaultParams: { days_ahead: "30", location_id: "" },
    fields: [
      {
        key: "days_ahead",
        label: "Days Ahead",
        type: "number",
        min: 1,
        max: 365,
        helpText:
          "Include prescriptions expiring within this many days from today.",
      },
      { key: "location_id", label: "Location", type: "location_select" },
    ],
    columns: [
      { key: "client_name", label: "Client" },
      { key: "client_email", label: "Client Email" },
      { key: "client_phone", label: "Client Phone" },
      { key: "patient_name", label: "Patient" },
      { key: "species", label: "Species" },
      { key: "medication_name", label: "Medication" },
      { key: "dosage", label: "Dosage" },
      { key: "start_date", label: "Start Date" },
      { key: "end_date", label: "End Date" },
      { key: "days_until_expiry", label: "Days Until Expiry" },
    ],
    apiCall: (p) =>
      reportsApi.getPrescriptionsDue({
        mode: "expiring-soon",
        days_ahead: p.days_ahead || undefined,
        location_id: p.location_id || undefined,
      }),
    toRows: (data) =>
      (Array.isArray(data) ? data : []).map((rx) => {
        const daysUntil = rx.end_date
          ? Math.floor((new Date(rx.end_date) - Date.now()) / 86400000)
          : null;
        const client = rx.patient_id?.primary_client_id;
        return {
          client_name: client
            ? `${client.first_name} ${client.last_name}`.trim()
            : "—",
          client_email: client?.email ?? "—",
          client_phone: client?.phone ?? "—",
          patient_name: rx.patient_id?.name ?? "—",
          species:
            SPECIES_LABEL[rx.patient_id?.species] ??
            rx.patient_id?.species ??
            "—",
          medication_name: rx.medication_name ?? "—",
          dosage: rx.dosage ?? "—",
          start_date: fmt.date(rx.start_date),
          end_date: fmt.date(rx.end_date),
          days_until_expiry: daysUntil != null ? daysUntil : "—",
        };
      }),
  },

  "patient-activity": {
    title: "Patient Activity",
    description:
      "Patients seen over a date range with visit frequency and last visit date.",
    roles: ["admin", "veterinarian"],
    defaultParams: { from: thirtyDaysAgo(), to: today(), location_id: "" },
    fields: [
      { key: "from", label: "From", type: "date" },
      { key: "to", label: "To", type: "date" },
      { key: "location_id", label: "Location", type: "location_select" },
    ],
    columns: [
      { key: "patient_name", label: "Patient" },
      { key: "species", label: "Species" },
      { key: "visit_count", label: "Visits" },
      { key: "last_visit", label: "Last Visit" },
    ],
    apiCall: (p) =>
      reportsApi.getPatientActivity({
        from: toStartOfDay(p.from),
        to: toEndOfDay(p.to),
        location_id: p.location_id || undefined,
      }),
    toRows: (data) =>
      (data.results ?? []).map((r) => ({
        patient_name: r.patient_name,
        species: SPECIES_LABEL[r.patient_species] ?? r.patient_species ?? "—",
        visit_count: r.visit_count,
        last_visit: fmt.date(r.last_visit),
      })),
  },

  "top-diagnoses": {
    title: "Top Diagnoses",
    description:
      "Most frequently recorded diagnoses over a date range, with ICD / VeNom codes.",
    roles: ["admin", "veterinarian"],
    defaultParams: { from: thirtyDaysAgo(), to: today(), limit: "10" },
    fields: [
      { key: "from", label: "From", type: "date" },
      { key: "to", label: "To", type: "date" },
      {
        key: "limit",
        label: "Top N Results",
        type: "number",
        min: 1,
        max: 50,
      },
    ],
    columns: [
      { key: "description", label: "Diagnosis" },
      { key: "code", label: "Code" },
      { key: "count", label: "Count" },
    ],
    apiCall: (p) =>
      reportsApi.getTopDiagnoses({
        from: toStartOfDay(p.from),
        to: toEndOfDay(p.to),
        limit: p.limit || undefined,
      }),
    toRows: (data) =>
      (data.results ?? []).map((r) => ({
        description: r.description,
        code: r.code ?? "—",
        count: r.count,
      })),
  },

  "vaccinations-rendered": {
    title: "Vaccinations Rendered",
    description: "Vaccinations recorded, grouped by vaccine name.",
    roles: ["admin"],
    defaultParams: { from: thirtyDaysAgo(), to: today(), location_id: "" },
    fields: [
      { key: "from", label: "From", type: "date" },
      { key: "to", label: "To", type: "date" },
      { key: "location_id", label: "Location", type: "location_select" },
    ],
    columns: [
      { key: "name", label: "Vaccine" },
      { key: "count", label: "Times Administered" },
      { key: "total_quantity", label: "Total Quantity" },
    ],
    apiCall: (p) =>
      reportsApi.getVaccinationsRendered({
        from: toStartOfDay(p.from),
        to: toEndOfDay(p.to),
        location_id: p.location_id || undefined,
      }),
    toRows: (data) =>
      (data.results ?? []).map((r) => ({
        name: r.name,
        count: r.count,
        total_quantity: r.total_quantity,
      })),
  },

  "prescriptions-rendered": {
    title: "Prescriptions Rendered",
    description: "Prescriptions recorded, grouped by medication name.",
    roles: ["admin"],
    defaultParams: { from: thirtyDaysAgo(), to: today(), location_id: "" },
    fields: [
      { key: "from", label: "From", type: "date" },
      { key: "to", label: "To", type: "date" },
      { key: "location_id", label: "Location", type: "location_select" },
    ],
    columns: [
      { key: "name", label: "Medication" },
      { key: "count", label: "Times Prescribed" },
      { key: "total_quantity", label: "Total Quantity" },
    ],
    apiCall: (p) =>
      reportsApi.getPrescriptionsRendered({
        from: toStartOfDay(p.from),
        to: toEndOfDay(p.to),
        location_id: p.location_id || undefined,
      }),
    toRows: (data) =>
      (data.results ?? []).map((r) => ({
        name: r.name,
        count: r.count,
        total_quantity: r.total_quantity,
      })),
  },

  "lab-orders-rendered": {
    title: "Lab Orders Rendered",
    description: "Lab orders recorded, grouped by test name.",
    roles: ["admin"],
    defaultParams: { from: thirtyDaysAgo(), to: today(), location_id: "" },
    fields: [
      { key: "from", label: "From", type: "date" },
      { key: "to", label: "To", type: "date" },
      { key: "location_id", label: "Location", type: "location_select" },
    ],
    columns: [
      { key: "name", label: "Test" },
      { key: "count", label: "Times Ordered" },
      { key: "total_quantity", label: "Total Quantity" },
    ],
    apiCall: (p) =>
      reportsApi.getLabOrdersRendered({
        from: toStartOfDay(p.from),
        to: toEndOfDay(p.to),
        location_id: p.location_id || undefined,
      }),
    toRows: (data) =>
      (data.results ?? []).map((r) => ({
        name: r.name,
        count: r.count,
        total_quantity: r.total_quantity,
      })),
  },

  "services-rendered": {
    title: "Services Rendered",
    description:
      "Service items rendered by name and quantity over a date range.",
    roles: ["admin"],
    defaultParams: { from: thirtyDaysAgo(), to: today(), location_id: "" },
    fields: [
      { key: "from", label: "From", type: "date" },
      { key: "to", label: "To", type: "date" },
      { key: "location_id", label: "Location", type: "location_select" },
    ],
    columns: [
      { key: "service_name", label: "Service Name" },
      { key: "count", label: "Times Rendered" },
      { key: "total_quantity", label: "Total Quantity" },
    ],
    apiCall: (p) =>
      reportsApi.getServicesRendered({
        from: toStartOfDay(p.from),
        to: toEndOfDay(p.to),
        location_id: p.location_id || undefined,
      }),
    toRows: (data) =>
      (data.results ?? []).map((r) => ({
        service_name: r.service_name,
        count: r.count,
        total_quantity: r.total_quantity,
      })),
  },

  "unposted-charges": {
    title: "Unposted Charges",
    description:
      "Billing items (services, vaccinations, prescriptions, lab orders) that have not yet been posted as charges.",
    roles: ["admin"],
    defaultParams: { from: thirtyDaysAgo(), to: today(), type: "" },
    fields: [
      { key: "from", label: "From", type: "date" },
      { key: "to", label: "To", type: "date" },
      {
        key: "type",
        label: "Type",
        type: "select",
        options: [
          { value: "", label: "All Types" },
          { value: "service_item", label: "Service Item" },
          { value: "vaccination", label: "Vaccination" },
          { value: "prescription", label: "Prescription" },
          { value: "lab_order", label: "Lab Order" },
        ],
      },
    ],
    columns: [
      { key: "patient", label: "Patient" },
      { key: "type", label: "Type" },
      { key: "description", label: "Description" },
      { key: "total_amount", label: "Total" },
      { key: "created_at", label: "Created Date" },
    ],
    apiCall: (p) =>
      reportsApi.getUnpostedCharges({
        from: toStartOfDay(p.from),
        to: toEndOfDay(p.to),
        type: p.type || undefined,
      }),
    toRows: (data) => {
      const TYPE_LABEL = {
        service_item: "Service Item",
        vaccination: "Vaccination",
        prescription: "Prescription",
        lab_order: "Lab Order",
      };
      return (data.results ?? []).map((r) => ({
        type: TYPE_LABEL[r._type] ?? r._type,
        description: r.description ?? "—",
        patient: r.patient_name ?? "—",
        total_amount:
          r.total_amount != null
            ? `$${Number(r.total_amount).toFixed(2)}`
            : "—",
        created_at: r.createdAt ? fmt.date(r.createdAt) : "—",
      }));
    },
  },

  "outstanding-charges": {
    title: "Outstanding Charges",
    description: "Posted charges with a remaining balance greater than zero.",
    roles: ["admin"],
    defaultParams: { from: "", to: "", type: "" },
    fields: [
      { key: "from", label: "From", type: "date" },
      { key: "to", label: "To", type: "date" },
      {
        key: "type",
        label: "Type",
        type: "select",
        options: [
          { value: "", label: "All Types" },
          { value: "service_item", label: "Service Item" },
          { value: "vaccination", label: "Vaccination" },
          { value: "prescription", label: "Prescription" },
          { value: "lab_order", label: "Lab Order" },
        ],
      },
    ],
    columns: [
      { key: "patient", label: "Patient" },
      { key: "posted_at", label: "Posted Date" },
      { key: "type", label: "Type" },
      { key: "description", label: "Description" },
      { key: "total_amount", label: "Amount" },
      { key: "remaining_balance", label: "Remaining" },
    ],
    apiCall: (p) =>
      reportsApi.getOutstandingCharges({
        from: p.from ? toStartOfDay(p.from) : undefined,
        to: p.to ? toEndOfDay(p.to) : undefined,
        type: p.type || undefined,
      }),
    toRows: (data) => {
      const TYPE_LABEL = {
        service_item: "Service Item",
        vaccination: "Vaccination",
        prescription: "Prescription",
        lab_order: "Lab Order",
      };
      return (data.results ?? []).map((r) => ({
        patient: r.patient_name ?? "—",
        posted_at: r.posted_at ? fmt.date(r.posted_at) : "—",
        type: TYPE_LABEL[r.source_type] ?? r.source_type,
        description: r.description ?? "—",
        total_amount: fmt.currency(r.total_amount),
        remaining_balance: fmt.currency(r.remaining_balance),
      }));
    },
  },

  payments: {
    title: "Payments",
    description:
      "Recorded payments with allocated and remaining amounts over a date range.",
    roles: ["admin"],
    defaultParams: { from: thirtyDaysAgo(), to: today(), method: "" },
    fields: [
      { key: "from", label: "From", type: "date" },
      { key: "to", label: "To", type: "date" },
      {
        key: "method",
        label: "Method",
        type: "select",
        options: [
          { value: "", label: "All Methods" },
          { value: "cash", label: "Cash" },
          { value: "check", label: "Check" },
          { value: "credit card", label: "Credit Card" },
          { value: "debit card", label: "Debit Card" },
          { value: "other", label: "Other" },
        ],
      },
    ],
    columns: [
      { key: "client_name", label: "Client" },
      { key: "payment_date", label: "Payment Date" },
      { key: "method", label: "Method" },
      { key: "amount", label: "Amount" },
      { key: "allocated", label: "Allocated" },
      { key: "remaining", label: "Remaining" },
    ],
    apiCall: (p) =>
      reportsApi.getPaymentsReport({
        from: toStartOfDay(p.from),
        to: toEndOfDay(p.to),
        method: p.method || undefined,
      }),
    toRows: (data) => {
      const METHOD_LABEL = {
        cash: "Cash",
        check: "Check",
        "credit card": "Credit Card",
        "debit card": "Debit Card",
        other: "Other",
      };
      return (data.results ?? []).map((r) => ({
        client_name: r.client_name?.trim() || "—",
        payment_date: r.payment_date ? fmt.date(r.payment_date) : "—",
        method: METHOD_LABEL[r.payment_method] ?? r.payment_method ?? "—",
        amount: fmt.currency(r.amount),
        allocated: fmt.currency(r.allocated),
        remaining: fmt.currency(r.remaining),
      }));
    },
  },

  "audit-log": {
    title: "Audit Log",
    description:
      "Searchable, paginated history of every create, update, and delete action.",
    roles: ["admin"],
    isAuditLog: true,
    defaultParams: {
      resource: "",
      resource_id: "",
      changed_by: "",
      action: "",
      from: "",
      to: "",
    },
    fields: [
      { key: "from", label: "From", type: "date" },
      { key: "to", label: "To", type: "date" },
      {
        key: "resource",
        label: "Resource Type",
        type: "select",
        options: [
          { value: "", label: "All Resources" },
          ...RESOURCE_TYPES.map((r) => ({ value: r, label: r })),
        ],
      },
      {
        key: "action",
        label: "Action",
        type: "select",
        options: AUDIT_ACTIONS,
      },
      { key: "changed_by", label: "Changed By", type: "user_select" },
      {
        key: "resource_id",
        label: "Resource ID",
        type: "text",
        placeholder: "MongoDB ObjectId",
        helpText: "Paste a record's ID to see its full change history.",
      },
    ],
    columns: [
      { key: "resource", label: "Resource" },
      { key: "resource_id", label: "Resource ID" },
      { key: "action", label: "Action" },
      { key: "changed_by", label: "Changed By" },
      { key: "changed_at", label: "Changed At" },
    ],
    apiCall: (p) =>
      reportsApi.getAuditLog({
        resource: p.resource || undefined,
        resource_id: p.resource_id || undefined,
        changed_by: p.changed_by || undefined,
        action: p.action || undefined,
        from: toStartOfDay(p.from),
        to: toEndOfDay(p.to),
        page: p.page || 1,
        limit: 25,
      }),
  },
};

// ─── ACCESS CHECK ─────────────────────────────────────────────────────────────

const canAccess = (config, user) => {
  if (!user || !config) return false;
  return config.roles.some((r) => r === user.app_role || r === user.staff_role);
};

// ─── PARAM FORM ───────────────────────────────────────────────────────────────

const ParamForm = ({
  config,
  params,
  onChange,
  onRun,
  loading,
  locations,
  users,
  persons,
}) => {
  const personByUserId = new Map(persons.map((p) => [String(p.user_id), p]));

  const hasFields = config.fields.length > 0;

  return (
    <div className="card border-0 shadow-sm mb-4">
      {hasFields && (
        <div className="card-header bg-transparent fw-semibold">Parameters</div>
      )}
      <div className="card-body">
        <div className="row g-3">
          {config.fields.map((field) => (
            <div key={field.key} className="col-12 col-sm-6 col-md-4">
              <label className="form-label">{field.label}</label>

              {field.type === "date" && (
                <input
                  type="date"
                  className="form-control"
                  value={params[field.key] ?? ""}
                  onChange={(e) => onChange(field.key, e.target.value)}
                />
              )}

              {field.type === "number" && (
                <>
                  <input
                    type="number"
                    className="form-control"
                    min={field.min}
                    max={field.max}
                    value={params[field.key] ?? ""}
                    onChange={(e) => onChange(field.key, e.target.value)}
                  />
                  {field.helpText && (
                    <div className="form-text">{field.helpText}</div>
                  )}
                </>
              )}

              {field.type === "select" && (
                <select
                  className="form-select"
                  value={params[field.key] ?? ""}
                  onChange={(e) => onChange(field.key, e.target.value)}
                >
                  {field.options.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
              )}

              {field.type === "location_select" && (
                <select
                  className="form-select"
                  value={params[field.key] ?? ""}
                  onChange={(e) => onChange(field.key, e.target.value)}
                >
                  <option value="">All Locations</option>
                  {locations.map((loc) => (
                    <option key={loc._id} value={loc._id}>
                      {loc.name}
                    </option>
                  ))}
                </select>
              )}

              {field.type === "user_select" && (
                <select
                  className="form-select"
                  value={params[field.key] ?? ""}
                  onChange={(e) => onChange(field.key, e.target.value)}
                >
                  <option value="">Any User</option>
                  {users
                    .filter((u) => u.app_role !== "pet_owner")
                    .map((u) => {
                      const person = personByUserId.get(String(u._id));
                      return (
                        <option key={u._id} value={u._id}>
                          {person?.display_name ?? person?.full_name ?? u.email}
                        </option>
                      );
                    })}
                </select>
              )}

              {field.type === "text" && (
                <>
                  <input
                    type="text"
                    className="form-control font-monospace"
                    placeholder={field.placeholder ?? ""}
                    value={params[field.key] ?? ""}
                    onChange={(e) => onChange(field.key, e.target.value)}
                  />
                  {field.helpText && (
                    <div className="form-text">{field.helpText}</div>
                  )}
                </>
              )}
            </div>
          ))}
        </div>

        <div className="mt-3">
          <button
            className="btn btn-primary"
            onClick={onRun}
            disabled={loading}
          >
            {loading ? (
              <>
                <span
                  className="spinner-border spinner-border-sm me-2"
                  role="status"
                  aria-hidden="true"
                />
                Running…
              </>
            ) : (
              "Run Report"
            )}
          </button>
        </div>
      </div>
    </div>
  );
};

// ─── REPORT TABLE ─────────────────────────────────────────────────────────────

const ReportTable = ({ columns, rows, onExport }) => {
  if (rows.length === 0) {
    return (
      <div className="alert alert-secondary mb-0">
        No results found for the selected parameters.
      </div>
    );
  }

  return (
    <>
      <div className="d-flex justify-content-between align-items-center mb-2">
        <span className="text-muted small">
          {rows.length.toLocaleString()} row{rows.length !== 1 ? "s" : ""}
        </span>
        <button className="btn btn-outline-secondary btn-sm" onClick={onExport}>
          Export to CSV
        </button>
      </div>
      <div className="table-responsive">
        <table className="table table-hover table-sm align-middle mb-0">
          <thead className="table-light">
            <tr>
              {columns.map((col) => (
                <th key={col.key}>{col.label}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, i) => (
              <tr key={i}>
                {columns.map((col) => (
                  <td key={col.key}>{row[col.key] ?? "—"}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
};

// ─── AUDIT LOG ROW ─────────────────────────────────────────────────────────────

const AuditLogRow = ({ entry }) => {
  const [expanded, setExpanded] = useState(false);
  const hasChanges = entry.changes?.length > 0;

  return (
    <>
      <tr
        onClick={() => hasChanges && setExpanded((v) => !v)}
        style={hasChanges ? { cursor: "pointer" } : undefined}
      >
        <td>{entry.resource}</td>
        <td>
          <code
            className="small"
            style={{ fontSize: "0.7rem", userSelect: "all" }}
          >
            {String(entry.resource_id)}
          </code>
        </td>
        <td>{entry.action}</td>
        <td className="small">
          {entry._subject?.patient_name ??
            entry._subject?.client_name ??
            entry._subject?.label ??
            "—"}
        </td>
        <td className="small">
          {entry._changed_by_name ?? entry.changed_by?.email ?? "—"}
        </td>
        <td className="small text-muted">{fmt.datetime(entry.changed_at)}</td>
        <td className="text-center" style={{ width: 40 }}>
          {hasChanges && (
            <i
              className={`bi ${expanded ? "bi-chevron-up" : "bi-chevron-down"} text-muted`}
            />
          )}
        </td>
      </tr>

      {expanded && hasChanges && (
        <tr className="table-light">
          <td colSpan={7} className="py-2 ps-4">
            <table className="table table-sm table-bordered mb-0 bg-white small">
              <thead className="table-secondary">
                <tr>
                  <th>Field</th>
                  <th>Old Value</th>
                  <th>New Value</th>
                </tr>
              </thead>
              <tbody>
                {entry.changes.map((change, i) => (
                  <tr key={i}>
                    <td>
                      <code>{change.field}</code>
                    </td>
                    <td className="text-danger">
                      {change.old_value != null
                        ? String(change.old_value)
                        : "—"}
                    </td>
                    <td className="text-success">
                      {change.new_value != null
                        ? String(change.new_value)
                        : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </td>
        </tr>
      )}
    </>
  );
};

// ─── AUDIT LOG TABLE ─────────────────────────────────────────────────────────

const AUDIT_LIMIT = 25;

const AuditLogTable = ({ data, page, onPageChange, onExport }) => {
  const { results = [], total = 0, pages = 1 } = data;

  if (results.length === 0) {
    return (
      <div className="alert alert-secondary mb-0">
        No audit log entries found for the selected filters.
      </div>
    );
  }

  return (
    <>
      <div className="d-flex justify-content-between align-items-center mb-2">
        <span className="text-muted small">
          {total.toLocaleString()} entr{total !== 1 ? "ies" : "y"}
          {results.some((e) => e.changes?.length > 0) && (
            <span className="ms-2">— click a row to expand field changes</span>
          )}
        </span>
        <button className="btn btn-outline-secondary btn-sm" onClick={onExport}>
          Export Page to CSV
        </button>
      </div>

      <div className="table-responsive">
        <table className="table table-hover table-sm align-middle mb-0">
          <thead className="table-light">
            <tr>
              <th>Resource</th>
              <th>Resource ID</th>
              <th>Action</th>
              <th>Patient / Client</th>
              <th>Changed By</th>
              <th>Changed At</th>
              <th style={{ width: 40 }} />
            </tr>
          </thead>
          <tbody>
            {results.map((entry) => (
              <AuditLogRow key={entry._id} entry={entry} />
            ))}
          </tbody>
        </table>
      </div>

      <div className="mt-3">
        <Pagination
          page={page}
          totalPages={pages}
          totalItems={total}
          perPage={AUDIT_LIMIT}
          onPageChange={onPageChange}
        />
      </div>
    </>
  );
};

// ─── MAIN PAGE ────────────────────────────────────────────────────────────────

const ReportRunPage = () => {
  const { reportType } = useParams();
  const { user } = useAuth();

  const config = REPORT_CONFIG[reportType];

  const [params, setParams] = useState(() => config?.defaultParams ?? {});
  const [page, setPage] = useState(1);
  const [results, setResults] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [hasRun, setHasRun] = useState(false);

  const [locations, setLocations] = useState([]);
  const [users, setUsers] = useState([]);
  const [persons, setPersons] = useState([]);

  useEffect(() => {
    Promise.all([
      locationsApi.getAll({ is_active: true }).catch(() => ({ data: [] })),
      usersApi.getAll().catch(() => ({ data: [] })),
      personsApi.getAll().catch(() => ({ data: [] })),
    ]).then(([locRes, userRes, personRes]) => {
      setLocations(locRes.data ?? []);
      setUsers(userRes.data ?? []);
      setPersons(personRes.data ?? []);
    });
  }, []);

  const handleParamChange = useCallback((key, value) => {
    setParams((prev) => ({ ...prev, [key]: value }));
    setPage(1);
  }, []);

  const runReport = useCallback(
    async (pageNum = 1) => {
      if (!config) return;
      setLoading(true);
      setError(null);
      try {
        const callParams = config.isAuditLog
          ? { ...params, page: pageNum }
          : params;
        const res = await config.apiCall(callParams);
        setResults(res.data);
        setHasRun(true);
      } catch (err) {
        setError(
          err.response?.data?.message ??
            "Failed to run report. Please try again.",
        );
      } finally {
        setLoading(false);
      }
    },
    [config, params],
  );

  const handlePageChange = useCallback(
    (newPage) => {
      setPage(newPage);
      runReport(newPage);
    },
    [runReport],
  );

  const handleExport = useCallback(() => {
    if (!results || !config) return;

    const slug = reportType.replace(/[^a-z0-9-]/gi, "_");
    const filename = `${slug}_${new Date().toISOString().slice(0, 10)}`;

    if (config.isAuditLog) {
      const auditCols = [
        { key: "resource", label: "Resource" },
        { key: "resource_id", label: "Resource ID" },
        { key: "action", label: "Action" },
        { key: "subject", label: "Patient / Client" },
        { key: "changed_by", label: "Changed By" },
        { key: "changed_at", label: "Changed At" },
        { key: "changes", label: "Changes (JSON)" },
      ];
      const auditRows = (results.results ?? []).map((e) => ({
        resource: e.resource,
        resource_id: String(e.resource_id),
        action: e.action,
        subject:
          e._subject?.patient_name ??
          e._subject?.client_name ??
          e._subject?.label ??
          "",
        changed_by: e._changed_by_name ?? e.changed_by?.email ?? "",
        changed_at: e.changed_at ? new Date(e.changed_at).toISOString() : "",
        changes: JSON.stringify(e.changes ?? []),
      }));
      exportToCsv(auditCols, auditRows, filename);
      return;
    }

    exportToCsv(config.columns, config.toRows(results, { persons }), filename);
  }, [results, config, reportType]);

  // ── Guards ─────────────────────────────────────────────────────────────────
  if (!config) {
    return (
      <div>
        <nav aria-label="breadcrumb" className="mb-3">
          <ol className="breadcrumb">
            <li className="breadcrumb-item">
              <Link to="/admin/reports">Reports</Link>
            </li>
            <li className="breadcrumb-item active">Unknown</li>
          </ol>
        </nav>
        <div className="alert alert-danger">
          Report type <code>{reportType}</code> not found.
        </div>
      </div>
    );
  }

  if (!canAccess(config, user)) {
    return (
      <div>
        <nav aria-label="breadcrumb" className="mb-3">
          <ol className="breadcrumb">
            <li className="breadcrumb-item">
              <Link to="/admin/reports">Reports</Link>
            </li>
            <li className="breadcrumb-item active">{config.title}</li>
          </ol>
        </nav>
        <div className="alert alert-warning">
          You do not have permission to view this report.
        </div>
      </div>
    );
  }

  // ── Render ─────────────────────────────────────────────────────────────────
  const rows =
    hasRun && results && !config.isAuditLog
      ? config.toRows(results, { persons })
      : [];

  return (
    <div>
      <nav aria-label="breadcrumb" className="mb-3">
        <ol className="breadcrumb">
          <li className="breadcrumb-item">
            <Link to="/admin/reports">Reports</Link>
          </li>
          <li className="breadcrumb-item active">{config.title}</li>
        </ol>
      </nav>

      <h1 className="h3 mb-1">{config.title}</h1>
      <p className="text-muted small mb-4">{config.description}</p>

      <ParamForm
        config={config}
        params={params}
        onChange={handleParamChange}
        onRun={() => runReport(1)}
        loading={loading}
        locations={locations}
        users={users}
        persons={persons}
      />

      {error && <div className="alert alert-danger">{error}</div>}

      {hasRun && !loading && results && (
        <div className="card border-0 shadow-sm">
          <div className="card-header bg-transparent fw-semibold">Results</div>
          <div className="card-body">
            {config.isAuditLog ? (
              <AuditLogTable
                data={results}
                page={page}
                onPageChange={handlePageChange}
                onExport={handleExport}
              />
            ) : (
              <ReportTable
                columns={config.columns}
                rows={rows}
                onExport={handleExport}
              />
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default ReportRunPage;
