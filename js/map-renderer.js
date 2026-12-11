(function (root) {
  function escapeAttribute(value) {
    return String(value ?? "").replace(/[&<>\"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" })[char]);
  }

  function routeView(event) {
    const modes = event.modeZones || {};
    const published = modes.status === "published";
    const paths = [event.mapPath || ""];
    if (published && Array.isArray(modes.straightModeZones)) {
      modes.straightModeZones.forEach((zone) => { if (zone && typeof zone.path === "string") paths.push(zone.path); });
    }
    const numbers = paths.join(" ").match(/[-+]?(?:\d*\.)?\d+(?:e[-+]?\d+)?/gi) || [];
    const points = [];
    for (let index = 0; index + 1 < numbers.length; index += 2) {
      const x = Number(numbers[index]), y = Number(numbers[index + 1]);
      if (Number.isFinite(x) && Number.isFinite(y)) points.push({ x, y });
    }
    if (published && Array.isArray(modes.attackModeCheckpoints)) {
      modes.attackModeCheckpoints.forEach((point) => {
        if (point && Number.isFinite(Number(point.x)) && Number.isFinite(Number(point.y))) {
          points.push({ x: Number(point.x), y: Number(point.y) });
        }
      });
    }
    if (!points.length) return { viewBox: "0 0 360 185", transform: "" };

    const xs = points.map((point) => point.x), ys = points.map((point) => point.y);
    const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
    const padX = Math.max(10, (maxX - minX) * 0.08), padY = Math.max(10, (maxY - minY) * 0.08);
    const x = minX - padX, y = minY - padY;
    const width = maxX - minX + 2 * padX, height = maxY - minY + 2 * padY;
    if (height > width) {
      const centerX = x + width / 2, centerY = y + height / 2;
      return {
        viewBox: `${(centerX - height / 2).toFixed(1)} ${(centerY - width / 2).toFixed(1)} ${height.toFixed(1)} ${width.toFixed(1)}`,
        transform: `rotate(90 ${centerX.toFixed(1)} ${centerY.toFixed(1)})`
      };
    }
    return { viewBox: `${x.toFixed(1)} ${y.toFixed(1)} ${width.toFixed(1)} ${height.toFixed(1)}`, transform: "" };
  }

  function renderTrackOutlineSvg(event, className = "") {
    const path = escapeAttribute(event.mapPath);
    const view = routeView(event);
    const label = escapeAttribute(`${event.circuitName || event.name || "賽道"}賽道輪廓`);
    return `<svg class="${escapeAttribute(className)}" viewBox="${view.viewBox}" role="img" aria-label="${label}"><g${view.transform ? ` transform="${view.transform}"` : ""}><path class="track-shadow" d="${path}"></path><path class="track-surface" d="${path}"></path><path class="track-route" d="${path}"></path></g></svg>`;
  }

  function renderAnnotatedTrackOutlineSvg(event, className = "") {
    const modes = event.modeZones || {};
    const published = modes.status === "published";
    const view = routeView(event);
    const label = escapeAttribute((event.circuitName || event.name || "賽道") + "賽道輪廓");
    const path = escapeAttribute(event.mapPath);
    const transform = view.transform ? ' transform="' + view.transform + '"' : "";
    const straight = published && Array.isArray(modes.straightModeZones)
      ? modes.straightModeZones.filter((zone) => zone && typeof zone.path === "string" && zone.path.trim()).map((zone) =>
        '<path class="mode-zone-path" d="' + escapeAttribute(zone.path) + '"><title>' + escapeAttribute(zone.label || "直線模式區") + '</title></path>'
      ).join("")
      : "";
    const attack = published && Array.isArray(modes.attackModeCheckpoints)
      ? modes.attackModeCheckpoints.filter((point) => point && Number.isFinite(Number(point.x)) && Number.isFinite(Number(point.y))).map((point) =>
        '<g class="attack-checkpoint"><circle cx="' + Number(point.x) + '" cy="' + Number(point.y) + '" r="4.2"><title>' + escapeAttribute(point.label || "攻擊模式檢查點") + '</title></circle></g>'
      ).join("")
      : "";
    return '<svg class="' + escapeAttribute(className) + '" viewBox="' + view.viewBox + '" role="img" aria-label="' + label + '"><g' + transform + '>' +
      '<path class="track-shadow" d="' + path + '"></path><path class="track-surface" d="' + path + '"></path><path class="track-route" d="' + path + '"></path>' +
      straight + attack + '</g></svg>';
  }

  const api = { renderTrackOutlineSvg: renderAnnotatedTrackOutlineSvg };
  root.F1MapRenderer = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof globalThis !== "undefined" ? globalThis : window);
