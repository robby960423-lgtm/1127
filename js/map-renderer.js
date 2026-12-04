(function (root) {
  function escapeAttribute(value) {
    return String(value ?? "").replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);
  }

  function renderTrackSvg(event, className = "") {
    const straightSegments = (event.modeZones?.straightModeZones || []).map((zone) => {
      const path = typeof zone === "string" ? zone : zone.path;
      if (!path) return "";
      const label = typeof zone === "string" ? "直線模式區" : (zone.label || "直線模式區");
      return `<path class="map-mode-segment-outline" d="${escapeAttribute(path)}"></path><path class="map-mode-segment" d="${escapeAttribute(path)}" aria-label="${escapeAttribute(label)}"></path>`;
    }).join("");
    const attackPoints = (event.modeZones?.attackModeCheckpoints || []).map((checkpoint) => {
      const x = Number(checkpoint.x);
      const y = Number(checkpoint.y);
      if (!Number.isFinite(x) || !Number.isFinite(y)) return "";
      const label = checkpoint.label || "攻擊模式檢查點";
      return `<circle class="map-attack-halo" cx="${x}" cy="${y}" r="7.5"></circle><circle class="map-attack-checkpoint" cx="${x}" cy="${y}" r="4.6" aria-label="${escapeAttribute(label)}"><title>${escapeAttribute(label)}</title></circle>`;
    }).join("");
    const markers = (event.turnMarkers || []).filter((marker) => Number.isFinite(Number(marker.x)) && Number.isFinite(Number(marker.y)));
    const center = markers.length
      ? markers.reduce((sum, marker) => ({ x: sum.x + Number(marker.x) / markers.length, y: sum.y + Number(marker.y) / markers.length }), { x: 0, y: 0 })
      : { x: 180, y: 92.5 };
    const placedTurns = [];
    const turnMarkers = markers.sort((a, b) => Number(a.number) - Number(b.number)).map((marker) => {
      const x = Number(marker.x), y = Number(marker.y);
      const baseAngle = Math.atan2(y - center.y, x - center.x);
      let best = null;
      for (const radius of [7, 9, 11, 13]) {
        for (let step = -6; step <= 6; step++) {
          const angle = baseAngle + step * Math.PI / 6;
          const candidate = {
            x: Math.min(354, Math.max(6, x + Math.cos(angle) * radius)),
            y: Math.min(179, Math.max(6, y + Math.sin(angle) * radius))
          };
          const angularCost = (1 - Math.cos(step * Math.PI / 6)) * 2.4;
          const radiusCost = (radius - 7) * 0.2;
          const collisionCost = placedTurns.reduce((sum, prior) => {
            const distance = Math.hypot(candidate.x - prior.x, candidate.y - prior.y);
            return sum + (distance < 12 ? (12 - distance) ** 2 * 3 : 0);
          }, 0);
          const score = angularCost + radiusCost + collisionCost;
          if (!best || score < best.score) best = { ...candidate, score };
        }
      }
      const labelX = best.x, labelY = best.y;
      placedTurns.push({ x: labelX, y: labelY });
      const number = escapeAttribute(marker.number);
      return `<g class="map-turn-marker" aria-label="第 ${number} 彎"><circle cx="${labelX.toFixed(1)}" cy="${labelY.toFixed(1)}" r="5.3"></circle><text x="${labelX.toFixed(1)}" y="${labelY.toFixed(1)}">${number}</text><title>第 ${number} 彎</title></g>`;
    }).join("");
    const routePath = escapeAttribute(event.mapPath);
    return `<svg class="${escapeAttribute(className)}" viewBox="0 0 360 185" role="img" aria-label="${escapeAttribute(event.circuitName)}賽道圖；白色編號為彎道，紅色線段為直線模式區，綠色圓點為攻擊模式檢查點"><path class="track-shadow" d="${routePath}"></path><path class="track-surface" d="${routePath}"></path><path class="track-route" d="${routePath}"></path>${straightSegments}${turnMarkers}${attackPoints}</svg>`;
  }

  const api = { renderTrackSvg };
  root.F1MapRenderer = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof globalThis !== "undefined" ? globalThis : window);
