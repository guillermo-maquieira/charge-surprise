import { describe, expect, it } from "vitest";

import { isFlagged, overage, unexpectedChargeMessage } from "@/lib/charges";

describe("charge flagging", () => {
  it("flags a $29 charge against $20 expected and shows the difference", () => {
    expect(isFlagged(29, 20)).toBe(true);
    expect(overage(29, 20)).toEqual({ difference: 9, percent: 45 });
  });

  it("does not flag a charge that is exactly 10% over, or under", () => {
    expect(isFlagged(22, 20)).toBe(false);
    expect(isFlagged(33, 30)).toBe(false);
    expect(isFlagged(20, 20)).toBe(false);
    expect(isFlagged(22.01, 20)).toBe(true);
  });

  it("words the notification as requested", () => {
    expect(unexpectedChargeMessage("Lovable", 29, 20)).toBe(
      "Unexpected charge at Lovable — $29 is 45% above your $20 expected amount.",
    );
  });
});
