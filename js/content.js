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
  const [lesson, data, physio, physioData, whyData] = await Promise.all([
    fetchText(`content/modules/${id}/lecon.md`),
    fetchText(`content/modules/${id}/exercices.json`).then(JSON.parse),
    // Partie physiopathologie, facultative
    fetchText(`content/modules/${id}/physiopathologie.md`).catch(() => null),
    fetchText(`content/modules/${id}/physiopathologie.json`).then(JSON.parse).catch(() => ({})),
    // Questions « pourquoi ? » et sujets à expliquer (méthode Feynman), facultatifs
    fetchText(`content/modules/${id}/pourquoi.json`).then(JSON.parse).catch(() => ({})),
  ]);
  const meta = (await getIndex()).modules.find((m) => m.id === id);
  const tag = (arr, physioFlag) => (arr || []).map((x) => ({ ...x, physio: physioFlag }));
  return {
    ...meta, lesson, physio,
    flashcards: [...tag(data.flashcards, false), ...tag(physioData.flashcards, true)],
    qcm: [...tag(data.qcm, false), ...tag(physioData.qcm, true)],
    cases: [...tag(data.cas, false), ...tag(physioData.cas, true)],
    why: whyData.pourquoi || [], feynman: whyData.feynman || [],
  };
}

export async function getSchemas() { return JSON.parse(await fetchText('content/schemas.json')); }

export async function getAllModules() {
  const idx = await getIndex();
  // Un module manquant ou mal formé ne doit pas bloquer toute l'app.
  return Promise.all(idx.modules.map((m) => getModule(m.id).catch((e) => {
    console.warn(e);
    return { ...m, lesson: '*Contenu à venir.*', physio: null, flashcards: [], qcm: [], cases: [], why: [], feynman: [] };
  })));
}

export async function getSchema(file) { return fetchText(`assets/schemas/${file}`); }
