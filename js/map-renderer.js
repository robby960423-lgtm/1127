(function (root) {
  function escapeAttribute(value) {
    return String(value ?? "").replace(/[&<>\"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" })[char]);
  }

  function routeView(event) {
    const numbers = String(event.mapPath || "").match(/[-+]?(?:\d*\.)?\d+(?:e[-+]?\d+)?/gi) || [];
    const points = [];
    for (let index = 0; index + 1 < numbers.length; index += 2) {
      const x = Number(numbers[index]), y = Number(numbers[index + 1]);
      if (Number.isFinite(x) && Number.isFinite(y)) points.push({ x, y });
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

  const api = { renderTrackOutlineSvg };
  root.F1MapRenderer = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof globalThis !== "undefined" ? globalThis : window);
