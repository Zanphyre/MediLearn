// Liste des animations. Chaque animation est un fichier js/anim/defs/<id>.js qui exporte
// sa définition par défaut. On l'insère dans une leçon avec la ligne :
//   @animation: <id> | légende
// Penser à ajouter le fichier à la liste CORE de sw.js (disponible hors ligne).

export const ANIMATIONS = [
  { id: 'pompe-na-k', titre: 'La pompe sodium-potassium', module: 'cellule' },
  { id: 'thermoregulation', titre: 'Une boucle de régulation : la température', module: 'homeostasie' },
  { id: 'pharmacocinetique', titre: 'La concentration d\'un médicament dans le sang', module: 'homeostasie' },
  { id: 'conduction-ecg', titre: 'L\'influx électrique du cœur et l\'ECG', module: 'cardio' },
  { id: 'cycle-cardiaque', titre: 'Le cycle cardiaque : valves, pressions, volume', module: 'cardio' },
  { id: 'hemostase', titre: 'L\'arrêt d\'un saignement : plaquettes et coagulation', module: 'cardio' },
  { id: 'ventilation', titre: 'La mécanique de la respiration', module: 'respiratoire' },
  { id: 'echanges-gazeux', titre: 'Les échanges gazeux dans l\'alvéole', module: 'respiratoire' },
  { id: 'asthme', titre: 'La crise d\'asthme et son traitement', module: 'respiratoire' },
  { id: 'nephron', titre: 'La fabrication de l\'urine dans le néphron', module: 'renal' },
  { id: 'potentiel-action', titre: 'Le potentiel d\'action : les ions en mouvement', module: 'nerveux' },
  { id: 'propagation', titre: 'La propagation de l\'influx et la myéline', module: 'nerveux' },
  { id: 'synapse', titre: 'La transmission synaptique', module: 'nerveux' },
  { id: 'peristaltisme', titre: 'Le péristaltisme de l\'œsophage', module: 'digestif' },
  { id: 'glycemie', titre: 'La glycémie autour d\'un repas', module: 'endocrinien' },
  { id: 'sarcomere', titre: 'La contraction du sarcomère', module: 'locomoteur' },
];

export async function loadAnimation(id) {
  const mod = await import(`./defs/${id}.js`);
  return mod.default;
}
