import multer from "multer";
import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";
import sharp from "sharp";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Storage directory — relative to this file: backend/uploads/documents/
const UPLOAD_DIR = path.join(__dirname, "..", "uploads", "documents");

// Ensure the directory exists at startup
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const ALLOWED_MIME_TYPES = ["application/pdf", "image/jpeg", "image/png"];

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOAD_DIR),

  // Store with a collision-resistant generated name; preserve the file extension.
  // The original filename is kept in req.file.originalname for DB storage.
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const unique = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    cb(null, `${unique}${ext}`);
  },
});

const fileFilter = (_req, file, cb) => {
  if (ALLOWED_MIME_TYPES.includes(file.mimetype)) {
    cb(null, true);
  } else {
    // Pass an error — multer will forward it to Express error handling
    cb(new Error("Only PDF, JPEG, and PNG files are allowed"), false);
  }
};

// Single-file upload under the field name "file". 20 MB limit per PRD §8.
// Wraps multer in a callback so that ALL upload errors (field limit, invalid
// type) have their HTTP status normalised to 400 before reaching the global
// error handler.
const _multerUpload = multer({
  storage,
  fileFilter,
  limits: { fileSize: 20 * 1024 * 1024 },
}).single("file");

export const uploadDocument = (req, res, next) => {
  _multerUpload(req, res, (err) => {
    if (!err) return next();
    res.status(400);
    next(err);
  });
};

// ─── LOGO UPLOAD ──────────────────────────────────────────────────────────────
// Storage directory for practice logos: backend/uploads/logos/
const LOGO_DIR = path.join(__dirname, "..", "uploads", "logos");
fs.mkdirSync(LOGO_DIR, { recursive: true });

const LOGO_MIME_TYPES = ["image/jpeg", "image/png"];

const logoStorage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, LOGO_DIR),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const unique = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    cb(null, `${unique}${ext}`);
  },
});

const logoFileFilter = (_req, file, cb) => {
  if (LOGO_MIME_TYPES.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error("Only JPEG and PNG files are allowed for logos"), false);
  }
};

// Single logo, 5 MB limit, field name "file".
const _multerLogo = multer({
  storage: logoStorage,
  fileFilter: logoFileFilter,
  limits: { fileSize: 5 * 1024 * 1024 },
}).single("file");

export const uploadLogo = (req, res, next) => {
  _multerLogo(req, res, (err) => {
    if (!err) return next();
    res.status(400);
    next(err);
  });
};

// ─── AVATAR UPLOAD ────────────────────────────────────────────────────────────
// Storage directory for user avatars: backend/uploads/avatars/
const AVATAR_DIR = path.join(__dirname, "..", "uploads", "avatars");
fs.mkdirSync(AVATAR_DIR, { recursive: true });

const AVATAR_MIME_TYPES = ["image/jpeg", "image/png"];

// Memory storage — the buffer is processed by resizeAvatar before hitting disk.
const _multerAvatar = multer({
  storage: multer.memoryStorage(),
  fileFilter: (_req, file, cb) => {
    if (AVATAR_MIME_TYPES.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error("Only JPEG and PNG files are allowed for avatars"), false);
    }
  },
  limits: { fileSize: 5 * 1024 * 1024 },
}).single("file");

export const uploadAvatar = (req, res, next) => {
  _multerAvatar(req, res, (err) => {
    if (!err) return next();
    res.status(400);
    next(err);
  });
};

// Resize the uploaded avatar buffer to 256×256 JPEG at 80% quality and write
// to AVATAR_DIR. Sets req.file.filename so downstream controllers are unchanged.
export const resizeAvatar = async (req, res, next) => {
  if (!req.file) return next();
  try {
    const filename = `${Date.now()}-${Math.random().toString(36).slice(2)}.jpg`;
    const filepath = path.join(AVATAR_DIR, filename);
    await sharp(req.file.buffer)
      .resize(256, 256, { fit: "cover", position: "centre" })
      .jpeg({ quality: 80 })
      .toFile(filepath);
    req.file.filename = filename;
    req.file.path = filepath;
    next();
  } catch (err) {
    next(err);
  }
};

// ─── PATIENT PHOTO UPLOAD ─────────────────────────────────────────────────────
// Storage directory for patient photos: backend/uploads/patients/
const PATIENT_PHOTO_DIR = path.join(__dirname, "..", "uploads", "patients");
fs.mkdirSync(PATIENT_PHOTO_DIR, { recursive: true });

// Reuses the same memory-storage multer instance as avatars (same fileFilter + 5 MB limit).
// Resize to 400×400 cover JPEG at 80% quality for better display quality in cards.
export const resizePatientPhoto = async (req, res, next) => {
  if (!req.file) return next();
  try {
    const filename = `${Date.now()}-${Math.random().toString(36).slice(2)}.jpg`;
    const filepath = path.join(PATIENT_PHOTO_DIR, filename);
    await sharp(req.file.buffer)
      .resize(400, 400, { fit: "cover", position: "centre" })
      .jpeg({ quality: 80 })
      .toFile(filepath);
    req.file.filename = filename;
    req.file.path = filepath;
    next();
  } catch (err) {
    next(err);
  }
};
