import { useState, useEffect } from "react";
import * as portalApi from "../../api/portal.js";
import PetSelector from "../../components/common/PetSelector.jsx";
import LoadingSpinner from "../../components/common/LoadingSpinner.jsx";
import ErrorAlert from "../../components/common/ErrorAlert.jsx";

const capitalize = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : "");

const formatDate = (d) =>
  d ? new Date(d).toLocaleDateString("en-US", { dateStyle: "medium" }) : "—";

const ActivePrescriptionsPage = () => {
  const [petId, setPetId] = useState(null);
  const [prescriptions, setPrescriptions] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    document.title = "Prescriptions — OpenVetra";
  }, []);

  useEffect(() => {
    if (!petId) return;
    let cancelled = false;
    setLoading(true);
    setError(null);

    portalApi
      .getPrescriptions(petId)
      .then((res) => {
        if (!cancelled) setPrescriptions(res.data ?? []);
      })
      .catch(() => {
        if (!cancelled)
          setError("Failed to load prescriptions. Please try again.");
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
      <h1 className="h3 mb-4">Active Prescriptions</h1>

      <PetSelector selectedPetId={petId} onPetChange={setPetId} />

      {loading && <LoadingSpinner message="Loading prescriptions…" />}
      {error && <ErrorAlert error={error} />}

      {!loading &&
        !error &&
        petId &&
        (prescriptions.length === 0 ? (
          <p className="text-muted">No active prescriptions for this pet.</p>
        ) : (
          <div className="table-responsive">
            <table className="table table-hover align-middle">
              <thead className="table-light">
                <tr>
                  <th scope="col">Medication</th>
                  <th scope="col">Dosage</th>
                  <th scope="col">Frequency</th>
                  <th scope="col">Route</th>
                  <th scope="col">Qty</th>
                  <th scope="col">Refills</th>
                  <th scope="col">Start</th>
                  <th scope="col">End</th>
                  <th scope="col">Prescribed By</th>
                </tr>
              </thead>
              <tbody>
                {prescriptions.map((rx) => (
                  <tr key={rx._id}>
                    <td className="fw-semibold">{rx.medication_name}</td>
                    <td>{rx.dosage}</td>
                    <td>{rx.frequency}</td>
                    <td>{capitalize(rx.route ?? "")}</td>
                    <td>{rx.quantity}</td>
                    <td>{rx.refills ?? 0}</td>
                    <td>{formatDate(rx.start_date)}</td>
                    <td>{formatDate(rx.end_date)}</td>
                    <td>
                      {rx.prescribed_by?.email ?? (
                        <span className="text-muted">—</span>
                      )}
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

export default ActivePrescriptionsPage;
