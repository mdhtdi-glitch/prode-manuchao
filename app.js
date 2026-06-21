const API_STATE_URL = "/api/state";
const UI_STORAGE_KEY = "prode-manuchao-ui";

const initialPlayers = ["Martín", "Jopi", "Mami", "Manu"];
const groupTeams = {
  A: ["Mexico", "Sudafrica", "Corea Republica", "Chequia"],
  B: ["Canada", "Bosnia y Herzegovina", "Qatar", "Suiza"],
  C: ["Brasil", "Haiti", "Escocia", "Marruecos"],
  D: ["Estados Unidos", "Australia", "Turquia", "Paraguay"],
  E: ["Alemania", "Curazao", "Costa de Marfil", "Ecuador"],
  F: ["Paises Bajos", "Japon", "Suecia", "Tunez"],
  G: ["Belgica", "Egipto", "Iran", "Nueva Zelanda"],
  H: ["Espana", "Cabo Verde", "Arabia Saudita", "Uruguay"],
  I: ["Francia", "Senegal", "Irak", "Noruega"],
  J: ["Argentina", "Argelia", "Austria", "Jordania"],
  K: ["Portugal", "RD Congo", "Uzbekistan", "Colombia"],
  L: ["Inglaterra", "Croacia", "Ghana", "Panama"]
};

const groupDates = {
  A: ["2026-06-11", "2026-06-18", "2026-06-24"],
  B: ["2026-06-12", "2026-06-18", "2026-06-24"],
  C: ["2026-06-13", "2026-06-19", "2026-06-24"],
  D: ["2026-06-12", "2026-06-19", "2026-06-25"],
  E: ["2026-06-14", "2026-06-20", "2026-06-25"],
  F: ["2026-06-14", "2026-06-20", "2026-06-25"],
  G: ["2026-06-15", "2026-06-21", "2026-06-26"],
  H: ["2026-06-15", "2026-06-21", "2026-06-26"],
  I: ["2026-06-16", "2026-06-22", "2026-06-26"],
  J: ["2026-06-16", "2026-06-22", "2026-06-27"],
  K: ["2026-06-17", "2026-06-23", "2026-06-27"],
  L: ["2026-06-17", "2026-06-23", "2026-06-27"]
};

const state = {
  players: [],
  matches: [],
  predictions: [],
  selectedPlayerId: null,
  selectedStage: "Todos"
};

function uid(prefix) {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

function readUiState() {
  try {
    return JSON.parse(localStorage.getItem(UI_STORAGE_KEY)) || {};
  } catch {
    return {};
  }
}

function writeUiState() {
  localStorage.setItem(UI_STORAGE_KEY, JSON.stringify({
    selectedPlayerId: state.selectedPlayerId,
    selectedStage: state.selectedStage
  }));
}

async function readState() {
  const response = await fetch(API_STATE_URL, { headers: { Accept: "application/json" } });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error("No se pudo leer la base compartida.");
  return response.json();
}

async function writeState() {
  const copy = {
    players: state.players,
    matches: state.matches,
    predictions: state.predictions
  };
  const response = await fetch(API_STATE_URL, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(copy)
  });
  if (!response.ok) throw new Error("No se pudo guardar en la base compartida.");
  writeUiState();
}

function seedMatches() {
  const matches = [];
  let n = 1;
  Object.entries(groupTeams).forEach(([group, teams]) => {
    const pairings = [[0, 1], [2, 3], [0, 2], [3, 1], [3, 0], [1, 2]];
    pairings.forEach((pair, index) => {
      const date = groupDates[group][Math.floor(index / 2)];
      matches.push({
        id: uid("match"),
        number: n++,
        date,
        time: index % 2 === 0 ? "16:00" : "19:00",
        stage: `Grupo ${group}`,
        home: teams[pair[0]],
        away: teams[pair[1]],
        knockout: false,
        homeScore: null,
        awayScore: null,
        qualified: ""
      });
    });
  });

  const knockout = [
    ["32avos", 16, "2026-06-28"], ["Octavos", 8, "2026-07-04"],
    ["Cuartos", 4, "2026-07-09"], ["Semifinal", 2, "2026-07-14"],
    ["Tercer puesto", 1, "2026-07-18"], ["Final", 1, "2026-07-19"]
  ];
  knockout.forEach(([stage, count, startDate]) => {
    for (let i = 1; i <= count; i += 1) {
      const date = new Date(`${startDate}T12:00:00`);
      if (stage === "32avos") date.setDate(date.getDate() + Math.floor((i - 1) / 3));
      if (stage === "Octavos") date.setDate(date.getDate() + Math.floor((i - 1) / 2));
      if (stage === "Cuartos") date.setDate(date.getDate() + Math.floor((i - 1) / 2));
      if (stage === "Semifinal") date.setDate(date.getDate() + i - 1);
      matches.push({
        id: uid("match"),
        number: n++,
        date: date.toISOString().slice(0, 10),
        time: ["16:00", "19:00", "22:00"][(i - 1) % 3],
        stage,
        home: `${stage} ${i} - Equipo local`,
        away: `${stage} ${i} - Equipo visitante`,
        knockout: stage !== "32avos" || true,
        homeScore: null,
        awayScore: null,
        qualified: ""
      });
    }
  });
  return matches;
}

function seedState() {
  state.players = initialPlayers.map((name, index) => ({
    id: uid("player"),
    name,
    admin: name === "Manu"
  }));
  state.matches = seedMatches();
  state.predictions = [];
  state.selectedPlayerId = state.players.find(player => player.name === "Manu")?.id || state.players[0].id;
}

function hydrate(saved) {
  const ui = readUiState();
  Object.assign(state, saved);
  normalizeState();
  state.selectedPlayerId = ui.selectedPlayerId;
  state.selectedStage = ui.selectedStage;
  normalizeUiSelection();
}

function normalizeState() {
  state.players.forEach(player => {
    if (player.name === "Josefina") player.name = "Jopi";
  });
  const manu = state.players.find(player => player.name === "Manu");
  if (manu) {
    state.players.forEach(player => {
      player.admin = player.id === manu.id;
    });
  }
}

function normalizeUiSelection() {
  if (!state.players.some(player => player.id === state.selectedPlayerId)) {
    state.selectedPlayerId = state.players[0]?.id || null;
  }
  if (!stages().includes(state.selectedStage)) {
    state.selectedStage = "Todos";
  }
}

function kickoff(match) {
  return new Date(`${match.date}T${match.time || "00:00"}:00`);
}

function isLocked(match) {
  return new Date() >= kickoff(match);
}

function isPlayed(match) {
  return Number.isInteger(match.homeScore) && Number.isInteger(match.awayScore);
}

function resultType(home, away) {
  if (home > away) return "H";
  if (away > home) return "A";
  return "D";
}

function scorePrediction(pred, match) {
  if (!pred || !isPlayed(match)) {
    return { points: 0, exact: 0, result: 0, diff: 0, goals: 0, qualified: 0 };
  }
  const exact = pred.homeScore === match.homeScore && pred.awayScore === match.awayScore ? 1 : 0;
  if (exact) {
    return {
      points: 5 + (match.knockout && pred.qualified && pred.qualified === match.qualified ? 2 : 0),
      exact: 1,
      result: 1,
      diff: 0,
      goals: 0,
      qualified: match.knockout && pred.qualified === match.qualified ? 1 : 0
    };
  }
  const result = resultType(pred.homeScore, pred.awayScore) === resultType(match.homeScore, match.awayScore) ? 1 : 0;
  const diff = pred.homeScore - pred.awayScore === match.homeScore - match.awayScore ? 1 : 0;
  const goals = pred.homeScore === match.homeScore || pred.awayScore === match.awayScore ? 1 : 0;
  const qualified = match.knockout && pred.qualified && pred.qualified === match.qualified ? 1 : 0;
  return {
    points: (result ? 3 : 0) + (diff ? 1 : 0) + (goals ? 1 : 0) + (qualified ? 2 : 0),
    exact,
    result,
    diff,
    goals,
    qualified
  };
}

function getPrediction(playerId, matchId) {
  return state.predictions.find(p => p.playerId === playerId && p.matchId === matchId);
}

function upsertPrediction(playerId, matchId, values) {
  const existing = getPrediction(playerId, matchId);
  if (existing) Object.assign(existing, values);
  else state.predictions.push({ id: uid("pred"), playerId, matchId, ...values });
}

function standings(stage = "Todos") {
  const matches = filteredMatches(stage);
  return state.players.map(player => {
    const row = { player, predicted: 0, exact: 0, result: 0, total: 0 };
    matches.forEach(match => {
      const pred = getPrediction(player.id, match.id);
      if (pred) row.predicted += 1;
      const scored = scorePrediction(pred, match);
      row.exact += scored.exact;
      row.result += scored.result;
      row.total += scored.points;
    });
    return row;
  }).sort((a, b) => b.total - a.total || b.exact - a.exact || a.player.name.localeCompare(b.player.name));
}

function stages() {
  return ["Todos", ...Array.from(new Set(state.matches.map(m => m.stage))).sort((a, b) => {
    const order = ["Grupo", "32avos", "Octavos", "Cuartos", "Semifinal", "Tercer puesto", "Final"];
    return order.findIndex(x => a.startsWith(x)) - order.findIndex(x => b.startsWith(x)) || a.localeCompare(b);
  })];
}

function filteredMatches(stage = state.selectedStage) {
  const matches = stage === "Todos" ? state.matches : state.matches.filter(m => m.stage === stage);
  return [...matches].sort((a, b) => kickoff(a) - kickoff(b) || a.number - b.number);
}

function fmtDate(match) {
  return new Intl.DateTimeFormat("es-AR", {
    weekday: "short", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit"
  }).format(kickoff(match));
}

function toast(message) {
  const el = document.createElement("div");
  el.className = "toast";
  el.textContent = message;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 2600);
}

function el(html) {
  const t = document.createElement("template");
  t.innerHTML = html.trim();
  return t.content.firstElementChild;
}

function empty() {
  return document.getElementById("emptyState").content.cloneNode(true);
}

function renderSelectors() {
  const playerSelect = document.getElementById("playerSelect");
  playerSelect.innerHTML = state.players.map(p => `<option value="${p.id}">${p.name}${p.admin ? " (admin)" : ""}</option>`).join("");
  playerSelect.value = state.selectedPlayerId;

  const stageFilter = document.getElementById("stageFilter");
  stageFilter.innerHTML = stages().map(s => `<option>${s}</option>`).join("");
  stageFilter.value = state.selectedStage;
}

function matchStatus(match, playerId = state.selectedPlayerId) {
  if (isPlayed(match)) return `<span class="badge done">${match.homeScore}-${match.awayScore}</span>`;
  if (isLocked(match)) return `<span class="badge locked">Bloqueado</span>`;
  if (!getPrediction(playerId, match.id)) return `<span class="badge warn">Pendiente</span>`;
  return `<span class="badge done">Cargado</span>`;
}

function renderMiniMatch(match) {
  return el(`
    <article class="match-card">
      <div class="match-top">
        <div>
          <p class="teams">${match.home} vs ${match.away}</p>
          <p class="meta">#${match.number} · ${match.stage} · ${fmtDate(match)}</p>
        </div>
        ${matchStatus(match)}
      </div>
      <div class="actions">
        <button data-detail="${match.id}">Detalle</button>
      </div>
    </article>
  `);
}

function renderDashboard() {
  const now = new Date();
  const upcoming = filteredMatches().filter(m => kickoff(m) > now).slice(0, 5);
  const pending = filteredMatches().filter(m => kickoff(m) > now && !getPrediction(state.selectedPlayerId, m.id)).slice(0, 5);
  const played = filteredMatches().filter(isPlayed).slice(-5).reverse();
  const board = standings().slice(0, 5);

  const dashboard = document.getElementById("dashboard");
  dashboard.innerHTML = `
    <div class="dashboard-grid">
      <section class="panel"><div class="panel-head"><h2>Proximos partidos</h2></div><div id="dashUpcoming" class="list"></div></section>
      <section class="panel"><div class="panel-head"><h2>Pendientes</h2></div><div id="dashPending" class="list"></div></section>
      <section class="panel"><div class="panel-head"><h2>Ya jugados</h2></div><div id="dashPlayed" class="list"></div></section>
      <section class="panel"><div class="panel-head"><h2>Tabla general</h2></div><div class="table-wrap"><table><thead><tr><th>Jugador</th><th>Pts</th><th>Exactos</th><th>Pron.</th></tr></thead><tbody>${board.map(r => `<tr><td>${r.player.name}</td><td><b>${r.total}</b></td><td>${r.exact}</td><td>${r.predicted}</td></tr>`).join("")}</tbody></table></div></section>
    </div>
  `;
  [["dashUpcoming", upcoming], ["dashPending", pending], ["dashPlayed", played]].forEach(([id, list]) => {
    const target = document.getElementById(id);
    if (!list.length) target.appendChild(empty());
    list.forEach(m => target.appendChild(renderMiniMatch(m)));
  });
}

function renderPredictionCard(match) {
  const pred = getPrediction(state.selectedPlayerId, match.id);
  const locked = isLocked(match);
  const card = el(`
    <article class="match-card">
      <div class="match-top">
        <div>
          <p class="teams">${match.home} vs ${match.away}</p>
          <p class="meta">#${match.number} · ${match.stage} · ${fmtDate(match)}</p>
        </div>
        ${matchStatus(match)}
      </div>
      <div class="score-row">
        <label>${match.home}<input inputmode="numeric" type="number" min="0" value="${pred?.homeScore ?? ""}" ${locked ? "disabled" : ""} data-pred-home="${match.id}"></label>
        <span></span>
        <span></span>
        <label>${match.away}<input inputmode="numeric" type="number" min="0" value="${pred?.awayScore ?? ""}" ${locked ? "disabled" : ""} data-pred-away="${match.id}"></label>
      </div>
      ${match.knockout ? `<div class="qualifier-row"><label>Clasificado<select ${locked ? "disabled" : ""} data-pred-qualified="${match.id}"><option value="">Sin elegir</option><option ${pred?.qualified === match.home ? "selected" : ""}>${match.home}</option><option ${pred?.qualified === match.away ? "selected" : ""}>${match.away}</option></select></label><span class="badge">+2 pts</span></div>` : ""}
      <div class="actions">
        <button class="primary" data-save-pred="${match.id}" ${locked ? "disabled" : ""}>Guardar</button>
        <button data-detail="${match.id}">Detalle</button>
      </div>
    </article>
  `);
  return card;
}

function renderPredictions() {
  const target = document.getElementById("predictions");
  target.innerHTML = `<section class="panel"><div class="panel-head"><h2>Cargar pronosticos</h2><span class="badge">${state.players.find(p => p.id === state.selectedPlayerId)?.name || ""}</span></div><div id="predList" class="grid"></div></section>`;
  const list = document.getElementById("predList");
  filteredMatches().forEach(m => list.appendChild(renderPredictionCard(m)));
  if (!filteredMatches().length) list.appendChild(empty());
}

function renderStandings() {
  const general = standings("Todos");
  const stageRows = standings(state.selectedStage);
  const target = document.getElementById("standings");
  const table = rows => `<div class="table-wrap"><table><thead><tr><th>Jugador</th><th>Pronosticados</th><th>Exactos</th><th>Ganador/empate</th><th>Total</th></tr></thead><tbody>${rows.map(r => `<tr><td><b>${r.player.name}</b></td><td>${r.predicted}</td><td>${r.exact}</td><td>${r.result}</td><td><b>${r.total}</b></td></tr>`).join("")}</tbody></table></div>`;
  target.innerHTML = `
    <div class="grid">
      <section class="panel"><div class="panel-head"><h2>Tabla general</h2></div>${table(general)}</section>
      <section class="panel"><div class="panel-head"><h2>Ranking por etapa</h2><span class="badge">${state.selectedStage}</span></div>${table(stageRows)}</section>
    </div>
  `;
}

function renderMatches() {
  const target = document.getElementById("matches");
  target.innerHTML = `<section class="panel"><div class="panel-head"><h2>Partidos</h2><span class="badge">${filteredMatches().length}</span></div><div id="matchList" class="grid"></div></section>`;
  const list = document.getElementById("matchList");
  filteredMatches().forEach(m => list.appendChild(renderMiniMatch(m)));
}

function renderAdmin() {
  const selected = state.players.find(p => p.id === state.selectedPlayerId);
  const target = document.getElementById("admin");
  if (!selected?.admin) {
    target.innerHTML = `<section class="panel"><h2>Administracion</h2><p class="meta">El jugador seleccionado no es administrador.</p></section>`;
    return;
  }
  target.innerHTML = `
    <div class="admin-grid">
      <section class="panel">
        <div class="panel-head"><h2>Jugadores</h2></div>
        <form id="addPlayerForm" class="actions"><input name="name" placeholder="Nuevo jugador" required><button class="primary">Agregar</button></form>
        <div class="list" id="playersAdmin"></div>
        <hr>
        <div class="actions">
          <button id="exportBtn">Exportar respaldo</button>
          <button id="importBtn">Importar respaldo</button>
          <input id="importFile" type="file" accept="application/json" hidden>
        </div>
      </section>
      <section class="panel">
        <div class="panel-head"><h2>Partidos y resultados</h2><button class="primary" id="newMatchBtn">Nuevo partido</button></div>
        <form id="matchForm" class="form-grid">
          <input name="matchId" type="hidden">
          <label>Nro<input name="number" type="number" required></label>
          <label>Fecha<input name="date" type="date" required></label>
          <label>Hora<input name="time" type="time" required></label>
          <label>Grupo o instancia<input name="stage" required></label>
          <label>Local<input name="home" required></label>
          <label>Visitante<input name="away" required></label>
          <label>Goles local<input name="homeScore" type="number" min="0"></label>
          <label>Goles visitante<input name="awayScore" type="number" min="0"></label>
          <label>Clasificado<select name="qualified"><option value="">No aplica / sin cargar</option></select></label>
          <label><span>Eliminatoria</span><select name="knockout"><option value="false">No</option><option value="true">Si</option></select></label>
          <div class="actions wide"><button class="primary">Guardar partido</button><button type="button" id="clearMatchBtn">Limpiar</button></div>
        </form>
        <div class="list" id="adminMatches"></div>
      </section>
    </div>
  `;

  const playersAdmin = document.getElementById("playersAdmin");
  state.players.forEach(player => {
    playersAdmin.appendChild(el(`
      <div class="player-row">
        <input value="${player.name}" data-player-name="${player.id}">
        <button data-toggle-admin="${player.id}">${player.admin ? "Admin" : "Hacer admin"}</button>
        <button class="danger" data-delete-player="${player.id}">Eliminar</button>
      </div>
    `));
  });

  const adminMatches = document.getElementById("adminMatches");
  filteredMatches().forEach(match => {
    adminMatches.appendChild(el(`
      <div class="admin-match-row">
        <div><b>#${match.number} ${match.home} vs ${match.away}</b><p class="meta">${match.stage} · ${fmtDate(match)} · ${isPlayed(match) ? `Resultado ${match.homeScore}-${match.awayScore}` : "Sin resultado"}</p></div>
        <button data-edit-match="${match.id}">Editar</button>
        <button class="danger" data-delete-match="${match.id}">Eliminar</button>
      </div>
    `));
  });
}

function renderAll() {
  renderSelectors();
  renderDashboard();
  renderPredictions();
  renderStandings();
  renderMatches();
  renderAdmin();
}

function setQualifiedOptions(form, match) {
  form.qualified.innerHTML = `<option value="">No aplica / sin cargar</option><option>${match.home}</option><option>${match.away}</option>`;
  form.qualified.value = match.qualified || "";
}

function showMatchDetail(matchId) {
  const match = state.matches.find(m => m.id === matchId);
  const rows = state.players.map(player => {
    const pred = getPrediction(player.id, match.id);
    const visible = isLocked(match) || isPlayed(match) || player.id === state.selectedPlayerId;
    const scored = scorePrediction(pred, match);
    return `<tr><td>${player.name}</td><td>${visible && pred ? `${pred.homeScore}-${pred.awayScore}${pred.qualified ? ` · Clasifica ${pred.qualified}` : ""}` : "Oculto"}</td><td>${isPlayed(match) && pred ? scored.points : "-"}</td></tr>`;
  }).join("");
  document.getElementById("matchDetail").innerHTML = `
    <div class="panel-head"><div><h2>${match.home} vs ${match.away}</h2><p class="meta">#${match.number} · ${match.stage} · ${fmtDate(match)}</p></div>${matchStatus(match)}</div>
    <p class="meta">Resultado real: ${isPlayed(match) ? `${match.homeScore}-${match.awayScore}` : "sin cargar"}${match.qualified ? ` · Clasificado: ${match.qualified}` : ""}</p>
    <div class="table-wrap"><table><thead><tr><th>Jugador</th><th>Pronostico</th><th>Puntos</th></tr></thead><tbody>${rows}</tbody></table></div>
  `;
  document.getElementById("matchDialog").showModal();
}

async function saveAndRender(message) {
  normalizeUiSelection();
  await writeState();
  renderAll();
  if (message) toast(message);
}

document.addEventListener("click", async event => {
  const button = event.target.closest("button");
  if (!button) return;

  if (button.dataset.view) {
    document.querySelectorAll(".tab").forEach(t => t.classList.toggle("active", t === button));
    document.querySelectorAll(".view").forEach(v => v.classList.toggle("active", v.id === button.dataset.view));
  }

  if (button.dataset.detail) showMatchDetail(button.dataset.detail);

  if (button.dataset.savePred) {
    const match = state.matches.find(m => m.id === button.dataset.savePred);
    if (isLocked(match)) return toast("El partido ya empezo. El pronostico esta bloqueado.");
    const home = Number(document.querySelector(`[data-pred-home="${match.id}"]`).value);
    const away = Number(document.querySelector(`[data-pred-away="${match.id}"]`).value);
    if (!Number.isInteger(home) || !Number.isInteger(away) || home < 0 || away < 0) return toast("Carga goles validos para ambos equipos.");
    const qualified = document.querySelector(`[data-pred-qualified="${match.id}"]`)?.value || "";
    upsertPrediction(state.selectedPlayerId, match.id, { homeScore: home, awayScore: away, qualified });
    await saveAndRender("Pronostico guardado.");
  }

  if (button.dataset.toggleAdmin) {
    const player = state.players.find(p => p.id === button.dataset.toggleAdmin);
    player.admin = !player.admin;
    await saveAndRender("Permisos actualizados.");
  }

  if (button.dataset.deletePlayer) {
    state.players = state.players.filter(p => p.id !== button.dataset.deletePlayer);
    state.predictions = state.predictions.filter(p => p.playerId !== button.dataset.deletePlayer);
    if (state.selectedPlayerId === button.dataset.deletePlayer) state.selectedPlayerId = state.players[0]?.id || null;
    await saveAndRender("Jugador eliminado.");
  }

  if (button.dataset.editMatch) {
    const match = state.matches.find(m => m.id === button.dataset.editMatch);
    const form = document.getElementById("matchForm");
    Object.entries(match).forEach(([key, value]) => {
      const fieldName = key === "id" ? "matchId" : key;
      if (form.elements[fieldName]) form.elements[fieldName].value = value ?? "";
    });
    form.knockout.value = String(Boolean(match.knockout));
    setQualifiedOptions(form, match);
    window.scrollTo({ top: form.getBoundingClientRect().top + window.scrollY - 120, behavior: "smooth" });
  }

  if (button.dataset.deleteMatch) {
    state.matches = state.matches.filter(m => m.id !== button.dataset.deleteMatch);
    state.predictions = state.predictions.filter(p => p.matchId !== button.dataset.deleteMatch);
    await saveAndRender("Partido eliminado.");
  }

  if (button.id === "newMatchBtn" || button.id === "clearMatchBtn") {
    const form = document.getElementById("matchForm");
    form.reset();
    form.matchId.value = "";
    form.number.value = state.matches.length + 1;
    form.date.value = "2026-06-11";
    form.time.value = "16:00";
    form.stage.value = state.selectedStage === "Todos" ? "Grupo A" : state.selectedStage;
  }

  if (button.id === "exportBtn") {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "prode-familiar-2026.json";
    a.click();
    URL.revokeObjectURL(url);
  }

  if (button.id === "importBtn") document.getElementById("importFile").click();

  if (button.id === "notifyBtn") {
    if (!("Notification" in window)) return toast("Este navegador no soporta notificaciones.");
    const permission = await Notification.requestPermission();
    if (permission === "granted") {
      const pending = filteredMatches().filter(m => kickoff(m) > new Date() && kickoff(m) - new Date() < 86400000 && !getPrediction(state.selectedPlayerId, m.id));
      new Notification("Prode Manuchao", { body: pending.length ? `Tenes ${pending.length} pronosticos pendientes en las proximas 24 hs.` : "Avisos activados." });
    }
  }
});

document.addEventListener("change", async event => {
  if (event.target.id === "playerSelect") {
    state.selectedPlayerId = event.target.value;
    await saveAndRender();
  }
  if (event.target.id === "stageFilter") {
    state.selectedStage = event.target.value;
    await saveAndRender();
  }
  if (event.target.dataset.playerName) {
    const player = state.players.find(p => p.id === event.target.dataset.playerName);
    player.name = event.target.value.trim() || player.name;
    await saveAndRender("Nombre actualizado.");
  }
  if (event.target.id === "importFile" && event.target.files[0]) {
    const imported = JSON.parse(await event.target.files[0].text());
    hydrate(imported);
    await saveAndRender("Respaldo importado.");
  }
});

document.addEventListener("submit", async event => {
  if (event.target.id === "addPlayerForm") {
    event.preventDefault();
    const name = new FormData(event.target).get("name").trim();
    if (!name) return;
    state.players.push({ id: uid("player"), name, admin: false });
    event.target.reset();
    await saveAndRender("Jugador agregado.");
  }

  if (event.target.matches("#matchForm")) {
    event.preventDefault();
    const form = event.target;
    const data = Object.fromEntries(new FormData(form).entries());
    const match = {
      id: data.matchId || uid("match"),
      number: Number(data.number),
      date: data.date,
      time: data.time,
      stage: data.stage.trim(),
      home: data.home.trim(),
      away: data.away.trim(),
      knockout: data.knockout === "true",
      homeScore: data.homeScore === "" ? null : Number(data.homeScore),
      awayScore: data.awayScore === "" ? null : Number(data.awayScore),
      qualified: data.qualified || ""
    };
    const index = state.matches.findIndex(m => m.id === match.id);
    if (index >= 0) state.matches[index] = match;
    else state.matches.push(match);
    await saveAndRender("Partido guardado. Tabla recalculada.");
  }
});

async function init() {
  const saved = await readState();
  if (saved) {
    hydrate(saved);
  } else {
    seedState();
    const ui = readUiState();
    state.selectedPlayerId = ui.selectedPlayerId || state.selectedPlayerId;
    state.selectedStage = ui.selectedStage || state.selectedStage;
    normalizeUiSelection();
  }
  renderAll();
  await writeState();
}

init().catch(error => {
  console.error(error);
  document.body.innerHTML = `<main><section class="panel"><h1>Error</h1><p>No se pudo iniciar la aplicacion.</p></section></main>`;
});
