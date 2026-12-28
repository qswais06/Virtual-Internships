// The two voices, in one place. "lesson" records the written lines (npm run voice), "live" is used
// in conversations over Retell, "local" is the free
// voice on this machine. After changing the lesson voice, run npm run voice to record everything again.
type Voice = { voice_id: string; voice_model: string; voice_speed?: number };
export const VOICES: Record<"mentor" | "owner", { lesson: Voice; live: Voice; local: { voice: string; speed?: number } }> = {
  mentor: { lesson: { voice_id: "11labs-Nico", voice_model: "eleven_v4" }, live: { voice_id: "11labs-Nico", voice_model: "eleven_v4_turbo" }, local: { voice: "am_puck" } },
  owner: { lesson: { voice_id: "11labs-Joe", voice_model: "eleven_v4" }, live: { voice_id: "11labs-Joe", voice_model: "eleven_v4_turbo" }, local: { voice: "am_michael" } },
};
