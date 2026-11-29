import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { BlogBody } from "./BlogBody";

describe("BlogBody", () => {
  it("renders headings, lists, bold and links, and never HTML", () => {
    const { container } = render(
      <BlogBody
        body={
          "## Roads update\n\n- Patched **12** potholes\n- See https://example.org/report.\n\n<img src=x onerror=alert(1)>"
        }
      />,
    );
    expect(screen.getByRole("heading", { level: 2, name: "Roads update" })).toBeInTheDocument();
    expect(screen.getAllByRole("listitem")).toHaveLength(2);
    expect(container.querySelector("strong")).toHaveTextContent("12");
    const link = screen.getByRole("link", { name: "https://example.org/report" });
    expect(link).toHaveAttribute("rel", "noopener noreferrer nofollow");
    expect(container.querySelector("img")).toBeNull();
    expect(screen.getByText("<img src=x onerror=alert(1)>")).toBeInTheDocument();
  });

  it("does not link a javascript: URL", () => {
    render(<BlogBody body="Click javascript:alert(1) now and long enough." />);
    expect(screen.queryByRole("link")).toBeNull();
  });
});
