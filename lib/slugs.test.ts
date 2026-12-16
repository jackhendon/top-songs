import { describe, expect, it } from "vitest";
import { artistNameToSlug, slugToArtistName } from "./slugs";
import { assertAllSlugsRoutable, DIRECTORY_ARTISTS } from "./slugValidation";
import { searchArtists } from "./artistAutocomplete";

describe("artist slugs", () => {
  it("round-trips names in the catalogue, accents included", () => {
    expect(artistNameToSlug("Beyoncé")).toBe("beyonce");
    expect(slugToArtistName("beyonce")).toBe("Beyoncé");
  });

  it("folds unknown names the same way the directory was built", () => {
    expect(artistNameToSlug("Some New Artist!")).toBe("some-new-artist");
  });

  it("has a routable slug for every artist in the directory", () => {
    expect(() => assertAllSlugsRoutable()).not.toThrow();
    expect(DIRECTORY_ARTISTS.length).toBeGreaterThan(2_000);
  });
});

describe("searchArtists", () => {
  it("puts prefix matches first", () => {
    expect(searchArtists("tay")[0].name).toBe("Taylor Swift");
  });

  it("returns nothing for an empty query", () => {
    expect(searchArtists("  ")).toEqual([]);
  });

  it("caps the number of results", () => {
    expect(searchArtists("a", 5)).toHaveLength(5);
  });
});
