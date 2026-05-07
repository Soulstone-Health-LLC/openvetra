import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import NotFoundPage from "../pages/NotFoundPage.jsx";

const setup = () =>
  render(
    <MemoryRouter>
      <NotFoundPage />
    </MemoryRouter>,
  );

describe("NotFoundPage", () => {
  it("renders a 404 heading", () => {
    setup();
    expect(screen.getByRole("heading", { name: /404/i })).toBeInTheDocument();
  });

  it("renders 'Page not found' text", () => {
    setup();
    expect(screen.getByText(/page not found/i)).toBeInTheDocument();
  });

  it("renders a link back to home pointing to '/'", () => {
    setup();
    const link = screen.getByRole("link", { name: /back to home/i });
    expect(link).toBeInTheDocument();
    expect(link).toHaveAttribute("href", "/");
  });
});
