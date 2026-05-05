import { useNavigate } from "react-router-dom";
import { useAuth } from "../../../hooks/useAuth.js";

// ─── REPORT CATALOGUE ─────────────────────────────────────────────────────────
// roles: matched against app_role OR staff_role — same logic as requireRole middleware
const REPORT_CATEGORIES = [
  {
    category: "Clinical",
    cards: [
      {
        key: "appointments",
        title: "Appointments Report",
        description:
          "List of appointments within a date range, filterable by status, type, and location.",
        roles: ["admin", "veterinarian"],
      },
      {
        key: "patient-activity",
        title: "Patient Activity",
        description:
          "Patients seen over a date range with visit frequency and last visit date.",
        roles: ["admin", "veterinarian"],
      },
      {
        key: "top-diagnoses",
        title: "Top Diagnoses",
        description:
          "Most frequently recorded diagnoses over a date range, with ICD / VeNom codes.",
        roles: ["admin", "veterinarian"],
      },
    ],
  },
  {
    category: "Preventive Care",
    cards: [
      {
        key: "vaccinations-overdue",
        title: "Vaccinations Overdue",
        description: "Patients whose vaccinations are past their due date.",
        roles: ["admin", "veterinarian", "vet tech"],
      },
      {
        key: "vaccinations-upcoming",
        title: "Vaccinations Upcoming",
        description:
          "Patients with vaccinations due within a configurable look-ahead window.",
        roles: ["admin", "veterinarian", "vet tech"],
      },
      {
        key: "prescriptions-expired",
        title: "Prescriptions Expired",
        description: "Active prescriptions whose end date has passed.",
        roles: ["admin", "veterinarian", "vet tech"],
      },
      {
        key: "prescriptions-expiring-soon",
        title: "Prescriptions Expiring Soon",
        description:
          "Active prescriptions expiring within a configurable look-ahead window.",
        roles: ["admin", "veterinarian", "vet tech"],
      },
    ],
  },
  {
    category: "Items Rendered",
    cards: [
      {
        key: "vaccinations-rendered",
        title: "Vaccinations Rendered",
        description: "Vaccinations recorded, grouped by vaccine name.",
        roles: ["admin"],
      },
      {
        key: "prescriptions-rendered",
        title: "Prescriptions Rendered",
        description: "Prescriptions recorded, grouped by medication name.",
        roles: ["admin"],
      },
      {
        key: "lab-orders-rendered",
        title: "Lab Orders Rendered",
        description: "Lab orders recorded, grouped by test name.",
        roles: ["admin"],
      },
      {
        key: "services-rendered",
        title: "Services Rendered",
        description:
          "Service items rendered by name and quantity over a date range.",
        roles: ["admin"],
      },
    ],
  },
  {
    category: "Billing & Payments",
    cards: [
      {
        key: "unposted-charges",
        title: "Unposted Charges",
        description:
          "Billing items (services, vaccinations, prescriptions, lab orders) that have not yet been posted as charges.",
        roles: ["admin"],
      },
      {
        key: "outstanding-charges",
        title: "Outstanding Charges",
        description:
          "Posted charges with a remaining balance greater than zero.",
        roles: ["admin"],
      },
      {
        key: "payments",
        title: "Payments",
        description:
          "Recorded payments with allocated and remaining amounts over a date range.",
        roles: ["admin"],
      },
    ],
  },
  {
    category: "Administration",
    cards: [
      {
        key: "audit-log",
        title: "Audit Log",
        description:
          "Searchable, paginated history of every create, update, and delete action.",
        roles: ["admin"],
      },
    ],
  },
];

const canAccess = (card, user) => {
  if (!user) return false;
  return card.roles.some((r) => r === user.app_role || r === user.staff_role);
};

const ReportsPage = () => {
  const { user } = useAuth();
  const navigate = useNavigate();

  const visibleCategories = REPORT_CATEGORIES.map((cat) => ({
    ...cat,
    cards: cat.cards.filter((card) => canAccess(card, user)),
  })).filter((cat) => cat.cards.length > 0);

  return (
    <div>
      <div className="mb-4">
        <h1 className="h3 mb-0">Reports</h1>
        <p className="text-muted small mb-0">
          Select a report to set parameters and export results.
        </p>
      </div>

      {visibleCategories.length === 0 ? (
        <div className="alert alert-info">
          No reports are available for your role.
        </div>
      ) : (
        visibleCategories.map((cat) => (
          <div key={cat.category} className="mb-5">
            <h2 className="h5 fw-semibold mb-3 border-bottom pb-2">
              {cat.category}
            </h2>
            <div className="row row-cols-1 row-cols-md-2 row-cols-xl-3 g-4">
              {cat.cards.map((card) => (
                <div key={card.key} className="col">
                  <div className="card h-100 shadow-sm border-0">
                    <div className="card-body d-flex flex-column">
                      <h3 className="h6 mb-2 fw-semibold">{card.title}</h3>
                      <p className="text-muted small flex-grow-1 mb-3">
                        {card.description}
                      </p>
                      <button
                        className="btn btn-primary btn-sm align-self-start"
                        onClick={() => navigate(`/admin/reports/${card.key}`)}
                      >
                        Run Report
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))
      )}
    </div>
  );
};

export default ReportsPage;
