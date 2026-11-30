/* =====================================================================
   QPS SIGN-IN AND MY PLAN
   A student signs in with their name and student number (same as Mr. O's
   other sites). Their plan then shows their official track: the stop
   where they stopped on the Wonders Quick Phonics Screener (mCLASS data
   meeting, Oct 14, 2026). Students who passed every section see every
   stop. Mr. O and guests see everything: every stop and every
   comprehension skill; Mr. O also gets the Assessment card (PIN). Each student's stars are kept under their name.
   Guests on Mr. O's share link (?share=<code>, share.js) skip sign-in as "Guest".
   ===================================================================== */
(function () {
  const LOGIN_KEY = 'qps_student_v1';

  // ⚠️ ROSTER SYNC — keep identical to the Teacher Dashboard ROSTER
  // and every other student-facing activity.
  const ROSTER = [
    { name: "Mr. O (Teacher)",           id: "9377" },
    { name: "Avery, Jo'Von",             id: "10053632" },
    { name: "Belasquez Bonilla, Eduin",  id: "10058674" },
    { name: "Castaneda, Kelvin",         id: "10053248" },
    { name: "Chicas-Santos, Allison",    id: "10066737" },
    { name: "Collado, Roniel",           id: "10060249" },
    { name: "Dejesus, Michael",          id: "10049434" },
    { name: "Dock, Fakeem",              id: "10059720" },
    { name: "Douglas, Iyana",            id: "10070980" },
    { name: "Dumphrey, Christopher",     id: "10060696" },
    { name: "Flores, Kiara",             id: "10052834" },
    { name: "Johnson, Destiny",          id: "10052926" },
    { name: "Jones, Tahji",              id: "10060315" },
    { name: "Lawrence, Eric",            id: "10057451" },
    { name: "Madero, Jovany",            id: "10076374" },
    { name: "Pettway, Lanaura",          id: "10060616" },
    { name: "Polanco Soriano, Thiara",   id: "10060503" },
    { name: "Roberts, Robyn",            id: "10060925" },
    { name: "Rodriguez-Jimenez, Marcos", id: "10048936" },
    { name: "Rojas, Alanie",             id: "10076388" },
    { name: "Sanchez Rodriguez, Johanelyz", id: "10076767" },
    { name: "Vega, Taishmara",           id: "10054043" },
    { name: "Watts, Autumn",             id: "10039032" },
    { name: "Zelaya-Osorto, Nazareth",   id: "10053626" }
];

  const GUEST_SLOTS = {
    '937701': 'Guest 1', '937702': 'Guest 2', '937703': 'Guest 3',
    '937704': 'Guest 4', '937705': 'Guest 5', '937706': 'Guest 6',
    '937707': 'Guest 7', '937708': 'Guest 8', '937709': 'Guest 9',
    '937710': 'Guest 10'
};

  // Official track = the practice stop to work on. Mr. O changes a track here.
  // "comp" = the comprehension track (comp.js) for students who passed every QPS level.
  const TRACKS = {
    "Castaneda, Kelvin":              "2",
    "Rodriguez-Jimenez, Marcos":      "2",   // new 10/19; Mr. O 10/21: "start the new student at stop 2 for now"
    "Watts, Autumn":                  "3",
    "Rojas, Alanie":                  "5",
    "Madero, Jovany":                 "5",
    "Johnson, Destiny":               "5",
    "Sanchez Rodriguez, Johanelyz":   "5",
    "Avery, Jo'Von":                  "5",
    "Zelaya-Osorto, Nazareth":        "5",
    "Jones, Tahji":                   "5",
    "Dumphrey, Christopher":          "5",
    "Polanco Soriano, Thiara":        "6",
    "Chicas-Santos, Allison":         "6",
    "Lawrence, Eric":                 "7",
    "Vega, Taishmara":                "9b",
    "Collado, Roniel":                "9c",
    "Dock, Fakeem":                   "9c",
    "Dejesus, Michael":               "comp", // passed every section → comprehension track
    "Roberts, Robyn":                 "comp", // passed every section → comprehension track
    "Flores, Kiara":                  "comp", // passed every section → comprehension track
    "Belasquez Bonilla, Eduin":       "comp", // passed every section → comprehension track
    "Douglas, Iyana":                 "comp", // passed every section → comprehension track
    "Pettway, Lanaura":               "comp", // passed every section → comprehension track
  };

  // Moving on (Marcos 10/21: "Let's allow them to move without me but flag me to remind to test them"):
  // two passed Checks on their stop move a student to the next stop at once, and Mr. O's dashboard lists
  // the stop he still has to test. TRACKS is where a student STARTS. Their progress is ONE row per student
  // on the 'qps-progress' tab of the sheet (updated in place, like qps-levels), so it follows them to any
  // device:  form "stop=6;passes=1;test=5|t=<ms>"  — the stop now, passed Checks on it, stops waiting for
  // Mr. O's test. The dashboard's "✓ Tested" / "↩ Back to stop 5" buttons rewrite the same row.
  // If Mr. O moves a student by hand here, set TRACK_SINCE[name] = Date.now() of that change: an older
  // progress row is then ignored.
  const TRACK_SINCE = {};
  const PROGRESS_TAB = 'qps-progress';
  // Every stop's step reached and stars, on the sheet too (Marcos 11/11: "save it all, so no progress is lost anywhere
  // they practice"): ONE row per student on 'qps-steps', updated in place — "6:5:2:<ms>,7:0:0:0|t=<ms>" =
  // stop:step reached:stars:when. Each stop: the newer step wins (a new pass starts back at Blend); stars, the best.
  const STEPS_TAB = 'qps-steps';
  const PROGRESS_KEY = 'qps_progress_v1:';
  const NEEDED = 2;                                   // = practice.js PASSES_NEEDED

  function parseProgress(form) {
    const [pairs, t] = String(form || '').split('|t=');
    const p = { stop: '', passes: 0, test: [], t: Number(t) || 0 };
    pairs.split(';').forEach(kv => {
      const [k, v] = kv.split('=');
      if (k === 'stop') p.stop = v || '';
      if (k === 'passes') p.passes = Math.max(0, Math.min(NEEDED, Number(v) || 0));
      if (k === 'test') p.test = String(v || '').split(',').filter(Boolean);
      if (k === 'redo' && /^\w+:[ab]:\d(\+\w+:[ab]:\d)*$/.test(v || '')) p.redo = v;   // one part, or several: "5:a:0+5:b:0"
    });
    return p;
  }
  const formOf = (p) => `stop=${p.stop};passes=${p.passes};test=${p.test.join(',')}${p.redo ? `;redo=${p.redo}` : ''}|t=${p.t}`;
  // One part of a stop (Marcos 11/13: "how do i handle a kid needing to do just a part of a level like a, b, or c?" →
  // "one button per part" + "back on my test list"): his dashboard's ↩ Send back to 7(a) writes "redo=7:a:0" on the
  // row. The student keeps their own stop; their plan shows the part first. (a) = the made-up words (Build, Read,
  // Spell, then the Check twice — the Check is all made-up words); (b) = the sentences (the Sentences step).
  // Done → "7:a" goes on his test list and redo goes away. Stops 2–8 only (his test's (a) Nonsense / (b) Sentences).
  const PART_STOPS = ['2', '3', '4', '5', '6', '7', '8'];
  const PART_WHAT = { a: 'the made-up words', b: 'the sentences' };
  // Several parts can wait ("5:a:0+5:b:0", Marcos 11/13: both parts sent back): the plan shows the first; when it is
  // done, the next one.
  function redoOf(p) {
    if (!p || !p.redo) return null;
    const [stop, part, n] = p.redo.split('+')[0].split(':');
    return PART_STOPS.includes(stop) && PART_WHAT[part] ? { stop, part, passes: Math.min(NEEDED, Number(n) || 0) } : null;
  }
  const stopIds = () => (typeof PRACTICE_STOPS !== 'undefined' ? PRACTICE_STOPS.map(st => st.id) : []);
  // The stop a student works on now: their progress row if it is newer than a hand move, else TRACKS.
  // Only for students on a phonics stop (not 'comp', not "any stop").
  function effectiveStop(official, prog, since) {
    if (!official || official === 'comp' || !stopIds().includes(official)) return official;
    if (prog && prog.stop && stopIds().includes(prog.stop) && prog.t > (since || 0)) return prog.stop;
    return official;
  }
  // After a passed Check on the student's stop: passes so far → the new progress (and the next stop, if any)
  function afterPass(prog, stopId, passes) {
    const ids = stopIds(), next = ids[ids.indexOf(stopId) + 1];
    if (passes < NEEDED) return { ...prog, stop: stopId, passes, t: Date.now() };
    const test = [...prog.test.filter(x => x !== stopId), stopId];
    const keep = prog.redo ? { redo: prog.redo } : {};                  // a part Mr. O sent them back to stays
    return next ? { stop: next, passes: 0, test, ...keep, t: Date.now() } : { stop: stopId, passes: NEEDED, test, ...keep, t: Date.now() };
  }
  // Every stop passed (Marcos 11/11: "why is eric not being moved along, he graduated" → "option 1"): two passed
  // Checks on the LAST stop make the plan reading for meaning, the same plan as a student who starts on 'comp'. The
  // row itself stays "stop=10;passes=2" with 10 on Mr. O's test list; his ↩ Back to stop 10 (passes 0) undoes it.
  const graduated = (p, since) => {
    const ids = stopIds();
    return !!p && !!ids.length && p.stop === ids[ids.length - 1] && p.passes >= NEEDED && p.t > (since || 0);
  };
  let progress = null;                                // the signed-in student's progress
  let justFinished = false;                           // the last Check passed every stop (practice.js says so)

  const SHARE = !!window.SHARE_MODE;
  const TEACHER = 'Mr. O (Teacher)';               // share.js: the code lives there, the same on every site
  const $ = (id) => document.getElementById(id);
  const firstName = (name) => name.includes(',') ? name.split(',')[1].trim() : name.replace(/ \((Guest|Teacher)\)$/, '');
  const say = (text) => { if (window.speakComputer) speakComputer(text); };

  let student = '';

  function trackFor(name) {
    const id = name === student ? effectiveStop(TRACKS[name], progress, TRACK_SINCE[name]) : TRACKS[name];
    return id && typeof PRACTICE_STOPS !== 'undefined' ? PRACTICE_STOPS.find(s => s.id === id) || null : null;
  }

  /* ---------- sign-in screen ---------- */
  function buildNameList() {
    const sel = $('qpsName');
    ROSTER.forEach(s => sel.append(new Option(s.name, s.name)));
    const div = new Option('── Guests ──', ''); div.disabled = true; sel.append(div);
    Object.entries(GUEST_SLOTS).forEach(([code, label]) => sel.append(new Option('🙋 ' + label, 'GUEST:' + code)));
  }

  function onNamePick() {
    const val = $('qpsName').value;
    const guest = val.startsWith('GUEST:');
    $('qpsLoginError').textContent = '';
    $('qpsPinBox').hidden = !val;
    $('qpsGuestBox').hidden = !guest;
    $('qpsPinLabel').textContent = guest ? 'Guest code' : val === TEACHER ? 'Teacher PIN' : 'Your student number';
    if (val) setTimeout(() => $('qpsPin').focus(), 60);
  }

  // Teacher Access (Marcos 10/19: "every site should have teacher access"): picks Mr. O and asks
  // the Teacher PIN — the same sign-in as choosing his name, so he sees every stop and the Assessment.
  function teacherAccess() {
    $('qpsName').value = TEACHER;
    onNamePick();
  }

  function trySignIn() {
    const val = $('qpsName').value;
    const pin = $('qpsPin').value.trim();
    const err = $('qpsLoginError');
    err.textContent = '';
    if (!val) { err.textContent = 'Pick your name first.'; return; }
    if (!pin) { err.textContent = val.startsWith('GUEST:') ? 'Type your guest code.' : 'Type your student number.'; return; }
    let name = '';
    if (val.startsWith('GUEST:')) {
      if (pin !== val.slice(6)) { err.textContent = 'That guest code is not right. Try again.'; return; }
      const first = $('qpsGuestName').value.trim();
      if (!first) { err.textContent = 'Type your first name.'; return; }
      name = first + ' (Guest)';
    } else {
      const s = ROSTER.find(r => r.name === val);
      if (!s || s.id !== pin) { err.textContent = 'That number is not right. Try again.'; $('qpsPin').select(); return; }
      name = val;
    }
    $('qpsPin').value = '';
    signIn(name);
  }

  function showLogin() {
    // every screen off, the Teacher screen's too (teacher.js, 11/10): signing out from it must not leave it showing
    ['welcomeView', 'appView', 'practiceView', 'compView', 'teacherView', 'slideView', 'keyView'].forEach(id => { const e = $(id); if (e) e.style.display = 'none'; });
    $('loginView').style.display = 'block';
    $('qpsName').value = ''; $('qpsPin').value = ''; $('qpsGuestName').value = '';
    onNamePick();
    window.scrollTo(0, 0);
  }

  function signIn(name) {
    student = name;
    window.QPS_STUDENT = name;                       // practice.js keeps stars under this name
    if (window.setTeacherMode) setTeacherMode(name === TEACHER);   // Mr. O also sees the Assessment card (it still asks for the PIN)
    if (!SHARE) { try { sessionStorage.setItem(LOGIN_KEY, name); } catch (e) {} }
    $('loginView').style.display = 'none';
    $('welcomeView').style.display = 'block';
    progress = onStopTrack(name) ? loadLocalProgress(name) : null;
    if (progress) seedPasses(name, progress);
    if (window.Practice) Practice.renderStops();      // stars for THIS student, then the plan
    renderPlan();
    // Comprehension students on a new or wiped device get their level back from the sheet.
    const levelsBack = () => { if (window.Comp) Comp.restore(name).then(got => { if (got && student === name) renderPlan(); }); };
    if (onStopTrack(name)) restoreProgress(name).then(got => {
      if (!got || student !== name) return;
      if ($('welcomeView').style.display !== 'none') renderPlan();
      if (onComp(name)) levelsBack();                 // the row says every stop is passed (another Chromebook)
    });
    if (onComp(name)) levelsBack();
    // every stop's step and stars from the sheet (another Chromebook, home): the stop cards and the plan redrawn
    if (ownSteps(name) && TRACKS[name] !== 'comp') restoreSteps(name).then(got => { if (got && student === name && window.Practice) Practice.renderStops(); });
    window.scrollTo(0, 0);
    // Mr. O goes to his Teacher screen (teacher.js), not the student home (Marcos 11/10: "update to new teacher mode")
    if (name === TEACHER && !SHARE && window.QPSTeacher) QPSTeacher.open();
  }

  function signOut() {
    if (SHARE) return;
    progress = null;
    if (window.speechSynthesis) speechSynthesis.cancel();
    student = '';
    window.QPS_STUDENT = '';
    if (window.setTeacherMode) setTeacherMode(false);
    try { sessionStorage.removeItem(LOGIN_KEY); } catch (e) {}
    showLogin();
  }

  /* ---------- my plan ---------- */
  function recordFor(stopId) {
    try {
      const store = JSON.parse(localStorage.getItem('qps_practice_v1:' + student)) || {};
      return store[stopId] || {};
    } catch (e) { return {}; }
  }
  const starsFor = (stopId) => recordFor(stopId).stars || 0;
  // Passed Checks on this device (practice.js PASSES_NEEDED = 2): "Pass 1 of 2", then "Ready for Mr. O"
  const passLine = (stopId) => { const n = recordFor(stopId).passes || 0; return n >= 2 ? '✅✅ 2 of 2 passes — ready for Mr. O' : n ? `✅⬜ ${n} of 2 passes — pass 1 more time` : ''; };

  function renderPlan() {
    const box = $('planBox');
    if (!box || !student) return;
    const first = firstName(student);
    const track = trackFor(student);
    box.innerHTML = '';
    box.hidden = false;

    const top = document.createElement('div');
    top.className = 'plan-top';
    const hi = document.createElement('h2');
    hi.className = 'plan-hi';
    hi.textContent = `Hi, ${first}!`;
    const out = document.createElement('button');
    out.type = 'button'; out.className = 'plan-signout'; out.textContent = 'Not you? Sign out';
    out.onclick = signOut;
    if (SHARE) out.hidden = true;
    top.append(hi, out);
    box.append(top);

    const sub = document.querySelector('#welcomeView .welcome-sub');
    const grid = $('stopGrid');
    if (onComp(student) && window.Comp) {
      renderCompPlan(box, first);
      if (sub) sub.parentElement.hidden = true;
      if (grid) grid.hidden = true;
      return;
    }
    const redo = track ? currentRedo() : null;
    const redoStop = redo && typeof PRACTICE_STOPS !== 'undefined' ? PRACTICE_STOPS.find(s => s.id === redo.stop) : null;
    if (redoStop) {
      // Mr. O sent them back to one part of a stop: that is the one thing to do now (their own stop waits)
      const line = `Mr. O wants you to practice stop ${redoStop.num} again: ${PART_WHAT[redo.part]}.`;
      const dir = document.createElement('div');
      dir.className = 'p-direction';
      const sayBtn = document.createElement('button');
      sayBtn.type = 'button'; sayBtn.className = 'p-say'; sayBtn.textContent = '🔊';
      sayBtn.setAttribute('aria-label', 'Hear your plan');
      sayBtn.onclick = () => say(`Hi ${first}. ${line} Tap Start.`);
      const p = document.createElement('p');
      p.className = 'plan-line';
      p.textContent = line;
      if (window.QPSRead) { QPSRead.wrap(p, line); sayBtn.onclick = () => QPSRead.say(p); }
      dir.append(sayBtn, p);
      const card = document.createElement('button');
      card.type = 'button'; card.className = 'plan-card plan-redo';
      card.setAttribute('aria-label', `Start stop ${redoStop.num}, ${PART_WHAT[redo.part]}.`);
      card.onclick = () => Practice.openStop(redoStop.id, redo.part);
      card.innerHTML = '<span class="stop-num"></span><span class="plan-example"></span><span class="plan-name"></span><span class="plan-pass"></span><span class="plan-go">Start ▶</span>';
      card.querySelector('.stop-num').textContent = redoStop.num;
      card.querySelector('.plan-example').textContent = redoStop.example;
      card.querySelector('.plan-name').textContent = `${redoStop.name}: ${PART_WHAT[redo.part]}`;
      card.querySelector('.plan-pass').textContent = redo.part === 'a' ? `${redo.passes} of ${NEEDED} passes` : '';
      box.append(dir, card);
      if (sub) sub.parentElement.hidden = true;
      if (grid) grid.hidden = true;
    } else if (track) {
      const stars = starsFor(track.id);
      const line = `Your stop is number ${track.num}, ${track.sayName || track.name}. Tap Start.`;
      const dir = document.createElement('div');
      dir.className = 'p-direction';
      const sayBtn = document.createElement('button');
      sayBtn.type = 'button'; sayBtn.className = 'p-say'; sayBtn.textContent = '🔊';
      sayBtn.setAttribute('aria-label', 'Hear your plan');
      sayBtn.onclick = () => say(`Hi ${first}. ${line}`);
      const p = document.createElement('p');
      p.className = 'plan-line';
      p.textContent = `Your stop is ${track.num} · ${track.name}.`;
      if (window.QPSRead) {
        QPSRead.wrap(p, p.textContent);
        // A stop named with letters (sh ch th) is spoken by its sayName, so the voice doesn't read S-H.
        if (track.sayName) p.dataset.say = `Your stop is ${track.num}, ${track.sayName}.`;
        sayBtn.onclick = () => QPSRead.say(p);
      }
      dir.append(sayBtn, p);

      const card = document.createElement('button');
      card.type = 'button'; card.className = 'plan-card';
      card.setAttribute('aria-label', `Start stop ${track.num}, ${track.sayName || track.name}. ${stars} of 3 stars.`);
      card.onclick = () => Practice.openStop(track.id);
      card.innerHTML = '<span class="stop-num"></span><span class="plan-example"></span><span class="plan-name"></span><span class="stop-stars"></span><span class="plan-pass"></span><span class="plan-go">Start ▶</span>';
      card.querySelector('.stop-num').textContent = track.num;
      card.querySelector('.plan-example').textContent = track.example;
      card.querySelector('.plan-name').textContent = track.name;
      card.querySelector('.stop-stars').textContent = '★★★'.slice(0, stars) + '☆☆☆'.slice(0, 3 - stars);
      card.querySelector('.plan-pass').textContent = passLine(track.id);
      box.append(dir, card);
      if (sub) sub.parentElement.hidden = true;     // no "pick your stop" — Mr. O picked it
      if (grid) grid.hidden = true;
    } else {
      const p = document.createElement('p');
      p.className = 'plan-line';
      p.textContent = seesEverything()
        ? 'Pick a phonics stop, or a reading skill below.'
        : TRACKS[student] === null
          ? 'You passed every QPS stop! Pick any stop to keep your skills sharp.'
          : 'Pick a stop to practice.';
      box.append(p);
      if (sub) sub.parentElement.hidden = true;
      if (grid) grid.hidden = false;
    }
    renderAllComp();
  }

  // One comprehension skill as a card, with this student's level.
  function compCard(sk) {
    const lv = Comp.levelOf(student, sk.id);
    const card = document.createElement('button');
    card.type = 'button'; card.className = 'plan-card';
    card.setAttribute('aria-label', `Start ${sk.name}. Level ${lv} of 4.`);
    card.onclick = () => Comp.open(sk.id);
    card.innerHTML = '<span class="plan-example"></span><span class="plan-name"></span><span class="plan-level"></span><span class="plan-pass"></span><span class="plan-go">Start ▶</span>';
    card.querySelector('.plan-example').textContent = sk.icon;
    card.querySelector('.plan-name').textContent = sk.name;
    card.querySelector('.plan-level').textContent = `📚 Reading level ${lv}`;
    // where they are in the course (10/21): the passes at this level, or finished
    const pr = Comp.progressOf ? Comp.progressOf(student, sk.id) : null;
    card.querySelector('.plan-pass').textContent = !pr ? '' : pr.finished ? '🎉 Finished — Mr. O will check you'
      : pr.passes ? `✅⬜ ${pr.passes} of 2 passes — pass 1 more time` : '';
    return card;
  }

  // Mr. O and a guest see everything: every phonics stop, then the comprehension skills under
  // them (students only get comprehension on the "comp" track). Marcos 10/15: "i want to see everything".
  const seesEverything = () => SHARE || student === TEACHER;
  function renderAllComp() {
    const old = $('guestComp');
    if (old) old.remove();
    if (!seesEverything() || !window.Comp || !$('stopGrid')) return;
    const sec = document.createElement('section');
    sec.id = 'guestComp'; sec.className = 'plan-box';
    sec.setAttribute('aria-label', 'Reading for meaning');
    const h = document.createElement('h2');
    h.className = 'plan-hi'; h.textContent = 'Reading for meaning';
    const p = document.createElement('p');
    p.className = 'plan-line';
    p.textContent = 'The comprehension track, for students who passed every QPS stop. A student goes through each course one level at a time: 2 passed Checks move them up a level. Here you can open any level.';
    sec.append(h, p);
    Comp.skills().forEach(sk => {
      const name = document.createElement('h3');
      name.className = 'guest-comp-skill';
      name.textContent = `${sk.icon} ${sk.name}`;
      const cards = document.createElement('div');
      cards.className = 'guest-comp-grid';
      for (let lv = 1; lv <= (Comp.maxLevel || 4); lv++) cards.append(levelCard(sk, lv));
      sec.append(name, cards);
    });
    $('stopGrid').after(sec);
  }

  // One level of a comprehension skill, for Mr. O and guests: opens the skill at that level.
  function levelCard(sk, lv) {
    const note = (sk.levelNotes && sk.levelNotes[lv]) || '';
    const card = document.createElement('button');
    card.type = 'button'; card.className = 'plan-card level-card';
    card.setAttribute('aria-label', `Start ${sk.name} at level ${lv}. ${note}`);
    card.onclick = () => Comp.openAt(sk.id, lv);
    card.innerHTML = '<span class="plan-name"></span><span class="plan-level"></span><span class="plan-go">Start ▶</span>';
    card.querySelector('.plan-name').textContent = `Level ${lv}`;
    card.querySelector('.plan-level').textContent = note;
    return card;
  }

  // Plan for the comprehension track: each skill with the student's level.
  // The reading path, one course at a time (Marcos 10/21: "I want the kids guided through the path. Options offer
  // problems." · Maze first; when Maze is done, Words in context). The course they are on is the ONE card; a
  // finished course and the next one are plain lines on the path (not buttons), so there is nothing to pick.
  function readingPath() {
    const skills = Comp.skills();
    const done = sk => !!(Comp.progressOf && Comp.progressOf(student, sk.id).finished);
    const at = skills.findIndex(sk => !done(sk));
    return { skills, now: at < 0 ? skills[skills.length - 1] : skills[at], allDone: at < 0, done };
  }
  function renderCompPlan(box, first) {
    const { skills, now, allDone, done } = readingPath();
    const next = skills[skills.indexOf(now) + 1];
    const line = allDone
      ? `You finished every reading course! Mr. O will check you. You can keep practicing ${now.name}.`
      : `You passed every QPS stop! Your plan is reading for meaning. Right now you are working on ${now.name}.` +
        (next ? ` When you finish ${now.name}, ${next.name} opens.` : '') + ' Tap Start, and the site will take you through it, one step at a time.';
    const dir = document.createElement('div');
    dir.className = 'p-direction';
    const sayBtn = document.createElement('button');
    sayBtn.type = 'button'; sayBtn.className = 'p-say'; sayBtn.textContent = '🔊';
    sayBtn.setAttribute('aria-label', 'Hear your plan');
    sayBtn.onclick = () => say(`Hi ${first}. ${line}`);
    const p = document.createElement('p');
    p.className = 'plan-line';
    p.textContent = line;
    if (window.QPSRead) { QPSRead.wrap(p, line); sayBtn.onclick = () => QPSRead.say(p); }
    dir.append(sayBtn, p);
    box.append(dir);
    // the path: ✅ finished · the one card · 🔒 what comes after (plain text, read aloud with the plan line)
    skills.forEach(sk => {
      if (sk === now) { box.append(compCard(sk)); return; }
      const row = document.createElement('p');
      row.className = 'plan-path-step' + (done(sk) ? ' done' : ' later');
      row.textContent = done(sk) ? `✅ ${sk.icon} ${sk.name} — finished` : `🔒 ${sk.icon} ${sk.name} — opens when you finish ${skills[skills.indexOf(sk) - 1].name}`;
      box.append(row);
    });
  }

  /* ---------- moving on: the student's progress, on this device and on the sheet ---------- */
  function loadLocalProgress(name) {
    try { const p = JSON.parse(localStorage.getItem(PROGRESS_KEY + name)); return p && p.stop ? p : null; } catch (e) { return null; }
  }
  function keepProgress(name, p) { try { localStorage.setItem(PROGRESS_KEY + name, JSON.stringify(p)); } catch (e) { /* private window */ } }
  // "Pass 1 of 2" earned on another device counts on this one too (practice.js keeps passes per stop)
  function seedPasses(name, p) {
    try {
      const key = 'qps_practice_v1:' + name, store = JSON.parse(localStorage.getItem(key)) || {};
      const rec = store[p.stop] || { reached: 0, stars: 0 };
      if ((rec.passes || 0) !== p.passes) { store[p.stop] = { ...rec, passes: p.passes }; localStorage.setItem(key, JSON.stringify(store)); }
    } catch (e) { /* private window */ }
  }
  const storeOf = (name) => { try { return JSON.parse(localStorage.getItem('qps_practice_v1:' + name)) || {}; } catch (e) { return {}; } };
  function stepsFormOf(store) {
    const ids = stopIds();
    return Object.keys(store).filter(id => ids.includes(id))
      .map(id => { const r = store[id] || {}; return `${id}:${r.reached || 0}:${r.stars || 0}:${r.t || 0}`; }).join(',') + `|t=${Date.now()}`;
  }
  function parseSteps(form) {
    const ids = stopIds(), out = {};
    String(form || '').split('|t=')[0].split(',').forEach(x => {
      const [id, reached, stars, t] = x.split(':');
      if (ids.includes(id)) out[id] = { reached: Math.max(0, Number(reached) || 0), stars: Math.max(0, Math.min(3, Number(stars) || 0)), t: Number(t) || 0 };
    });
    return out;
  }
  // each stop: the newer step reached; the best stars. Returns the merged store, or null if nothing changed.
  function mergeSteps(store, theirs) {
    let changed = false;
    const next = { ...store };
    Object.entries(theirs).forEach(([id, r]) => {
      const mine = next[id] || { reached: 0, stars: 0 };
      const merged = { ...mine, stars: Math.max(mine.stars || 0, r.stars), ...(r.t > (mine.t || 0) ? { reached: r.reached, t: r.t } : {}) };
      if (merged.stars !== (mine.stars || 0) || merged.reached !== (mine.reached || 0)) { next[id] = merged; changed = true; }
    });
    return changed ? next : null;
  }
  let stepsTimer = null;
  const ownSteps = (name) => !SHARE && !!name && name !== TEACHER && !/ \(Guest\)$/.test(name);   // not a guest: a guest's name is not one person
  function sendSteps() {
    stepsTimer = null;
    if (!ownSteps(student)) return;
    send({ name: student, game: STEPS_TAB, sessionId: 'steps-' + student.replace(/[^A-Za-z0-9]+/g, '-'), form: stepsFormOf(storeOf(student)),
      score: 0, correct: 0, total: 0, maxScore: 0, percent: 0, done: false, elapsed: 0, tabSwitches: 0, wrongQuestions: '' });
  }
  // gathered for 2 s (a few steps in a row are one row update), and sent at once if the page closes
  function saveSteps() {
    if (!ownSteps(student)) return;
    clearTimeout(stepsTimer);
    stepsTimer = setTimeout(sendSteps, 2000);
  }
  window.addEventListener('pagehide', () => { if (stepsTimer) { clearTimeout(stepsTimer); sendSteps(); } });
  async function restoreSteps(name) {
    const rows = await readTab(STEPS_TAB);
    const row = (rows || []).find(r => r.name === name);
    if (!row || student !== name) return false;
    const next = mergeSteps(storeOf(name), parseSteps(row.form));
    if (!next) return false;
    try { localStorage.setItem('qps_practice_v1:' + name, JSON.stringify(next)); } catch (e) { return false; }
    return true;
  }
  function sendProgress(name, p) {
    send({ name, game: PROGRESS_TAB, sessionId: 'prog-' + name.replace(/[^A-Za-z0-9]+/g, '-'), form: formOf(p),
      score: 0, correct: 0, total: 0, maxScore: 0, percent: 0, done: false, elapsed: 0, tabSwitches: 0, wrongQuestions: '' });
  }
  const onStopTrack = (name) => stopIds().includes(TRACKS[name]);
  // On the reading path: started there ('comp'), or (the signed-in student) passed every stop since
  const onComp = (name) => TRACKS[name] === 'comp' || (name === student && onStopTrack(name) && graduated(progress, TRACK_SINCE[name]));
  // The part of a stop Mr. O sent the signed-in student back to, if any: { stop, part, passes } (see redoOf)
  const currentRedo = () => (SHARE || !student || !onStopTrack(student) || !progress || progress.t <= (TRACK_SINCE[student] || 0)) ? null : redoOf(progress);
  function partSave(next) { progress = { ...next, t: Date.now() }; keepProgress(student, progress); sendProgress(student, progress); }
  // The part is done: it goes on Mr. O's test list ("7:a"), the redo goes away; the student's own stop is unchanged.
  function partFinish(r) {
    const id = `${r.stop}:${r.part}`, { redo, ...rest } = progress, more = String(redo || '').split('+').slice(1).join('+');
    partSave({ ...rest, test: [...progress.test.filter(x => x !== id), id], ...(more ? { redo: more } : {}) });
    return { passes: NEEDED, done: true };
  }
  // (a) the made-up words: a Check in part mode → its pass counts; two passes finish the part
  function partCheck(passed) {
    const r = currentRedo();
    if (!r || r.part !== 'a') return null;
    const passes = Math.min(NEEDED, r.passes + (passed ? 1 : 0));
    if (passes >= NEEDED) return partFinish(r);
    if (passes !== r.passes) partSave({ ...progress, redo: [`${r.stop}:${r.part}:${passes}`, ...progress.redo.split('+').slice(1)].join('+') });
    return { passes, done: false };
  }
  // (b) the sentences: the Sentences step done once finishes the part
  function partDone() { const r = currentRedo(); return r && r.part === 'b' ? partFinish(r) : null; }
  // A new or wiped device — or a change Mr. O made on his dashboard — comes back from the sheet.
  async function restoreProgress(name) {
    const rows = await readTab(PROGRESS_TAB);
    const row = (rows || []).find(r => r.name === name);
    if (!row || student !== name) return false;
    const p = parseProgress(row.form);
    if (!p.stop || (progress && progress.t >= p.t)) return false;
    progress = p; keepProgress(name, p); seedPasses(name, p);
    return true;
  }

  /* ---------- results to Mr. O's sheet (same as his other sites) ---------- */
  const SHEET_URL = 'https://script.google.com/macros/s/AKfycbzv8CWv1yyi8NeH04now9UxVL4IZm5yMqqsEGMcgGdrcAOWVB-aSp5siTvSSJXIUpzFMA/exec';

  // Any row to the sheet, for the signed-in student. A guest's work is never sent.
  function send(row) {
    if (SHARE || !student || !row || !row.game) return;
    // Mr. O signed in (Teacher screen, Marcos 11/10: nothing saved when he practices): only the Assessment's rows go
    // out, and they carry the student's name. His own practice never reaches the sheet.
    if (student === TEACHER && !(row.name && row.name !== TEACHER)) return;
    const body = { action: 'submit', name: student, ...row };
    window.QPS_LAST_SENT = body;                             // for testing
    try {
      fetch(SHEET_URL, {
        method: 'POST', mode: 'no-cors', keepalive: true,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      }).catch(() => {});
    } catch (e) { /* offline: the work still shows on this device */ }
  }

  /* ---------- 📍 Right Now (Marcos 11/30: "yes add right now to qps") ----------
     ONE row per student on 'qps-live', written over as they work, so Mr. O's dashboard shows where each one is:
     the stop or reading course and its step, the question they are on, a ✓/✗ box per answer so far in this Check or
     round, and what they missed. The log ends with ONE { e:'on' }: { q, of } (a question), { say } (a practice step,
     "Build · 3 of 5"), or { end } (the round is over). Always done:false: the sheet never writes over a finished row
     (it adds a new one), so this tab keeps one row per student for good. Students on the roster only (no guest,
     no Mr. O, no share view). One row at a time, in order (like vocab practice's sendRow, 11/13): a row still
     waiting to leave is replaced by the newer one, so a slow sheet never builds a pile or lands an old row last. */
  const LIVE_TAB = 'qps-live', LIVE_WAIT_MS = 20000;
  let liveLine = Promise.resolve(), liveWaiting = null;
  // A miss the dashboard reads ("[id] words (picked: x) (right: y)"): no " | " (it splits misses), no [ ] or ( ) inside
  // (they mark the parts), and the id the same as the answer's, so the miss lands in that answer's box.
  const liveClean = v => String(v == null ? '' : v).replace(/\s*\|\s*/g, ' / ').replace(/[[\]()]/g, '').replace(/\s+/g, ' ').trim();
  const liveMiss = (id, text, pick, right) => `[${liveClean(id)}] ${liveClean(text)}` +
    (pick ? ` (picked: ${liveClean(pick)})` : '') + (right ? ` (right: ${liveClean(right)})` : '');
  function live(s) {
    if (SHARE || !s || !student || student === TEACHER || !ROSTER.some(x => x.name === student)) return;
    const answers = (s.answers || []).map(a => ({ e: 'answer', id: liveClean(a.id), ok: !!a.ok,
      ...(a.say ? { say: String(a.say) } : {}), ...(a.a ? { a: String(a.a) } : {}) }));
    const on = s.end ? { e: 'on', end: true } : s.q ? { e: 'on', q: s.q, of: s.of } : { e: 'on', say: String(s.say || '') };
    const right = answers.filter(a => a.ok).length;
    const body = {
      action: 'submit', name: student, game: LIVE_TAB, sessionId: 'live-' + student.replace(/[^A-Za-z0-9]+/g, '-'),
      form: String(s.what || ''), score: right, correct: right, total: s.total || answers.length, maxScore: s.total || answers.length,
      percent: answers.length ? Math.round((right / answers.length) * 100) : 0, done: false, elapsed: 0, tabSwitches: 0,
      wrongQuestions: (s.missed || []).join(' | '), events: JSON.stringify([...answers, on])
    };
    window.QPS_LAST_LIVE = body;                             // for testing
    const text = JSON.stringify(body);
    if (liveWaiting) { liveWaiting.text = text; return; }
    const row = { text };
    liveWaiting = row;
    const go = () => {
      if (liveWaiting === row) liveWaiting = null;
      try {
        return fetch(SHEET_URL, { method: 'POST', mode: 'no-cors', keepalive: true, headers: { 'Content-Type': 'application/json' }, body: row.text }).catch(() => {});
      } catch (e) { return null; }                           // offline: the work still shows on this device
    };
    const sent = liveLine.then(go);
    liveLine = Promise.race([sent, new Promise(r => setTimeout(r, LIVE_WAIT_MS))]);
  }

  // Read one tab back (one entry per student) — used for the level backup.
  async function readTab(game) {
    if (SHARE) return [];
    try {
      const res = await fetch(`${SHEET_URL}?action=leaderboard&game=${encodeURIComponent(game)}`, { cache: 'no-store' });
      return await res.json();
    } catch (e) { return []; }
  }

  // One row per finished Practice Check, on the stop's own tab (qps-5 = Silent e).
  function saveCheck(r) {
    justFinished = false;
    if (SHARE || !student || !r || !r.stop) return null;     // a guest's work is never sent
    const started = r.started || r.finished;
    const elapsed = Math.max(0, Math.round((r.finished - started) / 1000));
    send({
      game: 'qps-' + r.stop.id,
      sessionId: 'qps-' + r.stop.id + '-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7),
      form: `Practice Check · ${r.stop.num} ${r.stop.name}`,
      score: r.right, correct: r.right, total: r.total, maxScore: r.total,
      percent: r.percent,
      done: true,
      elapsed,
      tabSwitches: 0,
      wrongQuestions: r.missed.join(' | '),
      passes: r.passes || 0,                                  // passed Checks on this stop so far (2 = ready)
      startedAt: started.toISOString(),
      finishedAt: r.finished.toISOString()
    });
    // Moving on: a passed Check on the student's own stop. Returns the stop they moved to (or null).
    if (!r.passed || !onStopTrack(student) || r.stop.id !== trackFor(student).id) return null;
    const fresh = progress && progress.t > (TRACK_SINCE[student] || 0) ? progress : { stop: r.stop.id, passes: 0, test: [], t: 0 };
    const wasDone = graduated(fresh, TRACK_SINCE[student]);
    progress = afterPass(fresh, r.stop.id, r.passes || 0);
    justFinished = !wasDone && graduated(progress, TRACK_SINCE[student]);
    keepProgress(student, progress);
    sendProgress(student, progress);
    return progress.stop !== r.stop.id ? trackFor(student) : null;
  }

  /* ---------- start ---------- */
  buildNameList();
  $('qpsName').addEventListener('change', onNamePick);
  ['qpsPin', 'qpsGuestName'].forEach(id => $(id).addEventListener('keydown', e => { if (e.key === 'Enter') trySignIn(); }));
  $('qpsSignIn').addEventListener('click', trySignIn);
  $('qpsTeacher').addEventListener('click', teacherAccess);

  // Does a pass on this stop move the signed-in student on? (their own stop, on a phonics track; never a guest)
  const movesOn = (stopId) => !SHARE && !!student && onStopTrack(student) && !!trackFor(student) && trackFor(student).id === stopId;
  /* ---------- Mr. O's Assessment: who needs a test, and his result to the sheet ---------- */
  // Marcos 10/21: "I want my testing spot to have their names already in there and i can pick. Anyone who needs a
  // test should have my results loaded to the dashboard and have it marked as tested and recorded. Let's have my pin
  // be needed to confirm result." Only the teacher sign-in records (the page asks the PIN before it calls this).
  const TESTS_TAB = 'qps-tests';
  const rosterNames = () => ROSTER.map(s => s.name);
  const progressOfRow = (rows, name) => {
    const row = (rows || []).find(r => r.name === name);
    const p = row ? parseProgress(row.form) : null;
    return p && p.stop && p.t > (TRACK_SINCE[name] || 0) ? p : null;     // the same rule as the dashboard
  };
  // Students with stops on their "test them" list: [{ name, test: ['5'] }]
  async function testsDue() {
    if (SHARE || student !== TEACHER) return [];
    const rows = await readTab(PROGRESS_TAB);
    return ROSTER.map(s => ({ name: s.name, test: (progressOfRow(rows, s.name) || { test: [] }).test })).filter(x => x.test.length);
  }
  // One row on 'qps-tests' per test, and the stop comes off the student's "test them" list.
  async function recordTest(r) {
    if (SHARE || student !== TEACHER || !r || !ROSTER.some(s => s.name === r.name)) return null;
    const finished = r.finished || new Date(), started = r.started || finished;
    send({
      name: r.name, game: TESTS_TAB,
      sessionId: 'qps-test-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      form: `${r.taskName} · stop ${r.stop} · mastery ${r.mastery}% · ${r.passed ? '✅ mastery' : '⚠️ needs practice'}`,
      score: r.score, correct: r.score, total: r.total, maxScore: r.total, percent: r.percent, done: true,
      elapsed: Math.max(0, Math.round((finished - started) / 1000)), tabSwitches: 0,
      wrongQuestions: (r.missed || []).join(' | '),
      startedAt: started.toISOString(), finishedAt: finished.toISOString()
    });
    const p = progressOfRow(await readTab(PROGRESS_TAB), r.name);
    const part = /^(\w+?)([ab])$/.exec(String(r.task || '')), partId = part && PART_STOPS.includes(part[1]) ? `${part[1]}:${part[2]}` : null;
    const tookOff = !!(p && (p.test.includes(r.stop) || (partId && p.test.includes(partId))));
    // the whole stop on the list and he tested one part (Marcos 11/13): the other part stays on the list
    const other = partId && p && p.test.includes(r.stop) ? `${part[1]}:${part[2] === 'a' ? 'b' : 'a'}` : null;
    if (tookOff) sendProgress(r.name, { ...p, test: [...p.test.filter(x => x !== r.stop && x !== partId && x !== other), ...(other ? [other] : [])], t: Date.now() });
    return { tookOff };
  }

  window.QPSLogin = { renderPlan, signOut, trackFor, saveCheck, send, live, liveMiss, readTab, movesOn, rosterNames, testsDue, recordTest, _tracks: TRACKS,
    redo: currentRedo, partCheck, partDone, PART_WHAT,
    who: () => student, TEACHER, onComp: (name) => onComp(name || student), finishedEveryStop: () => justFinished, saveSteps,
    _rules: { parseProgress, formOf, effectiveStop, afterPass, graduated, parseSteps, mergeSteps, redoOf } };

  if (SHARE) { signIn('Guest'); return; }
  let saved = '';
  try { saved = sessionStorage.getItem(LOGIN_KEY) || ''; } catch (e) {}
  if (saved && (ROSTER.some(s => s.name === saved) || saved.endsWith(' (Guest)'))) signIn(saved);
  else showLogin();
})();
