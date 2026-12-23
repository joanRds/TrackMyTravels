// Les messages d'erreur du serveur sont écrits en français. En anglais, on les traduit ici,
// à l'affichage ; un message inconnu s'affiche tel quel.
const en: Record<string, string> = {
  'Adresse e-mail invalide': 'Invalid email address',
  'Année invalide.': 'Invalid year.',
  'Compagnie inconnue': 'Unknown airline',
  'Date attendue au format AAAA-MM-JJ': 'Date expected in YYYY-MM-DD format',
  'Donne un nom au lieu': 'Give the place a name',
  'Donne un nom à la base': 'Give the base a name',
  'Donne un nom à l’étape': 'Give the stop a name',
  'Donne un titre au voyage': 'Give the trip a title',
  'Décris la dépense': 'Describe the expense',
  'Indique un montant': 'Enter an amount',
  'Le journal est trop long (20 000 caractères au plus)': 'The journal is too long (20,000 characters at most)',
  'L’humeur va de 1 à 5': 'Mood goes from 1 to 5',
  'Monnaie invalide': 'Invalid currency',
  'Numéro de vol trop long': 'Flight number too long',
  'Le mot de passe doit faire au moins 10 caractères': 'The password must be at least 10 characters long',
  'Données invalides': 'Invalid data',
  'Aucune photo reçue.': 'No photo received.',
  'Ce fichier n’est pas une image lisible. Formats acceptés : JPEG, PNG, WebP, AVIF, GIF, TIFF.': 'This file isn’t a readable image. Accepted formats: JPEG, PNG, WebP, AVIF, GIF, TIFF.',
  'Ce lien n’est plus valable. Demande un nouveau lien à l’administrateur.': 'This link is no longer valid. Ask the administrator for a new link.',
  'Cette photo n’appartient pas au voyage.': 'This photo doesn’t belong to the trip.',
  'Cette étape n’appartient pas au voyage': 'This stop doesn’t belong to the trip',
  'Cette étape n’appartient pas au voyage.': 'This stop doesn’t belong to the trip.',
  'Code pays invalide (2 lettres attendues)': 'Invalid country code (2 letters expected)',
  'Compte introuvable': 'Account not found',
  'Connecte-toi pour continuer': 'Log in to continue',
  'Dépense introuvable': 'Expense not found',
  'E-mail ou mot de passe incorrect': 'Incorrect email or password',
  'Envoi interrompu, réessaie.': 'Upload interrupted, try again.',
  'Indique le taux de change de cette monnaie': 'Enter the exchange rate for this currency',
  'Introuvable': 'Not found',
  'Le compte administrateur existe déjà': 'The administrator account already exists',
  'Le mot de passe du compte de démonstration ne peut pas être changé': 'The demo account’s password can’t be changed',
  'Lieu introuvable': 'Place not found',
  'L’import Polarsteps est désactivé.': 'The Polarsteps import is disabled.',
  'Mot de passe actuel incorrect': 'Current password is incorrect',
  'Photo introuvable': 'Photo not found',
  'Photo trop lourde (40 Mo maximum).': 'Photo too large (40 MB maximum).',
  'Réservé à l’administrateur': 'Administrator only',
  'Ta session a expiré, reconnecte-toi': 'Your session has expired, log in again',
  'Taux indisponible pour cette monnaie. Saisis-le à la main.': 'Rate unavailable for this currency. Enter it by hand.',
  'Tu ne peux pas supprimer ton propre compte': 'You can’t delete your own account',
  'Un compte existe déjà avec cet e-mail': 'An account already exists with this email',
  'Un import est déjà en cours.': 'An import is already running.',
  'Voyage introuvable': 'Trip not found',
  'Étape introuvable': 'Stop not found',
}

export function translateServerMessage(msg: string): string {
  if (curLocale() !== 'en') return msg
  const known = en[msg]
  if (known) return known
  const m = /^Trop d’essais\. Réessaie dans (\d+) min\.$/.exec(msg)
  return m ? `Too many attempts. Try again in ${m[1]} min.` : msg
}
