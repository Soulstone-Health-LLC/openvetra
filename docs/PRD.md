# Product Requirements Document — OpenVetra

Version: 1.1
Date: May 8, 2026
License: AGPL-3.0-only
Stack: MongoDB · Express · React · Node.js (MERN)

---

## Table of Contents

1. [Purpose and Scope](#1-purpose-and-scope)
2. [Goals and Non-Goals](#2-goals-and-non-goals)
3. [Users and Roles](#3-users-and-roles)
4. [Architecture Overview](#4-architecture-overview)
5. [Data Models](#5-data-models)
6. [API Specification](#6-api-specification)
7. [Practice Admin Interface](#7-practice-admin-interface)
8. [Pet Owner Portal](#8-pet-owner-portal)
9. [Reporting](#9-reporting)
10. [Authentication and Authorization](#10-authentication-and-authorization)
11. [Accessibility — WCAG 2.1 AA](#11-accessibility--wcag-21-aa)
12. [UI Framework — Bootstrap 5](#12-ui-framework--bootstrap-5)
13. [Testing Strategy](#13-testing-strategy)
14. [Deployment](#14-deployment)
15. [Open Source and Licensing](#15-open-source-and-licensing)
16. [Out of Scope / Future Phases](#16-out-of-scope--future-phases)

---

## 1. Purpose and Scope

OpenVetra is an open-source, self-hostable veterinary electronic health record (EHR)
platform designed to modernize veterinary practice management, clinical workflows,
and client engagement. It is free to use, deploy, and extend — giving veterinary
practices of any size access to a modern EHR without the cost or lock-in of
proprietary software.

This PRD covers:

- The REST API backend (Node.js, Express, MongoDB)
- The practice admin interface (React, Bootstrap 5)
- The pet owner portal (React, Bootstrap 5) for authenticated clients
- Reporting functionality for practice staff
- Testing, accessibility, and deployment requirements

OpenVetra is designed for single-instance self-hosting. Each deployment serves one
veterinary practice, which may operate across multiple locations. The application
manages patient (animal) records, clinical encounters, vaccination tracking,
prescriptions, lab orders, appointment scheduling, and client engagement — all
under one unified platform.

---

## 2. Goals and Non-Goals

### Goals

- Provide a full veterinary EHR for managing patients (animals), clients (pet owners),
  appointments, clinical visits, vaccinations, prescriptions, lab orders, and documents
- Support multi-location veterinary practices with location-scoped staff access
- Provide role-based access control (RBAC) aligned with real veterinary staff roles
- Provide an authenticated pet owner portal for clients to view their pets' health
  records, upcoming appointments, vaccination status, and visit summaries
- Track services rendered per visit for operational reporting
- Post charges to the ledger from services, vaccinations, lab orders, and prescriptions; generate statements from posted charges; record payments and track outstanding balances
- Be self-hostable via Docker Compose with a single command
- Meet WCAG 2.1 AA accessibility standards throughout
- Maintain a clean, auditable open-source codebase under AGPL-3.0
- Be API-first so that third-party integrations and community extensions are possible

### Non-Goals

- Third-party payment processing (Stripe, PayPal, Shopify, etc.) and insurance claim submission
- Telemedicine or video consultation features
- Native mobile applications (the portal and admin interface must be mobile-responsive
  but are web-based)
- DICOM medical imaging or built-in radiology viewers
- Direct integration with third-party laboratory systems (lab orders are entered
  manually or via document upload)
- Multi-tenant or SaaS-hosted architecture (each deployment is one practice instance)
- Prescription e-prescribing or controlled substance DEA reporting
- Real-time notifications or push messaging

---

## 3. Users and Roles

### Veterinarian (Authenticated)

The licensed clinician who sees patients, records clinical encounters, and signs off
on diagnoses and prescriptions.

- Full CRUD on patients, visits, diagnoses, prescriptions, vaccinations, lab orders
- Create, view, and update appointments
- View client records and documents
- Access to all reports
- Cannot manage user accounts or practice settings

### Veterinary Technician (Authenticated)

Clinical support staff who perform intake, record vitals, administer vaccines, and
assist the veterinarian.

- Create and edit visit records (vitals, SOAP notes)
- Record vaccinations and lab orders
- View and update patient records
- View appointments
- Post and unpost charges to the ledger; correct posted charges (billing fields only, when no allocation exists); record payments and create payment allocations
- Cannot create or delete prescriptions or diagnoses
- Cannot manage user accounts or practice settings

### Office Staff (Authenticated)

Front-desk staff who manage scheduling and client communication.

- Full CRUD on appointments
- Create and update client records
- View patient records (read-only on clinical data)
- Upload documents
- Post and unpost charges to the ledger; correct posted charges (billing fields only, when no allocation exists); update billing fields on vaccinations, lab orders, and prescriptions; record payments and create payment allocations
- Cannot access clinical notes, prescriptions, diagnoses, or reports

### Admin (Authenticated)

Practice manager with full access to staff management and system configuration.

- All Veterinarian capabilities
- User management: create, view, edit, activate, and deactivate user accounts
- Location management: create and configure practice locations
- Practice settings: instance name, branding
- Access to all reports including audit log

### Pet Owner (Authenticated — Portal)

A client of the veterinary practice who has registered for the pet owner portal.

- View their own pet (patient) profiles and health summaries
- View upcoming and past appointments for their pets
- View vaccination records and due dates
- View visit summaries (no raw SOAP notes)
- View active prescriptions
- Cannot create or modify any clinical records

### Role Summary Table

| Permission                      | Admin | Veterinarian | Vet Tech | Office Staff | Pet Owner    |
| ------------------------------- | ----- | ------------ | -------- | ------------ | ------------ |
| View patient records            | ✓     | ✓            | ✓        | ✓ (limited)  | ✓ (own pets) |
| Create/edit patient records     | ✓     | ✓            | ✓        | ✗            | ✗            |
| Create/edit visit records       | ✓     | ✓            | ✓        | ✗            | ✗            |
| Create/sign prescriptions       | ✓     | ✓            | ✗        | ✗            | ✗            |
| Record vaccinations             | ✓     | ✓            | ✓        | ✗            | ✗            |
| Record lab orders               | ✓     | ✓            | ✓        | ✗            | ✗            |
| Create/edit appointments        | ✓     | ✓            | ✗        | ✓            | ✗            |
| Manage clients                  | ✓     | ✓            | ✗        | ✓            | ✗            |
| Upload documents                | ✓     | ✓            | ✓        | ✓            | ✗            |
| View reports                    | ✓     | ✓            | ✗        | ✗            | ✗            |
| Manage user accounts            | ✓     | ✗            | ✗        | ✗            | ✗            |
| Manage locations                | ✓     | ✗            | ✗        | ✗            | ✗            |
| Practice settings               | ✓     | ✗            | ✗        | ✗            | ✗            |
| View audit log                  | ✓     | ✗            | ✗        | ✗            | ✗            |
| Post / unpost / correct charges | ✓     | ✓            | ✓        | ✓            | ✗            |
| Record payments                 | ✓     | ✓            | ✓        | ✓            | ✗            |
| Create payment allocations      | ✓     | ✓            | ✓        | ✓            | ✗            |
| View billing / balance          | ✓     | ✓            | ✓        | ✓            | ✓ (own)      |

> **Role Implementation:** Roles are stored across two fields. `app_role` on the `User`
> document controls system access (`"admin"` \| `"staff"` \| `"pet_owner"`). `staff_role`
> on the linked `Person` profile identifies professional identity
> (`"veterinarian"` \| `"vet tech"` \| `"office staff"`). Route authorization checks
> both fields when resolving the effective functional role shown above.

---

## 4. Architecture Overview

```text
┌─────────────────────────────────────────────────────────────┐
│                        React Frontend                        │
│                                                              │
│  ┌─────────────────────────┐  ┌──────────────────────────┐  │
│  │   Practice Admin        │  │   Pet Owner Portal        │  │
│  │   (protected, RBAC)     │  │   (protected, portal)     │  │
│  └────────────┬────────────┘  └─────────────┬────────────┘  │
└───────────────┼──────────────────────────────┼──────────────┘
                │ REST API                      │ REST API (portal)
                ▼                              ▼
┌─────────────────────────────────────────────────────────────┐
│                  Node.js / Express API (v1)                  │
│                                                              │
│  /api/v1/users        /api/v1/persons                        │
│  /api/v1/locations    /api/v1/clients                        │
│  /api/v1/patients     /api/v1/appointments                   │
│  /api/v1/visits       /api/v1/vaccinations                   │
│  /api/v1/prescriptions /api/v1/diagnoses                     │
│  /api/v1/lab-orders  /api/v1/services                       │
│  /api/v1/invoices     /api/v1/payments                       │
│  /api/v1/allocations  /api/v1/codes                          │
│  /api/v1/documents    /api/v1/reports                        │
│  /api/v1/charges      /api/v1/portal                         │
│  /api/v1/dashboard    /api/v1/practice-settings              │
└───────────────────────────┬─────────────────────────────────┘
                            │ Mongoose ODM
                            ▼
                  ┌──────────────────┐
                  │    MongoDB       │
                  └──────────────────┘
```

### Multi-Location Design

Each practice location is represented as a `Location` document. Staff accounts are
assigned a home location but may be granted access to multiple locations by an admin.
Clinical records (appointments, visits, patients) are associated with a location to
support location-scoped filtering and reporting. There is no data isolation between
locations — staff with appropriate roles can view and act on records across all
locations.

### Key Conventions

- All API routes are versioned under `/api/v1/`
- Authentication uses JWT delivered as an `httpOnly` cookie
- Passport.js with `passport-jwt` handles token verification
- `express-async-handler` wraps all async controller functions
- In-memory MongoDB (`mongodb-memory-server`) is used for all tests
- ES Modules (`"type": "module"`) throughout the backend
- Node.js ≥ 24.0.0 required

---

## 5. Data Models

### User

| Field         | Type    | Notes                                                   |
| ------------- | ------- | ------------------------------------------------------- |
| email         | String  | Required, unique, lowercase                             |
| password_hash | String  | bcryptjs, 10 rounds                                     |
| is_active     | Boolean | Default true                                            |
| app_role      | String  | `admin` \| `staff` \| `pet_owner` — default `pet_owner` |
| createdAt     | Date    | Auto (timestamps)                                       |
| updatedAt     | Date    | Auto (timestamps)                                       |

> `createdAt` and `updatedAt` are Mongoose auto-timestamps. They are not duplicates
> of the AuditLog — they serve different purposes. `createdAt`/`updatedAt` answer
> "when?" at a glance from the document itself; the AuditLog answers "who changed
> what and how?" via a richer separate record.

---

### Person (User Profile)

Separated from `User` for security. A Person profile is created for every staff
user account. Pet owner client records use the `Client` model instead.

| Field       | Type     | Notes                                                            |
| ----------- | -------- | ---------------------------------------------------------------- |
| user_id     | ObjectId | Ref: User, required, unique                                      |
| first_name  | String   | Required, max 50                                                 |
| middle_name | String   | Optional, max 50                                                 |
| last_name   | String   | Required, max 50                                                 |
| suffix      | String   | Enum: Jr., Sr., II, III, IV, V, DVM, VMD, CVT, RVT               |
| staff_role  | String   | Optional — `veterinarian` \| `vet tech` \| `office staff`        |
| avatar_url  | String   | Optional — path to avatar image uploaded via the admin interface |
| is_active   | Boolean  | Default true                                                     |
| created_by  | ObjectId | Ref: User                                                        |
| updated_by  | ObjectId | Ref: User                                                        |
| createdAt   | Date     | Auto (timestamps)                                                |
| updatedAt   | Date     | Auto (timestamps)                                                |
| Virtuals    |          | `full_name`, `display_name`                                      |

---

### Location

Represents a physical practice location (clinic, hospital, or satellite office).

| Field         | Type     | Notes                                   |
| ------------- | -------- | --------------------------------------- |
| name          | String   | Required, unique, max 100               |
| address_line1 | String   | Required, max 100                       |
| address_line2 | String   | Optional, max 100                       |
| city          | String   | Required, max 100                       |
| state         | String   | Required, max 2 (US state abbreviation) |
| zip_code      | String   | Required, max 10                        |
| phone         | String   | Optional                                |
| email         | String   | Optional                                |
| is_active     | Boolean  | Default true                            |
| created_by    | ObjectId | Ref: User                               |
| updated_by    | ObjectId | Ref: User                               |
| createdAt     | Date     | Auto (timestamps)                       |
| updatedAt     | Date     | Auto (timestamps)                       |

---

### Client

Represents a pet owner (the human client of the practice). Optionally linked to a
`User` account for pet owner portal access.

| Field          | Type     | Notes                                                          |
| -------------- | -------- | -------------------------------------------------------------- |
| first_name     | String   | Required, max 50                                               |
| last_name      | String   | Required, max 50                                               |
| email          | String   | Optional, used for portal invitation                           |
| phone          | String   | Optional                                                       |
| address_line1  | String   | Optional                                                       |
| address_line2  | String   | Optional                                                       |
| city           | String   | Optional                                                       |
| state          | String   | Optional                                                       |
| zip_code       | String   | Optional                                                       |
| portal_user_id | ObjectId | Ref: User, optional — set when client activates portal account |
| is_active      | Boolean  | Default true                                                   |
| notes          | String   | Optional, internal practice notes                              |
| created_by     | ObjectId | Ref: User                                                      |
| updated_by     | ObjectId | Ref: User                                                      |
| createdAt      | Date     | Auto (timestamps)                                              |
| updatedAt      | Date     | Auto (timestamps)                                              |

---

### Patient

Represents an animal under the care of the practice.

| Field                 | Type       | Notes                                                                              |
| --------------------- | ---------- | ---------------------------------------------------------------------------------- |
| name                  | String     | Required, max 50                                                                   |
| species               | String     | Required, enum: `canine` \| `feline` \| `avian` \| `exotic` \| `equine` \| `other` |
| breed                 | String     | Optional, max 100                                                                  |
| sex                   | String     | Enum: `male` \| `female` \| `unknown`                                              |
| is_altered            | Boolean    | Default false — true if neutered or spayed                                         |
| date_of_birth         | Date       | Optional                                                                           |
| approximate_age       | String     | Optional — used when DOB is unknown, e.g., "3 years"                               |
| color                 | String     | Optional, max 100                                                                  |
| microchip_number      | String     | Optional, unique when present                                                      |
| primary_client_id     | ObjectId   | Ref: Client, required — the primary billing/responsible party                      |
| additional_client_ids | [ObjectId] | Ref: Client, optional array — additional associated clients                        |
| location_id           | ObjectId   | Ref: Location — primary location of care                                           |
| is_active             | Boolean    | Default true                                                                       |
| is_deceased           | Boolean    | Default false                                                                      |
| deceased_date         | Date       | Optional — set when `is_deceased` is true                                          |
| notes                 | String     | Optional, general clinical notes                                                   |
| photo_url             | String     | Optional — path to patient photo uploaded via the admin interface                  |
| created_by            | ObjectId   | Ref: User                                                                          |
| updated_by            | ObjectId   | Ref: User                                                                          |
| createdAt             | Date       | Auto (timestamps)                                                                  |
| updatedAt             | Date       | Auto (timestamps)                                                                  |

---

### Appointment

Represents a scheduled visit at a practice location.

| Field            | Type     | Notes                                                                                                                               |
| ---------------- | -------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| patient_id       | ObjectId | Ref: Patient, required                                                                                                              |
| client_id        | ObjectId | Ref: Client, required (denormalized for query speed)                                                                                |
| location_id      | ObjectId | Ref: Location, required                                                                                                             |
| provider_id      | ObjectId | Ref: User — the assigned veterinarian or technician                                                                                 |
| scheduled_at     | Date     | Required — appointment date and time                                                                                                |
| duration_minutes | Number   | Default 30                                                                                                                          |
| appointment_type | String   | Enum: `wellness` \| `sick` \| `surgery` \| `dental` \| `follow-up` \| `vaccine` \| `other`                                          |
| status           | String   | Enum: `scheduled` \| `confirmed` \| `checked-in` \| `being-seen` \| `checked-out` \| `cancelled` \| `no-show` — default `scheduled` |
| reason           | String   | Optional — chief complaint or reason for visit                                                                                      |
| notes            | String   | Optional — internal scheduling notes                                                                                                |
| created_by       | ObjectId | Ref: User                                                                                                                           |
| updated_by       | ObjectId | Ref: User                                                                                                                           |
| createdAt        | Date     | Auto (timestamps)                                                                                                                   |
| updatedAt        | Date     | Auto (timestamps)                                                                                                                   |

---

### Visit (Encounter)

Represents a clinical encounter. A Visit is created when an appointment is marked
`in-progress`, and is linked to that appointment. Every visit must be associated
with an appointment.

| Field                 | Type     | Notes                                                                                                                      |
| --------------------- | -------- | -------------------------------------------------------------------------------------------------------------------------- |
| patient_id            | ObjectId | Ref: Patient, required                                                                                                     |
| appointment_id        | ObjectId | Ref: Appointment, required                                                                                                 |
| location_id           | ObjectId | Ref: Location, required                                                                                                    |
| rendering_provider_id | ObjectId | Ref: User — the provider who actually rendered the visit; defaults to the appointment's scheduled provider but is editable |
| visit_date            | Date     | Required                                                                                                                   |
| chief_complaint       | String   | Optional — reason presented for this visit                                                                                 |
| weight_kg             | Number   | Optional — body weight in kilograms                                                                                        |
| temperature_c         | Number   | Optional — rectal temperature in Celsius                                                                                   |
| heart_rate_bpm        | Number   | Optional — heart rate in beats per minute                                                                                  |
| respiratory_rate      | Number   | Optional — respiratory rate in breaths per minute                                                                          |
| subjective            | String   | Optional — SOAP subjective: history and owner's account                                                                    |
| objective             | String   | Optional — SOAP objective: physical exam findings                                                                          |
| assessment            | String   | Optional — SOAP assessment: clinical interpretation                                                                        |
| plan                  | String   | Optional — SOAP plan: treatment approach and instructions                                                                  |
| additional_notes      | String   | Optional — free-form clinical notes outside the SOAP structure                                                             |
| status                | String   | Enum: `in-progress` \| `signed-off`, default `in-progress`                                                                 |
| created_by            | ObjectId | Ref: User                                                                                                                  |
| updated_by            | ObjectId | Ref: User                                                                                                                  |
| createdAt             | Date     | Auto (timestamps)                                                                                                          |
| updatedAt             | Date     | Auto (timestamps)                                                                                                          |

> The scheduled provider for the encounter is stored on the linked `Appointment`
> document (`provider_id`). `rendering_provider_id` on the Visit captures who
> actually rendered care — which may differ if a provider change occurs after the
> visit is opened. It is pre-populated from the appointment's `provider_id` on visit
> creation and can be updated while the visit is `in-progress`.
>
> **Sign-off workflow:** When a visit is complete, the rendering provider signs off
> on the encounter, changing its status from `in-progress` to `signed-off`. Only the
> rendering provider (`rendering_provider_id`) or an administrator may sign off.
> A signed-off encounter is read-only. Any clinical staff member with visit-edit
> access may reopen a signed-off encounter (setting it back to `in-progress`), which
> requires a confirmation prompt.
>
> The SOAP fields (`subjective`, `objective`, `assessment`, `plan`) are all optional
> strings. `additional_notes` captures free-form clinical observations that do not fit
> within the SOAP structure. Both are stored as plain text to preserve flexibility.

---

### VaccinationRecord

Represents a single vaccine administered to a patient. Vaccination records may be
posted to the charge ledger to generate a billable charge for the client.

| Field               | Type     | Notes                                                                                  |
| ------------------- | -------- | -------------------------------------------------------------------------------------- |
| patient_id          | ObjectId | Ref: Patient, required                                                                 |
| visit_id            | ObjectId | Ref: Visit, optional                                                                   |
| location_id         | ObjectId | Ref: Location, required                                                                |
| vaccine_name        | String   | Required, max 100 — e.g., "Rabies 1-Year", "DHPP"                                      |
| manufacturer        | String   | Optional, max 100                                                                      |
| lot_number          | String   | Optional                                                                               |
| serial_number       | String   | Optional                                                                               |
| administered_at     | Date     | Required                                                                               |
| expiration_date     | Date     | Optional — vaccine vial expiration date                                                |
| due_date            | Date     | Optional — when the next booster is due                                                |
| administered_by     | ObjectId | Ref: User                                                                              |
| status              | String   | Enum: `recorded` \| `in error`, default `recorded`                                     |
| hidden_from_overdue | Boolean  | Default false — when true, this record is excluded from overdue vaccination counts     |
| unit_price          | Number   | Optional — charge amount per unit; required before posting to the ledger               |
| billing_quantity    | Number   | Default 1 — billing units                                                              |
| is_taxable          | Boolean  | Default false — whether this charge carries tax                                        |
| tax_rate            | Number   | Default 0 — percentage (e.g., 8.5); ignored when `is_taxable` is false                 |
| tax_amount          | Number   | Computed: `billing_quantity × unit_price × (tax_rate / 100)` when `is_taxable`, else 0 |
| total_amount        | Number   | Computed: `billing_quantity × unit_price + tax_amount`                                 |
| is_posted           | Boolean  | Default false — true when explicitly posted to the charge ledger                       |
| posted_at           | Date     | Optional — timestamp when the record was posted                                        |
| posted_by           | ObjectId | Ref: User, optional — who posted the record                                            |
| notes               | String   | Optional                                                                               |
| created_by          | ObjectId | Ref: User                                                                              |
| updated_by          | ObjectId | Ref: User                                                                              |
| createdAt           | Date     | Auto (timestamps)                                                                      |
| updatedAt           | Date     | Auto (timestamps)                                                                      |

> When `status` is set to `"in error"`, `is_posted` is automatically forced to `false`.
> The charge is immediately removed from ledger computations and will not appear on
> statements. No manual unpost step is required.

---

### Prescription

Represents a medication prescribed to a patient during or following a visit.
Prescriptions may be posted to the charge ledger to generate a billable charge
for the client.

| Field            | Type     | Notes                                                                             |
| ---------------- | -------- | --------------------------------------------------------------------------------- |
| patient_id       | ObjectId | Ref: Patient, required                                                            |
| visit_id         | ObjectId | Ref: Visit, optional                                                              |
| location_id      | ObjectId | Ref: Location, required                                                           |
| medication_name  | String   | Required, max 200                                                                 |
| dosage           | String   | Required — e.g., "10 mg/kg"                                                       |
| frequency        | String   | Required — e.g., "twice daily"                                                    |
| route            | String   | Enum: `oral` \| `topical` \| `injectable` \| `ophthalmic` \| `otic` \| `other`    |
| quantity         | String   | Required — e.g., "30 tablets" (clinical dispensing quantity)                      |
| refills          | Number   | Default 0                                                                         |
| start_date       | Date     | Required                                                                          |
| end_date         | Date     | Optional                                                                          |
| prescribed_by    | ObjectId | Ref: User — must hold `staff_role: "veterinarian"` or `app_role: "admin"`         |
| notes            | String   | Optional — instructions or clinical rationale                                     |
| status           | String   | Enum: `active` \| `completed` \| `discontinued` \| `in error`, default `active`   |
| unit_price       | Number   | Optional — charge amount per billing unit; required before posting to the ledger  |
| billing_quantity | Number   | Default 1 — number of billing units (distinct from the clinical `quantity`)       |
| is_taxable       | Boolean  | Default false — whether this charge carries tax                                   |
| tax_rate         | Number   | Default 0 — percentage (e.g., 8.5); ignored when `is_taxable` is false            |
| tax_amount       | Number   | Computed: `billing_quantity × unit_price × (tax_rate / 100)` when taxable, else 0 |
| total_amount     | Number   | Computed: `billing_quantity × unit_price + tax_amount`                            |
| is_posted        | Boolean  | Default false — true when explicitly posted to the charge ledger                  |
| posted_at        | Date     | Optional — timestamp when the record was posted                                   |
| posted_by        | ObjectId | Ref: User, optional — who posted the record                                       |
| created_by       | ObjectId | Ref: User                                                                         |
| updated_by       | ObjectId | Ref: User                                                                         |
| createdAt        | Date     | Auto (timestamps)                                                                 |
| updatedAt        | Date     | Auto (timestamps)                                                                 |

> When `status` is set to `"in error"`, `is_posted` is automatically forced to `false`.
> The charge is immediately removed from ledger computations and will not appear on
> statements. No manual unpost step is required.

---

### Diagnosis

Represents a clinical diagnosis recorded during a visit.

| Field        | Type     | Notes                                                                         |
| ------------ | -------- | ----------------------------------------------------------------------------- |
| patient_id   | ObjectId | Ref: Patient, required                                                        |
| visit_id     | ObjectId | Ref: Visit, optional                                                          |
| description  | String   | Required — plain-language diagnosis description                               |
| code         | String   | Optional — ICD-10 or VeNom code if applicable                                 |
| nature       | String   | Enum: `acute` \| `chronic` \| `self-limiting`, optional                       |
| status       | String   | Enum: `working` \| `confirmed` \| `resolved` \| `in error`, default `working` |
| diagnosed_at | Date     | Required                                                                      |
| resolved_at  | Date     | Optional — set when status changes to `resolved`                              |
| diagnosed_by | ObjectId | Ref: User                                                                     |
| notes        | String   | Optional                                                                      |
| created_by   | ObjectId | Ref: User                                                                     |
| updated_by   | ObjectId | Ref: User                                                                     |
| createdAt    | Date     | Auto (timestamps)                                                             |
| updatedAt    | Date     | Auto (timestamps)                                                             |

---

### LabOrder

Represents a single laboratory test result associated with a patient, optionally
linked to a visit. Lab orders may be posted to the charge ledger to generate a
billable charge for the client.

| Field           | Type     | Notes                                                                          |
| --------------- | -------- | ------------------------------------------------------------------------------ |
| patient_id      | ObjectId | Ref: Patient, required                                                         |
| visit_id        | ObjectId | Ref: Visit, optional                                                           |
| location_id     | ObjectId | Ref: Location, required                                                        |
| test_name       | String   | Required, max 200 — e.g., "CBC", "Chemistry Panel", "Urinalysis"               |
| result_value    | String   | Required — numeric or descriptive result                                       |
| unit            | String   | Optional — e.g., "g/dL", "cells/µL"                                            |
| reference_range | String   | Optional — e.g., "3.8–5.4 g/dL"                                                |
| status          | String   | Enum: `pending` \| `final` \| `corrected` \| `in error`, default `pending`     |
| collected_at    | Date     | Optional                                                                       |
| resulted_at     | Date     | Optional                                                                       |
| unit_price      | Number   | Optional — charge amount per unit; required before posting to the ledger       |
| quantity        | Number   | Default 1 — billing units                                                      |
| is_taxable      | Boolean  | Default false — whether this charge carries tax                                |
| tax_rate        | Number   | Default 0 — percentage (e.g., 8.5); ignored when `is_taxable` is false         |
| tax_amount      | Number   | Computed: `quantity × unit_price × (tax_rate / 100)` when `is_taxable`, else 0 |
| total_amount    | Number   | Computed: `quantity × unit_price + tax_amount`                                 |
| is_posted       | Boolean  | Default false — true when explicitly posted to the charge ledger               |
| posted_at       | Date     | Optional — timestamp when the record was posted                                |
| posted_by       | ObjectId | Ref: User, optional — who posted the record                                    |
| notes           | String   | Optional — interpretation or follow-up notes                                   |
| created_by      | ObjectId | Ref: User                                                                      |
| updated_by      | ObjectId | Ref: User                                                                      |
| createdAt       | Date     | Auto (timestamps)                                                              |
| updatedAt       | Date     | Auto (timestamps)                                                              |

> When `status` is set to `"in error"`, `is_posted` is automatically forced to `false`.
> The charge is immediately removed from ledger computations and will not appear on
> statements. No manual unpost step is required.

---

### ServiceItem

Represents a billable service charge recorded against a client's account. Service
items are created in an unposted state and must be explicitly posted to appear on
the client ledger and statements. Charges are entered directly or by using the Code
Catalog as a lookup to pre-populate the form — no reference to the catalog is stored
on the charge itself (snapshot pattern). The client (owner/responsible party) is the
billing entity; patient and visit are for clinical context.

| Field        | Type     | Notes                                                                          |
| ------------ | -------- | ------------------------------------------------------------------------------ |
| client_id    | ObjectId | Ref: Client, required — the billing party                                      |
| patient_id   | ObjectId | Ref: Patient, required                                                         |
| visit_id     | ObjectId | Ref: Visit, optional — charges may be recorded outside a formal visit          |
| location_id  | ObjectId | Ref: Location, required                                                        |
| service_name | String   | Required, max 200 — entered directly or copied from Code Catalog lookup        |
| quantity     | Number   | Default 1                                                                      |
| unit_price   | Number   | Required — per-unit charge amount                                              |
| is_taxable   | Boolean  | Default false — whether this charge carries tax                                |
| tax_rate     | Number   | Default 0 — percentage (e.g., 8.5); ignored when `is_taxable` is false         |
| tax_amount   | Number   | Computed: `quantity × unit_price × (tax_rate / 100)` when `is_taxable`, else 0 |
| total_amount | Number   | Computed: `quantity × unit_price + tax_amount`                                 |
| status       | String   | Enum: `recorded` \| `in error`, default `recorded`                             |
| is_posted    | Boolean  | Default false — true when explicitly posted to the charge ledger               |
| posted_at    | Date     | Optional — timestamp when the charge was posted                                |
| posted_by    | ObjectId | Ref: User, optional — who posted the charge                                    |
| notes        | String   | Optional                                                                       |
| created_by   | ObjectId | Ref: User                                                                      |
| updated_by   | ObjectId | Ref: User                                                                      |
| createdAt    | Date     | Auto (timestamps)                                                              |
| updatedAt    | Date     | Auto (timestamps)                                                              |

> When `status` is set to `"in error"`, `is_posted` is automatically forced to `false`.
> The charge is immediately removed from ledger computations and will not appear on
> statements. No manual unpost step is required.

---

### Charge

A ledger entry created when a source record (ServiceItem, VaccinationRecord,
LabOrder, or Prescription) is posted to the billing ledger. Charges are never created
directly — they are minted by the `PUT /:id/post` endpoint of each source type.

A charge may be voided two ways:

1. **Automatic void** — when the source record's `status` is set to `"in error"`.
2. **Manual unpost** — via `PUT /:id/unpost` on the source record. Blocked if any
   `PaymentAllocation` exists against the charge (`409 Conflict`).

A charge's billing fields (quantity, unit price, tax settings) may be corrected
after posting via `PATCH /:id/correct`, provided no `PaymentAllocation` exists
against the charge. The correction atomically updates both the Charge document and
its source record, and is recorded in the audit log with a `"correct"` action.

Deleting a source record also voids its charge (if posted), subject to the same
allocation guard. No direct POST or DELETE endpoint exists on the Charge resource.

| Field        | Type     | Notes                                                                            |
| ------------ | -------- | -------------------------------------------------------------------------------- |
| client_id    | ObjectId | Ref: Client, required — the billing party                                        |
| patient_id   | ObjectId | Ref: Patient, required                                                           |
| visit_id     | ObjectId | Ref: Visit, optional                                                             |
| location_id  | ObjectId | Ref: Location, required                                                          |
| source_type  | String   | Enum: `service_item` \| `vaccination` \| `lab_order` \| `prescription`, required |
| source_id    | ObjectId | Required — polymorphic reference to the source document                          |
| description  | String   | Required — denormalized item name at time of posting                             |
| quantity     | Number   | Default 1                                                                        |
| unit_price   | Number   | Required — per-unit charge amount                                                |
| is_taxable   | Boolean  | Default false                                                                    |
| tax_rate     | Number   | Default 0 — percentage                                                           |
| tax_amount   | Number   | Computed: `quantity × unit_price × (tax_rate / 100)` when taxable, else 0        |
| total_amount | Number   | Computed: `quantity × unit_price + tax_amount`                                   |
| status       | String   | Enum: `posted` \| `voided`, default `posted`                                     |
| posted_at    | Date     | Required — timestamp when the source record was posted                           |
| posted_by    | ObjectId | Ref: User, required — who posted the source record                               |
| voided_at    | Date     | Optional — set on manual unpost or when the source record is set to `"in error"` |
| voided_by    | ObjectId | Ref: User, optional                                                              |
| created_by   | ObjectId | Ref: User                                                                        |
| updated_by   | ObjectId | Ref: User                                                                        |
| createdAt    | Date     | Auto (timestamps)                                                                |
| updatedAt    | Date     | Auto (timestamps)                                                                |

> A compound unique index on `{ source_type, source_id }` prevents double-posting.
> Charges are voided automatically when the associated source record is set to
> `"in error"`, or manually via `PUT /:id/unpost` on the source record — provided no
> `PaymentAllocation` records exist against the charge. Unpost and source-record
> delete are both blocked with `409 Conflict` when allocations are present.
> `remaining_balance` is a derived field (not stored):
> `total_amount − sum(PaymentAllocation.amount for this charge)`.

---

### CodeCatalog

A practice-managed lookup table of reusable clinical and administrative codes. Entries
serve as a UI-only search aid — staff search the catalog, select an entry, and the
form is pre-populated with the selected values (service name, price, tax rate, etc.).
No foreign key to CodeCatalog is stored on any clinical or billing record; the data is
copied as a snapshot at the time of entry. Codes may follow standard systems
(ICD-10, VeNom, CPT, AVMA) or be practice-defined internal codes.

| Field          | Type     | Notes                                                                                                                |
| -------------- | -------- | -------------------------------------------------------------------------------------------------------------------- |
| code_type      | String   | Required — enum: `diagnosis` \| `service` \| `vaccine` \| `lab-test` \| `medication`                                 |
| code           | String   | Required, max 50 — the code value, e.g., "ICD-10:Z00.00", "CPT:82947", "VeNom:29332"                                 |
| system         | String   | Optional, max 50 — e.g., "ICD-10", "VeNom", "CPT", "AVMA", "internal"                                                |
| description    | String   | Required, max 500 — human-readable name or description                                                               |
| amount         | Number   | Optional — default unit price for this code when posting a ServiceItem, VaccinationRecord, Prescription, or LabOrder |
| tax_rate       | Number   | Default 0 — default tax rate percentage (e.g., 8.5) copied to ServiceItem on posting; 0 means no tax                 |
| effective_from | Date     | Optional — date the code becomes valid; if unset, the code is valid from creation                                    |
| effective_to   | Date     | Optional — date the code is retired; if unset, the code has no expiry                                                |
| is_active      | Boolean  | Default true — inactive entries are hidden from lookup dropdowns but not deleted                                     |
| created_by     | ObjectId | Ref: User                                                                                                            |
| updated_by     | ObjectId | Ref: User                                                                                                            |
| createdAt      | Date     | Auto (timestamps)                                                                                                    |
| updatedAt      | Date     | Auto (timestamps)                                                                                                    |

> The combination of `code + code_type + system` must be unique to prevent duplicate
> entries for the same code within the same coding system. Codes can be bulk-imported
> by an admin via CSV (future enhancement).
>
> A code is considered **currently effective** when `effective_from` is unset or ≤ today
> AND `effective_to` is unset or ≥ today. The `GET /` endpoint accepts an `as_of` query
> parameter (ISO date, default: today) to filter the results to only currently effective
> codes. Setting `as_of=all` bypasses the date filter entirely.

---

### Payment

Records a single payment received from a client. Payments belong to a client (the
billing party) and are not tied to a specific invoice. Balance is derived at query
time as `sum(Charge documents where status = "posted" for the given client) − sum(recorded Payments)`
for a given client or patient scope. No payment processing integration — payments are
entered manually.

| Field          | Type     | Notes                                                                              |
| -------------- | -------- | ---------------------------------------------------------------------------------- |
| client_id      | ObjectId | Ref: Client, required — the paying party                                           |
| patient_id     | ObjectId | Ref: Patient, optional (denormalized for context)                                  |
| location_id    | ObjectId | Ref: Location, required                                                            |
| amount         | Number   | Required — amount of this payment                                                  |
| payment_method | String   | Enum: `cash` \| `check` \| `credit card` \| `debit card` \| `other`, required      |
| payment_date   | Date     | Required                                                                           |
| check_number   | String   | Optional — check number when `payment_method` is `check`                           |
| card_last_four | String   | Optional — last four digits when `payment_method` is `credit card` or `debit card` |
| received_by    | ObjectId | Ref: User                                                                          |
| notes          | String   | Optional                                                                           |
| status         | String   | Enum: `recorded` \| `voided` \| `in error`, default `recorded`                     |
| created_by     | ObjectId | Ref: User                                                                          |
| updated_by     | ObjectId | Ref: User                                                                          |
| createdAt      | Date     | Auto (timestamps)                                                                  |
| updatedAt      | Date     | Auto (timestamps)                                                                  |

> When a payment is voided (`status → voided`), no stored aggregate is updated.
> The next generated invoice or balance query will automatically exclude voided
> payments from the `total_payments` and `balance_due` computations.
> No DELETE endpoint — voiding is the only removal mechanism.

---

### PaymentAllocation

Links a specific `Payment` to a posted charge, recording how much of a payment was
applied to a given charge. Charges may come from any of the four billable source
types: `ServiceItem`, `VaccinationRecord`, `LabOrder`, or `Prescription`. Enables
per-charge allocation tracking for scenarios such as insurance payments, split
payments, or partial charge coverage. A single payment may be split across multiple
charges; a single charge may receive allocations from multiple payments.

| Field        | Type     | Notes                                                    |
| ------------ | -------- | -------------------------------------------------------- |
| payment_id   | ObjectId | Ref: Payment, required                                   |
| charge_id    | ObjectId | Ref: Charge, required — the posted charge being paid     |
| client_id    | ObjectId | Ref: Client, required — denormalized for query speed     |
| amount       | Number   | Required — portion of the payment applied to this charge |
| notes        | String   | Optional — e.g., "insurance EOB", "partial payment"      |
| allocated_by | ObjectId | Ref: User                                                |
| allocated_at | Date     | Default: now                                             |
| created_by   | ObjectId | Ref: User                                                |
| updated_by   | ObjectId | Ref: User                                                |
| createdAt    | Date     | Auto (timestamps)                                        |
| updatedAt    | Date     | Auto (timestamps)                                        |

> The sum of all `PaymentAllocation.amount` values for a given `charge_id`
> represents the allocated balance against that charge. The `balance` for a charge
> is `charge.total_amount − sum(allocations)`. Allocations against a voided payment
> are excluded from balance computations. The `charge.client_id` must equal
> `payment.client_id` — allocations cannot cross clients.
>
> **Allocation guard:** the presence of any `PaymentAllocation` record for a charge
> blocks both `PUT /:id/unpost` and `DELETE /:id` on the source record — the API
> returns `409 Conflict` in both cases. Remove or reverse allocations first.
>
> The preferred correction mechanism is a reversing entry with a negative `amount`;
> admin DELETE is available for data-correction only.

---

### Document

Represents an uploaded file attached to a patient or client record (e.g., referral
letters, consent forms, prior records, imaging reports).

| Field       | Type     | Notes                                                                                                                      |
| ----------- | -------- | -------------------------------------------------------------------------------------------------------------------------- |
| patient_id  | ObjectId | Ref: Patient, optional                                                                                                     |
| client_id   | ObjectId | Ref: Client, optional                                                                                                      |
| visit_id    | ObjectId | Ref: Visit, optional                                                                                                       |
| location_id | ObjectId | Ref: Location, required                                                                                                    |
| file_name   | String   | Required — original file name                                                                                              |
| file_type   | String   | Required — MIME type, e.g., "application/pdf", "image/jpeg"                                                                |
| file_url    | String   | Required — storage path or URL                                                                                             |
| category    | String   | Enum: `consent form` \| `referral` \| `lab report` \| `imaging` \| `vaccination certificate` \| `prior records` \| `other` |
| notes       | String   | Optional                                                                                                                   |
| uploaded_by | ObjectId | Ref: User                                                                                                                  |
| created_by  | ObjectId | Ref: User                                                                                                                  |
| updated_by  | ObjectId | Ref: User                                                                                                                  |
| createdAt   | Date     | Auto (timestamps)                                                                                                          |
| updatedAt   | Date     | Auto (timestamps)                                                                                                          |

> At least one of `patient_id` or `client_id` must be present. Documents with a
> `patient_id` appear in the patient record. Documents with only a `client_id` appear
> on the client record (e.g., a signed general consent form).

---

### AuditLog

An append-only record of every create, update, and delete action taken on managed
resources. Written automatically by a shared Mongoose plugin — not manually in
individual controllers. No PHI beyond identifiers is stored in the AuditLog.

| Field       | Type     | Notes                                                             |
| ----------- | -------- | ----------------------------------------------------------------- |
| resource    | String   | Model name, e.g., "Patient", "Visit", "Prescription"              |
| resource_id | ObjectId | The document that was changed                                     |
| action      | String   | `create` \| `update` \| `delete`                                  |
| changed_by  | ObjectId | Ref: User                                                         |
| changed_at  | Date     | Default: now                                                      |
| changes     | [Object] | Array of `{ field, old_value, new_value }` — populated on updates |

No `updatedAt` — this collection is append-only. Indexed on `{ resource, resource_id }`
for efficient per-document history queries, on `{ changed_by }` for per-user activity
queries, and on `{ changed_at: -1 }` for chronological reporting.

---

### Audit Log Plugin

A single reusable Mongoose plugin (`auditLogPlugin`) handles audit logging as a
cross-cutting concern — no audit logic lives in individual controllers. The plugin
is located at `backend/utils/auditLogPlugin.js` and hooks into the following Mongoose
lifecycle events:

- `pre('save')` / `post('save')` — covers `Model.create()` and `doc.save()`. Captures
  a `create` entry with no field diffs on new documents; captures an `update` entry
  with field-level diffs on existing documents.
- `pre('findOneAndUpdate')` / `post('findOneAndUpdate')` — covers `findByIdAndUpdate()`.
  Fetches the original document before the update, then diffs old vs. new field values
  post-update.
- `pre('findOneAndDelete')` / `post('findOneAndDelete')` — covers `findByIdAndDelete()`.
  Captures a `delete` entry with no changes array.

Fields prefixed with `_` and internal Mongoose fields (`__v`, `createdAt`, `updatedAt`)
are excluded from diffs.

Plugin errors are caught and logged — they never interrupt the originating database
operation.

The plugin is applied to the following schemas:

- `User`
- `Person`
- `Location`
- `Client`
- `Patient`
- `Appointment`
- `Visit`
- `VaccinationRecord`
- `Prescription`
- `Diagnosis`
- `LabOrder`
- `ServiceItem`
- `CodeCatalog`
- `Payment`
- `PaymentAllocation`
- `Charge`

Applying it to a schema requires a single line:

```js
patientSchema.plugin(auditLogPlugin);
```

Passing `changed_by`:

- For document save operations: set `doc._changedBy = req.user._id` before calling
  `doc.save()`
- For query operations: pass `_changedBy: req.user._id` in the options object passed
  to `findByIdAndUpdate()` or `findByIdAndDelete()`
- For public endpoints where no authenticated user exists: `changed_by` is recorded
  as `null`

Controllers are responsible for supplying the user ID; the plugin is responsible for
recording it.

---

### PracticeSettings

A singleton document storing instance-level configuration for the practice. Only one
`PracticeSettings` document ever exists per deployment. Retrieved by any authenticated
staff user; only writable by Admin.

| Field         | Type     | Notes                                                            |
| ------------- | -------- | ---------------------------------------------------------------- |
| practice_name | String   | Default `"OpenVetra"` — displayed in admin nav and portal header |
| logo_url      | String   | Optional — path to uploaded logo image                           |
| address1      | String   | Optional — headquarters address line 1                           |
| address2      | String   | Optional — headquarters address line 2                           |
| city          | String   | Optional — headquarters city                                     |
| state         | String   | Optional — headquarters state                                    |
| zipcode       | String   | Optional — headquarters ZIP code                                 |
| phone         | String   | Optional — headquarters phone number                             |
| email         | String   | Optional — headquarters email address                            |
| website       | String   | Optional — practice website URL                                  |
| updated_by    | ObjectId | Ref: User                                                        |
| updatedAt     | Date     | Auto (timestamps)                                                |

> A `GET /api/v1/practice-settings/public` endpoint is available without
> authentication and returns only `practice_name` and `logo_url` for use in the
> portal login screen before the user is authenticated.

---

## 6. API Specification

All routes are prefixed `/api/v1/`. Protected routes require a valid JWT in the
`Authorization: Bearer <token>` header or the `jwt` httpOnly cookie.

### Health Check

| Method | Path    | Auth   | Description                                                                        |
| ------ | ------- | ------ | ---------------------------------------------------------------------------------- |
| GET    | /health | Public | Returns `{ status, uptime, checks: { db } }` — HTTP 200 when healthy, 503 on error |

---

### Users — `/api/v1/users`

| Method | Path            | Auth    | Description                         |
| ------ | --------------- | ------- | ----------------------------------- |
| POST   | /register       | Public  | Register a new user account         |
| POST   | /auth           | Public  | Authenticate and receive JWT cookie |
| POST   | /logout         | Private | Clear JWT cookie                    |
| GET    | /profile        | Private | Get authenticated user's account    |
| PUT    | /auth/password  | Private | Change own password                 |
| GET    | /               | Admin   | List all users                      |
| GET    | /:id            | Admin   | Get user by ID                      |
| PUT    | /:id            | Admin   | Update user account                 |
| PUT    | /:id/activate   | Admin   | Activate a user account             |
| PUT    | /:id/deactivate | Admin   | Deactivate a user account           |
| PUT    | /:id/password   | Admin   | Admin password reset                |

---

### Persons — `/api/v1/persons`

| Method | Path              | Auth         | Description                               |
| ------ | ----------------- | ------------ | ----------------------------------------- |
| POST   | /                 | Private      | Create a person profile                   |
| GET    | /profile          | Private      | Get own person profile                    |
| PUT    | /profile          | Private      | Update own person profile                 |
| POST   | /profile/avatar   | Private      | Upload own avatar image                   |
| DELETE | /profile/avatar   | Private      | Clear own avatar image                    |
| GET    | /user/:userId     | Private      | Get person by user ID                     |
| POST   | /for-user/:userId | Admin        | Admin: create a person profile for a user |
| GET    | /                 | Admin, Staff | List all persons                          |
| GET    | /:id              | Admin, Staff | Get person by ID                          |
| PUT    | /:id              | Admin        | Update a person profile                   |

---

### Locations — `/api/v1/locations`

| Method | Path            | Auth    | Description           |
| ------ | --------------- | ------- | --------------------- |
| POST   | /               | Admin   | Create a location     |
| GET    | /               | Private | List all locations    |
| GET    | /:id            | Private | Get location by ID    |
| PUT    | /:id            | Admin   | Update a location     |
| PUT    | /:id/activate   | Admin   | Activate a location   |
| PUT    | /:id/deactivate | Admin   | Deactivate a location |

---

### Clients — `/api/v1/clients`

| Method | Path               | Auth                                        | Description                                  |
| ------ | ------------------ | ------------------------------------------- | -------------------------------------------- |
| POST   | /                  | Admin, Office Staff                         | Create a client record                       |
| GET    | /                  | Admin, Veterinarian, Vet Tech, Office Staff | List all clients                             |
| GET    | /:id               | Admin, Veterinarian, Vet Tech, Office Staff | Get client by ID                             |
| PUT    | /:id               | Admin, Office Staff                         | Update a client record                       |
| PUT    | /:id/activate      | Admin                                       | Activate a client record                     |
| PUT    | /:id/deactivate    | Admin                                       | Deactivate a client record                   |
| POST   | /:id/invite-portal | Admin                                       | Send pet owner portal invite to client email |

---

### Patients — `/api/v1/patients`

| Method | Path              | Auth                                        | Description                              |
| ------ | ----------------- | ------------------------------------------- | ---------------------------------------- |
| POST   | /                 | Admin, Veterinarian, Vet Tech               | Create a patient record                  |
| GET    | /                 | Admin, Veterinarian, Vet Tech, Office Staff | List all patients                        |
| GET    | /:id              | Admin, Veterinarian, Vet Tech, Office Staff | Get patient by ID                        |
| PUT    | /:id              | Admin, Veterinarian, Vet Tech               | Update a patient record                  |
| PUT    | /:id/deceased     | Admin, Veterinarian                         | Mark patient as deceased                 |
| GET    | /:id/timeline     | Admin, Veterinarian, Vet Tech               | Get full clinical timeline for a patient |
| POST   | /:id/photo        | Admin, Veterinarian, Vet Tech, Office Staff | Upload a patient photo                   |
| DELETE | /:id/photo        | Admin, Veterinarian, Vet Tech, Office Staff | Clear a patient photo                    |
| GET    | /client/:clientId | Admin, Veterinarian, Vet Tech, Office Staff | List patients by client                  |

---

### Appointments — `/api/v1/appointments`

| Method | Path                | Auth                                        | Description                  |
| ------ | ------------------- | ------------------------------------------- | ---------------------------- |
| POST   | /                   | Admin, Veterinarian, Office Staff           | Create an appointment        |
| GET    | /                   | Admin, Veterinarian, Vet Tech, Office Staff | List all appointments        |
| GET    | /:id                | Admin, Veterinarian, Vet Tech, Office Staff | Get appointment by ID        |
| PUT    | /:id                | Admin, Veterinarian, Office Staff           | Update an appointment        |
| PUT    | /:id/status         | Admin, Veterinarian, Office Staff           | Update appointment status    |
| DELETE | /:id                | Admin                                       | Delete an appointment        |
| GET    | /patient/:patientId | Private                                     | List appointments by patient |

---

### Visits — `/api/v1/visits`

| Method | Path                | Auth                                                   | Description                                    |
| ------ | ------------------- | ------------------------------------------------------ | ---------------------------------------------- |
| POST   | /                   | Admin, Veterinarian, Vet Tech                          | Create a visit record                          |
| GET    | /                   | Admin, Veterinarian, Vet Tech                          | List all visits                                |
| GET    | /:id                | Admin, Veterinarian, Vet Tech                          | Get visit by ID                                |
| PUT    | /:id                | Admin, Veterinarian, Vet Tech                          | Update a visit record                          |
| PUT    | /:id/sign-off       | Admin, Veterinarian (rendering provider or admin only) | Sign off on the encounter                      |
| PUT    | /:id/reopen         | Admin, Veterinarian, Vet Tech                          | Reopen a signed-off encounter                  |
| GET    | /:id/pdf            | Admin, Veterinarian, Vet Tech                          | Generate and stream a PDF of the visit summary |
| GET    | /patient/:patientId | Admin, Veterinarian, Vet Tech                          | List visits by patient                         |

---

### Vaccinations — `/api/v1/vaccinations`

| Method | Path                | Auth                                        | Description                                                                         |
| ------ | ------------------- | ------------------------------------------- | ----------------------------------------------------------------------------------- |
| POST   | /                   | Admin, Veterinarian, Vet Tech               | Record a vaccination                                                                |
| GET    | /                   | Admin, Veterinarian, Vet Tech               | List all vaccination records                                                        |
| GET    | /:id                | Admin, Veterinarian, Vet Tech               | Get vaccination record by ID                                                        |
| PUT    | /:id                | Admin, Veterinarian, Vet Tech, Office Staff | Update a vaccination record; Office Staff limited to billing fields only            |
| PUT    | /:id/post           | Admin, Veterinarian, Vet Tech, Office Staff | Post the vaccination to the charge ledger; requires `unit_price` to be set          |
| PUT    | /:id/unpost         | Admin, Veterinarian, Vet Tech, Office Staff | Remove the vaccination from the charge ledger; blocked if payment allocations exist |
| DELETE | /:id                | Admin                                       | Delete a vaccination record                                                         |
| GET    | /patient/:patientId | Admin, Veterinarian, Vet Tech               | List vaccinations by patient                                                        |

---

### Prescriptions — `/api/v1/prescriptions`

| Method | Path                | Auth                                        | Description                                                                          |
| ------ | ------------------- | ------------------------------------------- | ------------------------------------------------------------------------------------ |
| POST   | /                   | Admin, Veterinarian                         | Create a prescription                                                                |
| GET    | /                   | Admin, Veterinarian                         | List all prescriptions                                                               |
| GET    | /:id                | Admin, Veterinarian                         | Get prescription by ID                                                               |
| PUT    | /:id                | Admin, Veterinarian, Office Staff           | Update a prescription; Office Staff limited to billing fields only                   |
| PUT    | /:id/status         | Admin, Veterinarian                         | Update prescription status                                                           |
| PUT    | /:id/post           | Admin, Veterinarian, Vet Tech, Office Staff | Post the prescription to the charge ledger; requires `unit_price` to be set          |
| PUT    | /:id/unpost         | Admin, Veterinarian, Vet Tech, Office Staff | Remove the prescription from the charge ledger; blocked if payment allocations exist |
| GET    | /patient/:patientId | Admin, Veterinarian                         | List prescriptions by patient                                                        |

---

### Diagnoses — `/api/v1/diagnoses`

| Method | Path                | Auth                | Description               |
| ------ | ------------------- | ------------------- | ------------------------- |
| POST   | /                   | Admin, Veterinarian | Record a diagnosis        |
| GET    | /                   | Admin, Veterinarian | List all diagnoses        |
| GET    | /:id                | Admin, Veterinarian | Get diagnosis by ID       |
| PUT    | /:id                | Admin, Veterinarian | Update a diagnosis        |
| GET    | /patient/:patientId | Admin, Veterinarian | List diagnoses by patient |

---

### Lab Orders — `/api/v1/lab-orders`

| Method | Path                | Auth                                        | Description                                                                       |
| ------ | ------------------- | ------------------------------------------- | --------------------------------------------------------------------------------- |
| POST   | /                   | Admin, Veterinarian, Vet Tech               | Record a lab order                                                                |
| GET    | /                   | Admin, Veterinarian, Vet Tech               | List all lab orders                                                               |
| GET    | /:id                | Admin, Veterinarian, Vet Tech               | Get lab order by ID                                                               |
| PUT    | /:id                | Admin, Veterinarian, Vet Tech, Office Staff | Update a lab order; Office Staff limited to billing fields only                   |
| PUT    | /:id/post           | Admin, Veterinarian, Vet Tech, Office Staff | Post the lab order to the charge ledger; requires `unit_price` to be set          |
| PUT    | /:id/unpost         | Admin, Veterinarian, Vet Tech, Office Staff | Remove the lab order from the charge ledger; blocked if payment allocations exist |
| GET    | /patient/:patientId | Admin, Veterinarian, Vet Tech               | List lab orders by patient                                                        |

---

### Service Items — `/api/v1/services`

Service items are created in an unposted state (`is_posted=false`) and must be
explicitly posted to appear on the client ledger and statements.

| Method | Path                | Auth                                        | Description                                                                          |
| ------ | ------------------- | ------------------------------------------- | ------------------------------------------------------------------------------------ |
| POST   | /                   | Admin, Veterinarian, Vet Tech, Office Staff | Record a service item (created unposted)                                             |
| GET    | /                   | Admin, Veterinarian, Vet Tech, Office Staff | List all service items                                                               |
| GET    | /:id                | Admin, Veterinarian, Vet Tech, Office Staff | Get service item by ID                                                               |
| PUT    | /:id                | Admin, Veterinarian, Vet Tech, Office Staff | Update a service item                                                                |
| PUT    | /:id/post           | Admin, Veterinarian, Vet Tech, Office Staff | Post the service item to the charge ledger                                           |
| PUT    | /:id/unpost         | Admin, Veterinarian, Vet Tech, Office Staff | Remove the service item from the charge ledger; blocked if payment allocations exist |
| DELETE | /:id                | Admin                                       | Delete a service item                                                                |
| GET    | /client/:clientId   | Admin, Veterinarian, Vet Tech, Office Staff | List service items by client                                                         |
| GET    | /patient/:patientId | Admin, Veterinarian, Vet Tech, Office Staff | List service items by patient                                                        |
| GET    | /visit/:visitId     | Admin, Veterinarian, Vet Tech, Office Staff | List service items by visit                                                          |

---

### Invoices — `/api/v1/invoices`

Invoices are generated on-the-fly from the charge and payment ledger. No invoice
documents are stored — every request reflects the current ledger state.

**Optional query parameters (all endpoints):** `visit_id` — scope statement to
charges linked to a specific visit; `date_from` / `date_to` — ISO date range
applied to charge `createdAt`.

| Method | Path                    | Auth                                        | Description                                                               |
| ------ | ----------------------- | ------------------------------------------- | ------------------------------------------------------------------------- |
| GET    | /ledger-summary         | Admin, Veterinarian, Vet Tech, Office Staff | Aggregated metrics for the ledger landing page (all four card stats)      |
| GET    | /dashboard              | Admin, Veterinarian, Vet Tech, Office Staff | Billing dashboard stats (balances, unposted count, payments this month)   |
| GET    | /balances               | Admin, Veterinarian, Vet Tech, Office Staff | Clients with outstanding balances                                         |
| GET    | /client/:clientId       | Admin, Veterinarian, Vet Tech, Office Staff | Generate current statement for a client (all posted charges and payments) |
| GET    | /client/:clientId/pdf   | Admin, Veterinarian, Vet Tech, Office Staff | Generate and stream a PDF statement for a client                          |
| GET    | /patient/:patientId     | Admin, Veterinarian, Vet Tech, Office Staff | Generate statement scoped to a single patient                             |
| GET    | /patient/:patientId/pdf | Admin, Veterinarian, Vet Tech, Office Staff | Generate and stream a PDF statement scoped to a patient                   |

> Responses include all posted charges drawn from the `Charge` collection
> (status: `posted`), plus all recorded payments; computed subtotals, tax totals,
> and current balance. No data is written to the database by these endpoints.
> `GET /ledger-summary` returns `{ unposted_count, unposted_sum, outstanding_charges_count,
outstanding_charges_sum, unallocated_payments_count, unallocated_payments_sum,
outstanding_balance, clients_with_balances_count }` — a single-request aggregate
> across all four source collections and the payment ledger.
> `GET /dashboard` returns `{ outstanding_balance, payments_this_month, clients_with_balances_count }`.
> `GET /balances` returns an array of clients with non-zero balances including
> `total_charges`, `total_payments`, and `balance_due`.

---

### Payments — `/api/v1/payments`

| Method | Path              | Auth                                        | Description                                                                                                                                      |
| ------ | ----------------- | ------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| POST   | /                 | Admin, Veterinarian, Vet Tech, Office Staff | Record a payment                                                                                                                                 |
| GET    | /                 | Admin, Veterinarian, Vet Tech, Office Staff | List all payments                                                                                                                                |
| GET    | /unallocated      | Admin, Veterinarian, Vet Tech, Office Staff | Paginated list of recorded payments with remaining unallocated funds (`?page`, `?limit`); annotates each with `remaining` and `allocated` fields |
| GET    | /:id              | Admin, Veterinarian, Vet Tech, Office Staff | Get payment by ID                                                                                                                                |
| PUT    | /:id              | Admin                                       | Update a payment (notes only)                                                                                                                    |
| PUT    | /:id/void         | Admin                                       | Void a payment                                                                                                                                   |
| GET    | /client/:clientId | Admin, Veterinarian, Vet Tech, Office Staff | List payments by client                                                                                                                          |

> No DELETE endpoint. Voiding a payment (`status → voided`) excludes it from all
> balance computations. The live balance is always derived at query time.
> `GET /unallocated` uses a `$lookup` aggregate against `PaymentAllocation` to identify
> payments where `amount > sum(allocations)`. Response shape: `{ data, total, page, pages }`.

---

### Payment Allocations — `/api/v1/allocations`

| Method | Path                | Auth                                        | Description                                                                                                   |
| ------ | ------------------- | ------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| POST   | /                   | Admin, Veterinarian, Vet Tech, Office Staff | Create an allocation (link a payment to a charge)                                                             |
| POST   | /auto               | Admin, Veterinarian, Vet Tech, Office Staff | Auto-allocate: automatically distribute a payment's unallocated funds across outstanding charges for a client |
| POST   | /auto-by-payment    | Admin, Veterinarian, Vet Tech, Office Staff | Auto-allocate by payment ID: apply a specific payment's unallocated funds across outstanding charges          |
| GET    | /payment/:paymentId | Admin, Veterinarian, Vet Tech, Office Staff | List allocations for a payment                                                                                |
| GET    | /charge/:chargeId   | Admin, Veterinarian, Vet Tech, Office Staff | List allocations against a specific charge                                                                    |
| GET    | /client/:clientId   | Admin, Veterinarian, Vet Tech, Office Staff | List all allocations for a client                                                                             |
| GET    | /:id                | Admin, Veterinarian, Vet Tech, Office Staff | Get allocation by ID                                                                                          |
| DELETE | /:id                | Admin                                       | Delete an allocation (data-correction only — see note)                                                        |

> Allocations cannot cross clients — `charge.client_id` must equal
> `payment.client_id`. Deletion is available for data-correction by Admin only;
> the preferred correction mechanism is a reversing entry with a negative `amount`.

---

### Charges — `/api/v1/charges`

Query endpoints against the `Charge` ledger, plus a correction endpoint. Charges are
created only by posting a source record via its `PUT /:id/post` endpoint — no direct
POST or DELETE is available on this resource.

| Method | Path                | Auth                                        | Description                                                                                                                                                                                     |
| ------ | ------------------- | ------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| GET    | /                   | Admin, Veterinarian, Vet Tech, Office Staff | Paginated charge list (`?page`, `?limit` default 25, `?status`, `?client_id`, `?patient_id`, `?visit_id`, `?patient_name`, `?date_from`, `?date_to`). Response: `{ data, total, page, pages }`. |
| GET    | /:id                | Admin, Veterinarian, Vet Tech, Office Staff | Get charge by ID                                                                                                                                                                                |
| GET    | /client/:clientId   | Admin, Veterinarian, Vet Tech, Office Staff | List charges for a client                                                                                                                                                                       |
| GET    | /patient/:patientId | Admin, Veterinarian, Vet Tech, Office Staff | List charges for a patient                                                                                                                                                                      |
| GET    | /visit/:visitId     | Admin, Veterinarian, Vet Tech, Office Staff | List charges for a visit                                                                                                                                                                        |
| GET    | /unposted           | Admin, Veterinarian, Vet Tech, Office Staff | Aggregated list of unposted records across all four source types                                                                                                                                |
| POST   | /post-all           | Admin                                       | Bulk-post all currently unposted records for a client or practice                                                                                                                               |
| PATCH  | /:id/correct        | Admin                                       | Correct billing fields (quantity, unit_price, is_taxable, tax_rate) on a posted charge. Blocked if any payment allocation exists (409).                                                         |

> Charges are minted automatically when a source record is posted. All `GET /`
> responses annotate each charge with a derived `remaining_balance` field
> (`total_amount − sum(allocations)`). Only records with `status: "posted"` are active
> on the ledger. `GET /` supports server-side pagination; `?patient_name` performs a
> case-insensitive regex lookup against the Patient collection.

---

### Code Catalog — `/api/v1/codes`

A lookup resource for clinical and administrative codes. Clinical staff use `GET /`
with query parameters to search for codes when documenting encounters. Admins manage the catalog content.

**Query parameters for `GET /`:** `code_type` (filter by type), `system` (filter by
coding system), `q` (keyword search across `code` and `description`),
`is_active` (default `true`), `as_of` (ISO date — return only codes effective on that
date; default: today; pass `all` to skip the date filter).

| Method | Path            | Auth                                        | Description                        |
| ------ | --------------- | ------------------------------------------- | ---------------------------------- |
| POST   | /               | Admin                                       | Create a code catalog entry        |
| GET    | /               | Admin, Veterinarian, Vet Tech, Office Staff | List / search code catalog entries |
| GET    | /:id            | Admin, Veterinarian, Vet Tech, Office Staff | Get a code catalog entry by ID     |
| PUT    | /:id            | Admin                                       | Update a code catalog entry        |
| PUT    | /:id/activate   | Admin                                       | Activate a code catalog entry      |
| PUT    | /:id/deactivate | Admin                                       | Deactivate a code catalog entry    |
| DELETE | /:id            | Admin                                       | Delete a code catalog entry        |

---

### Documents — `/api/v1/documents`

| Method | Path                | Auth                                        | Description               |
| ------ | ------------------- | ------------------------------------------- | ------------------------- |
| POST   | /                   | Admin, Veterinarian, Vet Tech, Office Staff | Upload a document         |
| GET    | /                   | Admin, Veterinarian, Vet Tech               | List all documents        |
| GET    | /:id                | Admin, Veterinarian, Vet Tech, Office Staff | Get document by ID        |
| PUT    | /:id                | Admin, Veterinarian, Vet Tech               | Update document metadata  |
| DELETE | /:id                | Admin                                       | Delete a document         |
| GET    | /patient/:patientId | Private                                     | List documents by patient |
| GET    | /client/:clientId   | Private                                     | List documents by client  |

---

### Reporting — `/api/v1/reports`

| Method | Path                    | Auth                          | Description                                                                  |
| ------ | ----------------------- | ----------------------------- | ---------------------------------------------------------------------------- |
| GET    | /appointments           | Admin, Veterinarian           | Appointment counts by status, type, provider, and location over a date range |
| GET    | /vaccinations-due       | Admin, Veterinarian, Vet Tech | Patients with vaccinations due or overdue                                    |
| GET    | /prescriptions-due      | Admin, Veterinarian, Vet Tech | Patients with active prescriptions expiring soon or past end date            |
| GET    | /patient-activity       | Admin, Veterinarian           | Patient visit frequency and last visit date                                  |
| GET    | /services-rendered      | Admin                         | Service items rendered by type over a date range                             |
| GET    | /vaccinations-rendered  | Admin                         | Vaccinations administered by type over a date range                          |
| GET    | /prescriptions-rendered | Admin                         | Prescriptions written by medication and provider over a date range           |
| GET    | /lab-orders-rendered    | Admin                         | Lab orders by test name over a date range                                    |
| GET    | /revenue-summary        | Admin                         | Total charges, payments received, and outstanding balances over a date range |
| GET    | /top-diagnoses          | Admin, Veterinarian           | Most frequent diagnoses over a date range                                    |
| GET    | /unposted-charges       | Admin                         | Summary of all unposted charges across all source types                      |
| GET    | /outstanding-charges    | Admin                         | All posted charges with remaining unallocated balances                       |
| GET    | /payments               | Admin                         | Payment totals and method breakdown over a date range                        |
| GET    | /audit-log              | Admin                         | Full audit log across all resources                                          |

---

### Pet Owner Portal — `/api/v1/portal`

| Method | Path                                     | Auth      | Description                                                          |
| ------ | ---------------------------------------- | --------- | -------------------------------------------------------------------- |
| GET    | /client                                  | Pet Owner | View own client profile                                              |
| PATCH  | /client                                  | Pet Owner | Update own client profile (contact details)                          |
| GET    | /patients                                | Pet Owner | List own pets                                                        |
| GET    | /patients/:id                            | Pet Owner | Get own pet profile and health summary                               |
| GET    | /patients/:id/appointments               | Pet Owner | List upcoming and past appointments for a pet                        |
| GET    | /patients/:id/vaccinations               | Pet Owner | List vaccination records and due dates for a pet                     |
| GET    | /patients/:id/visits                     | Pet Owner | List visit summaries for a pet (no raw SOAP notes)                   |
| GET    | /patients/:patientId/visits/:visitId/pdf | Pet Owner | Download a PDF summary of a single visit                             |
| GET    | /patients/:id/prescriptions              | Pet Owner | List active prescriptions for a pet                                  |
| GET    | /patients/:id/lab-orders                 | Pet Owner | List lab order results for a pet                                     |
| GET    | /patients/:id/services                   | Pet Owner | List posted service items for a pet                                  |
| GET    | /patients/:id/diagnoses                  | Pet Owner | List diagnoses for a pet                                             |
| GET    | /statement                               | Pet Owner | Outstanding balance and full posted charge/payment ledger for client |

> Portal routes enforce that the authenticated pet owner's `User._id` matches the
> `Client.portal_user_id` of the patient's primary client. Requests for other clients' pets
> return HTTP 403. No clinical write operations are available via the portal.

---

### Dashboard — `/api/v1/dashboard`

| Method | Path   | Auth                                        | Description                                                                                                                                                                    |
| ------ | ------ | ------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| GET    | /stats | Admin, Veterinarian, Vet Tech, Office Staff | Aggregated dashboard statistics: active patients, today's appointments, vaccinations due, open visits, revenue metrics, appointment trend charts, and today's appointment list |

> Accepts an optional `?tz` query parameter (IANA timezone string) to compute
> "today" and month boundaries in the client's local time. Falls back to UTC if
> the parameter is absent or invalid.
>
> Response includes: `activePatients`, `todayAppointments`, `vaccinationsDue`,
> `openVisits`, `newPatientsThisMonth`, `appointmentsRemaining`, `overdueVaccinations`,
> `visitsOpenedToday`, `cancelledOrNoShow`, `appointmentsByDay` (14-day trend),
> `appointmentsByType`, `paymentsByDay`, `revenueByCategory`, `chargesThisMonth`,
> `paymentsThisMonth`, and `todayAppts` (today's appointment list with patient names).

---

### Practice Settings — `/api/v1/practice-settings`

| Method | Path    | Auth    | Description                                                                                 |
| ------ | ------- | ------- | ------------------------------------------------------------------------------------------- |
| GET    | /public | Public  | Returns `practice_name` and `logo_url` only (unauthenticated — used by portal login screen) |
| GET    | /       | Private | Get full practice settings                                                                  |
| PUT    | /       | Admin   | Update practice settings (name, address, phone, etc.)                                       |
| POST   | /logo   | Admin   | Upload practice logo (max 5 MB, JPEG/PNG)                                                   |
| DELETE | /logo   | Admin   | Clear the practice logo                                                                     |

---

## 7. Practice Admin Interface

The admin interface is a React single-page application served at the application root
and protected by authentication. It uses Bootstrap 5 for layout and components. Access
to pages and actions is gated by the authenticated user's role.

### Pages and Flows

#### Authentication

- Login page — email and password form; redirects to dashboard on success; displays
  inline validation errors
- Logout — clears JWT cookie and redirects to login

#### Dashboard

- Summary cards: total active patients, today's appointments, vaccinations due in
  the next 30 days, open visits
- Quick links to today's appointment schedule and patient search
- Location filter (accessible to all staff)

#### User Management (Admin only)

- Paginated list of users showing name, email, role, status, last updated
- Create user form (email, password, role) — Person profile form follows immediately
  on creation
- Edit user: role, active status
- Activate / deactivate toggle

> User accounts are never permanently deleted. Deactivation is the only removal
> mechanism, preserving historical audit trail integrity.

#### My Profile

- View and edit own Person profile (name, suffix)
- Accessible to all authenticated staff roles

#### Locations (Admin only)

- List of practice locations with name, address, status, last updated
- Create / edit location form with inline validation
- Activate / deactivate toggle

#### Clients

- Paginated, searchable list with name, email, phone, active status, last updated
- Create / edit form with inline validation
- View client pets linked to the client record
- Activate / deactivate toggle
- Invite client to pet owner portal (sends invite link to client email)

#### Patients

- Paginated, searchable list with patient name, species, breed, client name, location,
  active status
- Create / edit form with inline validation (linked to a primary client at creation;
  additional clients can be associated after creation)
- Patient detail view showing primary client, additional clients, primary location,
  and quick-links to all clinical records
- Patient photo upload: staff can upload a JPEG/PNG photo for the patient record;
  photo is resized and stored under `/uploads/`
- Mark patient as deceased (requires confirmation)
- Full clinical timeline view: visits, vaccinations, prescriptions, diagnoses, lab
  results, documents in reverse chronological order

#### Appointments

- Calendar view (day, week, month) and list view, filterable by location, provider,
  status, and appointment type
- Create / edit form: patient, client, provider, location, date/time, duration, type,
  reason
- Status update workflow: scheduled → confirmed → checked-in → being-seen → checked-out
  (or cancelled / no-show)
- Link appointment to a new visit record directly from the appointment detail view

#### Visit Records

- List view filterable by date range, location, provider, and patient
- Create / edit form with vitals fields and SOAP note sections (subjective, objective,
  assessment, plan) and additional notes
- Add vaccinations, prescriptions, diagnoses, lab orders, and service items from
  within the visit record form
- Sign Off action (rendering provider or admin only): requires confirmation; saves all
  current notes and locks the encounter (`signed-off`)
- Reopen action (any clinical staff with visit-edit access): requires confirmation;
  returns the encounter to `in-progress` and unlocks it for editing

#### Vaccinations

- List view filterable by patient, date range, vaccine name, and due status
- Create / edit form with fields for vaccine name, manufacturer, lot number, dates,
  and administered-by; includes billing fields (unit price, quantity, taxable flag, tax rate)
- Post / unpost action available per record (Admin, Veterinarian, Vet Tech, Office Staff); posting requires unit price to be set; unpost is blocked when payment allocations exist
- Setting status to `in error` automatically unposts the record and removes it from the ledger
- Overdue indicator for vaccinations where `due_date` is in the past and no newer
  record exists for the same vaccine type

#### Prescriptions

- List view filterable by patient, status, and prescribing provider
- Create / edit form (Veterinarian, Admin only); includes billing fields (unit price, billing quantity, taxable flag, tax rate)
- Post / unpost action available per record (Admin, Veterinarian, Vet Tech, Office Staff); posting requires unit price to be set; unpost is blocked when payment allocations exist
- Office Staff may update billing fields only (unit price, billing quantity, taxable flag, tax rate)
- Status workflow: active → completed / discontinued; `in error` available at any stage; setting `in error` automatically unposts the record
- Display active prescriptions prominently on the patient detail view

#### Diagnoses

- Accessible from within the visit record form and the patient detail view
- Create / edit form with description, optional code, status, and notes
- Status workflow: working → confirmed → resolved; `in error` available at any stage to mark an erroneously recorded diagnosis

#### Lab Orders

- List view filterable by patient, test name, status, and date range
- Create / edit form with test name, result value, units, reference range, status,
  and dates; includes billing fields (unit price, quantity, taxable flag, tax rate)
- Post / unpost action available per record (Admin, Veterinarian, Vet Tech, Office Staff); posting requires unit price to be set; unpost is blocked when payment allocations exist
- Office Staff may update billing fields only (unit price, quantity, taxable flag, tax rate)
- Status workflow: pending → final → corrected; `in error` available at any stage; setting `in error` automatically unposts the record

#### Service Items

- Accessible from within the visit record form and the patient detail view
- Create / edit form with service name, quantity, unit price, taxable flag, and tax rate
- Optional Code Catalog lookup to pre-populate service name, unit price, and tax rate
- New service items are created unposted — a "Post to ledger" action must be taken explicitly
- List view shows charges by client/patient with computed totals per charge, posting status, and posted-by info
- Post / unpost action available per charge (Admin, Veterinarian, Vet Tech, Office Staff); unpost is blocked when payment allocations exist
- Status workflow: `in error` available at any stage to flag an erroneously recorded charge; setting `in error` automatically unposts the charge

#### Ledger (`/admin/ledger`)

The billing ledger is split across four dedicated pages accessible from a landing dashboard:

**Landing page (`/admin/ledger`):**

- Four summary cards driven by `GET /invoices/ledger-summary`: Unposted Charges (count + sum), Outstanding Charges (count + sum of remaining balances), Unallocated Payments (count + sum of unallocated funds), and Outstanding Balance (total across all clients)
- Each card links to its corresponding detail page; the Outstanding Balance card is informational only (the Clients with Balances table is shown directly on the landing page)
- Outstanding Balances table: paginated list of clients with non-zero balance; columns are Client, Total Charges, Total Paid, Balance Due, and a Statement link

**Unposted Charges page (`/admin/ledger/unposted`):**

- Combined list of unposted records across all four source types (service items, vaccinations, prescriptions, lab orders); merged client-side from four parallel API calls
- Filterable by patient name, date from/to; paginated at 25 per page
- Each row shows patient, source type, description, linked visit, date, and amount
- Post action available per row; description is a clickable link to the source record edit modal

**Posted Charges page (`/admin/ledger/charges`):**

- Server-side paginated list of all posted `Charge` documents (25 per page)
- Filter bar: patient name (server-side regex search), date from, date to
- Columns: Patient, Date Posted, Description, Source Type, Visit, Amount, Remaining Balance
- Action buttons per row (shown only when no allocation exists): Unpost, Correct (Admin only), Delete Source Record; Allocate button shown when remaining balance > 0
- Correct action opens a modal to update quantity, unit price, tax settings; previews new total; writes an audit log entry

**Unallocated Payments page (`/admin/ledger/payments/unallocated`):**

- Server-side paginated list of recorded payments with remaining unallocated funds
- Columns: Client, Payment Date, Method, Payment Total, Allocated, Remaining
- Each row links to the Posted Charges page filtered by client to apply the funds

#### Invoices (Statements)

- No stored invoice records — statements are generated on-demand from the live ledger
- "Generate Statement" action available from the client record, patient record, and individual visit record
- Statement view shows all posted charges (`is_posted=true`) across service items, vaccinations, lab orders, and prescriptions; all recorded payments; computed subtotal, tax total, total charges, total payments, and current balance
- Statements can be filtered by date range or scoped to a specific visit
- PDF export streams the statement directly; no file is saved to the server
- Scoping: full client statement (all patients), single-patient statement, or single-visit statement

#### Payments

- Payments are recorded at the client level, not tied to a specific invoice
- Record payment form: client, amount, payment method, date, optional check number or card last four, and notes (Admin, Vet Tech, Office Staff)
- Multiple payments per client are supported; current balance is derived at query time
- Void payment action (Admin only) with confirmation
- Payment history tab on client record showing all payments with current balance

#### Documents

- List view filterable by patient, client, category, and upload date
- File upload form (PDF, JPG, PNG — max 20 MB) with category selection and notes
- Inline document viewer for supported types (PDF, images)
- Delete with confirmation (Admin only)

#### Reporting

- Described in [Section 9](#9-reporting)

#### Practice Settings (Admin only)

- Practice name and contact information (address, phone, email, website) shown in
  admin nav and portal header
- Logo upload for portal branding (displayed in portal header and login screen)
- Logo clear action to remove the current logo

### General Admin UX Requirements

- All forms display inline field-level validation messages
- All destructive actions (delete, deactivate, mark deceased) require a confirmation
  dialog
- Forms display a "last updated by [name] on [date]" audit note where applicable
- All list views support text search and are paginated (default 25 per page)
- All tables are sortable by primary columns
- The interface must be fully responsive and usable on tablet and desktop

---

## 8. Pet Owner Portal

The pet owner portal is an authenticated section of the React application accessible
to clients who have been invited and have created a portal account. It is served at a
dedicated route (e.g., `/portal`) and is separate from the practice admin interface.

A portal account is linked to a `Client` record via `Client.portal_user_id`. The pet
owner can only view records belonging to patients whose `primary_client_id` matches their
linked client.

### Portal Registration Flow

1. Practice staff clicks "Invite to Portal" on a client record.
2. The system sends an email to the client's recorded address with a time-limited
   registration link (token-based, single use).
3. The client follows the link, sets a password, and a `User` account is created with
   `app_role: "pet_owner"`.
4. The `Client.portal_user_id` is populated with the new `User._id`.
5. The client is redirected to the portal dashboard.

### Portal Pages

#### My Client Profile

- View and update own client profile information (name, phone, address)
- Accessible from the portal navigation

#### My Pets

- List of all active patients linked to the authenticated client
- Each pet card shows name, species, breed, age, and a photo placeholder (if uploaded)
- Links to individual pet health summaries

#### Pet Health Summary

- Patient profile: name, species, breed, sex, date of birth or approximate age, color
- Most recent weight and vital signs from the latest completed visit
- Quick stats: last visit date, active prescription count, next vaccination due

#### Appointment History

- Upcoming appointments: date, time, location, provider, appointment type
- Past appointments: date, type, location (last 12 months)
- No ability to request or modify appointments (out of scope for initial release)

#### Vaccination History

- Full list of vaccinations in reverse chronological order
- Each row shows vaccine name, date administered, administered by, and next due date
- Overdue vaccinations are highlighted

#### Visit Summaries

- List of completed visits in reverse chronological order
- Each visit summary shows the date, attending veterinarian, chief complaint, and
  assessment (SOAP assessment field only — no raw subjective, objective, or plan text
  is provided to the portal)
- Linked diagnoses are shown as a list on each visit summary

#### Active Prescriptions

- List of prescriptions with status `active`
- Each row shows medication name, dosage, frequency, route, start date, and prescribing
  veterinarian
- No ability to request refills (out of scope for initial release)

#### Lab Order Results

- List of all lab order results in reverse chronological order
- Each row shows test name, result value, units, reference range, status, and collected/resulted dates
- Read-only; no ability to upload or modify results

#### Services

- List of all posted service items for the client's pets
- Each row shows service name, patient, date, and amount
- Read-only; no ability to add or modify charges

#### Billing Summary

- Displays the current outstanding balance (sum of posted charges minus allocated
  payments for this client)
- List of all posted charges with `is_posted=true`, showing: charge source type
  (service, vaccine, lab result, or prescription), item name, date, total amount,
  total allocated payments, and remaining balance per charge
- Read-only; no payment entry, allocation, or charge modification from the portal

### General Portal UX Requirements

- The portal must be clearly visually distinct from the practice admin interface
- The practice name and logo (from Practice Settings) are displayed in the portal header
- All portal data is read-only; no create/edit/delete actions are available
- The portal must be fully responsive and usable on mobile (≥320px) and desktop

---

## 9. Reporting

Reporting is available to Veterinarian and Admin roles. Reports are
rendered within the admin interface and draw from live MongoDB queries.

### Appointment Reports

| Report                   | Description                                                                                                          |
| ------------------------ | -------------------------------------------------------------------------------------------------------------------- |
| Appointments by Status   | Count of appointments by status (scheduled, confirmed, completed, cancelled, no-show) over a configurable date range |
| Appointments by Type     | Count of appointments by type (wellness, sick, surgery, etc.)                                                        |
| Appointments by Provider | Appointment volume by attending provider                                                                             |
| Appointments by Location | Appointment volume by practice location                                                                              |

### Clinical Reports

| Report                     | Description                                                                                     |
| -------------------------- | ----------------------------------------------------------------------------------------------- |
| Vaccinations Due / Overdue | List of patients with vaccinations due in the next 90 days or past due, grouped by vaccine name |
| Prescriptions Due          | List of active prescriptions approaching or past their end date                                 |
| Patient Activity           | Patients seen over a date range, with last visit date and visit frequency                       |
| Top Diagnoses              | Most frequently recorded diagnoses over a date range                                            |
| Services Rendered          | Service items recorded by name and quantity over a date range (no monetary totals)              |
| Vaccinations Rendered      | Vaccinations administered by vaccine name over a date range                                     |
| Prescriptions Written      | Prescriptions issued by medication name and prescribing provider over a date range              |
| Lab Orders Rendered        | Lab orders recorded by test name over a date range                                              |

### Billing Reports (Admin only)

| Report              | Description                                                                                         |
| ------------------- | --------------------------------------------------------------------------------------------------- |
| Revenue Summary     | Total charges, payments received, and outstanding balances over a configurable date range           |
| Unposted Charges    | Summary count and sum of all records not yet posted to the ledger, across all four source types     |
| Outstanding Charges | All posted charges with remaining unallocated balances, grouped by client                           |
| Payments            | Payment totals and method breakdown (cash, check, credit card, debit card, other) over a date range |

---

### Audit Log Report (Admin only)

A searchable, paginated view of the `AuditLog` collection available exclusively to
admin users. Supports filtering by:

- Resource type (e.g., Patient, Visit, Prescription)
- Specific resource ID (to see the full change history of one record)
- User (to see all changes made by a specific staff member)
- Action (create, update, delete)
- Date range

Each row displays the resource type, resource ID, action, changed by (person display
name), changed at, and an expandable detail view showing the field-level diff
(old value → new value).

### Reporting Requirements

- All reports support date range filtering (default: last 30 days)
- Reports are rendered client-side using data returned from the `/api/v1/reports`
  endpoints
- No third-party analytics SDKs or external data transmission
- Revenue reports (`revenue-summary`) draw from the `Charge` collection (status: `posted`)

---

## 10. Authentication and Authorization

### Overview

- Passwords are hashed with `bcryptjs` (10 rounds)
- JWT is signed with `JWT_SECRET`, expires in 30 days, and is delivered as an
  `httpOnly`, `SameSite=strict` cookie
- `passport-jwt` extracts the token from the `Authorization: Bearer` header
- The `protect` middleware verifies the JWT and populates `req.user`

### Role Enforcement Middleware

A `requireRole(...roles)` middleware factory checks both `req.user.app_role` and
`req.user.staff_role` against an allowed list and returns HTTP 403 if neither field
matches. `staff_role` is fetched fresh from the `Person` collection on every request
(attached by the Passport JWT strategy) so that role changes take effect immediately
without requiring re-authentication. This middleware is applied per-route in addition
to `protect`.

```js
router.post(
  "/",
  protect,
  requireRole("admin", "super user", "veterinarian"),
  createPrescription,
);
```

### Cookie-Based and Header-Based Token Support

The JWT is delivered as an `httpOnly` cookie. Both cookie extraction and
`Authorization: Bearer` header extraction are supported so that both the browser-based
admin interface and any external API consumers work correctly.

### Logout

`POST /api/v1/users/logout` clears the `jwt` cookie.

### Pet Owner Portal Authorization

In addition to JWT authentication, portal routes enforce a resource ownership check:
the authenticated `User._id` must match `Client.portal_user_id` of the requested
patient's client. Requests for other clients' records return HTTP 403 regardless of
authentication status.

---

## 11. Accessibility — WCAG 2.1 AA

Both the practice admin interface and the pet owner portal must conform to WCAG 2.1
Level AA. The following requirements apply throughout.

### Perceivable

- All non-text content has a text alternative (`alt` attributes on images,
  `aria-label` on icon-only buttons)
- Color is never the sole means of conveying information (e.g., overdue vaccination
  indicators include both color and text/icon)
- Text contrast ratio meets a minimum of 4.5:1 for normal text and 3:1 for large text
- All form inputs have visible, persistent labels (not placeholder-only)

### Operable

- All functionality is operable via keyboard alone
- Focus order follows a logical reading sequence
- Focus is always visible with a high-contrast focus ring
- No content flashes more than 3 times per second
- Skip navigation links are provided in the admin layout
- All modal dialogs trap focus correctly and return focus on close

### Understandable

- Form validation errors identify the specific field and describe the error in plain
  language
- All error messages are associated with their field via `aria-describedby`
- Language is declared on the `<html>` element (`lang="en"` by default)
- Confirmation dialogs clearly state the action and its consequence

### Robust

- Semantic HTML elements are used throughout (`<button>`, `<nav>`, `<main>`,
  `<header>`, `<section>`)
- ARIA roles and attributes are used only where native HTML semantics are insufficient
- All interactive components (modals, dropdowns, accordions) implement the correct
  ARIA patterns
- The application is tested with at least one screen reader (NVDA on Windows or
  VoiceOver on macOS) as part of pre-release validation

---

## 12. UI Framework — Bootstrap 5

### Usage

The practice admin interface and pet owner portal are built with Bootstrap 5
(no jQuery dependency). Bootstrap is included as an npm package (`bootstrap` and
`bootstrap-icons`) and its SCSS is imported into the project build to allow theme
customization.

### Customization

A Bootstrap theme file (`src/styles/_theme.scss`) overrides Bootstrap's CSS custom
properties. Theming is defined at build time and is not configurable at runtime.

### Component Usage Guidelines

| Component Type             | Bootstrap Element                                             |
| -------------------------- | ------------------------------------------------------------- |
| Page layout                | Container, Row, Col grid                                      |
| Navigation                 | Navbar, Offcanvas sidebar                                     |
| Forms                      | Form controls with `.form-label`, `.invalid-feedback`         |
| Confirmation dialogs       | Modal                                                         |
| Status badges              | Badge (appointment status, visit status, prescription status) |
| Alerts and inline feedback | Alert with `role="alert"`                                     |
| Patient timeline           | List group                                                    |
| Tables (admin lists)       | Table with `.table-responsive` wrapper                        |
| Loading states             | Spinner with `aria-label`                                     |
| Calendar view              | Custom implementation (no Bootstrap dependency)               |
| Vital signs display        | Card with structured definition list                          |

### Responsive Breakpoints

The practice admin interface targets tablet (≥768px) and desktop (≥1200px) as
primary viewports. The pet owner portal targets all viewports from mobile (≥320px)
upward.

---

## 13. Testing Strategy

### Backend — Jest + Supertest

The backend uses Jest with Supertest for integration testing and `mongodb-memory-server`
for an in-memory MongoDB instance. Tests are located in `backend/tests/` and run with
`npm test`.

#### Test Organization

Each API resource has a dedicated test file:

```text
backend/tests/
  users.test.js
  persons.test.js
  locations.test.js
  clients.test.js
  patients.test.js
  appointments.test.js
  visits.test.js
  vaccinations.test.js
  prescriptions.test.js
  diagnoses.test.js
  lab-orders.test.js
  services.test.js
  documents.test.js
  reports.test.js
  portal.test.js
  charges.test.js
  invoices.test.js
  payments.test.js
  payment-allocations.test.js
  codes.test.js
  dashboard.test.js
  practice-settings.test.js
  audit-log.test.js
  bootstrap-admin.test.js
```

#### Coverage Requirements

Each test file must cover:

- Happy path — successful creation, retrieval, update
- Validation errors — missing required fields, invalid formats, duplicate constraints
- Authentication — protected routes return 401 without a valid token
- Authorization — role-restricted routes return 403 for insufficient roles
- Not found — requests for non-existent resources return 404
- Ownership checks — portal routes return 403 when a pet owner requests another
  client's patient records
- Business rules — e.g., a completed visit cannot be re-opened; a prescription can
  only be created by an authorized role

#### Test Setup Conventions

- `setEnv.js` — sets `JWT_SECRET`, `NODE_ENV=test`, `PORT` before any module is loaded
- `setup.js` — starts `MongoMemoryServer` before all tests, clears all collections
  between each test, disconnects after all tests
- Helper functions within each test file create and authenticate users of the
  appropriate roles as needed

---

### Frontend — Vitest + React Testing Library

The frontend uses Vitest and React Testing Library for unit and integration tests.

#### Frontend Coverage Requirements

- All form components — validation behavior, submission, and error display
- Role-based rendering — components that conditionally render based on user role
- Patient timeline — correct ordering and display of clinical events
- Portal ownership — portal views render only the authenticated client's pets
- Accessibility — `axe-core` via `vitest-axe` on all page-level components to catch
  WCAG violations automatically

### End-to-End

Playwright is used for critical end-to-end flows:

- Admin login, create client, create patient, create appointment, check in, complete
  visit with SOAP notes and a vaccination record
- Portal registration flow: staff sends invite, client registers, client views pet
  health summary
- Role enforcement: confirm a receptionist cannot access visit records or reports

### CI

All tests must pass before any merge to `main`. The test command in `package.json`
is `npm test` in both `backend/` and `frontend/`.

---

## 14. Deployment

### Docker Compose (Self-Hosted)

The repository contains a `docker-compose.yaml` for development and a
`docker-compose.prod.yaml` for production. Each defines four services:

| Service  | Description                     | Dev Port |
| -------- | ------------------------------- | -------- |
| backend  | Node.js/Express API             | 3001     |
| frontend | React app (served via Nginx)    | 3000     |
| mongodb  | MongoDB                         | 27017    |
| caddy    | Reverse proxy (production only) | 80, 443  |

A single `make up` starts the full development stack. A seed script
(`backend/scripts/seed.js`) can be run after first start to populate demo data
including sample clients, patients, and appointments.

> **Security warning:** The seed script creates demo accounts
> (`superuser@example.com`, `member@example.com`) that must be removed before
> production use. Never run the seed script against a production database.

### Production

In production, Caddy handles HTTPS via automatic Let's Encrypt certificate renewal
and routes traffic:

- `/api/*` → Backend (3001)
- All other paths → Frontend (3000)

MongoDB and the backend are not exposed on public ports in production — all traffic
flows through Caddy.

### Environment Variables

Documented in `.env.sample` at the repository root. Required variables:

| Variable           | Description                                    |
| ------------------ | ---------------------------------------------- |
| `MONGO_HOST`       | MongoDB hostname                               |
| `MONGO_USERNAME`   | MongoDB username                               |
| `MONGO_PASSWORD`   | MongoDB password                               |
| `MONGO_DATABASE`   | MongoDB database name                          |
| `JWT_SECRET`       | Secret for JWT signing (minimum 32 characters) |
| `NODE_ENV`         | `development` \| `production`                  |
| `FRONTEND_URL`     | Allowed CORS origin for the frontend           |
| `PORT`             | API server port (default 3001)                 |
| `LOG_LEVEL`        | Winston log level (default `info`)             |
| `ADMIN_EMAIL`      | Email for the seeded admin account             |
| `ADMIN_PASSWORD`   | Password for the seeded admin account          |
| `ADMIN_FIRST_NAME` | First name for the seeded admin person profile |
| `ADMIN_LAST_NAME`  | Last name for the seeded admin person profile  |
| `DOMAIN`           | Production domain name (used by Caddy)         |
| `CADDY_TLS_EMAIL`  | Email address for Let's Encrypt (production)   |

### Health Check Endpoint

`GET /health` returns `{ "status": "ok" }` and HTTP 200. Used by Docker health
checks and uptime monitoring.

### Observability

- Structured JSON logging via Winston — log level configurable via `LOG_LEVEL` env var
- Unhandled errors are logged with stack trace in development; stack is omitted in
  production (`NODE_ENV=production`)

---

## 15. Open Source and Licensing

- License: AGPL-3.0-only
- Any deployment of OpenVetra (including managed hosting) that modifies the source
  code must make those modifications available under the same license
- The repository includes `LICENSE`, `README.md`, `CONTRIBUTING.md`, `SECURITY.md`,
  and `CODE_OF_CONDUCT.md`
- `CONTRIBUTING.md` documents the development workflow, test requirements, and the
  process for proposing that custom work be generalized and merged into the core project
- `SECURITY.md` documents the vulnerability reporting process and responsible disclosure
  expectations
- A `CODE_OF_CONDUCT.md` is included following the Contributor Covenant 2.0 to set
  community expectations

---

## 16. Out of Scope / Future Phases

The following items are explicitly out of scope for the initial release and are noted
for future consideration:

| Feature                                 | Notes                                                                                                          |
| --------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| Payment processing and invoicing        | No payment transactions are processed; ServiceItem tracks services rendered for informational purposes only    |
| Insurance and claim submission          | Out of scope for initial release                                                                               |
| Telemedicine / video consultation       | Potential Phase 2                                                                                              |
| Native mobile applications              | Portal and admin interface are mobile-responsive; native apps are a separate workstream                        |
| DICOM medical imaging                   | Imaging files can be uploaded as Documents; a dedicated DICOM viewer is a future phase                         |
| Laboratory system integrations          | Lab results are entered manually; direct HL7 or lab API integration is a future phase                          |
| Prescription e-prescribing              | Prescriptions are recorded in the system; e-prescribing transmission is out of scope                           |
| Controlled substance DEA reporting      | Out of scope                                                                                                   |
| SSO / SAML / OAuth login                | Admin and portal login uses email/password + JWT for initial release                                           |
| Multi-language / i18n support           | English only for initial release                                                                               |
| Appointment booking for pet owners      | Portal is read-only for initial release; self-service appointment requests are a Phase 2 candidate             |
| Prescription refill requests via portal | Read-only portal for initial release                                                                           |
| Automated vaccination reminder emails   | Vaccination due dates are surfaced in the portal and via reports; automated email reminders are a future phase |
| Multi-tenant / SaaS architecture        | Architecture is intentionally single-instance                                                                  |
| Webhook or API push integrations        | Future capability for third-party system integrations                                                          |
