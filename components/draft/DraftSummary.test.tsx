import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { PublicDraftDto } from "@/lib/api/types";
import { invalidDescriptionListChildren } from "@/test-utils/html";
import { DraftSummary } from "./DraftSummary";

const base: PublicDraftDto = { type: "Repair", expiresAt: "2026-12-23T15:00:00Z", requestedDate: "2026-12-23", repair: null, lines: null, pickupPoint: null };
const lines = [{ productId: "e1", name: "Videoportero", quantity: 2, unitPrice: 13000, available: true }];

const drafts: Record<string, PublicDraftDto> = {
  Repair: { ...base, repair: { brandName: "Kocom", model: "KCV-544", symptoms: ["NoRing"], description: "No suena", photoCount: 2 } },
  Installation: { ...base, type: "Installation", lines },
  Electronics: { ...base, type: "Electronics", lines, pickupPoint: { id: "p1", name: "Punto", address: "Calle 1" } },
};

describe("DraftSummary: HTML válido", () => {
  it.each(Object.keys(drafts))("in a %s summary the <dl> only holds dt, dd or div with dt/dd", (type) => {
    const { container } = render(<DraftSummary draft={drafts[type]} />);

    expect(invalidDescriptionListChildren(container)).toEqual([]);
  });

  it("the helper detects a <p> directly inside a <dl>", () => {
    const { container } = render(<dl><p data-testid="x">mal</p></dl>);

    expect(invalidDescriptionListChildren(container)).toEqual(["<dl> > <p> x"]);
  });
});
