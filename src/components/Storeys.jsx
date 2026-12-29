import { useEffect } from "react";
import { FloorSlab } from "./common/FloorSlab";
import { ContactSection } from "./contact/ContactSection";
import { AboutSection } from "./profile/AboutSection";
import { ProjectsGrid } from "./projects/ProjectsGrid";
import { SkillTree } from "./stack/SkillTree";

/** Everything under the first room. It arrives a moment after it. */
export const Storeys = ({ debugDraw, onToggleDebugDraw }) => {
  useEffect(() => {
    // A link into the page (or an early press on the menu) had nowhere to go.
    if (window.scrollY > 0) return;
    const id = window.location.hash.slice(1);
    document.getElementById(id)?.scrollIntoView({ behavior: "instant" });
  }, []);

  return (
    <>
      <main id="main" tabIndex={-1} className="outline-none">
        <ProjectsGrid />
        <FloorSlab under="workshop" />
        <SkillTree />
        <FloorSlab under="study" />
        <AboutSection />
        <FloorSlab under="cellar" />
      </main>
      <ContactSection
        debugDraw={debugDraw}
        onToggleDebugDraw={onToggleDebugDraw}
      />
    </>
  );
};
