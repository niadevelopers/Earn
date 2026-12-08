const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => Array.from(document.querySelectorAll(selector));

const storageKey = 'rebuild-mode-v1';
function getNairobiDate() {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Nairobi', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date());
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${values.year}-${values.month}-${values.day}`;
}
const todayKey = getNairobiDate();
const defaultState = {
  date: todayKey,
  streak: 0,
  lastCompletedDate: '',
  reps: 0,
  minutes: 0,
  wins: 0,
  missionDone: false,
  checkin: { mood: 5, anxiety: 5, craving: 3, energy: 4, sleep: 4, money: 8, avoidance: 7 },
  checkinHistory: {},
  logs: {},
  countedLogs: {},
  winLogs: {},
  selectedTask: '',
  urgeStep: 0,
  practiceDone: false,
  quoteIndex: 0,
};
let persistenceWarningShown = false;
let state = loadState();

function loadState() {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey));
    if (!saved || saved.date !== todayKey) {
      return {
        ...defaultState,
        streak: saved?.streak || 0,
        lastCompletedDate: saved?.lastCompletedDate || '',
        reps: saved?.reps || 0,
        minutes: saved?.minutes || 0,
        wins: saved?.wins || 0,
        checkinHistory: saved?.checkinHistory || {},
      };
    }
    return {
      ...defaultState,
      ...saved,
      checkin: { ...defaultState.checkin, ...(saved.checkin || {}) },
      checkinHistory: saved.checkinHistory || {},
      logs: saved.logs || {},
      countedLogs: saved.countedLogs || {},
      winLogs: saved.winLogs || {},
    };
  } catch (error) {
    return { ...defaultState };
  }
}
function saveState() {
  try {
    localStorage.setItem(storageKey, JSON.stringify(state));
  } catch (error) {
    if (!persistenceWarningShown) {
      persistenceWarningShown = true;
      toast('Browser storage is unavailable. This session can still run, but may not persist.');
    }
  }
}
function toast(message) {
  const el = $('#toast');
  if (!el) return;
  el.textContent = message;
  el.classList.add('show');
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => el.classList.remove('show'), 2400);
}
function addRep(amount = 1) {
  state.reps += amount;
  saveState();
  renderStats();
  renderProgress();
}
function addWin(amount = 1) {
  state.wins += amount;
  saveState();
  renderStats();
}
function renderStats() {
  $('#streakStat').textContent = state.streak;
  $('#repsStat').textContent = state.reps;
  $('#minutesStat').textContent = state.minutes;
  $('#winsStat').textContent = state.wins;
}
function renderProgress() {
  const count = [state.missionDone, state.practiceDone, state.logs.action, state.logs.urge].filter(Boolean).length;
  $('#dayProgressLabel').textContent = `${count} / 4 reps`;
  $('#dayProgress').style.width = `${Math.min(100, count * 25)}%`;
}
function dayDifference(fromKey, toKey) {
  if (!fromKey) return Infinity;
  const from = new Date(`${fromKey}T00:00:00Z`).getTime();
  const to = new Date(`${toKey}T00:00:00Z`).getTime();
  return Math.round((to - from) / 86400000);
}
function completeLog(name) {
  const wasDone = Boolean(state.logs[name]);
  state.logs[name] = true;
  if (!state.countedLogs[name]) {
    state.countedLogs[name] = true;
    addRep();
  }
  if (name === 'urge' && !state.winLogs[name]) {
    state.winLogs[name] = true;
    addWin();
  }
  if (!wasDone) toast('Evidence logged. Keep moving.');
  saveState();
  renderLogs();
  renderProgress();
}
function toggleLog(name) {
  if (state.logs[name]) {
    state.logs[name] = false;
    saveState();
    renderLogs();
    renderProgress();
    toast('Unmarked. No fake points here.');
  } else {
    completeLog(name);
  }
}
function renderLogs() {
  $$('.log-btn[data-log]').forEach((btn) => btn.classList.toggle('done', Boolean(state.logs[btn.dataset.log])));
}

const missions = [
  ['Your job is not to fix your whole life before lunch. Your job is to stop negotiating with the first five minutes.', 'A smaller life is often built one avoided thing at a time.'],
  ['Do one thing your future self would call boring, obvious, and extremely useful.', 'The glamorous version of progress is mostly a montage. Real progress is usually a Tuesday.'],
  ['You can be broke, anxious, and still take a clean next step. These facts can coexist.', 'Reality is not your enemy. It is the surface you push from.'],
  ['Do not turn being seen into a courtroom. Let today be one low-stakes public rep.', 'Nobody is grading your potential. Use the day.'],
  ['The matatu can be late, the job market can be rough, and your next rep can still leave on time.', 'Kenya is expensive enough. Do not make avoidance your second rent.'],
];
let missionIndex = Math.floor(Math.random() * missions.length);
function renderMission() {
  const emphasis = /(first five minutes|boring, obvious, and extremely useful|clean next step|low-stakes public rep|next rep)/g;
  $('#missionText').innerHTML = missions[missionIndex][0].replace(emphasis, '<strong>$1</strong>');
  $('#missionSource').textContent = missions[missionIndex][1];
}
function renderDate() {
  const date = new Intl.DateTimeFormat('en-KE', { timeZone: 'Africa/Nairobi', weekday: 'long', month: 'short', day: 'numeric' }).format(new Date());
  const time = new Intl.DateTimeFormat('en-KE', { timeZone: 'Africa/Nairobi', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date());
  $('#dateKicker').textContent = `${date} / Nairobi time / ${time}`;
  $('#missionDate').textContent = todayKey;
}
$('#shuffleMission').addEventListener('click', () => {
  missionIndex = (missionIndex + 1) % missions.length;
  renderMission();
  toast('New mission. Same responsibility.');
});
$('#missionDone').addEventListener('click', () => {
  if (!state.missionDone) {
    const gap = dayDifference(state.lastCompletedDate, todayKey);
    state.streak = gap === 1 ? Math.max(1, state.streak + 1) : 1;
    state.lastCompletedDate = todayKey;
    state.missionDone = true;
    addRep();
    saveState();
  }
  $('#missionDone').textContent = 'Mission logged ✓';
  $('#missionDone').disabled = true;
  renderProgress();
  toast('Mission logged. That is how identity changes.');
});

// Check-in sliders and a tiny local trend record.
function checkinSignal(data) {
  return (data.mood + data.energy + data.sleep + (10 - data.anxiety) + (10 - data.craving) + (10 - data.money) + (10 - data.avoidance)) / 7;
}
function renderTrend() {
  const previousKeys = Object.keys(state.checkinHistory).filter((key) => key !== todayKey).sort();
  const previous = previousKeys.length ? state.checkinHistory[previousKeys[previousKeys.length - 1]] : null;
  if (!previous) {
    $('#trendLine').textContent = 'No previous check-in yet. Start the record.';
    return;
  }
  const delta = checkinSignal(state.checkin) - checkinSignal(previous);
  const direction = delta > .15 ? '↑ better signal' : delta < -.15 ? '↓ heavier signal' : '→ roughly steady';
  $('#trendLine').textContent = `vs last check-in: ${direction} / ${Math.abs(delta).toFixed(1)} points`;
}
$$('input[type=range]').forEach((input) => {
  const output = $(`#${input.id}Value`);
  input.value = state.checkin[input.id] ?? input.value;
  output.textContent = `${input.value} / 10`;
  input.addEventListener('input', () => {
    output.textContent = `${input.value} / 10`;
    state.checkin[input.id] = Number(input.value);
    renderTrend();
  });
});
$('#saveCheckin').addEventListener('click', () => {
  state.checkinHistory[todayKey] = { ...state.checkin };
  const recentKeys = Object.keys(state.checkinHistory).sort().slice(-7);
  state.checkinHistory = Object.fromEntries(recentKeys.map((key) => [key, state.checkinHistory[key]]));
  saveState();
  renderTrend();
  const label = $('#checkinSaved');
  label.classList.add('show');
  setTimeout(() => label.classList.remove('show'), 2200);
  toast('Check-in saved. Data, not drama.');
});

// Task shrinking + launch timer.
$$('.quick-chip').forEach((chip) => chip.addEventListener('click', () => {
  $('#taskInput').value = chip.textContent;
  $$('.quick-chip').forEach((chipItem) => chipItem.classList.remove('selected'));
  chip.classList.add('selected');
  chooseTask();
}));
function chooseTask() {
  const text = $('#taskInput').value.trim();
  if (!text) { toast('Name the rep first. Vague is where avoidance hides.'); return; }
  state.selectedTask = text;
  saveState();
  $('#taskPicked').textContent = `TODAY'S REP → ${text}`;
  $('#taskPicked').classList.add('show');
  toast('Good. Smaller is not weaker. Smaller is executable.');
}
$('#chooseTask').addEventListener('click', chooseTask);
if (state.selectedTask) {
  $('#taskInput').value = state.selectedTask;
  $('#taskPicked').textContent = `TODAY'S REP → ${state.selectedTask}`;
  $('#taskPicked').classList.add('show');
}
let launchSeconds = 300;
let launchTimer = null;
function drawLaunch() { $('#launchClock').textContent = `${String(Math.floor(launchSeconds / 60)).padStart(2, '0')}:${String(launchSeconds % 60).padStart(2, '0')}`; }
$('#launchStart').addEventListener('click', () => {
  if (launchTimer) {
    clearInterval(launchTimer); launchTimer = null; $('#launchStart').textContent = 'Resume five'; return;
  }
  if (!state.selectedTask) { toast('Choose one tiny action before pressing start.'); return; }
  $('#launchStart').textContent = 'Pause';
  launchTimer = setInterval(() => {
    launchSeconds -= 1; drawLaunch();
    if (launchSeconds <= 0) {
      clearInterval(launchTimer); launchTimer = null;
      state.minutes += 5; completeLog('action');
      $('#launchStart').textContent = 'Start five'; launchSeconds = 300; drawLaunch();
      toast('Five minutes reclaimed. You have evidence now.');
    }
  }, 1000);
});
$('#launchReset').addEventListener('click', () => { clearInterval(launchTimer); launchTimer = null; launchSeconds = 300; drawLaunch(); $('#launchStart').textContent = 'Start five'; });

// Practice tabs.
const practicePanels = { focus: '#focusPanel', breath: '#breathPanel', ground: '#groundPanel' };
$$('.practice-tab').forEach((tab) => tab.addEventListener('click', () => {
  $$('.practice-tab').forEach((item) => item.classList.toggle('active', item === tab));
  Object.entries(practicePanels).forEach(([key, selector]) => { $(selector).hidden = key !== tab.dataset.practice; });
  $('#practiceStatus').textContent = tab.dataset.practice.toUpperCase();
}));

// Five-minute focus.
let focusSeconds = 300;
let focusTimer = null;
function drawFocus() { $('#focusClock').textContent = `${String(Math.floor(focusSeconds / 60)).padStart(2, '0')}:${String(focusSeconds % 60).padStart(2, '0')}`; }
$('#focusStart').addEventListener('click', () => {
  if (focusTimer) { clearInterval(focusTimer); focusTimer = null; $('#focusStart').textContent = 'Resume focus'; return; }
  $('#focusStart').textContent = 'Pause'; $('#focusHint').textContent = 'Stay with the next visible action.';
  focusTimer = setInterval(() => {
    focusSeconds -= 1; drawFocus();
    if (focusSeconds <= 0) {
      clearInterval(focusTimer); focusTimer = null; state.minutes += 5; state.practiceDone = true; addRep(); saveState(); renderProgress();
      $('#focusStart').textContent = 'Start focus'; focusSeconds = 300; drawFocus(); $('#focusHint').textContent = 'Complete. You stayed.'; toast('Focus complete. The old loop lost one round.');
    }
  }, 1000);
});
$('#focusReset').addEventListener('click', () => { clearInterval(focusTimer); focusTimer = null; focusSeconds = 300; drawFocus(); $('#focusStart').textContent = 'Start focus'; $('#focusHint').textContent = 'The first minute is the rep.'; });

// Breathing with a real pause/resume state.
let breathTimer = null;
let breathTarget = 0;
let breathRemaining = 0;
let breathRound = 0;
let breathPhase = '';
let breathPaused = false;
function scheduleBreath(ms, callback) { breathRemaining = ms; breathTarget = Date.now() + ms; breathTimer = setTimeout(callback, ms); }
function resetBreath() { clearTimeout(breathTimer); breathTimer = null; breathTarget = 0; breathRemaining = 0; breathRound = 0; breathPhase = ''; breathPaused = false; $('#breathOrb').classList.remove('expand'); $('#breathCopy').innerHTML = 'Press start.<br>Nothing to perform.'; $('#breathRound').textContent = '0 / 3 rounds'; $('#breathStart').textContent = 'Start 3 rounds'; $('#breathPause').textContent = 'Pause'; }
function startBreathCycle() {
  if (breathRound >= 3) { state.practiceDone = true; addRep(); saveState(); renderProgress(); $('#breathCopy').innerHTML = 'Done.<br>Notice what changed.'; $('#breathStart').textContent = 'Start again'; return; }
  breathRound += 1; breathPhase = 'inhale'; $('#breathRound').textContent = `${breathRound} / 3 rounds`; $('#breathCopy').innerHTML = `Round ${breathRound}:<br>two small inhales`; $('#breathOrb').classList.add('expand'); scheduleBreath(3500, () => { breathPhase = 'exhale'; $('#breathCopy').innerHTML = 'Long slow exhale…'; $('#breathOrb').classList.remove('expand'); scheduleBreath(4200, () => { breathTimer = null; breathPhase = ''; startBreathCycle(); }); });
}
$('#breathStart').addEventListener('click', () => { if (breathPaused) { breathPaused = false; $('#breathPause').textContent = 'Pause'; scheduleBreath(breathRemaining || 1000, breathPhase === 'inhale' ? () => { breathPhase = 'exhale'; $('#breathCopy').innerHTML = 'Long slow exhale…'; $('#breathOrb').classList.remove('expand'); scheduleBreath(4200, () => { breathTimer = null; breathPhase = ''; startBreathCycle(); }); } : () => { breathTimer = null; breathPhase = ''; startBreathCycle(); }); } else if (!breathTimer && breathRound >= 3) { resetBreath(); startBreathCycle(); } else if (!breathTimer) { startBreathCycle(); } });
$('#breathPause').addEventListener('click', () => { if (breathTimer) { breathRemaining = Math.max(250, breathTarget - Date.now()); clearTimeout(breathTimer); breathTimer = null; breathPaused = true; $('#breathPause').textContent = 'Resume'; $('#breathCopy').innerHTML = 'Paused.<br>Your breath can be imperfect.'; } else if (breathPaused) { $('#breathStart').click(); } });
$('#breathReset').addEventListener('click', resetBreath);

// Grounding: explicit start, pause, reset, and completion.
let groundRunning = false;
let groundPaused = false;
let groundCompleted = false;
function setGroundButtons(disabled) { $$('#groundGrid .log-btn').forEach((button) => { button.disabled = disabled; }); }
$('#groundStart').addEventListener('click', () => { groundRunning = true; groundPaused = false; setGroundButtons(false); $('#groundStatus').textContent = 'ACTIVE'; $('#groundStart').textContent = 'Started'; });
$('#groundPause').addEventListener('click', () => { if (!groundRunning) return; groundPaused = !groundPaused; setGroundButtons(groundPaused); $('#groundStatus').textContent = groundPaused ? 'PAUSED' : 'ACTIVE'; $('#groundPause').textContent = groundPaused ? 'Resume' : 'Pause'; });
$('#groundReset').addEventListener('click', () => { groundRunning = false; groundPaused = false; groundCompleted = false; setGroundButtons(true); $$('#groundGrid .log-btn').forEach((button) => button.classList.remove('done')); $('#groundStatus').textContent = 'READY'; $('#groundHint').textContent = '0 / 5 noticed'; $('#groundStart').textContent = 'Start grounding'; $('#groundPause').textContent = 'Pause'; });
setGroundButtons(true);
$$('#groundGrid .log-btn').forEach((button) => button.addEventListener('click', () => {
  if (!groundRunning || groundPaused) return;
  button.classList.toggle('done');
  const count = $$('#groundGrid .log-btn.done').length;
  $('#groundHint').textContent = `${count} / 5 noticed`;
  if (count === 5 && !groundCompleted) { groundCompleted = true; state.practiceDone = true; addRep(); saveState(); renderProgress(); $('#groundStatus').textContent = 'COMPLETE'; toast('Grounding complete. You are back in the room.'); }
}));

// Urge interruption flow.
const urgeSteps = [
  ['Name the wave.', 'Say: “I am having an urge. An urge is a body event, not an instruction.” Rate it honestly. You are observing, not obeying.'],
  ['Delay the decision.', 'Set a ten-minute boundary. You do not need to promise forever. You only need to postpone the automatic move long enough to choose.'],
  ['Change your coordinates.', 'Stand up. Leave the room, shop, app, or person connected to the loop. Water on your face. Shoes on. Make the old route inconvenient.'],
  ['Contact a human.', 'Text one safe person: “I am having an urge and I am choosing not to be alone with it for ten minutes.” Support beats secrecy.'],
  ['Log the win.', 'Write what happened and what helped. The urge may return. That does not erase this interruption. You just practiced choice.'],
];
function renderUrge() { const step = urgeSteps[state.urgeStep]; $('#urgeTitle').textContent = step[0]; $('#urgeCopy').textContent = step[1]; $$('#urgeProgress .urge-dot').forEach((dot, index) => dot.classList.toggle('on', index <= state.urgeStep)); $('#urgeNext').textContent = state.urgeStep === urgeSteps.length - 1 ? 'Log the interruption' : 'I did this — next step'; }
$('#urgeNext').addEventListener('click', () => { if (state.urgeStep < urgeSteps.length - 1) { state.urgeStep += 1; saveState(); renderUrge(); } else { state.urgeStep = 0; completeLog('urge'); renderUrge(); toast('Interruption logged. You chose a gap. Gaps become exits.'); } });
$('#urgeReset').addEventListener('click', () => { state.urgeStep = 0; saveState(); renderUrge(); });

// Reality checks and daily log cards.
$$('.reality-trigger').forEach((trigger) => trigger.addEventListener('click', () => trigger.parentElement.classList.toggle('open')));
$$('.log-btn[data-log]').forEach((button) => button.addEventListener('click', () => toggleLog(button.dataset.log)));

const quotes = [
  ['“You do not need to become a different person. You need to stop abandoning the person you keep saying you want to become.”', 'Rebuild note / 001'],
  ['“Blame the economy accurately. Then spend the next ten minutes becoming harder to trap.”', 'Rebuild note / 002'],
  ['“The confident version of you is not waiting somewhere. You build them in public, with shaky hands.”', 'Rebuild note / 003'],
];
$('#quoteText').textContent = quotes[state.quoteIndex % quotes.length][0];
$('#quoteSource').textContent = quotes[state.quoteIndex % quotes.length][1];

renderMission(); renderDate(); renderStats(); renderProgress(); renderLogs(); renderUrge(); renderTrend(); drawLaunch(); drawFocus();
if (state.missionDone) { $('#missionDone').textContent = 'Mission logged ✓'; $('#missionDone').disabled = true; }
