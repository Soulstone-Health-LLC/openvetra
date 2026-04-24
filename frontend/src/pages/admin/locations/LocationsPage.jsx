import { useState, useEffect, useMemo } from "react";
import { Link } from "react-router-dom";
import { toast } from "react-toastify";
import * as locationsApi from "../../../api/locations.js";
import ActionMenu from "../../../components/common/ActionMenu.jsx";
import ConfirmModal from "../../../components/common/ConfirmModal.jsx";
import Pagination from "../../../components/common/Pagination.jsx";
import { formatPhone } from "../../../utils/formatters.js";

// ─── constants ────────────────────────────────────────────────────────────────

const PAGE_SIZE = 25;

// ─── main page ────────────────────────────────────────────────────────────────

const LocationsPage = () => {
  const [locations, setLocations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("active");
  const [page, setPage] = useState(1);
  const [actioning, setActioning] = useState(false);
  const [confirm, setConfirm] = useState(null);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const res = await locationsApi.getAll();
        if (!cancelled) setLocations(res.data ?? []);
      } catch {
        if (!cancelled) setError("Failed to load locations.");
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
    return locations.filter((l) => {
      if (statusFilter === "active" && l.is_active === false) return false;
      if (statusFilter === "inactive" && l.is_active !== false) return false;
      if (q) {
        const name = (l.name ?? "").toLowerCase();
        const city = (l.city ?? "").toLowerCase();
        const state = (l.state ?? "").toLowerCase();
        if (!name.includes(q) && !city.includes(q) && !state.includes(q))
          return false;
      }
      return true;
    });
  }, [locations, search, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const paginated = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  // ── actions ────────────────────────────────────────────────────────────────

  const handleToggleActive = (location) => {
    const activating = location.is_active === false;
    setConfirm({
      title: activating ? "Activate Location" : "Deactivate Location",
      message: activating
        ? `Activate "${location.name}"?`
        : `Deactivate "${location.name}"? It will no longer appear in active patient forms.`,
      confirmLabel: activating ? "Activate" : "Deactivate",
      variant: activating ? "success" : "danger",
      onConfirm: async () => {
        setConfirm(null);
        setActioning(true);
        try {
          const res = activating
            ? await locationsApi.activate(location._id)
            : await locationsApi.deactivate(location._id);
          setLocations((prev) =>
            prev.map((l) => (l._id === location._id ? res.data : l)),
          );
          toast.success(
            activating ? "Location activated." : "Location deactivated.",
          );
        } catch (err) {
          toast.error(
            err?.response?.data?.message ??
              (activating
                ? "Failed to activate location."
                : "Failed to deactivate location."),
          );
        } finally {
          setActioning(false);
        }
      },
    });
  };

  return (
    <div>
      {/* ── page header ───────────────────────────────────────── */}
      <div className="d-flex align-items-center justify-content-between mb-4 gap-2 flex-wrap">
        <h1 className="h3 mb-0">Locations</h1>
        <Link to="/admin/locations/new" className="btn btn-primary">
          <i className="bi bi-plus-lg me-1" aria-hidden="true" />
          Add Location
        </Link>
      </div>

      {/* ── filters ───────────────────────────────────────────── */}
      <div className="card mb-4">
        <div className="card-body">
          <div className="row g-2 align-items-end">
            <div className="col-sm-6 col-md-4">
              <label htmlFor="location-search" className="form-label">
                Search
              </label>
              <div className="input-group">
                <span className="input-group-text">
                  <i className="bi bi-search" aria-hidden="true" />
                </span>
                <input
                  id="location-search"
                  type="search"
                  className="form-control"
                  placeholder="Name, city, or state…"
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPage(1);
                  }}
                />
              </div>
            </div>
            <div className="col-sm-3 col-md-2">
              <label htmlFor="status-filter" className="form-label">
                Status
              </label>
              <select
                id="status-filter"
                className="form-select"
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  setPage(1);
                }}
              >
                <option value="all">All</option>
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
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

      {/* ── list ──────────────────────────────────────────────── */}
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
                <table
                  className="table table-hover mb-0"
                  aria-label="Locations"
                >
                  <thead>
                    <tr>
                      <th scope="col">Name</th>
                      <th scope="col">Address</th>
                      <th scope="col">Phone</th>
                      <th scope="col">Email</th>
                      <th scope="col">Status</th>
                      <th scope="col" />
                    </tr>
                  </thead>
                  <tbody>
                    {paginated.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="text-center py-4">
                          No locations found.
                        </td>
                      </tr>
                    ) : (
                      paginated.map((l) => (
                        <tr key={l._id}>
                          <td className="fw-semibold">
                            <Link
                              to={`/admin/locations/${l._id}`}
                              className="btn btn-link p-0 fw-semibold text-start"
                            >
                              {l.name}
                            </Link>
                          </td>
                          <td>
                            {[l.city, l.state].filter(Boolean).join(", ") ||
                              "—"}
                          </td>
                          <td>{formatPhone(l.phone)}</td>
                          <td>{l.email ?? "—"}</td>
                          <td>
                            {l.is_active !== false ? "Active" : "Inactive"}
                          </td>
                          <td className="text-end" style={{ width: "48px" }}>
                            <ActionMenu
                              ariaLabel="Actions"
                              disabled={actioning}
                              items={[
                                l.is_active !== false
                                  ? {
                                      label: "Deactivate",
                                      onClick: () => handleToggleActive(l),
                                      variant: "danger",
                                    }
                                  : {
                                      label: "Activate",
                                      onClick: () => handleToggleActive(l),
                                      variant: "success",
                                    },
                              ]}
                            />
                          </td>
                        </tr>
                      ))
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

      {/* ── confirmation modal ────────────────────────────────── */}
      {confirm && (
        <ConfirmModal
          show={!!confirm}
          title={confirm.title}
          message={confirm.message}
          confirmLabel={confirm.confirmLabel}
          variant={confirm.variant ?? "danger"}
          onConfirm={confirm.onConfirm}
          onCancel={() => setConfirm(null)}
        />
      )}
    </div>
  );
};

export default LocationsPage;
