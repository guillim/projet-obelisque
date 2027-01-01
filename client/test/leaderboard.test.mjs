// Le leaderboard (T706) de bout en bout sans navigateur : les envois de la page (jeu/envois.ts) contre les routes du serveur (server/leaderboard.ts),
// en mémoire, et contre une vraie base Postgres quand LEADERBOARD_PG en donne une (vide) ; sinon ce bloc est sauté. En `.mjs` pour que tsc ne suive pas
// les imports du serveur (ses types de Node gagneraient tous les essais).
import { afterAll, describe, expect, it, vi } from "vitest";
import { baseMemoire, basePostgres, empreinte } from "../../server/base";
import { origineTemps, ouvrirLeaderboard } from "../../server/leaderboard";
import { serveurHttp } from "../../server/page";
import { creerEnvois } from "../src/jeu/envois";
import { courseStade, STADE, tourEnVoiture, toursGp } from "./courses";
import { EPREUVE_GP, EPREUVE_PIGEON, EPREUVE_SAUT } from "@shared/records";
import { jouer, sauter } from "./jeux-robots";
const serveurs = [];
afterAll(() => {
  for (const s of serveurs) s.close();
});
const tour = tourEnVoiture(), lent = tourEnVoiture(void 0, 14), sprint = courseStade(STADE[0]);
/** Un serveur sur `base`, à l'heure qu'on lui donne. */
async function serveur(base, surRender = false) {
  const horloge = { t: 1e9 }, montres = [], lb = ouvrirLeaderboard(base, (l) => montres.push(l), surRender, () => horloge.t);
  const s = serveurHttp((q, r) => lb.http(q, r));
  serveurs.push(s);
  await new Promise((res) => s.listen(0, res));
  return { lb, horloge, montres, url: `http://127.0.0.1:${s.address().port}` };
}
const memoire = () => {
  const m = /* @__PURE__ */ new Map();
  return { m, getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v), removeItem: (k) => void m.delete(k) };
};
let graine = 1;
/** Un téléphone ; `reseau.coupe` : hors ligne. */
function telephone(url, m = memoire()) {
  const reseau = { coupe: false, ancien: false, postes: [] }, vu = { demandes: [], codes: [], attentes: [], refus: 0 }, g = graine++;
  const e = creerEnvois({
    api: url,
    memoire: m,
    version: "essai",
    alea: (n) => Uint8Array.from({ length: n }, (_, i) => (i * 7 + g) % 256),
    aller: async (u, o) => {
      if (reseau.coupe) throw new Error("hors ligne");
      const e2 = o?.body ? JSON.parse(o.body).e : void 0;
      if (e2) reseau.postes.push(e2);
      // un serveur d'avant T765 : il refuse pour de bon l'épreuve qu'il ne connaît pas, et n'annonce rien
      if (reseau.ancien && e2 === EPREUVE_GP) return new Response('{"why":"refuse"}', { status: 422 });
      const r = await fetch(u, o);
      if (!reseau.ancien || !r.ok) return r;
      const d = await r.json();
      delete d.ev;
      return new Response(JSON.stringify(d), { status: r.status });
    },
    plusTard: (f) => vu.attentes.push(f),
    demander: (p) => vu.demandes.push(p),
    reserve: (n, c) => vu.codes.push([n, c]),
    refuse: () => vu.refus++
  });
  return { e, m, reseau, vu };
}
const jusqua = async (f) => {
  for (let i = 0; i < 2e3 && !f(); i++) await new Promise((r) => setTimeout(r, 5));
  if (!f()) throw new Error("rien");
};
const poster = (url, corps, entetes = {}, chemin = "/leaderboard") => fetch(url + chemin, { method: "POST", headers: { "content-type": "application/json", ...entetes }, body: typeof corps === "string" ? corps : JSON.stringify(corps) });
const depot = (o = {}) => ({ e: "tour", n: "Paul", s: tour.s, tr: tour.tr, k: "a".repeat(32), v: "essai", ...o });
describe("solo", () => {
  it("pas de pseudo : la carte le demande ; hors ligne le temps attend sur le téléphone, puis part et se confirme ; le code est donné une fois", async () => {
    const s = await serveur(baseMemoire()), t = telephone(s.url);
    t.m.setItem("obelisque.absolus", '[["tour","Ancien",12]]');
    const u = telephone(s.url, t.m);
    expect(u.m.getItem("obelisque.absolus")).toBeNull();
    await u.e.ouvrir();
    u.reseau.coupe = true;
    u.e.noter("tour", tour.s, tour.tr);
    expect(u.vu.demandes).toEqual([null]);
    u.e.nommer("Paul");
    await jusqua(() => u.vu.attentes.length > 0);
    expect(u.m.getItem("obelisque.envois")).toContain("tour");
    expect(s.lb.lignes()).toEqual([]);
    const v = telephone(s.url, t.m);
    await v.e.ouvrir();
    await jusqua(() => v.vu.codes.length > 0);
    expect(v.m.getItem("obelisque.envois")).toBe("{}");
    expect(v.e.absolu("tour")).toEqual({ nom: "Paul", t: tour.s });
    expect(v.vu.codes).toEqual([["Paul", expect.stringMatching(/^[A-Z2-9]{4}-[A-Z2-9]{4}$/)]]);
    v.e.noter("sprint", sprint.s, sprint.tr);
    await jusqua(() => (s.lb.lignes()?.length ?? 0) === 2);
    expect(v.vu.codes.length).toBe(1);
  });
  it("sans serveur (artefact) : ni envoi, ni carte, ni record absolu", () => {
    const vu = [], e = creerEnvois({ api: null, memoire: memoire(), version: "", alea: (n) => new Uint8Array(n), aller: () => {
      throw new Error("jamais");
    }, plusTard: () => vu.push(1), demander: () => vu.push(2), reserve: () => vu.push(3), refuse: () => vu.push(4) });
    void e.ouvrir();
    expect(e.noter("tour", tour.s, tour.tr)).toBe(false);
    expect(e.absolu("tour")).toBeNull();
    expect(vu).toEqual([]);
  });
  it("serveur d'avant (pas de route) : le temps reste en attente, rien ne casse", async () => {
    const vieux = serveurHttp(() => false);
    serveurs.push(vieux);
    await new Promise((res) => vieux.listen(0, res));
    const t = telephone(`http://127.0.0.1:${vieux.address().port}`);
    t.m.setItem("obelisque.name", "Paul");
    await t.e.ouvrir();
    t.e.noter("tour", tour.s, tour.tr);
    await jusqua(() => t.vu.attentes.length > 0);
    expect(t.m.getItem("obelisque.envois")).toContain("tour");
  });
});
describe("téléphone difficile", () => {
  it("stockage bloqué : nommer le navigateur lève une erreur, le module des records se charge quand même", async () => {
    const avant = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
    Object.defineProperty(globalThis, "localStorage", { configurable: true, get() {
      throw new DOMException("bloqué", "SecurityError");
    } });
    try {
      vi.resetModules();
      const { envois } = await import("../src/jeu/records");
      expect(envois.cle()).toMatch(/^[0-9a-f]{32}$/);
    } finally {
      if (avant) Object.defineProperty(globalThis, "localStorage", avant);
      else delete globalThis.localStorage;
    }
  });
  it("stockage qui n'écrit rien, avec ou sans erreur : le pseudo et le code tiennent en mémoire, les temps partent", async () => {
    for (const setItem of [() => {}, () => {
      throw new Error("plein");
    }]) {
      const s = await serveur(baseMemoire()), t = telephone(s.url, { getItem: () => null, setItem, removeItem: () => {} });
      await t.e.ouvrir();
      t.e.noter("tour", tour.s, tour.tr);
      expect(t.vu.demandes).toEqual([null]);
      t.e.nommer("Paul");
      await jusqua(() => s.lb.lignes()?.length === 1);
      await jusqua(() => t.vu.codes.length === 1);
      t.e.noter("sprint", sprint.s, sprint.tr);
      await jusqua(() => s.lb.lignes()?.length === 2);
      await t.e.envoyer();
      expect([t.e.pseudo(), t.vu.codes.length, t.vu.demandes.length]).toEqual(["Paul", 1, 1]);
    }
  });
  it("« Plus tard » tient : la carte ne revient pas d'elle-même, le temps attend, un autre pseudo le fait partir, une page neuve redemande", async () => {
    const s = await serveur(baseMemoire()), a = telephone(s.url), b = telephone(s.url);
    a.e.nommer("Paul");
    a.e.noter("tour", lent.s, lent.tr);
    await jusqua(() => a.vu.codes.length > 0);
    b.e.nommer("Paul");
    b.e.noter("tour", tour.s, tour.tr);
    await jusqua(() => b.vu.demandes.length > 0);
    for (let i = 0; i < 3; i++) await b.e.envoyer();
    expect(b.vu.demandes).toEqual(["Paul"]);
    expect(b.m.getItem("obelisque.envois")).toContain("tour");
    const c = telephone(s.url, b.m);
    await c.e.ouvrir();
    expect(c.vu.demandes).toEqual(["Paul"]);
    c.e.nommer("Paul");
    await jusqua(() => c.vu.demandes.length === 2);
    c.e.nommer("Anna");
    await jusqua(() => s.lb.lignes()?.length === 2);
  });
  it("temps refusé pour de bon : retiré, et le joueur est prévenu", async () => {
    const s = await serveur(baseMemoire()), t = telephone(s.url);
    t.e.nommer("Paul");
    t.e.noter("tour", tour.s - 2, tour.tr);
    await jusqua(() => t.vu.refus === 1);
    expect(t.m.getItem("obelisque.envois")).toBe("{}");
  });
  it("sans AbortSignal.timeout, une requête sans réponse est abandonnée et la file repart", async () => {
    const natif = AbortSignal.timeout, attentes = [];
    vi.useFakeTimers();
    AbortSignal.timeout = void 0;
    try {
      const m = memoire();
      m.setItem("obelisque.name", "Paul");
      const e = creerEnvois({ api: "http://x", memoire: m, version: "", alea: (n) => new Uint8Array(n), plusTard: (f) => attentes.push(f), demander() {}, reserve() {}, refuse() {}, aller: (_u, o) => new Promise((_r, non) => o.signal?.addEventListener("abort", () => non(new Error("abandon")))) });
      e.noter("tour", tour.s, tour.tr);
      await vi.advanceTimersByTimeAsync(99e3);
      expect(attentes.length).toBe(0);
      await vi.advanceTimersByTimeAsync(2e3);
      expect(attentes.length).toBe(1);
    } finally {
      AbortSignal.timeout = natif;
      vi.useRealTimers();
    }
  });
});
describe("pseudo réservé", () => {
  it("pris par un autre téléphone, jumeaux compris ; rendu par le code ; essais limités ; le multi le refuse à qui n'a pas la clé", async () => {
    const s = await serveur(baseMemoire()), a = telephone(s.url), b = telephone(s.url);
    a.e.nommer("Paul");
    await a.e.ouvrir();
    a.e.noter("tour", lent.s, lent.tr);
    await jusqua(() => a.vu.codes.length > 0);
    b.e.nommer("pàul");
    await b.e.ouvrir();
    b.e.noter("tour", tour.s, tour.tr);
    await jusqua(() => b.vu.demandes.length > 0);
    expect(b.vu.demandes).toEqual(["pàul"]);
    expect(b.m.getItem("obelisque.envois")).toContain("tour");
    expect(s.lb.lignes()).toEqual([["tour", "Paul", lent.s]]);
    expect(s.lb.admis("P-AUL", b.e.cle())).toBe(false);
    expect(s.lb.admis("Paul", void 0)).toBe(false);
    expect(s.lb.admis("Paul", a.e.cle())).toBe(true);
    expect(s.lb.admis("Anna", b.e.cle())).toBe(true);
    expect(await b.e.reprendre("Paul", "AAAA-AAAA")).toBe("code");
    expect(await b.e.reprendre("Paul", a.vu.codes[0][1].toLowerCase())).toBe("ok");
    await jusqua(() => b.m.getItem("obelisque.envois") === "{}");
    expect(s.lb.lignes()).toEqual([["tour", "Paul", tour.s]]);
    // T1420 : le premier téléphone garde le pseudo
    expect(s.lb.admis("Paul", a.e.cle())).toBe(true);
    const etats = [];
    for (let i = 0; i < 30; i++) {
      s.horloge.t += 12e4;
      etats.push((await poster(s.url, { n: "Paul", code: "BBBB-BBBB", k: "x".repeat(32) }, {}, "/pseudo")).status);
    }
    expect(etats.filter((x) => x === 429).length).toBeGreaterThan(8);
    expect(etats.slice(0, 6)).toEqual(Array(6).fill(403));
  });
});
describe("ce que le serveur refuse", () => {
  it("pseudo, temps, trace, taille, forme", async () => {
    const s = await serveur(baseMemoire());
    for (const [quoi, etat] of [[depot({ n: "<b>" }), 422], [depot({ s: 1 }), 422], [depot({ e: "toString" }), 422], [depot({ k: "court" }), 422], [depot({ tr: "AAA" }), 422], [depot({ s: tour.s - 2 }), 422], ["pas du json", 422], ["x".repeat(4e4), 413]]) {
      s.horloge.t += 1e4;
      const r = await poster(s.url, quoi).then((x) => x.status, () => 413);
      expect(r, JSON.stringify(quoi).slice(0, 60)).toBe(etat);
    }
    expect(s.lb.lignes() ?? []).toEqual([]);
  });
  it("version mal formée : 422, et le pseudo n'est pas réservé", async () => {
    const s = await serveur(baseMemoire());
    for (const v of [{ toString: 1 }, "a\u0000b", 4, ["x"]]) {
      const r = await poster(s.url, depot({ v }));
      expect([r.status, await r.json()], JSON.stringify(v)).toEqual([422, { why: "refuse" }]);
    }
    expect(s.lb.admis("Paul", "z".repeat(32))).toBe(true);
    expect((await poster(s.url, depot({ v: void 0 }))).status).toBe(200);
  });
  it("une trace déjà envoyée par un autre, ou redonnée avec un autre temps", async () => {
    const s = await serveur(baseMemoire());
    expect((await poster(s.url, depot())).status).toBe(200);
    expect((await poster(s.url, depot())).status).toBe(200);
    for (const q of [depot({ n: "Zoé", k: "b".repeat(32) }), depot({ s: tour.s - 0.02 })]) {
      const r = await poster(s.url, q);
      expect([r.status, await r.json()]).toEqual([422, { why: "doublon" }]);
    }
  });
  it("origine : sur Render la page publique seule, préflight compris ; cadence par adresse", async () => {
    for (const [o, r, ok] of [["https://guillim.github.io", true, true], ["http://guillim.github.io", true, false], ["http://localhost:5173", true, false], [void 0, true, false], ["https://ailleurs.example", false, false], ["http://localhost:5173", false, true], [void 0, false, true]]) expect(origineTemps(o, r), `${o} ${r}`).toBe(ok);
    const s = await serveur(baseMemoire(), true), page = { origin: "https://guillim.github.io" };
    const oui = await fetch(s.url + "/leaderboard", { method: "OPTIONS", headers: page }), non = await fetch(s.url + "/leaderboard", { method: "OPTIONS", headers: { origin: "http://localhost" } });
    expect([oui.status, oui.headers.get("access-control-allow-origin"), non.status]).toEqual([204, page.origin, 403]);
    expect((await poster(s.url, depot(), { origin: "https://copie.example" })).status).toBe(403);
    expect((await poster(s.url, depot(), page)).status).toBe(200);
    const ip = { ...page, "cf-connecting-ip": "203.0.113.7" }, etats = [];
    for (let i = 0; i < 14; i++) etats.push((await poster(s.url, depot(), ip)).status);
    expect(etats.slice(0, 12)).toEqual(Array(12).fill(200));
    expect(etats[13]).toBe(429);
  });
});
/** Ce que toute base doit tenir : redémarrage, annulation d'un temps, panne puis retour. */
async function tient(ouvre, annuler) {
  let panne = false;
  const vraie = ouvre(), fragile = new Proxy(vraie, { get: (b, k) => (...a) => panne && k !== "fermer" ? Promise.reject(Object.assign(new Error("adresse secrète"), { code: "ECONNREFUSED" })) : b[k](...a) });
  const s = await serveur(fragile);
  expect((await poster(s.url, depot({ s: lent.s, tr: lent.tr }))).status).toBe(200);
  expect((await poster(s.url, depot())).status).toBe(200);
  expect((await poster(s.url, depot({ e: "sprint", n: "Anna", s: sprint.s, tr: sprint.tr, k: "b".repeat(32) }))).status).toBe(200);
  const plein = [["tour", "Paul", tour.s], ["sprint", "Anna", sprint.s]];
  expect(s.lb.lignes()).toEqual(plein);
  panne = true;
  expect((await poster(s.url, depot({ e: "sprint", s: sprint.s + 0, tr: courseStade(STADE[0], 8).tr }))).status).toBeGreaterThanOrEqual(422);
  s.horloge.t += 4e5;
  expect((await fetch(s.url + "/leaderboard")).status).toBe(200);
  panne = false;
  const neuf = await serveur(ouvre === baseMemoire ? vraie : ouvre());
  expect((await (await fetch(neuf.url + "/leaderboard")).json()).l).toEqual(plein);
  expect(neuf.lb.admis("Paul", "z".repeat(32))).toBe(false);
  await annuler("Paul", tour.s);
  neuf.horloge.t += 4e5;
  await neuf.lb.charger();
  expect(neuf.lb.lignes()).toEqual([["tour", "Paul", lent.s], ["sprint", "Anna", sprint.s]]);
  await neuf.lb.finir();
}
describe("base", () => {
  it("une lecture qui chevauche une écriture ne cache ni le temps ni le pseudo", async () => {
    const b = baseMemoire(), portes = {};
    let lente = false;
    const porte = (k) => new Promise((r) => portes[k] = r);
    const s = await serveur({ ...b, charger: async () => {
      const d = await b.charger(), photo = { temps: [...d.temps], pseudos: [...d.pseudos] };
      if (lente) await porte("lecture");
      return photo;
    }, memeTrace: async (t) => {
      if (lente) await porte("ecriture");
      return b.memeTrace(t);
    } });
    await s.lb.charger();
    lente = true;
    const envoi = poster(s.url, depot());
    await jusqua(() => portes.ecriture);
    s.horloge.t += 4e5;
    const lecture = s.lb.charger();
    await jusqua(() => portes.lecture);
    portes.ecriture();
    expect((await envoi).status).toBe(200);
    portes.lecture();
    await lecture;
    expect(s.lb.lignes()).toEqual([["tour", "Paul", tour.s]]);
    expect(s.lb.admis("Paul", "z".repeat(32))).toBe(false);
  });
  it("en mémoire : redémarrage du service, panne puis retour ; une panne au démarrage ne donne pas un tableau vide", async () => {
    const b = baseMemoire();
    let n = 0;
    const annule = [];
    const filtre = { ...b, charger: async () => {
      const d = await b.charger();
      return { ...d, temps: d.temps.map((t) => annule.includes(t.secondes) ? { ...t, secondes: lent.s } : t) };
    } };
    await tient(() => (n++, filtre), async (_p, s) => {
      annule.push(s);
    });
    const mort = await serveur({ ...baseMemoire(), charger: async () => {
      throw new Error("non");
    } });
    expect((await fetch(mort.url + "/leaderboard")).status).toBe(503);
    expect(mort.lb.lignes()).toBeNull();
    expect((await fetch(mort.url + "/health")).status).toBe(200);
    const illisible = await serveur(basePostgres("pas une adresse"));
    expect((await fetch(illisible.url + "/leaderboard")).status).toBe(503);
  });
  const pg = process.env.LEADERBOARD_PG;
  it.skipIf(!pg)("Postgres : tables créées, redémarrage, annulation en SQL, base injoignable", async () => {
    const { default: PG } = await import("../../server/node_modules/pg/lib/index.js");
    await tient(() => basePostgres(pg), async (p, s) => {
      const c = new PG.Client({ connectionString: pg });
      await c.connect();
      await c.query("update leaderboard set annule = true where pseudo = $1 and secondes = $2", [p, s]);
      await c.end();
    });
    const loin = await serveur(basePostgres(["postgres:", "//x", ":y", "@127.0.0.1:1/x"].join("")));
    expect((await fetch(loin.url + "/leaderboard")).status).toBe(503);
  });
});

describe("meilleur tour du Grand Prix (T765)", () => {
  const [, gp] = toursGp(0, 1);
  it("serveur d’avant : le temps reste sur le téléphone, les autres partent ; une fois le serveur redéployé, il part et se confirme", async () => {
    const s = await serveur(baseMemoire()), t = telephone(s.url);
    t.reseau.ancien = true;
    await t.e.ouvrir();
    t.e.nommer("Paul");
    t.e.noter(EPREUVE_GP, gp.s, gp.tr);
    t.e.noter("tour", tour.s, tour.tr);
    await jusqua(() => s.lb.lignes()?.length === 1);
    await t.e.envoyer();
    expect(t.reseau.postes).toEqual(["tour"]);
    expect(t.vu.refus).toBe(0);
    expect(t.m.getItem("obelisque.envois")).toContain(EPREUVE_GP);
    // redéployé : la page rouverte l'apprend
    const u = telephone(s.url, t.m);
    await u.e.ouvrir();
    await jusqua(() => u.e.absolu(EPREUVE_GP) !== null);
    expect(u.e.meilleurs(EPREUVE_GP)).toEqual([["Paul", gp.s]]);
    expect(u.m.getItem("obelisque.envois")).toBe("{}");
  });
  it("noté en roulant : pas de carte avant la fin ; le temps est déjà gardé, et part une fois le pseudo choisi", async () => {
    const s = await serveur(baseMemoire()), t = telephone(s.url);
    await t.e.ouvrir();
    t.e.noter(EPREUVE_GP, gp.s, gp.tr, true);
    expect(t.vu.demandes).toEqual([]);
    expect(t.m.getItem("obelisque.envois")).toContain(EPREUVE_GP);
    t.e.relancer();
    expect(t.vu.demandes).toEqual([null]);
    t.e.nommer("Anna");
    await jusqua(() => t.e.absolu(EPREUVE_GP) !== null);
    expect(t.e.absolu(EPREUVE_GP)).toEqual({ nom: "Anna", t: gp.s });
  });
  it("le serveur refuse un temps qui ne colle pas à sa trace, et annonce ses épreuves", async () => {
    const s = await serveur(baseMemoire()), r = await poster(s.url, depot({ e: EPREUVE_GP, s: gp.s - 3, tr: gp.tr }));
    expect([r.status, (await r.json()).why]).toEqual([422, "duree"]);
    const ok = await poster(s.url, depot({ e: EPREUVE_GP, s: gp.s, tr: gp.tr }));
    expect(ok.status).toBe(200);
    expect((await ok.json()).ev).toContain(EPREUVE_GP);
    expect((await (await fetch(s.url + "/leaderboard")).json()).ev).toContain(EPREUVE_GP);
  });
});

// T1370 : les tableaux du pigeon et de l'Arc. Après les autres : ils vident la base jetable avant d'y écrire ; les tables sont celles que le serveur crée.
/** [épreuve, pseudo, valeur, annulée] : plusieurs essais par pseudo, des ex æquo, des lignes annulées. */
const ESSAIS = ['etoiles', EPREUVE_PIGEON, EPREUVE_SAUT].flatMap(e => [[e, 'un', 30], [e, 'deux', 200], [e, 'un', 45], [e, 'un', 12], [e, 'trois', 45], [e, 'quatre', 45], [e, 'deux', 900, true], [e, 'cinq', 5, true], [e, 'cinq', 31]]);
const rangees = () => ESSAIS.map(([epreuve, cle, secondes, annule = false], i) => ({ epreuve, pseudo: cle, cle, secondes, trace: 't' + i, version: '', empreinte: empreinte('t' + i), annule }));
const vu = async base => {
  const meilleurs = [];
  for (const e of ['etoiles', EPREUVE_PIGEON, EPREUVE_SAUT, 'tour']) for (const c of ['un', 'deux', 'cinq', 'personne']) meilleurs.push([e, c, await base.meilleur(e, c)]);
  return { temps: (await base.charger()).temps.map(t => [t.epreuve, t.pseudo, t.secondes]), meilleurs };
};

describe.skipIf(!process.env.LEADERBOARD_PG)("tableaux du pigeon et de l’Arc sur Postgres", () => {
  const pg = process.env.LEADERBOARD_PG, aFermer = [];
  afterAll(async () => { for (const f of aFermer.reverse()) await f(); });
  const neuve = () => { const b = basePostgres(pg); aFermer.push(() => b.fermer()); return b; };
  const videe = async () => {
    const { default: PG } = await import("../../server/node_modules/pg/lib/index.js"), sql = new PG.Client({ connectionString: pg });
    await sql.connect(); aFermer.push(() => sql.end());
    await neuve().charger();
    await sql.query("delete from leaderboard; delete from pseudos");
    return sql;
  };
  it('même réponses qu’en mémoire ; le plus grand au pigeon, le plus petit ailleurs ; seules les traces des trois meilleurs restent', async () => {
    const sql = await videe(), lignes = rangees();
    for (const l of lignes) await sql.query('insert into leaderboard (epreuve, pseudo, cle, secondes, trace, empreinte, annule) values ($1, $2, $3, $4, $5, $6, $7)', [l.epreuve, l.pseudo, l.cle, l.secondes, l.trace, l.empreinte, l.annule]);
    const base = neuve(), memoire = baseMemoire(lignes), ici = await vu(base);
    expect(ici).toEqual(await vu(memoire));
    const de = (e, c) => ici.meilleurs.find(m => m[0] === e && m[1] === c)[2];
    expect([de('etoiles', 'un'), de(EPREUVE_PIGEON, 'un'), de(EPREUVE_SAUT, 'un'), de(EPREUVE_PIGEON, 'deux'), de(EPREUVE_SAUT, 'cinq'), de('tour', 'un'), de('etoiles', 'personne')]).toEqual([12, 45, 12, 200, 31, null, null]);
    await base.elaguer(); await memoire.elaguer();
    const traces = (await sql.query('select trace from leaderboard order by id')).rows.map(r => r.trace);
    expect(traces).toEqual(lignes.map(l => l.trace));
    const gardes = e => lignes.filter(l => l.epreuve === e && l.trace).map(l => [l.cle, l.secondes]);
    expect(gardes('etoiles')).toEqual([['un', 12], ['trois', 45], ['cinq', 31]]);
    expect(gardes(EPREUVE_SAUT)).toEqual([['un', 12], ['trois', 45], ['cinq', 31]]);
    expect(gardes(EPREUVE_PIGEON)).toEqual([['deux', 200], ['un', 45], ['trois', 45]]);
  }, 30_000);

  it('un envoi par HTTP pour chaque jeu, puis un redémarrage : le record est toujours là', async () => {
    await videe(); const m = jouer(1315), a = sauter(10), h = Math.round(a.hauteur * 100) / 100;
    const serveur = async () => {
      const lb = ouvrirLeaderboard(neuve(), () => {}, false), s = serveurHttp((q, r) => lb.http(q, r));
      await new Promise(r => s.listen(0, r)); aFermer.push(() => { s.closeAllConnections(); s.close(); });
      return { url: `http://127.0.0.1:${s.address().port}/leaderboard`, lire: async url => (await (await fetch(url)).json()).l };
    };
    const un = await serveur();
    for (const [e, s, tr] of [[EPREUVE_PIGEON, m.p.score, m.preuve], [EPREUVE_SAUT, h, a.preuve]]) {
      const r = await fetch(un.url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ e, n: 'Lea', s, tr, k: 'a'.repeat(32), v: 'essai' }) });
      expect(r.status).toBe(200);
    }
    const deux = await serveur();
    expect(await deux.lire(deux.url)).toEqual([[EPREUVE_PIGEON, 'Lea', m.p.score], [EPREUVE_SAUT, 'Lea', h]]);
  }, 30_000);
});

// T1420 : tables créées par le serveur ; seul le pseudo de l'essai est effacé
describe.skipIf(!process.env.LEADERBOARD_PG)('cinq téléphones par pseudo sur Postgres (T1420)', () => {
  it('ajouts simultanés par plusieurs connexions, doublon, sixième, ancien format', async () => {
    const pg = process.env.LEADERBOARD_PG, cle = i => 'telephone-essai-' + i, bases = [basePostgres(pg), basePostgres(pg)];
    const { default: PG } = await import('../../server/node_modules/pg/lib/index.js'), sql = new PG.Client({ connectionString: pg });
    const e = i => empreinte(cle(i)), vues = async () => (await bases[0].pseudo('essai1420')).empreinte.split(' ');
    await bases[0].pseudo('essai1420'); await sql.connect();
    try {
      for (let tourne = 0; tourne < 20; tourne++) {
        await sql.query("delete from pseudos where cle = 'essai1420'");
        await bases[0].reserver({ cle: 'essai1420', pseudo: 'essai1420', empreinte: e(1), code: 'c' });
        await Promise.all([2, 3, 4, 5].map(i => bases[i % 2].ajouterTelephone('essai1420', e(i))));
        expect((await vues()).sort()).toEqual([1, 2, 3, 4, 5].map(e).sort());
      }
      const avant = await vues();
      expect((await bases[1].ajouterTelephone('essai1420', avant[2])).empreinte.split(' ')).toEqual(avant);
      expect((await bases[1].ajouterTelephone('essai1420', e(6))).empreinte.split(' ')).toEqual([...avant.slice(1), e(6)]);
      await bases[0].changerCode('essai1420', 'd');
      expect(await bases[1].pseudo('essai1420')).toMatchObject({ code: 'd', empreinte: [...avant.slice(1), e(6)].join(' ') });
      expect(await bases[1].ajouterTelephone('personne1420', e(1))).toBeNull();
    } finally {
      await sql.query("delete from pseudos where cle = 'essai1420'"); await sql.end(); for (const b of bases) await b.fermer();
    }
  });
});
