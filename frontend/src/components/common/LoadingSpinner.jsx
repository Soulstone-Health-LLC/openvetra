const LoadingSpinner = ({ message = "Loading…" }) => (
  <div
    className="d-flex justify-content-center align-items-center p-5"
    role="status"
  >
    <div className="spinner-border text-primary me-3" aria-hidden="true" />
    <span className="text-muted">{message}</span>
  </div>
);

export default LoadingSpinner;
