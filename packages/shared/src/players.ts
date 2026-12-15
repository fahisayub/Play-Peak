/** The four player choices offered on the home page and in filters. */
export const PLAYER_CHOICES = [
  { key: '1', label: '1', min: 1, max: 1 },
  { key: '2', label: '2', min: 2, max: 2 },
  { key: '3-4', label: '3 to 4', min: 3, max: 4 },
  { key: '5+', label: '5 or more', min: 5, max: 99 },
] as const;

export const PLAYERS_MIN = 1;
export const PLAYERS_MAX = 99;
export const PLAY_TIME_MIN = 1;
export const PLAY_TIME_MAX = 600;
