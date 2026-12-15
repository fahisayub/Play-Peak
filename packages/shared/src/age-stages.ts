/** The four stages a game can belong to. A stage starts at its `minAge`. */
export const AGE_STAGES = [
  { key: 'basecamp', name: 'Base Camp', minAge: 3 },
  { key: 'trail', name: 'Trail', minAge: 5 },
  { key: 'ridge', name: 'Ridge', minAge: 8 },
  { key: 'summit', name: 'Summit', minAge: 12 },
] as const;

export type AgeStage = (typeof AGE_STAGES)[number];
export type StageAge = AgeStage['minAge'];

export const STAGE_AGES = AGE_STAGES.map((stage) => stage.minAge) as readonly StageAge[];

/** Age printed on the box: the lowest and highest a maker can print (Q40). */
export const BOX_AGE_MIN = 1;
export const BOX_AGE_MAX = 12;

/**
 * A game is filed under the first stage at or above the age on the box, so
 * "6+" goes to Ridge. Being careful beats being early (Q40).
 */
export function stageForBoxAge(boxAge: number): AgeStage {
  const stage = AGE_STAGES.find((candidate) => candidate.minAge >= boxAge);
  return stage ?? AGE_STAGES[AGE_STAGES.length - 1]!;
}
