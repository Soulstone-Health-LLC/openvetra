import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import PatientCard from "../components/common/PatientCard.jsx";

// PatientCard uses ActionMenu and react-router Link
vi.mock("./ActionMenu.jsx", () => ({ default: () => null }));

const basePatient = {
  _id: "p1",
  name: "Buddy",
  species: "canine",
  breed: "Golden Retriever",
  sex: "male",
  is_altered: true,
  is_active: true,
  is_deceased: false,
  date_of_birth: "2020-01-01T00:00:00.000Z",
};

const setup = (patient = basePatient, props = {}) =>
  render(
    <MemoryRouter>
      <PatientCard patient={patient} {...props} />
    </MemoryRouter>,
  );

describe("PatientCard", () => {
  it("renders the patient name", () => {
    setup();
    expect(screen.getByText("Buddy")).toBeInTheDocument();
  });

  it("renders species and breed", () => {
    setup();
    expect(screen.getByText(/canine.*golden retriever/i)).toBeInTheDocument();
  });

  it("renders Neutered Male for altered male patient", () => {
    setup();
    expect(screen.getByText(/neutered male/i)).toBeInTheDocument();
  });

  it("renders primary client link when primaryClient is provided", () => {
    setup(basePatient, {
      primaryClient: { _id: "c1", name: "John Doe" },
    });
    expect(screen.getByRole("link", { name: /john doe/i })).toBeInTheDocument();
  });

  it("renders location name when provided", () => {
    setup(basePatient, { locationName: "Main Clinic" });
    expect(screen.getByText("Main Clinic")).toBeInTheDocument();
  });

  it("renders Inactive badge for inactive patients", () => {
    setup({ ...basePatient, is_active: false });
    expect(screen.getByText(/inactive/i)).toBeInTheDocument();
  });

  it("renders Deceased badge for deceased patients", () => {
    setup({ ...basePatient, is_deceased: true, deceased_date: "2024-01-01" });
    expect(screen.getByText(/deceased/i)).toBeInTheDocument();
  });
});
