import { useState, useEffect, useMemo } from "react";
import { Link } from "react-router-dom";
import * as patientsApi from "../../../api/patients.js";
import * as clientsApi from "../../../api/clients.js";
import * as locationsApi from "../../../api/locations.js";
import Pagination from "../../../components/common/Pagination.jsx";

// ─── constants ────────────────────────────────────────────────────────────────

const SPECIES_OPTIONS = [
  "canine",
  "feline",
  "avian",
  "exotic",
  "equine",
  "other",
];
const PAGE_SIZE = 25;

// ─── helpers ──────────────────────────────────────────────────────────────────

const capitalize = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : "");

// ─── main page ────────────────────────────────────────────────────────────────

const PatientsPage = () => {
  const [patients, setPatients] = useState([]);
  const [clientMap, setClientMap] = useState({});
  const [locationMap, setLocationMap] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [search, setSearch] = useState("");
  const [speciesFilter, setSpeciesFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("active");
  const [page, setPage] = useState(1);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const [pRes, cRes, lRes] = await Promise.all([
          patientsApi.getAll(),
          clientsApi.getAll(),
          locationsApi.getAll(),
        ]);
        if (cancelled) return;

        const cMap = {};
        (cRes.data ?? []).forEach((c) => {
          cMap[c._id] = c;
        });
        const lMap = {};
        (lRes.data ?? []).forEach((l) => {
          lMap[l._id] = l;
        });

        setPatients(pRes.data ?? []);
        setClientMap(cMap);
        setLocationMap(lMap);
      } catch {
        if (!cancelled) setError("Failed to load patients.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    load();
    return () => {
      cancelled = true;
    };
  }, []);

  // ── filtering ──────────────────────────────────────────────────────────────

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return patients.filter((p) => {
      if (statusFilter === "active" && (p.is_active === false || p.is_deceased)) return false;
      if (statusFilter === "inactive" && (p.is_active !== false || p.is_deceased)) return false;
      if (statusFilter === "deceased" && !p.is_deceased) return false;
      if (speciesFilter && p.species !== speciesFilter) return false;
      if (q) {
        const primary = clientMap[p.primary_client_id];
        const primaryName = primary
          ? `${primary.first_name} ${primary.last_name}`.toLowerCase()
          : "";
        const additionalNames = (p.additional_client_ids ?? [])
          .map((cid) => {
            const c = clientMap[cid];
            return c ? `${c.first_name} ${c.last_name}`.toLowerCase() : "";
          })
          .join(" ");
        const nameMatch = (p.name ?? "").toLowerCase().includes(q);
        const breedMatch = (p.breed ?? "").toLowerCase().includes(q);
        const clientMatch =
          primaryName.includes(q) || additionalNames.includes(q);
        if (!nameMatch && !breedMatch && !clientMatch) return false;
      }
      return true;
    });
  }, [patients, clientMap, search, speciesFilter, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const paginated = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const handleSearchChange = (e) => {
    setSearch(e.target.value);
    setPage(1);
  };
  const handleSpeciesChange = (e) => {
    setSpeciesFilter(e.target.value);
    setPage(1);
  };
  const handleStatusChange = (e) => {
    setStatusFilter(e.target.value);
    setPage(1);
  };

  return (
    <div>
      {/* ── page header ───────────────────────────────────────── */}
      <div className="d-flex align-items-center justify-content-between mb-4 gap-2 flex-wrap">
        <h1 className="h3 mb-0">Patients</h1>
        <Link to="/admin/patients/new" className="btn btn-primary">
          <i className="bi bi-plus-lg me-1" aria-hidden="true" />
          Add Patient
        </Link>
      </div>

      {/* ── filters ───────────────────────────────────────────── */}
      <div className="card mb-4">
        <div className="card-body">
          <div className="row g-2 align-items-end">
            <div className="col-sm-6 col-md-4">
              <label htmlFor="patient-search" className="form-label">
                Search
              </label>
              <div className="input-group">
                <span className="input-group-text">
                  <i className="bi bi-search" aria-hidden="true" />
                </span>
                <input
                  id="patient-search"
                  type="search"
                  className="form-control"
                  placeholder="Name, breed, or client…"
                  value={search}
                  onChange={handleSearchChange}
                />
              </div>
            </div>
            <div className="col-sm-3 col-md-2">
              <label htmlFor="species-filter" className="form-label">
                Species
              </label>
              <select
                id="species-filter"
                className="form-select"
                value={speciesFilter}
                onChange={handleSpeciesChange}
              >
                <option value="">All</option>
                {SPECIES_OPTIONS.map((s) => (
                  <option key={s} value={s}>
                    {capitalize(s)}
                  </option>
                ))}
              </select>
            </div>
            <div className="col-sm-3 col-md-2">
              <label htmlFor="status-filter" className="form-label">
                Status
              </label>
              <select
                id="status-filter"
                className="form-select"
                value={statusFilter}
                onChange={handleStatusChange}
              >
                <option value="all">All</option>
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
                <option value="deceased">Deceased</option>
              </select>
            </div>
          </div>
        </div>
      </div>

      {/* ── error ─────────────────────────────────────────────── */}
      {error && (
        <div className="alert alert-danger" role="alert">
          <i
            className="bi bi-exclamation-triangle-fill me-2"
            aria-hidden="true"
          />
          {error}
        </div>
      )}

      {/* ── patient list ──────────────────────────────────────── */}
      <div className="card">
        <div className="card-body p-0">
          {loading ? (
            <div className="p-4 text-center">
              <div className="spinner-border" role="status">
                <span className="visually-hidden">Loading</span>
              </div>
            </div>
          ) : (
            <>
              <div className="table-responsive">
                <table className="table table-hover mb-0" aria-label="Patients">
                  <thead>
                    <tr>
                      <th scope="col">Name</th>
                      <th scope="col">Species</th>
                      <th scope="col">Breed</th>
                      <th scope="col">Client</th>
                      <th scope="col">Location</th>
                      <th scope="col">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {paginated.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="text-center py-4">
                          No patients found.
                        </td>
                      </tr>
                    ) : (
                      paginated.map((p) => {
                        const primaryClient = clientMap[p.primary_client_id];
                        const additionalCount = (p.additional_client_ids ?? [])
                          .length;
                        const location = locationMap[p.location_id];
                        return (
                          <tr key={p._id}>
                            <td>
                              <Link
                                to={`/admin/patients/${p._id}`}
                                className="btn-link fw-semibold"
                              >
                                {p.name}
                              </Link>
                            </td>
                            <td>{capitalize(p.species)}</td>
                            <td>{p.breed ?? "—"}</td>
                            <td>
                              {primaryClient ? (
                                <>
                                  <Link
                                    to={`/admin/clients/${primaryClient._id}`}
                                    className="btn-link"
                                  >
                                    {primaryClient.first_name}{" "}
                                    {primaryClient.last_name}
                                  </Link>
                                  {additionalCount > 0 && (
                                    <span className="text-muted ms-1">
                                      +{additionalCount} more
                                    </span>
                                  )}
                                </>
                              ) : (
                                "—"
                              )}
                            </td>
                            <td>{location?.name ?? "—"}</td>
                            <td>
                              {p.is_deceased ? (
                                <span className="badge bg-secondary">Deceased</span>
                              ) : p.is_active !== false ? (
                                <span className="badge bg-success">Active</span>
                              ) : (
                                <span className="badge bg-secondary">Inactive</span>
                              )}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>

              {/* ── pagination ──────────────────────────────────── */}
              <div className="px-3 py-2 border-top">
                <Pagination
                  page={page}
                  totalPages={totalPages}
                  onPageChange={setPage}
                  totalItems={filtered.length}
                  perPage={PAGE_SIZE}
                />
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export default PatientsPage;
