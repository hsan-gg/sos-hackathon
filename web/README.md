# Un voyage construit ensemble (prototype hackathon, non officiel)

En ligne : https://sos-ticket-journey.vercel.app

Photo du ticket → lecture de la ligne « Don volontaire SOS » → remerciement → mosaïque collective (Three.js).

## Anti-doublon
- OCR dans le navigateur (tesseract.js) ; la photo ne quitte pas l'appareil.
- Identité du ticket : date + numéro, date + heure + total, et empreinte SHA-256 de la photo.
- Chaque identité devient un verrou dans Vercel Blob (`allowOverwrite: false`) : un seul envoi concurrent gagne.
- Limite : l'OCR étant côté client, une requête fabriquée à la main peut inventer un ticket. Pour la production : OCR côté serveur et vérification auprès du supermarché.

- Deux magasins avec le même numéro de ticket le même jour seraient confondus. Pas de limitation de débit.
- Quota gratuit Vercel Blob (environ 2 000 écritures/listages par mois) : pour un trafic réel, passer à Redis ou Postgres.

## Données
Seuls le montant et des empreintes de ticket sont conservés. L'objectif de 200 DT est une valeur de démonstration.
Les tickets du donateur (montant, numéro, date) restent dans le `localStorage` de son appareil : ils servent à retrouver ses pierres et son certificat.

## Assistant SOS
- Quatre spécialistes dans un panneau : Guide, Visite guidée (pilote la mosaïque), Aide photo (conseils selon l'erreur de lecture), Message (texte à partager, FR ou AR).
- `api/assistant.js` appelle Claude Haiku 5.5 via Vercel AI Gateway (jeton OIDC du déploiement, ou `AI_GATEWAY_API_KEY`). Le texte des questions part vers le modèle ; la photo du ticket, jamais.
- Sans IA disponible (crédits, carte bancaire non ajoutée, quota), la page répond avec les réponses préparées de `answers.js` et `agents.js`. Les crédits gratuits d'AI Gateway exigent une carte bancaire enregistrée sur le compte Vercel.
- L'IA ne déclenche rien seule : elle propose des actions du site sous forme de boutons (liste fermée).
- Limite : 15 questions par minute et par adresse IP, en mémoire de chaque instance (contournable ; passer au rate limiting du Vercel Firewall si besoin).

## Certificat de gratitude
Généré dans le navigateur (canvas, PNG ou impression). Document symbolique, non officiel, sans valeur de reçu fiscal ; le prénom saisi n'est jamais envoyé.

## Commandes
    npm install && npm test
    npx vercel deploy --prod

## Réutilisé
Three.js, tesseract.js, @vercel/blob, Vercel AI Gateway (Claude), polices Cairo et Quicksand (Google Fonts), logo chargé depuis sosve.tn.
Code écrit avec l'aide d'un assistant IA.
