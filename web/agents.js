// The assistant's specialists. All of them answer offline from prepared content; the guide, the photo
// helper and the message writer upgrade to Claude through /api/assistant when it is available.
import { ANSWERS, FALLBACK, bestAnswer, plain } from './answers.js';

export const SITE = 'https://sos-ticket-journey.vercel.app';
const dt = (n) => n.toLocaleString('fr-FR', { maximumFractionDigits: 3 });

export const TOUR = [
  { act: ['ensemble'], text: 'La route part du village SOS, à gauche. Chaque ticket scanné pose des pierres et éclaire le chemin des enfants vers l’école.' },
  { act: ['voir', 'books'], text: 'À 25 % : les livres. SOS souhaite en acheter pour aider les enfants en décrochage scolaire à reprendre le chemin de la classe.' },
  { act: ['voir', 'supplies'], text: 'À 50 % : les fournitures. Stylos et matériel scolaire, de quoi apprendre dans de bonnes conditions.' },
  { act: ['voir', 'bus'], text: 'À 75 % : le bus, pour que la distance ne soit plus un obstacle entre les enfants et l’école.' },
  { act: ['voir', 'school'], text: 'À 100 % : l’école, la destination du voyage collectif. La mosaïque illustre la progression, pas un achat déjà réalisé.' },
  { act: ['rejouer'], text: 'Pour finir, revoyez toute l’histoire de la mosaïque en accéléré. Merci d’avoir fait le voyage avec nous !' },
];

const SCAN_HELP = [
  { id: 'label', q: 'La ligne du don est introuvable', keys: ['introuvable', 'ligne', 'trouve pas', 'pas trouve'],
    a: 'Vérifiez que le ticket porte bien la ligne « Don volontaire SOS ». Posez-le à plat, sans pli, près d’une fenêtre ou d’une lampe, et cadrez-le en entier : la ligne du don doit être nette.',
    acts: [['Reprendre la photo', 'scanner']] },
  { id: 'keys', q: 'Mon ticket est « incomplet »', keys: ['incomplet', 'date', 'heure', 'numero'],
    a: 'Pour compter chaque ticket une seule fois, le site lit sa date, son heure ou son numéro. Cadrez le ticket du haut jusqu’au total.',
    acts: [['Reprendre la photo', 'scanner']] },
  { id: 'duplicate', q: 'Mon ticket est déjà compté', keys: ['deja', 'double', 'deux fois', 'refuse'],
    a: 'Chaque ticket ne compte qu’une fois, même photographié deux fois ou par une autre personne. Votre geste est bien dans la mosaïque !',
    acts: [['Trouver mes pierres', 'mes_pierres']] },
  { id: 'amount', q: 'Le montant détecté est faux', keys: ['montant', 'faux', 'mauvais', 'somme'],
    a: 'Sur l’écran « Montant », corrigez le chiffre avant de confirmer. Si votre ticket porte plusieurs lignes de don, indiquez leur total.' },
  { id: 'read', q: 'La lecture échoue ou est lente', keys: ['lent', 'bloque', 'echoue', 'echec', 'lecture', 'flou'],
    a: 'La lecture se fait sur votre téléphone et peut prendre 10 à 30 secondes. Prenez une photo nette, sans reflet, et gardez la connexion le temps de charger l’outil de lecture.',
    acts: [['Réessayer', 'scanner']] },
  { id: 'file', q: 'Ma photo n’est pas acceptée', keys: ['format', 'fichier', 'taille', 'accepte'],
    a: 'Le site lit les photos JPG, PNG ou WebP de 10 Mo maximum. Le plus simple : reprendre la photo directement avec l’appareil photo.',
    acts: [['Choisir une autre photo', 'scanner']] },
  { id: 'none', q: 'Je n’ai pas de ticket', keys: ['pas de ticket', 'sans ticket', 'perdu', 'demo'],
    a: 'Essayez le ticket de démonstration : vous verrez tout le parcours, sans que rien ne soit compté. Au prochain passage en caisse, pensez au don volontaire !',
    acts: [['Essayer la démo', 'demo']] },
  { id: 'server', q: 'Enregistrement impossible', keys: ['indisponible', 'enregistrement'],
    a: 'Le service d’enregistrement est momentanément indisponible. Rien n’est perdu : réessayez dans un instant.',
    acts: [['Réessayer', 'scanner']] },
];

const GENERAL_SCAN = {
  a: 'L’essentiel : tout le ticket dans le cadre, à plat, bien éclairé, avec la ligne « Don volontaire SOS » nette. Dites-moi ce que l’écran affiche et je vous guide.',
  acts: [['Reprendre la photo', 'scanner'], ['Essayer la démo', 'demo']],
};

export const AGENTS = {
  guide: {
    name: 'Guide',
    hello: 'Bonjour et merci ! Je réponds à vos questions sur l’opération 1 DT, la mosaïque et SOS Villages d’Enfants Tunisie.',
    chips: ANSWERS.map((a) => a.q),
  },
  tour: {
    name: 'Visite guidée',
    hello: 'Je vous fais visiter la mosaïque, étape par étape, de la route jusqu’à l’école.',
    chips: ['Commencer la visite'],
  },
  scan: {
    name: 'Aide photo',
    hello: 'Un souci avec la photo du ticket ? Dites-moi ce qui se passe, ou choisissez votre cas.',
    chips: SCAN_HELP.filter((h) => h.id !== 'server').map((h) => h.q),
  },
  share: {
    name: 'Message',
    hello: 'J’écris pour vous un court message à partager, pour inviter vos proches à faire le même geste en caisse.',
    chips: ['Message simple', 'Message enthousiaste', 'Message en arabe'],
  },
};

// What the photo helper says first when a scan has just failed.
export function helpFor(reason) {
  const help = SCAN_HELP.find((h) => h.id === reason);
  return help && { text: help.a, acts: help.acts };
}

export function shareMessages({ mineDt } = {}) {
  const gift = mineDt ? `un don volontaire de ${dt(mineDt)} DT` : 'un don volontaire';
  return {
    simple: `J’ai ajouté ${gift} sur mon ticket de caisse pour SOS Villages d’Enfants Tunisie. Chaque dinar rapproche un enfant de l’école. Et vous ? ${SITE}`,
    joy: `💙 Un dinar en caisse, et ma pierre est posée dans la mosaïque collective pour SOS Villages d’Enfants Tunisie ! Ensemble, construisons la route vers l’école. À vous : ${SITE}`,
    ar: `أضفتُ تبرّعًا طوعيًا عند الدفع لفائدة جمعية قرى الأطفال SOS تونس 💙 كل دينار يقرّب طفلًا من المدرسة. شاركونا! ${SITE}`,
  };
}

const matches = (text, keys) => keys.filter((k) => plain(text).includes(k)).length;

// Offline answer of one specialist: { text, links?, acts?, share? }.
export function scripted(agent, text, context = {}) {
  if (agent === 'share') {
    const messages = shareMessages(context);
    const key = /arab|عرب/i.test(plain(text)) ? 'ar' : /enthous|joie|fun|emoji/.test(plain(text)) ? 'joy' : 'simple';
    return { text: messages[key], share: true };
  }
  if (agent === 'scan') {
    const help = SCAN_HELP.map((h) => ({ h, score: matches(text, h.keys) })).sort((a, b) => b.score - a.score)[0];
    if (help.score) return { text: help.h.a, acts: help.h.acts };
    const answer = bestAnswer(text);
    return answer === FALLBACK ? { text: GENERAL_SCAN.a, acts: GENERAL_SCAN.acts } : { text: answer.a, links: answer.links, acts: answer.acts };
  }
  const answer = bestAnswer(text);
  return { text: answer.a, links: answer.links, acts: answer.acts };
}
