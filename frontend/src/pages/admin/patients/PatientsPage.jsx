import { useState, useEffect, useCallback, useRef } from "react";
import { Link } from "react-router-dom";
import * as patientsApi from "../../../api/patients.js";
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
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [locationMap, setLocationMap] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [search, setSearch] = useState("");
  const [speciesFilter, setSpeciesFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("active");
  const [page, setPage] = useState(1);

  // Debounce search input so we don't fire on every keystroke
  const searchDebounceRef = useRef(null);

  // Load locations once (small reference table)
  useEffect(() => {
    locationsApi.getAll().then((res) => {
      const lMap = {};
      (res.data ?? []).forEach((l) => {
        lMap[l._id] = l;
      });
      setLocationMap(lMap);
    });
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await patientsApi.getAll({
        page,
        limit: PAGE_SIZE,
        search: search.trim() || undefined,
        species: speciesFilter || undefined,
        status: statusFilter,
      });
      const { data, total: t, pages } = res.data;
      setPatients(data ?? []);
      setTotal(t ?? 0);
      setTotalPages(pages ?? 1);
    } catch {
      setError("Failed to load patients.");
    } finally {
      setLoading(false);
    }
  }, [page, search, speciesFilter, statusFilter]);

  useEffect(() => {
    load();
  }, [load]);

  const handleSearchChange = (e) => {
    const val = e.target.value;
    setSearch(val);
    clearTimeout(searchDebounceRef.current);
    searchDebounceRef.current = setTimeout(() => setPage(1), 300);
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
                    {patients.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="text-center py-4">
                          No patients found.
                        </td>
                      </tr>
                    ) : (
                      patients.map((p) => {
                        const primaryClient = p.primaryClient;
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
                                <span className="badge bg-secondary">
                                  Deceased
                                </span>
                              ) : p.is_active !== false ? (
                                <span className="badge bg-success">Active</span>
                              ) : (
                                <span className="badge bg-secondary">
                                  Inactive
                                </span>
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
                  totalItems={total}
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
