import { createDepartment, updateDepartment } from "../services/departmentAdminService.js";
import { getCoverage, setCoverage } from "../services/departmentCoverageService.js";

const ctx = (req) => ({ ip: req.ip, requestId: req.id });

export async function create(req, res) {
  res.status(201).json(await createDepartment(req.user, req.valid.body, ctx(req)));
}

export async function update(req, res) {
  res.json(await updateDepartment(req.user, req.valid.params.id, req.valid.body, ctx(req)));
}

export async function coverage(req, res) {
  res.json(await getCoverage(req.user, req.valid.params.id));
}

export async function replaceCoverage(req, res) {
  res.json(await setCoverage(req.user, req.valid.params.id, req.valid.body, ctx(req)));
}
