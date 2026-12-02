const startBtn = document.getElementById("start-btn");
const countdown = document.getElementById("countdown");
const screen = document.getElementById("screen");
const tunnel = document.getElementById("tunnel");
const controls = document.getElementById("controls");
const moreBtn = document.getElementById("more-btn");
const coolBtn = document.getElementById("cool-btn");
const rabbit = document.getElementById("rabbit");
const leap = document.getElementById("pose-leap");
const tuck = document.getElementById("pose-tuck");
const label = document.getElementById("time-left");
const decades = document.getElementById("decades");
const decadeBtns = document.querySelectorAll(".decade-btn");
const workBtns = document.querySelectorAll(".work-btn");
const workStatus = document.getElementById("work-status");

// These are shared by several functions, so they live out here
let secondsLeft = 300;      // the break lasts 5 minutes
let clockTimer;
let legsTimer;
let breathTimer;
let workTimer;
let flashTimer;
let audioCtx;               // the browser's sound maker, for the train whistle
let playedIds = [];         // songs already played this round
let breathingIn = false;    // true while breathing in
let breathsLeft = 5;        // the cool-down is five breaths
let breakOver = false;      // so the break can only end once
let currentDecade = null;   // null means "surprise me from every song"
let breakStarted = false;   // these three stop buttons working twice
let songStarted = false;
let coolingDown = false;

// The DJ's crate: every song has a decade
const songs = [
  { title: "ABBA – Mamma Mia", id: "unfzfe8f9NI", decade: "70s" },
  { title: "Patrick Hernandez – Born to Be Alive", id: "kl1LP81eSKY", decade: "70s" },
  { title: "Donna Summer – I Feel Love", id: "yEbaeLv-aOo", decade: "70s" },
  { title: "Kool & The Gang – Celebration", id: "3GwjfUFyY6M", decade: "80s" },
  { title: "Michael Jackson – Don't Stop 'Til You Get Enough", id: "yURRmWtbTbo", decade: "80s" },
  { title: "a-ha – Take On Me", id: "djV11Xbc914", decade: "80s" },
  { title: "Daft Punk – Around the World", id: "K0HSD_i2DvA", decade: "90s" },
  { title: "Haddaway – What Is Love", id: "HEXWRTEbj1I", decade: "90s" },
  { title: "Aqua – Barbie Girl", id: "ZyhrYis509A", decade: "90s" },
  { title: "Fedde Le Grand ft. Ida Corr – Let Me Think About It", id: "7gkhE7t4KCE", decade: "2000s" },
  { title: "PSY – Gangnam Style", id: "9bZkp7q19f0", decade: "2000s" },
  { title: "Stromae – Alors on danse", id: "VHoT4N43jK8", decade: "2000s" },
  { title: "Imael Angel feat. Cali Bee – Bad Times", id: "8C64lkuhnuU", decade: "2000s" },
  { title: "SAINt JHN – Roses (Imanbek Remix)", id: "2zToEPpFEN8", decade: "2000s" },
  { title: "Alex Gaudino feat. Crystal Waters – Destination Calabria", id: "Kq4OtRsdXls", decade: "2000s" },
  { title: "Money Play", id: "gLoN-u4kR90", decade: "2000s" }
];

// ---------- Voice and sound ----------

// The browser says a word in a low voice
function speak(word, rate = 0.9) {
  const voice = new SpeechSynthesisUtterance(word);
  voice.pitch = 0.5;  // 0 is lowest, 1 is normal, 2 is highest
  voice.rate = rate;  // 0.9 is a little slower than normal
  speechSynthesis.speak(voice);
}

// A steam-train whistle: "woooo, woo, wooooo", made by the browser itself (no sound file needed)
function horn() {
  if (!audioCtx) return;
  const chord = [349, 440, 523];  // three notes played together give the classic train-whistle sound
  const blasts = [                 // when each blast starts and how long it lasts, in seconds
    { at: 0, length: 1.4 },
    { at: 1.7, length: 0.6 },
    { at: 2.6, length: 2.0 }
  ];

  // A little white noise, for the hiss of the steam
  const noise = audioCtx.createBuffer(1, audioCtx.sampleRate * 2, audioCtx.sampleRate);
  const data = noise.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;

  blasts.forEach(blast => {
    const start = audioCtx.currentTime + blast.at;
    const end = start + blast.length;
    const volume = audioCtx.createGain();
    volume.gain.setValueAtTime(0.0001, start);
    volume.gain.exponentialRampToValueAtTime(0.18, start + 0.15); // the steam rushes in
    volume.gain.setValueAtTime(0.18, end - 0.25);
    volume.gain.exponentialRampToValueAtTime(0.0001, end);        // and dies away
    volume.connect(audioCtx.destination);

    chord.forEach(pitch => {
      const tone = audioCtx.createOscillator();
      tone.type = "triangle";
      tone.frequency.setValueAtTime(pitch * 0.94, start);                   // starts a little flat...
      tone.frequency.exponentialRampToValueAtTime(pitch, start + 0.15);     // ...and slides up into tune
      tone.connect(volume);
      tone.start(start);
      tone.stop(end);
    });

    const hiss = audioCtx.createBufferSource();
    hiss.buffer = noise;
    const hissFilter = audioCtx.createBiquadFilter(); // keeps only the airy part of the noise
    hissFilter.type = "bandpass";
    hissFilter.frequency.value = 1800;
    const hissVolume = audioCtx.createGain();
    hissVolume.gain.value = 0.15;
    hiss.connect(hissFilter).connect(hissVolume).connect(volume);
    hiss.start(start);
    hiss.stop(end);
  });
}

// ---------- The work timer (Pomodoro style) ----------

function showWorkTime(left) {
  const min = Math.floor(left / 60);
  const sec = String(left % 60).padStart(2, "0");
  workStatus.textContent = "Dance break in " + min + ":" + sec;
}

function startWorkTimer(seconds) {
  if (breakStarted) return; // no work timer during a break
  clearInterval(workTimer);
  stopAlert();

  // Sound and pop-ups need a click from the user first, so we set them up now
  if (!audioCtx) audioCtx = new AudioContext();
  if ("Notification" in window && Notification.permission === "default") {
    Notification.requestPermission();
  }

  let left = seconds;
  showWorkTime(left);
  workTimer = setInterval(() => {
    left--;
    showWorkTime(left);
    if (left <= 0) {
      clearInterval(workTimer);
      timeToMove();
    }
  }, 1000);
}

// Time's up: train whistle, flash the tab, show a pop-up, make the button pulse
function timeToMove() {
  workStatus.textContent = "Time for a dance break!";
  horn();
  startBtn.classList.add("ready");

  let flashOn = false;
  flashTimer = setInterval(() => {
    flashOn = !flashOn;
    document.title = flashOn ? "Time to dance!" : "Time Machine: Dance Break";
  }, 1000);

  if ("Notification" in window && Notification.permission === "granted") {
    new Notification("Time Machine", { body: "Time for a dance break!" });
  }
}

// Stop the flashing tab and the pulsing button
function stopAlert() {
  clearInterval(flashTimer);
  document.title = "Time Machine: Dance Break";
  startBtn.classList.remove("ready");
}

// ---------- The rabbit and the break clock ----------

// Swap the rabbit's two poses so it looks like running
function moveLegs(speed) {
  clearInterval(legsTimer);
  legsTimer = setInterval(() => {
    leap.classList.toggle("hidden");
    tuck.classList.toggle("hidden");
  }, speed);
}

// The rabbit runs laps while the clock counts down
function startRabbit() {
  rabbit.classList.add("running");
  moveLegs(150);

  clockTimer = setInterval(() => {
    secondsLeft--;
    const min = Math.floor(secondsLeft / 60);
    const sec = String(secondsLeft % 60).padStart(2, "0");
    label.textContent = min + ":" + sec;

    if (secondsLeft <= 0) {
      endBreak();
    }
  }, 1000);
}

// The rabbit stops in the middle and sits down
function sitRabbit() {
  clearInterval(legsTimer);
  rabbit.classList.remove("running");
  leap.classList.add("hidden");
  tuck.classList.remove("hidden");
}

// ---------- Songs ----------

// Pick a song from the chosen decade that hasn't played yet this round
function playRandomSong() {
  if (!songStarted || coolingDown || secondsLeft <= 0) return;

  let pool = songs;
  if (currentDecade) {
    pool = songs.filter(song => song.decade === currentDecade);
  }

  let choices = pool.filter(song => !playedIds.includes(song.id));
  if (choices.length === 0) {
    // Every song has played: start a new round, but not with the last song
    const lastId = playedIds[playedIds.length - 1];
    playedIds = [];
    choices = pool.filter(song => song.id !== lastId);
    if (choices.length === 0) choices = pool; // only one song in this decade
  }
  const song = choices[Math.floor(Math.random() * choices.length)];
  playedIds.push(song.id);

  const frame = document.createElement("iframe");
  frame.src = "https://www.youtube.com/embed/" + song.id + "?autoplay=1";
  frame.title = song.title;
  frame.referrerPolicy = "strict-origin-when-cross-origin";
  frame.allow = "autoplay; encrypted-media";
  frame.allowFullscreen = true;
  screen.replaceChildren(frame);
}

// Light up the decade button that was picked
function markDecade() {
  decadeBtns.forEach(btn => {
    btn.classList.toggle("active", btn.dataset.decade === currentDecade);
  });
}

// ---------- The break ----------

// Tunnel + "Ready, Set, Dance!", then the song, the rabbit and the buttons
function startBreak() {
  if (breakStarted) return; // only one break at a time
  breakStarted = true;
  clearInterval(workTimer);
  stopAlert();
  workStatus.textContent = "On a dance break!";

  startBtn.classList.add("hidden");
  tunnel.classList.remove("hidden");
  tunnel.play();
  countdown.classList.remove("hidden");

  const steps = ["Ready", "Set", "Dance!"];
  let step = 0;
  countdown.textContent = steps[step];
  speak(steps[step]);

  const timer = setInterval(() => {
    step++;
    if (step < steps.length) {
      countdown.textContent = steps[step];
      speak(steps[step]);
    } else {
      clearInterval(timer);
      songStarted = true;
      playRandomSong();
      startRabbit();
      controls.classList.remove("hidden");
    }
  }, 1100);
}

// One half-breath: the circle, the words and the voice all change together.
// Five breaths, counting down: "5, breathe in... breathe out", "4, breathe in..."
function breathe(circle, words, numbers) {
  // After the last breath out, the cool-down is finished
  if (!breathingIn && breathsLeft === 0) {
    endBreak();
    return;
  }

  breathingIn = !breathingIn;
  if (breathingIn) {
    circle.classList.add("inhale");
    words.textContent = "Breathe in";
    speak(breathsLeft + ". Breathe in", 0.7);
    numbers[5 - breathsLeft].classList.add("current"); // light up this breath's number
  } else {
    circle.classList.remove("inhale");
    words.textContent = "Breathe out";
    speak("Breathe out", 0.7);
    numbers[5 - breathsLeft].classList.add("gone"); // this breath's number fades away
    breathsLeft--; // one breath done
  }
}

// The cool-down: slow tunnel, five counted breaths, the rabbit rests
function startCoolDown() {
  if (!songStarted || coolingDown || secondsLeft <= 0) return; // only once, only after dancing
  coolingDown = true;
  clearInterval(breathTimer); // make sure no other breathing loop is running
  controls.classList.add("hidden");
  decades.classList.add("hidden");

  // The tunnel clip plays slowly behind the breathing circle
  const calmTunnel = document.createElement("video");
  calmTunnel.id = "tunnel";
  calmTunnel.src = "tunnel.mp4";
  calmTunnel.muted = true;
  calmTunnel.loop = true;
  calmTunnel.playsInline = true;

  const box = document.createElement("div");
  box.className = "breath-box";
  const circle = document.createElement("div");
  circle.className = "breath-circle";
  const words = document.createElement("p");
  words.className = "breath-text";

  // Five golden numbers across the top: 5 4 3 2 1. One fades after each breath.
  const countRow = document.createElement("div");
  countRow.className = "breath-count";
  const numbers = [];
  for (let n = 5; n >= 1; n--) {
    const num = document.createElement("span");
    num.textContent = n;
    countRow.append(num);
    numbers.push(num);
  }

  box.append(countRow, circle, words);

  screen.replaceChildren(calmTunnel, box);
  calmTunnel.playbackRate = 0.5; // half speed, so it feels calm
  calmTunnel.play();

  // 4 seconds in, 4 seconds out. The first breath starts right away.
  breathingIn = false;
  breathsLeft = 5;
  setTimeout(() => breathe(circle, words, numbers), 50);
  breathTimer = setInterval(() => breathe(circle, words, numbers), 4000);

  // The rabbit rests too
  sitRabbit();

  // Five breaths of 8 seconds = 40 seconds, so the clock shows the same time
  secondsLeft = 40;
}

// Time's up: everything stops, and the screen sends you back to work
function endBreak() {
  if (breakOver) return; // the clock and the breathing can both call this, so only end once
  breakOver = true;
  secondsLeft = 0;
  clearInterval(clockTimer);
  clearInterval(breathTimer);
  speechSynthesis.cancel(); // stop any voice mid-word
  speak("Get back to work!");
  sitRabbit();
  controls.classList.add("hidden");
  decades.classList.add("hidden");
  label.textContent = "Break's over!";

  const endBox = document.createElement("div");
  endBox.className = "end-box";
  const endText = document.createElement("p");
  endText.className = "end-text";
  endText.textContent = "Get back to work!";
  const againBtn = document.createElement("button");
  againBtn.id = "start-btn";
  againBtn.textContent = "Start a new work session";
  againBtn.addEventListener("click", () => location.reload()); // a fresh start
  endBox.append(endText, againBtn);
  screen.replaceChildren(endBox);
}

// ---------- Buttons ----------

startBtn.addEventListener("click", () => {
  currentDecade = null; // surprise me
  markDecade();
  startBreak();
});

decadeBtns.forEach(btn => {
  btn.addEventListener("click", () => {
    currentDecade = btn.dataset.decade;
    markDecade();
    if (!breakStarted) {
      startBreak();        // a decade button can start the break
    } else {
      playRandomSong();    // or switch decades during the dance
    }
  });
});

workBtns.forEach(btn => {
  btn.addEventListener("click", () => startWorkTimer(Number(btn.dataset.seconds)));
});

moreBtn.addEventListener("click", playRandomSong);
coolBtn.addEventListener("click", startCoolDown);