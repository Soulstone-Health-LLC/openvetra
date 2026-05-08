import { useState, useEffect } from "react";
import * as portalApi from "../../api/portal.js";
import PetSelector from "../../components/common/PetSelector.jsx";
import LoadingSpinner from "../../components/common/LoadingSpinner.jsx";
import ErrorAlert from "../../components/common/ErrorAlert.jsx";

const capitalize = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : "");

const STATUS_BADGE = {
  scheduled: "bg-secondary",
  confirmed: "bg-info text-dark",
  "checked-in": "bg-primary",
  "in-progress": "bg-warning text-dark",
  completed: "bg-success",
  cancelled: "bg-danger",
  "no-show": "bg-dark",
};

const AppointmentHistoryPage = () => {
  const [petId, setPetId] = useState(null);
  const [appointments, setAppointments] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    document.title = "Appointments — OpenVetra";
  }, []);

  useEffect(() => {
    if (!petId) return;
    let cancelled = false;
    setLoading(true);
    setError(null);

    portalApi
      .getAppointments(petId)
      .then((res) => {
        if (!cancelled) setAppointments(res.data ?? []);
      })
      .catch(() => {
        if (!cancelled)
          setError("Failed to load appointments. Please try again.");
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
      <h1 className="h3 mb-4">Appointments</h1>

      <PetSelector selectedPetId={petId} onPetChange={setPetId} />

      {loading && <LoadingSpinner message="Loading appointments…" />}
      {error && <ErrorAlert error={error} />}

      {!loading &&
        !error &&
        petId &&
        (appointments.length === 0 ? (
          <p className="text-muted">No appointments on record for this pet.</p>
        ) : (
          <div className="table-responsive">
            <table className="table table-hover align-middle">
              <thead className="table-light">
                <tr>
                  <th scope="col">Date &amp; Time</th>
                  <th scope="col">Type</th>
                  <th scope="col">Status</th>
                  <th scope="col">Location</th>
                  <th scope="col">Provider</th>
                </tr>
              </thead>
              <tbody>
                {appointments.map((appt) => {
                  const loc = appt.location_id;
                  return (
                    <tr key={appt._id}>
                      <td>
                        {new Date(appt.scheduled_at).toLocaleString("en-US", {
                          dateStyle: "medium",
                          timeStyle: "short",
                        })}
                      </td>
                      <td>{capitalize(appt.appointment_type ?? "")}</td>
                      <td>
                        <span
                          className={`badge ${
                            STATUS_BADGE[appt.status] ?? "bg-secondary"
                          }`}
                        >
                          {capitalize(appt.status ?? "")}
                        </span>
                      </td>
                      <td>
                        {loc ? (
                          <span>
                            {loc.name}
                            {loc.city ? `, ${loc.city}` : ""}
                          </span>
                        ) : (
                          <span className="text-muted">—</span>
                        )}
                      </td>
                      <td>
                        {appt.provider_id?.email ?? (
                          <span className="text-muted">—</span>
                        )}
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

export default AppointmentHistoryPage;
