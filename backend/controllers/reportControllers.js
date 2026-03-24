import asyncHandler from "express-async-handler";
import AuditLog from "../models/auditLogModel.js";

// ─── GET AUDIT LOG ────────────────────────────────────────────────────────────
// @desc    Query the audit log across all resources (paginated)
// @route   GET /api/v1/reports/audit-log
// @access  Admin
//
// Query params:
//   resource    — filter by resource model name (e.g. "Patient", "Visit")
//   resource_id — filter by a specific document's ObjectId
//   changed_by  — filter by the user who made the change (ObjectId)
//   action      — filter by "create" | "update" | "delete"
//   from        — ISO date string; lower bound on changed_at (inclusive)
//   to          — ISO date string; upper bound on changed_at (inclusive)
//   page        — page number (default: 1)
//   limit       — results per page (default: 25, max: 100)
const getAuditLog = asyncHandler(async (req, res) => {
  const { resource, resource_id, changed_by, action, from, to } = req.query;

  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 25));
  const skip = (page - 1) * limit;

  const filter = {};
  if (resource) filter.resource = resource;
  if (resource_id) filter.resource_id = resource_id;
  if (changed_by) filter.changed_by = changed_by;
  if (action) filter.action = action;

  if (from || to) {
    filter.changed_at = {};
    if (from) filter.changed_at.$gte = new Date(from);
    if (to) filter.changed_at.$lte = new Date(to);
  }

  const [results, total] = await Promise.all([
    AuditLog.find(filter)
      .sort({ changed_at: -1 })
      .skip(skip)
      .limit(limit)
      .populate("changed_by", "email user_role"),
    AuditLog.countDocuments(filter),
  ]);

  res.json({
    results,
    total,
    page,
    pages: Math.ceil(total / limit),
  });
});

export { getAuditLog };
