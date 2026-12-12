export const questionTags = {
  /** Any published question changed: skill catalog, review pools. */
  questions: "questions",
  target: (type: string, key: string) => `questions:${type}:${key}`,
};

export const reviewTags = {
  /** A builder's cards and answers changed: mastery, streak, the profile card. */
  user: (userId: string) => `review:${userId}`,
};

export const readinessTags = {
  /** One shared readiness card (/ready/<id>). */
  share: (id: string) => `readiness-share:${id}`,
};
