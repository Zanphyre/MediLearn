// Chargement du contenu (fichiers dans /content). Ajouter un module = ajouter un dossier
// dans content/modules/ et une entrée dans content/index.json. Aucune modification de code.

const cache = new Map();

async function fetchText(url) {
  if (cache.has(url)) return cache.get(url);
  const p = fetch(url).then((r) => { if (!r.ok) throw new Error(`${url} : ${r.status}`); return r.text(); });
  cache.set(url, p);
  return p;
}

export async function getIndex() { return JSON.parse(await fetchText('content/index.json')); }

export async function getModule(id) {
  const [lesson, data] = await Promise.all([
    fetchText(`content/modules/${id}/lecon.md`),
    fetchText(`content/modules/${id}/exercices.json`).then(JSON.parse),
  ]);
  const meta = (await getIndex()).modules.find((m) => m.id === id);
  return { ...meta, lesson, flashcards: data.flashcards || [], qcm: data.qcm || [], cases: data.cas || [] };
}

export async function getAllModules() {
  const idx = await getIndex();
  // Un module manquant ou mal formé ne doit pas bloquer toute l'app.
  return Promise.all(idx.modules.map((m) => getModule(m.id).catch((e) => {
    console.warn(e);
    return { ...m, lesson: '*Contenu à venir.*', flashcards: [], qcm: [], cases: [] };
  })));
}

export async function getSchema(file) { return fetchText(`assets/schemas/${file}`); }
