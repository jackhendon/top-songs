import { parse } from "parse5";

// Reads the song table on a Kworb artist page. The game and the weekly refresh
// script both use this, so they always read a page the same way.

/** Every element with this tag name inside `root`, in page order. */
function findAll(root, tagName) {
  const found = [];
  // A list instead of recursion, so a deeply nested page cannot overflow the
  // call stack.
  const pending = [...(root.childNodes ?? [])].reverse();
  while (pending.length) {
    const node = pending.pop();
    if (node.tagName === tagName) found.push(node);
    for (let i = (node.childNodes?.length ?? 0) - 1; i >= 0; i--) {
      pending.push(node.childNodes[i]);
    }
  }
  return found;
}

function textOf(root) {
  let text = "";
  const pending = [root];
  while (pending.length) {
    const node = pending.pop();
    if (node.nodeName === "#text") text += node.value;
    for (let i = (node.childNodes?.length ?? 0) - 1; i >= 0; i--) {
      pending.push(node.childNodes[i]);
    }
  }
  return text.trim();
}

function isSongTable(table) {
  const classes =
    table.attrs.find((attr) => attr.name === "class")?.value.split(/\s+/) ?? [];
  return classes.includes("addpos") && classes.includes("sortable");
}

function parseStreamCount(text) {
  const cleaned = text.replace(/[,\s]/g, "");
  return /^\d+(\.\d+)?$/.test(cleaned) ? Math.floor(parseFloat(cleaned)) : 0;
}

/**
 * The songs on a Kworb artist page, most streamed first, or null if the page
 * has no song table.
 *
 * @param {string} html
 * @returns {{ title: string, totalStreams: number, dailyStreams: number }[] | null}
 */
export function parseKworbSongs(html) {
  const table = findAll(parse(html), "table").find(isSongTable);
  if (!table) return null;

  const songs = [];
  const rows = findAll(table, "tbody").flatMap((body) => findAll(body, "tr"));

  for (const row of rows) {
    const cells = findAll(row, "td");
    if (cells.length < 2) continue;

    let title = "";
    const streams = [];
    for (const cell of cells) {
      const links = findAll(cell, "a");
      if (links.length) {
        if (!title) title = links.map(textOf).join("");
        // Skip the title cell. The row takes the largest number it finds, so a
        // title made of digits, like Slipknot's "742617000027", would be read
        // as 742 billion streams. The real record is about 4.5 billion.
        continue;
      }
      const count = parseStreamCount(textOf(cell));
      if (count > 0) streams.push(count);
    }

    if (title && streams.length) {
      streams.sort((a, b) => b - a);
      songs.push({
        title,
        totalStreams: streams[0],
        dailyStreams: streams[1] ?? 0,
      });
    }
  }

  return songs.sort((a, b) => b.totalStreams - a.totalStreams);
}
