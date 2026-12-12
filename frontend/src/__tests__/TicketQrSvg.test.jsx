import { render, screen } from "@testing-library/react";
import { describe, it, expect } from "vitest";
import TicketQrSvg from "../components/TicketQrSvg";

describe("TicketQrSvg Component", () => {
  it("renders accessible QR SVG for a booking seed", () => {
    render(<TicketQrSvg seed="STAGEPASS-BOOKING-42" />);
    const svg = screen.getByLabelText("Digital Ticket QR");
    expect(svg).toBeTruthy();
    expect(svg.querySelectorAll("rect").length).toBeGreaterThan(20);
  });
});
