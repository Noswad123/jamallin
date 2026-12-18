export type Tribute = {
  name: string;
  relationship?: string;
  message: string;
};

// Keep acknowledgements and their wording explicit; this is not a ranked list.
export const familyTributes: Tribute[] = [
  {
    name: 'Lauren',
    relationship: 'my wife',
    message: 'For choosing me.'
  },
  {
    name: 'Mom and Dad',
    message: 'For giving me such a loving upbringing.'
  },
  {
    name: 'Larry and Robin',
    message: 'For raising my wife. She turned out to be the best woman I could imagine.'
  },
  {
    name: 'Uncle Jimmy',
    message: 'For always checking in, sharing kind words, and dropping nuggets of wisdom.'
  }
];

// Preserve the supplied order and nicknames, including distinct Brian entries.
export const weddingCrew: string[] = [
  'Matt',
  'Ramon',
  'Goose',
  'Bush',
  'Ronald',
  'Rafael',
  'Jeff',
  'Grady',
  'Ellie',
  'Babe',
  'Apples',
  'Marcus',
  'J.P.',
  'Lindsey',
  'Beth Ann',
  'Brian C.',
  'Brian F.',
  'Caitlin',
  'Sairis',
  'Xi',
  'Dominic',
  'Jeanette',
  'Kristin',
  'Kayla',
  'Jared',
  'Funmi',
  'Sebastian'
];
