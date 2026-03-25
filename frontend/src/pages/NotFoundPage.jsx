import { Link } from "react-router-dom";

const NotFoundPage = () => (
  <div className="min-vh-100 d-flex align-items-center justify-content-center">
    <div className="text-center">
      <h1 className="display-1 fw-bold text-primary">404</h1>
      <p className="lead mb-4">Page not found</p>
      <Link to="/" className="btn btn-primary">
        Back to home
      </Link>
    </div>
  </div>
);

export default NotFoundPage;
