import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import ETicketModal from "../components/ETicketModal";
import Tilt3DCard from "../components/ui/Tilt3DCard";

describe("Tilt3DCard & 3D ETicketModal", () => {
  it("applies 3D rotateX/rotateY transform on mouse move and resets on mouse leave", () => {
    render(
      <Tilt3DCard maxTilt={10}>
        <div>3D Content</div>
      </Tilt3DCard>
    );

    const wrapper = screen.getByTestId("tilt-3d-card");
    wrapper.getBoundingClientRect = () => ({
      left: 0,
      top: 0,
      width: 200,
      height: 100,
      right: 200,
      bottom: 100,
    });

    fireEvent.mouseMove(wrapper, { clientX: 200, clientY: 0 });
    expect(wrapper.style.transform).toContain("perspective(1000px)");
    expect(wrapper.style.transform).toContain("rotateX(10.00deg)");
    expect(wrapper.style.transform).toContain("rotateY(10.00deg)");

    fireEvent.mouseLeave(wrapper);
    expect(wrapper.style.transform).toContain("rotateX(0deg)");
    expect(wrapper.style.transform).toContain("rotateY(0deg)");
  });

  it("flips ETicketModal between front QR pass and back verification details in 3D", () => {
    render(
      <ETicketModal
        booking={{
          id: 42,
          user_id: 7,
          event_id: 3,
          tickets: 2,
          total_price: 2000,
          booked_at: "2026-12-12T10:00:00Z",
          status: "confirmed",
          event: {
            id: 3,
            event_code: "EVT-103",
            name: "Comedy Night",
            venue: "Delhi",
            date_time: "2026-12-20T19:00:00Z",
          },
        }}
        holder="mihir@example.com"
        onClose={vi.fn()}
      />
    );

    const flipper = screen.getByTestId("eticket-3d-flipper");
    expect(flipper.style.transform).toBe("rotateY(0deg)");

    fireEvent.click(screen.getByRole("button", { name: /Flip to Verification Details/ }));
    expect(flipper.style.transform).toBe("rotateY(180deg)");

    fireEvent.click(screen.getByRole("button", { name: /Flip to Front QR Pass/ }));
    expect(flipper.style.transform).toBe("rotateY(0deg)");
  });
});
