export const CHUNK_SIZE = 1500;
export const CHUNK_OVERLAP = 200;

function findBreak(text, start, end) {
    const floor = start + Math.floor((end - start) / 2);
    for (const separator of ["\n\n", "\n", ". ", " "]) {
        const position = text.lastIndexOf(separator, end - separator.length);
        if (position >= floor) return position + separator.length;
    }
    return end;
}

export function splitText(text, size = CHUNK_SIZE, overlap = CHUNK_OVERLAP) {
    if (overlap >= size / 2) throw new Error("Overlap must be less than half the chunk size.");

    const clean = text.replace(/\r\n/g, "\n").replace(/[ \t]+/g, " ").trim();
    const pieces = [];
    let start = 0;

    while (start < clean.length) {
        let end = Math.min(start + size, clean.length);
        if (end < clean.length) end = findBreak(clean, start, end);

        const piece = clean.slice(start, end).trim();
        if (piece) pieces.push(piece);
        if (end >= clean.length) break;

        start = end - overlap;
        const space = clean.indexOf(" ", start);
        if (space !== -1 && space < end) start = space + 1;
    }
    return pieces;
}

export function chunkPages(pages, size, overlap) {
    return pages
        .flatMap(({ page, text }) => splitText(text || "", size, overlap).map((piece) => ({ page, text: piece })))
        .map((chunk, index) => ({ ...chunk, index }));
}
