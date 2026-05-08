import { useState, useEffect } from "react";
import * as portalApi from "../../api/portal.js";
import PetSelector from "../../components/common/PetSelector.jsx";
import LoadingSpinner from "../../components/common/LoadingSpinner.jsx";
import ErrorAlert from "../../components/common/ErrorAlert.jsx";

const fmt = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
});

const formatDate = (d) =>
  d ? new Date(d).toLocaleDateString("en-US", { dateStyle: "medium" }) : "—";

const ServicesPage = () => {
  const [petId, setPetId] = useState(null);
  const [services, setServices] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    document.title = "Services — OpenVetra";
  }, []);

  useEffect(() => {
    if (!petId) return;
    let cancelled = false;
    setLoading(true);
    setError(null);

    portalApi
      .getServiceItems(petId)
      .then((res) => {
        if (!cancelled) setServices(res.data ?? []);
      })
      .catch(() => {
        if (!cancelled) setError("Failed to load services. Please try again.");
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
      <h1 className="h3 mb-4">Services</h1>

      <PetSelector selectedPetId={petId} onPetChange={setPetId} />

      {loading && <LoadingSpinner message="Loading services…" />}
      {error && <ErrorAlert error={error} />}

      {!loading &&
        !error &&
        petId &&
        (services.length === 0 ? (
          <p className="text-muted">No services on record for this pet.</p>
        ) : (
          <div className="table-responsive">
            <table className="table table-hover align-middle">
              <thead className="table-light">
                <tr>
                  <th scope="col">Service</th>
                  <th scope="col">Date</th>
                  <th scope="col">Qty</th>
                  <th scope="col">Unit Price</th>
                  <th scope="col">Total</th>
                  <th scope="col">Billed</th>
                  <th scope="col">Notes</th>
                </tr>
              </thead>
              <tbody>
                {services.map((svc) => (
                  <tr key={svc._id}>
                    <td className="fw-semibold">{svc.service_name}</td>
                    <td>{formatDate(svc.createdAt)}</td>
                    <td>{svc.quantity}</td>
                    <td>{fmt.format(svc.unit_price ?? 0)}</td>
                    <td>{fmt.format(svc.total_amount ?? 0)}</td>
                    <td>
                      {svc.is_posted ? (
                        <span className="badge bg-success">Billed</span>
                      ) : (
                        <span className="badge bg-secondary">Pending</span>
                      )}
                    </td>
                    <td>
                      {svc.notes ?? <span className="text-muted">—</span>}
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

export default ServicesPage;
