import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import * as portalApi from "../../api/portal.js";
import LoadingSpinner from "../../components/common/LoadingSpinner.jsx";
import ErrorAlert from "../../components/common/ErrorAlert.jsx";

const capitalize = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : "");

const formatDate = (d) =>
  d ? new Date(d).toLocaleDateString("en-US", { dateStyle: "medium" }) : null;

const MyPetsPage = () => {
  const [pets, setPets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [noAccount, setNoAccount] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);

    portalApi
      .getPatients()
      .then((res) => {
        if (cancelled) return;
        setPets(res.data ?? []);
      })
      .catch((err) => {
        if (cancelled) return;
        if (err?.response?.status === 403) {
          setNoAccount(true);
        } else {
          setError("Failed to load your pets. Please try again.");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    document.title = "My Pets — OpenVetra";
  }, []);

  if (loading) return <LoadingSpinner message="Loading your pets…" />;

  if (noAccount) {
    return (
      <div role="alert" className="alert alert-info">
        <i className="bi bi-info-circle me-2" aria-hidden="true" />
        Your account is not linked to any pets. Please contact the clinic to set
        up your portal access.
      </div>
    );
  }

  if (error) return <ErrorAlert error={error} />;

  return (
    <div>
      <h1 className="h3 mb-4">My Pets</h1>

      {pets.length === 0 ? (
        <p className="text-muted">
          No pets on record. Please contact the clinic.
        </p>
      ) : (
        <ul className="row g-3 list-unstyled" role="list">
          {pets.map((pet) => (
            <li key={pet._id} className="col-12 col-sm-6 col-lg-4">
              <div className="card h-100">
                <div className="card-body">
                  <div className="d-flex justify-content-between align-items-start mb-1">
                    <h2 className="h5 card-title mb-0">{pet.name}</h2>
                    {pet.is_deceased && (
                      <span className="small text-muted fst-italic">
                        Deceased
                      </span>
                    )}
                  </div>

                  <p className="text-muted small mb-2">
                    {capitalize(pet.species)}
                    {pet.breed ? ` — ${pet.breed}` : ""}
                  </p>

                  <ul className="list-unstyled small mb-0">
                    {pet.sex && (
                      <li>
                        <span className="fw-semibold">Sex: </span>
                        {capitalize(pet.sex)}
                        {pet.is_altered ? " (altered)" : ""}
                      </li>
                    )}
                    {pet.date_of_birth ? (
                      <li>
                        <span className="fw-semibold">DOB: </span>
                        {formatDate(pet.date_of_birth)}
                      </li>
                    ) : pet.approximate_age ? (
                      <li>
                        <span className="fw-semibold">Age: </span>
                        {pet.approximate_age}
                      </li>
                    ) : null}
                    {pet.color && (
                      <li>
                        <span className="fw-semibold">Color: </span>
                        {pet.color}
                      </li>
                    )}
                    {pet.microchip_number && (
                      <li>
                        <span className="fw-semibold">Microchip: </span>
                        {pet.microchip_number}
                      </li>
                    )}
                  </ul>
                </div>

                <div className="card-footer bg-transparent">
                  <Link
                    to={`/portal/pets/${pet._id}`}
                    className="btn btn-outline-primary btn-sm w-100"
                  >
                    View Details
                    <span className="visually-hidden"> for {pet.name}</span>
                  </Link>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

export default MyPetsPage;
