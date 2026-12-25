// The 1994 Mall Directory - L.A.Z.Y. Entertainment (Gaines Capital LLC)
// Replace AMAZON_TAG with your live Amazon Associates tag when ready.
const AMAZON_TAG = "lazyent-20";

function amzUrl(target) {
  if (typeof target === "string" && target.startsWith("dp:")) {
    const asin = target.slice(3).trim();
    return `https://www.amazon.com/dp/${encodeURIComponent(asin)}?tag=${encodeURIComponent(AMAZON_TAG)}`;
  }
  return `https://www.amazon.com/s?k=${encodeURIComponent(target)}&tag=${encodeURIComponent(AMAZON_TAG)}`;
}

function trackLazyEvent(eventName, params = {}) {
  try {
    if (typeof window.gtag === "function") {
      window.gtag("event", eventName, params);
    }
  } catch (_) {}
}
window.LAZY_TRACK_EVENT = trackLazyEvent;

function showStripeConfirmBanner(title, detail) {
  const banner = document.getElementById("stripe-confirm-banner");
  const titleEl = document.getElementById("stripe-confirm-title");
  const detailEl = document.getElementById("stripe-confirm-detail");
  if (!banner || !titleEl || !detailEl) return;
  titleEl.textContent = title || "Payment Confirmed";
  detailEl.textContent = detail || "";
  banner.classList.remove("hidden");
}
window.LAZY_SHOW_STRIPE_BANNER = showStripeConfirmBanner;

const btnStripeBannerClose = document.getElementById("btn-stripe-banner-close");
if (btnStripeBannerClose) {
  btnStripeBannerClose.addEventListener("click", () => {
    const banner = document.getElementById("stripe-confirm-banner");
    if (banner) banner.classList.add("hidden");
  });
}

const HASH_TO_STORE = {
  "#arcade": "video",
  "#video": "video",
  "#101": "video",
  "#bank": "bank",
  "#102": "bank",
  "#party": "party",
  "#103": "party",
  "#kiosk": "kiosk",
  "#104": "kiosk",
  "#shops": "retail",
  "#retail": "retail",
  "#105": "retail",
};

const STORE_TO_HASH = {
  video: "#arcade",
  bank: "#bank",
  party: "#party",
  kiosk: "#kiosk",
  retail: "#shops",
};

// =========================================================================
// 1. INTERACTIVE 1994 MALL FLOORPLAN + SIDE DIRECTORY NAVIGATION
// =========================================================================
const mapStores = document.querySelectorAll(".map-store");
const legendRows = document.querySelectorAll(".legend-row");
const panels = document.querySelectorAll(".store-panel");
let shopHighlightTimer = null;

function highlightRetailShop(shopSlug) {
  document.querySelectorAll(".retail-card").forEach((c) => c.classList.remove("shop-highlight"));
  if (!shopSlug) return;
  const targetCard = document.getElementById(`shop-${shopSlug}`);
  if (!targetCard) return;
  targetCard.classList.add("shop-highlight");
  targetCard.scrollIntoView({ behavior: "smooth", block: "center" });
  clearTimeout(shopHighlightTimer);
  shopHighlightTimer = setTimeout(() => {
    targetCard.classList.remove("shop-highlight");
  }, 3200);
}

function openStore(target, shopSlug = null, focusTop = true, updateHash = true) {
  if (!target) return;
  mapStores.forEach((s) => {
    const isActive =
      target === "retail" && shopSlug
        ? s.dataset.store === "retail" && s.dataset.shop === shopSlug
        : s.dataset.store === target;
    s.classList.toggle("active", isActive);
    s.setAttribute("aria-pressed", isActive ? "true" : "false");
    if (isActive) {
      s.setAttribute("aria-current", "true");
    } else {
      s.removeAttribute("aria-current");
    }
  });
  legendRows.forEach((r) => {
    const isActive = r.dataset.store === target;
    r.classList.toggle("active", isActive);
    r.setAttribute("aria-pressed", isActive ? "true" : "false");
    if (isActive) {
      r.setAttribute("aria-current", "true");
    } else {
      r.removeAttribute("aria-current");
    }
  });
  panels.forEach((p) => p.classList.toggle("active", p.id === `panel-${target}`));

  if (updateHash && STORE_TO_HASH[target] && window.history && window.history.replaceState) {
    const nextUrl = `${window.location.pathname}${window.location.search}${STORE_TO_HASH[target]}`;
    window.history.replaceState(null, "", nextUrl);
  }
  trackLazyEvent("mall_suite_view", { suite: target, shop: shopSlug || "" });

  if (focusTop) {
    document.body.classList.add("in-store");
    if (target === "retail" && shopSlug) {
      requestAnimationFrame(() => highlightRetailShop(shopSlug));
    } else {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  } else if (target === "retail" && shopSlug) {
    requestAnimationFrame(() => highlightRetailShop(shopSlug));
  }
}

window.openStore = openStore;

function applyRouteFromHash(focusTop = true) {
  const h = (window.location.hash || "").trim().toLowerCase();
  const mapped = HASH_TO_STORE[h];
  if (mapped) {
    openStore(mapped, null, focusTop, false);
  }
}
window.addEventListener("hashchange", () => applyRouteFromHash(true));

// First-Visit Visitor's Guide (persisted via localStorage) + Arcade Bridge Links
const GUIDE_STORAGE_KEY = "lazy_mall_guide_dismissed";
const visitorGuideBanner = document.getElementById("visitor-guide-banner");
const btnGuideToggle = document.getElementById("btn-guide-toggle");
const btnGuideDismiss = document.getElementById("btn-guide-dismiss");

function setVisitorGuideOpen(isOpen, persist = false) {
  if (!visitorGuideBanner) return;
  visitorGuideBanner.classList.toggle("hidden", !isOpen);
  if (btnGuideToggle) {
    btnGuideToggle.setAttribute("aria-expanded", isOpen ? "true" : "false");
    btnGuideToggle.classList.toggle("is-open", isOpen);
  }
  if (persist) {
    try {
      if (isOpen) {
        localStorage.removeItem(GUIDE_STORAGE_KEY);
      } else {
        localStorage.setItem(GUIDE_STORAGE_KEY, "1");
      }
    } catch (_) {}
  }
}

try {
  const dismissed = localStorage.getItem(GUIDE_STORAGE_KEY) === "1";
  setVisitorGuideOpen(!dismissed, false);
} catch (_) {
  setVisitorGuideOpen(true, false);
}

if (btnGuideToggle) {
  btnGuideToggle.addEventListener("click", () => {
    const currentlyOpen = visitorGuideBanner && !visitorGuideBanner.classList.contains("hidden");
    setVisitorGuideOpen(!currentlyOpen, true);
  });
}

if (btnGuideDismiss) {
  btnGuideDismiss.addEventListener("click", () => {
    setVisitorGuideOpen(false, true);
    if (btnGuideToggle) btnGuideToggle.focus();
  });
}

document.querySelectorAll("[data-guide-store]").forEach((btn) => {
  btn.addEventListener("click", () => openStore(btn.dataset.guideStore));
});

document.querySelectorAll("[data-bridge-store]").forEach((btn) => {
  btn.addEventListener("click", () => openStore(btn.dataset.bridgeStore));
});

const btnExitToMap = document.getElementById("btn-exit-to-map");
if (btnExitToMap) {
  btnExitToMap.addEventListener("click", () => {
    document.body.classList.remove("in-store");
    window.scrollTo({ top: 0, behavior: "smooth" });
  });
}

mapStores.forEach((s) => {
  const activate = () => openStore(s.dataset.store, s.dataset.shop || null);
  s.addEventListener("click", activate);
  s.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      activate();
    }
  });
});

legendRows.forEach((r) => {
  r.addEventListener("click", () => openStore(r.dataset.store));
});

// =========================================================================
// 2. SHARED 1990-1999 HISTORICAL DATA (CPI, PARTY DESK, TRIVIA, KIOSK)
// =========================================================================
// Historical US CPI-U annual average multipliers anchored to 2026 baseline (~323.1)
const CPI_DATA = {
  1990: { mult: 2.47, salary: 28000, rent: 465, gas: 1.16, pizza: 7.99, movie: 4.23 },
  1991: { mult: 2.37, salary: 29000, rent: 485, gas: 1.14, pizza: 8.25, movie: 4.21 },
  1992: { mult: 2.30, salary: 30000, rent: 500, gas: 1.13, pizza: 8.49, movie: 4.15 },
  1993: { mult: 2.24, salary: 30500, rent: 515, gas: 1.11, pizza: 8.59, movie: 4.14 },
  1994: { mult: 2.18, salary: 31200, rent: 530, gas: 1.11, pizza: 8.79, movie: 4.18 },
  1995: { mult: 2.12, salary: 32000, rent: 550, gas: 1.15, pizza: 8.99, movie: 4.35 },
  1996: { mult: 2.06, salary: 33200, rent: 565, gas: 1.23, pizza: 9.25, movie: 4.42 },
  1997: { mult: 2.01, salary: 34500, rent: 585, gas: 1.23, pizza: 9.49, movie: 4.59 },
  1998: { mult: 1.98, salary: 36000, rent: 605, gas: 1.06, pizza: 9.75, movie: 4.69 },
  1999: { mult: 1.94, salary: 37500, rent: 625, gas: 1.17, pizza: 9.99, movie: 5.08 },
};

const YEARS_90S = {
  1990: {
    song: "Nothing Compares 2 U",
    movie: "Home Alone",
    gas: "$1.16",
    ticket: "$4.23",
    stamp: "$0.25",
    tvShow: "The Fresh Prince of Bel-Air",
    craze: "Super Soaker 50 & Game Boy",
    slang: "Not / Radical",
    movies: ["Home Alone", "Goodfellas", "Total Recall"],
    snacks: ["Dunkaroos", "Hi-C Ecto Cooler", "Bagel Bites"],
    trivia: [
      { q: "Which holiday comedy stayed #1 at the US box office for 12 straight weeks after debuting in November 1990?", a: "Home Alone, starring Macaulay Culkin." },
      { q: "What iconic space telescope was launched aboard Space Shuttle Discovery in April 1990?", a: "The Hubble Space Telescope." },
      { q: "Which animated sitcom aired its first full-length regular season episodes on Fox in early 1990?", a: "The Simpsons." },
      { q: "Who won the 1990 NBA Finals MVP while leading the Detroit Pistons to back-to-back titles?", a: "Isiah Thomas." },
      { q: "What rapper hit #1 on the Billboard Hot 100 in 1990 with 'Ice Ice Baby'?", a: "Vanilla Ice." },
    ],
  },
  1991: {
    song: "Smells Like Teen Spirit",
    movie: "Terminator 2: Judgment Day",
    gas: "$1.14",
    ticket: "$4.21",
    stamp: "$0.29",
    tvShow: "Home Improvement",
    craze: "Super Nintendo (SNES) Launch",
    slang: "All That / Psyche",
    movies: ["Terminator 2", "Point Break", "The Silence of the Lambs"],
    snacks: ["Gushers", "Crystal Pepsi", "3D Doritos"],
    trivia: [
      { q: "Which 1991 Nintendo 16-bit console launched in North America bundled with Super Mario World?", a: "The Super Nintendo Entertainment System (SNES)." },
      { q: "What 1991 thriller swept the Big Five Academy Awards: Picture, Director, Actor, Actress, and Screenplay?", a: "The Silence of the Lambs." },
      { q: "Which band released the landmark grunge album 'Nevermind' in September 1991?", a: "Nirvana." },
      { q: "What animated Disney film became the first cartoon ever nominated for Best Picture in 1991?", a: "Beauty and the Beast." },
      { q: "Which NBA superstar won his very first championship ring in June 1991?", a: "Michael Jordan (with the Chicago Bulls)." },
    ],
  },
  1992: {
    song: "End of the Road",
    movie: "Aladdin",
    gas: "$1.13",
    ticket: "$4.15",
    stamp: "$0.29",
    tvShow: "Batman: The Animated Series",
    craze: "Dream Team & Sonic the Hedgehog 2",
    slang: "Schwing / Booyah",
    movies: ["Wayne's World", "Aladdin", "A League of Their Own"],
    snacks: ["Fruit by the Foot", "Capri Sun", "Totino's Pizza Rolls"],
    trivia: [
      { q: "What legendary US men's basketball roster dominated the 1992 Barcelona Summer Olympics?", a: "The Dream Team." },
      { q: "Which late-night talk show host retired from The Tonight Show in May 1992 after 30 years?", a: "Johnny Carson." },
      { q: "Who voiced the Genie in Disney's highest-grossing film of 1992, Aladdin?", a: "Robin Williams." },
      { q: "What mega shopping destination opened in Bloomington, Minnesota in August 1992?", a: "Mall of America." },
      { q: "Which R&B vocal group set a Billboard record with 13 weeks at #1 for 'End of the Road'?", a: "Boyz II Men." },
    ],
  },
  1993: {
    song: "I Will Always Love You",
    movie: "Jurassic Park",
    gas: "$1.11",
    ticket: "$4.14",
    stamp: "$0.29",
    tvShow: "The X-Files",
    craze: "Mighty Morphin Power Rangers & Beanie Babies",
    slang: "Da Bomb / Whoa",
    movies: ["Jurassic Park", "The Sandlot", "Groundhog Day"],
    snacks: ["Warheads", "Orbitz Soda", "Butterfinger BBs"],
    trivia: [
      { q: "Which Steven Spielberg blockbuster smashed box office records with digital dinosaurs in June 1993?", a: "Jurassic Park." },
      { q: "What collectible plush line debuted from Ty Inc. in 1993 with its original nine animals?", a: "Beanie Babies." },
      { q: "What iconic baseball quote from 1993's The Sandlot begins 'You're killing me...'?", a: "'You're killing me, Smalls'" },
      { q: "Which legendary sitcom aired its 11th and final season finale from a Boston bar in May 1993?", a: "Cheers." },
      { q: "What martial arts superhero kids' show premiered on Fox Kids in August 1993?", a: "Mighty Morphin Power Rangers." },
    ],
  },
  1994: {
    song: "The Sign",
    movie: "Forrest Gump",
    gas: "$1.11",
    ticket: "$4.18",
    stamp: "$0.29",
    tvShow: "Friends & ER",
    craze: "Pogs, Slammers & PlayStation (Japan)",
    slang: "As If / Whatever",
    movies: ["Pulp Fiction", "Dumb and Dumber", "Speed"],
    snacks: ["Pop-Tarts Crunch", "Snapple", "Lunchables"],
    trivia: [
      { q: "In the 1994 thriller Speed, how fast must the city bus stay above so the bomb does not arm?", a: "50 miles per hour." },
      { q: "Which sitcom about six New Yorkers hanging out at Central Perk premiered in September 1994?", a: "Friends." },
      { q: "What Swedish pop quartet topped the 1994 Billboard Year-End Hot 100 with 'The Sign'?", a: "Ace of Base." },
      { q: "What online bookstore was founded in a Bellevue, Washington garage in July 1994?", a: "Amazon." },
      { q: "What animated Disney musical featuring 'Circle of Life' roared into theaters in June 1994?", a: "The Lion King." },
    ],
  },
  1995: {
    song: "Gangsta's Paradise",
    movie: "Toy Story",
    gas: "$1.15",
    ticket: "$4.35",
    stamp: "$0.32",
    tvShow: "Seinfeld",
    craze: "Windows 95 & Sony PlayStation (US)",
    slang: "Talk to the Hand / Phat",
    movies: ["Toy Story", "Tommy Boy", "Jumanji"],
    snacks: ["String Thing", "Fruitopia", "Combos"],
    trivia: [
      { q: "Which 1995 Pixar release was the first fully computer-animated feature film in cinema history?", a: "Toy Story." },
      { q: "What Rolling Stones song was licensed by Microsoft to launch Windows 95 in August 1995?", a: "'Start Me Up'." },
      { q: "What online auction site launched as AuctionWeb over Labor Day weekend in 1995?", a: "eBay." },
      { q: "Which gray 32-bit CD game console debuted in North America in September 1995 for $299?", a: "The original Sony PlayStation." },
      { q: "Which 1995 Beverly Hills teen comedy popularized the phrase 'As if'?", a: "Clueless." },
    ],
  },
  1996: {
    song: "Macarena",
    movie: "Independence Day",
    gas: "$1.23",
    ticket: "$4.42",
    stamp: "$0.32",
    tvShow: "3rd Rock from the Sun",
    craze: "Nintendo 64 & Tickle Me Elmo",
    slang: "Show Me the Money / Chill Pill",
    movies: ["Independence Day", "Happy Gilmore", "Scream"],
    snacks: ["Squeezit", "Clearly Canadian", "Cheez-Its"],
    trivia: [
      { q: "Which 64-bit game console launched in North America in September 1996 with Super Mario 64?", a: "The Nintendo 64 (N64)." },
      { q: "What plush Sesame Street toy caused holiday store sellouts across the US in late 1996?", a: "Tickle Me Elmo." },
      { q: "What 1996 sci-fi blockbuster featured massive alien ships hovering over major cities on July 4th?", a: "Independence Day." },
      { q: "Which Spanish duo sparked a worldwide dance craze in 1996 with the Bayside Boys mix of 'Macarena'?", a: "Los del Rio." },
      { q: "Which city hosted the 1996 Centennial Summer Olympic Games?", a: "Atlanta, Georgia." },
    ],
  },
  1997: {
    song: "MMMBop",
    movie: "Titanic",
    gas: "$1.23",
    ticket: "$4.59",
    stamp: "$0.32",
    tvShow: "Buffy the Vampire Slayer",
    craze: "Tamagotchi & GoldenEye 007",
    slang: "Bling / My Bad",
    movies: ["Men in Black", "Titanic", "Good Will Hunting"],
    snacks: ["Wonder Ball", "Surge", "Ring Pops"],
    trivia: [
      { q: "What keychain digital pet from Bandai kept 1997 classrooms beeping during math class?", a: "Tamagotchi." },
      { q: "Which 1997 N64 first-person shooter became the gold standard for four-player split-screen nights?", a: "GoldenEye 007." },
      { q: "What DVD-by-mail company was founded in Scotts Valley, California in August 1997?", a: "Netflix." },
      { q: "Which December 1997 James Cameron epic became the first movie to cross $1 billion worldwide?", a: "Titanic." },
      { q: "Which band of three brothers from Tulsa, Oklahoma hit #1 in 1997 with 'MMMBop'?", a: "Hanson." },
    ],
  },
  1998: {
    song: "Too Close",
    movie: "Saving Private Ryan",
    gas: "$1.06",
    ticket: "$4.69",
    stamp: "$0.32",
    tvShow: "That '70s Show",
    craze: "Furby, iMac G3 & Pokemon Red/Blue",
    slang: "Trippin' / Whack",
    movies: ["The Truman Show", "Armageddon", "The Big Lebowski"],
    snacks: ["French Toast Crunch", "Mistic", "Push Pops"],
    trivia: [
      { q: "What owl-like electronic talking toy became the hottest holiday gift of 1998?", a: "Furby." },
      { q: "What translucent Bondi Blue desktop computer helped revive Apple in 1998?", a: "The iMac G3." },
      { q: "Which search engine was officially incorporated in a Menlo Park garage in September 1998?", a: "Google." },
      { q: "What two Game Boy RPG cartridges launched Pokemon fever in North America in September 1998?", a: "Pokemon Red and Pokemon Blue." },
      { q: "Who won the 1998 MLB home run race with 70 homers, beating Roger Maris's single-season record?", a: "Mark McGwire." },
    ],
  },
  1999: {
    song: "Smooth",
    movie: "The Matrix",
    gas: "$1.17",
    ticket: "$5.08",
    stamp: "$0.33",
    tvShow: "SpongeBob SquarePants",
    craze: "Sega Dreamcast, Napster & Y2K Prep",
    slang: "Y2K / Wassup",
    movies: ["The Matrix", "Office Space", "The Sixth Sense"],
    snacks: ["Oreo O's", "Mountain Dew", "Cosmic Brownies"],
    trivia: [
      { q: "In the 1999 cult comedy Office Space, what color is Milton's prized Swingline stapler?", a: "Red." },
      { q: "What Sega video game console launched on 9/9/99 with a built-in dial-up modem?", a: "The Sega Dreamcast." },
      { q: "Which animated yellow sea sponge debuted on Nickelodeon in May 1999?", a: "SpongeBob SquarePants." },
      { q: "In 1999's The Matrix, which color pill does Neo swallow to see how deep the rabbit hole goes?", a: "The red pill." },
      { q: "What feared two-digit calendar rollover bug had people stockpiling bottled water before midnight?", a: "The Y2K Bug." },
    ],
  },
};

// =========================================================================
// 3. SUITE 102: FIRST NATIONAL INFLATION BANK (2-WAY 199X <-> 2026 + PNG)
// =========================================================================
const infForm = document.getElementById("inflation-form");
const infYearSel = document.getElementById("inf-year");
const infSalary = document.getElementById("inf-salary");
const infRent = document.getElementById("inf-rent");
const infGas = document.getElementById("inf-gas");
const infPizza = document.getElementById("inf-pizza");
const infMovie = document.getElementById("inf-movie");
const receiptLines = document.getElementById("receipt-lines");
const receiptSubtitle = document.getElementById("receipt-subtitle");
const btnDownloadReceipt = document.getElementById("btn-download-receipt");
const btnBankSubmit = document.getElementById("btn-bank-submit");
const bankModeTabs = document.querySelectorAll(".bank-dir-tab");

const DEFAULTS_2026 = { salary: 75000, rent: 1850, gas: 3.45, pizza: 22.00, movie: 14.50 };
let bankMode = "forward"; // "forward" (199X -> 2026) | "reverse" (2026 -> 199X)

const userTouchedBank = {
  forward: { salary: false, rent: false, gas: false, pizza: false, movie: false },
  reverse: { salary: false, rent: false, gas: false, pizza: false, movie: false },
};

const savedBankInputs = {
  forward: {
    salary: String(CPI_DATA[1995].salary),
    rent: String(CPI_DATA[1995].rent),
    gas: CPI_DATA[1995].gas.toFixed(2),
    pizza: CPI_DATA[1995].pizza.toFixed(2),
    movie: CPI_DATA[1995].movie.toFixed(2),
  },
  reverse: {
    salary: String(DEFAULTS_2026.salary),
    rent: String(DEFAULTS_2026.rent),
    gas: DEFAULTS_2026.gas.toFixed(2),
    pizza: DEFAULTS_2026.pizza.toFixed(2),
    movie: DEFAULTS_2026.movie.toFixed(2),
  },
};

function getBankState() {
  const year = Number(infYearSel.value) || 1995;
  const info = CPI_DATA[year] || CPI_DATA[1995];
  const salary = Number(infSalary.value) || 0;
  const rent = Number(infRent.value) || 0;
  const gas = Number(infGas.value) || 0;
  const pizza = Number(infPizza.value) || 0;
  const movie = Number(infMovie.value) || 0;
  return { mode: bankMode, year, mult: info.mult, info, salary, rent, gas, pizza, movie };
}

function getReverseVerdict(year, salary, mult, info) {
  const equivSalary = Math.round(salary / mult);
  const salStr = Math.round(salary).toLocaleString();
  const eqSalStr = equivSalary.toLocaleString();
  if (equivSalary >= info.salary * 1.65) {
    return `Your $${salStr} today felt like $${eqSalStr} in ${year}: you'd be renting a 2BR for $${info.rent}/mo, buying full-price CDs, and keeping a fresh roll of arcade quarters`;
  }
  if (equivSalary >= info.salary * 0.85) {
    return `Your $${salStr} today felt like $${eqSalStr} in ${year}: you'd be renting a 2BR for $${info.rent}/mo and paying cash for VHS rentals`;
  }
  return `Your $${salStr} today felt like $${eqSalStr} in ${year}: with $${info.rent}/mo rent and $${info.gas.toFixed(2)}/gal gas, your dollar still stretched way further at Sunrise Plaza`;
}

function syncBankLabels(year, mode) {
  const yearLabelEl = document.getElementById("lbl-inf-year");
  if (mode === "reverse") {
    if (yearLabelEl) yearLabelEl.textContent = "Compare Against Historical Year (1990 to 1999)";
    document.getElementById("lbl-inf-salary").textContent = "2026 Annual Salary ($)";
    document.getElementById("lbl-inf-rent").textContent = "2026 Monthly Rent ($)";
    document.getElementById("lbl-inf-gas").textContent = "2026 Gallon of Gas ($)";
    document.getElementById("lbl-inf-pizza").textContent = "2026 Large Pizza ($)";
    document.getElementById("lbl-inf-movie").textContent = "2026 Movie Ticket ($)";
    if (btnBankSubmit) btnBankSubmit.textContent = `Update ${year} Receipt`;
    btnDownloadReceipt.textContent = `Download 2026 to ${year} Receipt (PNG)`;
  } else {
    if (yearLabelEl) yearLabelEl.textContent = "Select Historical Year (1990 to 1999)";
    document.getElementById("lbl-inf-salary").textContent = `${year} Annual Salary ($)`;
    document.getElementById("lbl-inf-rent").textContent = `${year} Monthly Rent ($)`;
    document.getElementById("lbl-inf-gas").textContent = `${year} Gallon of Gas ($)`;
    document.getElementById("lbl-inf-pizza").textContent = `${year} Large Pizza ($)`;
    document.getElementById("lbl-inf-movie").textContent = `${year} Movie Ticket ($)`;
    if (btnBankSubmit) btnBankSubmit.textContent = "Update 2026 Receipt";
    btnDownloadReceipt.textContent = `Download ${year} to 2026 Receipt (PNG)`;
  }
}

function setBankMode(nextMode) {
  const normalized = nextMode === "reverse" ? "reverse" : "forward";
  if (normalized === bankMode) return;

  // Save current mode inputs before swapping
  savedBankInputs[bankMode] = {
    salary: infSalary.value,
    rent: infRent.value,
    gas: infGas.value,
    pizza: infPizza.value,
    movie: infMovie.value,
  };

  bankMode = normalized;
  bankModeTabs.forEach((tab) => {
    const isActive = tab.dataset.bankMode === bankMode;
    tab.classList.toggle("active", isActive);
    tab.setAttribute("aria-selected", String(isActive));
  });

  // Restore saved inputs for the chosen direction
  const targetVals = savedBankInputs[bankMode];
  infSalary.value = targetVals.salary;
  infRent.value = targetVals.rent;
  infGas.value = targetVals.gas;
  infPizza.value = targetVals.pizza;
  infMovie.value = targetVals.movie;

  renderInflation();
}

function renderInflation() {
  const { mode, year, mult, info, salary, rent, gas, pizza, movie } = getBankState();
  const pctUp = Math.round((mult - 1) * 100);
  syncBankLabels(year, mode);

  if (mode === "reverse") {
    receiptSubtitle.textContent = `2026 -> ${year} PAYCHECK TIME-TRAVEL (/${mult.toFixed(2)}x CPI)`;
    const rows = [
      [`2026 Salary ($${Math.round(salary).toLocaleString()})`, `$${Math.round(salary / mult).toLocaleString()}/yr`],
      [`2026 Monthly Rent ($${Math.round(rent).toLocaleString()})`, `$${Math.round(rent / mult).toLocaleString()}/mo`],
      [`2026 Gas ($${gas.toFixed(2)}/gal)`, `$${(gas / mult).toFixed(2)}/gal`],
      [`2026 Large Pizza ($${pizza.toFixed(2)})`, `$${(pizza / mult).toFixed(2)}`],
      [`2026 Movie Ticket ($${movie.toFixed(2)})`, `$${(movie / mult).toFixed(2)}`],
    ];
    const verdict = getReverseVerdict(year, salary, mult, info);

    receiptLines.innerHTML =
      rows.map(([k, v]) => `<div class="receipt-row"><span>${k}</span><strong>${v}</strong></div>`).join("") +
      `<div class="receipt-divider"></div>` +
      `<div class="receipt-row receipt-row-total"><span>$100 in 2026 felt like in ${year}:</span><strong>$${(100 / mult).toFixed(2)}</strong></div>` +
      `<div class="receipt-verdict"><span class="receipt-verdict-lbl">${year} LIFESTYLE VERDICT</span><p>${verdict}</p></div>`;
  } else {
    receiptSubtitle.textContent = `${year} -> 2026 PURCHASING POWER (${mult.toFixed(2)}x CPI / +${pctUp}%)`;
    const rows = [
      [`${year} Salary ($${Math.round(salary).toLocaleString()})`, `$${Math.round(salary * mult).toLocaleString()}/yr`],
      [`${year} Monthly Rent ($${Math.round(rent).toLocaleString()})`, `$${Math.round(rent * mult).toLocaleString()}/mo`],
      [`${year} Gas ($${gas.toFixed(2)}/gal)`, `$${(gas * mult).toFixed(2)}/gal`],
      [`${year} Large Pizza ($${pizza.toFixed(2)})`, `$${(pizza * mult).toFixed(2)}`],
      [`${year} Movie Ticket ($${movie.toFixed(2)})`, `$${(movie * mult).toFixed(2)}`],
    ];

    receiptLines.innerHTML =
      rows.map(([k, v]) => `<div class="receipt-row"><span>${k}</span><strong>${v}</strong></div>`).join("") +
      `<div class="receipt-divider"></div>` +
      `<div class="receipt-row receipt-row-total"><span>$100 in ${year} takes in 2026:</span><strong>$${(100 * mult).toFixed(2)}</strong></div>`;
  }
}

bankModeTabs.forEach((tab) => {
  tab.addEventListener("click", () => setBankMode(tab.dataset.bankMode));
});

infYearSel.addEventListener("change", () => {
  const year = Number(infYearSel.value) || 1995;
  const defs = CPI_DATA[year] || CPI_DATA[1995];
  if (!userTouchedBank.forward.salary) savedBankInputs.forward.salary = String(defs.salary);
  if (!userTouchedBank.forward.rent) savedBankInputs.forward.rent = String(defs.rent);
  if (!userTouchedBank.forward.gas) savedBankInputs.forward.gas = defs.gas.toFixed(2);
  if (!userTouchedBank.forward.pizza) savedBankInputs.forward.pizza = defs.pizza.toFixed(2);
  if (!userTouchedBank.forward.movie) savedBankInputs.forward.movie = defs.movie.toFixed(2);

  if (bankMode === "forward") {
    infSalary.value = savedBankInputs.forward.salary;
    infRent.value = savedBankInputs.forward.rent;
    infGas.value = savedBankInputs.forward.gas;
    infPizza.value = savedBankInputs.forward.pizza;
    infMovie.value = savedBankInputs.forward.movie;
  }
  renderInflation();
});

[
  [infSalary, "salary"],
  [infRent, "rent"],
  [infGas, "gas"],
  [infPizza, "pizza"],
  [infMovie, "movie"],
].forEach(([el, key]) => {
  el.addEventListener("input", () => {
    userTouchedBank[bankMode][key] = true;
    savedBankInputs[bankMode][key] = el.value;
    renderInflation();
  });
});

infForm.addEventListener("submit", (e) => {
  e.preventDefault();
  renderInflation();
});

function downloadInflationReceipt() {
  const { mode, year, mult, info, salary, rent, gas, pizza, movie } = getBankState();
  const isReverse = mode === "reverse";
  const pctUp = Math.round((mult - 1) * 100);

  const canvas = document.createElement("canvas");
  canvas.width = 680;
  canvas.height = isReverse ? 1040 : 920;
  const ctx = canvas.getContext("2d");

  // 1994 Emerald-Marble & Brass Backdrop
  ctx.fillStyle = "#0f3a2c";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Paper Receipt Body with Serrated Top & Bottom Edges
  const rx = 44;
  const rw = canvas.width - 88;
  const topY = 38;
  const botY = canvas.height - 38;
  const tooth = 16;

  ctx.save();
  ctx.shadowColor = "rgba(0, 0, 0, 0.35)";
  ctx.shadowBlur = 22;
  ctx.shadowOffsetY = 8;
  ctx.fillStyle = "#fffdf6";
  ctx.beginPath();
  ctx.moveTo(rx, topY + 10);
  for (let x = rx; x < rx + rw; x += tooth) {
    ctx.lineTo(x + tooth / 2, topY);
    ctx.lineTo(Math.min(x + tooth, rx + rw), topY + 10);
  }
  ctx.lineTo(rx + rw, botY - 10);
  for (let x = rx + rw; x > rx; x -= tooth) {
    ctx.lineTo(x - tooth / 2, botY);
    ctx.lineTo(Math.max(x - tooth, rx), botY - 10);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Header
  ctx.fillStyle = "#0f3a2c";
  ctx.textAlign = "center";
  ctx.font = "900 28px Consolas, 'Courier New', monospace";
  ctx.fillText("FIRST NATIONAL INFLATION BANK", canvas.width / 2, 108);

  ctx.fillStyle = "#2c2a26";
  ctx.font = "bold 16px Consolas, 'Courier New', monospace";
  ctx.fillText("SUNRISE PLAZA MALL  |  SUITE 102  |  EST. 1994", canvas.width / 2, 138);

  ctx.fillStyle = "#8c2438";
  ctx.font = "bold 18px Consolas, 'Courier New', monospace";
  ctx.fillText(
    isReverse ? `2026 -> ${year} PAYCHECK TIME-TRAVEL RECEIPT` : `${year} -> 2026 REALITY RECEIPT`,
    canvas.width / 2,
    174
  );

  // Dashed Rule Helper
  const drawDash = (y) => {
    ctx.save();
    ctx.strokeStyle = "#4d473d";
    ctx.lineWidth = 2;
    ctx.setLineDash([7, 6]);
    ctx.beginPath();
    ctx.moveTo(78, y);
    ctx.lineTo(canvas.width - 78, y);
    ctx.stroke();
    ctx.restore();
  };

  drawDash(196);

  // Meta Row
  ctx.fillStyle = "#22201d";
  ctx.font = "bold 16px Consolas, 'Courier New', monospace";
  ctx.textAlign = "left";
  ctx.fillText(isReverse ? `TARGET YEAR: ${year}` : `BASE YEAR: ${year}`, 82, 228);
  ctx.textAlign = "right";
  ctx.fillText(
    isReverse ? `CPI DIVISOR: /${mult.toFixed(2)}x` : `US CPI FACTOR: ${mult.toFixed(2)}x (+${pctUp}%)`,
    canvas.width - 82,
    228
  );

  drawDash(248);

  // Table Headers
  ctx.fillStyle = "#5f5a50";
  ctx.font = "bold 15px Consolas, 'Courier New', monospace";
  ctx.textAlign = "left";
  ctx.fillText("ITEM", 82, 282);
  ctx.textAlign = "right";
  ctx.fillText(isReverse ? "2026 PRICE" : `${year} PRICE`, 418, 282);
  ctx.fillText(isReverse ? `${year} EQUIV.` : "2026 EQUIV.", canvas.width - 82, 282);

  drawDash(298);

  const items = isReverse
    ? [
        ["ANNUAL SALARY", `$${Math.round(salary).toLocaleString()}`, `$${Math.round(salary / mult).toLocaleString()}`],
        ["MONTHLY RENT", `$${Math.round(rent).toLocaleString()}`, `$${Math.round(rent / mult).toLocaleString()}`],
        ["GALLON OF GAS", `$${gas.toFixed(2)}`, `$${(gas / mult).toFixed(2)}`],
        ["LARGE PIZZA", `$${pizza.toFixed(2)}`, `$${(pizza / mult).toFixed(2)}`],
        ["MOVIE TICKET", `$${movie.toFixed(2)}`, `$${(movie / mult).toFixed(2)}`],
      ]
    : [
        ["ANNUAL SALARY", `$${Math.round(salary).toLocaleString()}`, `$${Math.round(salary * mult).toLocaleString()}`],
        ["MONTHLY RENT", `$${Math.round(rent).toLocaleString()}`, `$${Math.round(rent * mult).toLocaleString()}`],
        ["GALLON OF GAS", `$${gas.toFixed(2)}`, `$${(gas * mult).toFixed(2)}`],
        ["LARGE PIZZA", `$${pizza.toFixed(2)}`, `$${(pizza * mult).toFixed(2)}`],
        ["MOVIE TICKET", `$${movie.toFixed(2)}`, `$${(movie * mult).toFixed(2)}`],
      ];

  let y = 342;
  items.forEach(([label, colA, colB]) => {
    ctx.fillStyle = "#22201d";
    ctx.font = "bold 19px Consolas, 'Courier New', monospace";
    ctx.textAlign = "left";
    ctx.fillText(label, 82, y);

    ctx.fillStyle = "#5f5a50";
    ctx.font = "19px Consolas, 'Courier New', monospace";
    ctx.textAlign = "right";
    ctx.fillText(colA, 418, y);

    ctx.fillStyle = "#0f3a2c";
    ctx.font = "900 20px Consolas, 'Courier New', monospace";
    ctx.fillText(colB, canvas.width - 82, y);
    y += 52;
  });

  drawDash(y - 10);

  // Summary Box
  const sumY = y + 12;
  ctx.fillStyle = "#eef6f1";
  ctx.fillRect(78, sumY, canvas.width - 156, 86);
  ctx.strokeStyle = "#0f3a2c";
  ctx.lineWidth = 2.5;
  ctx.strokeRect(78, sumY, canvas.width - 156, 86);

  ctx.fillStyle = "#8c2438";
  ctx.textAlign = "center";
  ctx.font = "bold 17px Consolas, 'Courier New', monospace";
  ctx.fillText(
    isReverse ? "$100.00 OF 2026 PAYCHECK" : `$100.00 OF ${year} PURCHASING POWER`,
    canvas.width / 2,
    sumY + 34
  );
  ctx.fillStyle = "#0f3a2c";
  ctx.font = "900 30px Consolas, 'Courier New', monospace";
  ctx.fillText(
    isReverse ? `FELT LIKE $${(100 / mult).toFixed(2)} IN ${year}` : `EQUALS $${(100 * mult).toFixed(2)} IN 2026`,
    canvas.width / 2,
    sumY + 70
  );

  let footY = sumY + 126;

  // Optional 199X Lifestyle Verdict Box in Reverse Mode
  if (isReverse) {
    const verdictBoxY = sumY + 102;
    const verdictText = getReverseVerdict(year, salary, mult, info);
    ctx.fillStyle = "#fcf8ec";
    ctx.fillRect(78, verdictBoxY, canvas.width - 156, 102);
    ctx.strokeStyle = "#c8a24b";
    ctx.lineWidth = 2;
    ctx.strokeRect(78, verdictBoxY, canvas.width - 156, 102);

    ctx.fillStyle = "#8c5a08";
    ctx.textAlign = "center";
    ctx.font = "900 14px Consolas, 'Courier New', monospace";
    ctx.fillText(`${year} LIFESTYLE VERDICT`, canvas.width / 2, verdictBoxY + 24);

    ctx.fillStyle = "#1e293b";
    ctx.font = "bold 14.5px Consolas, 'Courier New', monospace";
    wrapCanvasText(ctx, verdictText, canvas.width / 2, verdictBoxY + 48, canvas.width - 196, 20, "center");
    footY = verdictBoxY + 132;
  }

  // Stamp & Cross-Sell Footnote
  ctx.fillStyle = "#22201d";
  ctx.textAlign = "center";
  ctx.font = "bold 15px Consolas, 'Courier New', monospace";
  ctx.fillText("TELLER #04: APPROVED  |  KEEP THIS RECEIPT", canvas.width / 2, footY);
  ctx.fillStyle = "#5f5a50";
  ctx.font = "14px Consolas, 'Courier New', monospace";
  ctx.fillText("Kids Money Smarts: FlannelFinanceClub.com ($29)", canvas.width / 2, footY + 28);
  ctx.fillText("Gaines Financial Suite ($49/mo): suite.gainescapitalbooks.com", canvas.width / 2, footY + 52);

  // Retro Receipt Barcode
  const barY = footY + 76;
  const pattern = [3, 1, 2, 1, 4, 2, 1, 3, 1, 2, 3, 1, 1, 4, 2, 1, 2, 3, 1, 2, 1, 3, 2, 1, 4, 1, 2, 2, 1, 3, 2, 1, 2, 3, 1, 4];
  let bx = 178;
  ctx.fillStyle = "#1a1816";
  pattern.forEach((w, idx) => {
    if (idx % 2 === 0) {
      ctx.fillRect(bx, barY, w * 3.5, 44);
    }
    bx += w * 4.4;
  });

  ctx.fillStyle = "#5f5a50";
  ctx.font = "13px Consolas, 'Courier New', monospace";
  ctx.fillText(`0 19940 ${year}0 20265  |  LAZYENT.COM`, canvas.width / 2, barY + 64);

  const link = document.createElement("a");
  link.download = isReverse
    ? `inflation-receipt-2026-to-${year}.png`
    : `inflation-receipt-${year}-to-2026.png`;
  link.href = canvas.toDataURL("image/png");
  link.click();
  trackLazyEvent("bank_receipt_download", { year, mode: isReverse ? "reverse" : "forward" });
}

btnDownloadReceipt.addEventListener("click", downloadInflationReceipt);
renderInflation();

// =========================================================================
// 4. SUITE 103: 199X HOUSE PARTY DESK (5 CLICK-TO-REVEAL TRIVIA + PRINT)
// =========================================================================
const partyYearsEl = document.getElementById("party-years");
const partyOutputEl = document.getElementById("party-output");
const btnPrintParty = document.getElementById("btn-print-party");

function renderPartyYear(yr) {
  const d = YEARS_90S[yr];
  partyYearsEl.querySelectorAll(".year-btn").forEach((b) => {
    b.classList.toggle("active", Number(b.dataset.year) === yr);
  });

  const spotifyUrl = `https://open.spotify.com/search/${encodeURIComponent(`top hits ${yr}`)}`;
  const triviaHtml = d.trivia
    .map(
      (item, idx) => `
      <div class="trivia-item">
        <div class="trivia-q"><span class="trivia-num">Q${idx + 1}</span>${item.q}</div>
        <button type="button" class="trivia-toggle" data-trivia-idx="${idx}" aria-expanded="false">Reveal Answer</button>
        <div class="trivia-answer hidden" id="trivia-ans-${idx}">Answer: ${item.a}</div>
      </div>
    `
    )
    .join("");

  partyOutputEl.innerHTML = `
    <div class="party-grid">
      <div class="party-card party-card-magenta">
        <div class="cassette-label-strip"><span>SIDE A &bull; MIXTAPE</span><span>90 MIN</span></div>
        <div class="party-card-body">
          <h3>${yr} SOUNDTRACK</h3>
          <p>Top Track: <strong>${d.song}</strong></p>
          <p>TV Hit: <strong>${d.tvShow}</strong></p>
          <a class="btn-outline btn-sm no-print" href="${spotifyUrl}" target="_blank" rel="noopener">Open ${yr} Hits on Spotify &rarr;</a>
        </div>
      </div>
      <div class="party-card party-card-teal">
        <div class="cassette-label-strip"><span>SIDE B &bull; VHS STACK</span><span>HI-FI</span></div>
        <div class="party-card-body">
          <h3>3 VHS MOVIES</h3>
          <ul>${d.movies.map((m) => `<li>${m}</li>`).join("")}</ul>
        </div>
      </div>
      <div class="party-card party-card-amber">
        <div class="cassette-label-strip"><span>CONCESSION &bull; SNACKS</span><span>FRESH</span></div>
        <div class="party-card-body">
          <h3>90s SNACK TABLE</h3>
          <ul>${d.snacks
            .map(
              (s) =>
                `<li><a class="party-snack-link" href="${amzUrl(s + " 90s snack")}" target="_blank" rel="noopener">${s}</a></li>`
            )
            .join("")}</ul>
        </div>
      </div>
      <div class="party-card party-card-violet">
        <div class="cassette-label-strip"><span>PARTY FLYER &bull; RULES</span><span>${yr}</span></div>
        <div class="party-card-body">
          <h3>${yr} HOUSE RULES &amp; FACTS</h3>
          <ul>
            <li>Avg gas price in ${yr}: <strong>${d.gas}/gal</strong></li>
            <li>Avg movie ticket: <strong>${d.ticket}</strong></li>
            <li>#1 Box Office hit: <strong>${d.movie}</strong></li>
            <li>Rule: Phones in a basket for 60 minutes.</li>
          </ul>
        </div>
      </div>
    </div>

    <div class="party-trivia-section">
      <div class="party-trivia-head">
        <h3>${yr} HOUSE PARTY TRIVIA (5 CLICK-TO-REVEAL Q&amp;As)</h3>
        <button type="button" class="btn-outline btn-sm no-print" id="btn-toggle-all-trivia">Reveal All Answers</button>
      </div>
      <div class="trivia-list">
        ${triviaHtml}
      </div>
    </div>
  `;

  partyOutputEl.querySelectorAll(".trivia-toggle").forEach((btn) => {
    btn.addEventListener("click", () => {
      const idx = btn.dataset.triviaIdx;
      const ans = document.getElementById(`trivia-ans-${idx}`);
      if (!ans) return;
      const isHidden = ans.classList.toggle("hidden");
      btn.textContent = isHidden ? "Reveal Answer" : "Hide Answer";
      btn.setAttribute("aria-expanded", String(!isHidden));
    });
  });

  const btnAll = document.getElementById("btn-toggle-all-trivia");
  if (btnAll) {
    let allShown = false;
    btnAll.addEventListener("click", () => {
      allShown = !allShown;
      partyOutputEl.querySelectorAll(".trivia-answer").forEach((ans) => {
        ans.classList.toggle("hidden", !allShown);
      });
      partyOutputEl.querySelectorAll(".trivia-toggle").forEach((btn) => {
        btn.textContent = allShown ? "Hide Answer" : "Reveal Answer";
        btn.setAttribute("aria-expanded", String(allShown));
      });
      btnAll.textContent = allShown ? "Hide All Answers" : "Reveal All Answers";
    });
  }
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

if (btnPrintParty) {
  btnPrintParty.addEventListener("click", () => {
    window.print();
  });
}

// Suite 103 Live Group Trivia 1-field waitlist capture
(function initTriviaWaitlist() {
  const TRIVIA_WAITLIST_KEY = "lazy_trivia_waitlist_v1";
  const form = document.getElementById("trivia-waitlist-form");
  const emailInput = document.getElementById("trivia-waitlist-email");
  const feedbackEl = document.getElementById("trivia-waitlist-feedback");
  const confirmedEl = document.getElementById("trivia-waitlist-confirmed");
  if (!form || !emailInput || !confirmedEl) return;

  try {
    const saved = localStorage.getItem(TRIVIA_WAITLIST_KEY);
    if (saved) {
      form.classList.add("hidden");
      confirmedEl.textContent = `You are on the Live Group Trivia launch list (${saved}).`;
      confirmedEl.classList.remove("hidden");
    }
  } catch (_) {}

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const email = (emailInput.value || "").trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      if (feedbackEl) feedbackEl.textContent = "Please enter a valid email address.";
      emailInput.focus();
      return;
    }
    if (feedbackEl) feedbackEl.textContent = "";
    try {
      localStorage.setItem(TRIVIA_WAITLIST_KEY, email);
    } catch (_) {}
    trackLazyEvent("trivia_waitlist_signup", { suite: "party" });
    form.classList.add("hidden");
    confirmedEl.textContent = `You are on the Live Group Trivia launch list (${email}).`;
    confirmedEl.classList.remove("hidden");
  });
})();

// =========================================================================
// 5. SUITE 104: THE TIME-CAPSULE KIOSK (1970-1999 + MONTH BROADSHEET CANVAS)
// =========================================================================
window.LAZY_POSTER_CHECKOUT_URL = window.LAZY_POSTER_CHECKOUT_URL || "";

const KIOSK_UNLOCK_KEY = "lazy_poster_unlocked";
const KIOSK_DRAFT_KEY = "lazy_poster_draft_v1";

const KIOSK_YEARS_70S_80S = {
  1970: {
    movie: "Love Story",
    song: "Bridge Over Troubled Water",
    gas: "$0.36",
    ticket: "$1.55",
    stamp: "$0.06",
    rent: 150,
    cpiMult: 8.33,
    tvShow: "Marcus Welby, M.D. & Flip Wilson",
    craze: "8-Track Tapes & Bell-Bottom Denim",
    slang: "Groovy / Far Out",
    headline: "Apollo 13 Returns Safely & First Earth Day Launches",
    movies: ["Love Story", "Airport", "Patton"],
    snacks: ["Tang", "Jiffy Pop", "Fritos"],
  },
  1971: {
    movie: "Fiddler on the Roof",
    song: "Joy to the World",
    gas: "$0.36",
    ticket: "$1.65",
    stamp: "$0.08",
    rent: 155,
    cpiMult: 7.98,
    tvShow: "All in the Family",
    craze: "Pocket Calculators & Lava Lamps",
    slang: "Can You Dig It? / Solid",
    headline: "Walt Disney World Opens & Intel Ships First Microprocessor",
    movies: ["Fiddler on the Roof", "The French Connection", "Willy Wonka"],
    snacks: ["Hostess Twinkies", "Tab Cola", "Pringles"],
  },
  1972: {
    movie: "The Godfather",
    song: "The First Time Ever I Saw Your Face",
    gas: "$0.36",
    ticket: "$1.70",
    stamp: "$0.08",
    rent: 165,
    cpiMult: 7.73,
    tvShow: "Sanford and Son & M*A*S*H",
    craze: "Atari Pong Arcade & Magnavox Odyssey",
    slang: "Right On / Dy-no-mite",
    headline: "Atari Launches Pong & Apollo 17 Walks on the Moon",
    movies: ["The Godfather", "The Poseidon Adventure", "Deliverance"],
    snacks: ["Pop-Tarts", "Space Food Sticks", "Cracker Jack"],
  },
  1973: {
    movie: "The Exorcist",
    song: "Tie a Yellow Ribbon Round the Ole Oak Tree",
    gas: "$0.39",
    ticket: "$1.77",
    stamp: "$0.08",
    rent: 175,
    cpiMult: 7.28,
    tvShow: "The Waltons & Kojak",
    craze: "Platform Shoes & Blacklight Posters",
    slang: "Keep on Truckin' / Boogie",
    headline: "Secretariat Wins Triple Crown & First Mobile Call Placed",
    movies: ["The Exorcist", "The Sting", "American Graffiti"],
    snacks: ["Pop Rocks", "RC Cola", "Ring Dings"],
  },
  1974: {
    movie: "Blazing Saddles",
    song: "The Way We Were",
    gas: "$0.53",
    ticket: "$1.89",
    stamp: "$0.10",
    rent: 185,
    cpiMult: 6.55,
    tvShow: "Happy Days & Little House on the Prairie",
    craze: "CB Radios, Mood Jewelry & Streaking",
    slang: "Sit on It / Catch You on the Flip Side",
    headline: "First UPC Barcode Scanned & Hank Aaron Hits Home Run #715",
    movies: ["Blazing Saddles", "The Towering Inferno", "Young Frankenstein"],
    snacks: ["Kool-Aid", "Marathon Bar", "Hamburger Helper"],
  },
  1975: {
    movie: "Jaws",
    song: "Love Will Keep Us Together",
    gas: "$0.57",
    ticket: "$2.05",
    stamp: "$0.10",
    rent: 195,
    cpiMult: 6.00,
    tvShow: "Saturday Night Live & The Jeffersons",
    craze: "Pet Rocks, Mood Rings & Betamax",
    slang: "Psych / What's Happenin'",
    headline: "Jaws Invents the Summer Blockbuster & Microsoft Forms",
    movies: ["Jaws", "One Flew Over the Cuckoo's Nest", "Dog Day Afternoon"],
    snacks: ["Pop Rocks", "Fun Dip", "Shasta Soda"],
  },
  1976: {
    movie: "Rocky",
    song: "Silly Love Songs",
    gas: "$0.59",
    ticket: "$2.13",
    stamp: "$0.13",
    rent: 210,
    cpiMult: 5.68,
    tvShow: "Happy Days & Charlie's Angels",
    craze: "Apple I Computer & CB Radio Craze",
    slang: "10-4 Good Buddy / Far Out",
    headline: "America Celebrates the U.S. Bicentennial Coast to Coast",
    movies: ["Rocky", "All the President's Men", "A Star Is Born"],
    snacks: ["Bubble Yum", "RC Cola", "Hostess Ding Dongs"],
  },
  1977: {
    movie: "Star Wars",
    song: "Tonight's the Night",
    gas: "$0.62",
    ticket: "$2.23",
    stamp: "$0.13",
    rent: 225,
    cpiMult: 5.33,
    tvShow: "Laverne & Shirley & Three's Company",
    craze: "Atari 2600, Apple II & Disco Fever",
    slang: "May the Force Be With You / Funky",
    headline: "Star Wars Packs Theaters & Voyager Space Probes Launch",
    movies: ["Star Wars", "Smokey and the Bandit", "Saturday Night Fever"],
    snacks: ["Reese's Pieces", "Tab Cola", "Hubba Bubba"],
  },
  1978: {
    movie: "Grease",
    song: "Shadow Dancing",
    gas: "$0.63",
    ticket: "$2.34",
    stamp: "$0.15",
    rent: 240,
    cpiMult: 4.96,
    tvShow: "Mork & Mindy & Dallas",
    craze: "Space Invaders Arcade & Roller Disco",
    slang: "Nanu Nanu / Chill Out",
    headline: "Space Invaders Hits Arcades & Garfield Debuts in Print",
    movies: ["Grease", "Superman", "Animal House"],
    snacks: ["Starburst", "Fresca", "Keebler Elfwich"],
  },
  1979: {
    movie: "Kramer vs. Kramer",
    song: "My Sharona",
    gas: "$0.86",
    ticket: "$2.51",
    stamp: "$0.15",
    rent: 260,
    cpiMult: 4.45,
    tvShow: "The Dukes of Hazzard & WKRP in Cincinnati",
    craze: "Sony Walkman TPS-L2 & Trivial Pursuit",
    slang: "Disco Inferno / Awesome",
    headline: "Sony Debuts the Walkman & ESPN Launches on Cable TV",
    movies: ["Kramer vs. Kramer", "Alien", "Rocky II"],
    snacks: ["Hubba Bubba", "Mello Yello", "Swiss Cake Rolls"],
  },
  1980: {
    movie: "The Empire Strikes Back",
    song: "Call Me",
    gas: "$1.19",
    ticket: "$2.69",
    stamp: "$0.15",
    rent: 285,
    cpiMult: 3.92,
    tvShow: "Dallas & Magnum, P.I.",
    craze: "Rubik's Cube & Pac-Man Arcade Mania",
    slang: "Totally / Gag Me",
    headline: "Miracle on Ice Stuns Lake Placid & Pac-Man Invades Malls",
    movies: ["The Empire Strikes Back", "Airplane", "9 to 5"],
    snacks: ["Jell-O Pudding Pops", "7UP", "Combos"],
  },
  1981: {
    movie: "Raiders of the Lost Ark",
    song: "Bette Davis Eyes",
    gas: "$1.31",
    ticket: "$2.78",
    stamp: "$0.20",
    rent: 305,
    cpiMult: 3.55,
    tvShow: "Dynasty & Hill Street Blues",
    craze: "MTV Debut, Donkey Kong & IBM PC",
    slang: "Rad / Tubular",
    headline: "MTV Airs First Music Video & Space Shuttle Columbia Flies",
    movies: ["Raiders of the Lost Ark", "Stripes", "On Golden Pond"],
    snacks: ["Fruit Roll-Ups", "New York Seltzer", "Doritos"],
  },
  1982: {
    movie: "E.T. the Extra-Terrestrial",
    song: "Physical",
    gas: "$1.22",
    ticket: "$2.94",
    stamp: "$0.20",
    rent: 325,
    cpiMult: 3.35,
    tvShow: "Cheers & Family Ties",
    craze: "Commodore 64, Audio CDs & Thriller LP",
    slang: "Gnarly / Grody",
    headline: "E.T. Shatters Box Office & First Compact Discs Ship",
    movies: ["E.T. the Extra-Terrestrial", "Tootsie", "Fast Times at Ridgemont High"],
    snacks: ["Reese's Pieces", "Diet Coke", "Big League Chew"],
  },
  1983: {
    movie: "Return of the Jedi",
    song: "Every Breath You Take",
    gas: "$1.16",
    ticket: "$3.15",
    stamp: "$0.20",
    rent: 345,
    cpiMult: 3.24,
    tvShow: "The A-Team & Cheers",
    craze: "Cabbage Patch Kids & Breakdancing",
    slang: "Where's the Beef? / Fresh",
    headline: "Cabbage Patch Mania Sweeps Malls & Handheld Cell Approved",
    movies: ["Return of the Jedi", "Flashdance", "WarGames"],
    snacks: ["McNuggets", "Hi-C Fruit Punch", "Nerds Candy"],
  },
  1984: {
    movie: "Beverly Hills Cop",
    song: "When Doves Cry",
    gas: "$1.13",
    ticket: "$3.36",
    stamp: "$0.20",
    rent: 365,
    cpiMult: 3.11,
    tvShow: "The Cosby Show & Miami Vice",
    craze: "Apple Macintosh, Transformers & Swatch",
    slang: "Bogus / Psych",
    headline: "Apple Unveils the Macintosh & Los Angeles Hosts Olympics",
    movies: ["Beverly Hills Cop", "Ghostbusters", "The Karate Kid"],
    snacks: ["Cherry Coke", "Skittles", "Fruit Corners"],
  },
  1985: {
    movie: "Back to the Future",
    song: "Careless Whisper",
    gas: "$1.12",
    ticket: "$3.55",
    stamp: "$0.22",
    rent: 385,
    cpiMult: 3.00,
    tvShow: "The Golden Girls & MacGyver",
    craze: "Nintendo NES Launch & Air Jordan 1",
    slang: "Wicked / Choice",
    headline: "Nintendo NES Arrives in U.S. & Back to the Future Rules",
    movies: ["Back to the Future", "The Breakfast Club", "The Goonies"],
    snacks: ["New Coke (Briefly)", "Push-Up Pops", "Cool Ranch Doritos"],
  },
  1986: {
    movie: "Top Gun",
    song: "That's What Friends Are For",
    gas: "$0.86",
    ticket: "$3.71",
    stamp: "$0.22",
    rent: 405,
    cpiMult: 2.95,
    tvShow: "ALF & Designing Women",
    craze: "Laser Tag, VHS Rentals & Boomboxes",
    slang: "Chill Pill / Bodacious",
    headline: "Top Gun Rockets to #1 & Halley's Comet Returns to Sky",
    movies: ["Top Gun", "Ferris Bueller's Day Off", "Stand by Me"],
    snacks: ["Cool Ranch Doritos", "Jolt Cola", "Pop-Tarts"],
  },
  1987: {
    movie: "Three Men and a Baby",
    song: "Walk Like an Egyptian",
    gas: "$0.90",
    ticket: "$3.91",
    stamp: "$0.22",
    rent: 420,
    cpiMult: 2.84,
    tvShow: "Full House & Star Trek: TNG",
    craze: "Legend of Zelda (NES) & Acid-Wash Denim",
    slang: "Cowabunga / No Duh",
    headline: "Simpsons Shorts Air on TV & Zelda Captivates Gamers",
    movies: ["Three Men and a Baby", "The Princess Bride", "Lethal Weapon"],
    snacks: ["Squeezit", "Capri Sun", "Bagel Bites"],
  },
  1988: {
    movie: "Rain Man",
    song: "Faith",
    gas: "$0.90",
    ticket: "$4.11",
    stamp: "$0.25",
    rent: 435,
    cpiMult: 2.73,
    tvShow: "Roseanne & The Wonder Years",
    craze: "Super Mario Bros. 2 & Slap Bracelets",
    slang: "Righteous / Word",
    headline: "Compact Discs Outsell Vinyl & Mario Mania Hits Peak",
    movies: ["Rain Man", "Die Hard", "Who Framed Roger Rabbit"],
    snacks: ["AirHeads", "Hi-C Ecto Cooler", "Teddy Grahams"],
  },
  1989: {
    movie: "Batman",
    song: "Look Away",
    gas: "$1.00",
    ticket: "$3.99",
    stamp: "$0.25",
    rent: 450,
    cpiMult: 2.61,
    tvShow: "Seinfeld & Saved by the Bell",
    craze: "Nintendo Game Boy & Sega Genesis",
    slang: "Most Excellent / Def",
    headline: "Berlin Wall Falls & Nintendo Launches the Game Boy",
    movies: ["Batman", "Indiana Jones and the Last Crusade", "Field of Dreams"],
    snacks: ["Fruit Wrinkles", "Snapple", "Hot Pockets"],
  },
};

const ERA_HEADLINES_90S = {
  1990: "Hubble Telescope Launches & Home Alone Sweeps Box Office",
  1991: "Super Nintendo Arrives & Grunge Takes Over FM Radio",
  1992: "Dream Team Rules Barcelona & Mall of America Opens",
  1993: "Jurassic Park Roars Into Theaters & Beanie Babies Debut",
  1994: "Sunrise Plaza Opens, Friends Premieres & Lion King Rules",
  1995: "Windows 95 Ships, Toy Story Debuts & PlayStation Arrives",
  1996: "Nintendo 64 Drops, Macarena Fever & Atlanta Summer Games",
  1997: "Titanic Sails to $1B & Tamagotchis Beep in Every Backpack",
  1998: "Apple Unveils iMac G3, Furby Mania & Pokemon Hits U.S.",
  1999: "The Matrix Bends Cinema & America Preps for Y2K Midnight",
};

const KIOSK_YEARS = {};
Object.keys(KIOSK_YEARS_70S_80S).forEach((y) => {
  KIOSK_YEARS[y] = KIOSK_YEARS_70S_80S[y];
});
Object.keys(YEARS_90S).forEach((y) => {
  const cpi = CPI_DATA[y] || CPI_DATA[1994];
  KIOSK_YEARS[y] = {
    ...YEARS_90S[y],
    rent: cpi.rent,
    cpiMult: cpi.mult,
    headline: ERA_HEADLINES_90S[y] || "Sunrise Plaza Mall Special Edition",
  };
});

const KIOSK_MONTHS = {
  January: {
    num: "01",
    season: "WINTER ISSUE",
    stone: "Garnet",
    note: "Mid-winter snow days, fresh wall calendars, frosted windshields, and prime Saturday morning cartoon weather.",
  },
  February: {
    num: "02",
    season: "LATE-WINTER ISSUE",
    stone: "Amethyst",
    note: "Paper classroom valentines, fuzzy rabbit-ear reception on big game Sundays, and extra quarters in the coat pocket.",
  },
  March: {
    num: "03",
    season: "EARLY-SPRING ISSUE",
    stone: "Aquamarine",
    note: "Spring thaw on the blacktop, tournament brackets sketched on notebook paper, and longer daylight for driveway hoops.",
  },
  April: {
    num: "04",
    season: "SPRING ISSUE",
    stone: "Diamond",
    note: "Spring showers tapping on mall skylights, baseball Opening Day on AM radio, and fresh grass on the sandlot diamond.",
  },
  May: {
    num: "05",
    season: "LATE-SPRING ISSUE",
    stone: "Emerald",
    note: "Car windows rolled down by hand crank, countdowns to the final school bell, and Friday night drive-in double features.",
  },
  June: {
    num: "06",
    season: "SUMMER KICKOFF",
    stone: "Pearl",
    note: "Screen doors slamming, fireflies at dusk, poolside boomboxes, and blockbuster ticket lines wrapping around the theater.",
  },
  July: {
    num: "07",
    season: "HIGH-SUMMER ISSUE",
    stone: "Ruby",
    note: "Sparklers in the cul-de-sac, ice cream truck chimes down the block, and sun-warmed tapes rattling on the dashboard.",
  },
  August: {
    num: "08",
    season: "LATE-SUMMER ISSUE",
    stone: "Peridot",
    note: "Dog-day heat waves, late-night meteor showers, fresh spiral notebooks, and one last afternoon run to the mall arcade.",
  },
  September: {
    num: "09",
    season: "AUTUMN KICKOFF",
    stone: "Sapphire",
    note: "Crisp football Fridays, favorite flannel pulled from the closet, brand-new fall TV premieres, and yellow bus mornings.",
  },
  October: {
    num: "10",
    season: "HARVEST ISSUE",
    stone: "Opal",
    note: "Porch pumpkins glowing at dusk, World Series innings crackling on the radio, autumn leaves, and classic monster marathons.",
  },
  November: {
    num: "11",
    season: "LATE-AUTUMN ISSUE",
    stone: "Topaz",
    note: "Parade balloons floating across living-room TVs, crisp jacket weather, and holiday wishbooks dog-eared on the coffee table.",
  },
  December: {
    num: "12",
    season: "HOLIDAY ISSUE",
    stone: "Turquoise",
    note: "Tinsel gleaming over Center Court fountains, snowy mall parking lots, warm holiday lights, and year-end radio countdowns.",
  },
};

const kioskYearSel = document.getElementById("kiosk-year");
const kioskMonthSel = document.getElementById("kiosk-month");
const kioskNameInput = document.getElementById("kiosk-name");
const kioskOccSel = document.getElementById("kiosk-occasion");
const kioskDedicationInput = document.getElementById("kiosk-dedication");
const kioskPriceCallout = document.getElementById("kiosk-price-callout");
const kioskPriceTag = document.getElementById("kiosk-price-tag");
const kioskPriceTitle = document.getElementById("kiosk-price-title");
const kioskPriceSub = document.getElementById("kiosk-price-sub");
const kioskPreviewStatus = document.getElementById("kiosk-preview-status");
const kioskStageLed = document.getElementById("kiosk-stage-led");
const kioskGateNote = document.getElementById("kiosk-gate-note");
const btnKioskDownload = document.getElementById("btn-kiosk-download");

// Populate 1970-1999 grouped by decade
[
  { label: "1970s (1970-1979)", start: 1970, end: 1979 },
  { label: "1980s (1980-1989)", start: 1980, end: 1989 },
  { label: "1990s (1990-1999)", start: 1990, end: 1999 },
].forEach((group) => {
  const optGroup = document.createElement("optgroup");
  optGroup.label = group.label;
  for (let y = group.start; y <= group.end; y++) {
    const opt = document.createElement("option");
    opt.value = String(y);
    opt.textContent = String(y);
    if (y === 1976) opt.selected = true;
    optGroup.appendChild(opt);
  }
  kioskYearSel.appendChild(optGroup);
});

function isKioskPosterUnlocked() {
  try {
    return localStorage.getItem(KIOSK_UNLOCK_KEY) === "1";
  } catch (_) {
    return false;
  }
}

function saveKioskDraft() {
  try {
    const draft = {
      name: kioskNameInput.value,
      year: kioskYearSel.value,
      month: kioskMonthSel ? kioskMonthSel.value : "",
      occ: kioskOccSel.value,
      dedication: kioskDedicationInput.value,
    };
    localStorage.setItem(KIOSK_DRAFT_KEY, JSON.stringify(draft));
  } catch (_) {}
}

function restoreKioskDraft() {
  try {
    const raw = localStorage.getItem(KIOSK_DRAFT_KEY);
    if (!raw) return;
    const draft = JSON.parse(raw);
    if (draft && typeof draft === "object") {
      if (typeof draft.name === "string" && draft.name.trim()) kioskNameInput.value = draft.name;
      if (draft.year && KIOSK_YEARS[draft.year]) kioskYearSel.value = String(draft.year);
      if (kioskMonthSel && typeof draft.month === "string" && (!draft.month || KIOSK_MONTHS[draft.month])) {
        kioskMonthSel.value = draft.month;
      }
      if (draft.occ) kioskOccSel.value = draft.occ;
      if (typeof draft.dedication === "string") kioskDedicationInput.value = draft.dedication;
    }
  } catch (_) {}
}

function checkKioskUnlockParams() {
  try {
    const params = new URLSearchParams(window.location.search);
    const paidPoster = params.get("paid") === "poster" && Boolean(params.get("sid"));
    const seasonPass = params.get("pass") === "season2026";
    if (paidPoster || seasonPass) {
      localStorage.setItem(KIOSK_UNLOCK_KEY, "1");
    }
    if (paidPoster) {
      restoreKioskDraft();
      openStore("kiosk");
    }
  } catch (_) {}
}

function syncKioskUnlockUI() {
  const unlocked = isKioskPosterUnlocked();
  const hasCheckoutUrl = Boolean(String(window.LAZY_POSTER_CHECKOUT_URL || "").trim());

  if (kioskPriceCallout) kioskPriceCallout.classList.toggle("is-unlocked", unlocked);
  if (kioskStageLed) kioskStageLed.classList.toggle("is-unlocked", unlocked);

  if (unlocked) {
    if (kioskPriceTag) kioskPriceTag.textContent = "PAID";
    if (kioskPriceTitle) kioskPriceTitle.textContent = "High-Res Poster Pass Unlocked";
    if (kioskPriceSub) kioskPriceSub.textContent = "Watermark removed. Download unlimited 2700x3480 print-ready PNG posters below.";
    if (kioskPreviewStatus) kioskPreviewStatus.textContent = "UNLOCKED PRESS EDITION * WATERMARK-FREE 2700x3480 READY";
    if (btnKioskDownload) btnKioskDownload.textContent = "Download High-Res Poster (2700x3480 PNG)";
    if (kioskGateNote) kioskGateNote.textContent = "Your high-res print license is active on this browser. Zero watermark on download.";
  } else {
    if (kioskPriceTag) kioskPriceTag.textContent = "$15";
    if (kioskPriceTitle) kioskPriceTitle.textContent = "$15 Instant High-Res Download";
    if (kioskPriceSub) kioskPriceSub.textContent = "One-time unlock * Full 2700x3480 print-ready PNG with zero watermark";
    if (kioskPreviewStatus) kioskPreviewStatus.textContent = "LIVE PRESS PREVIEW * WATERMARKED PROOF";
    if (btnKioskDownload) {
      btnKioskDownload.textContent = hasCheckoutUrl
        ? "Unlock & Download High-Res Poster ($15)"
        : "Download Preview Poster ($15 Instant Download)";
    }
    if (kioskGateNote) {
      kioskGateNote.textContent = hasCheckoutUrl
        ? "Free live preview with watermark. Clicking download opens secure $15 checkout and unlocks instant watermark-free PNGs."
        : "Free live preview with watermark. Instant watermark-free download unlocks right after checkout.";
    }
  }
}

function wrapCanvasText(ctx, text, x, y, maxWidth, lineHeight, align = "left") {
  const words = String(text || "").trim().split(/\s+/);
  let line = "";
  let curY = y;
  ctx.textAlign = align;
  for (let i = 0; i < words.length; i++) {
    const testLine = line ? `${line} ${words[i]}` : words[i];
    if (ctx.measureText(testLine).width > maxWidth && line) {
      ctx.fillText(line, x, curY);
      line = words[i];
      curY += lineHeight;
    } else {
      line = testLine;
    }
  }
  if (line) {
    ctx.fillText(line, x, curY);
    curY += lineHeight;
  }
  return curY;
}

function drawFittedCanvasText(ctx, text, x, y, maxWidth, startSize, minSize, fontSpecPrefix) {
  let size = startSize;
  ctx.font = `${fontSpecPrefix} ${size}px Georgia, 'Times New Roman', serif`;
  while (ctx.measureText(text).width > maxWidth && size > minSize) {
    size -= 2;
    ctx.font = `${fontSpecPrefix} ${size}px Georgia, 'Times New Roman', serif`;
  }
  ctx.fillText(text, x, y);
  return size;
}

function drawPreviewWatermark(ctx, W, H) {
  ctx.save();
  ctx.translate(W / 2, H / 2);
  ctx.rotate((-31 * Math.PI) / 180);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  const bands = [-340, 0, 340];
  bands.forEach((offsetY, idx) => {
    ctx.fillStyle = "rgba(255, 250, 240, 0.24)";
    ctx.font = "900 50px 'Segoe UI', Arial, sans-serif";
    ctx.fillText("SUNRISE PLAZA PREVIEW", 2, offsetY + 2);

    ctx.fillStyle = "rgba(29, 26, 22, 0.135)";
    ctx.fillText("SUNRISE PLAZA PREVIEW", 0, offsetY);

    if (idx === 1) {
      ctx.fillStyle = "rgba(124, 32, 51, 0.17)";
      ctx.font = "bold 19px Consolas, 'Courier New', monospace";
      ctx.fillText("SUITE 104 PROOF  *  $15 UNLOCKS CLEAN 2700x3480 PRINT", 0, offsetY + 42);
    }
  });
  ctx.restore();
}

function renderKioskPoster() {
  syncKioskUnlockUI();

  const canvas = document.getElementById("kiosk-canvas");
  if (!canvas) return;
  if (canvas.width !== 2700 || canvas.height !== 3480) {
    canvas.width = 2700;
    canvas.height = 3480;
  }
  const ctx = canvas.getContext("2d");
  const name = (kioskNameInput.value || "YOUR NAME").trim().toUpperCase();
  const yr = Number(kioskYearSel.value) || 1976;
  const month = kioskMonthSel ? kioskMonthSel.value : "";
  const monthUpper = month ? month.toUpperCase() : "";
  const mInfo = month ? KIOSK_MONTHS[month] : null;
  const occ = kioskOccSel.value || "BORN IN";
  const dedication = (kioskDedicationInput.value || "").trim();
  const d = KIOSK_YEARS[yr] || KIOSK_YEARS[1976];
  const unlocked = isKioskPosterUnlocked();

  const decadeNum = Math.floor(yr / 10) * 10;
  const earPrice = yr < 1980 ? "15 CENTS" : yr < 1990 ? "25 CENTS" : "50 CENTS";
  const filmListLabel = yr < 1980 ? "THEATER MARQUEE PICKS:" : yr < 1990 ? "VIDEO & MARQUEE PICKS:" : "FRIDAY NIGHT VHS PICKS:";
  const decadeName = decadeNum === 1970 ? "SEVENTIES" : decadeNum === 1980 ? "EIGHTIES" : "NINETIES";
  const decadeSummary =
    decadeNum === 1970
      ? "Back then, vinyl records spun on wooden consoles, rotary phones rang in the hallway, and Friday nights belonged to the drive-in."
      : decadeNum === 1980
      ? "Back then, mixtapes needed a pencil, mall arcades ate quarters, and Friday nights belonged to the glowing neon concourse."
      : "Back then, malls had fountains, VHS tapes needed rewinding, and Friday nights belonged to Sunrise Plaza.";
  const decadeArchiveNote =
    decadeNum === 1970
      ? `From wood-paneled station wagons and AM dashboard radios to vinyl LPs and drive-in marquees, ${yr} was pure analog gold.`
      : decadeNum === 1980
      ? `From glowing mall arcades and hand-labeled mixtapes to neon windbreakers and VHS rentals, ${yr} defined a generation.`
      : `From Friday night video store aisles and dial-up modems to flannel shirts and Center Court fountains, ${yr} was unforgettable.`;

  const W = 900;
  const H = 1160;
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.scale(3, 3);

  // Vintage Newsprint Paper Background + Subtle Edge Vignette
  const bgGrad = ctx.createRadialGradient(W / 2, H / 2, 120, W / 2, H / 2, 760);
  bgGrad.addColorStop(0, "#f8f1e1");
  bgGrad.addColorStop(1, "#e5d7bb");
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, W, H);

  // Outer Broadsheet Double Borders
  ctx.strokeStyle = "#1d1a16";
  ctx.lineWidth = 8;
  ctx.strokeRect(26, 26, W - 52, H - 52);
  ctx.lineWidth = 2;
  ctx.strokeRect(38, 38, W - 76, H - 76);

  // Masthead Ear Boxes (Left & Right)
  ctx.strokeStyle = "#1d1a16";
  ctx.lineWidth = 1.8;
  ctx.strokeRect(56, 54, 140, 62);
  ctx.strokeRect(W - 196, 54, 140, 62);

  ctx.fillStyle = "#1d1a16";
  ctx.textAlign = "center";
  ctx.font = "bold 13px Georgia, serif";
  ctx.fillText(`VOL. ${yr - 1900}  *  NO. ${mInfo ? mInfo.num : "104"}`, 126, 78);
  ctx.font = "italic 12px Georgia, serif";
  ctx.fillText("Sunrise Plaza Mall", 126, 100);

  ctx.font = "bold 13px Georgia, serif";
  ctx.fillText(`PRICE: ${earPrice}`, W - 126, 78);
  ctx.font = "italic 12px Georgia, serif";
  ctx.fillText(mInfo ? mInfo.season : "Collector's Issue", W - 126, 100);

  // Classic Broadsheet Masthead Title
  ctx.fillStyle = "#181512";
  ctx.font = "900 36px Georgia, 'Times New Roman', serif";
  ctx.fillText("THE SUNRISE PLAZA", W / 2, 84);
  ctx.font = "900 27px Georgia, 'Times New Roman', serif";
  ctx.fillText("CHRONICLE", W / 2, 114);

  // Dateline Bar
  ctx.fillStyle = "#1d1a16";
  ctx.fillRect(56, 128, W - 112, 4);
  ctx.fillRect(56, 160, W - 112, 2);
  const datelineText = mInfo
    ? `ESTABLISHED 1994   |   ${monthUpper} ${yr} EDITION   |   SPECIAL FRONT-PAGE ISSUE`
    : `ESTABLISHED 1994   |   YEAR IN REVIEW: ${yr}   |   SPECIAL FRONT-PAGE EDITION`;
  ctx.textAlign = "center";
  drawFittedCanvasText(ctx, datelineText, W / 2, 150, W - 124, 13.5, 11, "bold");

  // Era Headline Wire Ribbon
  ctx.fillStyle = "#ece0c6";
  ctx.fillRect(56, 168, W - 112, 28);
  ctx.strokeStyle = "#8a7652";
  ctx.lineWidth = 1.2;
  ctx.strokeRect(56, 168, W - 112, 28);
  ctx.fillStyle = "#5c1a28";
  ctx.textAlign = "center";
  drawFittedCanvasText(ctx, `ERA HEADLINE: ${d.headline.toUpperCase()}`, W / 2, 187, W - 132, 13, 10, "bold");

  // Main Occasion Banner Headline (supports Month + Year)
  const bannerHeadline = mInfo ? `${occ} ${monthUpper} ${yr}` : `${occ} ${yr}`;
  ctx.fillStyle = "#181512";
  ctx.textAlign = "center";
  drawFittedCanvasText(ctx, bannerHeadline, W / 2, 252, W - 120, 60, 32, "900");

  // Featured Name Ribbon
  ctx.fillStyle = "#8c2438";
  ctx.fillRect(76, 268, W - 152, 68);
  ctx.strokeStyle = "#1d1a16";
  ctx.lineWidth = 2;
  ctx.strokeRect(76, 268, W - 152, 68);
  ctx.strokeStyle = "#e3c16d";
  ctx.lineWidth = 1;
  ctx.strokeRect(81, 273, W - 162, 58);

  ctx.fillStyle = "#fffaf0";
  ctx.textAlign = "center";
  drawFittedCanvasText(ctx, name, W / 2, 318, W - 196, 48, 24, "900");

  // Custom Dedication Deck
  let colsTopY = 360;
  if (dedication) {
    ctx.fillStyle = "#2d2822";
    ctx.font = "italic 19px Georgia, serif";
    const endY = wrapCanvasText(ctx, `"${dedication}"`, W / 2, 364, W - 156, 24, "center");
    colsTopY = Math.max(396, endY + 6);
  }

  // Horizontal Rule Above 2-Column Broadsheet Body
  ctx.fillStyle = "#1d1a16";
  ctx.fillRect(56, colsTopY, W - 112, 3);
  const bodyTop = colsTopY + 20;
  const bodyBottom = H - 94;

  // Vertical Center Column Divider
  ctx.fillRect(W / 2 - 1, bodyTop - 8, 2, bodyBottom - bodyTop + 8);

  // ---------------- LEFT COLUMN (x: 66 to 426) ----------------
  const leftX = 66;
  const leftW = 360;
  let ly = bodyTop + 14;

  // Section 1: Box Office & Radio
  ctx.fillStyle = "#184e3c";
  ctx.fillRect(leftX, ly - 21, leftW, 30);
  ctx.fillStyle = "#fffaf0";
  ctx.textAlign = "left";
  ctx.font = "bold 16px Georgia, serif";
  ctx.fillText(`BOX OFFICE & RADIO IN ${yr}`, leftX + 12, ly);
  ly += 31;

  ctx.fillStyle = "#181512";
  ctx.font = "bold 15px Georgia, serif";
  ctx.fillText("#1 BOX OFFICE HIT:", leftX, ly);
  ly += 21;
  ctx.font = "19px Georgia, serif";
  ly = wrapCanvasText(ctx, d.movie, leftX, ly, leftW, 23, "left") + 8;

  ctx.font = "bold 15px Georgia, serif";
  ctx.fillText("#1 RADIO TRACK:", leftX, ly);
  ly += 21;
  ctx.font = "19px Georgia, serif";
  ly = wrapCanvasText(ctx, d.song, leftX, ly, leftW, 23, "left") + 8;

  ctx.font = "bold 15px Georgia, serif";
  ctx.fillText(filmListLabel, leftX, ly);
  ly += 21;
  ctx.font = "16.5px Georgia, serif";
  d.movies.forEach((m) => {
    ly = wrapCanvasText(ctx, `*  ${m}`, leftX + 6, ly, leftW - 6, 21, "left") + 2;
  });

  // Rule between left column boxes
  ly += 8;
  ctx.fillStyle = "#1d1a16";
  ctx.fillRect(leftX, ly, leftW, 2);
  ly += 30;

  // Section 2: Cost of Living Ledger
  ctx.fillStyle = "#244573";
  ctx.fillRect(leftX, ly - 21, leftW, 30);
  ctx.fillStyle = "#fffaf0";
  ctx.textAlign = "left";
  ctx.font = "bold 16px Georgia, serif";
  ctx.fillText(`COST OF LIVING LEDGER (${yr})`, leftX + 12, ly);
  ly += 34;

  const ledger = [
    ["Gallon of Regular Gas", d.gas],
    ["Average Movie Ticket", d.ticket],
    ["First-Class Mail Stamp", d.stamp],
    ["Typical Monthly Rent", `$${d.rent}/mo`],
    ["2026 Inflation Factor", `${d.cpiMult.toFixed(2)}x`],
  ];

  ledger.forEach(([k, v]) => {
    ctx.fillStyle = "#22201d";
    ctx.font = "16px Georgia, serif";
    ctx.textAlign = "left";
    ctx.fillText(k, leftX, ly);
    ctx.font = "bold 17px Georgia, serif";
    ctx.textAlign = "right";
    ctx.fillText(v, leftX + leftW, ly);
    ctx.strokeStyle = "#bfb194";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(leftX, ly + 7);
    ctx.lineTo(leftX + leftW, ly + 7);
    ctx.stroke();
    ly += 31;
  });

  // Archival Press Stamp Box at Bottom of Left Column (when vertical space permits)
  const sealTop = Math.max(ly + 8, bodyBottom - 74);
  if (sealTop + 62 <= bodyBottom) {
    ctx.fillStyle = "#efe5cf";
    ctx.fillRect(leftX, sealTop, leftW, 62);
    ctx.strokeStyle = "#7a6744";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(leftX, sealTop, leftW, 62);
    ctx.strokeStyle = "#bfb194";
    ctx.lineWidth = 1;
    ctx.strokeRect(leftX + 4, sealTop + 4, leftW - 8, 54);

    ctx.fillStyle = "#184e3c";
    ctx.textAlign = "center";
    ctx.font = "bold 12px Consolas, 'Courier New', monospace";
    ctx.fillText(
      `CERTIFIED ${decadeNum}s ARCHIVE  *  NO. ${yr}-${mInfo ? mInfo.num : "00"}`,
      leftX + leftW / 2,
      sealTop + 26
    );
    ctx.fillStyle = "#473d30";
    ctx.font = "italic 13px Georgia, serif";
    ctx.fillText("Verified Historical Edition * Sunrise Plaza Press", leftX + leftW / 2, sealTop + 46);
  }

  // ---------------- RIGHT COLUMN (x: 474 to 834) ----------------
  const rightX = 474;
  const rightW = 360;
  let ry = bodyTop + 14;

  // Section 1: Culture Snapshot
  ctx.fillStyle = "#8c2438";
  ctx.fillRect(rightX, ry - 21, rightW, 30);
  ctx.fillStyle = "#fffaf0";
  ctx.textAlign = "left";
  ctx.font = "bold 16px Georgia, serif";
  ctx.fillText(`${yr} CULTURE SNAPSHOT`, rightX + 12, ry);
  ry += 31;

  const snapshot = [
    ["MUST-SEE TV:", d.tvShow],
    ["TOP FAD & TECH:", d.craze],
    ["SLANG WATCH:", d.slang],
    ["SNACK TABLE:", d.snacks.join(", ")],
  ];

  snapshot.forEach(([heading, val]) => {
    ctx.fillStyle = "#181512";
    ctx.font = "bold 14.5px Georgia, serif";
    ctx.textAlign = "left";
    ctx.fillText(heading, rightX, ry);
    ry += 19;
    ctx.fillStyle = "#2c2822";
    ctx.font = "16.5px Georgia, serif";
    ry = wrapCanvasText(ctx, val, rightX, ry, rightW, 21, "left") + 8;
  });

  // Rule
  ctx.fillStyle = "#1d1a16";
  ctx.fillRect(rightX, ry, rightW, 2);
  ry += 26;

  // Section 2: Special Broadsheet Dispatch Story
  ctx.fillStyle = "#181512";
  ctx.textAlign = "left";
  ctx.font = "bold 18px Georgia, serif";
  ctx.fillText("SPECIAL FRONT-PAGE DISPATCH", rightX, ry);
  ry += 24;

  const dateText = mInfo ? `${month} ${yr}` : String(yr);
  const occPhraseMap = {
    "BORN IN": `arrived on the scene in ${dateText}`,
    "CLASS OF": `walked across the stage with the legendary Class of ${dateText}`,
    "SURVIVED": `made it through ${dateText} with style and zero Wi-Fi`,
    "MARRIED IN": `tied the knot in ${dateText} while radio spun "${d.song}"`,
  };
  const occPhrase = occPhraseMap[occ] || `made front-page news in ${dateText}`;

  // Classic Broadsheet Drop Cap Box
  ctx.fillStyle = "#184e3c";
  ctx.fillRect(rightX, ry - 6, 40, 44);
  ctx.fillStyle = "#fffaf0";
  ctx.textAlign = "center";
  ctx.font = "900 30px Georgia, serif";
  ctx.fillText("I", rightX + 20, ry + 26);

  ctx.fillStyle = "#22201d";
  ctx.font = "15.5px Georgia, serif";
  const leadIntro = mInfo
    ? `n ${month} ${yr}, when gas ran ${d.gas} a gallon and fans packed theaters for ${d.movie},`
    : `n a year when gas ran ${d.gas} a gallon and fans packed theaters for ${d.movie},`;
  const nextY = wrapCanvasText(ctx, leadIntro, rightX + 48, ry + 11, rightW - 48, 21, "left");
  const lead2 = `${name} ${occPhrase}. ${decadeSummary}`;
  const afterDispatchY = wrapCanvasText(ctx, lead2, rightX, Math.max(nextY + 2, ry + 48), rightW, 21, "left");

  // Section 3: Vintage Birth-Month Almanac Card (when a Month is selected) or Decade Note
  const boxY = Math.max(afterDispatchY + 10, bodyBottom - 104);
  const availH = bodyBottom - boxY - 6;
  if (availH >= 74) {
    ctx.fillStyle = mInfo ? "#fbf3df" : "#efe5cf";
    ctx.fillRect(rightX, boxY, rightW, availH);
    ctx.strokeStyle = mInfo ? "#8c2438" : "#7a6744";
    ctx.lineWidth = 1.6;
    ctx.strokeRect(rightX, boxY, rightW, availH);

    // Top mini header strip inside almanac box
    ctx.fillStyle = mInfo ? "#8c2438" : "#244573";
    ctx.fillRect(rightX, boxY, rightW, 22);
    ctx.fillStyle = "#fffaf0";
    ctx.textAlign = "left";
    ctx.font = "bold 11.5px Consolas, 'Courier New', monospace";
    if (mInfo) {
      ctx.fillText(
        `${monthUpper} ALMANAC  *  BIRTHSTONE: ${mInfo.stone.toUpperCase()}`,
        rightX + 10,
        boxY + 15
      );
      ctx.fillStyle = "#2b2218";
      ctx.font = "italic 14px Georgia, serif";
      wrapCanvasText(ctx, mInfo.note, rightX + 10, boxY + 41, rightW - 20, 18.5, "left");
    } else {
      ctx.fillText(`THE ${decadeName} ARCHIVE  *  FULL YEAR EDITION`, rightX + 10, boxY + 15);
      ctx.fillStyle = "#2b2218";
      ctx.font = "italic 14px Georgia, serif";
      wrapCanvasText(ctx, decadeArchiveNote, rightX + 10, boxY + 41, rightW - 20, 18.5, "left");
    }
  }

  // Footer Colophon
  ctx.fillStyle = "#1d1a16";
  ctx.fillRect(56, H - 86, W - 112, 3);
  ctx.textAlign = "center";
  ctx.fillStyle = "#4d473d";
  ctx.font = "italic bold 18px Georgia, serif";
  ctx.fillText("Printed at The Time-Capsule Kiosk  |  Suite 104  |  lazyent.com", W / 2, H - 54);

  // Subtle semi-transparent diagonal preview watermark ONLY while locked
  if (!unlocked) {
    drawPreviewWatermark(ctx, W, H);
  }
  ctx.restore();
}

[kioskNameInput, kioskYearSel, kioskMonthSel, kioskOccSel, kioskDedicationInput]
  .filter(Boolean)
  .forEach((el) => {
    el.addEventListener("input", renderKioskPoster);
    el.addEventListener("change", renderKioskPoster);
  });

document.getElementById("btn-kiosk-render").addEventListener("click", renderKioskPoster);
btnKioskDownload.addEventListener("click", () => {
  renderKioskPoster();
  const checkoutUrl = String(window.LAZY_POSTER_CHECKOUT_URL || "").trim();
  if (checkoutUrl && !isKioskPosterUnlocked()) {
    trackLazyEvent("kiosk_checkout_click", { year: kioskYearSel.value });
    saveKioskDraft();
    window.location.href = checkoutUrl;
    return;
  }
  trackLazyEvent("kiosk_poster_download", { year: kioskYearSel.value });
  const canvas = document.getElementById("kiosk-canvas");
  const monthSlug = kioskMonthSel && kioskMonthSel.value ? `${kioskMonthSel.value.toLowerCase()}-` : "";
  const a = document.createElement("a");
  a.download = `time-capsule-${monthSlug}${kioskYearSel.value}.png`;
  a.href = canvas.toDataURL("image/png");
  a.click();
});

window.LAZY_KIOSK_REFRESH = renderKioskPoster;
window.addEventListener("load", () => {
  syncKioskUnlockUI();
});
checkKioskUnlockParams();
applyRouteFromHash(true);
renderKioskPoster();

// =========================================================================
// 6. SUITE 105: THE CONCOURSE SHOPS (6 GTA-STYLE STOREFRONTS x 4 ITEMS)
// =========================================================================
const PARODY_STORES = [
  {
    slug: "brokebuster",
    suite: "SUITE 105A",
    badge: "VHS & MOVIE RENTALS",
    name: "BROKE-BUSTER VIDEO",
    slogan: "MAKE IT A BROKE-BUSTER NIGHT",
    desc: "Be kind, please rewind. Classic 90s box sets, VHS decor, and Friday night movie gear.",
    items: [
      ["90s Classic Movie Blu-ray Box Sets", "dp:B08GXY57W4"],
      ["Retro VHS Tape Lamp & Shelf Decor", "retro vhs tape lamp decor"],
      ["Stovetop & Microwave Popcorn Popper", "dp:B07DJ1Q1HK"],
      ["90s Cult Classic Movie Poster Pack", "90s movie posters wall decor"],
    ],
  },
  {
    slug: "radioshackled",
    suite: "SUITE 105B",
    badge: "PARTS & AUDIO TECH",
    name: "RADIOSHACKLED",
    slogan: "YOU'VE GOT QUESTIONS, WE NEED YOUR ZIP CODE",
    desc: "We still ask for your phone number for a pack of AA batteries. Pocket handhelds, cassette decks, and desk tech.",
    items: [
      ["Retro Handheld Game Consoles", "dp:B0DDHFBJCZ"],
      ["Portable Cassette Tape Players", "dp:B012M1ZL8K"],
      ["Classic 90s Digital Wristwatches", "dp:B000GAWSDG"],
      ["Mini Tabletop Arcade Machines", "dp:B0C63SJG5R"],
    ],
  },
  {
    slug: "kbish",
    suite: "SUITE 105C",
    badge: "TOYS & BOARD GAMES",
    name: "KB-ISH TOY VAULT",
    slogan: "STACKED TO THE DROP-CEILING TILES",
    desc: "Barking mechanical dogs by the entrance, board games, keychain pets, and living-room trivia classics.",
    items: [
      ["Classic 90s Family Board Games", "dp:B07WMWNYNN"],
      ["Tamagotchi Original Digital Pets", "dp:B0D4W1HHF5"],
      ["90s Nostalgia Trivia Card Games", "90s trivia card game"],
      ["Retro 90s Water Ring Toss & Fidget Toys", "retro 90s toys nostalgia gift"],
    ],
  },
  {
    slug: "samscds",
    suite: "SUITE 105E",
    badge: "MUSIC & LISTENING BOOTHS",
    name: "SAM'S SLIGHTLY USED CDs",
    slogan: "12 DISCS FOR A PENNY (PLUS SHIPPING)",
    desc: "Plastic security cases and headphone listening stations. Vinyl reissues, CD binders, and retro boomboxes.",
    items: [
      ["90s Rock & Grunge Greatest Hits Vinyl", "90s grunge rock greatest hits vinyl record"],
      ["Portable Retro CD Boombox Player", "retro portable cd player boombox bluetooth"],
      ["Classic Zippered 90s CD Binder Case", "zippered cd storage binder case 90s"],
      ["90s Hip-Hop & R&B Classics Vinyl", "90s hip hop classics vinyl record"],
    ],
  },
  {
    slug: "hotishtopic",
    suite: "SUITE 105F",
    badge: "ALT-MALL APPAREL",
    name: "HOT-ISH TOPIC",
    slogan: "ALL ABOUT THE FLANNEL & BAND TEES",
    desc: "Dim lighting, loud guitars, wallet chains, heavyweight flannel shirts, windbreakers, and throwback gear.",
    items: [
      ["Heavyweight 90s Grunge Flannel Shirts", "mens heavyweight flannel shirt 90s grunge"],
      ["Retro 90s Colorblock Windbreaker Jacket", "90s retro colorblock windbreaker jacket"],
      ["Vintage 90s Graphic Band & Pop Culture Tees", "vintage 90s retro graphic t shirt"],
      ["90s Bucket Hats & Retro Sunglasses Pack", "90s retro bucket hat sunglasses"],
    ],
  },
  {
    slug: "foodcourt",
    suite: "SUITE 105D",
    badge: "SNACKS & SWEETS",
    name: "FOOD COURT SNACK BAR",
    slogan: "HOT PRETZELS, FROSTY WHIPS & 90s CANDY",
    desc: "Orange smoothies, giant mall pretzel vibes, and overflowing 90s candy boxes shipped straight to your door.",
    items: [
      ["90s Retro Candy Nostalgia Gift Box", "90s retro candy gift box"],
      ["Dunkaroos & Throwback Snack Variety Pack", "90s throwback snacks variety pack"],
      ["Classic 90s Novelty Ceramic Coffee Mugs", "90s nostalgia coffee mug"],
      ["Retro Soda & Root Beer Sampler Pack", "craft retro glass bottle soda variety pack"],
    ],
  },
];

document.getElementById("retail-grid").innerHTML = PARODY_STORES.map(
  (s) => `
    <article class="retail-card storefront-${s.slug}" id="shop-${s.slug}" data-shop-card="${s.slug}">
      <div class="storefront-awning" aria-hidden="true"></div>
      <div class="storefront-marquee">
        <div class="storefront-meta-row">
          <span class="retail-suite-tag">${s.suite}</span>
          <span class="storefront-dept">${s.badge}</span>
        </div>
        <h3 class="storefront-logo">${s.name}</h3>
        <span class="storefront-slogan">${s.slogan}</span>
      </div>
      <div class="storefront-window">
        <p>${s.desc}</p>
        <div class="retail-links">
          ${s.items
            .map(
              ([label, q]) =>
                `<a href="${amzUrl(q)}" target="_blank" rel="noopener" aria-label="${label} (Opens on Amazon, affiliate link)"><span class="retail-item-label">${label}</span><span class="retail-shop-pill">Shop &rarr;</span></a>`
            )
            .join("")}
        </div>
        <span class="retail-outbound-note">Opens on Amazon &bull; Affiliate link</span>
      </div>
    </article>
  `
).join("");

document.getElementById("retail-grid").addEventListener("click", (e) => {
  const link = e.target.closest("a");
  if (!link) return;
  const label = link.querySelector(".retail-item-label")?.textContent || link.textContent || "";
  trackLazyEvent("amazon_affiliate_click", { item: label.slice(0, 80), href: link.href });
});

// =========================================================================
// 7. 2 CLICKABLE 1994 WALL PAYPHONES (WEB AUDIO DIAL-TONE + DTMF + 30 GAGS)
// =========================================================================
const PAYPHONE_LINES = {
  west: {
    location: "WEST CONCOURSE WALL PAYPHONE (OUTSIDE SUITE 101)",
    title: "LINE 1: WEST WING PAYPHONE",
    gags: [
      "OPERATOR: You have a collect call from... 'MomComePickMeUpAtTimberVideo'. Press 1 to accept charges.",
      "TIMBER: Hey, you left your laminated membership card on the counter. Also, Jurassic Park is 4 days overdue. That is $8.",
      "DIAL-UP MODEM: *BEEEE-DOOOO-KSHHHHHH-BZZZZZT* ... Your little sister just picked up the kitchen extension.",
      "MOM: Be home by 10:00 PM. If I have to drive the minivan back to Sunrise Plaza, you are grounded until Easter.",
      "ARCADE KID: Dude, somebody just put their quarter up on the Tapper bezel. Get back over here before you lose next game",
      "COLLECT CALL: Will you accept a collect call from... 'WeHadABabyItsABoy'? Press 1 to accept or hang up to avoid long-distance fees.",
      "TIMBER REWIND POLICE: Friendly reminder from Suite 101: returning Speed unrewound triggers an automatic $1.00 rewind penalty.",
      "94.5 THE ROCK FM: Congratulations, you are caller #8 So close Caller #9 wins two lawn seats to Hootie & the Blowfish",
      "YOUR DAD: Why did you page me 911? If nobody is bleeding and the car is not on fire, never use 911 on my beeper again.",
      "COLUMBIA HOUSE COLLECTIONS: You ordered 12 CDs for one penny in March and still owe us 6 full-price clubs. Please hold.",
      "BLOCKBUSTER RIVAL: Hey, stop hanging out at Timber's Video Palace Okay fine, their arcade is way better, we admit it.",
      "DIAL-UP AOL VOICE: *DING* Welcome You've got mail Just kidding, you spent 14 minutes downloading one JPEG of a sports car.",
      "PRANK CALLER: Hello, do you have Prince Albert in a can? Wait, why can I hear skee-ball machines behind you?",
      "BEST FRIEND'S ANSWERING MACHINE: *BEEP* Hey, leave a message after the tone. If this is Matt, bring over GoldenEye and two extra controllers.",
      "MOM CURFEW WARNING #2: It is 9:47 PM. Your brother is already eating the last Bagel Bites. Get to the South Entrance now",
    ],
  },
  east: {
    location: "EAST CONCOURSE WALL PAYPHONE (BY FOOD COURT & BANK)",
    title: "LINE 2: EAST WING PAYPHONE",
    gags: [
      "MALL SECURITY: Attention shopper, whoever parked a teal 1992 Geo Metro by the East Entrance left their headlights on.",
      "WEATHER & TIME LINE: At the tone, the time will be 7:42 PM. Current temperature: 68 degrees and flannel-ready. *BEEP*",
      "MOVIE PHONE: Hello and welcome to Sunrise Plaza Movie Line Press 1 for Speed, press 2 for Forrest Gump, or stay on the line.",
      "FOOD COURT PAGER: Your giant cinnamon pretzel order is up Please stop feeding quarters to the Center Court fountain.",
      "PRANK CALLER: Hey, is your refrigerator running? Never mind, you are calling from a mall wall payphone in 1994. Nice try.",
      "RADIOSHACKLED CALLBACK: Hi, you bought two AAA batteries twenty minutes ago and forgot to give us your zip code and street address.",
      "MALL SECURITY ALERT: Whoever is doing kickflips down the North Escalator in Jnco jeans, please report to the Center Court bench.",
      "KISS 107.9 REQUEST LINE: You're caller #9 Wait... no, sorry, static on the line Call back after Ace of Base finishes",
      "BEEPER DISPATCH: Incoming numeric page from 555-0194: '143 823 411'. Translation: Meet me by the Orange Smoothie stand right now.",
      "FIRST NATIONAL TELLER #04: Your check for $18.42 cleared, and yes, a gallon of gas really is still $1.15 outside.",
      "FOOD COURT SBARRO COUNTER: Order #47, your pepperoni slice the size of a hubcap is getting cold under the heat lamp",
      "HOMEWORK HOTLINE: Press 1 for algebra, press 2 for state capitals, or press 3 if you forgot your textbook in your locker again.",
      "PRANK CALLER #2: Hey, is Seymour there? Last name Butts? Tell him his Tamagotchi is beeping in the Food Court.",
      "SCHOOL SNOW-DAY LINE: All buses are running on normal schedule tomorrow. Put the sled back in the garage and finish your book report.",
      "MALL CLOSING ANNOUNCEMENT: Sunrise Plaza closes in 15 minutes. Please collect your Pogs, slammers, and windbreakers before exiting.",
    ],
  },
};

let phoneAudioCtx = null;

function ensurePhoneAudio() {
  if (!phoneAudioCtx) {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (AudioCtx) phoneAudioCtx = new AudioCtx();
  }
  if (phoneAudioCtx && phoneAudioCtx.state === "suspended") {
    phoneAudioCtx.resume();
  }
  return phoneAudioCtx;
}

function playDualTone(f1, f2, startOffset, duration, vol = 0.045) {
  const ctx = ensurePhoneAudio();
  if (!ctx) return;
  const now = ctx.currentTime + startOffset;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(vol, now + 0.01);
  gain.gain.setValueAtTime(vol, now + Math.max(0.015, duration - 0.015));
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  [f1, f2].forEach((freq) => {
    const osc = ctx.createOscillator();
    osc.type = "sine";
    osc.frequency.setValueAtTime(freq, now);
    osc.connect(gain);
    osc.start(now);
    osc.stop(now + duration + 0.01);
  });
  gain.connect(ctx.destination);
}

function playPayphoneRingSequence() {
  try {
    // 1. Metallic Quarter Coin Drop
    playDualTone(2200, 3150, 0.0, 0.055, 0.04);
    // 2. Authentic North American Dial Tone (350 Hz + 440 Hz)
    playDualTone(350, 440, 0.08, 0.24, 0.04);
    // 3. Three DTMF Touch-Tone Beeps (5-5-5)
    playDualTone(770, 1336, 0.36, 0.075, 0.045);
    playDualTone(697, 1209, 0.46, 0.075, 0.045);
    playDualTone(852, 1477, 0.56, 0.09, 0.045);
  } catch (_) {}
}

function playPayphoneHangup() {
  try {
    playDualTone(480, 620, 0.0, 0.07, 0.035);
  } catch (_) {}
}

const payphoneModal = document.getElementById("payphone-modal");
const payphoneLocEl = document.getElementById("payphone-loc");
const payphoneTitleEl = document.getElementById("payphone-modal-title");
const payphoneMsgEl = document.getElementById("payphone-msg");
const btnPayphoneNext = document.getElementById("btn-payphone-next");
const btnPayphoneClose = document.getElementById("btn-payphone-close");

const payphoneIndices = { west: 0, east: 0 };
let activePayphoneWing = "west";

function openPayphoneModal(wing) {
  activePayphoneWing = wing === "east" ? "east" : "west";
  const bank = PAYPHONE_LINES[activePayphoneWing];
  const idx = payphoneIndices[activePayphoneWing] % bank.gags.length;
  payphoneIndices[activePayphoneWing] = idx + 1;

  payphoneLocEl.textContent = bank.location;
  payphoneTitleEl.textContent = `${bank.title} (CALL ${idx + 1}/${bank.gags.length})`;
  payphoneMsgEl.textContent = bank.gags[idx];
  payphoneModal.classList.remove("hidden");
  playPayphoneRingSequence();
}

function closePayphoneModal() {
  if (payphoneModal.classList.contains("hidden")) return;
  payphoneModal.classList.add("hidden");
  playPayphoneHangup();
}

function bindPayphoneElement(id, wing) {
  const el = document.getElementById(id);
  if (!el) return;
  el.addEventListener("click", () => openPayphoneModal(wing));
  el.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      openPayphoneModal(wing);
    }
  });
}

bindPayphoneElement("mall-payphone-west", "west");
bindPayphoneElement("mall-payphone-east", "east");
bindPayphoneElement("btn-legend-payphone-west", "west");
bindPayphoneElement("btn-legend-payphone-east", "east");

document.querySelectorAll("[data-guide-payphone]").forEach((btn) => {
  btn.addEventListener("click", () => openPayphoneModal(btn.dataset.guidePayphone));
});

if (btnPayphoneNext) {
  btnPayphoneNext.addEventListener("click", () => openPayphoneModal(activePayphoneWing));
}
if (btnPayphoneClose) {
  btnPayphoneClose.addEventListener("click", closePayphoneModal);
}
if (payphoneModal) {
  payphoneModal.addEventListener("click", (e) => {
    if (e.target === payphoneModal) closePayphoneModal();
  });
}
window.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && payphoneModal && !payphoneModal.classList.contains("hidden")) {
    closePayphoneModal();
  }
});
