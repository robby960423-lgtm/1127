(function (root) {
  function escapeAttribute(value) {
    return String(value ?? "").replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);
  }

  function renderTrackSvg(event, className = "") {
    const straightSegments = (event.modeZones?.straightModeZones || []).map((zone) => {
      const path = typeof zone === "string" ? zone : zone.path;
      if (!path) return "";
      const label = typeof zone === "string" ? "直線模式區" : (zone.label || "直線模式區");
      return `<path class="map-mode-segment" d="${escapeAttribute(path)}" aria-label="${escapeAttribute(label)}"></path>`;
    }).join("");
    const attackPoints = (event.modeZones?.attackModeCheckpoints || []).map((checkpoint) => {
      const x = Number(checkpoint.x);
      const y = Number(checkpoint.y);
      if (!Number.isFinite(x) || !Number.isFinite(y)) return "";
      const label = checkpoint.label || "攻擊模式檢查點";
      return `<circle class="map-attack-checkpoint" cx="${x}" cy="${y}" r="6" aria-label="${escapeAttribute(label)}"></circle>`;
    }).join("");
    const routePath = escapeAttribute(event.mapPath);
    return `<svg class="${escapeAttribute(className)}" viewBox="0 0 360 185" role="img" aria-label="${escapeAttribute(event.circuitName)}賽道圖；直線模式區以線段標示，攻擊模式檢查點以圓點標示"><path class="track-shadow" d="${routePath}"></path><path class="track-route" d="${routePath}"></path>${straightSegments}${attackPoints}</svg>`;
  }

  const api = { renderTrackSvg };
  root.F1MapRenderer = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof globalThis !== "undefined" ? globalThis : window);
