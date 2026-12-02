// Prepared answers. Keys are matched against the accent-free, lower-case question.
// acts: [label, site action, spot?] buttons offered with the answer ('agent:x' switches assistant).
const SOS = 'https://www.sosve.tn/';

export const ANSWERS = [
  {
    q: 'Qu’est-ce que l’opération 1 DT ?',
    acts: [['Scanner mon ticket', 'scanner'], ['Essayer la démo', 'demo']],
    keys: ['operation', '1 dt', 'dinar', 'caisse', 'supermarche', 'fonctionne', 'principe'],
    a: 'Dans les supermarchés partenaires, vous pouvez ajouter un don volontaire de 1 DT ou plus au moment de payer. Il apparaît sur votre ticket : « Don volontaire SOS ». C’est facultatif.',
  },
  {
    q: 'À quoi sert mon don ?',
    acts: [['Voir le bus dans la mosaïque', 'voir', 'bus']],
    keys: ['sert', 'argent', 'bus', 'livre', 'stylo', 'achat', 'utilis', 'ou va', 'enfant', 'ecole'],
    a: 'L’argent aide les enfants en décrochage scolaire : SOS souhaite leur acheter des bus, des stylos et des livres. La mosaïque montre la progression collective, pas un achat déjà réalisé.',
  },
  {
    q: 'Ma photo est-elle envoyée quelque part ?',
    keys: ['photo', 'donnee', 'prive', 'vie privee', 'securi', 'stock', 'garde', 'envoy'],
    a: 'Non. Le ticket est lu directement sur votre téléphone. Seuls le montant du don et une empreinte anonyme du ticket sont conservés, pour éviter qu’un même ticket soit compté deux fois. Ce site ne demande aucun paiement.',
  },
  {
    q: 'Pourquoi mon ticket est-il refusé ?',
    acts: [['Ouvrir l’aide photo', 'agent:scan']],
    keys: ['refus', 'deja', 'compte', 'erreur', 'lire', 'illisible', 'marche pas', 'probleme', 'introuvable'],
    a: 'Deux raisons possibles. Le ticket a déjà été scanné : chaque ticket ne compte qu’une fois. Ou la photo est difficile à lire : prenez tout le ticket, à plat, bien éclairé, sans reflet. Vous pouvez toujours corriger le montant lu.',
  },
  {
    q: 'Que montre la mosaïque ?',
    acts: [['Visite guidée', 'agent:tour'], ['Rejouer l’histoire', 'rejouer']],
    keys: ['mosaique', 'pourcentage', 'progress', 'objectif', 'pierre', 'jalon', 'demo'],
    a: 'Chaque ticket scanné pose des pierres sur la route qui mène des livres et des fournitures au bus, puis à l’école. L’objectif de 200 DT est une valeur de démonstration pour ce prototype.',
  },
  {
    q: 'Qui est SOS Villages d’Enfants Tunisie ?',
    keys: ['qui', 'association', 'village', 'sos', 'histoire', 'mission'],
    a: 'D’après sosve.tn : l’Association Tunisienne des Villages d’Enfants SOS a été fondée en 1981. C’est une ONG apolitique, non confessionnelle et à but non lucratif, qui protège les enfants privés de soutien familial ou menacés de le perdre. Elle compte 4 villages : Gammarth, Akouda, El Mahrès et Siliana.',
    links: [['Qui sommes-nous ? (sosve.tn, en arabe)', `${SOS}notre-association-ar/`]],
  },
  {
    q: 'Pourquoi l’école ?',
    keys: ['pourquoi', 'decroch', 'scolar', 'abandon', 'chiffre', 'combien'],
    a: 'D’après sosve.tn, plus de 60 000 enfants risquent chaque année d’abandonner l’école en Tunisie. Le message de l’opération : « Ton dinar… aide à leur scolarité ».',
    links: [['sosve.tn', SOS]],
  },
  {
    q: 'Puis-je avoir un reçu fiscal ?',
    keys: ['recu fiscal', 'fiscal', 'impot', 'attestation', 'autoris', 'legal', 'officiel'],
    a: 'D’après sosve.tn, l’opération dispose d’une autorisation officielle de la Présidence du gouvernement, et un reçu fiscal peut être demandé au 58 371 002. Ce site-ci est un prototype de hackathon et ne délivre aucun reçu.',
    links: [['sosve.tn', SOS]],
  },
  {
    q: 'Comment contacter SOS ?',
    keys: ['contact', 'telephone', 'adresse', 'mail', 'joindre', 'appeler'],
    a: 'D’après sosve.tn : 1, rue de Libye, Ain Zaghouan Nord, BP 2046, Tunis. Téléphone : +216 58 371 002. E-mail : parrainage.enfants@sos-tunisie.org.',
    links: [['Contact (sosve.tn, en arabe)', `${SOS}contact-ar/`]],
  },
  {
    q: 'Comment aider autrement ?',
    acts: [['Écrire un message à partager', 'agent:share']],
    keys: ['aider', 'benevol', 'temps', 'autrement', 'engager', 'particip'],
    a: 'Vous pouvez aussi donner de votre temps. Le site officiel explique comment devenir bénévole.',
    links: [['Devenir bénévole (sosve.tn)', `${SOS}devenir-benevole/`]],
  },
];

export const FALLBACK = {
  a: 'Je n’ai pas de réponse préparée à cette question. Le site officiel de SOS Villages d’Enfants Tunisie vous en dira plus.',
  links: [['sosve.tn', SOS]],
};

export const plain = (s) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

// Most matching keys wins; ties keep the earlier, more general answer.
export function bestAnswer(question) {
  const q = plain(question);
  const top = ANSWERS.reduce((best, a) => {
    const score = a.keys.filter((k) => q.includes(k)).length;
    return score > best.score ? { a, score } : best;
  }, { a: FALLBACK, score: 0 });
  return top.a;
}
