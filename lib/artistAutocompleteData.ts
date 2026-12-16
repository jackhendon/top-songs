// The artist list lives in data/artists.json, so the app and
// scripts/build-artist-snapshot.mjs read the same file.
//
// Source: https://kworb.net/spotify/artists.html
import artists from "@/data/artists.json";
import type { ArtistAutocompleteItem } from "./artistAutocomplete";

export const AUTOCOMPLETE_ARTISTS: ArtistAutocompleteItem[] = artists;
