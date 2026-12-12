// Each section contains eight consecutive RIFF WebPs from the original 1080p film.
// Hold compressed frames between scenes, only decode images near the playhead.
const sources = new Map<number, string>();
const pending = new Map<number, Promise<void>>();
const retryAfter = new Map<number, number>();
export function hdSource(i: number) {
  return sources.get(i);
}
export function loadSection(i: number) {
  if (location.protocol === "file:" || sources.has(i)) return;
  const group = Math.floor(i / 8);
  if ((retryAfter.get(group) || 0) > Date.now()) return;
  if (!pending.has(group)) {
    const load = fetch("/film/hd-" + group + ".bin")
      .then(async (r) => {
        if (!r.ok) throw Error();
        const bytes = await r.arrayBuffer(),
          view = new DataView(bytes);
        const images: Blob[] = [];
        let start = 0;
        while (start < bytes.byteLength) {
          if (
            view.getUint32(start) !== 0x52494646 ||
            view.getUint32(start + 8) !== 0x57454250
          )
            throw Error();
          const end = start + 8 + view.getUint32(start + 4, true);
          if (end > bytes.byteLength) throw Error();
          images.push(
            new Blob([bytes.slice(start, end)], { type: "image/webp" }),
          );
          start = end;
        }
        if (images.length !== 8) throw Error();
        images.forEach((image, index) =>
          sources.set(group * 8 + index, URL.createObjectURL(image)),
        );
      })
      .catch(() => retryAfter.set(group, Date.now() + 30000))
      .finally(() => pending.delete(group));
    pending.set(
      group,
      load.then(() => {}),
    );
  }
  return pending.get(group);
}
