/**
 * Displays an API error as a Bootstrap dismissible alert.
 *
 * Props:
 *   error   – Error object, string, or null/undefined
 *   onDismiss – optional callback to clear the error from parent state
 */
const ErrorAlert = ({ error, onDismiss }) => {
  if (!error) return null;

  const message =
    error?.response?.data?.message ??
    error?.message ??
    (typeof error === "string" ? error : "An unexpected error occurred.");

  return (
    <div
      role="alert"
      className={`alert alert-danger${onDismiss ? " alert-dismissible" : ""} mb-3`}
    >
      {message}
      {onDismiss && (
        <button
          type="button"
          className="btn-close"
          aria-label="Dismiss error"
          onClick={onDismiss}
        />
      )}
    </div>
  );
};

export default ErrorAlert;
