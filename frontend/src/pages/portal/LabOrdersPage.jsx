import { useState, useEffect } from "react";
import * as portalApi from "../../api/portal.js";
import PetSelector from "../../components/common/PetSelector.jsx";
import LoadingSpinner from "../../components/common/LoadingSpinner.jsx";
import ErrorAlert from "../../components/common/ErrorAlert.jsx";

const formatDate = (d) =>
  d ? new Date(d).toLocaleDateString("en-US", { dateStyle: "medium" }) : "—";

const STATUS_BADGE = {
  pending: { cls: "bg-secondary", label: "Pending" },
  final: { cls: "bg-success", label: "Final" },
  corrected: { cls: "bg-info text-dark", label: "Corrected" },
};

const LabOrdersPage = () => {
  const [petId, setPetId] = useState(null);
  const [labOrders, setLabOrders] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    document.title = "Lab Orders — OpenVetra";
  }, []);

  useEffect(() => {
    if (!petId) return;
    let cancelled = false;
    setLoading(true);
    setError(null);

    portalApi
      .getLabOrders(petId)
      .then((res) => {
        if (!cancelled) setLabOrders(res.data ?? []);
      })
      .catch(() => {
        if (!cancelled)
          setError("Failed to load lab orders. Please try again.");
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
      <h1 className="h3 mb-4">Lab Orders</h1>

      <PetSelector selectedPetId={petId} onPetChange={setPetId} />

      {loading && <LoadingSpinner message="Loading lab orders…" />}
      {error && <ErrorAlert error={error} />}

      {!loading &&
        !error &&
        petId &&
        (labOrders.length === 0 ? (
          <p className="text-muted">No lab orders on record for this pet.</p>
        ) : (
          <div className="table-responsive">
            <table className="table table-hover align-middle">
              <thead className="table-light">
                <tr>
                  <th scope="col">Test</th>
                  <th scope="col">Status</th>
                  <th scope="col">Collected</th>
                  <th scope="col">Resulted</th>
                  <th scope="col">Result</th>
                  <th scope="col">Reference Range</th>
                  <th scope="col">Notes</th>
                </tr>
              </thead>
              <tbody>
                {labOrders.map((order) => {
                  const badge = STATUS_BADGE[order.status] ?? {
                    cls: "bg-secondary",
                    label: order.status,
                  };
                  return (
                    <tr key={order._id}>
                      <td className="fw-semibold">{order.test_name}</td>
                      <td>
                        <span className={`badge ${badge.cls}`}>
                          {badge.label}
                        </span>
                      </td>
                      <td>{formatDate(order.collected_at)}</td>
                      <td>{formatDate(order.resulted_at)}</td>
                      <td>
                        {order.result_value ? (
                          <span>
                            {order.result_value}
                            {order.unit ? ` ${order.unit}` : ""}
                          </span>
                        ) : (
                          <span className="text-muted">—</span>
                        )}
                      </td>
                      <td>
                        {order.reference_range ?? (
                          <span className="text-muted">—</span>
                        )}
                      </td>
                      <td>
                        {order.notes ?? <span className="text-muted">—</span>}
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

export default LabOrdersPage;
