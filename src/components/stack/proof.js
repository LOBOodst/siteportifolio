import { projects } from "../../data/projects";
import { engineeringDomains } from "../../data/skills";

/*
  Which project shows which skill. Every pair is backed by what that project's
  page says (howItWasMade and techWins in data/projects.js). A skill no page
  describes ties to nothing.
*/
const SHOWN_IN = {
  "Server authority": ["fps-lan"],
  "Grid pathfinding": ["tactical-rpg"],
  "3D math": ["unreal-playground", "garage-war"],
  "Gameplay Framework": ["unreal-playground"],
  "Memory and pools": ["space-shooter-pro"],
  "AI perception": ["psychastenia"],
  "State machines": ["psychastenia", "tactical-rpg"],
  "Physics and sockets": ["garage-war"],
  "Local multiplayer": ["garage-war"],
  Authentication: ["fps-lan"],
};

// A project can leave projects.js and still be named above.
const exists = (id) => projects.some((p) => p.id === id);

export const skills = engineeringDomains.flatMap((domain) =>
  domain.concepts.map((concept, i) => ({
    id: `${domain.id}-${i}`,
    area: domain.id,
    concept,
    projects: (SHOWN_IN[concept.label.en] ?? []).filter(exists),
  })),
);

/** Threads for one choice, as [from, to] pairs of element ids. */
export const threadsFor = (pick) => {
  if (!pick) return [];
  if (pick.kind === "skill") {
    const skill = skills.find((s) => s.id === pick.id);
    return skill.projects.map((id) => ({ skill: skill.id, project: id }));
  }
  const direct = skills.filter((s) => s.projects.includes(pick.id));
  if (direct.length)
    return direct.map((s) => ({ skill: s.id, project: pick.id }));
  // Nothing more precise is written down: tie it to the sign of its area.
  return engineeringDomains
    .filter((d) => d.projects.includes(pick.id))
    .map((d) => ({ skill: `sign-${d.id}`, project: pick.id }));
};
