import { useState, useEffect, useId } from "react";
import * as portalApi from "../../api/portal.js";
import LoadingSpinner from "./LoadingSpinner.jsx";
import ErrorAlert from "./ErrorAlert.jsx";

/**
 * PetSelector — Bootstrap select for choosing a pet in portal list pages.
 *
 * Props:
 *   selectedPetId  – controlled value (string | null)
 *   onPetChange    – called with petId (string) whenever selection changes
 *   pets           – optional pre-fetched array; skips internal fetch when provided
 */
const PetSelector = ({ selectedPetId, onPetChange, pets: petsProp }) => {
  const selectId = useId();
  const [pets, setPets] = useState(petsProp ?? null);
  const [loading, setLoading] = useState(!petsProp);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (petsProp) {
      setPets(petsProp);
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setError(null);

    portalApi
      .getPatients()
      .then((res) => {
        if (cancelled) return;
        const data = res.data ?? [];
        setPets(data);
        // Auto-select the first pet
        if (data.length > 0 && !selectedPetId) {
          onPetChange(data[0]._id);
        }
      })
      .catch(() => {
        if (!cancelled) setError("Failed to load your pets.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (loading) return <LoadingSpinner message="Loading pets…" />;
  if (error) return <ErrorAlert error={error} />;
  if (!pets || pets.length === 0) {
    return (
      <p className="text-muted">
        No pets found. Please contact the clinic to link your account.
      </p>
    );
  }

  const capitalize = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : "");

  return (
    <div className="mb-4" style={{ maxWidth: 320 }}>
      <label htmlFor={selectId} className="form-label fw-semibold">
        Select pet
      </label>
      <select
        id={selectId}
        className="form-select"
        value={selectedPetId ?? ""}
        onChange={(e) => onPetChange(e.target.value)}
      >
        {pets.map((pet) => (
          <option key={pet._id} value={pet._id}>
            {pet.name} ({capitalize(pet.species)})
          </option>
        ))}
      </select>
    </div>
  );
};

export default PetSelector;
