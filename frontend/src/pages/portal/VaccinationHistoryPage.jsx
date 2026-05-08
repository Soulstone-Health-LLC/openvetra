import { useState, useEffect } from "react";
import * as portalApi from "../../api/portal.js";
import PetSelector from "../../components/common/PetSelector.jsx";
import LoadingSpinner from "../../components/common/LoadingSpinner.jsx";
import ErrorAlert from "../../components/common/ErrorAlert.jsx";

const formatDate = (d) =>
  d ? new Date(d).toLocaleDateString("en-US", { dateStyle: "medium" }) : null;

const today = new Date();

const VaccinationHistoryPage = () => {
  const [petId, setPetId] = useState(null);
  const [vaccinations, setVaccinations] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    document.title = "Vaccinations — OpenVetra";
  }, []);

  useEffect(() => {
    if (!petId) return;
    let cancelled = false;
    setLoading(true);
    setError(null);

    portalApi
      .getVaccinations(petId)
      .then((res) => {
        if (!cancelled) setVaccinations(res.data ?? []);
      })
      .catch(() => {
        if (!cancelled)
          setError("Failed to load vaccinations. Please try again.");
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
      <h1 className="h3 mb-4">Vaccination History</h1>

      <PetSelector selectedPetId={petId} onPetChange={setPetId} />

      {loading && <LoadingSpinner message="Loading vaccinations…" />}
      {error && <ErrorAlert error={error} />}

      {!loading &&
        !error &&
        petId &&
        (vaccinations.length === 0 ? (
          <p className="text-muted">No vaccination records for this pet.</p>
        ) : (
          <div className="table-responsive">
            <table className="table table-hover align-middle">
              <thead className="table-light">
                <tr>
                  <th scope="col">Vaccine</th>
                  <th scope="col">Administered</th>
                  <th scope="col">Due Date</th>
                  <th scope="col">Lot #</th>
                  <th scope="col">Status</th>
                </tr>
              </thead>
              <tbody>
                {vaccinations.map((vax) => {
                  const overdue =
                    vax.due_date && new Date(vax.due_date) < today;
                  return (
                    <tr
                      key={vax._id}
                      className={overdue ? "table-warning" : ""}
                    >
                      <td>{vax.vaccine_name}</td>
                      <td>{formatDate(vax.administered_at)}</td>
                      <td>
                        {vax.due_date ? (
                          <span>
                            {formatDate(vax.due_date)}
                            {overdue && (
                              <>
                                {" "}
                                <span
                                  className="badge bg-warning text-dark ms-1"
                                  aria-label="Overdue"
                                >
                                  Overdue
                                </span>
                              </>
                            )}
                          </span>
                        ) : (
                          <span className="text-muted">—</span>
                        )}
                      </td>
                      <td>
                        {vax.lot_number ?? (
                          <span className="text-muted">—</span>
                        )}
                      </td>
                      <td>
                        <span
                          className={`badge ${
                            vax.status === "in error"
                              ? "bg-danger"
                              : "bg-success"
                          }`}
                        >
                          {vax.status === "in error" ? "In Error" : "Recorded"}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ))}
    </div>
  );
};

export default VaccinationHistoryPage;
