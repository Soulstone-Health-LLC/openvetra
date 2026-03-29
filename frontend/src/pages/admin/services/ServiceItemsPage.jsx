import { Link } from "react-router-dom";

const ServiceItemsPage = () => (
  <div>
    <div className="d-flex align-items-center justify-content-between mb-4 gap-2 flex-wrap">
      <h1 className="h3 mb-0">Services</h1>
      <Link to="/admin/services/new" className="btn btn-primary">
        <i className="bi bi-plus-lg me-1" aria-hidden="true" />
        Add Service
      </Link>
    </div>
    {/* TODO: implement – list service line items per visit / patient; mark-in-error action */}
  </div>
);

export default ServiceItemsPage;
