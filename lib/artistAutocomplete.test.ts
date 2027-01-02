import { describe, expect, it } from "vitest";
import { findArtist } from "./artistAutocomplete";

describe("findArtist", () => {
  it("ignores case, accents and punctuation", () => {
    expect(findArtist("beyonce")?.slug).toBe(findArtist("Beyonc\u00e9")?.slug);
    expect(findArtist("taylor swift")?.slug).toBe("taylor-swift");
    expect(findArtist("acdc")?.name).toBe("AC/DC");
  });

  it("accepts a near miss", () => {
    expect(findArtist("taylor swfit")?.slug).toBe("taylor-swift");
  });

  it("finds nothing for an unknown name", () => {
    expect(findArtist("zzzzqqqq")).toBeUndefined();
    expect(findArtist("  ")).toBeUndefined();
  });
});
