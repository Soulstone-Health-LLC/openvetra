/**
 * Maps domain status strings to Bootstrap badge colours.
 *
 * Props:
 *   status – the status string from the API
 *   type   – hint for disambiguation:
 *            'appointment' | 'visit' | 'prescription' | 'diagnosis' | 'lab' | 'payment' | 'user' | 'location'
 */
const STATUS_MAP = {
  // Appointments
  scheduled: "secondary",
  confirmed: "primary",
  "checked in": "info",
  "in progress": "warning",
  completed: "success",
  cancelled: "danger",
  "no show": "dark",

  // Visits
  open: "warning",
  // completed – already mapped

  // Prescriptions / diagnoses / lab results
  active: "success",
  inactive: "secondary",
  discontinued: "danger",
  pending: "warning",
  final: "success",
  preliminary: "info",
  amended: "primary",
  "in error": "danger",

  // Payments
  applied: "success",
  voided: "danger",

  // Users / Locations (active/inactive – already mapped)
};

const StatusBadge = ({ status }) => {
  const colour = STATUS_MAP[status?.toLowerCase()] ?? "secondary";
  return (
    <span
      className={`badge text-bg-${colour} text-capitalize`}
      aria-label={`Status: ${status}`}
    >
      {status}
    </span>
  );
};

export default StatusBadge;
