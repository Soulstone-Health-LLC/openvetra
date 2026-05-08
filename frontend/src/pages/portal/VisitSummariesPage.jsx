import { useState, useEffect } from "react";
import * as portalApi from "../../api/portal.js";
import PetSelector from "../../components/common/PetSelector.jsx";
import LoadingSpinner from "../../components/common/LoadingSpinner.jsx";
import ErrorAlert from "../../components/common/ErrorAlert.jsx";

const formatDate = (d) =>
  d ? new Date(d).toLocaleDateString("en-US", { dateStyle: "medium" }) : "—";

const TRUNCATE_LENGTH = 150;

const AssessmentCell = ({ text }) => {
  const [expanded, setExpanded] = useState(false);
  if (!text) return <span className="text-muted">—</span>;
  if (text.length <= TRUNCATE_LENGTH) return <span>{text}</span>;

  return (
    <span>
      {expanded ? text : `${text.slice(0, TRUNCATE_LENGTH)}…`}{" "}
      <button
        type="button"
        className="btn btn-link btn-sm p-0 align-baseline"
        onClick={() => setExpanded((v) => !v)}
        aria-expanded={expanded}
      >
        {expanded ? "Show less" : "Show more"}
      </button>
    </span>
  );
};

const VisitSummariesPage = () => {
  const [petId, setPetId] = useState(null);
  const [visits, setVisits] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    document.title = "Visit Summaries — OpenVetra";
  }, []);

  useEffect(() => {
    if (!petId) return;
    let cancelled = false;
    setLoading(true);
    setError(null);

    portalApi
      .getVisits(petId)
      .then((res) => {
        if (!cancelled) setVisits(res.data ?? []);
      })
      .catch(() => {
        if (!cancelled)
          setError("Failed to load visit summaries. Please try again.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [petId]);

  return (
    <div>
      <h1 className="h3 mb-4">Visit Summaries</h1>

      <PetSelector selectedPetId={petId} onPetChange={setPetId} />

      {loading && <LoadingSpinner message="Loading visit summaries…" />}
      {error && <ErrorAlert error={error} />}

      {!loading &&
        !error &&
        petId &&
        (visits.length === 0 ? (
          <p className="text-muted">
            No completed visits on record for this pet.
          </p>
        ) : (
          <div className="table-responsive">
            <table className="table table-hover align-middle">
              <thead className="table-light">
                <tr>
                  <th scope="col">Visit Date</th>
                  <th scope="col">Chief Complaint</th>
                  <th scope="col">Weight (kg)</th>
                  <th scope="col">Temp (°C)</th>
                  <th scope="col">Assessment</th>
                </tr>
              </thead>
              <tbody>
                {visits.map((visit) => (
                  <tr key={visit._id}>
                    <td>{formatDate(visit.visit_date)}</td>
                    <td>
                      {visit.chief_complaint ?? (
                        <span className="text-muted">—</span>
                      )}
                    </td>
                    <td>
                      {visit.weight_kg != null ? (
                        visit.weight_kg
                      ) : (
                        <span className="text-muted">—</span>
                      )}
                    </td>
                    <td>
                      {visit.temperature_c != null ? (
                        visit.temperature_c
                      ) : (
                        <span className="text-muted">—</span>
                      )}
                    </td>
                    <td>
                      <AssessmentCell text={visit.assessment} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ))}
    </div>
  );
};

export default VisitSummariesPage;
