// The 1994 Mall Directory - L.A.Z.Y. Entertainment (Gaines Capital LLC)
// Replace AMAZON_TAG with your live Amazon Associates tag when ready.
const AMAZON_TAG = "lazyent-20";

function amzUrl(query) {
  return `https://www.amazon.com/s?k=${encodeURIComponent(query)}&tag=${encodeURIComponent(AMAZON_TAG)}`;
}

// 1. Interactive Mall Floorplan + Side Directory Navigation
const mapStores = document.querySelectorAll(".map-store");
const legendRows = document.querySelectorAll(".legend-row");
const panels = document.querySelectorAll(".store-panel");

function openStore(target) {
  mapStores.forEach((s) => s.classList.toggle("active", s.dataset.store === target));
  legendRows.forEach((r) => r.classList.toggle("active", r.dataset.store === target));
  panels.forEach((p) => p.classList.toggle("active", p.id === `panel-${target}`));
}

mapStores.forEach((s) => {
  s.addEventListener("click", () => openStore(s.dataset.store));
  s.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      openStore(s.dataset.store);
    }
  });
});

legendRows.forEach((r) => {
  r.addEventListener("click", () => openStore(r.dataset.store));
});

// 2. Store 101: Timber's Video Palace (60s Rewind & Shelve Game)
const VHS_TAPES = [
  { title: "Speed (1994)", genre: "Action" },
  { title: "Terminator 2 (1991)", genre: "Action" },
  { title: "Die Hard with a Vengeance (1995)", genre: "Action" },
  { title: "Point Break (1991)", genre: "Action" },
  { title: "The Matrix (1999)", genre: "Action" },
  { title: "Dumb and Dumber (1994)", genre: "Comedy" },
  { title: "Wayne's World (1992)", genre: "Comedy" },
  { title: "Happy Gilmore (1996)", genre: "Comedy" },
  { title: "Office Space (1999)", genre: "Comedy" },
  { title: "Tommy Boy (1995)", genre: "Comedy" },
  { title: "Scream (1996)", genre: "Horror" },
  { title: "The Blair Witch Project (1999)", genre: "Horror" },
  { title: "Candyman (1992)", genre: "Horror" },
  { title: "I Know What You Did Last Summer (1997)", genre: "Horror" },
  { title: "The Sixth Sense (1999)", genre: "Horror" },
];

let vhsTimer = null;
let vhsTimeLeft = 60;
let vhsScore = 0;
let vhsStreak = 0;
let vhsBest = Number(localStorage.getItem("lazy_vhs_best") || 0);
let currentTape = null;
let tapeNeedsRewind = false;

const elTime = document.getElementById("vhs-time");
const elScore = document.getElementById("vhs-score");
const elStreak = document.getElementById("vhs-streak");
const elBest = document.getElementById("vhs-best");
const elTitle = document.getElementById("vhs-title");
const elStatus = document.getElementById("vhs-status");
const btnStart = document.getElementById("btn-vhs-start");
const btnRewind = document.getElementById("btn-vhs-rewind");
const elAisles = document.getElementById("vhs-aisles");

if (elBest && btnStart && btnRewind) {
elBest.textContent = String(vhsBest);

function nextTape() {
  currentTape = VHS_TAPES[Math.floor(Math.random() * VHS_TAPES.length)];
  tapeNeedsRewind = Math.random() < 0.55;
  elTitle.textContent = currentTape.title;
  if (tapeNeedsRewind) {
    elStatus.textContent = "CUSTOMER DID NOT REWIND. Tap Rewind before shelving.";
    btnRewind.classList.remove("hidden");
    elAisles.classList.add("hidden");
  } else {
    elStatus.textContent = "Rewound and ready. Pick the right aisle.";
    btnRewind.classList.add("hidden");
    elAisles.classList.remove("hidden");
  }
}

btnStart.addEventListener("click", () => {
  clearInterval(vhsTimer);
  vhsTimeLeft = 60;
  vhsScore = 0;
  vhsStreak = 0;
  elTime.textContent = "60";
  elScore.textContent = "0";
  elStreak.textContent = "0";
  btnStart.classList.add("hidden");
  nextTape();
  vhsTimer = setInterval(() => {
    vhsTimeLeft -= 1;
    elTime.textContent = String(vhsTimeLeft);
    if (vhsTimeLeft <= 0) {
      clearInterval(vhsTimer);
      btnRewind.classList.add("hidden");
      elAisles.classList.add("hidden");
      btnStart.classList.remove("hidden");
      btnStart.textContent = "Clock In Again";
      if (vhsScore > vhsBest) {
        vhsBest = vhsScore;
        localStorage.setItem("lazy_vhs_best", String(vhsBest));
        if (elBest && btnStart && btnRewind) {
elBest.textContent = String(vhsBest);
      }
      elTitle.textContent = `SHIFT OVER: ${vhsScore} PTS`;
      elStatus.textContent = "Gate is locked. Timber says not bad for a Friday night.";
    }
  }, 1000);
});

btnRewind.addEventListener("click", () => {
  tapeNeedsRewind = false;
  btnRewind.classList.add("hidden");
  elAisles.classList.remove("hidden");
  elStatus.textContent = "Rewound. Now shelve it fast.";
});

document.querySelectorAll(".aisle-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    if (!currentTape || vhsTimeLeft <= 0) return;
    if (btn.dataset.genre === currentTape.genre) {
      vhsStreak += 1;
      vhsScore += 10 + Math.min(vhsStreak * 2, 20);
    } else {
      vhsStreak = 0;
      vhsScore = Math.max(0, vhsScore - 5);
    }
    elScore.textContent = String(vhsScore);
    elStreak.textContent = String(vhsStreak);
    nextTape();
  });
});
}

// 3. Store 102: First National Inflation Bank
const CPI_MULT = 2.12; // 1995 to 2026 approximate US CPI multiplier
const infForm = document.getElementById("inflation-form");
const receiptLines = document.getElementById("receipt-lines");

function renderInflation() {
  const sal = Number(document.getElementById("inf-salary").value) || 0;
  const rent = Number(document.getElementById("inf-rent").value) || 0;
  const gas = Number(document.getElementById("inf-gas").value) || 0;
  const pizza = Number(document.getElementById("inf-pizza").value) || 0;

  const rows = [
    ["Salary Needed in 2026", `$${Math.round(sal * CPI_MULT).toLocaleString()}/yr`],
    ["Equivalent 2026 Rent", `$${Math.round(rent * CPI_MULT).toLocaleString()}/mo`],
    ["Equivalent 2026 Gas", `$${(gas * CPI_MULT).toFixed(2)}/gal`],
    ["Equivalent 2026 Pizza", `$${(pizza * CPI_MULT).toFixed(2)}`],
  ];

  receiptLines.innerHTML = rows
    .map(([k, v]) => `<div class="receipt-row"><span>${k}</span><strong>${v}</strong></div>`)
    .join("");
}

infForm.addEventListener("submit", (e) => {
  e.preventDefault();
  renderInflation();
});
renderInflation();

// 4. Shared 1990-1999 Data (Party Desk + Time-Capsule Kiosk)
const YEARS_90S = {
  1990: { song: "Nothing Compares 2 U", movie: "Home Alone", gas: "$1.16", movies: ["Home Alone", "Goodfellas", "Total Recall"], snacks: ["Dunkaroos", "Surge / Hi-C Ecto Cooler", "Bagel Bites"] },
  1991: { song: "Smells Like Teen Spirit", movie: "Terminator 2", gas: "$1.14", movies: ["Terminator 2", "Point Break", "Silence of the Lambs"], snacks: ["Gushers", "Crystal Pepsi", "3D Doritos"] },
  1992: { song: "End of the Road", movie: "Aladdin", gas: "$1.13", movies: ["Wayne's World", "Aladdin", "A League of Their Own"], snacks: ["Fruit by the Foot", "Capri Sun", "Pizza Rolls"] },
  1993: { song: "I Will Always Love You", movie: "Jurassic Park", gas: "$1.11", movies: ["Jurassic Park", "The Sandlot", "Groundhog Day"], snacks: ["Warheads", "Orbitz Soda", "Butterfinger BBs"] },
  1994: { song: "The Sign", movie: "Forrest Gump", gas: "$1.11", movies: ["Pulp Fiction", "Dumb and Dumber", "Speed"], snacks: ["Pop-Tarts Crunch", "Snapple", "Lunchables"] },
  1995: { song: "Gangsta's Paradise", movie: "Toy Story", gas: "$1.15", movies: ["Toy Story", "Tommy Boy", "Jumanji"], snacks: ["String Thing", "Zima / Fruitopia", "Combos"] },
  1996: { song: "Macarena", movie: "Independence Day", gas: "$1.23", movies: ["Independence Day", "Happy Gilmore", "Scream"], snacks: ["Squeezit", "Clearly Canadian", "Cheez-Its"] },
  1997: { song: "MMMBop", movie: "Titanic", gas: "$1.23", movies: ["Men in Black", "Titanic", "Good Will Hunting"], snacks: ["Wonder Ball", "Surge", "Ring Pops"] },
  1998: { song: "Too Close", movie: "Saving Private Ryan", gas: "$1.06", movies: ["The Truman Show", "Armageddon", "The Big Lebowski"], snacks: ["French Toast Crunch", "Mistic", "Push Pops"] },
  1999: { song: "Smooth", movie: "The Matrix", gas: "$1.17", movies: ["The Matrix", "Office Space", "The Sixth Sense"], snacks: ["Oreo O's", "Mountain Dew", "Cosmic Brownies"] },
};

// Store 103: 199X House Party Desk
const partyYearsEl = document.getElementById("party-years");
const partyOutputEl = document.getElementById("party-output");

function renderPartyYear(yr) {
  const d = YEARS_90S[yr];
  partyYearsEl.querySelectorAll(".year-btn").forEach((b) => b.classList.toggle("active", Number(b.dataset.year) === yr));
  const spotifyUrl = `https://open.spotify.com/search/${encodeURIComponent(`top hits ${yr}`)}`;
  partyOutputEl.innerHTML = `
    <div class="party-grid">
      <div class="party-card">
        <h3>${yr} SOUNDTRACK</h3>
        <p>Top Track: <strong>${d.song}</strong></p>
        <a class="btn-outline" href="${spotifyUrl}" target="_blank" rel="noopener">Open ${yr} Hits on Spotify &rarr;</a>
      </div>
      <div class="party-card">
        <h3>3 VHS MOVIES</h3>
        <ul>${d.movies.map((m) => `<li>${m}</li>`).join("")}</ul>
      </div>
      <div class="party-card">
        <h3>90s SNACK TABLE</h3>
        <ul>${d.snacks.map((s) => `<li><a href="${amzUrl(s + " 90s snack")}" target="_blank" rel="noopener" style="color:#18e0c8">${s}</a></li>`).join("")}</ul>
      </div>
      <div class="party-card">
        <h3>QUICK TRIVIA</h3>
        <ul>
          <li>Avg gas price in ${yr}: <strong>${d.gas}/gal</strong></li>
          <li>#1 Box Office hit: <strong>${d.movie}</strong></li>
          <li>Rule: Phones in a basket for 60 minutes.</li>
        </ul>
      </div>
    </div>
  `;
}

Object.keys(YEARS_90S).forEach((y) => {
  const yr = Number(y);
  const btn = document.createElement("button");
  btn.className = "year-btn";
  btn.dataset.year = String(yr);
  btn.textContent = String(yr);
  btn.addEventListener("click", () => renderPartyYear(yr));
  partyYearsEl.appendChild(btn);
});
renderPartyYear(1994);

// Store 104: Time-Capsule Kiosk (HTML5 Canvas)
const kioskYearSel = document.getElementById("kiosk-year");
Object.keys(YEARS_90S).forEach((y) => {
  const opt = document.createElement("option");
  opt.value = y;
  opt.textContent = y;
  if (y === "1994") opt.selected = true;
  kioskYearSel.appendChild(opt);
});

function renderKioskPoster() {
  const canvas = document.getElementById("kiosk-canvas");
  const ctx = canvas.getContext("2d");
  const name = (document.getElementById("kiosk-name").value || "LEGEND").toUpperCase();
  const yr = Number(kioskYearSel.value) || 1994;
  const occ = document.getElementById("kiosk-occasion").value || "BORN IN";
  const d = YEARS_90S[yr];

  ctx.fillStyle = "#f4ebd9";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.strokeStyle = "#1a1a1a";
  ctx.lineWidth = 10;
  ctx.strokeRect(28, 28, canvas.width - 56, canvas.height - 56);
  ctx.lineWidth = 3;
  ctx.strokeRect(42, 42, canvas.width - 84, canvas.height - 84);

  ctx.fillStyle = "#1a1a1a";
  ctx.textAlign = "center";
  ctx.font = "bold 28px Georgia, serif";
  ctx.fillText("THE SUNRISE PLAZA CHRONICLE  |  SPECIAL EDITION", 450, 96);

  ctx.fillRect(60, 114, 780, 4);

  ctx.font = "bold 74px Georgia, serif";
  ctx.fillText(`${occ} ${yr}`, 450, 210);

  ctx.fillStyle = "#b8255f";
  ctx.font = "bold 62px Georgia, serif";
  ctx.fillText(name, 450, 290);

  ctx.fillStyle = "#1a1a1a";
  ctx.fillRect(60, 326, 780, 3);

  ctx.textAlign = "left";
  ctx.font = "bold 30px Georgia, serif";
  ctx.fillText(`#1 MOVIE IN ${yr}:`, 84, 410);
  ctx.font = "28px Georgia, serif";
  ctx.fillText(d.movie, 84, 452);

  ctx.font = "bold 30px Georgia, serif";
  ctx.fillText(`#1 SONG ON THE RADIO:`, 84, 530);
  ctx.font = "28px Georgia, serif";
  ctx.fillText(d.song, 84, 572);

  ctx.font = "bold 30px Georgia, serif";
  ctx.fillText(`AVERAGE GALLON OF GAS:`, 84, 650);
  ctx.font = "28px Georgia, serif";
  ctx.fillText(`${d.gas} per gallon`, 84, 692);

  ctx.font = "bold 30px Georgia, serif";
  ctx.fillText(`TOP VHS RENTALS:`, 84, 770);
  ctx.font = "26px Georgia, serif";
  ctx.fillText(d.movies.join("  /  "), 84, 812);

  ctx.textAlign = "center";
  ctx.fillStyle = "#555";
  ctx.font = "italic 22px Georgia, serif";
  ctx.fillText("Printed at The Time-Capsule Kiosk  |  lazyent.com", 450, 1085);
}

document.getElementById("btn-kiosk-render").addEventListener("click", renderKioskPoster);
document.getElementById("btn-kiosk-download").addEventListener("click", () => {
  renderKioskPoster();
  const canvas = document.getElementById("kiosk-canvas");
  const a = document.createElement("a");
  a.download = `time-capsule-${kioskYearSel.value}.png`;
  a.href = canvas.toDataURL("image/png");
  a.click();
});
renderKioskPoster();

// 5. Store 105: Parody Retail Wing (Amazon Associates)
const PARODY_STORES = [
  {
    name: "Broke-Buster Retro Media",
    desc: "Classic 90s box sets, VHS nostalgia decor, and movie night essentials.",
    items: [
      ["90s Classic Movie Blu-ray Box Sets", "90s movie collection blu ray box set"],
      ["Retro VHS Storage & Lamps", "retro vhs tape lamp decor"],
      ["Microwave Popcorn Popper Bowl", "retro movie night popcorn popper"],
    ],
  },
  {
    name: "RadioShackled Electronics",
    desc: "Pocket retro handhelds, cassette players, and desk gadgets.",
    items: [
      ["Retro Handheld Game Consoles", "anbernic retro handheld game console"],
      ["Portable Cassette Players", "portable cassette tape player walkman style"],
      ["90s Digital Retro Watches", "casio retro digital watch 90s"],
    ],
  },
  {
    name: "KB-ish Toy Vault",
    desc: "Board games, handheld virtual pets, and 90s collectibles.",
    items: [
      ["Classic 90s Board Games", "classic 90s board games family"],
      ["Tamagotchi Original Digital Pets", "tamagotchi original 90s"],
      ["90s Trivia Card Games", "90s trivia card game"],
    ],
  },
  {
    name: "Food Court Snack Bar",
    desc: "90s candy variety boxes and throwback sodas delivered to your door.",
    items: [
      ["90s Retro Candy Nostalgia Box", "90s retro candy gift box"],
      ["Dunkaroos & Throwback Snacks", "90s throwback snacks variety pack"],
      ["90s Ceramic Coffee Mugs", "90s nostalgia coffee mug"],
    ],
  },
];

document.getElementById("retail-grid").innerHTML = PARODY_STORES.map(
  (s) => `
    <div class="retail-card">
      <h3>${s.name}</h3>
      <p>${s.desc}</p>
      <div class="retail-links">
        ${s.items.map(([label, q]) => `<a href="${amzUrl(q)}" target="_blank" rel="noopener">${label} &rarr;</a>`).join("")}
      </div>
    </div>
  `
).join("");

// 6. Clickable 1994 Wall Payphone Easter Egg
const PAYPHONE_GAGS = [
  "OPERATOR: You have a collect call from... 'MomComePickMeUpAtTheMall'. Press 1 to accept.",
  "MOM: Be home by 10:00 PM. If you make me drive back out to Sunrise Plaza, you're grounded till Easter.",
  "DIAL-UP MODEM: *BEEEE-DOOOO-KSHHHHHH-BZZZZZT* ... Your sister just picked up the kitchen phone.",
  "TIMBER: Hey, you left your membership card on the counter. Also, Jurassic Park is 4 days overdue. That's $8.",
  "PRANK CALLER: Hey, is your refrigerator running? Never mind, this is a payphone in 1994. Nice flannel, Timber.",
];
const payphoneEl = document.getElementById("mall-payphone");
if (payphoneEl) {
  let gagIdx = 0;
  const triggerPayphone = () => {
    const msg = PAYPHONE_GAGS[gagIdx % PAYPHONE_GAGS.length];
    gagIdx += 1;
    alert("1994 MALL PAYPHONE (25c)\n\n" + msg);
  };
  payphoneEl.addEventListener("click", triggerPayphone);
  payphoneEl.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      triggerPayphone();
    }
  });
}
