import { mkdir, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";
import OpenCC from "opencc-js";
import * as pdfjs from "pdfjs-dist/legacy/build/pdf.mjs";
import { createCanvas } from "@napi-rs/canvas";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "..");
const require = createRequire(import.meta.url);
const mockData = require(path.join(root, "js", "mock-data.js"));
const toTraditionalChinese = OpenCC.Converter({ from: "cn", to: "tw" });

const EVENT_NAMES = {
  "Australian Grand Prix": "澳洲大獎賽",
  "Chinese Grand Prix": "中國大獎賽",
  "Japanese Grand Prix": "日本大獎賽",
  "Bahrain Grand Prix": "巴林大獎賽",
  "Saudi Arabian Grand Prix": "沙烏地阿拉伯大獎賽",
  "Miami Grand Prix": "邁阿密大獎賽",
  "Canadian Grand Prix": "加拿大大獎賽",
  "Monaco Grand Prix": "摩納哥大獎賽",
  "Barcelona Grand Prix": "巴塞隆納大獎賽",
  "Portuguese Grand Prix": "葡萄牙大獎賽",
  "Austrian Grand Prix": "奧地利大獎賽",
  "British Grand Prix": "英國大獎賽",
  "Belgian Grand Prix": "比利時大獎賽",
  "Hungarian Grand Prix": "匈牙利大獎賽",
  "Dutch Grand Prix": "荷蘭大獎賽",
  "Italian Grand Prix": "義大利大獎賽",
  "Spanish Grand Prix": "西班牙大獎賽",
  "Azerbaijan Grand Prix": "亞塞拜然大獎賽",
  "Turkish Grand Prix": "土耳其大獎賽",
  "Singapore Grand Prix": "新加坡大獎賽",
  "United States Grand Prix": "美國大獎賽",
  "Mexico City Grand Prix": "墨西哥市大獎賽",
  "Mexican Grand Prix": "墨西哥大獎賽",
  "São Paulo Grand Prix": "聖保羅大獎賽",
  "Las Vegas Grand Prix": "拉斯維加斯大獎賽",
  "Qatar Grand Prix": "卡達大獎賽",
  "Abu Dhabi Grand Prix": "阿布達比大獎賽"
};

const CIRCUITS = {
  Melbourne: ["墨爾本大獎賽賽道", "MELBOURNE GRAND PRIX CIRCUIT"],
  Shanghai: ["上海國際賽車場", "SHANGHAI INTERNATIONAL CIRCUIT"],
  Suzuka: ["鈴鹿國際賽道", "SUZUKA INTERNATIONAL RACING COURSE"],
  Sakhir: ["巴林國際賽道", "BAHRAIN INTERNATIONAL CIRCUIT"],
  Jeddah: ["吉達濱海賽道", "JEDDAH CORNICHE CIRCUIT"],
  Miami: ["邁阿密國際賽道", "MIAMI INTERNATIONAL AUTODROME"],
  Montreal: ["吉爾·維倫紐夫賽道", "CIRCUIT GILLES-VILLENEUVE"],
  "Monte Carlo": ["摩納哥賽道", "CIRCUIT DE MONACO"],
  Catalunya: ["巴塞隆納加泰隆尼亞賽道", "CIRCUIT DE BARCELONA-CATALUNYA"],
  "Algarve International Circuit": ["阿爾加維國際賽道", "ALGARVE INTERNATIONAL CIRCUIT"],
  Spielberg: ["紅牛賽道", "RED BULL RING"],
  Silverstone: ["銀石賽道", "SILVERSTONE CIRCUIT"],
  "Spa-Francorchamps": ["斯帕-弗朗科爾尚賽道", "CIRCUIT DE SPA-FRANCORCHAMPS"],
  Hungaroring: ["匈牙利賽道", "HUNGARORING"],
  Zandvoort: ["贊德沃特賽道", "CIRCUIT ZANDVOORT"],
  Monza: ["蒙札國家賽車場", "AUTODROMO NAZIONALE MONZA"],
  Madring: ["馬德里賽道", "MADRING"],
  Baku: ["巴庫市街賽道", "BAKU CITY CIRCUIT"],
  Istanbul: ["伊斯坦堡公園賽道", "ISTANBUL PARK"],
  Singapore: ["濱海灣市街賽道", "MARINA BAY STREET CIRCUIT"],
  Austin: ["美洲賽道", "CIRCUIT OF THE AMERICAS"],
  "Mexico City": ["羅德里格斯兄弟賽道", "AUTÓDROMO HERMANOS RODRÍGUEZ"],
  Interlagos: ["若澤·卡洛斯·佩斯賽道", "AUTÓDROMO JOSÉ CARLOS PACE"],
  "Las Vegas": ["拉斯維加斯市街賽道", "LAS VEGAS STRIP CIRCUIT"],
  Lusail: ["盧賽爾國際賽道", "LUSAIL INTERNATIONAL CIRCUIT"],
  "Yas Marina Circuit": ["亞斯碼頭賽道", "YAS MARINA CIRCUIT"],
  "Kuala Lumpur": ["吉隆坡賽道", "KUALA LUMPUR CIRCUIT"]
};

const F1DB_CIRCUITS = {
  Melbourne: "melbourne",
  Shanghai: "shanghai",
  Suzuka: "suzuka",
  Sakhir: "bahrain",
  Jeddah: "jeddah",
  Miami: "miami",
  Montreal: "montreal",
  "Monte Carlo": "monaco",
  Catalunya: "catalunya",
  "Algarve International Circuit": "portimao",
  Spielberg: "spielberg",
  Silverstone: "silverstone",
  "Spa-Francorchamps": "spa-francorchamps",
  Hungaroring: "hungaroring",
  Zandvoort: "zandvoort",
  Monza: "monza",
  Madring: "madring",
  Baku: "baku",
  Istanbul: "istanbul",
  Singapore: "marina-bay",
  Austin: "austin",
  "Mexico City": "mexico-city",
  Interlagos: "interlagos",
  "Las Vegas": "las-vegas",
  Lusail: "lusail",
  "Yas Marina Circuit": "yas-marina",
  "Kuala Lumpur": "sepang"
};

const COUNTRY_ZH = {
  Australia: "AUSTRALIA", China: "CHINA", Japan: "JAPAN", Bahrain: "BAHRAIN",
  "Saudi Arabia": "SAUDI ARABIA", "United States": "UNITED STATES", Canada: "CANADA",
  Monaco: "MONACO", Spain: "SPAIN", Portugal: "PORTUGAL", Austria: "AUSTRIA",
  "United Kingdom": "UNITED KINGDOM", Belgium: "BELGIUM", Hungary: "HUNGARY",
  Netherlands: "NETHERLANDS", Italy: "ITALY", Azerbaijan: "AZERBAIJAN", Turkey: "TURKEY",
  Singapore: "SINGAPORE", Mexico: "MEXICO", Brazil: "BRAZIL", Qatar: "QATAR",
  "United Arab Emirates": "UNITED ARAB EMIRATES"
};

const SESSION_META = {
  "Practice 1": ["practice", "自由練習一", "fp1"],
  "Practice 2": ["practice", "自由練習二", "fp2"],
  "Practice 3": ["practice", "自由練習三", "fp3"],
  "Sprint Qualifying": ["sprintQualifying", "衝刺排位賽", "sprint-quali"],
  "Sprint Shootout": ["sprintQualifying", "衝刺排位賽", "sprint-quali"],
  Sprint: ["sprint", "衝刺賽", "sprint"],
  Qualifying: ["qualifying", "排位賽", "quali"],
  Race: ["race", "正賽", "race"]
};

async function fetchJson(url) {
  for (let attempt = 0; attempt < 5; attempt++) {
    const response = await fetch(url, {
      signal: AbortSignal.timeout(25000),
      headers: { "User-Agent": "F1Info1127/1.0 (daily track data refresh)" }
    });
    if (response.ok) return response.json();
    if (response.status !== 429 && response.status < 500) {
      throw new Error(`${response.status} ${response.statusText} from ${url}`);
    }
    if (attempt === 4) throw new Error(`${response.status} ${response.statusText} from ${url} after retries`);
    const retryAfter = Number(response.headers.get("retry-after"));
    const backoff = Math.min(30000, 1500 * (2 ** attempt));
    await new Promise((resolve) => setTimeout(resolve, retryAfter > 0 ? retryAfter * 1000 : backoff));
  }
  throw new Error(`Failed to fetch ${url}`);
}

async function fetchText(url) {
  const response = await fetch(url, {
    signal: AbortSignal.timeout(25000),
    headers: { "User-Agent": "F1Info1127/1.0 (daily track data refresh)" }
  });
  if (!response.ok) throw new Error(`${response.status} ${response.statusText} from ${url}`);
  return response.text();
}

function decodeHtml(value) {
  return value.replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;|&#x27;/gi, "'")
    .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&nbsp;/g, " ");
}

async function findFiaCircuitMap(event) {
  const eventUrl = `https://www.fia.com/documents/season/event/${encodeURIComponent(event.meetingNameEn)}`;
  const html = await fetchText(eventUrl);
  const anchors = /<a\b[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi;
  let match;
  while ((match = anchors.exec(html))) {
    const href = decodeHtml(match[1]);
    const title = decodeHtml(match[2].replace(/<[^>]*>/g, " ").replace(/\s+/g, " ")).trim();
    if (!/\.pdf(?:[?#]|$)/i.test(href) || !/circuit map/i.test(title)) continue;
    const documentUrl = new URL(href, "https://www.fia.com").toString();
    if (!documentUrl.startsWith("https://www.fia.com/")) continue;
    const rowStart = html.lastIndexOf("<li", match.index);
    const rowEnd = html.indexOf("</li>", match.index);
    const context = rowStart >= 0 && rowEnd >= 0 ? html.slice(rowStart, rowEnd) : "";
    const published = context.replace(/<[^>]*>/g, " ").match(/Published on\s+(\d{2})\.(\d{2})\.(\d{2})/i);
    const publishedAt = published
      ? `20${published[3]}-${published[2]}-${published[1]}`
      : null;
    return { eventUrl, documentUrl, title, publishedAt };
  }
  return null;
}

function groupPdfTextLines(items) {
  const sorted = items.map((item) => ({
    text: String(item.str || "").trim(),
    x: Number(item.transform?.[4]),
    y: Number(item.transform?.[5])
  })).filter((item) => item.text && Number.isFinite(item.x) && Number.isFinite(item.y))
    .sort((a, b) => b.y - a.y || a.x - b.x);
  const rows = [];
  for (const item of sorted) {
    let row = rows[rows.length - 1];
    if (!row || Math.abs(row.y - item.y) > 0.9) {
      row = { y: item.y, items: [] };
      rows.push(row);
    }
    row.items.push(item);
  }
  return rows;
}

function parseFiaModeRows(rows) {
  const locationPattern = /^(?:\d+(?:\.\d+)?\s*m\s+(?:after|before)\s+T\d+(?:\s+entry)?|n\/?a|entry\s+T\d+)$/i;
  const compact = (text) => text.replace(/\s+/g, " ").replace(/^[-–—\s]+|[-–—\s]+$/g, "").trim();
  const zones = [];
  for (const row of rows) {
    const zoneItem = row.items.find((item) => /\bZONE\s+A\d+\b/i.test(item.text));
    if (!zoneItem) continue;
    const number = zoneItem.text.match(/\bZONE\s+(A\d+)\b/i)?.[1]?.toUpperCase();
    if (!number) continue;
    const values = row.items.filter((item) => {
      const distance = Math.abs(item.x - zoneItem.x);
      return distance <= 125 && locationPattern.test(compact(item.text));
    }).sort((a, b) => a.x - b.x);
    const normalGrip = values.find((item) => item.x < zoneItem.x)?.text || null;
    const lowGrip = values.find((item) => item.x > zoneItem.x)?.text || null;
    if (normalGrip) zones.push({ id: number, normalGrip: compact(normalGrip), lowGrip: lowGrip ? compact(lowGrip) : null });
  }

  function checkpoint(label) {
    for (const row of rows) {
      const labelItem = row.items.find((item) => item.text.toUpperCase() === label);
      if (!labelItem) continue;
      const value = row.items.filter((item) => item.x > labelItem.x && locationPattern.test(compact(item.text)))
        .sort((a, b) => a.x - b.x)[0];
      if (value) return compact(value.text);
    }
    return null;
  }

  const detection = checkpoint("DETECTION");
  const activation = checkpoint("ACTIVATION");
  if (!zones.length) return null;
  return {
    zones,
    checkpoints: [
      ...(detection ? [{ kind: "偵測點", location: detection }] : []),
      ...(activation ? [{ kind: "啟動點", location: activation }] : [])
    ]
  };
}

function formatFiaLocation(location) {
  const value = String(location || "").replace(/\s+/g, " ").trim();
  const entry = value.match(/^entry\s+T(\d+)$/i);
  if (entry) return `T${entry[1]} 入口`;
  const relative = value.match(/^(\d+(?:\.\d+)?)\s*m\s+(after|before)\s+T(\d+)(?:\s+entry)?$/i);
  if (relative) return `T${relative[3]} ${relative[2].toLowerCase() === "after" ? "後" : "前"} ${relative[1]} 公尺`;
  return value;
}

async function readFiaCircuitDocument(documentUrl, event) {
  const response = await fetch(documentUrl, { signal: AbortSignal.timeout(30000) });
  if (!response.ok) throw new Error(`${response.status} ${response.statusText} from ${documentUrl}`);
  const data = new Uint8Array(await response.arrayBuffer());
  const document = await pdfjs.getDocument({ data }).promise;
  let documentHeading = "";
  for (let pageNumber = 1; pageNumber <= document.numPages; pageNumber++) {
    const page = await document.getPage(pageNumber);
    const content = await page.getTextContent();
    const rows = groupPdfTextLines(content.items);
    const pageText = rows.flatMap((row) => row.items.map((item) => item.text)).join(" ");
    if (pageNumber === 1) documentHeading = pageText;
    if (!/CIRCUIT MAP/i.test(pageText) || !/CIRCUIT DATA|CORNER NUMBER|STRAIGHT MODE|OVERTAKE/i.test(pageText)) continue;
    const normalize = (value) => value.toLowerCase().replace(/[^a-z0-9]/g, "");
    const eventLocation = event.meetingNameEn.replace(/\s*Grand Prix\s*$/i, "");
    if (!documentHeading.includes(String(event.seasonYear)) || !normalize(documentHeading).includes(normalize(eventLocation))) {
      console.warn(`Ignored FIA circuit map for a different season or meeting than ${event.name}.`);
      return null;
    }
    return { modeData: parseFiaModeRows(rows), pageNumber };
  }
  return null;
}

async function renderOfficialFiaMap(documentUrl, pageNumber, event) {
  const response = await fetch(documentUrl, { signal: AbortSignal.timeout(30000) });
  if (!response.ok) throw new Error(`${response.status} ${response.statusText} from ${documentUrl}`);
  const pdf = await pdfjs.getDocument({ data: new Uint8Array(await response.arrayBuffer()) }).promise;
  const page = await pdf.getPage(pageNumber);
  const scale = 2.4;
  const viewport = page.getViewport({ scale });
  const pageCanvas = createCanvas(Math.ceil(viewport.width), Math.ceil(viewport.height));
  const pageContext = pageCanvas.getContext("2d");
  pageContext.fillStyle = "#ffffff";
  pageContext.fillRect(0, 0, pageCanvas.width, pageCanvas.height);
  await page.render({ canvasContext: pageContext, viewport }).promise;

  const marginX = Math.round(18 * scale);
  const cropWidth = Math.max(1, pageCanvas.width - marginX * 2);
  const cropHeight = pageCanvas.height;
  const mapCanvas = createCanvas(cropWidth, cropHeight);
  mapCanvas.getContext("2d").drawImage(pageCanvas, marginX, 0, cropWidth, cropHeight, 0, 0, cropWidth, cropHeight);

  const relativePath = `assets/official-circuit-maps/${event.id}.png`;
  const absoluteDirectory = path.join(root, "assets", "official-circuit-maps");
  await mkdir(absoluteDirectory, { recursive: true });
  await writeFile(path.join(root, relativePath), mapCanvas.toBuffer("image/png"));
  return relativePath;
}

function projectedCircuitGeometry(data) {
  if (!Array.isArray(data?.x) || !Array.isArray(data?.y) || data.x.length < 20 || data.x.length !== data.y.length) return null;
  const points = data.x.map((x, index) => ({ x: Number(x), y: Number(data.y[index]) }))
    .filter((point) => Number.isFinite(point.x) && Number.isFinite(point.y));
  if (points.length < 20) return null;
  const stride = Math.max(1, Math.ceil(points.length / 200));
  const reduced = points.filter((_, index) => index % stride === 0);
  if (reduced[reduced.length - 1] !== points[points.length - 1]) reduced.push(points[points.length - 1]);
  const xs = reduced.map((point) => point.x), ys = reduced.map((point) => point.y);
  const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
  const scale = Math.min(300 / (maxX - minX || 1), 135 / (maxY - minY || 1));
  const offsetX = (360 - (maxX - minX) * scale) / 2;
  const offsetY = (185 - (maxY - minY) * scale) / 2;
  const toSvg = (point) => ({
    x: offsetX + (point.x - minX) * scale,
    y: offsetY + (maxY - point.y) * scale
  });
  const distances = [0];
  for (let index = 1; index < points.length; index++) {
    distances[index] = distances[index - 1] + Math.hypot(points[index].x - points[index - 1].x, points[index].y - points[index - 1].y);
  }
  const loopLength = distances.at(-1) + Math.hypot(points[0].x - points.at(-1).x, points[0].y - points.at(-1).y);
  return { points, corners: data.corners || [], distances, loopLength, toSvg };
}

function circuitPath(data) {
  const geometry = projectedCircuitGeometry(data);
  if (!geometry) return null;
  return geometry.points.filter((_, index) => index % Math.max(1, Math.ceil(geometry.points.length / 200)) === 0)
    .concat(geometry.points.at(-1)).filter((point, index, points) => index === 0 || point !== points[index - 1])
    .map((point, index) => {
      const svg = geometry.toSvg(point);
      return `${index ? "L" : "M"}${svg.x.toFixed(1)} ${svg.y.toFixed(1)}`;
    }).join(" ") + " Z";
}

function makeTrackLocator(event) {
  const geometry = event._geometry;
  if (!geometry?.points?.length || !event.lengthKm || !geometry.corners?.length) return null;
  const corners = new Map();
  for (const corner of geometry.corners) {
    const position = corner.trackPosition;
    if (!Number.isFinite(Number(corner.number)) || !Number.isFinite(position?.x) || !Number.isFinite(position?.y)) continue;
    let nearestIndex = 0, nearestDistance = Infinity;
    geometry.points.forEach((point, index) => {
      const distance = (point.x - position.x) ** 2 + (point.y - position.y) ** 2;
      if (distance < nearestDistance) { nearestDistance = distance; nearestIndex = index; }
    });
    corners.set(Number(corner.number), geometry.distances[nearestIndex]);
  }
  const trackLengthMeters = event.lengthKm * 1000;
  const rawLengthPerMeter = geometry.loopLength / trackLengthMeters;
  const total = geometry.loopLength;
  const mod = (value) => ((value % total) + total) % total;

  function pointAt(distance) {
    const target = mod(distance);
    let index = geometry.distances.findIndex((value, i) => value <= target && (geometry.distances[i + 1] ?? total) >= target);
    if (index < 0) index = geometry.points.length - 1;
    const start = geometry.distances[index], end = geometry.distances[index + 1] ?? total;
    const next = geometry.points[(index + 1) % geometry.points.length];
    const current = geometry.points[index];
    const fraction = end === start ? 0 : (target - start) / (end - start);
    const coordinate = { x: current.x + (next.x - current.x) * fraction, y: current.y + (next.y - current.y) * fraction };
    return { ...geometry.toSvg(coordinate), distance: target };
  }

  function distanceAtTurn(turn) { return corners.get(Number(turn)); }
  function distanceFromTurn(turn, meters, direction = 1) {
    const atTurn = distanceAtTurn(turn);
    return atTurn == null ? null : mod(atTurn + direction * meters * rawLengthPerMeter);
  }
  function pathBetween(start, end) {
    if (start == null || end == null) return null;
    const startPoint = pointAt(start), endPoint = pointAt(end);
    let forwardDistance = mod(end - start);
    if (forwardDistance < 1) return null;
    const inner = [];
    if (end >= start) {
      geometry.distances.forEach((distance, index) => { if (distance > start && distance < end) inner.push(geometry.points[index]); });
    } else {
      geometry.distances.forEach((distance, index) => { if (distance > start) inner.push(geometry.points[index]); });
      geometry.distances.forEach((distance, index) => { if (distance < end) inner.push(geometry.points[index]); });
    }
    const points = [startPoint, ...inner.map(geometry.toSvg), endPoint];
    return points.map((point, index) => `${index ? "L" : "M"}${point.x.toFixed(1)} ${point.y.toFixed(1)}`).join(" ");
  }

  function positionFromReference(reference) {
    const location = String(reference || "").toLowerCase();
    const relative = location.match(/(\d+(?:\.\d+)?)\s*m\s+(after|before)\s+t(\d+)/i);
    const entry = location.match(/entry\s+t(\d+)/i);
    if (entry) {
      const distance = distanceAtTurn(Number(entry[1]));
      return distance == null ? null : pointAt(distance);
    }
    if (!relative) return null;
    const [, rawMeters, relation, rawTurn] = relative;
    const distance = distanceFromTurn(Number(rawTurn), Number(rawMeters), relation === "after" ? 1 : -1);
    return distance == null ? null : pointAt(distance);
  }

  function zonePath(reference) {
    const location = String(reference || "");
    const relative = location.match(/(\d+(?:\.\d+)?)\s*m\s+(after|before)\s+t(\d+)/i);
    if (!relative) return null;
    const [, rawMeters, relation, rawTurn] = relative;
    const turn = Number(rawTurn), meters = Number(rawMeters);
    const turns = [...corners.keys()].sort((a, b) => a - b);
    const maxTurn = turns.at(-1), minTurn = turns[0];
    const previousTurn = (turn - 1 < minTurn ? maxTurn : turn - 1);
    const nextTurn = (turn + 1 > maxTurn ? minTurn : turn + 1);
    if (relation === "after") {
      return pathBetween(distanceFromTurn(turn, meters), distanceAtTurn(nextTurn));
    }
    return pathBetween(distanceAtTurn(previousTurn), distanceFromTurn(turn, meters, -1));
  }

  return { positionFromReference, zonePath };
}

async function refreshFiaModeInfo(event) {
  try {
    const document = await findFiaCircuitMap(event);
    if (!document) return;
    const fiaDocument = await readFiaCircuitDocument(document.documentUrl, event);
    if (!fiaDocument) {
      console.log(`No current-season FIA mode document is available for ${event.name} yet.`);
      return;
    }
    event.officialCircuitMap = await renderOfficialFiaMap(document.documentUrl, fiaDocument.pageNumber, event);
    const modeData = fiaDocument.modeData;
    if (!modeData) {
      event.dataSources = { ...(event.dataSources || {}), fiaDocuments: document.eventUrl, officialCircuitMap: document.documentUrl };
      console.log(`Displayed official FIA circuit map for ${event.name}; mode-zone table is not published or could not be parsed yet.`);
      return;
    }

    const previous = event.modeZones || {};
    const previousZones = previous.straightModeZones || [];
    const previousPoints = previous.attackModeCheckpoints || [];
    const locator = makeTrackLocator(event);
    const straightModeZones = modeData.zones.map((zone) => {
      const old = previousZones.find((item) => typeof item !== "string" && new RegExp(`\\b${zone.id}\\b`, "i").test(item.label || ""));
      const activation = `一般抓地力啟動點：${formatFiaLocation(zone.normalGrip)}`;
      const lowGrip = zone.lowGrip && !/^n\/?a$/i.test(zone.lowGrip) ? `；低抓地力：${formatFiaLocation(zone.lowGrip)}` : "";
      const path = old?.path || locator?.zonePath(zone.normalGrip);
      return {
        label: old?.label || `${zone.id}｜直線模式區`,
        description: `${activation}${lowGrip}`,
        ...(path ? { path } : {})
      };
    });
    const attackModeCheckpoints = modeData.checkpoints.map((point) => {
      const old = previousPoints.find((item) => String(item.label || "").startsWith(point.kind));
      const mapped = locator?.positionFromReference(point.location);
      return {
        ...(Number.isFinite(old?.x) ? { x: old.x } : Number.isFinite(mapped?.x) ? { x: Number(mapped.x.toFixed(1)) } : {}),
        ...(Number.isFinite(old?.y) ? { y: old.y } : Number.isFinite(mapped?.y) ? { y: Number(mapped.y.toFixed(1)) } : {}),
        label: `${point.kind}｜${formatFiaLocation(point.location)}`
      };
    });
    const publishedAt = document.publishedAt || new Date().toISOString().slice(0, 10);
    event.modeZones = {
      status: "published",
      straightModeZones,
      attackModeCheckpoints,
      publishedAt,
      sourceUrl: document.documentUrl
    };
    event.dataSources = { ...(event.dataSources || {}), modeZones: document.documentUrl, fiaDocuments: document.eventUrl };
    console.log(`Updated ${event.name} mode zones from FIA document (${publishedAt}).`);
  } catch (error) {
    console.warn(`FIA mode-zone update unavailable for ${event.name}: ${error.message}`);
  }
}

function parseF1DbCircuit(yaml) {
  const scalar = (key) => yaml.match(new RegExp(`^${key}:\\s*(.+?)\\s*$`, "m"))?.[1]?.trim();
  const lengthKm = Number(scalar("length"));
  const turns = Number(scalar("turns"));
  const direction = scalar("direction");
  const type = scalar("type");
  const placeName = scalar("placeName");
  return {
    lengthKm: Number.isFinite(lengthKm) ? lengthKm : null,
    trackTurns: Number.isFinite(turns) ? turns : null,
    trackDirection: direction === "CLOCKWISE" ? "順時針" : direction === "ANTI_CLOCKWISE" ? "逆時針" : null,
    trackType: type === "STREET" ? "市街賽道" : type === "RACE" ? "永久賽道" : null,
    trackPlaceName: placeName || null
  };
}

async function fetchWikipediaTrackSummary(event) {
  const url = `https://zh.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(event.circuitName)}`;
  const summary = await fetchJson(url);
  if (summary.type === "disambiguation" || !summary.extract || !summary.title) return null;
  const simplify = OpenCC.Converter({ from: "tw", to: "cn" });
  const normalizedTitle = simplify(summary.title).toLowerCase().replace(/[\s\p{P}\p{S}]/gu, "");
  const requestedTitle = simplify(event.circuitName).toLowerCase().replace(/[\s\p{P}\p{S}]/gu, "");
  if (!normalizedTitle || (!normalizedTitle.includes(requestedTitle) && !requestedTitle.includes(normalizedTitle))) return null;
  return {
    description: toTraditionalChinese(summary.extract.replace(/\s+/g, " "))
      .replace(/([\p{Script=Han}])\s+([\p{Script=Han}])/gu, "$1$2")
      .replaceAll("阿布扎比", "阿布達比")
      .trim(),
    sourceUrl: summary.content_urls?.desktop?.page || `https://zh.wikipedia.org/wiki/${encodeURIComponent(summary.title.replace(/ /g, "_"))}`
  };
}

async function refreshNearestTrackInfo(event) {
  if (!event) return;
  const sources = { ...(event.dataSources || {}) };
  const f1dbId = F1DB_CIRCUITS[event.circuitShortName];
  if (f1dbId) {
    const sourceUrl = `https://raw.githubusercontent.com/f1db/f1db/main/src/data/circuits/${f1dbId}.yml`;
    try {
      Object.assign(event, parseF1DbCircuit(await fetchText(sourceUrl)));
      sources.circuitDetails = sourceUrl;
    } catch (error) {
      console.warn(`Circuit facts unavailable for ${event.circuitName}: ${error.message}`);
    }
  } else {
    console.warn(`No F1DB circuit mapping for ${event.circuitShortName || event.circuitName}.`);
  }

  try {
    const summary = await fetchWikipediaTrackSummary(event);
    if (summary) {
      event.description = summary.description;
      sources.trackOverview = summary.sourceUrl;
    } else {
      console.warn(`No matching Wikipedia track overview for ${event.circuitName}.`);
    }
  } catch (error) {
    console.warn(`Track overview unavailable for ${event.circuitName}: ${error.message}`);
  }

  event.dataSources = sources;
  event.trackInfoUpdatedAt = new Date().toISOString().slice(0, 10);
  await refreshFiaModeInfo(event);
}

function dateLabel(dateValue) {
  if (!dateValue) return "日期待公布";
  const date = new Date(dateValue);
  const weekday = new Intl.DateTimeFormat("zh-TW", { timeZone: "Asia/Taipei", weekday: "short" }).format(date);
  const parts = new Intl.DateTimeFormat("zh-TW", { timeZone: "Asia/Taipei", month: "numeric", day: "numeric" }).formatToParts(date);
  const month = parts.find((part) => part.type === "month")?.value;
  const day = parts.find((part) => part.type === "day")?.value;
  return `${weekday} · ${month} 月 ${day} 日`;
}

function normalizeSessions(sessions, eventId, fallbackSessions, meeting) {
  const seen = new Map();
  const actual = sessions.filter((session) => SESSION_META[session.session_name]).map((session) => {
    const [type, label, suffix] = SESSION_META[session.session_name];
    const occurrence = seen.get(suffix) || 0;
    seen.set(suffix, occurrence + 1);
    const fallback = fallbackSessions.find((candidate) => candidate.type === type && candidate.label === label && !candidate.__used);
    if (fallback) fallback.__used = true;
    const startsAtUtc = session.date_start || null;
    return {
      id: fallback?.id || `${eventId}-${suffix}${occurrence ? `-${occurrence + 1}` : ""}`,
      type,
      label,
      startsAtUtc,
      dateLabel: startsAtUtc ? dateLabel(startsAtUtc) : dateLabel(meeting.date_start)
    };
  });
  if (actual.length) return actual.sort((a, b) => (a.startsAtUtc || "").localeCompare(b.startsAtUtc || ""));

  const standard = [["practice", "自由練習一", "fp1"], ["practice", "自由練習二", "fp2"], ["practice", "自由練習三", "fp3"], ["qualifying", "排位賽", "quali"], ["race", "正賽", "race"]];
  return standard.map(([type, label, suffix], index) => {
    const fallback = fallbackSessions.find((candidate) => candidate.type === type && candidate.label === label);
    const day = index < 2 ? meeting.date_start : index === 2 || index === 3 ? meeting.date_end : meeting.date_end;
    return { id: fallback?.id || `${eventId}-${suffix}`, type, label, startsAtUtc: null, dateLabel: dateLabel(day) };
  });
}

async function withConcurrency(items, limit, worker) {
  const output = new Array(items.length);
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) {
      const index = next++;
      output[index] = await worker(items[index]);
    }
  }));
  return output;
}

const currentYear = new Date().getUTCFullYear();
const years = [currentYear, currentYear + 1];
const yearData = [];
for (const year of years) {
  yearData.push(await Promise.all([
    fetchJson(`https://api.openf1.org/v1/meetings?year=${year}`),
    fetchJson(`https://api.openf1.org/v1/sessions?year=${year}`)
  ]));
}

const records = [];
for (let i = 0; i < years.length; i++) {
  const [meetings, allSessions] = yearData[i];
  const relevantMeetings = meetings
    .filter((meeting) => meeting.meeting_name?.endsWith("Grand Prix") && meeting.is_cancelled !== true)
    .sort((a, b) => new Date(a.date_start) - new Date(b.date_start));
  const prepared = relevantMeetings.map((meeting, index) => {
    const translatedName = EVENT_NAMES[meeting.meeting_name] || meeting.meeting_name.replace(/ Grand Prix$/, " 大獎賽");
    const fallback = mockData.events.find((event) => event.seasonYear === years[i] && event.name === translatedName);
    return { meeting, round: index + 1, translatedName, fallback };
  });
  const withMaps = await withConcurrency(prepared, 4, async ({ meeting, round, translatedName, fallback }) => {
    let mapPath = fallback?.mapPath || null;
    let mapSource = null;
    let mapData = null;
    if (meeting.circuit_info_url) {
      try {
        mapData = await fetchJson(meeting.circuit_info_url);
        const fetchedPath = circuitPath(mapData);
        if (fetchedPath) { mapPath = fetchedPath; mapSource = meeting.circuit_info_url; }
      }
      catch (error) { mapData = null; console.warn(`Circuit map unavailable for ${meeting.meeting_name}: ${error.message}`); }
    }
    const circuit = CIRCUITS[meeting.circuit_short_name] || [fallback?.circuitName || `${meeting.circuit_short_name} 賽道`, String(meeting.circuit_short_name || "Formula 1 Circuit").toUpperCase()];
    const meetingSessions = allSessions.filter((session) => session.meeting_key === meeting.meeting_key);
    const eventId = fallback?.id || `${meeting.meeting_name.replace(/ Grand Prix$/, "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}-${years[i]}`;
    const fallbackSessions = (fallback?.sessions || []).map((session) => ({ ...session }));
    const normalizedSessions = normalizeSessions(meetingSessions, eventId, fallbackSessions, meeting);
    const geometry = projectedCircuitGeometry(mapData);
    const turnMarkers = (geometry?.corners || []).map((corner) => {
      const point = corner.trackPosition;
      if (!Number.isFinite(point?.x) || !Number.isFinite(point?.y)) return null;
      const projected = geometry.toSvg(point);
      return { number: Number(corner.number), x: Number(projected.x.toFixed(1)), y: Number(projected.y.toFixed(1)) };
    }).filter((corner) => Number.isFinite(corner?.number));
    return {
      id: eventId,
      seasonYear: years[i],
      round,
      meetingKey: meeting.meeting_key,
      circuitKey: meeting.circuit_key,
      meetingNameEn: meeting.meeting_name,
      name: translatedName,
      country: COUNTRY_ZH[meeting.country_name] || String(meeting.country_name || "FORMULA 1").toUpperCase(),
      city: meeting.location || "",
      circuitShortName: meeting.circuit_short_name || "",
      _geometry: geometry,
      turnMarkers,
      circuitId: fallback?.circuitId || String(meeting.circuit_key),
      circuitName: circuit[0],
      circuitNameEn: circuit[1],
      circuitImage: meeting.circuit_image || null,
      lengthKm: fallback?.lengthKm ?? null,
      laps: fallback?.laps ?? null,
      lapRecord: fallback?.lapRecord || "待同步",
      description: fallback?.description || `${meeting.location || circuit[0]}舉辦的 ${translatedName}，賽道資料將依公開來源逐步補齊。`,
      trackNotes: fallback?.trackNotes || ["賽道介紹尚待賽道資料來源補齊。", "賽事時間以台北時間顯示。"],
      mapPath: mapPath || "M52 112 C40 94 48 69 72 63 L119 58 C140 55 146 37 166 39 C185 41 188 59 176 74 L154 99 C144 111 154 126 170 123 L225 110 C247 104 257 81 280 86 C304 92 300 119 280 128 L231 149 C203 161 171 145 161 122 L143 90 C137 78 121 79 111 91 L89 118 C77 132 61 127 52 112 Z",
      modeZones: fallback?.modeZones || { status: "unpublished", straightModeZones: [], attackModeCheckpoints: [], publishedAt: null, sourceUrl: null },
      calendarStartDate: meeting.date_start?.slice(0, 10) || null,
      calendarEndDate: meeting.date_end?.slice(0, 10) || null,
      endsAtUtc: meeting.date_end || null,
      sessions: normalizedSessions,
      historyRecords: fallback?.historyRecords || [],
      dataSources: { schedule: "OpenF1 API", circuitMap: mapSource }
    };
  });
  records.push(...withMaps);
}

const meetingCache = new Map(years.map((year, index) => [year, yearData[index][0]]));
const sessionCache = new Map(years.map((year, index) => [year, yearData[index][1]]));
async function historyYear(year) {
  if (!meetingCache.has(year)) {
    const [meetings, sessions] = await Promise.all([
      fetchJson(`https://api.openf1.org/v1/meetings?year=${year}`),
      fetchJson(`https://api.openf1.org/v1/sessions?year=${year}`)
    ]);
    meetingCache.set(year, meetings);
    sessionCache.set(year, sessions);
  }
  return { meetings: meetingCache.get(year), sessions: sessionCache.get(year) };
}

const now = new Date();
const upcomingEvents = records.filter((event) => event.endsAtUtc && new Date(event.endsAtUtc) > now)
  .sort((a, b) => {
    const start = (event) => event.sessions.map((session) => session.startsAtUtc ? new Date(session.startsAtUtc).getTime() : Infinity).reduce((min, value) => Math.min(min, value), Infinity);
    return start(a) - start(b);
  });
const nearestEvent = upcomingEvents[0] || null;

function summarizeStrategies(stints, drivers) {
  const driverNames = new Map(drivers.map((driver) => [driver.driver_number, `${driver.first_name || ""} ${driver.last_name || ""}`.trim() || driver.full_name || driver.broadcast_name || `車手 ${driver.driver_number}`]));
  const tyreLabels = { SOFT: "軟胎", MEDIUM: "中性胎", HARD: "硬胎", INTERMEDIATE: "半雨胎", WET: "全雨胎" };
  const byDriver = new Map();
  stints.forEach((stint) => {
    if (!byDriver.has(stint.driver_number)) byDriver.set(stint.driver_number, []);
    byDriver.get(stint.driver_number).push(stint);
  });
  const patterns = new Map();
  for (const [driverNumber, driverStints] of byDriver) {
    const ordered = driverStints.sort((a, b) => a.stint_number - b.stint_number);
    if (!ordered.length || ordered.some((stint) => !stint.compound)) continue;
    const compounds = ordered.map((stint) => tyreLabels[String(stint.compound).toUpperCase()] || String(stint.compound));
    const key = compounds.join("|");
    if (!patterns.has(key)) patterns.set(key, { tyres: compounds, stops: Math.max(0, ordered.length - 1), drivers: [] });
    patterns.get(key).drivers.push(driverNames.get(driverNumber) || `車手 ${driverNumber}`);
  }
  const sorted = [...patterns.values()].sort((a, b) => b.drivers.length - a.drivers.length || b.stops - a.stops);
  const selected = sorted.length < 2 ? sorted : [sorted[0], sorted.find((pattern) => pattern.stops !== sorted[0].stops) || sorted[1]];
  return selected.map((pattern, index) => ({
      kind: index === 0 ? "mainstream" : "special",
      label: index === 0 ? "主流策略" : "特殊策略",
      driver: pattern.drivers[0],
      stops: pattern.stops,
      tyres: pattern.tyres,
      detail: `依 ${pattern.drivers.length} 位車手的正賽 stint 資料彙整。`,
      sampleCount: pattern.drivers.length
    }));
}

async function fetchHistoryForCircuit(event) {
  if (!event?.circuitKey) return null;
  const yearBeforeEvent = event.seasonYear - 1;
  for (let year = yearBeforeEvent; year >= 2018; year--) {
    const { meetings, sessions } = await historyYear(year);
    const previousMeetings = meetings.filter((meeting) => meeting.meeting_name?.endsWith("Grand Prix") &&
      meeting.is_cancelled !== true && meeting.circuit_key === event.circuitKey &&
      new Date(meeting.date_start) < new Date(`${event.calendarStartDate}T00:00:00Z`))
      .sort((a, b) => new Date(b.date_start) - new Date(a.date_start));
    for (const previousMeeting of previousMeetings) {
      const sessionSet = sessions.filter((session) => session.meeting_key === previousMeeting.meeting_key);
      const raceSession = sessionSet.find((session) => session.session_name === "Race");
      if (!raceSession) continue;
      const qualifyingSession = sessionSet.find((session) => session.session_name === "Qualifying");
      const [raceResult, qualifyingResult, stints, drivers] = await Promise.all([
        fetchJson(`https://api.openf1.org/v1/session_result?session_key=${raceSession.session_key}`),
        qualifyingSession ? fetchJson(`https://api.openf1.org/v1/session_result?session_key=${qualifyingSession.session_key}`) : Promise.resolve([]),
        fetchJson(`https://api.openf1.org/v1/stints?session_key=${raceSession.session_key}`),
        fetchJson(`https://api.openf1.org/v1/drivers?session_key=${raceSession.session_key}`)
      ]);
      const classified = raceResult.filter((result) => !result.dnf && !result.dns && !result.dsq && Number.isFinite(result.position))
        .sort((a, b) => a.position - b.position);
      const winner = classified[0];
      if (!winner) continue;
      const driversByNumber = new Map(drivers.map((driver) => [driver.driver_number, driver]));
      const poleRecord = qualifyingResult.filter((result) => !result.dsq && Number.isFinite(result.position))
        .sort((a, b) => a.position - b.position)[0];
      const poleDriver = poleRecord ? driversByNumber.get(poleRecord.driver_number) : null;
      const winnerDriver = driversByNumber.get(winner.driver_number);
      const translateEventName = EVENT_NAMES[previousMeeting.meeting_name] || event.name;
      return {
        year,
        eventName: translateEventName,
        winner: winnerDriver ? `${winnerDriver.first_name} ${winnerDriver.last_name}` : null,
        pole: poleDriver ? `${poleDriver.first_name} ${poleDriver.last_name}` : null,
        raceLaps: winner.number_of_laps || null,
        strategies: summarizeStrategies(stints, drivers),
        sourceLabel: "OpenF1 公開賽事與輪胎 stint 資料",
        sourceUrl: "https://openf1.org/"
      };
    }
  }
  return null;
}

for (const event of upcomingEvents.slice(0, 2)) await refreshNearestTrackInfo(event);

if (nearestEvent) {
  try {
    const record = await fetchHistoryForCircuit(nearestEvent);
    if (record) nearestEvent.historyRecords = [record];
    else console.warn(`No previous race result found for ${nearestEvent.circuitName}.`);
  } catch (error) {
    console.warn(`Historical result data unavailable: ${error.message}`);
  }
}

const payload = {
  source: "OpenF1 API",
  years,
  events: records
};
for (const event of records) delete event._geometry;
const output = `// Generated by scripts/sync-calendar.mjs. Do not edit manually.\n(function (root) {\n  const data = ${JSON.stringify(payload, null, 2)};\n  root.F1CalendarData = data;\n  if (typeof module !== "undefined" && module.exports) module.exports = data;\n})(typeof globalThis !== "undefined" ? globalThis : window);\n`;
await writeFile(path.join(root, "js", "calendar-data.js"), output, "utf8");
console.log(`Wrote ${records.length} meetings for ${years.join(" and ")}.`);
